"""Keeps the pieces every page shares identical: head styles, header + mobile menu,
call to action link, FAQs, newsletter
sign-up, scripts and footer. It also rebuilds the search index.

Edit the markup here, then run:  python3 tools/sync_shared.py
"""
import re, pathlib
import i18n
import search_index

ROOT = pathlib.Path(__file__).resolve().parent.parent
EMAIL = 'foodingredients@al-ghurair.com'   # taken from the Contact design
NEWS_PAGES = ['news-fibre.html', 'news-sweeteners.html', 'news-clean-label.html', 'news-extracts.html', 'news-reformulation.html']
INGREDIENT_PAGES = ['starches.html', 'glucose-syrups.html', 'maltodextrins.html', 'bread-crumbs.html']
# Application-led pages under the Food Ingredients portfolio (reached from its cards)
FOOD_APPLICATION_PAGES = ['bakery-beverage-confectionery.html', 'dairy-baby-foods.html', 'sauces-soups-dressings.html', 'meat-fish-poultry.html'] + [s + '.html' for s in ('bakery', 'beverage', 'confectionery', 'dairy', 'baby-foods', 'sauces', 'soups', 'dressings', 'meat', 'fish', 'poultry')]
FOOD_CATEGORY_PAGES = ['bakery-confectionery.html', 'dairy-ice-cream.html', 'beverages-instant-drinks.html', 'savory-foods-sauces-soups.html']
BIO_CATEGORY_PAGES = ['paper-board.html', 'corrugated-board.html', 'surface-wet-end.html']
# Menu item that stays marked on the pages underneath it
SECTIONS = {'food-ingredients.html': INGREDIENT_PAGES + FOOD_APPLICATION_PAGES, 'industries.html': FOOD_CATEGORY_PAGES,
            'bio-solutions.html': BIO_CATEGORY_PAGES, 'news.html': NEWS_PAGES}
PAGES = ['index.html', 'about.html', 'food-ingredients.html', 'bio-solutions.html',
         'industries.html', 'contact.html', 'terms.html', 'privacy.html',
         'sustainability.html', 'careers.html', 'news.html', 'search.html'] + NEWS_PAGES + INGREDIENT_PAGES + FOOD_APPLICATION_PAGES + FOOD_CATEGORY_PAGES + BIO_CATEGORY_PAGES
STYLES = ['styles.css', 'pages.css', 'site.css', 'features.css', 'mobile.css', 'type.css']
SCRIPTS = ['locales/ar.js', 'i18n.js', 'script.js', 'search-index.js', 'search.js', 'chat.js']
# Almarai is fetched only when Arabic text is on screen
FONTS = ('https://fonts.googleapis.com/css2?family=Barlow:wght@500&family=Almarai:wght@300;400;700;800'
         '&family=Inter:wght@300;400;500;600&family=Onest:wght@300;400;500;600&family=Roboto&display=swap')
# Sets the saved language and direction before anything is drawn, so an Arabic page never flashes in English
BOOT = ('<script data-lang-boot>try{if(localStorage.getItem("purl-lang")==="ar"){var d=document.documentElement;'
        'd.lang="ar";d.dir="rtl";d.classList.add("i18n-pending");setTimeout(function(){d.classList.remove("i18n-pending")},3000)}}catch(e){}</script>')

NAV = [('about.html', 'About us', ''), ('food-ingredients.html', 'Food Ingredients', ''),
       ('bio-solutions.html', 'Bio Solutions', ''),
       ('industries.html', 'Industries', ''), ('sustainability.html', 'Sustainability', ''), ('news.html', 'News &amp; Media', '')]

