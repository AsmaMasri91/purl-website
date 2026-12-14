// Site search: runs the Search page and answers the chat assistant. The text comes from search-index.js.
(() => {
  const INDEXES = window.PURL_INDEX || { en: [], ar: [] }; // one per language
  // Result groups, named in the index and translated where they are shown
  [N_('Ingredients'), N_('Industries'), N_('Bio Solutions'), N_('News & Media'), N_('Company'), N_('Home')];
  // The shared single-file build keeps every page in one document and switches between them by the address hash
  const singleFile = Boolean(document.querySelector('.view'));
  const routeName = (page) => (page === 'index.html' ? 'home' : page.replace('.html', ''));
  // The address of a page (and a place on it) in either build
  function href(target) {
    const [page, anchor] = target.split('#');
    if (!singleFile) return target;
    return `#${routeName(page)}${anchor ? `-${anchor}` : ''}`;
  }

  const STOP_WORDS = 'a an and any are about at be can could do does for from have how i in is it me my of on or our please '
    + 'tell the their there to us we what when where which who why with you your show find need want looking '
    + 'في من على إلى عن ما هل كيف أين متى هو هي هذا هذه التي الذي مع أو ثم لا أي كل لدي لديكم عندكم أنا نحن أريد ابحث';
  // Words people use for things the site names differently
  const ALSO = {
    sugar: ['sweet', 'glucose'], sweetener: ['sweet', 'syrup'], breadcrumb: ['crumb'], bread: ['bakery'], cake: ['bakery'],
    biscuit: ['bakery'], icecream: ['ice', 'dairy'], milk: ['dairy'], drink: ['beverage'], juice: ['beverage'],
    savoury: ['savory'], gravy: ['sauce'], cardboard: ['corrugated', 'board'], paperboard: ['paper'], packaging: ['corrugated'],
    job: ['career'], hiring: ['career'], vacancy: ['career', 'opening'], recruitment: ['career'], environment: ['sustain'],
    eco: ['sustain'], green: ['sustain'], location: ['address', 'office'], email: ['contact'], phone: ['contact'],
    سكر: ['تحلية', 'غلوكوز'], جلوكوز: ['غلوكوز'], وظيفة: ['وظائف'], توظيف: ['وظائف'], خبز: ['مخبوزات'], كيك: ['مخبوزات'],
    حليب: ['ألبان'], عصير: ['مشروبات'], صلصة: ['صلصات'], شوربة: ['حساء'], كرتون: ['مموج'], موقع: ['عنوان', 'مكتب'],
    بيئة: ['استدامة'], بريد: ['تواصل'], هاتف: ['تواصل'],
  };

  // Lower case without accents. Arabic loses its vowel marks, and letters that are typed interchangeably are matched.
  const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯـً-ٰٟ]/g, '')
    .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Enough to treat "syrups" and "syrup", or "industries" and "industry", as the same word. Arabic drops "the" and joined particles.
  const stem = (word) => {
    if (/[؀-ۿ]/.test(word)) {
      const bare = word.replace(/^(?:و|ف)?(?:ب|ك)?ال(?=.{2})|^(?:و|ف)?لل(?=.{2})/, '');
      return bare === word && word.length > 3 ? word.replace(/^و/, '') : bare;
    }
    return word.length > 4 && word.endsWith('ies') ? `${word.slice(0, -3)}y`
      : word.length > 4 && /(ches|shes|xes|sses)$/.test(word) ? word.slice(0, -2)
        : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
  };
  const wordsOf = (text) => plain(text).split(' ').filter(Boolean).map(stem);
  const STOP = new Set(wordsOf(STOP_WORDS).concat(plain(STOP_WORDS).split(' ')));
  const SYNONYMS = Object.fromEntries(Object.entries(ALSO).map(([word, others]) => [stem(plain(word)), others.map((other) => stem(plain(other)))]));

  // The pages of one language, made ready the first time that language is searched
  const ready = {};
  function collection(lang = i18n.lang) {
    if (ready[lang]) return ready[lang];
    const index = INDEXES[lang] || INDEXES.en;
    const pages = index.map((page) => ({
      ...page,
      titleWords: wordsOf(page.title),
      descriptionWords: wordsOf(page.description),
      blocks: page.blocks.map((block) => ({ ...block, headingWords: wordsOf(block.h), textWords: wordsOf(block.t) })),
    }));
    const vocabulary = new Map(); // stem -> a word as written, for "Did you mean"
    index.forEach((page) => [page.title, page.description, ...page.blocks.flatMap((block) => [block.h, block.t])]
      .forEach((text) => plain(text).split(' ').forEach((word) => { if (word.length > 3) vocabulary.set(stem(word), word); })));
    ready[lang] = { index, pages, vocabulary };
    return ready[lang];
  }

  function termsOf(query) {
    const all = wordsOf(query);
    const useful = all.filter((word) => !STOP.has(word) && word.length > 1);
    return [...new Set(useful.length ? useful : all.filter((word) => word.length > 1))];
  }

  // 1 for the word itself or its start, less for a word that only means the same
  function strength(term, words) {
    if (words.some((word) => word.startsWith(term))) return 1;
    return (SYNONYMS[term] || []).some((other) => words.some((word) => word.startsWith(other))) ? 0.5 : 0;
  }

  function rank(page, terms, phrase) {
    let score = 0;
    let matched = 0;
    terms.forEach((term) => {
      const inTitle = strength(term, page.titleWords) * 14;
      const inDescription = strength(term, page.descriptionWords) * 4;
      let inHeading = 0;
      let inText = 0;
      page.blocks.forEach((block) => {
        inHeading = Math.max(inHeading, strength(term, block.headingWords) * 6);
        inText += strength(term, block.textWords);
      });
      const found = inTitle + inDescription + inHeading + Math.min(inText, 4);
      if (found) matched += 1;
      score += found;
    });
    if (phrase.includes(' ')) {
      if (plain(page.title).includes(phrase)) score += 20;
      else if (page.blocks.some((block) => plain(`${block.h} ${block.t}`).includes(phrase))) score += 6;
    }
    return { page, score, matched };
  }

  // Words as written, in either script
  const WORD = /([\p{L}\p{N}\p{M}ـ]+)/u;
  const hits = (word, terms) => wordsOf(word).some((found) => terms.some((term) => found.startsWith(term) || (SYNONYMS[term] || []).some((other) => found.startsWith(other))));

  // The part of the page that answers the search best, and a short extract from it
  function extract(page, terms) {
    let best = null;
    let top = 0;
    page.blocks.forEach((block) => {
      const value = terms.reduce((sum, term) => sum + strength(term, block.headingWords) * 4 + strength(term, block.textWords) * 2, 0);
      if (value > top) { best = block; top = value; }
    });
    const text = (best && best.t) || page.description;
    let at = 0;
    let seen = 0;
    for (const piece of text.split(WORD)) {
      if (WORD.test(piece) && hits(piece, terms)) { at = seen; break; }
      seen += piece.length;
    }
    let start = Math.max(0, at - 60);
    if (start) start = text.indexOf(' ', start) + 1;
    let end = Math.min(text.length, start + 180);
    if (end < text.length) end = text.lastIndexOf(' ', end);
    return {
      snippet: `${start ? '… ' : ''}${text.slice(start, end)}${end < text.length ? ' …' : ''}`,
      heading: best && best.h !== page.title ? best.h : '',
      anchor: best ? best.a : '',
    };
  }

  function search(query, lang) {
    const { pages } = collection(lang);
    const terms = termsOf(query);
    if (!terms.length) return { terms, results: [], partial: false };
    const phrase = plain(query);
    const ranked = pages.map((page) => rank(page, terms, phrase)).filter((item) => item.matched);
    const complete = ranked.filter((item) => item.matched === terms.length);
    const chosen = complete.length ? complete : ranked;
    chosen.sort((a, b) => b.matched - a.matched || b.score - a.score);
    const results = chosen.map(({ page }) => {
      const part = extract(page, terms);
      return { page: page.page, title: page.title, category: page.category, target: part.anchor ? `${page.page}#${part.anchor}` : page.page, ...part };
    });
    return { terms, results, partial: !complete.length && results.length > 0 };
  }

  // Letters added, dropped, swapped or mistyped between two words
  function distance(a, b) {
    const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
    for (let i = 1; i <= a.length; i += 1) {
      rows[i] = [i];
      for (let j = 1; j <= b.length; j += 1) {
        rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
    return rows[a.length][b.length];
  }

  // A corrected spelling of the search, or '' when there is nothing better to offer
  function suggest(query) {
    const { vocabulary } = collection();
    let changed = false;
    const fixed = plain(query).split(' ').map((word) => {
      const root = stem(word);
      if (word.length < 4 || STOP.has(word) || SYNONYMS[root] || vocabulary.has(root)) return word;
      // The start of a longer word still searches, so show it in full
      const longer = [...vocabulary.keys()].find((known) => known.startsWith(root));
      if (longer) return vocabulary.get(longer);
      let best = '';
      let low = word.length > 6 ? 3 : 2;
      vocabulary.forEach((written, known) => {
        const d = Math.min(distance(root, known), distance(word, written));
        if (d < low) { low = d; best = written; }
      });
      if (!best) return word;
      changed = true;
      return best;
    }).join(' ');
    return changed && search(fixed).results.length ? fixed : '';
  }

  /* ---------- Search page ---------- */
  const hero = document.querySelector('.search-hero');
  let showOnPage = null;

  if (hero) {
    const main = hero.parentElement;
    const form = hero.querySelector('.search');
    const input = form.querySelector('input');
    const clear = form.querySelector('.search__clear');
    const section = main.querySelector('.results');
    const filters = section.querySelector('.results__filters');
    const status = section.querySelector('.results__status');
    const suggestion = section.querySelector('.results__suggest');
    const list = section.querySelector('.results__list');
    const more = section.querySelector('.results__more');
    const help = section.querySelector('.results__help');
    const PAGE_SIZE = 8;
    let category = 'All';
    let shown = PAGE_SIZE;
    let timer;

    const make = (tag, className, text) => {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (text) element.textContent = text;
      return element;
    };
    // Writes text into an element with the matching words marked
    function marked(element, text, terms) {
      text.split(new RegExp(WORD, 'gu')).forEach((piece, i) => { if (piece) element.append(i % 2 && hits(piece, terms) ? make('mark', '', piece) : piece); });
      return element;
    }

    function render() {
      const query = input.value.trim();
      clear.hidden = !input.value;
      const { terms, results, partial } = search(query);
      const counts = results.reduce((all, item) => all.set(item.category, (all.get(item.category) || 0) + 1), new Map());
      if (category !== 'All' && !counts.has(category)) category = 'All';
      const visible = results.filter((item) => category === 'All' || item.category === category);

      filters.hidden = counts.size < 2;
      filters.replaceChildren(...[[N_('All'), results.length], ...counts].map(([name, count]) => {
        const button = make('button', 'chip', `${tr(name)} (${count})`);
        button.type = 'button';
        button.setAttribute('aria-pressed', String(name === category));
        button.addEventListener('click', () => {
          category = name;
          shown = PAGE_SIZE;
          render();
          [...filters.children].find((chip) => chip.getAttribute('aria-pressed') === 'true')?.focus();
        });
        return button;
      }));

      const found = i18n.count('results', visible.length);
      if (!query) status.textContent = '';
      else if (query.length < 2 || !terms.length) status.textContent = tr('Type at least 2 letters to search.');
      else if (!results.length) status.textContent = tr('No results for “{q}”. Check the spelling or try a different word.', { q: query });
      else if (partial) status.textContent = tr('No page matches every word in “{q}”. Showing {matches}.', { q: query, matches: i18n.count('matches', visible.length) });
      else if (category === 'All') status.textContent = tr('{results} for “{q}”', { results: found, q: query });
      else status.textContent = tr('{results} for “{q}” in {category}', { results: found, q: query, category: tr(category) });

      const better = query.length > 1 && (!results.length || partial) ? suggest(query) : '';
      suggestion.hidden = !better;
      suggestion.replaceChildren();
      if (better) {
        const button = make('button', '', better);
        button.type = 'button';
        button.addEventListener('click', () => set(better, true));
        suggestion.append(`${tr('Did you mean')} `, button, tr('?'));
      }

      list.replaceChildren(...visible.slice(0, shown).map((item) => {
        const link = make('a', 'result');
        link.href = href(item.target);
        link.append(make('span', 'result__category', tr(item.category)), marked(make('h2', 'result__title'), item.title, terms));
        if (item.heading) link.append(marked(make('span', 'result__heading'), item.heading, terms));
        link.append(marked(make('span', 'result__text'), item.snippet, terms));
        const row = make('li');
        row.append(link);
        return row;
      }));
      more.hidden = visible.length <= shown;
      help.hidden = results.length > 0;
    }

    // Keeps the search in the address, so it can be bookmarked and survives Back
    function remember() {
      if (singleFile) return;
      const query = input.value.trim();
      history.replaceState(null, '', query ? `?q=${encodeURIComponent(query)}` : location.pathname);
    }
    function set(query, focus = false) {
      clearTimeout(timer);
      input.value = query.slice(0, input.maxLength);
      category = 'All';
      shown = PAGE_SIZE;
      render();
      remember();
      if (focus) input.focus({ preventScroll: true });
    }
    showOnPage = set;

    input.addEventListener('input', () => {
      clearTimeout(timer);
      clear.hidden = !input.value;
      timer = setTimeout(() => { category = 'All'; shown = PAGE_SIZE; render(); remember(); }, 160);
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      set(input.value);
      if (!input.value.trim()) input.focus();
      // On a touch screen, put the keyboard away so the results can be seen
      else if (window.matchMedia('(pointer: coarse)').matches) input.blur();
    });
    clear.addEventListener('click', () => set('', true));
    input.addEventListener('keydown', (event) => { if (event.key === 'Escape' && input.value) { event.preventDefault(); set(''); } });
    more.addEventListener('click', () => {
      const from = shown;
      shown += PAGE_SIZE;
      render();
      list.children[from]?.querySelector('a').focus();
    });
    const popular = section.querySelector('.results__popular');
    const suggestPopular = () => popular.replaceChildren(...[N_('Starches'), N_('Glucose syrups'), N_('Bakery'), N_('Paper and board'), N_('Sustainability'), N_('Careers')].map((key) => {
      const button = make('button', 'chip', tr(key));
      button.type = 'button';
      button.addEventListener('click', () => set(tr(key), true));
      const row = make('li');
      row.append(button);
      return row;
    }));
    suggestPopular();
    document.addEventListener('purl:language', () => { suggestPopular(); category = 'All'; shown = PAGE_SIZE; render(); });

    // Every arrival at the page puts the cursor in the box, with any earlier search ready to be typed over
    const arrive = () => { input.focus({ preventScroll: true }); input.select(); };
    if (singleFile) {
      const view = hero.closest('.view');
      new MutationObserver(() => { if (!view.hidden) arrive(); }).observe(view, { attributes: true, attributeFilter: ['hidden'] });
      set('');
      if (!view.hidden) arrive();
    } else {
      set(new URLSearchParams(location.search).get('q') || '');
      arrive();
    }
    // The header's search button, pressed while already here
    document.addEventListener('click', (event) => {
      const button = event.target.closest('a[aria-label="Search"], .mobile-menu__contact a[href$="search.html"], .mobile-menu__contact a[href$="#search"]');
      if (!button || !button.closest(singleFile ? '.view:not([hidden])' : 'body') || !hero.offsetParent) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      arrive();
    });
  }

  function openSearch(query) {
    if (!singleFile) { location.href = `search.html?q=${encodeURIComponent(query)}`; return; }
    showOnPage?.(query);
    location.hash = '#search';
  }

  window.PURL = { href, search, openSearch, singleFile, plain, pages: (lang) => collection(lang).index };
})();
