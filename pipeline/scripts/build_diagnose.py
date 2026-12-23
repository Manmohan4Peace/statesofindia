"""Extra measures for the Diagnose page: site/data/diagnose.json.

Reads site/data/states.json (run build_data.py first), the RBI extract, the district files and three small
SHRUG 2.2 extracts in pipeline/raw/shrug (Economic Census 2013 jobs by industry, Census 2011 workers, industry names;
Development Data Lab, CC BY-NC-SA 4.0). Every measure written here is worked out from those published figures,
so all carry grade C, and the older ones carry "dated": true. Nothing is estimated or filled in: a state without
the inputs has no value.

The tests themselves (peers, scarce, stuck, matters) run in the browser, in site/assets/diagnose.js.
"""
import json, math, os, sys
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw'); SITE = os.path.join(HERE, '..', '..', 'site', 'data')
sys.path.insert(0, HERE)
from build_map_consts import C2S, TG, LA
D = json.load(open(os.path.join(SITE, 'states.json'))); SER, VAL = D['series'], D['values']
RBI = json.load(open(os.path.join(RAW, 'rbi.json')))
DIST = json.load(open(os.path.join(SITE, 'districts', 'all.json')))
SLUGS = [s['slug'] for s in D['states']]
st = lambda i: 'telangana' if i in TG else 'ladakh' if i in LA else C2S[i[:2]]
SHRUG = 'https://www.devdatalab.org/shrug_download/'
EC = dict(source='Economic Census 2013, via SHRUG 2.2 (Development Data Lab)', url=SHRUG, year='2013', dated=True)
PC = dict(source='Census 2011, via SHRUG 2.2 (Development Data Lab)', url=SHRUG, year='2011', dated=True)
measures, values = [], {}

def add(id, label, unit, dir, vals, note, dp=1, **kw):
    vals = {k: round(float(v), 4) for k, v in vals.items() if k in SLUGS and v is not None and math.isfinite(v)}
    measures.append(dict(id=id, label=label, unit=unit, dir=dir, dp=dp, grade='C', note=note, **kw)); values[id] = vals

def ys(id, s, lo='0', hi='9999'):
    """Yearly series as sorted (year, value), years between lo and hi."""
    return [(y, v) for y, v in sorted((SER.get(id, {}).get(s) or {}).items()) if v is not None and lo <= y <= hi]

def consecutive(a, b): return int(b[:4]) - int(a[:4]) == 1

# ---------------------------------------------------------------- growth record (real income per person)
GSRC = dict(source='Worked out from RBI, Handbook of Statistics on Indian States 2025-26', url=next(i['url'] for i in D['indicators'] if i['id'] == 'pcnsdp_k'))
LAST = '2024-25'   # same end year for every state; 2025-26 exists for only some
record, sd, worst, down, pace = {}, {}, {}, {}, {}
for s in SLUGS + ['india']:
    p = ys('pcnsdp_k', s, '2011-12', LAST)
    if len(p) < 10: continue
    g = [(b[0], (b[1] / a[1] - 1) * 100) for a, b in zip(p, p[1:]) if consecutive(a[0], b[0])]
    x = np.array([v for _, v in g]); w = min(g, key=lambda t: t[1])
    lv = dict(p); pre = lv.get('2019-20'); rec = None
    if pre:
        after = [y for y, v in p if y > '2019-20' and v >= pre]
        rec = after[0] if after else 'not yet'
    cut = '2018-19'; r = dict(growth=[[y, round(v, 2)] for y, v in g], sd=round(float(x.std(ddof=1)), 2), worst=[w[0], round(w[1], 2)],
        down=int((x < 0).sum()), n=len(g), recovered=rec, last=p[-1][0])
    if cut in lv:
        n1, n2 = int(cut[:4]) - 2011, int(p[-1][0][:4]) - 2018
        r['before'] = round(((lv[cut] / p[0][1]) ** (1 / n1) - 1) * 100, 2); r['after'] = round(((p[-1][1] / lv[cut]) ** (1 / n2) - 1) * 100, 2)
    r['avg'] = round(((p[-1][1] / p[0][1]) ** (1 / (int(p[-1][0][:4]) - 2011)) - 1) * 100, 2)
    # Hausmann, Pritchett and Rodrik (2005) filter: 7 years before and 7 after. Only 2018-19 can be tested, and only with 2025-26 data.
    f = dict(ys('pcnsdp_k', s))
    if all(y in f for y in ('2011-12', '2018-19', '2025-26')):
        slope = lambda a, b: np.polyfit(range(8), [math.log(f[f'{y}-{(y + 1) % 100:02d}']) for y in range(a, b + 1)], 1)[0] * 100
        g0, g1 = slope(2011, 2018), slope(2018, 2025); peak = max(v for y, v in f.items() if y <= '2018-19')
        r['hpr'] = dict(before=round(g0, 2), after=round(g1, 2), ok=bool(g1 >= 3.5 and g1 - g0 >= 2 and f['2025-26'] >= peak))
    record[s] = r
    if s != 'india': sd[s], worst[s], down[s], pace[s] = r['sd'], r['worst'][1], r['down'], r['avg']