# Second-level pages, listed in a dropdown under their menu item: (id, heading, pages)
DROPDOWNS = {
    'food-ingredients.html': ('food', 'Our Best Products', [
        ('starches.html', 'Starches &amp; Modified Starches'), ('glucose-syrups.html', 'Glucose Syrups'),
        ('maltodextrins.html', 'Maltodextrins &amp; Dried Syrups'), ('bread-crumbs.html', 'Bread Crumbs'),
        ('bakery-beverage-confectionery.html', 'Bakery, Beverage &amp; Confectionery'), ('dairy-baby-foods.html', 'Dairy &amp; Baby Foods'),
        ('sauces-soups-dressings.html', 'Sauces, Soups &amp; Dressings'), ('meat-fish-poultry.html', 'Meat, Fish &amp; Poultry')]),
    'bio-solutions.html': ('bio', 'Core Applications', [
        ('paper-board.html', 'Paper &amp; Board'), ('corrugated-board.html', 'Corrugated Board'),
        ('surface-wet-end.html', 'Surface &amp; Wet-End Applications')]),
    'industries.html': ('industries', 'Food &amp; Beverage Industries', [
        ('bakery-confectionery.html', 'Bakery &amp; Confectionery'), ('dairy-ice-cream.html', 'Dairy &amp; Ice Cream'),
        ('beverages-instant-drinks.html', 'Beverages &amp; Instant Drinks'),
        ('savory-foods-sauces-soups.html', 'Savory Foods, Sauces &amp; Soups')]),
}

# Footer "Our Capabilities": each line opens the page that covers it
CAPABILITIES = [('starches.html', 'Starches &amp; Modified Starches'),
                ('glucose-syrups.html', 'Glucose Syrups &amp; Sweetening Systems'),
                ('maltodextrins.html', 'Maltodextrins &amp; Dried Syrups'),
                ('industries.html', 'Food &amp; Industrial Applications'),
                ('contact.html#enquiry', 'Formulation &amp; Application Support')]

FOOTER_NAV = [('about.html', 'About us'), ('food-ingredients.html', 'Food Ingredients'),
              ('bio-solutions.html', 'Bio Solutions'), ('industries.html', 'Industries'),
              ('sustainability.html', 'Sustainability'), ('news.html', 'News &amp; Media'), ('careers.html', 'Careers'), ('contact.html', 'Contact Us')]

