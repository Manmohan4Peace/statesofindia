"""Build site/assets/lang/<code>.js page dictionaries from pipeline/i18n.

pipeline/i18n/en.json   ordered list of English phrases (keys). Numbers are written {1}, {2}...
                        and names of states, regions and measures {A}, {B}... (see site/assets/tr.js).
pipeline/i18n/<code>.tsv  "<index>\t<translation>" lines, one per English phrase.
pipeline/i18n/keep.json  names that stay as they are in every language (people, party initials).

Usage: python3 pipeline/scripts/build_i18n.py   (prints coverage and any slot mismatches)
"""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
I18N = ROOT / 'pipeline' / 'i18n'
OUT = ROOT / 'site' / 'assets' / 'lang'
OUT.mkdir(exist_ok=True)
en = json.loads((I18N / 'en.json').read_text())
keep = json.loads((I18N / 'keep.json').read_text())
slots = lambda s: sorted(re.findall(r'\{(?:\d+|[A-Z])\}', s))

report = {}
for tsv in sorted(I18N.glob('*.tsv')):
    code = tsv.stem
    d, bad = {}, []
    for line in tsv.read_text().splitlines():
        if not line.strip():
            continue
        i, _, t = line.partition('\t')
        i = int(i)
        src = en[i]
        t = t.strip()
        if not t:
            continue
        if slots(src) != slots(t):
            bad.append((i, src, t))
            continue
        d[src] = t
    for k in keep:
        d.setdefault(k, k)
    (OUT / f'{code}.js').write_text(
        '/* StatesOfIndia page dictionary, built by pipeline/scripts/build_i18n.py. Machine-drafted; under review. */\n'
        f'(window.SOI_DICT = window.SOI_DICT || {{}})[{json.dumps(code)}] = ' + json.dumps(d, ensure_ascii=False, indent=0) + ';\n')
    n = sum(1 for k in en if k in d)
    report[code] = (n, len(en))
    print(f'{code}: {n}/{len(en)} phrases', '' if not bad else f'; {len(bad)} slot mismatches:')
    for b in bad:
        print('   ', b)
