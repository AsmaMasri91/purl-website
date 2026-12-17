const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const narrow = window.matchMedia('(max-width: 767px)');
const each = (selector, setup, scope = document) => scope.querySelectorAll(selector).forEach(setup);

// Mobile menu: a modal dialog, so focus stays inside it and Escape closes it.
// The hamburger turns into a close icon as the menu opens, and back again as it closes.
each('.site-header', (header) => {
  const toggle = header.querySelector('.menu-toggle');
  const menu = header.querySelector('.mobile-menu');
  const logo = header.querySelector('.site-header__logo img');
  let closing;

  // The menu's logo and button sit exactly over the header's, so the icon changes in place
  function align() {
    const button = toggle.getBoundingClientRect();
    const mark = logo.getBoundingClientRect();
    const places = {
      '--toggle-x': button.left, '--toggle-y': button.top, '--logo-x': mark.left, '--logo-y': mark.top,
      '--logo-w': mark.width, '--menu-bar': Math.max(76, button.bottom + 16),
    };
    Object.entries(places).forEach(([name, value]) => menu.style.setProperty(name, `${value}px`));
  }

  // Closes after the way-out animation has played
  function shut() {
    if (!menu.open || !menu.classList.contains('is-open')) return;
    menu.classList.remove('is-open');
    closing = setTimeout(() => menu.close(), reducedMotion.matches ? 0 : 300);
  }

  toggle.addEventListener('click', () => {
    menu.showModal();
    menu.scrollTop = 0;
    align();
    menu.offsetWidth; // draw the hamburger first, so there is something to animate from
    menu.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
  });
  menu.addEventListener('close', () => {
    clearTimeout(closing);
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  });
  menu.addEventListener('cancel', (event) => { event.preventDefault(); shut(); });
  menu.querySelector('.mobile-menu__close').addEventListener('click', shut);
  menu.addEventListener('click', (event) => { if (event.target.closest('a')) menu.close(); });
  window.addEventListener('resize', () => { if (menu.open) align(); });
  // Switching language inside the menu moves the logo and button to the other side
  document.addEventListener('purl:language', () => { if (menu.open) requestAnimationFrame(align); });
});
window.matchMedia('(min-width: 1280px)').addEventListener('change', (query) => {
  if (query.matches) each('.mobile-menu[open]', (menu) => menu.close());
});

// Dropdowns under the header links. Hover opens them with a mouse; the arrow button works for touch and keyboard.
each('.site-nav .has-menu', (item) => {
  const toggle = item.querySelector('.site-nav__toggle');
  let leaving;
  let hovered = false; // opened by the pointer, so a first click on the arrow keeps it open

  function set(open) {
    clearTimeout(leaving);
    item.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) hovered = false;
    else each('.has-menu.is-open', (other) => { if (other !== item) other.dispatchEvent(new Event('menu:close')); }, item.parentElement);
  }

  item.addEventListener('menu:close', () => set(false));
  item.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = !item.classList.contains('is-open');
    set(true);
  });
  // A short grace period forgives a pointer that strays on the way to the panel
  item.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') leaving = setTimeout(() => set(false), 160);
  });
  toggle.addEventListener('click', () => {
    const open = hovered || !item.classList.contains('is-open');
    hovered = false;
    set(open);
  });
  item.addEventListener('focusout', (event) => { if (!item.contains(event.relatedTarget) && !item.matches(':hover')) set(false); });
  item.addEventListener('click', (event) => { if (event.target.closest('a')) set(false); });
  document.addEventListener('pointerdown', (event) => { if (!item.contains(event.target)) set(false); });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !item.classList.contains('is-open')) return;
    if (item.contains(document.activeElement)) toggle.focus();
    set(false);
  });
});