# Questions and answers as supplied by the client (FAQ document, December 2026). A nested list is shown as bullet points.
FAQS = [
    ('What food ingredients does PURL offer?', [
        'PURL is the food ingredients brand of Al Ghurair Foods, offering a diverse portfolio of ingredients and functional solutions for the food manufacturing and foodservice industries.',
        'Our portfolio includes native corn starch, liquid glucose syrups (PURL Sweet), high-maltose glucose syrups (PURL SweetMalt), maltodextrins and dried glucose syrups (PURL SprayDex), meat coating systems, low-moisture wheat flour, oat ingredients, refined edible oils and pasteurized liquid eggs.',
        'Our evolving portfolio is designed to address a wide range of formulation, functionality and processing requirements. Please contact our team for current product availability and grade-specific information.',
    ]),
    ('Which industries and applications does PURL serve?', [
        'PURL offers ingredient solutions for a wide range of food and beverage applications, including:',
        ['Bakery, confectionery and traditional Arabic sweets.', 'Dairy, ice cream and desserts.', 'Beverages, instant drinks and non-dairy creamers.', 'Processed meat, poultry, snacks and coating systems.', 'Soups, sauces, gravies and seasonings.', 'Ready meals and frozen foods.', 'Foodservice and industrial frying applications.'],
        'We also offer selected ingredients for evaluation in specialized nutrition applications, subject to product suitability, regulatory requirements and customer qualification.',
    ]),
    ('Are PURL ingredients suitable for industrial-scale manufacturing?', [
        'Yes. PURL ingredients are designed to support a wide range of production environments, from artisanal operations to large-scale industrial manufacturing.',
        "Our focus is on consistent product specifications, processing reliability and supply solutions that meet our customers' operational requirements.",
        'Depending on the ingredient and delivery market, products are offered in a range of packaging formats, including industrial bags, drums, intermediate bulk containers (IBCs), flexitanks, bulk tankers and other packaging options.',
        'Our team works with customers to identify the most suitable product grade, packaging format and delivery solution for their manufacturing requirements.',
    ]),
    ('Does PURL provide application development and technical support?', [
        'Yes. At PURL, we combine ingredient science, application expertise and manufacturing knowledge to help customers develop and optimize their products.',
        'Our Applications & Technical Support team works closely with customers to understand their formulation challenges, processing conditions and desired product performance.',
        'We support ingredient selection, formulation development, application evaluation, process optimization, technical troubleshooting and industrial implementation.',
        'Whether the objective is to improve texture, sweetness, viscosity, stability, coating performance, processing efficiency or formulation cost, our team works with customers to identify suitable ingredient solutions.',
    ]),
    ('How does PURL ensure ingredient quality, safety and consistency?', [
        "Quality and food safety are fundamental to PURL's manufacturing and supply operations.",
        'Our ingredients are produced under defined quality and food safety management systems, supported by raw material controls, manufacturing process monitoring, analytical testing, traceability and finished product release procedures.',
        'Products are supplied against approved technical specifications covering relevant physical, chemical, functional and microbiological parameters.',
        'Applicable manufacturing facility certifications, product specifications, Certificates of Analysis and regulatory documentation are available upon request.',
        'For specialized applications, our technical and quality teams work with customers to evaluate specific quality, safety and regulatory requirements.',
    ]),
    ('Can PURL support clean-label and product reformulation projects?', [
        'Yes. PURL offers a range of ingredients that can support ingredient simplification, clean-label objectives and product reformulation.',
        'Our native corn starch, wheat flour, oat ingredients and selected coating solutions provide functional options for achieving desired texture, structure and product performance.',
        'Our PURL Sweet and PURL SprayDex ranges also provide flexibility in managing sweetness, solids content, viscosity, texture and other formulation characteristics.',
        'Our Applications & Technical Support team works with customers to evaluate ingredient alternatives and optimize formulations according to their functionality, processing, sensory, cost and labeling objectives.',
        'Clean-label suitability is assessed according to the specific ingredient, finished product formulation and applicable market regulations.',
    ]),
    ('What DE grades are offered for glucose syrups and maltodextrins?', [
        'PURL offers a range of glucose syrups, high-maltose glucose syrups, maltodextrins and dried glucose syrups with different Dextrose Equivalent (DE) values and carbohydrate profiles.',
        'The PURL SprayDex portfolio includes maltodextrins in DE ranges of 10–14 and 16–20, together with dried glucose syrup grades designed for higher-DE applications.',
        'Our PURL Sweet and PURL SweetMalt ranges offer different carbohydrate profiles and functional characteristics to support a variety of food and beverage applications.',
        'These grades provide formulators with flexibility in managing sweetness, viscosity, solids content, texture, crystallization and other application-specific requirements.',
        'Please contact our technical team for the latest product selection guide, detailed specifications, specialized grades and commercial availability.',
    ]),
    ('How can I request product specifications, samples or technical support?', [
        'Please contact our team at foodingredients@al-ghurair.com or submit an enquiry through www.purlingredients.com.',
        'To help us identify the most suitable ingredient solution, we encourage you to share the product or application of interest, desired functionality, technical requirements, estimated volumes and delivery location.',
        'Our commercial and technical teams will work with you to identify suitable product grades, provide relevant technical documentation and arrange samples for evaluation, subject to availability.',
        'We look forward to supporting your next product development or manufacturing project.',
    ]),
]


