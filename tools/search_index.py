"""Writes search-index.js, the text the Search page and the chat assistant look through.

Run by tools/sync_shared.py, so run that after changing any page text.
"""
import json, re
import i18n
from html.parser import HTMLParser

# Pages that are not search results themselves
SKIP_PAGES = {'search.html'}
# Blocks repeated on many pages, or not worth finding
SKIP_CLASSES = {'newsletter', 'faq', 'cta', 'draft-note', 'form-card', 'toast', 'ticker', 'only-phone',
                'more-links', 'launch--more', 'location__cta'}  # links on to other pages
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
CATEGORY = {
    'food-ingredients.html': 'Ingredients', 'starches.html': 'Ingredients', 'glucose-syrups.html': 'Ingredients',
    'maltodextrins.html': 'Ingredients', 'bread-crumbs.html': 'Ingredients',
    'bakery-beverage-confectionery.html': 'Ingredients', 'bakery.html': 'Ingredients', 'beverage.html': 'Ingredients', 'confectionery.html': 'Ingredients', 'dairy.html': 'Ingredients', 'baby-foods.html': 'Ingredients', 'sauces.html': 'Ingredients', 'soups.html': 'Ingredients', 'dressings.html': 'Ingredients', 'dairy-baby-foods.html': 'Ingredients',
    'sauces-soups-dressings.html': 'Ingredients', 'meat-fish-poultry.html': 'Ingredients', 'meat.html': 'Ingredients', 'fish.html': 'Ingredients', 'poultry.html': 'Ingredients',
    'industries.html': 'Industries', 'bakery-confectionery.html': 'Industries', 'dairy-ice-cream.html': 'Industries',
    'beverages-instant-drinks.html': 'Industries', 'savory-foods-sauces-soups.html': 'Industries',
    'bio-solutions.html': 'Bio Solutions', 'paper-board.html': 'Bio Solutions', 'corrugated-board.html': 'Bio Solutions',
    'surface-wet-end.html': 'Bio Solutions', 'news.html': 'News & Media', **{f'news-{k}.html': 'News & Media' for k in ('fibre','sweeteners','clean-label','extracts','reformulation')},
}
# Page names as the menus call them
TITLES = {'index.html': 'Home'}


def clean(text):
    # Items still to be confirmed are not searchable
    text = re.sub(r'\[[^\]]*\]', '', text)
    return re.sub(r'\s+', ' ', text).strip()


class Reader(HTMLParser):
    """Collects the text of <main>, split into blocks that start at each heading."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.blocks, self.description = [], [], ''
        self.in_main, self.skipping, self.heading, self.section = False, None, None, ''

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta' and a.get('name') == 'description':
            self.description = a.get('content', '')
        if tag == 'main':
            self.in_main = True
        if not self.in_main:
            return
        if tag in ('br',):
            self.add(' ')
        if tag in VOID:
            return
        self.stack.append(tag)
        classes = set((a.get('class') or '').split())
        if self.skipping is None and (classes & SKIP_CLASSES or tag in ('button', 'a') and 'btn' in classes or tag == 'a' and 'text-link' in classes):
            self.skipping = len(self.stack)
        if self.skipping is not None:
            return
        if tag == 'section':
            self.section = a.get('id', '')
            self.blocks.append({'h': '', 'a': self.section, 't': ''})
        if tag == 'h2' and a.get('id') and not self.section:
            self.section = a['id']
        if tag in ('h1', 'h2', 'h3'):
            # An h1 is the top of the page. Otherwise link to the section, the heading, or the item around it.
            anchor = '' if tag == 'h1' else a.get('id') or self.section
            if tag == 'h1' or not self.blocks or self.blocks[-1]['h'] or self.blocks[-1]['t'].strip() and tag == 'h3':
                self.blocks.append({'h': '', 'a': anchor, 't': ''})
            elif a.get('id') and not self.blocks[-1]['a']:
                self.blocks[-1]['a'] = a['id']
            self.heading = len(self.stack)
        if tag == 'li' and a.get('id') and self.blocks:
            self.blocks.append({'h': '', 'a': a['id'], 't': ''})

    def handle_endtag(self, tag):
        if not self.in_main or tag in VOID:
            return
        if tag == 'main':
            self.in_main = False
            return
        if tag in self.stack:
            while self.stack and self.stack.pop() != tag:
                pass
        if self.skipping is not None and len(self.stack) < self.skipping:
            self.skipping = None
        if self.heading is not None and len(self.stack) < self.heading:
            self.heading = None
        self.add(' ')

    def handle_data(self, data):
        if self.in_main and self.skipping is None:
            self.add(data)

    def add(self, text):
        if self.skipping is not None:
            return
        if not self.blocks:
            self.blocks.append({'h': '', 'a': '', 't': ''})
        self.blocks[-1]['h' if self.heading is not None else 't'] += text


def entries(root, pages, arabic):
    strings = i18n.dictionary()[0] if arabic else {}
    index = []
    for page in pages:
        path = root / page
        if page in SKIP_PAGES or not path.exists():
            continue
        html = path.read_text()
        if arabic:
            html = i18n.translated_page(html)
        reader = Reader()
        reader.feed(html)
        title = re.search(r'<title>(.*?)</title>', html, re.S)[1].split('|')[0].strip().replace('&amp;', '&')
        if page in TITLES:
            title = i18n.translate(TITLES[page], strings)
        blocks = [{'h': clean(b['h']), 'a': b['a'], 't': clean(b['t'])} for b in reader.blocks]
        category = CATEGORY.get(page, 'Company')
        index.append({'page': page, 'title': title, 'category': category,
                      'description': clean(reader.description),
                      'blocks': [b for b in blocks if b['h'] or b['t']]})
    # The FAQs, listed under Contact Us
    contact = (root / 'contact.html').read_text()
    if arabic:
        contact = i18n.translated_page(contact)
    page = next(p for p in index if p['page'] == 'contact.html')
    for question, answer in re.findall(r'<details><summary><span>(.*?)</span></summary><div class="faq__answer">(.*?)</div>', contact, re.S):
        text = clean(re.sub(r'<[^>]+>', ' ', answer))
        page['blocks'].append({'h': clean(question), 'a': 'faq-title', 't': text})
    return index


def build(root, pages):
    index = {'en': entries(root, pages, False), 'ar': entries(root, pages, True)}
    data = json.dumps(index, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    (root / 'search-index.js').write_text('// Made by tools/search_index.py. Do not edit by hand.\nwindow.PURL_INDEX = ' + data + ';\n')
    print('search index:', len(index['en']), 'pages per language,', len(data.encode()) // 1024, 'KB')