add('x_sd', 'Size of yearly swings in income growth', 'percentage points', -1, sd, f'Standard deviation of yearly growth in real per capita NSDP, 2012-13 to {LAST}. Includes the 2020-21 pandemic fall.', year=f'2012-13 to {LAST}', **GSRC)
add('x_worst', 'Worst single year of income growth', '%', 1, worst, 'Lowest yearly growth in real per capita NSDP in the same years.', year=f'2012-13 to {LAST}', **GSRC)
add('x_avg', 'Average yearly growth in real income per person', '%', 1, pace, 'Compound growth of real per capita NSDP from 2011-12.', year=f'2011-12 to {LAST}', **GSRC)

def swing(id, label, unit, note, pct=True, lo='2011', hi='9999', dp=1):
    out = {}
    for s in SLUGS:
        p = ys(id, s, lo, hi)
        # A one-year fall to under 40% of the years on both sides is read as a slip in the source table, not a real swing
        # (RBI Table 177 prints implausibly low 2024-25 exports for seven northern states and UTs, all back to normal in 2025-26).
        if pct:
            bad = [i for i in range(1, len(p) - 1) if p[i][1] < .4 * min(p[i - 1][1], p[i + 1][1])]
            if bad: print('  skipped as a likely source slip:', id, s, [p[i] for i in bad])
            p = [q for i, q in enumerate(p) if i not in bad]
        c = [((b[1] / a[1] - 1) * 100 if pct else b[1] - a[1]) for a, b in zip(p, p[1:]) if consecutive(a[0], b[0]) and (a[1] or not pct)]
        if len(c) >= 5: out[s] = np.std(c, ddof=1)
    yy = [y for s in out for y, _ in ys(id, s, lo, hi)]
    add('x_' + id + '_sd', label, unit, -1, out, note, dp=dp, year=f'{min(yy)} to {max(yy)}', source='Worked out from ' + next(i['source'] for i in D['indicators'] if i['id'] == id), url=next(i['url'] for i in D['indicators'] if i['id'] == id))
swing('food_yield', 'Swings in foodgrain yield', 'percentage points', 'Standard deviation of the yearly % change in foodgrain yield. A stand-in for exposure to rain and weather.')
swing('exports', 'Swings in merchandise exports', 'percentage points', 'Standard deviation of the yearly % change in exports, in US dollars. Small exporters swing more, because one buyer or product can move the total. One-year slips in the source table are left out.')
swing('fd', 'Swings in the fiscal deficit', 'points of GSDP', 'Standard deviation of the yearly change in the fiscal deficit as a share of GSDP. Leaves out 2024-25, which is a revised estimate.', pct=False, hi='2023-99')
swing('cpi', 'Swings in inflation', 'percentage points', 'Standard deviation of the yearly change in consumer price inflation.', pct=False)