# Breadcrumbs: (label, parent page). Home is always the first step.
CRUMBS = {
    'about.html': ('About us', None), 'food-ingredients.html': ('Food Ingredients', None), 'bio-solutions.html': ('Bio Solutions', None),
    'industries.html': ('Industries', None), 'sustainability.html': ('Sustainability', None), 'news.html': ('News &amp; Media', None),
    'careers.html': ('Careers', None), 'contact.html': ('Contact Us', None), 'terms.html': ('Terms &amp; Conditions', None),
    'privacy.html': ('Privacy Policy', None), 'search.html': ('Search', None),
    'starches.html': ('Starches &amp; Modified Starches', 'food-ingredients.html'), 'glucose-syrups.html': ('Glucose Syrups', 'food-ingredients.html'),
    'maltodextrins.html': ('Maltodextrins &amp; Dried Syrups', 'food-ingredients.html'), 'bread-crumbs.html': ('Bread Crumbs', 'food-ingredients.html'),
    'bakery-beverage-confectionery.html': ('Bakery, Beverage &amp; Confectionery', 'food-ingredients.html'),
    'dairy-baby-foods.html': ('Dairy &amp; Baby Foods', 'food-ingredients.html'),
    'sauces-soups-dressings.html': ('Sauces, Soups &amp; Dressings', 'food-ingredients.html'),
    'meat-fish-poultry.html': ('Meat, Fish &amp; Poultry', 'food-ingredients.html'), 'meat.html': ('Meat', 'meat-fish-poultry.html'),
    'fish.html': ('Fish', 'meat-fish-poultry.html'), 'poultry.html': ('Poultry', 'meat-fish-poultry.html'),
    'bakery.html': ('Bakery', 'bakery-beverage-confectionery.html'), 'beverage.html': ('Beverage', 'bakery-beverage-confectionery.html'),
    'confectionery.html': ('Confectionery', 'bakery-beverage-confectionery.html'), 'dairy.html': ('Dairy', 'dairy-baby-foods.html'),
    'baby-foods.html': ('Baby Foods', 'dairy-baby-foods.html'), 'sauces.html': ('Sauces', 'sauces-soups-dressings.html'),
    'soups.html': ('Soups', 'sauces-soups-dressings.html'), 'dressings.html': ('Dressings', 'sauces-soups-dressings.html'),
    'bakery-confectionery.html': ('Bakery &amp; Confectionery', 'industries.html'), 'dairy-ice-cream.html': ('Dairy &amp; Ice Cream', 'industries.html'),
    'beverages-instant-drinks.html': ('Beverages &amp; Instant Drinks', 'industries.html'),
    'savory-foods-sauces-soups.html': ('Savory Foods, Sauces &amp; Soups', 'industries.html'),
    'paper-board.html': ('Paper &amp; Board', 'bio-solutions.html'), 'corrugated-board.html': ('Corrugated Board', 'bio-solutions.html'),
    'surface-wet-end.html': ('Surface &amp; Wet-End Applications', 'bio-solutions.html'),
    'news-fibre.html': ('New fibre solutions out now', 'news.html'), 'news-sweeteners.html': ('Next-gen sweeteners launched', 'news.html'),
    'news-clean-label.html': ('Clean label systems available', 'news.html'),
    'news-extracts.html': ('Natural extracts with performance and transparency', 'news.html'),
    'news-reformulation.html': ('Technical support for reformulation', 'news.html'),
}
LIGHT_TOP = set()  # pages whose first section is light (none at present)


def breadcrumb(page):
    trail, cur = [], page
    while cur:
        label, parent = CRUMBS[cur]
        trail.append((cur, label))
        cur = parent
    items = ['<li><a href="index.html">Home</a></li>']
    for i, (h, label) in enumerate(reversed(trail)):
        last = i == len(trail) - 1
        items.append(f'<li><span aria-current="page">{label}</span></li>' if last else f'<li><a href="{h}">{label}</a></li>')
    tone = ' breadcrumb--dark' if page in LIGHT_TOP else ''
    body = '\n'.join('        ' + x for x in items)
    return f'<nav class="breadcrumb{tone}" aria-label="Breadcrumb">\n      <ol>\n{body}\n      </ol>\n    </nav>'


def current(page, href):
    if page == href:
        return ' aria-current="page"'
    # A detail page sits under its section, so that item stays marked
    return ' aria-current="true"' if page in SECTIONS.get(href, []) else ''


def nav_item(page, href, title, cls):
    link = f'<a{cls} href="{href}"{current(page, href)}>{title}</a>'
    if href not in DROPDOWNS:
        return f'        <li>{link}</li>'
    key, heading, pages = DROPDOWNS[href]
    links = '\n'.join(f'              <li><a href="{h}"{current(page, h)}><span>{n}</span></a></li>' for h, n in pages)
    return f'''        <li class="has-menu">{link}
          <button class="site-nav__toggle" type="button" aria-expanded="false" aria-controls="dropdown-{key}" aria-label="{title} pages"></button>
          <div class="dropdown" id="dropdown-{key}">
            <p class="dropdown__label">{heading}</p>
            <ul>
{links}
            </ul>
          </div>
        </li>'''