// The same sections inside the phone and tablet menu open in place
each('.mobile-menu__toggle', (toggle) => {
  toggle.addEventListener('click', () => {
    const open = toggle.closest('.has-sub').classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
});

// Header: scrolls away with the page, stays out of the way while scrolling down, slides back on the way up
const headers = [...document.querySelectorAll('.site-header')];
let lastY = window.scrollY;
let goingUp = false;

function placeHeaders() {
  // Ignore the rubber-band overshoot at either end, and movements too small to show intent
  const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
  if (Math.abs(y - lastY) >= 6) {
    goingUp = y < lastY;
    lastY = y;
  }
  let onScreen = false;
  headers.forEach((header) => {
    // Where the fixed header lines up exactly with its resting place, and where the resting one has left the screen
    const restsAt = narrow.matches ? 0 : 14;
    const gone = header.offsetHeight + (narrow.matches ? 0 : 30);
    if (header.closest('[hidden]') || y <= restsAt) {
      header.classList.remove('is-fixed', 'is-shown', 'is-smooth');
      return;
    }
    if (!header.classList.contains('is-fixed')) {
      if (y <= gone) return;
      header.classList.add('is-fixed');
      header.offsetWidth; // apply the hidden position before transitions are switched on
      header.classList.add('is-smooth');
    }
    // Someone tabbing through the header keeps it in view
    const show = goingUp || Boolean(header.querySelector(':focus-visible'));
    header.classList.toggle('is-shown', show);
    if (!show) each('.has-menu.is-open', (item) => item.dispatchEvent(new Event('menu:close')), header);
    onScreen ||= show;
  });
  // Pinned headings move down to make room (see --header-shown in styles.css)
  document.documentElement.classList.toggle('header-shown', onScreen);
}
headers.forEach((header) => {
  header.addEventListener('focusin', (event) => {
    if (!header.classList.contains('is-fixed') || !event.target.matches(':focus-visible')) return;
    header.classList.add('is-shown');
    document.documentElement.classList.add('header-shown');
  });
});
window.addEventListener('scroll', placeHeaders, { passive: true });
window.addEventListener('resize', placeHeaders);
placeHeaders();

// Home: scrolling down to the gradient card grows it to full width, behind the industry cards
const showcases = [...document.querySelectorAll('.showcase')];

function growShowcases() {
  showcases.forEach((section) => {
    if (section.closest('[hidden]')) return;
    let grow = 1;
    if (!reducedMotion.matches) {
      // Waits until the whole card is on screen, then finishes as the section reaches the top
      const from = window.innerHeight * 0.42;
      const t = Math.min(1, Math.max(0, (from - section.getBoundingClientRect().top) / from));
      grow = t * t * (3 - 2 * t);
    }
    section.style.setProperty('--grow', grow.toFixed(4));
    section.classList.toggle('is-growing', grow < 0.8);
  });
}
window.addEventListener('scroll', growShowcases, { passive: true });
window.addEventListener('resize', growShowcases);
reducedMotion.addEventListener('change', growShowcases);
growShowcases();

// Page content fades up as it is scrolled to; neighbours arrive one after another.
// To animate something new, add its selector to one of these two lists.
const REVEAL_TEXT = [
  '.hero__slides', '.hero__pillars', '.hero__social', '.page-hero__inner > *', 'main h2', 'main .eyebrow',
  '.section-head > :is(p, .btn)', '.intro__text', '.showcase__shape', '.about__summary', '.about__btn',
  '.sustain__content > *', '.cta > *', '.faq__intro', '.faq__list > details', '.work__text > p', '.story__goal',
  '.vision__head > *', '.drive__lead', '.drive__text', '.bio-intro__text > p', '.grades__head > p',
  '.benefits__intro > *', '.benefits__lead > p', '.processed__text', '.snack > :is(h3, p)', '.office__text',
  '.more-links li', '.newsletter__inner > *', '.connect__intro > *', '.connect__details > div', '.legal-hero .wrap > *', '.legal__toc',
  '.legal__notice', '.legal__section', '.openings > :is(.legal__todo, .openings__apply)', '.site-footer__cols > *', '.site-footer__bottom',
].join();
const REVEAL_CARDS = [
  '.launch-card', '.about__photo', '.about__list > li', '.product', '.solution', '.industry', '.pcard',
  '.work__photo', '.parent__card', '.acc', '.pillars li', '.drive__photo', '.stack-card', '.benefit', '.bio-row',
  '.grade', '.sector', '.snack__photo', '.split__panel', '.split__photo', '.why__list > li', '.why__photo',
  '.team__panel', '.team__gallery', '.form-card', '.location', '.spec__card', '.news__item', '.news-card',
].join();
const REVEAL = `${REVEAL_TEXT},${REVEAL_CARDS}`;
// What is being watched, and the content that arrives with it (a carousel brings all of its cards)
const revealGroups = new Map();

function reveal(element, delay = null) {
  if (!element.classList.contains('is-waiting')) return;
  element.classList.remove('is-waiting');
  if (delay === null) return; // show at once
  const card = element.matches(REVEAL_CARDS);
  // Only the starting point is given, so each element settles into whatever its own styles say
  element.animate(
    [{ opacity: 0, translate: card ? '0 32px' : '0 18px', ...(card && { scale: '.975' }), offset: 0 }],
    { duration: 700, delay, easing: 'cubic-bezier(.22, .61, .36, 1)', fill: 'backwards' },
  ).id = 'reveal';
}

const revealer = new IntersectionObserver((entries) => {
  const arriving = [];
  entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
    if (!isIntersecting) return;
    revealer.unobserve(target);
    // Coming back up the page, or landing part way down it, content is simply there
    const fromAbove = boundingClientRect.top < 0;
    revealGroups.get(target).forEach((element) => (fromAbove ? reveal(element) : arriving.push(element)));
  });
  arriving.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  arriving.forEach((element, i) => reveal(element, Math.min(i, 6) * 90));
}, { rootMargin: '0px 0px -40px' });

