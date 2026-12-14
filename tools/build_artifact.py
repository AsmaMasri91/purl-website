import re,sys,os
root=sys.argv[1]; out=f'{root}/artifact'
ROUTES={'index.html':'home','about.html':'about','food-ingredients.html':'food-ingredients','bio-solutions.html':'bio-solutions',
        'industries.html':'industries','contact.html':'contact','terms.html':'terms','privacy.html':'privacy',
        'sustainability.html':'sustainability','careers.html':'careers','news.html':'news','starches.html':'starches',
        'glucose-syrups.html':'glucose-syrups','maltodextrins.html':'maltodextrins','bread-crumbs.html':'bread-crumbs',
        'bakery-confectionery.html':'bakery-confectionery',
        'dairy-ice-cream.html':'dairy-ice-cream',
        'beverages-instant-drinks.html':'beverages-instant-drinks',
        'savory-foods-sauces-soups.html':'savory-foods-sauces-soups',
        'paper-board.html':'paper-board',
        'corrugated-board.html':'corrugated-board',
        'surface-wet-end.html':'surface-wet-end',
        'search.html':'search',
        'bakery-beverage-confectionery.html':'bakery-beverage-confectionery',
        'bakery.html':'bakery',
        'beverage.html':'beverage',
        'confectionery.html':'confectionery',
        'dairy.html':'dairy',
        'baby-foods.html':'baby-foods',
        'sauces.html':'sauces',
        'soups.html':'soups',
        'dressings.html':'dressings',
        'dairy-baby-foods.html':'dairy-baby-foods',
        'sauces-soups-dressings.html':'sauces-soups-dressings',
        'meat-fish-poultry.html':'meat-fish-poultry','meat.html':'meat','fish.html':'fish','poultry.html':'poultry',
        **{f'news-{k}.html':f'news-{k}' for k in ('fibre','sweeteners','clean-label','extracts','reformulation')}}
STYLES=['styles.css','pages.css','site.css','features.css','mobile.css','type.css']
# Pictures that are shipped as smaller JPEG copies
AS_JPG=['ind-dairy','ind-nutrition','contact-team','about-drive-ingredients']
def rd(f): return open(f'{root}/{f}').read()
def video(tag):
    name=re.search(r'src="assets/([\w-]+)\.gif"',tag)[1]
    cls=re.search(r' class="([^"]*)"',tag)
    c=f' class="{cls[1]}"' if cls else ''
    return f'<video{c} src="assets/{name}.mp4" poster="assets/{name}-poster.jpg" muted loop playsinline preload="none" aria-hidden="true"></video>'

views=[]
for f,route in ROUTES.items():
    h=rd(f)
    m=re.search(r'<body([^>]*)>(.*)</body>',h,re.S)
    bc=re.search(r'class="([^"]*)"',m.group(1)); cls='view'+(' '+bc[1] if bc else '')
    b=m.group(2)
    b=re.sub(r'[ \t]*<script src="[\w/-]+\.js" defer></script>\n?','',b)
    # The search form is handled by script in the single-file build
    b=b.replace(' action="search.html" method="get"','')
    ids=set(re.findall(r'\bid="([^"]+)"',b))
    b=re.sub(r'(?<![\w-])(id|for|aria-labelledby|aria-describedby|aria-controls)="([^"]+)"',lambda m:f'{m[1]}="{route}-{m[2]}"',b)
    def link(m):
        h=m[1]
        if h=='#' or h.startswith(('http','data:','mailto:','tel:')): return m[0]
        page,_,a=h.partition('#')
        if page and page not in ROUTES: raise SystemExit('unknown link '+h)
        if not page:
            assert a in ids,(f,h); return f'href="#{route}-{a}"'
        t=ROUTES[page]; return f'href="#{t}-{a}"' if a else f'href="#{t}"'
    b=re.sub(r'href="([^"]*)"',link,b)
    b=re.sub(r'<img[^>]*src="assets/[\w-]+\.gif"[^>]*>',lambda m:video(m[0]),b)
    b=re.sub(r'assets/('+'|'.join(AS_JPG)+r')\.png',r'assets/\1.jpg',b)
    assert '<iframe' not in b,(f,'the single-file build cannot load other sites')
    assert '.gif' not in b,f
    assert set(re.findall(r'assets/([\w-]+)\.png',b))<={'map-pegman'},f
    hidden='' if route=='home' else ' hidden'
    views.append(f'<div class="{cls}" id="{route}"{hidden}>{b.rstrip()}\n</div>')

