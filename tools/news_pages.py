"""Writes the News & Media page and one inner page per news item.
Sample copy and dates, for review. Edit ITEMS, run this, then run tools/sync_shared.py."""
import re, html, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
E = lambda s: html.escape(s, quote=False)
TYPES = {'product-launch': 'Product Launch', 'innovation': 'Innovation', 'technical-support': 'Technical Support'}
# slug, title, type, ISO date, shown date, image, alt, summary
ITEMS = [
    ('fibre', 'New fibre solutions out now', 'product-launch', '2026-12-05', '5 Dec 2026', 'about-drive-ingredients.png', 'Sack of flour spilling onto a table',
     'An introduction to our new fibre solutions, the applications they suit, and how to ask for samples. [Product names and details to be confirmed.]'),
    ('sweeteners', 'Next-gen sweeteners launched', 'product-launch', '2026-11-18', '18 Nov 2026', 'about-ingredients.jpg', 'Spoonful of sugar over a glass bowl',
     'What the new sweeteners are designed to do and where they could fit into your formulations. [Product details to be confirmed.]'),
    ('clean-label', 'Clean label systems available', 'innovation', '2026-10-27', '27 Oct 2026', 'about-quality.jpg', 'Sliced wholegrain loaf on a wooden board',
     'How these systems can support simpler ingredient lists while keeping product performance in view. [Range to be confirmed.]'),
    ('extracts', 'Natural extracts with performance and transparency', 'innovation', '2026-09-30', '30 Sep 2026', 'hero-slide-a.jpg', 'Two people tending young plants in a greenhouse',
     'An overview of the extracts, their intended uses, and the information available about them. [Range and documentation to be confirmed.]'),
    ('reformulation', 'Technical support for reformulation', 'technical-support', '2026-09-08', '8 Sep 2026', 'bio-facility.jpg', 'Technician operating processing equipment in a clean room',
     'Talk to our team about adjusting a recipe or process, from early questions through to scale-up. [Scope of support to be confirmed.]'),
]
CHEV = '<img src="assets/chevron-dark.svg" width="8" height="18" alt="">'
tpl = (ROOT / 'news.html').read_text()
head, rest = tpl.split('  <main id="main">', 1)
tail = rest[rest.index('    <section class="newsletter"'):]
head = re.sub(r'<title>.*?</title>', '<title>News &amp; Media | PURL</title>', head)

def card(i):
    s, t, ty, iso, shown, img, alt, summ = i
    return f'''          <li class="news-card" data-type="{ty}" data-date="{iso}">
            <div class="news-card__media">
              <img class="news-card__img" src="assets/{img}" alt="{E(alt)}" loading="lazy">
              <span class="tag">{TYPES[ty]}</span>
            </div>
            <div class="news-card__body">
              <p class="news-card__meta"><time datetime="{iso}">{shown}</time></p>
              <h3>{E(t)}</h3>
              <p class="news-card__text">{E(summ)}</p>
              <a class="text-link" href="news-{s}.html"><span class="link-text">Read More</span> {CHEV}<span class="visually-hidden">: {E(t)}</span></a>
            </div>
          </li>'''

def hero(eyebrow, h1, intro, img, buttons):
    return f'''    <section class="page-hero page-hero--dark" aria-labelledby="page-title">
      <img class="page-hero__media" src="assets/{img}" alt="" fetchpriority="high">
      <div class="page-hero__inner">
        <p class="page-hero__eyebrow">{E(eyebrow)}</p>
        <h1 id="page-title">{E(h1)}</h1>
        <p class="page-hero__intro">{E(intro)}</p>
        <div class="page-hero__actions">
{buttons}
        </div>
      </div>
    </section>'''

DRAFT = '''    <!-- Remove this notice once the text on this page has been approved -->
    <div class="draft-note wrap">
      <p class="legal__notice" role="note"><strong>Draft content.</strong> Sample text written for review and not yet approved. Items in [brackets] still need to be confirmed.</p>
    </div>'''
CONTACT = f'          <a class="btn btn--white page-hero__primary" href="contact.html">Contact Our Team <img src="assets/chevron-dark.svg" width="8" height="18" alt=""></a>'

# ---- listing
chips = '\n'.join(f'            <button class="chip" type="button" data-filter="{k}" aria-pressed="false">{v}</button>' for k, v in TYPES.items())
listing = hero('News & Media', 'News and Media From PURL', 'Product launches, ingredient developments, and technical support from the PURL team.', 'about-operations.jpg',
               CONTACT) + f'''

{DRAFT}
    <section class="news wrap" id="latest" aria-labelledby="latest-title">
      <p class="eyebrow">Announcements</p>
      <h2 class="h1" id="latest-title">Latest News &amp; Media</h2>
      <div class="news-filters">
        <div class="news-filters__types" role="group" aria-label="Filter by content type">
          <button class="chip" type="button" data-filter="all" aria-pressed="true">All</button>
{chips}
        </div>
        <div class="news-filters__sort">
          <span id="news-sort-label">Sort by</span>
          <div class="picker" data-picker>
            <button class="picker__btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="news-sort-label news-sort-value">
              <span class="picker__value" id="news-sort-value">Latest First</span>
              <svg class="picker__icon" width="12" height="8" viewBox="0 0 12 8" fill="none" aria-hidden="true"><path d="M1 1.5 6 6.5l5-5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <ul class="picker__list" role="listbox" aria-labelledby="news-sort-label" tabindex="-1" hidden>
              <li role="option" data-value="latest" aria-selected="true">Latest First</li>
              <li role="option" data-value="oldest" aria-selected="false">Oldest First</li>
            </ul>
          </div>
        </div>
      </div>
      <ul class="news-grid">
{chr(10).join(card(i) for i in ITEMS)}
      </ul>
      <p class="news-empty" hidden>No items match this filter.</p>
    </section>

'''
(ROOT / 'news.html').write_text(head + '  <main id="main">\n' + listing + tail)

# ---- one page per item
for n, i in enumerate(ITEMS):
    s, t, ty, iso, shown, img, alt, summ = i
    h = re.sub(r'<title>.*?</title>', f'<title>{E(t)} | PURL</title>', head)
    h = re.sub(r'<meta name="description" content=".*?">', f'<meta name="description" content="{E(summ)}">', h)
    others = [x for x in ITEMS if x is not i][:3]
    body = f'''{hero(TYPES[ty], t, shown, img, CONTACT)}

{DRAFT}
    <article class="article wrap" aria-labelledby="article-title">
      <p class="eyebrow"><time datetime="{iso}">{shown}</time></p>
      <h2 class="h1" id="article-title">{E(t)}</h2>
      <div class="article__body">
        <p>{E(summ)}</p>
        <p>[Full announcement to be supplied.]</p>
        <p>To discuss this with the PURL team, or to ask for samples and technical information, get in touch and we will be glad to help.</p>
        <a class="btn" href="contact.html">Contact Our Team <img src="assets/chevron-light.svg" width="8" height="18" alt=""></a>
      </div>
    </article>
    <section class="news wrap news--more" aria-labelledby="more-news-title">
      <p class="eyebrow">News &amp; Media</p>
      <h2 class="h1" id="more-news-title">More News &amp; Media</h2>
      <ul class="news-grid">
{chr(10).join(card(x) for x in others)}
      </ul>
      <a class="btn btn--outline news__all" href="news.html">All News &amp; Media {CHEV}</a>
    </section>

'''
    (ROOT / f'news-{s}.html').write_text(h + '  <main id="main">\n' + body + tail)
print('wrote news.html and', len(ITEMS), 'detail pages')
