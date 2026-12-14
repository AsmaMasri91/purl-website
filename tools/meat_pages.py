"""Writes the Meat, Fish & Poultry category page and its three pages (Meat, Fish, Poultry).
Copy comes from 'PURL Website content Food Ingredients.docx'. Run this, then tools/sync_shared.py."""
import re, html, pathlib, sys, zipfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
E = lambda s: html.escape(s, quote=False)
DOCX = sys.argv[1] if len(sys.argv) > 1 else '/Users/syed.msaad/Downloads/PURL Website content Food Ingredients.docx'
xml = zipfile.ZipFile(DOCX).read('word/document.xml').decode()
paras = []
for p in re.findall(r'<w:p[ >].*?</w:p>', xml, re.S):
    t = html.unescape(''.join(re.findall(r'<w:t[^>]*>(.*?)</w:t>', p, re.S))).strip()
    if t:
        paras.append(t)
i0 = paras.index('Meat, Fish & Poultry')
sec = paras[i0:]
def tags(line):
    return re.findall(r'\[([^\]]+)\]', line)
cat = {'p1': sec[2], 'p2': sec[3], 'challenge_lead': sec[5], 'challenge': sec[6]}
subs, cur, i = {}, None, 7
while i < len(sec):
    t = sec[i]
    if t in ('Meat', 'Fish', 'Poultry'):
        cur = subs[t] = {'intro': sec[i + 1], 'apps': []}
        i += 2
        continue
    # application: title, description, tags
    cur['apps'].append((t, sec[i + 1], tags(sec[i + 2])))
    i += 3
assert [len(v['apps']) for v in subs.values()] == [3, 4, 4], [len(v['apps']) for v in subs.values()]

CHEV_D = '<img src="assets/chevron-dark.svg" width="8" height="18" alt="">'
CHEV_L = '<img src="assets/chevron-light.svg" width="8" height="18" alt="">'
IMG = {'Meat': ('mfp-meat.jpg', 'Seared steak, lamb ribs and ground beef on a dark slate surface'),
       'Fish': ('mfp-fish.jpg', 'Fresh salmon fillets with lemon and herbs on a slate board'),
       'Poultry': ('ind-snack.jpg', 'Fried chicken pieces on a wooden board')}
SLUG = {'Meat': 'meat.html', 'Fish': 'fish.html', 'Poultry': 'poultry.html'}
CAT = 'meat-fish-poultry.html'
CATNAME = 'Meat, Fish & Poultry'
first = lambda s: re.split(r'(?<=\.)\s', s)[0]
rest = lambda s: s[len(first(s)):].strip()

tpl_cat = (ROOT / 'sauces-soups-dressings.html').read_text()
tpl_sub = (ROOT / 'sauces.html').read_text()

def page(tpl, title, desc, body):
    h, rest = tpl.split('  <main id="main">', 1)
    tail = rest[rest.index('    <section class="cta cta--tint"'):]
    h = re.sub(r'<title>.*?</title>', f'<title>{E(title)} | PURL</title>', h)
    h = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{html.escape(desc)}">', h)
    return h + '  <main id="main">\n' + body + tail

def hero(img, alt, eyebrow, h1, intro, cls):
    return f'''    <section class="page-hero page-hero--dark {cls}" aria-labelledby="page-title">
      <img class="page-hero__media" src="assets/{img}" alt="{E(alt)}" fetchpriority="high">
      <div class="page-hero__inner">
        <p class="page-hero__eyebrow">{E(eyebrow)}</p>
        <h1 id="page-title">{E(h1)}</h1>
        <p class="page-hero__intro">{E(intro)}</p>
        <div class="page-hero__actions">
          <a class="btn btn--white page-hero__primary" href="contact.html">Contact Our Team {CHEV_D}</a>
        </div>
      </div>
    </section>
'''