def menu_item(page, href, title):
    link = f'<a href="{href}"{current(page, href)}>{title}</a>'
    if href not in DROPDOWNS:
        return f'            <li>{link}</li>'
    key, _, pages = DROPDOWNS[href]
    # The section being viewed starts open
    is_open = bool(current(page, href))
    links = '\n'.join(f'                  <li><a href="{h}"{current(page, h)}>{n}</a></li>' for h, n in pages)
    return f'''            <li class="has-sub{' is-open' if is_open else ''}">
              <div class="mobile-menu__row">{link}
                <button class="mobile-menu__toggle" type="button" aria-expanded="{str(is_open).lower()}" aria-controls="submenu-{key}" aria-label="{title} pages"></button>
              </div>
              <div class="mobile-sub" id="submenu-{key}">
                <ul>
{links}
                </ul>
              </div>
            </li>'''


def header(page):
    nav = '\n'.join(nav_item(page, h, t, cls) for h, t, cls in NAV)
    menu = '\n'.join(menu_item(page, h, t) for h, t, _ in NAV)
    return f'''<header class="site-header">
    <a class="site-header__logo" href="index.html">
      <img src="assets/logo-dark.svg" width="134" height="35" alt="PURL home">
    </a>
    <button class="menu-toggle" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu"><span></span><span></span><span></span></button>
    <!-- Phone and tablet: search sits beside the menu button -->
    <a class="header-search" href="search.html" aria-label="Search"{current(page, 'search.html')}><img src="assets/icon-search.svg" width="21" height="21" alt=""></a>
    <nav class="site-nav" aria-label="Main">
      <ul>
{nav}
      </ul>
    </nav>
    <div class="site-header__actions">
      <a class="round-btn" href="search.html" aria-label="Search"{current(page, 'search.html')}><img src="assets/icon-search.svg" width="21" height="21" alt=""></a>
      <button class="round-btn round-btn--lang" type="button" data-lang-toggle data-i18n="off" aria-label="Language: English. Switch to Arabic">EN</button>
      <a class="btn btn--header" href="contact.html">Contact Us Now <img src="assets/chevron-light.svg" width="8" height="18" alt=""></a>
    </div>
    <dialog class="mobile-menu" id="mobile-menu" aria-label="Menu">
      <div class="mobile-menu__bar">
        <a href="index.html"><img src="assets/logo-dark.svg" width="100" height="26" alt="PURL home"></a>
        <button class="mobile-menu__close" type="button" aria-label="Close menu" autofocus><span class="burger" aria-hidden="true"><span></span><span></span><span></span></span></button>
      </div>
      <div class="mobile-menu__body">
        <nav aria-label="Mobile">
          <p class="mobile-menu__label">Menu</p>
          <ul class="mobile-menu__links">
{menu}
          </ul>
        </nav>
        <div class="mobile-menu__contact">
          <a class="btn" href="contact.html">Contact Us Now <img src="assets/chevron-light.svg" width="8" height="18" alt=""></a>
        </div>
        <div class="mobile-menu__lang">
          <p id="menu-language"><img src="assets/menu-globe.svg" width="20" height="20" alt=""> Language</p>
          <div class="lang-toggle" role="group" aria-labelledby="menu-language"><button type="button" data-lang="ar" data-i18n="off" aria-pressed="false" aria-label="العربية">AR</button><button type="button" data-lang="en" data-i18n="off" aria-pressed="true" aria-label="English">EN</button></div>
        </div>
      </div>
    </dialog>
  </header>'''


def mail_link(text):
    return re.sub(r'[\w.]+@[\w-]+(?:\.[\w-]+)+', lambda m: f'<a href="mailto:{m[0]}">{m[0]}</a>', text)


