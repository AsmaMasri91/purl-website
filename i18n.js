// Languages. English is the pages as written; Arabic comes from locales/ar.js (built from locales/ar/*.json).
// Switching swaps the words in place, so the page, form entries and open panels stay as they are.
//
//   tr('Send')                      the text in the current language
//   i18n.set(element, 'Send')       writes it, and rewrites it whenever the language changes
//
// Anything built by script sits inside data-i18n="off" and redraws itself on the "purl:language" event.
// The way pages are split into keys must match tools/i18n.py.
// Marks English that is translated later, when it is used
const N_ = (text) => text;
const i18n = (() => {
  const STORE = 'purl-lang';
  const locale = window.PURL_LOCALES?.ar || { strings: {}, plurals: {}, images: {} };
  const root = document.documentElement;
  const INLINE = new Set(['A', 'ABBR', 'B', 'BR', 'EM', 'I', 'IMG', 'MARK', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP']);
  N_('PURL Website'); // the title of the single-file shared build
  const SKIP = 'script, style, svg, iframe, video, noscript, [data-i18n="off"]';
  const ATTRIBUTES = ['alt', 'placeholder', 'aria-label', 'aria-roledescription', 'title'];

  const saved = () => { try { return localStorage.getItem(STORE) === 'ar' ? 'ar' : 'en'; } catch { return root.lang === 'ar' ? 'ar' : 'en'; } };
  let lang = saved();
  let undo = []; // puts the English back
  const bound = new Map(); // elements written by script, and how to rewrite them

  const collapse = (text) => text.replace(/\s+/g, ' ').trim();
  const words = (text) => /[A-Za-z]/.test(text);
  const lookup = (key) => (Object.prototype.hasOwnProperty.call(locale.strings, key) ? locale.strings[key] : undefined);
  const fill = (text, values) => (values ? text.replace(/\{(\w+)\}/g, (all, name) => (name in values ? values[name] : all)) : text);

  function tr(key, values) {
    return fill(lang === 'ar' ? lookup(key) ?? key : key, values);
  }
  // Counted phrases: English has "one" and "other"; Arabic has six forms, listed in the locale file
  function count(key, n, values) {
    const english = { results: ['{n} result', '{n} results'], matches: ['{n} close match', '{n} close matches'] }[key];
    const text = lang === 'ar'
      ? locale.plurals[key]?.[new Intl.PluralRules('ar').select(n)] ?? locale.plurals[key]?.other
      : english[n === 1 ? 0 : 1];
    return fill(text ?? english[1], { n, ...values });
  }

  /* ---------- The words already on the page ---------- */
  const isUnit = (element) => {
    const kids = [...element.children];
    if (!kids.length || [...element.querySelectorAll('*')].some((child) => !INLINE.has(child.tagName))) return false;
    const direct = [...element.childNodes].some((node) => node.nodeType === 3 && words(node.data));
    const worded = kids.some((child) => words(child.textContent));
    const broken = kids.some((child) => child.tagName === 'BR');
    return (direct && (worded || broken)) || (broken && worded);
  };
  const serialize = (element) => {
    let n = 0;
    return [...element.childNodes].map((node) => {
      if (node.nodeType === 3) return node.data;
      if (node.nodeType !== 1) return '';
      const i = n;
      n += 1;
      return node.tagName === 'BR' || !node.textContent.trim() ? `<${i}/>` : `<${i}>${serialize(node)}</${i}>`;
    }).join('');
  };
  // Fills an element from a translated sentence, moving its own links and spans into place
  function compose(element, text) {
    const original = [...element.childNodes];
    const kids = original.filter((node) => node.nodeType === 1);
    const parts = [];
    const pattern = /<(\d+)\/>|<(\d+)>([\s\S]*?)<\/\2>/g;
    let from = 0;
    let match;
    while ((match = pattern.exec(text))) {
      if (match.index > from) parts.push(document.createTextNode(text.slice(from, match.index)));
      const child = kids[Number(match[1] ?? match[2])];
      if (child) {
        if (match[2] !== undefined) compose(child, match[3]);
        parts.push(child);
      }
      from = pattern.lastIndex;
    }
    if (from < text.length) parts.push(document.createTextNode(text.slice(from)));
    element.replaceChildren(...parts);
    undo.push(() => element.replaceChildren(...original));
  }

  function attributes(element) {
    ATTRIBUTES.forEach((name) => {
      const value = element.getAttribute(name);
      const next = value && words(value) ? lookup(collapse(value)) : undefined;
      if (next === undefined) return;
      element.setAttribute(name, next);
      undo.push(() => element.setAttribute(name, value));
    });
    if (element.tagName === 'IMG' || element.tagName === 'SOURCE') {
      const source = element.getAttribute('src');
      const picture = locale.images?.[source];
      if (picture) { element.setAttribute('src', picture); undo.push(() => element.setAttribute('src', source)); }
    }
  }

  function walk(node) {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        if (!words(child.data)) return;
        const next = lookup(collapse(child.data));
        if (next === undefined) return;
        const was = child.data;
        // Keeps the space that separates the words from an icon beside them
        child.data = `${/^\s/.test(was) ? ' ' : ''}${next}${/\s$/.test(was) ? ' ' : ''}`;
        undo.push(() => { child.data = was; });
        return;
      }
      if (child.nodeType !== 1 || child.matches(SKIP)) return;
      attributes(child);
      if (isUnit(child)) {
        child.querySelectorAll('*').forEach(attributes);
        const next = lookup(collapse(serialize(child)));
        if (next !== undefined) compose(child, next);
      } else walk(child);
    });
  }

  const meta = () => document.querySelector('meta[name="description"]');
  let englishTitle = document.title;

  function page() {
    undo.reverse().forEach((step) => step());
    undo = [];
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (lang === 'ar') {
      walk(document.body);
      const title = lookup(collapse(englishTitle));
      document.title = title ?? englishTitle;
      const description = meta();
      if (description) translateDescription(description);
    } else document.title = englishTitle;
    controls();
    bound.forEach((write, element) => { if (element.isConnected) write(); else bound.delete(element); });
  }
  function translateDescription(element) {
    const was = element.getAttribute('content');
    const next = lookup(collapse(was || ''));
    if (next === undefined) return;
    element.setAttribute('content', next);
    undo.push(() => element.setAttribute('content', was));
  }

  // The header button shows the language in use; the menu shows both
  function controls() {
    const arabic = lang === 'ar';
    document.querySelectorAll('[data-lang-toggle]').forEach((button) => {
      button.textContent = arabic ? 'AR' : 'EN';
      button.setAttribute('aria-label', arabic ? 'اللغة: العربية. التبديل إلى الإنجليزية' : 'Language: English. Switch to Arabic');
    });
    document.querySelectorAll('[data-lang]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.lang === lang)));
  }

  // The section at the top of the screen stays there, although Arabic lines are a different length
  function hold() {
    const mark = [...document.querySelectorAll('main > *, .site-footer')].find((element) => element.offsetParent && element.getBoundingClientRect().bottom > 80);
    if (!mark || window.scrollY < 40) return () => {};
    const box = mark.getBoundingClientRect();
    const part = box.height ? Math.max(0, -box.top) / box.height : 0;
    return () => {
      const now = mark.getBoundingClientRect();
      window.scrollBy({ top: box.top > 0 ? now.top - box.top : now.top + part * now.height, behavior: 'instant' });
    };
  }

  function change(next, { remember = true } = {}) {
    if (next === lang) return;
    const restore = hold();
    lang = next;
    if (remember) { try { localStorage.setItem(STORE, lang); } catch { /* storage blocked: the choice lasts for this visit */ } }
    page();
    document.dispatchEvent(new CustomEvent('purl:language', { detail: lang }));
    restore();
  }

  function start() {
    englishTitle = document.title;
    page();
    root.classList.remove('i18n-pending');
    document.dispatchEvent(new CustomEvent('purl:language', { detail: lang }));
  }

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-lang-toggle]');
    if (toggle) change(lang === 'ar' ? 'en' : 'ar');
    const choice = event.target.closest('[data-lang]');
    if (choice) change(choice.dataset.lang);
  });
  // Kept in step with other tabs, and with pages brought back by the browser's Back button
  window.addEventListener('storage', (event) => { if (event.key === STORE) change(saved(), { remember: false }); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) change(saved(), { remember: false }); });
  // Runs once every script has built its part of the page
  if (document.readyState === 'complete') setTimeout(start);
  else document.addEventListener('DOMContentLoaded', start);

  return {
    get lang() { return lang; },
    tr,
    count,
    // Writes translated text into an element and keeps it translated
    set(element, key, values) {
      const write = () => { element.textContent = key ? tr(key, values) : ''; };
      if (key) bound.set(element, write); else bound.delete(element);
      write();
    },
    bind(element, write) { bound.set(element, write); write(); },
  };
})();
const { tr } = i18n;