// Hides everything in `scope` that has an entrance, ready to play it. Safe to call again.
function armReveals(scope) {
  if (reducedMotion.matches) return;
  const targets = new Set();
  scope.querySelectorAll(REVEAL).forEach((element) => {
    // The gradient banner's heading has its own scroll effect; anything inside another entrance arrives with it
    // Search results are there to be read at once
    if (element.closest('.showcase__head, .results') || element.parentElement.closest(REVEAL)) return;
    element.getAnimations().forEach((animation) => { if (animation.id === 'reveal') animation.cancel(); });
    element.classList.add('is-waiting');
    const target = element.closest('.carousel') ?? element;
    if (!targets.has(target)) {
      targets.add(target);
      revealGroups.set(target, []);
    }
    revealGroups.get(target).push(element);
  });
  targets.forEach((target) => {
    revealer.unobserve(target);
    revealer.observe(target);
  });
}
// Anything reached with the keyboard shows straight away
document.addEventListener('focusin', (event) => {
  const waiting = event.target.closest('.is-waiting');
  if (waiting) reveal(waiting);
});
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) document.querySelectorAll('.is-waiting').forEach((element) => reveal(element)); });
armReveals(document);

// Home hero: three slides that advance by themselves
each('.hero', (hero) => {
  const slides = [...hero.querySelectorAll('.hero__slide')];
  const media = [...hero.querySelectorAll('.hero__media')];
  const pillars = [...hero.querySelectorAll('.pillar')];
  const bar = hero.querySelector('.hero__active');
  let index = 0;
  let timer;
  let hovering = false;
  let focused = false;
  let visible = true;

  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === index);
      slide.inert = i !== index;
    });
    media.forEach((item, i) => {
      item.classList.toggle('is-active', i === index);
      // The shared single-file build uses videos: only the one on screen plays
      if (item.tagName !== 'VIDEO') return;
      if (i === index && !reducedMotion.matches) item.play().catch(() => {});
      else item.pause();
    });
    pillars.forEach((pillar, i) => pillar.setAttribute('aria-pressed', String(i === index)));
    bar.style.width = `${((index + 1) / slides.length) * 100}%`;
    // Keep the selected chip in view when the chips scroll sideways
    const row = pillars[index].parentElement;
    if (row.scrollWidth > row.clientWidth) {
      // Lines the chip up with the starting edge: left in English, right in Arabic
      const edge = getComputedStyle(row).direction === 'rtl' ? 'right' : 'left';
      row.scrollBy({ left: pillars[index].getBoundingClientRect()[edge] - row.getBoundingClientRect()[edge], behavior: 'smooth' });
    }
  }

  // Waits while someone is pointing at or tabbing through a control, or the hero is off screen
  function schedule() {
    clearTimeout(timer);
    if (reducedMotion.matches || hovering || focused || !visible || document.hidden) return;
    timer = setTimeout(() => { show(index + 1); schedule(); }, 5000);
  }

  pillars.forEach((pillar, i) => pillar.addEventListener('click', () => { show(i); schedule(); }));
  hero.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovering = Boolean(event.target.closest('a, button'));
    schedule();
  });
  hero.addEventListener('pointerleave', () => { hovering = false; schedule(); });
  hero.addEventListener('focusin', (event) => { focused = event.target.matches(':focus-visible'); schedule(); });
  hero.addEventListener('focusout', () => { focused = false; schedule(); });
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(hero);
  show(0);
  schedule();
});

