"""World Bank Poverty and Inequality Platform (PIP): India poverty headcount at $3.00 and $4.20 a day (2021 PPP).
Raw files: raw/wb/pip_3.json and raw/wb/pip_4.2.json, fetched from
https://api.worldbank.org/pip/v1/pip?country=IND&year=all&povline=<line>&fill_gaps=false&ppp_version=2021&format=json
PIP publishes India at national level only; there are no state estimates in PIP."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', 'wb'); OUT = os.path.join(HERE, '..', '..', 'site', 'data', 'wb_poverty.json')
lines = {}
for key, f in (('3.00', 'pip_3.json'), ('4.20', 'pip_4.2.json')):
    rows = [r for r in json.load(open(os.path.join(RAW, f))) if r['reporting_level'] == 'national']
    lines[key] = [[r['reporting_year'], round(r['headcount'] * 100, 1), r['survey_acronym']] for r in sorted(rows, key=lambda r: r['reporting_year'])]
json.dump({'source': 'World Bank, Poverty and Inequality Platform (2021 PPP)', 'url': 'https://pip.worldbank.org/country-profiles/IND',
           'note': 'Share of people living on less than $3.00 a day (the international extreme poverty line) and $4.20 a day (the line for lower-middle-income countries), in 2021 prices adjusted for purchasing power. Based on NSS consumption surveys up to 2011-12 and the Household Consumption Expenditure Surveys of 2022-23 and 2023-24. The World Bank publishes these lines for India as a whole, not for states.',
           'lines': lines}, open(OUT, 'w'), indent=0)
print({k: v[-1] for k, v in lines.items()})
