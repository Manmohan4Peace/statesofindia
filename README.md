# StatesOfIndia

The state of India, state by state.

**Better data for better lives in every state.** Compare every state, every sector, across time.
StatesOfIndia is a free site for comparing Indian states and union territories on public data, sector by sector and over the years you choose. Every figure carries its source, year and a quality grade.

## What is live (release 0.2)

| Page | File | What it does |
|---|---|---|
| Home | `site/index.html` | India's journey to 2047 (growth since 1960 and the Viksit Bharat aim, with a floating button that keeps it in reach), pick many states and a sector, India map, gap at a glance, sector shortcuts |
| Compare | `site/compare.html?s=bihar,kerala,punjab&sector=Health,Education` | Up to 8 states; up to 4 sectors at once (or all 16), also chosen from the home page; year range; per-state highlight cards; map; who leads; for each measure, every state ranked with yours coloured, trend lines over the chosen years, and a plain-language insight; CSV |
| Know the state | `site/state.html?s=kerala` | Highlights with ranks; Chief Minister, Governor or LG, High Court Chief Justice, assembly, seats in Parliament; compared with its own past, with a projection to 2030 and an 80% range; full profile by Social, Economic, Political, Infrastructure, Demography |
| Diagnose | `site/diagnose.html?s=bihar&lens=poor` | Why a state is poor, unequal or volatile: likely binding constraint with evidence for and against, industry complexity, growth record, district gaps, first tests of H1 to H6 |
| Indicator | `site/indicator.html?id=imr` | Every state ranked, trend lines, source note, CSV |
| Indicators | `site/indicators.html` | All measures by pillar and sector, searchable |
| Data and methods | `site/data.html` | Sources, rules, grades, projection method, caveats, downloads |
| About and roadmap | `site/about.html` | Hypothesis and next phases |

The interface can be switched to any of the 22 scheduled languages (`site/assets/i18n.js`). The strings are machine-drafted and need review by native speakers; twelve languages are complete and ten cover the main labels.

## Data

64 indicators for 36 states and union territories, from:

- **RBI, Handbook of Statistics on Indian States 2025-26** (published 30 November 2026): state income, growth, sector shares, prices, exports, unemployment (PLFS), rural wages, irrigation, foodgrain yield, milk, power, rail, roads, banking, state finances, SRS mortality, birth rate, fertility and life expectancy, NITI MPI, UDISE+ enrolment, forest cover, SDG India Index.
- **NFHS-5 (2019-21) and NFHS-4 (2015-16)**, state estimates via the DHS Program API.
- **NCRB, Crime in India 2023**, from a public compilation (to be re-checked against NCRB tables).
- **Census 2011**: urban share, and the map (district boundaries from SHRUG via District Insights, CC BY-NC-SA 4.0).
- **Office holders** (`pipeline/raw/profile.json`): public lists checked on 18 December 2026. Names carry each state's form of address (`cm_title`, `governor_title`: Shri, Smt., Thiru, Pu, or military rank).

The pipeline is in `pipeline/`. `pipeline/raw/` holds the source extracts (text of each RBI table, DHS API output). To rebuild the data files:

```
cd pipeline
python3 scripts/parse_all.py raw/rbi_text raw/rbi.json
python3 scripts/build_data.py      # writes site/data/states.json and states.csv (uses build_more.py)
python3 scripts/build_map.py       # writes site/data/map.json (needs shapely)
python3 scripts/build_districts.py # writes site/data/districts/*.json
python3 scripts/build_diagnose.py  # writes site/data/diagnose.json for the Diagnose page (needs numpy, pandas; run after build_data and build_districts)
python3 scripts/build_i18n.py     # writes site/assets/lang/<code>.js from pipeline/i18n (page translations)
python3 scripts/build_wb.py       # writes site/data/wb_poverty.json (World Bank PIP, India at $3.00 and $4.20 a day)
python3 scripts/build_india.py    # writes site/data/india_growth.json (World Bank WDI since 1960 and the 2047 aims; run after build_wb)
```

## App (installable, works offline)

`site/app/` is a phone-first app version of the site, served at `/app/` (for example statesofindia.org/app). It is a PWA: it installs to the home screen on Android, iPhone, iPad and desktop browsers, and works offline after the first visit. It has six tabs: Home, Compare (two states side by side by sector), States (profiles), Diagnose (the same tool as the website page, from `site/assets/diagnose.js`), Measures (every state ranked, trend, map) and Sources.

It reads the same `site/data/*.json` files and uses the same helpers and charts in `site/assets/core.js`, so a data rebuild updates the app too. App files: `index.html`, `app.js`, `app.css`, `manifest.webmanifest`, `sw.js` (offline cache; bump `VERSION` when app files change), `icons/`.

To try it locally: `cd site && python3 -m http.server 8000`, then open http://localhost:8000/app/. It is deployed with the site; nothing is in an app store.

## Running and hosting

The site is plain static HTML, CSS and JavaScript with no build step.

```
cd site && python3 -m http.server 8000     # http://localhost:8000
```

Host on Vercel, Netlify or Cloudflare Pages with the **output directory set to `site`** and no build command. `vercel.json` turns on clean URLs (`/compare?s=…`). To move to statesofindia.org later, add the domain in the host's dashboard and point the DNS records it shows at the registrar.

## Brand

Logo direction A ("Compare") from the brand kit. Navy `#14274E`, saffron `#F08A24`, green `#12855B`, cream `#FAF6EF`, Inter. Comparison colours: State A `#2F64B5`, State B `#D9741A` (checked for colour-blind separation and contrast).

## Contact

contact@statesofindia.org: corrections, data suggestions and questions. The address is in the site footer, on About (`about.html#contact`), under Known gaps on Data and methods, and on the app's Sources tab.

## Disclaimer

Data compiled from publicly available official sources and provided as is. Verify figures with the original source before use.
