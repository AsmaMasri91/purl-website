"""Arabic support: finds every piece of English on the pages, checks it against locales/ar/*.json,
and writes locales/ar.js (read by i18n.js) plus a side-by-side sheet for review.

Run by tools/sync_shared.py. Run on its own to list anything not yet translated:

    python3 tools/i18n.py

The way text is split into keys here must match i18n.js.
"""
import csv, json, pathlib, re, sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOCALES = ROOT / 'locales'

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
# Elements that can sit inside a sentence
INLINE = {'a', 'abbr', 'b', 'br', 'em', 'i', 'img', 'mark', 'small', 'span', 'strong', 'sub', 'sup'}
SKIP = {'script', 'style', 'svg', 'iframe', 'video', 'noscript'}
ATTRIBUTES = ('alt', 'placeholder', 'aria-label', 'aria-roledescription', 'title')


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs or []), parent, []


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.node = Node('#root')

    def handle_starttag(self, tag, attrs):
        child = Node(tag, attrs, self.node)
        self.node.children.append(child)
        if tag not in VOID:
            self.node = child

    def handle_startendtag(self, tag, attrs):
        self.node.children.append(Node(tag, attrs, self.node))

    def handle_endtag(self, tag):
        node = self.node
        while node and node.tag != tag:
            node = node.parent
        if node and node.parent:
            self.node = node.parent

    def handle_data(self, data):
        if self.node.children and isinstance(self.node.children[-1], str):
            self.node.children[-1] += data
        else:
            self.node.children.append(data)


def parse(html):
    tree = Tree()
    tree.feed(html)
    return tree.root


def collapse(text):
    return re.sub(r'\s+', ' ', text).strip()


def has_words(text):
    return bool(re.search(r'[A-Za-z]', text))


def elements(node):
    return [c for c in node.children if isinstance(c, Node)]


def text_of(node):
    return ''.join(c if isinstance(c, str) else text_of(c) for c in node.children)


def all_inline(node):
    return all(c.tag in INLINE and all_inline(c) for c in elements(node))


def is_unit(node):
    """True when the element's words are broken up by inline markup, so it is translated as one sentence."""
    kids = elements(node)
    if not kids or not all_inline(node):
        return False
    direct = any(isinstance(c, str) and has_words(c) for c in node.children)
    worded = any(has_words(text_of(c)) for c in kids)
    broken = any(c.tag == 'br' for c in kids)
    return (direct and (worded or broken)) or (broken and worded)


def serialize(node):
    out, n = [], 0
    for child in node.children:
        if isinstance(child, str):
            out.append(child)
            continue
        if child.tag == 'br' or not text_of(child).strip():
            out.append(f'<{n}/>')
        else:
            out.append(f'<{n}>{serialize(child)}</{n}>')
        n += 1
    return ''.join(out)


def walk(node, add):
    """Calls add(key) for each translatable piece below `node`."""
    for child in node.children:
        if isinstance(child, str):
            if has_words(child):
                add(collapse(child))
            continue
        if child.tag in SKIP or child.attrs.get('data-i18n') == 'off':
            continue
        for name in ATTRIBUTES:
            value = child.attrs.get(name)
            if value and has_words(value):
                add(collapse(value))
        if child.tag == 'meta' and child.attrs.get('name') == 'description':
            add(collapse(child.attrs.get('content', '')))
        if is_unit(child):
            add(collapse(serialize(child)))
            attributes_below(child, add)
        else:
            walk(child, add)


def attributes_below(node, add):
    for child in elements(node):
        for name in ATTRIBUTES:
            value = child.attrs.get(name)
            if value and has_words(value):
                add(collapse(value))
        attributes_below(child, add)


def page_strings(pages):
    """{key: [pages it appears on]} in reading order."""
    found = {}
    for page in pages:
        path = ROOT / page
        if path.exists():
            walk(parse(path.read_text()), lambda key: found.setdefault(key, []).append(page))
    return found


def dictionary():
    strings, plurals, source = {}, {}, {}
    for path in sorted((LOCALES / 'ar').glob('*.json')):
        data = json.loads(path.read_text())
        for key, value in data.items():
            if isinstance(value, dict):
                plurals[key] = value
            else:
                assert strings.get(key, value) == value, f'{path.name}: two translations for {key!r}'
                strings[key] = value
                source.setdefault(key, path.stem)
    return strings, plurals, source


