# StatesOfIndia

Compare states. Plan better.

**Why are states poor, unequal and volatile? How can they become rich, equal and stable?**
StatesOfIndia is a free site that puts any two Indian states side by side on public data: income, jobs, health, schooling, women's lives, infrastructure and state finances. Every figure carries its source, year and a quality grade.

## What is live (phase 1)

| Page | File | What it does |
|---|---|---|
| Home | `site/index.html` | Pick two states, popular comparisons, the gap at a glance |
| Compare states | `site/compare.html?a=bihar&b=tamil-nadu` | Side-by-side values, ranks (all states and peer group), where every state sits, "years behind", CSV |
| State profiles | `site/state.html?s=kerala` | Key facts, strongest and weakest areas relative to peers, all indicators |
| Indicator | `site/indicator.html?id=imr` | Every state ranked, trend lines, source note, CSV |
| Indicators | `site/indicators.html` | All measures by pillar and sector, searchable |
| Data and methods | `site/data.html` | Sources, rules, grades, caveats, full downloads |
| About and roadmap | `site/about.html` | Hypothesis and phases 2 to 4 |

## Data

48 indicators for 36 states and union territories, from:

- **RBI, Handbook of Statistics on Indian States 2025-26** (published 30 November 2026): state income, growth, sector shares, exports, unemployment (PLFS), power, rail, roads, bank branches, state finances, SRS mortality, fertility and life expectancy, NITI MPI, UDISE+ enrolment, SDG India Index.
- **NFHS-5 (2019-21) and NFHS-4 (2015-16)**, state estimates via the DHS Program API: stunting, anaemia, schooling, land and phone ownership, bank accounts, child marriage, spousal violence, household amenities.
- **Census 2011**: urban share, summed from district data harmonised by SHRUG (Development Data Lab).

The pipeline is in `pipeline/`. `pipeline/raw/` holds the source extracts (text of each RBI table, DHS API output). To rebuild the data files:

```
cd pipeline
python3 scripts/parse_all.py raw/rbi_text raw/rbi.json
python3 scripts/build_data.py      # writes site/data/states.json and states.csv
```

## Running and hosting

The site is plain static HTML, CSS and JavaScript with no build step.

```
cd site && python3 -m http.server 8000     # http://localhost:8000
```

Host on Vercel, Netlify or Cloudflare Pages with the **output directory set to `site`** and no build command. `vercel.json` turns on clean URLs (`/compare?a=…`). To move to statesofindia.org later, add the domain in the host's dashboard and point the DNS records it shows at the registrar.

## Brand

Logo direction A ("Compare") from the brand kit. Navy `#14274E`, saffron `#F08A24`, green `#12855B`, cream `#FAF6EF`, Inter. Comparison colours: State A `#2F64B5`, State B `#D9741A` (checked for colour-blind separation and contrast).

## Disclaimer

Data compiled from publicly available official sources and provided as is. Verify figures with the original source before use.