# Category page
cards = ''
for name, d in subs.items():
    img, alt = IMG[name]
    cards += f'''          <li class="industry industry--reveal industry--link">
            <img src="assets/{img}" alt="" loading="lazy">
            <div><h3>{name}</h3><p>{E(d['intro'].split('. ')[0] + '.')}</p></div>
            <span class="industry__cta" aria-hidden="true"><span class="link-text">Explore</span> {CHEV_L}</span>
            <a class="industry__link" href="{SLUG[name]}" aria-label="{name}"></a>
          </li>
'''
body = hero('mfp-mfp.jpg', 'Roast chicken, beef steak and salmon fillet on a wooden table', 'Food Ingredients', CATNAME, first(cat['p2']), 'page-hero--category page-hero--bottom') + f'''    <section class="bio-intro wrap" aria-labelledby="overview-title">
      <p class="eyebrow">Overview</p>
      <h2 class="h1" id="overview-title">Understanding Meat, Fish &amp; Poultry</h2>
      <div class="bio-intro__text">
        <p>{E(cat['p1'])}</p>
        <p>{E(rest(cat['p2']))}</p>
      </div>
      <img class="rule" src="assets/intro-rule.svg" width="1296" height="2" alt="">
    </section>
    <section class="work wrap" aria-labelledby="challenges-title">
      <p class="eyebrow">Our approach</p>
      <h2 class="h1" id="challenges-title">Understanding Customer Challenges</h2>
      <img class="work__photo" src="assets/bio-facility.jpg" alt="Production equipment inside a processing facility" loading="lazy">
      <div class="work__text">
        <p>{E(cat['challenge_lead'])}</p>
        <p>{E(cat['challenge'])}</p>
      </div>
    </section>
    <section class="apps-head wrap section-head" id="applications" aria-labelledby="apps-title">
      <p class="eyebrow">Food ingredients</p>
      <h2 class="h1" id="apps-title">Applications</h2>
    </section>
    <div class="industries industries--light">
      <div class="carousel" tabindex="0" role="region" aria-label="Applications">
        <ul class="carousel__list">
{cards}        </ul>
      </div>
    </div>
    <section class="more-links wrap" aria-labelledby="more-title">
      <p class="eyebrow">Food ingredients</p>
      <h2 class="h1" id="more-title">Explore Other Ingredient Categories</h2>
      <ul>
        <li><a class="btn btn--outline" href="bakery-beverage-confectionery.html">Bakery, Beverage &amp; Confectionery {CHEV_D}</a></li>
        <li><a class="btn btn--outline" href="dairy-baby-foods.html">Dairy &amp; Baby Foods {CHEV_D}</a></li>
        <li><a class="btn btn--outline" href="sauces-soups-dressings.html">Sauces, Soups &amp; Dressings {CHEV_D}</a></li>
        <li><a class="btn btn--outline" href="food-ingredients.html">All Ingredients {CHEV_D}</a></li>
      </ul>
    </section>
'''
INTRO = first(cat['p2'])
(ROOT / CAT).write_text(page(tpl_cat, CATNAME, INTRO, body))

# Sub pages
for name, d in subs.items():
    img, alt = IMG[name]
    apps = ''.join(f'''          <li class="spec__card app-card"><h3>{E(t)}</h3><p>{E(p)}</p><ul class="tag-list" aria-label="Ingredients">{''.join(f'<li>{E(x)}</li>' for x in tg)}</ul></li>\n''' for t, p, tg in d['apps'])
    sibs = ''.join(f'        <li><a class="btn btn--outline" href="{SLUG[n]}">{n} {CHEV_D}</a></li>\n' for n in subs if n != name)
    body = hero(img, alt, CATNAME, name, d['intro'], 'page-hero--category page-hero--bottom page-hero--wide') + f'''    <section class="subcat subcat--page wrap" aria-labelledby="apps-title">
      <div class="section-head">
        <p class="eyebrow">Food ingredients</p>
        <h2 class="h1" id="apps-title">{name} Applications</h2>
      </div>
      <ul class="app-grid">
{apps}      </ul>
    </section>
    <section class="more-links wrap" aria-labelledby="more-title">
      <p class="eyebrow">Food ingredients</p>
      <h2 class="h1" id="more-title">Explore Related Categories</h2>
      <ul>
{sibs}        <li><a class="btn btn--outline" href="{CAT}">{E(CATNAME)} {CHEV_D}</a></li>
        <li><a class="btn btn--outline" href="food-ingredients.html">All Ingredients {CHEV_D}</a></li>
      </ul>
    </section>
'''
    (ROOT / SLUG[name]).write_text(page(tpl_sub, name, d['intro'], body))
print('wrote', CAT, *SLUG.values())

print('card blurb:', first(cat['p1']))