def faq():
    items = []
    for question, answer in FAQS:
        body = ''.join('<ul>' + ''.join(f'<li>{i}</li>' for i in p) + '</ul>' if isinstance(p, list) else f'<p>{mail_link(p)}</p>' for p in answer)
        items.append(f'        <details><summary><span>{question}</span></summary><div class="faq__answer">{body}</div></details>')
    return f'''<section class="faq" aria-labelledby="faq-title">
      <div class="faq__intro">
        <h2 id="faq-title">FAQs</h2>
        <p>Quick help for common queries.</p>
      </div>
      <!-- Edit questions and answers in tools/sync_shared.py -->
      <div class="faq__list">
{chr(10).join(items)}
      </div>
    </section>'''


def footer(page):
    nav = '\n'.join(f'        <li><a href="{h}">{t}</a></li>' for h, t in FOOTER_NAV)
    capabilities = '\n'.join(f'          <li><a href="{h}"{current(page, h)}><span>{t}</span></a></li>' for h, t in CAPABILITIES)
    return f'''<footer class="site-footer">
    <div class="site-footer__cols">
      <div class="site-footer__about">
        <img class="site-footer__logo" src="assets/logo-light.svg" width="287" height="75" alt="PURL">
        <h2>Sustainable from Source to Solution</h2>
        <p>At PURL, we focus on responsible sourcing, consistent quality, and reliable manufacturing—supporting long-term partnerships across food, beverage, and industrial markets.</p>
      </div>
      <div class="site-footer__menu">
        <h2>Menu</h2>
        <ul class="site-footer__nav">
{nav}
        </ul>
      </div>
      <div class="site-footer__contact">
        <h2 class="site-footer__title">Our Locations</h2>
        <div>
          <h2>Manufacturing Facility</h2>
          <p>KEZAD A&nbsp;- Plot No. <span class="nowrap">KHIA8-176</span>&nbsp;- Al Ma`Mourah&nbsp;- KHIA 8&nbsp;- Abu Dhabi&nbsp;- United Arab Emirates</p>
        </div>
        <div>
          <h2 class="font-heading">Corporate Office Address:</h2>
          <p>Al Ghurair Foods, Al Ghurair Centre, Deira, Dubai, United Arab Emirates</p>
        </div>
        <div>
          <h2>Contact</h2>
          <p class="site-footer__light">T: +XX XXXXXXXX<br>E: info@purl.com</p>
        </div>
      </div>
      <div class="site-footer__capabilities">
        <h2>Our Capabilities</h2>
        <ul>
{capabilities}
        </ul>
      </div>
      <div class="site-footer__menu site-footer__menu--legal">
        <h2>Legal</h2>
        <ul class="site-footer__nav">
          <li><a href="terms.html"{current(page, 'terms.html')}>Terms &amp; Conditions</a></li>
          <li><a href="privacy.html"{current(page, 'privacy.html')}>Privacy Policy</a></li>
        </ul>
      </div>
    </div>
    <div class="site-footer__bottom">
      <!-- Social profile addresses are still to be supplied. -->
      <ul aria-label="Social media">
        <li><a href="#" aria-label="Facebook"><img src="assets/footer-facebook.svg" width="35" height="36" alt=""></a></li>
        <li><a href="#" aria-label="Instagram"><img src="assets/footer-instagram.svg" width="36" height="36" alt=""></a></li>
        <li><a href="#" aria-label="LinkedIn"><img src="assets/footer-linkedin.svg" width="36" height="36" alt=""></a></li>
      </ul>
      <p>© 2025 PURL. All rights reserved.</p>
    </div>
  </footer>'''