# ---------------------------------------------------------------- workers (Census 2011)
W = pd.read_csv(os.path.join(RAW, 'shrug', 'pca11_district_workers.csv')).assign(st=lambda d: d.id.map(st)); w = W.drop(columns='id').groupby('st').sum()
add('x_farmw', 'Workers whose main or part-time work is farming', '% of workers', -1, w.farm / w.work * 100, 'Cultivators and farm labourers, main and marginal, as a share of all workers. The latest Census count; PLFS shares are not on the site yet.', **PC)
add('x_wwork', "Women's work rate as a share of men's", '%', 1, (w.work_f / w.pop_f) / (w.work_m / w.pop_m) * 100, "Women who work per 100 women, divided by the same figure for men. Counts farm and home-based work, so a high figure does not mean good jobs. PLFS participation is not on the site yet.", dp=0, **PC)
# Output per worker outside farming relative to farming, both for 2011
n2s = {}
norm = lambda t: ''.join(c for c in t.lower().replace('&', 'and') if c.isalpha())
for s in D['states']: n2s[norm(s['name'])] = s['slug']
alias = {'andamanandnicobarislands': 'andaman-nicobar', 'jammuandkashmir': 'jammu-kashmir', 'orissa': 'odisha', 'pondicherry': 'puducherry'}
tab = lambda t: {n2s.get(norm(k), alias.get(norm(k))): v.get('2011-12') for k, v in RBI[t]['Current Prices'].items()}
va, ag = tab('t025'), tab('t029'); gap = {}
for s in w.index:
    if va.get(s) and ag.get(s):
        a = ag[s] / va[s]; f = w.farm[s] / w.work[s]; gap[s] = ((1 - a) / (1 - f)) / (a / f)
gap.pop('jammu-kashmir', None)  # 2011-12 output covers Ladakh, the worker count here does not
add('x_secgap', 'Output per worker outside farming, compared with farming', 'times', -1, gap, 'Non-farm value added per non-farm worker divided by farm value added per farm worker. Output is RBI for 2011-12, workers are Census 2011. A large gap means those left in farming are shut out of better-paid work.',
    source='Worked out from RBI Handbook and Census 2011 (via SHRUG 2.2)', url=SHRUG, year='2011-12', dated=True)

# ---------------------------------------------------------------- gaps between women and men, and between places
diff = lambda a, b, f: {s: f(VAL[a][s], VAL[b][s]) for s in VAL[a] if s in VAL[b] and VAL[b][s]}
def from_site(a):
    i = next(x for x in D['indicators'] if x['id'] == a)
    return dict(source='Worked out from ' + i['source'], url=i['url'], year=i['year'])
add('x_schgap', "Women's years of schooling as a share of men's", '%', 1, diff('w_yrs', 'm_yrs', lambda a, b: a / b * 100), 'Median years, women and men aged 15 to 49. 100% means no gap.', dp=0, **from_site('w_yrs'))
add('x_landgap', "Women's land ownership as a share of men's", '%', 1, diff('w_land', 'm_land', lambda a, b: a / b * 100), 'Share of women who own land alone or jointly, divided by the share of men who do.', dp=0, **from_site('w_land'))
add('x_ufgap', 'Extra unemployment among urban women', 'percentage points', -1, diff('ur_urban_f', 'ur_urban', lambda a, b: a - b), "Urban women's unemployment rate minus the rate for all urban workers.", **from_site('ur_urban_f'))
add('x_wagegap', 'Non-farm wage compared with farm wage, rural men', 'times', -1, diff('wage_nonagri', 'wage_agri', lambda a, b: a / b), 'Daily wage for non-farm labour divided by the wage for farm labour.', dp=2, **from_site('wage_agri'))
pop = dict(zip(W.id, W['pop']))
places = {}
def spread(id):
    """Average for the worst-off fifth of people, by district, minus the average for the best-off fifth."""
    out = {}; ind = DIST['values'][id]; by = {}
    for i, v in ind.items():
        if i in pop and v and v[0] is not None: by.setdefault(st(i), []).append((v[0], pop[i], i))
    for s, l in by.items():
        if len(l) < 5: continue
        l.sort(); tot = sum(x[1] for x in l)
        def fifth(seq):
            need, acc = tot / 5, 0
            left = need
            for v, p, _ in seq:
                t = min(p, left); acc += v * t; left -= t
                if left <= 0: break
            return acc / need
        out[s] = abs(fifth(l[::-1]) - fifth(l))
        if id == 'mpi_h': places[s] = [[DIST['districts'][i]['n'], v] for v, _, i in l]
    return out
