// Chat assistant. It is guided, not AI: it recognises topics (in English or Arabic), answers with what the website says,
// falls back to the site search, and can take an enquiry. Test build: enquiries are checked, but nothing is sent or stored.
//
// Messages are kept as "phrases" (the English wording plus any values) and written out in the current language,
// so the whole conversation follows the language switch. N_() marks wording for translation.
(() => {
  const { href, search, openSearch, singleFile, pages } = window.PURL;
  const EMAIL = 'foodingredients@al-ghurair.com';
  const ADDRESS = N_('Al Ghurair Foods, Al Ghurair Center, Deira, Dubai, UAE');
  const DIRECTIONS = 'https://www.google.com/maps/dir/?api=1&destination=25.2670488%2C55.3173288';
  const PLANT = N_('KEZAD A - Plot No. KHIA8-176 - Al Ma`Mourah - KHIA 8 - Abu Dhabi - United Arab Emirates');
  const PLANT_DIRECTIONS = 'https://maps.app.goo.gl/SCcphcrBeJWT7RCQA';
  const KEY = 'purl-chat';

  const ICONS = {
    open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.6 3.9c-.55.46-1.4.07-1.4-.65Z"/><path class="chat__dot" d="M8.5 9.5h.01"/><path class="chat__dot" d="M12 9.5h.01"/><path class="chat__dot" d="M15.5 9.5h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    restart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.1-5M7 3v4.2h4.2"/></svg>',
    send: '<svg class="chat__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
  };

  const root = document.createElement('div');
  root.className = 'chat';
  root.dataset.i18n = 'off'; // written here, in both languages
  root.innerHTML = `
    <div class="chat__panel" id="chat-panel" role="dialog" aria-labelledby="chat-title" hidden>
      <div class="chat__head">
        <div><p class="chat__title" id="chat-title"></p><p class="chat__sub"></p></div>
        <button class="chat__restart" type="button">${ICONS.restart}</button>
        <button class="chat__close" type="button">${ICONS.close}</button>
      </div>
      <div class="chat__log" role="log" aria-live="polite" tabindex="0"></div>
      <div class="chat__chips" role="group"></div>
      <form class="chat__form" novalidate>
        <label class="visually-hidden" for="chat-input"></label>
        <input id="chat-input" type="text" dir="auto" maxlength="500" autocomplete="off" enterkeyhint="send">
        <button class="chat__send" type="submit">${ICONS.send}</button>
      </form>
    </div>
    <button class="chat__launcher" type="button" aria-expanded="false" aria-controls="chat-panel">${ICONS.open}${ICONS.close}<span class="chat__hint" aria-hidden="true"></span></button>`;
  document.body.append(root);

  const panel = root.querySelector('.chat__panel');
  const launcher = root.querySelector('.chat__launcher');
  const log = root.querySelector('.chat__log');
  const chipRow = root.querySelector('.chat__chips');
  const form = root.querySelector('.chat__form');
  const input = form.querySelector('input');

  let messages = []; // what has been said, kept while moving between pages
  let chips = [];
  let enquiry = null; // the answers so far while an enquiry is being taken
  let lastQuestion = '';
  let waiting = [];

  /* ---------- Phrases ---------- */
  const phraseOf = (key, vars) => ({ key, vars });
  // A paragraph that sums up a page, taken from the search text
  function pageText(page) {
    const found = pages().find((item) => item.page === page);
    if (!found) return '';
    const block = found.blocks.find((item) => item.t.length > (i18n.lang === 'ar' ? 30 : 40));
    return (block && block.t) || found.description;
  }
  function words(phrase) {
    if (typeof phrase === 'string') return tr(phrase);
    if (!phrase) return '';
    if (phrase.raw !== undefined) return phrase.raw;
    if (phrase.about) return pageText(phrase.about);
    if (phrase.title) return pages().find((item) => item.page === phrase.title.split('#')[0])?.title ?? '';
    const vars = Object.fromEntries(Object.entries(phrase.vars || {}).map(([name, value]) => [name, typeof value === 'object' ? words(value) : value]));
    return tr(phrase.key, vars);
  }
  const link = (label, target) => ({ label, target });
  const TOPIC_CHIPS = [N_('Our ingredients'), N_('Industries'), N_('Bio Solutions'), N_('Contact details'), N_('Talk to the team')];
  const FOLLOW_UP = [N_('Send a request'), N_('Our ingredients')];

  /* ---------- What it knows ---------- */
  // Arabic patterns are written without hamzas or vowel marks, as simplify() leaves the question
  const simplify = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯـً-ٰٟ]/g, '')
    .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[’']/g, '').replace(/-/g, ' ').trim();

  const PRODUCTS = [
    [/modified starch|starch|نشا/, 'starches.html', N_('Starches & Modified Starches')],
    [/glucose|syrup|غلوكوز|جلوكوز/, 'glucose-syrups.html', N_('Glucose Syrups')],
    [/maltodextrin|dried syrup|مالتودكسترين|شراب مجفف/, 'maltodextrins.html', N_('Maltodextrins & Dried Syrups')],
    [/bread ?crumb|crumb|فتات|بقسماط/, 'bread-crumbs.html', N_('Bread Crumbs')],
    [/baker|baking|bread\b|cake|biscuit|confection|candy|sweets|مخبوز|مخابز|كيك|بسكويت|حلويات/, 'bakery-confectionery.html', N_('Bakery & Confectionery')],
    [/dairy|ice ?cream|milk|yog|البان|ايس كريم|حليب|زبادي/, 'dairy-ice-cream.html', N_('Dairy & Ice Cream')],
    [/beverage|drink|juice|مشروب|عصير|عصاير/, 'beverages-instant-drinks.html', N_('Beverages & Instant Drinks')],
    [/savou?ry|sauce|soup|gravy|مالح|صلصه|صلصات|حساء|شوربه|مرق/, 'savory-foods-sauces-soups.html', N_('Savory Foods, Sauces & Soups')],
    [/corrugat|cardboard|carton|مموج/, 'corrugated-board.html', N_('Corrugated Board')],
    [/wet ?end|surface (siz|app)|cationic|الطرف الرطب|كاتيوني|تغريه/, 'surface-wet-end.html', N_('Surface & Wet-End Applications')],
    [/\bpaper|ورق/, 'paper-board.html', N_('Paper & Board')],
  ];
  const pageLinks = (from, to) => PRODUCTS.slice(from, to).map(([, page, name]) => link(name, page));

  const faqAnswer = (text) => ({ text, links: [link(N_('FAQs'), 'contact.html#faq-title')], chips: FOLLOW_UP });

  // Checked in order: the first that matches answers
  const TOPICS = [
    [/^(hi|hello|hey|salam|good (morning|afternoon|evening)|مرحبا|اهلا|هلا|السلام عليكم|صباح الخير|مساء الخير)( there| بكم| بك)?[\s!.,?،؟]*$/, () => ({ text: N_('Hello! What would you like to know about PURL?'), chips: TOPIC_CHIPS })],
    [/^(thanks|thank you|thx|great|perfect|ok|okay|cool|شكرا|ممتاز|حسنا|تمام|رايع)( so much| very much| جزيلا| لك)?[\s!.,،]*$/, () => ({ text: N_('You’re welcome. Is there anything else I can help with?'), chips: TOPIC_CHIPS })],
    [/^(bye|goodbye|see you\b|مع السلامه|الي اللقاء|وداعا)/, () => ({ text: N_('Goodbye! The chat stays here if you need it again.') })],
    [/\b(who|what) are you\b|\bare you (a |an )?(real|human|person|bot|robot|ai|machine)\b|\b(chat ?bot|robot)\b|من انت|ما انت|هل انت (انسان|حقيقي|روبوت|الي)/, () => ({ text: N_('I’m an automated assistant. I answer from the content of this website and can take a message for the PURL team.'), chips: TOPIC_CHIPS })],
    [/sample|specification|spec sheet|datasheet|data sheet|\btds\b|\bcoa\b|عينه|عينات|مواصفات|ورقه فنيه|ورقه البيانات/, () => ({ text: N_('Product specifications and samples come from the PURL team. I can take your request now, or you can use the contact form.'), links: [link(N_('Contact form'), 'contact.html#enquiry')], chips: FOLLOW_UP })],
    [/price|pricing|cost|quote|quotation|order|buy|purchase|minimum|moq|lead time|deliver|shipping|سعر|اسعار|تكلفه|طلبيه|شراء|الحد الادني|توصيل|شحن|تسليم/, () => ({ text: N_('Pricing, ordering and delivery details aren’t published on the website. The team can help with your requirements.'), chips: [N_('Send a request'), N_('Contact details')] })],
    // Answered in the website's FAQs
    [/\bde (grade|value|range)|dextrose equivalent|درجات de|مكافي الدكستروز/, () => faqAnswer(N_('The PURL SprayDex portfolio includes maltodextrins in DE ranges of 10–14 and 16–20, together with dried glucose syrup grades designed for higher-DE applications.'))],
    [/clean ?label|reformulat|ملصق (ال)?نظيف|ملصقات (ال)?نظيفه|اعاده صياغه/, () => faqAnswer(N_('Yes. PURL offers a range of ingredients that can support ingredient simplification, clean-label objectives and product reformulation.'))],
    [/certif|certificate of analysis|شهاد/, () => faqAnswer(N_('Applicable manufacturing facility certifications, product specifications, Certificates of Analysis and regulatory documentation are available upon request.'))],
    [/halal|kosher|allergen|gluten|vegan|gmo|\biso\b|haccp|shelf life of|حلال|كوشر|حساسيه|غلوتين|نباتي|ايزو|هاسب|مده الصلاحيه/, () => ({ text: N_('I don’t have a published answer to that yet. Please ask the team so you get confirmed information.'), chips: FOLLOW_UP })],
    [/newsletter|subscri|mailing list|updates by email|النشره|اشتراك|اشترك|القايمه البريديه/, () => ({ text: N_('You can subscribe with your email address in the sign-up section on this page.'), action: 'newsletter' })],
    [/job|career|hiring|vacanc|recruit|work (for|with|at) (you|purl)|internship|\bcv\b|resume|وظيفه|وظايف|توظيف|شاغر|شواغر|العمل لديكم|التدريب|سيره ذاتيه/, () => ({ text: N_('Open roles and how to apply are on the Careers page.'), links: [link(N_('Careers'), 'careers.html')] })],
    [/sustain|environment|responsib|carbon|recycl|استدامه|بيئه|مسووليه|كربون|تدوير/, () => ({ text: { about: 'sustainability.html' }, links: [link(N_('Sustainability'), 'sustainability.html')] })],
    [/news|launch|latest|announcement|اخبار|مستجدات|اطلاق|اعلان/, () => ({ text: N_('Announcements and product updates are on the News & Media page.'), links: [link(N_('News & Media'), 'news.html')] })],
    [/privacy|personal (data|information)|cookie|خصوصيه|بيانات شخصيه|ملفات تعريف/, () => ({ text: N_('Here is the privacy page.'), links: [link(N_('Privacy Policy'), 'privacy.html')] })],
    [/\bterms\b|conditions of use|الشروط|الاحكام/, () => ({ text: N_('Here are the terms.'), links: [link(N_('Terms & Conditions'), 'terms.html')] })],
    [/arabic|english|language|translat|عربي|انجليزي|اللغه|ترجمه/, () => ({ text: N_('The website is available in English and Arabic. Use the EN or AR button in the header, or in the menu, to switch.') })],
    [/where|address|locat|office|facility|factory|plant\b|direction|map|visit|اين|عنوان|موقعكم|مكتب|مصنع|اتجاهات|خريطه|زياره/, () => ({
      text: phraseOf(N_('The manufacturing facility is at {plant}.\nThe corporate office is at {office}.'), { plant: { key: PLANT }, office: { key: ADDRESS } }),
      links: [link(N_('Directions to the facility'), PLANT_DIRECTIONS), link(N_('Directions to the office'), DIRECTIONS), link(N_('Locations on Contact Us'), 'contact.html#office-title')],
    })],
    [/contact|e ?mail|phone|call|telephone|number|reach|تواصل|اتصل|بريد|هاتف|رقم/, () => ({
      text: phraseOf(N_('Email {email}. A phone number hasn’t been published yet. Address: {office}.'), { email: EMAIL, office: { key: ADDRESS } }),
      links: [link(N_('Email the team'), `mailto:${EMAIL}`), link(N_('Contact Us'), 'contact.html')], chips: [N_('Send a request')],
    })],
  ];
  // Questions about a whole range
  const RANGES = [
    [/\bbio\b|bio ?solution|core application|industrial (use|application)|الحلول الحيويه|حلول حيويه|التطبيقات الاساسيه/, () => ({ text: N_('Bio Solutions covers these core applications:'), links: [...pageLinks(8), link(N_('Explore Bio Solutions'), 'bio-solutions.html')] })],
    [/industr|sector|market|who do you serve|food (and|&) beverage|application|قطاع|اسواق|تطبيق/, () => ({ text: N_('PURL ingredients serve these food and beverage industries:'), links: [...pageLinks(4, 8), link(N_('All industries'), 'industries.html')] })],
    [/ingredient|product|portfolio|range|what do you (do|sell|make|offer)|مكون|منتج|محفظه|ماذا (تبيعون|تقدمون|تصنعون)/, () => ({ text: N_('These are our ingredient groups:'), links: [...pageLinks(0, 4), link(N_('All food ingredients'), 'food-ingredients.html')] })],
    [/about|company|al ?ghurair|\bpurl\b|من نحن|الشركه|الغرير|عنكم/, () => ({ text: { about: 'about.html' }, links: [link(N_('About PURL'), 'about.html')] })],
  ];

  function answer(question) {
    const text = simplify(question);
    const direct = TOPICS.slice(0, 4).find(([pattern]) => pattern.test(text));
    if (direct) return direct[1]();
    const topic = TOPICS.slice(4).find(([pattern]) => pattern.test(text));
    const products = PRODUCTS.filter(([pattern]) => pattern.test(text));
    if (topic) {
      const reply = topic[1]();
      if (products.length) reply.links = [...(reply.links || []), ...products.slice(0, 2).map(([, page, name]) => link(name, page))];
      return reply;
    }
    if (products.length === 1) {
      const [, page, name] = products[0];
      return { text: { about: page }, links: [link(phraseOf(N_('Open {name}'), { name: { key: name } }), page)], chips: FOLLOW_UP };
    }
    if (products.length) return { text: N_('These pages cover that:'), links: products.slice(0, 4).map(([, page, name]) => link(name, page)), chips: [N_('Send a request')] };
    const range = RANGES.find(([pattern]) => pattern.test(text));
    if (range) return range[1]();
    const { results, partial } = search(question, /[؀-ۿ]/.test(question) ? 'ar' : 'en');
    if (results.length && !partial) {
      return { text: N_('Here is what I found on the website:'), links: results.slice(0, 3).map((item) => link({ title: item.page }, item.target)), chips: [N_('See all results'), N_('Send a request')] };
    }
    return { text: N_('Sorry, I couldn’t find an answer to that. Try other words, pick a topic below, or send your question to the team.'), chips: [N_('Send a request'), ...TOPIC_CHIPS.slice(0, 3)] };
  }

  /* ---------- Conversation ---------- */
  function save() {
    // Enquiry answers are never kept
    try { sessionStorage.setItem(KEY, JSON.stringify({ open: !panel.hidden, messages: messages.filter((m) => !m.private).slice(-40), chips: enquiry ? TOPIC_CHIPS : chips, lastQuestion: enquiry ? '' : lastQuestion })); } catch { /* storage unavailable: the chat still works */ }
  }

  function draw(message) {
    const item = document.createElement('div');
    item.className = `chat__msg chat__msg--${message.from}`;
    const who = document.createElement('span');
    who.className = 'visually-hidden';
    who.textContent = `${tr(message.from === 'you' ? N_('You:') : N_('Assistant:'))} `;
    const bubble = document.createElement('p');
    // What the visitor typed may be in either language
    if (message.text?.raw !== undefined) bubble.dir = 'auto';
    bubble.append(who, words(message.text));
    item.append(bubble);
    if (message.links?.length) {
      const list = document.createElement('ul');
      message.links.forEach(({ label, target }) => {
        const a = document.createElement('a');
        const outside = /^(https:|mailto:)/.test(target);
        a.href = outside ? target : href(target);
        if (target.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener'; }
        a.textContent = words(label);
        const li = document.createElement('li');
        li.append(a);
        list.append(li);
      });
      item.append(list);
    }
    log.append(item);
    settle();
    return item;
  }

  function say(message) { messages.push(message); draw(message); save(); }

  // A long reply is shown from its first line, once the suggested replies have taken their space
  function settle() {
    const last = log.lastElementChild;
    if (last) log.scrollTop = last.classList.contains('chat__msg--bot') ? Math.min(log.scrollHeight, last.offsetTop - 12) : log.scrollHeight;
  }

  // A suggested reply is shown in the current language but always understood by its English name
  function offer(next = []) {
    chips = next;
    chipRow.replaceChildren(...next.map((chip) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = words(chip);
      const command = typeof chip === 'string' ? chip : chip.key;
      button.addEventListener('click', () => {
        receive({ text: typeof chip === 'string' ? { key: chip } : chip, command, value: words(chip) });
        // Stay in the chat, unless the reply takes the visitor somewhere else
        if (!['Go to sign-up', 'See all results'].includes(command) && window.matchMedia('(pointer: fine)').matches) input.focus();
      });
      return button;
    }));
    chipRow.hidden = !next.length;
    settle();
    save();
  }

  // The assistant "types" for a moment before each reply
  function respond(reply) {
    offer();
    const dots = document.createElement('div');
    dots.className = 'chat__typing';
    dots.setAttribute('aria-hidden', 'true');
    dots.innerHTML = '<i></i><i></i><i></i>';
    log.append(dots);
    log.scrollTop = log.scrollHeight;
    const finish = () => {
      dots.remove();
      say({ from: 'bot', text: reply.text, links: reply.links, private: reply.private });
      if (reply.action === 'newsletter') offer([N_('Go to sign-up'), N_('Our ingredients')]);
      else offer(reply.chips || FOLLOW_UP);
    };
    const job = { finish, timer: setTimeout(() => { waiting = waiting.filter((item) => item !== job); finish(); }, 450) };
    waiting.push(job);
  }
  const flush = () => { waiting.splice(0).forEach((job) => { clearTimeout(job.timer); job.finish(); }); };

  const PLACEHOLDERS = { name: N_('Your full name'), email: 'name@company.com', message: N_('How can we help you?'), consent: N_('Choose an option above') };
  const placeholder = () => { input.placeholder = tr(enquiry?.step ? PLACEHOLDERS[enquiry.step] : N_('Type your question')); };
  const CANCEL = N_('Cancel');
  const CONSENT_CHIPS = [N_('I agree, send it'), N_('Start again'), CANCEL];
  const ask_ = (text, next = [CANCEL]) => respond({ text, chips: next, private: true });

  function ask(step) {
    enquiry.step = step;
    input.maxLength = step === 'message' ? 2000 : 500;
    placeholder();
    input.inputMode = step === 'email' ? 'email' : 'text';
    input.dir = step === 'email' ? 'ltr' : 'auto';
    if (step === 'name') return ask_(N_('I can take a message for the PURL team. First, what is your full name?'));
    if (step === 'email') return ask_(phraseOf(N_('Thanks, {name}. What is your work email?'), { name: enquiry.name }));
    if (step === 'message') return ask_(N_('How can we help you?'), enquiry.topic ? [phraseOf(N_('Use: “{topic}”'), { topic: enquiry.topic }), CANCEL] : [CANCEL]);
    return ask_(phraseOf(N_('Please check your message.\nName: {name}\nEmail: {email}\nMessage: {message}\n\nI agree to the processing of my information for the purpose of responding to my inquiry.'),
      { name: enquiry.name, email: enquiry.email, message: enquiry.message }), CONSENT_CHIPS);
  }

  function endEnquiry() {
    enquiry = null;
    input.maxLength = 500;
    input.inputMode = 'text';
    input.dir = 'auto';
    placeholder();
  }

  function takeAnswer(value, command) {
    const said = simplify(command);
    if (/^(cancel|الغاء)$/.test(said)) { endEnquiry(); return respond({ text: N_('No problem, I’ve discarded that message. What else can I help with?'), chips: TOPIC_CHIPS }); }
    if (enquiry.step === 'name') {
      if (value.length < 2 || !/\p{L}/u.test(value)) return ask_(N_('Please enter your name.'));
      enquiry.name = value.slice(0, 120);
      return ask('email');
    }
    if (enquiry.step === 'email') {
      const address = cleanEmail(value);
      const problem = emailProblem(address);
      if (problem) return ask_(phraseOf(N_('{problem} Please try again.'), { problem: { key: problem } }));
      enquiry.email = address;
      return ask('message');
    }
    if (enquiry.step === 'message') {
      const text = command === 'Use: “{topic}”' ? enquiry.topic : value;
      if (text.length < 5) return ask_(N_('Please add a little more detail.'));
      enquiry.message = text;
      return ask('consent');
    }
    if (/^(start again|ابدا من جديد)$/.test(said)) { enquiry = { topic: enquiry.topic }; return ask('name'); }
    if (!/^(i agree|yes|agree|send|اوافق|نعم|ارسل)/.test(said)) return ask_(N_('To send your message, choose “I agree, send it”, or choose Cancel.'), CONSENT_CHIPS);
    if (!navigator.onLine) return ask_(N_('You appear to be offline, so the message wasn’t sent. Try again when you’re connected.'), [N_('I agree, send it'), CANCEL]);
    endEnquiry();
    return respond({ text: N_('Thank you! Your message has been sent. Our team will review your inquiry and get back to you within 1–2 business days.'), chips: [N_('Our ingredients'), N_('Industries')] });
  }

  function goToNewsletter() {
    const target = [...document.querySelectorAll('.newsletter')].find((section) => section.offsetParent);
    if (!target) return;
    if (narrow.matches) setOpen(false);
    target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
    const field = target.querySelector('input');
    if (field.offsetParent) field.focus({ preventScroll: true });
  }

  const ASKS_FOR_TEAM = /^(send a request|talk to the team)$|(talk|speak|chat) (to|with) (a |an |the |your )?(person|human|someone|team|agent|expert|sales)|contact (me|sales)|send (a )?(message|enquiry|inquiry|request)|call me back|(اتحدث|تحدث|التحدث|اتواصل|التواصل) (مع|الي) (شخص|موظف|الفريق|فريق|المبيعات|خبير)|ارسل (رساله|طلب|استفسار)|ارسال (رساله|طلب|استفسار)/;

  // `command` is the English name of a suggested reply, or the words that were typed
  function receive({ text, command, value }) {
    value = value.trim();
    command = command.trim();
    if (!value) return;
    flush();
    say({ from: 'you', text: text ?? { raw: value }, private: Boolean(enquiry) });
    if (enquiry) return takeAnswer(value, command);
    if (command === 'Go to sign-up') { offer(TOPIC_CHIPS); return goToNewsletter(); }
    if (command === 'See all results') {
      respond({ text: phraseOf(N_('Opening search results for “{q}”.'), { q: lastQuestion }), chips: TOPIC_CHIPS });
      flush();
      if (narrow.matches) setOpen(false);
      return openSearch(lastQuestion);
    }
    if (ASKS_FOR_TEAM.test(simplify(command))) {
      enquiry = { topic: lastQuestion.length > 12 ? lastQuestion : '' };
      return ask('name');
    }
    const shortcut = { 'Our ingredients': 'ingredients', Industries: 'industries', 'Bio Solutions': 'bio solutions', 'Contact details': 'contact details' }[command];
    if (!shortcut) lastQuestion = value;
    return respond(answer(shortcut || value));
  }

  function greet() {
    say({ from: 'bot', text: N_('Hello! I’m the PURL assistant. Ask me about our ingredients, industries or how to reach the team.') });
    offer(TOPIC_CHIPS);
  }

  const launcherLabel = () => launcher.setAttribute('aria-label', tr(panel.hidden ? N_('Open chat assistant') : N_('Close chat assistant')));

  function setOpen(open, focus = true) {
    if (open) root.classList.remove('is-greeting');
    panel.hidden = !open;
    root.classList.toggle('is-open', open);
    launcher.setAttribute('aria-expanded', String(open));
    launcherLabel();
    cover(open && narrow.matches);
    if (open) {
      if (!messages.length) greet();
      settle();
      // No automatic keyboard on touch screens
      if (focus) (window.matchMedia('(pointer: fine)').matches ? input : panel.querySelector('.chat__close')).focus({ preventScroll: true });
    } else if (focus) launcher.focus({ preventScroll: true });
    save();
  }
  // On phones the chat fills the screen, so the page behind it is set aside
  function cover(on) {
    document.documentElement.classList.toggle('chat-covering', on);
    [...document.body.children].forEach((element) => { if (element !== root && element.tagName !== 'SCRIPT') element.inert = on; });
  }

  // The chat's own labels, and the conversation so far, in the current language
  function localise() {
    const part = (selector) => root.querySelector(selector);
    const label = (selector, name, key) => part(selector).setAttribute(name, tr(key));
    part('.chat__title').textContent = tr(N_('PURL Assistant'));
    part('.chat__sub').textContent = tr(N_('Automated help from this website'));
    part('.chat__hint').textContent = tr(N_('Ask PURL'));
    part('label').textContent = tr(N_('Your message'));
    label('.chat__restart', 'aria-label', N_('Start over'));
    label('.chat__restart', 'title', N_('Start over'));
    label('.chat__close', 'aria-label', N_('Close chat'));
    label('.chat__close', 'title', N_('Close'));
    label('.chat__log', 'aria-label', N_('Conversation'));
    label('.chat__chips', 'aria-label', N_('Suggested replies'));
    label('.chat__send', 'aria-label', N_('Send message'));
    launcherLabel();
    placeholder();
    flush();
    log.replaceChildren();
    messages.forEach((message) => { draw(message).style.animation = 'none'; });
    offer(chips);
  }

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  panel.querySelector('.chat__close').addEventListener('click', () => setOpen(false));
  panel.querySelector('.chat__restart').addEventListener('click', () => {
    waiting.splice(0).forEach((job) => clearTimeout(job.timer));
    messages = [];
    lastQuestion = '';
    endEnquiry();
    log.replaceChildren();
    greet();
    input.focus({ preventScroll: true });
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    receive({ command: input.value, value: input.value });
    input.value = '';
  });
  panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } });
  // Following a link on a phone shows the page; on larger screens the chat stays open beside it
  log.addEventListener('click', (event) => {
    const a = event.target.closest('a');
    if (a && narrow.matches && !a.target) setOpen(false, false);
  });
  narrow.addEventListener('change', () => cover(!panel.hidden && narrow.matches));
  // Keeps the panel above an on-screen keyboard
  const fit = () => root.style.setProperty('--chat-screen', `${window.visualViewport.height}px`);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fit); fit(); }

  // Pick up the conversation from the previous page
  let reopen = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    if (saved?.messages?.length) {
      messages = saved.messages;
      lastQuestion = saved.lastQuestion || '';
      chips = saved.chips || [];
      reopen = saved.open && !narrow.matches && !singleFile;
    }
  } catch { /* nothing saved, or storage unavailable */ }
  localise();
  document.addEventListener('purl:language', localise);
  if (reopen) {
    panel.style.animation = 'none'; // it was already open, so it is simply there
    setOpen(true, false);
  }

  // The button introduces itself once per visit, not again on every page
  try {
    if (!sessionStorage.getItem(`${KEY}-greeted`) && panel.hidden) {
      root.classList.add('is-greeting');
      setTimeout(() => root.classList.remove('is-greeting'), 4600); // once played, hover can move the dots again
      sessionStorage.setItem(`${KEY}-greeted`, '1');
    }
  } catch { /* storage unavailable: no introduction */ }
})();