// Ticker: a second copy of the list makes the loop seamless
each('.ticker__track', (track) => {
  const copy = track.firstElementChild.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('a').forEach((link) => { link.tabIndex = -1; });
  track.append(copy);
});

// Carousels: drag with a mouse (touch and trackpads scroll natively)
each('.carousel', (carousel) => {
  let startX = 0;
  let startScroll = 0;
  let pressed = false;

  carousel.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    pressed = true;
    startX = event.clientX;
    startScroll = carousel.scrollLeft;
  });

  window.addEventListener('pointermove', (event) => {
    if (!pressed) return;
    const moved = event.clientX - startX;
    if (Math.abs(moved) > 4) carousel.classList.add('is-dragging');
    if (carousel.classList.contains('is-dragging')) carousel.scrollLeft = startScroll - moved;
  });

  const release = () => {
    pressed = false;
    carousel.classList.remove('is-dragging');
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
});

// About: numbered list with one item open and a matching photo
each('.acc', (accordion) => {
  const items = [...accordion.querySelectorAll('.acc__item')];
  const photos = [...accordion.querySelectorAll('.acc__photos img')];

  items.forEach((item, index) => {
    item.querySelector('.acc__btn').addEventListener('click', () => {
      items.forEach((other, i) => {
        other.classList.toggle('is-open', i === index);
        other.querySelector('.acc__btn').setAttribute('aria-expanded', String(i === index));
      });
      photos.forEach((photo, i) => {
        photo.classList.toggle('is-active', i === index);
        photo.toggleAttribute('aria-hidden', i !== index);
      });
    });
  });
});

// CAPTCHA placement: a tick box that marks where the live provider's widget goes. It is required, but it does no
// real bot check until a provider (and its site key and server check) is connected.
const CAPTCHA_PROBLEM = N_('Please confirm that you’re human.');

// Contact form. Test build: it checks the fields and shows the confirmation. Nothing is sent or stored.
each('.enquiry', (form) => {
  const card = form.closest('.form-card');
  const sent = card.querySelector('.sent');
  const toast = form.closest('main').querySelector('.toast__box');
  const send = form.querySelector('.enquiry__send');
  const fields = [...form.querySelectorAll('input, textarea')];
  let toastTimer;

  function problem(field) {
    if (field.name === 'captcha') return field.checked ? '' : CAPTCHA_PROBLEM;
    if (field.type === 'checkbox') return field.checked ? '' : N_('Please tick the box to continue.');
    const value = field.value.trim();
    if (field.required && !value) return N_('This field is required.');
    if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return N_('Enter a valid email address.');
    return '';
  }

  function check(field) {
    const message = problem(field);
    i18n.set(field.closest('.field, .captcha').querySelector('.field__error'), message);
    field.setAttribute('aria-invalid', String(Boolean(message)));
    return !message;
  }

  const hideToast = () => { clearTimeout(toastTimer); toast.hidden = true; };

  function submit() {
    const invalid = fields.filter((field) => !check(field));
    if (invalid.length) { invalid[0].focus(); return; }
    // On wide screens hold the card at its current height so the page does not jump
    if (!narrow.matches) card.style.minHeight = `${card.offsetHeight}px`;
    form.hidden = true;
    sent.hidden = false;
    sent.focus({ preventScroll: true });
    if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 6000);
  }

  send.addEventListener('click', submit);
  form.addEventListener('submit', (event) => { event.preventDefault(); submit(); });
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.matches('input')) { event.preventDefault(); submit(); }
  });
  fields.forEach((field) => {
    // Once an error is showing, clear it as soon as the entry is fixed
    field.addEventListener(field.type === 'checkbox' ? 'change' : 'input', () => {
      if (field.getAttribute('aria-invalid') === 'true') check(field);
    });
  });

  card.querySelector('.sent__again').addEventListener('click', () => {
    form.reset();
    fields.forEach((field) => {
      field.removeAttribute('aria-invalid');
      i18n.set(field.closest('.field, .captcha').querySelector('.field__error'), '');
    });
    sent.hidden = true;
    form.hidden = false;
    card.style.minHeight = '';
    hideToast();
    fields[0].focus({ preventScroll: true });
  });
  toast.querySelector('.toast__close').addEventListener('click', hideToast);
});

// Newsletter sign-up. Test build: the address is checked and a confirmation shown, but nothing is sent or stored.
// (Testers: error@example.com shows the "something went wrong" state.)
const cleanEmail = (value) => value.trim().replace(/^mailto:/i, '').replace(/^<|[>,;]+$/g, '').trim();