DS = dict(url=D['indicators'][0]['url'], year='2019-21')
MPIU = next(i['url'] for i in D['indicators'] if i['id'] == 'mpi')
add('x_dmpi', 'Poverty gap between districts', 'percentage points', -1, spread('mpi_h'), 'Multidimensional poverty in the districts where the poorest fifth of people live, minus the districts where the least poor fifth live. States with fewer than five districts are left out.', source='Worked out from NITI Aayog, National MPI 2023, district tables', url=MPIU, year='2019-21')
NF = next(i['url'] for i in D['indicators'] if i['id'] == 'w_sec')
add('x_dsch', "Gap between districts in women's schooling", 'percentage points', -1, spread('h15'), 'Women with 10 or more years of schooling: best fifth of districts by population minus the worst fifth.', source='Worked out from NFHS-5 district fact sheets', url=NF, year='2019-21')

# ---------------------------------------------------------------- industry complexity (Economic Census 2013)
E = pd.read_csv(os.path.join(RAW, 'shrug', 'ec13_district_industry.csv')); IND = range(1, 91)
dn = pd.read_csv(os.path.join(RAW, 'shrug', 'shric_descriptions.csv')); DESC = dict(zip(dn.shric.astype(int), dn.shric_desc))
X = E.set_index('id')[[f's{i}' for i in IND]].fillna(0); X.columns = IND          # blank = no jobs: industry columns sum to the district total
assert (X.sum(axis=1) - E.set_index('id').emp_all).abs().max() < 2
S = X.groupby(st).sum(); MINP = 20000; MINS = 200000
def rca(m, share): return m.div(m.sum(axis=1), axis=0) / share
nat = X.sum() / X.values.sum()
P = X[X.sum(axis=1) >= MINP]; M = (rca(P, nat) >= 1) * 1.0
kd, ku, m = M.sum(axis=1).values, M.sum().values, M.values
A = (m / ku).T @ (m / kd[:, None]); ev, vec = np.linalg.eig(A); pci = vec[:, np.argsort(-ev.real)[1]].real
if np.corrcoef(m @ pci / kd, np.log(P.sum(axis=1)))[0, 1] < 0: pci = -pci        # larger job markets hold more know-how
pci = pd.Series((pci - pci.mean()) / pci.std(), IND)
co = m.T @ m; phi = co / np.maximum.outer(ku, ku); np.fill_diagonal(phi, 0)          # proximity: chance that two industries share a district
R = rca(S, nat); Ms = (R >= 1) * 1.0
raw = (Ms @ pci.values) / Ms.sum(axis=1); ok = S.sum(axis=1) >= MINS
eci = (raw - raw[ok].mean()) / raw[ok].std()
dens = pd.DataFrame((Ms.values @ phi) / phi.sum(axis=0), S.index, IND)
# Industries that can grow by selling outside the state. Mining, farming, utilities, government-type and purely local services are left out.
TRADE = [*range(5, 12), *range(13, 19), *range(21, 33), 59, 61, 63, 64, 72, 73, 74, 77, 78, 87]
SHORT = {72: 'Machinery, instruments, electronics, paper and wood products', 73: 'Software, data processing and consulting', 87: 'Business services, call centres and architecture', 64: 'Telecoms', 74: 'Research and scientific services', 59: 'Storage and warehousing', 61: 'Support services for transport',
    63: 'Courier services', 77: 'Technical testing', 78: 'Advertising', 24: 'Stone, cement and glass', 26: 'Precious and non-ferrous metals', 13: 'Textiles', 14: 'Clothing', 6: 'Vegetable and animal oils', 5: 'Meat processing', 8: 'Grain milling', 25: 'Iron and steel', 27: 'Metal casting', 28: 'Domestic appliances', 29: 'Consumer electronics', 30: 'Vehicles and transport equipment', 31: 'Furniture', 32: 'Sports goods', 23: 'Man-made fibres', 21: 'Pharmaceuticals', 22: 'Chemicals', 15: 'Leather', 16: 'Footwear', 17: 'Saw milling', 18: 'Printing', 10: 'Food products', 11: 'Beverages', 9: 'Animal feed', 7: 'Dairy products'}