css='\n'.join(rd(x) for x in STYLES)
css=css.replace('.banner img','.banner :is(img, video)')
base=''':root { color-scheme: light; }
body { font-size: 16px; line-height: normal; }
img { max-width: none; }
'''

# The Arabic text and the language switch come first: the other scripts call them
js='\n'.join(rd(x) for x in ['locales/ar.js','i18n.js','script.js'])
js+='''
// Pages: one document, switched by the address hash
const views = [...document.querySelectorAll('.view')];
let current = null;

function wanted() {
  const name = location.hash.slice(1);
  const target = name ? document.getElementById(name) : null;
  return { target, view: target?.closest('.view') || views[0] };
}

// A short cross-fade between pages. show() reads the address itself, so quick repeat clicks end on the right page.
function route() {
  if (current && wanted().view !== current && document.startViewTransition && !reducedMotion.matches) {
    document.startViewTransition(show).ready.catch(() => {});
  } else show();
}

function show() {
  const { target, view } = wanted();
  const changed = view !== current;
  if (changed) {
    document.querySelectorAll('.mobile-menu[open]').forEach((menu) => menu.close());
    views.forEach((v) => {
      v.hidden = v !== view;
      v.querySelectorAll('video').forEach((video) => {
        const onScreen = v === view && (!video.classList.contains('hero__media') || video.classList.contains('is-active'));
        if (!onScreen) video.pause();
        else if (!reducedMotion.matches) { video.muted = true; video.play().catch(() => {}); }
      });
    });
    // Older browsers without view transitions still get a soft fade-in
    if (current && !document.startViewTransition && !reducedMotion.matches) view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease' });
    current = view;
    armReveals(view);
  }
  if (!target || target === view) window.scrollTo({ top: 0, behavior: 'instant' });
  else target.scrollIntoView({ behavior: changed ? 'instant' : 'smooth' });
  placeHeaders();
  growShowcases();
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const href = link.getAttribute('href');
  // Placeholder links have no destination yet; a link to the current address scrolls there again
  if (href === '#') event.preventDefault();
  else if (href === location.hash) { event.preventDefault(); route(); }
});
window.addEventListener('hashchange', route);
route();
'''
# Search and chat come after the page switching, which they rely on
js+='\n'+'\n'.join(rd(x) for x in ['search-index.js','search.js','chat.js'])

fonts=re.search(r'<link href="https://fonts\.googleapis\.com[^>]+>',rd('index.html')).group(0)
# Restores the saved language before anything is drawn
boot=re.search(r'<script data-lang-boot>.*?</script>',rd('index.html')).group(0)
page=f'''<title>PURL Website</title>
{boot}
{fonts}
<style>
{base}
{css}
</style>

{chr(10).join(views)}

<script>
{js}
</script>
'''
open(f'{out}/index.html','w').write(page)
refs=set(re.findall(r'assets/[\w.-]+',page)); files={'assets/'+x for x in os.listdir(f'{out}/assets')}
ids=re.findall(r'\bid="([^"]+)"',page)
bad=[h for h in re.findall(r'href="#([^"]+)"',page) if h not in ids]
print('page KB',len(page.encode())//1024,'refs',len(refs),'files',len(files))
print('missing',sorted(refs-files)); print('unused',sorted(files-refs)); print('dup ids',sorted({i for i in ids if ids.count(i)>1})); print('bad anchors',sorted(set(bad)))
print('has doctype/body tags', bool(re.search(r'<!doctype|<html|<body|<head>',page,re.I)))