def script_keys():
    """English passed to the translate helpers in the scripts."""
    keys = []
    for name in ('script.js', 'search.js', 'chat.js', 'i18n.js'):
        code = (ROOT / name).read_text() if (ROOT / name).exists() else ''
        for match in re.finditer(r"""\b(?:tr|N_)\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")""", code):
            raw = match[1] if match[1] is not None else match[2]
            keys.append(raw.replace("\\'", "'").replace('\\"', '"').replace('\\n', '\n'))
    return keys


def translate(text, strings):
    """Arabic for a plain piece of text, used for the search index."""
    return strings.get(collapse(text), text)


def rebuild(node, text):
    """Fills an element from a translated sentence, keeping its own links and spans."""
    kids = elements(node)
    parts, start = [], 0
    for match in re.finditer(r'<(\d+)/>|<(\d+)>(.*?)</\2>', text, re.S):
        if match.start() > start:
            parts.append(text[start:match.start()])
        index = int(match[1] if match[1] is not None else match[2])
        if index < len(kids):
            if match[2] is not None:
                rebuild(kids[index], match[3])
            parts.append(kids[index])
        start = match.end()
    if start < len(text):
        parts.append(text[start:])
    node.children = parts


def apply(node, strings):
    for i, child in enumerate(node.children):
        if isinstance(child, str):
            if has_words(child) and collapse(child) in strings:
                node.children[i] = f' {strings[collapse(child)]} '
            continue
        if child.tag in SKIP or child.attrs.get('data-i18n') == 'off':
            continue
        if child.tag == 'meta' and child.attrs.get('name') == 'description':
            child.attrs['content'] = translate(child.attrs.get('content', ''), strings)
        if is_unit(child):
            key = collapse(serialize(child))
            if key in strings:
                rebuild(child, strings[key])
        else:
            apply(child, strings)


def to_html(node):
    if isinstance(node, str):
        return node.replace('&', '&amp;').replace('<', '&lt;')
    inner = ''.join(to_html(c) for c in node.children)
    if node.tag == '#root':
        return inner
    attrs = ''.join(f' {k}' if v is None else f' {k}="{v.replace("&", "&amp;").replace(chr(34), "&quot;")}"' for k, v in node.attrs.items())
    return f'<{node.tag}{attrs}>' + ('' if node.tag in VOID else f'{inner}</{node.tag}>')


def translated_page(html):
    """The page as it reads in Arabic."""
    strings = dictionary()[0]
    tree = parse(html)
    apply(tree, strings)
    return to_html(tree)


def build(pages, quiet=False):
    strings, plurals, source = dictionary()
    found = page_strings(pages)
    missing = [k for k in found if k not in strings]
    missing += [k for k in dict.fromkeys(script_keys()) if k not in strings and k not in plurals]
    LOCALES.mkdir(exist_ok=True)
    images = {}
    # An Arabic version of a picture is used as soon as the file exists, e.g. assets/al-ghurair-logo-ar.svg
    for path in sorted((ROOT / 'assets').glob('*-ar.*')):
        english = path.name.replace('-ar.', '.')
        if (ROOT / 'assets' / english).exists():
            images[f'assets/{english}'] = f'assets/{path.name}'
    data = json.dumps({'strings': strings, 'plurals': plurals, 'images': images}, ensure_ascii=False, separators=(',', ':'), sort_keys=True).replace('<', '\\u003c')
    (LOCALES / 'ar.js').write_text('// Made by tools/i18n.py from locales/ar/*.json. Do not edit by hand.\n'
                                   'window.PURL_LOCALES = { ar: ' + data + ' };\n')
    with open(LOCALES / 'arabic-review.csv', 'w', newline='', encoding='utf-8-sig') as sheet:
        out = csv.writer(sheet)
        out.writerow(['Section', 'English', 'Arabic', 'Reviewer comment'])
        for key, value in sorted(strings.items(), key=lambda item: source[item[0]]):
            out.writerow([source[key], key, value, ''])
        for key, forms in plurals.items():
            out.writerow(['plurals', key, ' | '.join(f'{form}: {text}' for form, text in forms.items()), ''])
    unused = [k for k in strings if k not in found and k not in script_keys()]
    if not quiet:
        print(f'arabic: {len(strings)} strings, {len(plurals)} plural sets, {len(missing)} missing, {len(unused)} unused')
    return missing, unused, found


if __name__ == '__main__':
    sys.path.insert(0, str(ROOT / 'tools'))
    pages = sorted(p.name for p in ROOT.glob('*.html'))
    missing, unused, _ = build(pages)
    for key in missing:
        print('MISSING', repr(key))
    if '--unused' in sys.argv:
        for key in unused:
            print('unused', repr(key))