function emailProblem(address) {
  if (!address) return N_('Enter your email address.');
  if (/\s/.test(address)) return N_('Email addresses can’t contain spaces.');
  const parts = address.split('@');
  if (parts.length !== 2) return N_('Include one @ sign, as in name@company.com.');
  const [name, domain] = parts;
  if (address.length > 254 || name.length > 64) return N_('That email address is too long.');
  if (!name) return N_('Add the part before the @.');
  if (!/^[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+$/u.test(name) || /^\.|\.$|\.\./.test(name)) return N_('Check the part before the @ for stray dots or symbols.');
  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every((label) => /^[\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?$/u.test(label)) || !/^(\p{L}{2,}|xn--[a-z0-9-]+)$/iu.test(labels.at(-1))) {
    return N_('Check the part after the @, as in company.com.');
  }
  return '';
}

// A likely slip in a well-known domain, or ''
function emailSuggestion(address) {
  const [name, domain = ''] = address.split('@');
  const known = { 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gnail.com': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'iclod.com': 'icloud.com' };
  const lower = domain.toLowerCase();
  const better = known[lower] || (/\.(con|cmo|ocm|comm)$/.test(lower) ? lower.replace(/\.\w+$/, '.com') : '');
  return better ? `${name}@${better}` : '';
}

const subscribed = new Set(); // this visit only
const OFFLINE = N_('You appear to be offline. Check your connection and try again.');

each('.newsletter', (section) => {
  const form = section.querySelector('.newsletter__form');
  const input = form.querySelector('input');
  const send = form.querySelector('.newsletter__send');
  const label = send.querySelector('.newsletter__label');
  const error = form.querySelector('.newsletter__error');
  const fix = form.querySelector('.newsletter__fix');
  const done = section.querySelector('.newsletter__done');
  let keep = ''; // a suggested spelling was offered for this address, and a second press keeps it
  let sending = false;
  let current = ''; // the message on show, in English

  function show(message, invalid = Boolean(message)) {
    current = message;
    i18n.set(error, message);
    input.setAttribute('aria-invalid', String(invalid));
    fix.hidden = true;
  }
  function busy(on) {
    sending = on;
    input.readOnly = on;
    send.setAttribute('aria-disabled', String(on));
    i18n.set(label, on ? N_('Subscribing…') : N_('Subscribe'));
  }

  function submit() {
    if (sending) return;
    const address = cleanEmail(input.value);
    const problem = emailProblem(address);
    if (problem) { show(problem); input.focus(); return; }
    const better = emailSuggestion(address);
    if (better && keep !== address) {
      keep = address;
      show(N_('Please check the spelling. Press Subscribe again to keep it as typed.'));
      i18n.set(fix, N_('Use {email} instead'), { email: better });
      fix.hidden = false;
      fix.onclick = () => { input.value = better; show(''); input.focus(); };
      input.focus();
      return;
    }
    if (subscribed.has(address.toLowerCase())) { show(N_('This email address is already subscribed.')); input.focus(); return; }
    const offline = OFFLINE;
    if (!navigator.onLine) { show(offline, false); return; }
    show('');
    busy(true);
    setTimeout(() => {
      busy(false);
      if (!navigator.onLine) { show(offline, false); return; }
      if (address.toLowerCase() === 'error@example.com') { show(N_('Something went wrong and you haven’t been subscribed. Please try again.'), false); return; }
      subscribed.add(address.toLowerCase());
      done.querySelector('.newsletter__address').textContent = address;
      const hadFocus = form.contains(document.activeElement);
      form.hidden = true;
      done.hidden = false;
      if (hadFocus) done.focus({ preventScroll: true });
    }, 900);
  }

  send.addEventListener('click', submit);
  form.addEventListener('submit', (event) => { event.preventDefault(); submit(); });
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submit(); } });
  // Once a message is showing, take it away as soon as the entry changes
  input.addEventListener('input', () => { if (current) show(''); });
  window.addEventListener('online', () => { if (current === OFFLINE) show(''); });
  done.querySelector('.newsletter__again').addEventListener('click', () => {
    input.value = '';
    keep = '';
    show('');
    input.removeAttribute('aria-invalid');
    done.hidden = true;
    form.hidden = false;
    input.focus({ preventScroll: true });
  });
});

// Cards whose text appears on hover also open on tap
each('.industry--reveal, .grade, .pcard', (card) => {
  card.addEventListener('click', () => { if (narrow.matches) card.focus({ preventScroll: true }); });
});

