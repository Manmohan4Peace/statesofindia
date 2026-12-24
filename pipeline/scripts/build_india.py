"""India's growth since 1960 and the 2047 aim, for the "India's journey to 2047" panel (site/assets/journey.js).
Raw files: raw/wb/wdi_<name>.json, World Development Indicators, fetched from
https://api.worldbank.org/v2/country/IND/indicator/<code>?format=json&per_page=100&date=1960:2025&source=2
Codes: gdp NY.GDP.MKTP.CD, gdp_real NY.GDP.MKTP.KD, gdp_pc NY.GDP.PCAP.CD, gdp_pc_real NY.GDP.PCAP.KD, life SP.DYN.LE00.IN.
Extreme poverty comes from site/data/wb_poverty.json, so run build_wb.py first.
The 2047 aims are from NITI Aayog, Vision for Viksit Bharat @ 2047: An Approach Paper (2024)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', 'wb'); DATA = os.path.join(HERE, '..', '..', 'site', 'data')

def wdi(name):
    rows = json.load(open(os.path.join(RAW, f'wdi_{name}.json')))[1]
    return sorted([int(r['date']), r['value']] for r in rows if r['value'] is not None)

def rnd(s, dp): return [[y, round(v, dp)] for y, v in s]
def times(s): return round(s[-1][1] / s[0][1], 1)

gdp, pc, life = wdi('gdp'), wdi('gdp_pc'), wdi('life')
def pace(s, aim):
    """Yearly growth in current US dollars: needed to reach the aim, and achieved over the last ten years (%)."""
    y, v = s[-1]; past = dict(s)[y - 10]
    return {'need': round(((aim / v) ** (1 / (2047 - y)) - 1) * 100, 1), 'past': round(((v / past) ** .1 - 1) * 100, 1)}

pov = [[y, v] for y, v, _ in json.load(open(os.path.join(DATA, 'wb_poverty.json')))['lines']['3.00']]
for s in (gdp, pc, life): assert s[0][0] == 1960, "series does not start in 1960, fetch it again"
out = {
    'target_year': 2047,
    'sources': {
        'wdi': {'name': 'World Bank, World Development Indicators', 'url': 'https://data.worldbank.org/country/india'},
        'pip': {'name': 'World Bank, Poverty and Inequality Platform', 'url': 'https://pip.worldbank.org/country-profiles/IND'},
        'aim': {'name': 'NITI Aayog approach paper, reported by India Business Portal (MEA)', 'url': 'https://indbiz.gov.in/india-sets-ambitious-target-to-become-a-us-30-trillion-economy-by-2047/'}},
    'measures': {
        'gdp': {'series': rnd([[y, v / 1e12] for y, v in gdp], 3), 'aim': 30, 'real_times': times(wdi('gdp_real')), 'pace': pace(gdp, 30e12)},
        'pc': {'series': rnd(pc, 0), 'aim': 18000, 'real_times': times(wdi('gdp_pc_real')), 'pace': pace(pc, 18000)},
        'life': {'series': rnd(life, 1)},
        'poverty': {'series': pov}}}
json.dump(out, open(os.path.join(DATA, 'india_growth.json'), 'w'), separators=(',', ':'))
print({k: (m['series'][0], m['series'][-1], m.get('real_times'), m.get('pace')) for k, m in out['measures'].items()})