def newsletter():
    return '''<section class="newsletter" id="newsletter" aria-labelledby="newsletter-title">
      <!-- Edit in tools/sync_shared.py. Test build: addresses are checked, but nothing is sent or stored. -->
      <div class="newsletter__inner">
        <h2 id="newsletter-title">Subscribe to our newsletter</h2>
        <p class="newsletter__lead">Product updates, ingredient developments and application insight from the PURL team.</p>
        <form class="newsletter__form" novalidate>
          <label class="visually-hidden" for="newsletter-email">Email address</label>
          <div class="newsletter__row">
            <input id="newsletter-email" type="email" placeholder="name@company.com" autocomplete="email" autocapitalize="none" spellcheck="false" required aria-describedby="newsletter-error newsletter-note">
            <button class="btn newsletter__send" type="button"><span class="newsletter__label">Subscribe</span> <img src="assets/chevron-light.svg" width="8" height="18" alt=""></button>
          </div>
          <div class="newsletter__message" aria-live="polite">
            <p class="newsletter__error" id="newsletter-error"></p>
            <button class="newsletter__fix" type="button" hidden></button>
          </div>
          <p class="newsletter__note" id="newsletter-note">By subscribing you agree to receive email updates from PURL.<br> See our <a href="privacy.html">Privacy Policy</a>.</p>
        </form>
        <div class="newsletter__done" tabindex="-1" hidden>
          <img src="assets/success-icon.svg" width="56" height="56" alt="">
          <h3>Thank you for subscribing!</h3>
          <p>Updates will go to <strong class="newsletter__address"></strong>.</p>
          <button class="btn btn--outline newsletter__again" type="button">Subscribe Another Email <img src="assets/chevron-dark.svg" width="8" height="18" alt=""></button>
        </div>
      </div>
    </section>'''


def swap(html, pattern, new, page, required=True):
    html, n = re.subn(pattern, lambda m: new, html, flags=re.S)
    assert n == 1 or (not required and n == 0), (page, pattern, n)
    return html


for page in PAGES:
    path = ROOT / page
    if not path.exists():
        print('skipped (not found)', page)
        continue
    html = path.read_text()
    links = '\n'.join(f'  <link rel="stylesheet" href="{s}">' for s in STYLES)
    html = re.sub(r'(?:[ \t]*<link rel="stylesheet" href="[\w-]+\.css">\n)+', links + '\n', html)
    scripts = '\n'.join(f'  <script src="{s}" defer></script>' for s in SCRIPTS)
    html, n = re.subn(r'(?:[ \t]*<script src="[\w/-]+\.js" defer></script>\n)+', scripts + '\n', html)
    assert n == 1, (page, 'scripts')
    html = re.sub(r'https://fonts\.googleapis\.com/css2\?[^"]*', lambda m: FONTS, html)
    html = re.sub(r'[ \t]*<script data-lang-boot>.*?</script>\n', '', html)
    html, n = re.subn(r'([ \t]*<meta name="viewport"[^>]*>\n)', lambda m: f'{m[1]}  {BOOT}\n', html, count=1)
    assert n == 1, (page, 'viewport')
    html = swap(html, r'<header class="site-header">.*?</header>', header(page), page)
    html = swap(html, r'<footer class="site-footer">.*?</footer>', footer(page), page)
    # Newsletter: the last section on every page; on Contact it takes the old banner's place, above the FAQs
    html = re.sub(r'[ \t]*<section class="newsletter".*?</section>\n', '', html, flags=re.S)
    spot = r'[ \t]*<section class="faq" ' if page == 'contact.html' else r'[ \t]*</main>'
    html, n = re.subn(spot, lambda m: f'    {newsletter()}\n{m[0]}', html, count=1)
    assert n == 1, (page, 'newsletter')
    html = swap(html, r'<section class="faq" .*?</section>', faq(), page, required=False)
    target = '#enquiry' if page == 'contact.html' else 'contact.html'
    html = re.sub(r'(<a class="btn cta__btn" href=")[^"]*(")', rf'\g<1>{target}\2', html)
    html = re.sub(r'[ \t]*<nav class="breadcrumb.*?</nav>\n', '', html, flags=re.S)
    if page in CRUMBS:
        # The trail sits right under the hero, which is the first section of the page
        html, n = re.subn(r'(<main id="main">\n.*?</section>\n)', lambda m: f'{m[1]}    {breadcrumb(page)}\n', html, count=1, flags=re.S)
        assert n == 1, (page, 'main')
    path.write_text(html)
    print('updated', page)
i18n.build(PAGES)
search_index.build(ROOT, PAGES)