nm = lambda i: SHORT.get(i, DESC[i])
z = lambda v: (v - v.mean()) / v.std()
comp = {}
for s in S.index[ok]:
    big = [i for i in IND if R.loc[s, i] >= 1 and S.loc[s, i] >= 2000 and i in TRADE]
    strong = sorted(big, key=lambda i: -R.loc[s, i])[:6]
    cand = [i for i in TRADE if R.loc[s, i] < 1]
    c = pd.Series({i: pci[i] for i in cand}); d = dens.loc[s, cand]
    c = c[c > raw[s]]                                                              # more complex than today's mix ...
    c = c[d[c.index] >= d.median()]                                                # ... and in the closer half of what it does not yet do
    near = (z(d[c.index]) + z(c)).sort_values(ascending=False).index[:6] if len(c) > 2 else c.index
    comp[s] = dict(eci=round(float(eci[s]), 2), diversity=int(Ms.loc[s].sum()), jobs=int(S.loc[s].sum()),
        strengths=[[nm(i), round(float(R.loc[s, i]), 1), int(S.loc[s, i]), round(float(pci[i]), 2)] for i in strong],
        near=[[nm(i), round(float(R.loc[s, i]), 2), round(float(dens.loc[s, i]), 2), round(float(pci[i]), 2)] for i in near])
inc = {s: math.log(VAL['pcnsdp'][s]) for s in comp if s in VAL['pcnsdp']}
ks = list(inc); fit = np.polyfit([comp[s]['eci'] for s in ks], [inc[s] for s in ks], 1); r = np.corrcoef([comp[s]['eci'] for s in ks], [inc[s] for s in ks])[0, 1]
for s in ks: comp[s]['gap'] = round((math.exp(inc[s] - np.polyval(fit, comp[s]['eci'])) - 1) * 100)   # income above (+) or below (-) what the job mix would suggest, %
for n, s in enumerate(sorted(comp, key=lambda s: -comp[s]['eci'])): comp[s]['rank'] = n + 1
add('x_eci', 'Industry complexity score', 'score, average 0', 1, {s: c['eci'] for s, c in comp.items()}, f'Our calculation with the Growth Lab method, from jobs in 90 industry groups across {len(P)} districts. It is not the Atlas score, which uses exports by product. States and UTs with under 200,000 non-farm jobs are left out.', dp=2, **EC)
add('x_div', 'Industries the state is specialised in', 'of 90', 1, {s: c['diversity'] for s, c in comp.items()}, 'Industry groups with a larger share of jobs than in India as a whole.', dp=0, **EC)
def group(ids): return S.loc[ok, ids].sum(axis=1).div(S[ok].sum(axis=1)) / (nat[ids].sum())
add('x_powerjobs', 'Jobs in electricity-heavy industries, compared with India', 'times', 1, group([22, 23, 24, 25, 26, 27]), 'Chemicals, man-made fibres, stone and cement, iron and steel, other metals, metal casting. The grouping is our judgement. 1 is the Indian average.', dp=2, **EC)
add('x_skilljobs', 'Jobs in skill-heavy industries, compared with India', 'times', 1, group([21, 29, 66, 67, 73, 74, 75, 76, 77, 78, 87]), 'Software, finance, law, accounting, research, business services, pharmaceuticals, electronics. The grouping is our judgement. 1 is the Indian average.', dp=2, **EC)
hired = E.assign(st=E.id.map(st)).groupby('st')[['emp_hired', 'emp_all', 'emp_f']].sum()
add('x_hired', 'Non-farm workers who are hired', '% of non-farm workers', 1, hired.emp_hired / hired.emp_all * 100, 'The rest are owners and unpaid family helpers. A stand-in for access to wage jobs; it does not show whether jobs are formal.', **EC)
add('x_femjobs', 'Women among non-farm workers', '%', 1, hired.emp_f / hired.emp_all * 100, 'Women as a share of all non-farm workers.', **EC)

out = dict(generated=D['generated'], measures=measures, values=values, record=record, places=places, complexity=comp,
    complexity_info=dict(districts=len(P), industries=90, r_income=round(float(r), 2), n=len(ks)))
json.dump(out, open(os.path.join(SITE, 'diagnose.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('diagnose.json', os.path.getsize(os.path.join(SITE, 'diagnose.json')), 'bytes;', len(measures), 'measures;', out['complexity_info'])