// FAQs: one answer open at a time. Opening a question closes the one before it, and both slide
document.querySelectorAll('.faq__list').forEach((list) => {
  const items = [...list.querySelectorAll('details')];
  const slide = (item, opening) => {
    const answer = item.querySelector('.faq__answer');
    item.faqSlide?.cancel();
    item.faqClosing = !opening;
    if (opening) item.open = true;
    if (reducedMotion.matches) { item.open = opening; item.faqClosing = false; return; }
    const padding = getComputedStyle(answer).paddingTop;
    const from = opening ? { height: '0px', paddingTop: '0px', opacity: 0 } : { height: `${answer.offsetHeight}px`, paddingTop: padding, opacity: 1 };
    const to = opening ? { height: `${answer.scrollHeight}px`, paddingTop: padding, opacity: 1 } : { height: '0px', paddingTop: '0px', opacity: 0 };
    const motion = answer.animate([from, to], { duration: 320, easing: 'cubic-bezier(.25, .1, .25, 1)' });
    item.faqSlide = motion;
    motion.onfinish = () => { if (!opening) { item.open = false; item.faqClosing = false; } item.faqSlide = null; };
  };
  items.forEach((item) => {
    item.querySelector('summary').addEventListener('click', (event) => {
      event.preventDefault();
      if (item.open && !item.faqClosing) { slide(item, false); return; }
      items.forEach((other) => { if (other !== item && other.open && !other.faqClosing) slide(other, false); });
      slide(item, true);
    });
  });
});

// Dropdown list (listbox): button opens a list; arrows, Enter, Escape and outside click all work
each('[data-picker]', (box) => {
  const button = box.querySelector('.picker__btn');
  const list = box.querySelector('.picker__list');
  const label = box.querySelector('.picker__value');
  const options = [...list.querySelectorAll('[role="option"]')];
  let active = 0;
  const setActive = (i) => {
    active = (i + options.length) % options.length;
    options.forEach((o, n) => o.classList.toggle('is-active', n === active));
    list.setAttribute('aria-activedescendant', options[active].id);
  };
  options.forEach((o, n) => { o.id = o.id || `${list.id || 'dd'}-${n}-${Math.random().toString(36).slice(2, 6)}`; });
  const open = () => {
    list.hidden = false; button.setAttribute('aria-expanded', 'true');
    setActive(Math.max(0, options.findIndex((o) => o.getAttribute('aria-selected') === 'true')));
    list.focus({ preventScroll: true });
  };
  const close = (back = true) => {
    list.hidden = true; button.setAttribute('aria-expanded', 'false');
    if (back) button.focus({ preventScroll: true });
  };
  const choose = (i) => {
    options.forEach((o, n) => o.setAttribute('aria-selected', String(n === i)));
    label.textContent = options[i].textContent;
    box.dataset.value = options[i].dataset.value;
    close();
    box.dispatchEvent(new CustomEvent('change', { bubbles: true }));
  };
  box.dataset.value = options.find((o) => o.getAttribute('aria-selected') === 'true')?.dataset.value ?? '';
  button.addEventListener('click', () => (list.hidden ? open() : close()));
  button.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(); } });
  options.forEach((o, n) => o.addEventListener('click', () => choose(n)));
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') close(false);
  });
  document.addEventListener('click', (e) => { if (!box.contains(e.target) && !list.hidden) close(false); });
});

// News & Media: filter by content type, sort by date
each('.news-filters', (bar) => {
  const grid = bar.parentElement.querySelector('.news-grid');
  const empty = bar.parentElement.querySelector('.news-empty');
  const chips = [...bar.querySelectorAll('[data-filter]')];
  const sort = bar.querySelector('[data-picker]');
  let type = 'all';
  function apply() {
    const cards = [...grid.children];
    cards.sort((a, b) => (sort.dataset.value === 'oldest' ? 1 : -1) * a.dataset.date.localeCompare(b.dataset.date))
      .forEach((card) => grid.append(card));
    let shown = 0;
    cards.forEach((card) => {
      const show = type === 'all' || card.dataset.type === type;
      card.hidden = !show;
      if (show) shown += 1;
    });
    empty.hidden = shown > 0;
  }
  chips.forEach((chip) => chip.addEventListener('click', () => {
    type = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    apply();
  }));
  sort.addEventListener('change', apply);
  apply();
});
