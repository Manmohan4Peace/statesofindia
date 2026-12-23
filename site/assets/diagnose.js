/* StatesOfIndia: the Diagnose tool, shared by the website page (diagnose.html) and the app (#/diagnose).
   Method: growth diagnostics (Hausmann, Rodrik and Velasco) as a set of branches, each read through published
   signals. Every signal takes up to three tests against the data in states.json and diagnose.json:
     scarce  - at least 7 in 10 of the state's peers do better (peers: the 10 nearest in income and population)
     stuck   - it improved less than the middle state did, over the last five years or last two survey rounds
     matters - across states it moves with the problem being studied, in the expected direction
   Flagged = scarce, and stuck or matters. Nothing here is a causal finding. */
const DIAG = (() => {
  const { esc, show, unit } = SOI;
  let D, X, OUT;                                    // states.json, diagnose.json, outcome values for each lens
  const own = {}, M = {};                           // measure lookup
  const PEERS = 10, SCARCE = .7, MATTERS = .35, MINPOP = 1;

  /* ---------- what each lens looks at ---------- */
  const B = {
    skills: { name: 'Skills and health', group: 'low', ids: ['ger_sec', 'w_sec', 'm_sec', 'stunting', 'imr'], hippo: 'x_skilljobs', h: ['H2'],
      why: 'Firms cannot find healthy, schooled workers, so new kinds of work do not start.',
      expect: 'Schooled workers would earn much more than others, and firms would import staff or train them at high cost.',
      ask: 'Do employers leave skilled posts empty? Or do schooled people leave the state because there are no jobs for them? The second would point away from skills.',
      gap: 'Learning scores and pay by education are not on the site yet.' },
    infra: { name: 'Power and transport', group: 'low', ids: ['power_pc', 'hh_elec', 'roads', 'rail'], hippo: 'x_powerjobs', h: [],
      why: 'Production costs too much because power is short or goods are slow to move.',
      expect: 'Firms would run their own generators, and industries that need much power or freight would be missing.',
      ask: 'How many hours is power cut to factories? What does it cost to move a container to the nearest port?',
      gap: 'Power cuts, tariffs and freight costs are not on the site. Low power use can also be a result of few factories. Road and rail length per person favours thinly settled states.' },
    farm: { name: 'Farm productivity and water', group: 'low', ids: ['irrigation', 'food_yield', 'milk_pc', 'wage_agri'], h: ['H1'],
      why: 'Low farm output keeps most families poor and releases few workers or savings for other work.',
      expect: 'Yields and farm wages would trail peers, and they would rise where water reaches.',
      ask: 'Is water, market access or plot size the limit? Would higher yields raise pay, or only output?',
      gap: 'Farm household income and plot size are not on the site.' },
    law: { name: 'Law, order and state capacity', group: 'keep', ids: ['conviction', 'chargesheet', 'violent_crime', 'murder'], h: ['H5'],
      why: 'Investors doubt they can enforce a contract or keep what they earn.',
      expect: 'Firms would stay small, pay for private security and avoid long contracts.',
      ask: 'How long does a commercial case take? Which permits hold up projects?',
      gap: 'Court delays, police strength, corruption and permit times are not on the site. Crime figures depend on how much crime is reported and registered.' },
    fiscal: { name: 'Room in the state budget', group: 'keep', ids: ['capex', 'otr', 'interest', 'debt', 'fd'], h: ['H4'],
      why: 'Debt and interest crowd out the roads, power and services that private firms rely on.',
      expect: 'Capital spending would be the first thing cut in a tight year.',
      ask: 'What share of the budget is already committed to salaries, pensions, interest and power subsidies?',
      gap: 'Power company losses and unpaid bills are not included.' },
    know: { name: 'Know-how and new industries', group: 'keep', ids: ['x_eci', 'x_div', 'mfg_share', 'exports_pc', 'x_farmw'], h: ['H1'],
      why: 'The state does few complex things, and no single firm wants to pay the cost of being first.',
      expect: 'Jobs would sit in farming, trade and simple goods, even where skills and finance are available.',
      ask: 'Which firms tried a new product here and stopped, and why? Which inputs or suppliers were missing?',
      gap: 'Industry data is from 2013. Exports by product and services exports by state are not available here.' },
    finance: { name: 'Access to finance', group: 'cost', ids: ['cd_ratio', 'credit_pc', 'banks', 'w_bank'], h: [],
      why: 'Good projects exist but cannot get affordable loans.',
      expect: 'Firms with their own cash would do well, while small firms would pay very high rates.',
      ask: 'Are sound loan requests turned down? Or do banks lend little because few firms ask? The second would point to low returns, not finance.',
      gap: 'Lending rates by state are not published. Little credit can be a result of weak demand.' },
    place: { name: 'Left-behind districts', group: 'who', ids: ['x_dmpi', 'x_dsch'], h: [],
      why: 'Some districts are cut off from the jobs and services found elsewhere in the state.',
      expect: 'The same worker would earn more simply by moving to a better-off district.',
      ask: 'What stops people moving or commuting: transport, rent, language, or caste and community ties?',
      gap: 'Income by district is not available on a common method, so poverty and schooling stand in for it.' },
    women: { name: 'Women shut out of work', group: 'who', ids: ['x_schgap', 'x_femjobs', 'x_wwork', 'x_ufgap', 'x_landgap', 'child_marriage'], h: ['H3'],
      why: 'Half the population has less schooling, less property and fewer paid jobs.',
      expect: 'Schooled women would be out of work or out of the labour force at much higher rates than men.',
      ask: 'Is it safety, transport, childcare, family rules or a lack of jobs that keeps women out?',
      gap: 'Current female labour force participation is not on the site. The work rate used is from 2011 and includes farm work.' },
    dual: { name: 'Stuck in low-paid work', group: 'who', ids: ['x_secgap', 'x_farmw', 'x_hired', 'x_wagegap'], h: ['H1'],
      why: 'A small modern economy sits beside a large one of farming and tiny family firms.',
      expect: 'Output per worker would be many times higher outside farming, yet few people would be able to move.',
      ask: 'Which better-paid sectors could take on workers with little schooling?',
      gap: 'Most signals are from 2011 to 2013. Formal job shares are not on the site.' },
    basics: { name: 'Unequal start in life', group: 'what', ids: ['stunting', 'nar_sec', 'w_noedu', 'hh_san', 'hh_fuel'], h: ['H2'],
      why: 'Children who grow up without food, school or sanitation start behind and stay behind.',
      expect: 'Poor families would trail on nutrition and schooling even in better-off districts.',
      ask: 'Which groups and blocks still miss out on services that the state average says are nearly universal?',
      gap: 'Gaps by caste, tribe and income group are not on the site.' },
    reach: { name: 'Reach of public services', group: 'what', ids: ['social_pc', 'inst_birth', 'w_bank', 'banks'], h: ['H4', 'H5'],
      why: 'The state spends too little, or cannot deliver, where need is greatest.',
      expect: 'Service levels would fall sharply with distance from the main cities.',
      ask: 'Do funds arrive on time, and are posts filled in remote blocks?',
      gap: 'Staff vacancies and doctors or nurses per person are not on the site.' },
    weather: { name: 'Dependence on farming and rain', group: 'src', ids: ['agri_share', 'irrigation', 'x_food_yield_sd'], h: ['H1'],
      why: 'When rains fail, income falls across the state.',
      expect: 'Bad growth years would line up with drought or flood years.',
      ask: 'Which years of low growth were also poor monsoon years?',
      gap: 'Rainfall and disaster losses are not on the site.' },
    narrow: { name: 'Too few engines of growth', group: 'src', ids: ['x_div', 'x_eci', 'x_exports_sd'], h: [],
      why: 'Output rests on a few activities, so one bad year in one of them moves the whole state.',
      expect: 'Growth would rise and fall with one sector, commodity or buyer.',
      ask: 'Which sector or single plant explains the best and worst years?',
      gap: 'Industry data is from 2013. Mining dependence is not on the site as a separate measure.' },
    budget: { name: 'Budget shocks', group: 'amp', ids: ['x_fd_sd', 'interest', 'debt', 'otr'], h: ['H4'],
      why: 'With high debt and little tax of its own, the state must cut spending just when growth slows.',
      expect: 'Capital spending would jump in good years and collapse in bad ones.',
      ask: 'Which spending was cut in the last bad year?',
      gap: 'Central transfers are not on the site as a separate measure.' },
    prices: { name: 'Unstable prices', group: 'amp', ids: ['x_cpi_sd', 'cpi'], h: [],
      why: 'Jumps in prices hit real incomes and make planning hard.',
      expect: 'Inflation would swing more than in neighbouring states, led by food.',
      ask: 'Is it food, fuel or transport that moves local prices?',
      gap: 'Food and non-food inflation are not separated on the site.' }
  };
  const LENS = {
    poor: { name: 'Poor', q: s => `Why is income in ${s} what it is?`, sub: 'What most holds back investment and better jobs', word: 'constraint', outcome: 'income per person',
      groups: [['low', 'Returns are low', 'Investing here pays too little'], ['keep', 'Returns are hard to keep or discover', 'Government and market failures'], ['cost', 'Finance is costly or scarce', 'Good projects go unfunded']],
      br: ['skills', 'infra', 'farm', 'law', 'fiscal', 'know', 'finance'], frame: 'Growth diagnostics decision tree' },
    unequal: { name: 'Unequal', q: s => `Who is left out of growth in ${s}?`, sub: 'Which people and places are shut out of productive work', word: 'barrier', outcome: 'multidimensional poverty',
      groups: [['who', 'Who is shut out', 'Places, women and low-paid workers'], ['what', 'What they lack', 'A fair start and working services']],
      br: ['place', 'women', 'dual', 'basics', 'reach'], frame: 'Inclusion lens, from the Growth Lab studies of South Africa and Chiapas' },
    volatile: { name: 'Volatile', q: s => `Why does growth in ${s} rise and fall?`, sub: 'What leaves income open to swings from year to year', word: 'source of swings', outcome: 'the size of yearly swings in income',
      groups: [['src', 'Where shocks come from', 'Weather and a narrow economy'], ['amp', 'What makes them worse', 'Weak budgets and unstable prices']],
      br: ['weather', 'narrow', 'budget', 'prices'], frame: 'Growth record, after Hausmann, Pritchett and Rodrik' }
  };
  const ST = { likely: ['Likely', '●'], possible: ['Possible', '◐'], unlikely: ['Unlikely', '○'], nodata: ['Not enough data', '–'] };

  /* ---------- data ---------- */
  async function load() {
    D = await SOI.load();
    if (!X) {
      const r = await fetch((window.SOI_BASE || '') + 'data/diagnose.json'); if (!r.ok) throw new Error('diagnose.json ' + r.status);
      X = await r.json(); X.measures.forEach(m => own[m.id] = m);
      D.indicators.forEach(i => M[i.id] = i); Object.assign(M, own);
      M.agri_share = { ...M.agri_share, dir: -1 };  // neutral on the site; here a larger farm share means more exposure to weather
      const inc = D.values.pcnsdp; OUT = { poor: Object.fromEntries(Object.entries(inc).map(([k, v]) => [k, Math.log(v)])), unequal: neg(D.values.mpi), volatile: neg(X.values.x_sd) };
    }
    return D;
  }
  const neg = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, -v]));   // so that higher is always the better outcome
  const vals = id => (own[id] ? X.values : D.values)[id] || {};
  const nm = k => D.stateBy[k].name.replace('Dadra and Nagar Haveli and Daman and Diu', 'DNH and DD').replace('Andaman and Nicobar Islands', 'Andaman and Nicobar');
  const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const bigEnough = k => (D.values.pop[k] || 0) >= MINPOP;
  function corr(a, b, keep = bigEnough) {
    const ks = Object.keys(a).filter(k => b[k] != null && keep(k)), n = ks.length; if (n < 12) return null;
    const x = ks.map(k => a[k]), y = ks.map(k => b[k]), mx = x.reduce((p, q) => p + q) / n, my = y.reduce((p, q) => p + q) / n;
    let sxy = 0, sxx = 0, syy = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2; });
    return sxx && syy ? { r: sxy / Math.sqrt(sxx * syy), n } : null;
  }

  /* ---------- tests ---------- */
  function peers(k) {
    const I = D.values.pcnsdp, P = D.values.pop, ks = Object.keys(I).filter(s => P[s] != null); if (!ks.includes(k)) return null;
    const sc = o => { const l = ks.map(s => Math.log(o[s])), m = l.reduce((a, b) => a + b) / l.length, d = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); return s => (Math.log(o[s]) - m) / d; };
    const a = sc(I), b = sc(P);
    return ks.filter(s => s !== k).map(s => [s, Math.hypot(a(s) - a(k), b(s) - b(k))]).sort((x, y) => x[1] - y[1]).slice(0, PEERS).map(x => x[0]);
  }
  // Change over the last five years of a yearly series, or between the two survey rounds.
  function change(id, k) {
    if (own[id]) return null; const p = SOI.seriesPts(id, k); if (p.length < 2) return null;
    const e = p[p.length - 1], a = p.filter(q => e.x - q.x >= 3.9 && e.x - q.x <= 6.1).sort((x, y) => Math.abs(e.x - x.x - 5) - Math.abs(e.x - y.x - 5))[0];
    return a ? { d: (e.v - a.v) * M[id].dir, from: a.y, to: e.y } : null;
  }
  const memo = {};
  function moves(id, lens) {
    return memo[lens + id] ??= (() => { const c = corr(vals(id), OUT[lens]); return c ? { ...c, ok: c.r * M[id].dir >= MATTERS } : { none: true }; })();
  }
  function medChange(id) { return memo['ch' + id] ??= (() => { const l = D.states.map(s => change(id, s.slug)).filter(Boolean).map(c => c.d); return l.length >= 12 ? { m: med(l) } : {}; })(); }
  function signal(id, k, pr, lens) {
    const m = M[id], V = vals(id), v = V[k], o = { id, m, v }; if (v == null || !pr) return { ...o, none: true };
    const pv = pr.filter(s => V[s] != null).map(s => V[s]); if (pv.length < 6) return { ...o, none: true };
    o.n = pv.length; o.ahead = pv.filter(q => (q - v) * m.dir > 0).length; o.lag = (o.ahead + pv.filter(q => q === v).length / 2) / o.n;
    o.med = med(pv); o.scarce = o.lag >= SCARCE;
    const c = change(id, k), mc = medChange(id).m; o.ch = c; o.stuck = c && mc != null ? c.d < mc : null;
    const mv = moves(id, lens); o.mv = mv; o.matters = mv.none ? null : mv.ok;
    o.flag = o.scarce && (o.stuck === true || o.matters === true);
    return o;
  }
  // A lens is weak when none of its signals moves with its outcome across states. Its branches then never rate above Possible.
  const weak = lens => LENS[lens].br.every(b => B[b].ids.every(id => !moves(id, lens).ok));
  function branch(b, k, pr, lens) {
    const sig = B[b].ids.map(id => signal(id, k, pr, lens)), ok = sig.filter(s => !s.none), fl = ok.filter(s => s.flag);
    const lag = ok.length ? ok.reduce((a, s) => a + s.lag, 0) / ok.length : 0, fs = ok.length ? fl.length / ok.length : 0;
    const enough = ok.length >= 2 && ok.length >= B[b].ids.length / 2;
    return { b, ...B[b], sig, ok, fl, lag, score: (fs + lag) / 2, st: !enough ? 'nodata' : fs >= .5 && ok.length >= 3 && !weak(lens) ? 'likely' : fl.length || lag >= .6 ? 'possible' : 'unlikely' };
  }
  function diagnose(k, lens) {
    const pr = peers(k), br = LENS[lens].br.map(b => branch(b, k, pr, lens)), live = br.filter(b => b.st !== 'nodata').sort((a, b) => b.score - a.score);
    const top = live[0] && live[0].st !== 'unlikely' ? live[0] : null, second = top && live[1] && live[1].st !== 'unlikely' ? live[1] : null;
    return { k, lens, peers: pr, br, live, top, second, close: !!(second && top.score - second.score < .1) };
  }
  // Share of states doing better on a measure, 0 (best) to 1 (worst).
  function worse(id, k) { const V = vals(id), v = V[k]; if (v == null) return null; const l = Object.values(V); return l.filter(q => (q - v) * M[id].dir > 0).length / Math.max(1, l.length - 1); }
  function rankOf(id, k) { const V = vals(id), v = V[k]; if (v == null) return null; return { r: 1 + Object.values(V).filter(q => (q - v) * M[id].dir > 0).length, n: Object.keys(V).length }; }
  const third = w => w == null ? null : w < 1 / 3 ? 0 : w < 2 / 3 ? 1 : 2;

  /* ---------- how big is the problem? ---------- */
  function size(k, lens) {
    const f = (id, lab) => { const r = rankOf(id, k); return r ? { lab, v: show(vals(id)[k], M[id]), u: unit(M[id]), r, id } : { lab, none: true, id }; };
    if (lens === 'poor') { const t = third(worse('pcnsdp', k));
      return { t, tag: t == null ? 'No income data' : ['Among the better-off', 'In the middle', 'Among the poorer'][t], facts: [f('pcnsdp', 'Income per person'), f('x_avg', 'Growth a year since 2011-12'), f('mpi', 'People in multidimensional poverty')] }; }
    if (lens === 'volatile') { const t = third(worse('x_sd', k));
      return { t, tag: t == null ? 'No growth record' : ['Steadier than most', 'In the middle', 'More volatile than most'][t], facts: [f('x_sd', 'Typical yearly swing in growth'), f('x_worst', 'Worst single year'), f('cpi', 'Inflation')] }; }
    const g = ['x_dmpi', 'x_schgap', 'x_secgap'].map(id => third(worse(id, k))).filter(x => x != null), w = g.filter(x => x === 2).length, t = g.length < 2 ? null : w >= 2 ? 2 : w === 1 || g.filter(x => x === 1).length >= 2 ? 1 : 0;
    return { t, tag: t == null ? 'Too few measures' : ['Narrower gaps than most', 'Mixed picture', 'Wider gaps than most'][t], facts: [f('x_dmpi', 'Poverty gap between districts'), f('x_schgap', "Women's schooling against men's"), f('x_secgap', 'Output per worker, non-farm against farm')] };
  }

  /* ---------- hypotheses, tested across states with at least 10 million people ---------- */
  const big = k => (D.values.pop[k] || 0) >= 10;
  function earlyCapex() {
    const cap = {}, int = {}, gr = {};
    D.states.forEach(({ slug: s }) => { const avg = id => { const p = SOI.seriesPts(id, s, 2011, 2018.6); return p.length >= 6 ? p.reduce((a, q) => a + q.v, 0) / p.length : null; };
      const a = avg('capex'), b = avg('interest'), g = X.record[s] && X.record[s].after; if (a != null) cap[s] = a; if (b != null) int[s] = b; if (g != null) gr[s] = g; });
    return { cap, int, gr };
  }
  function hypotheses(k) {
    const inc = OUT.poor, c = id => corr(vals(id), inc, big), E = earlyCapex(), grow = X.values.x_avg;
    const R = x => x ? (x.r > 0 ? '+' : '−') + Math.abs(x.r).toFixed(2) : 'n/a';
    // is the farm worker share the closest single match to income?
    const rivals = ['w_sec', 'ger_sec', 'power_pc', 'banks', 'cd_ratio', 'stunting', 'mfg_share', 'agri_share', 'roads', 'conviction', 'debt', 'tfr'].map(id => [id, c(id)]).filter(x => x[1]);
    const farm = c('x_farmw'), beat = rivals.filter(x => Math.abs(x[1].r) > Math.abs(farm.r)).sort((a, b) => Math.abs(b[1].r) - Math.abs(a[1].r));
    const st = c('stunting'), en = c('ger_sec'), ww = c('x_wwork'), wj = c('x_femjobs'), cg = corr(E.cap, E.gr, big), ig = corr(E.int, E.gr, big), cv = c('conviction'), cvg = corr(vals('conviction'), grow, big), vc = c('violent_crime');
    const tfrU = corr(vals('tfr'), vals('ur_urban'), big), tfrD = corr(vals('tfr'), vals('debt'), big);
    const pos = id => { const r = rankOf(id, k); return r ? `${esc(M[id].label)}: <b>${show(vals(id)[k], M[id])}</b>` : `${esc(M[id].label)}: no data`; };
    const avgOf = (o, lab) => o[k] != null ? `${lab}: <b>${o[k].toFixed(1)}%</b> of GSDP` : `${lab}: no data`;
    const strong = x => x && Math.abs(x.r) >= .5;
    return [
      { h: 'H1', t: 'Moving workers out of farming drives the income gap', v: strong(farm) && farm.r < 0 ? (beat.length ? 'part' : 'for') : 'against',
        ev: `The farm share of workers and income: ${R(farm)}. ${beat.length ? `Closer matches: ${beat.slice(0, 2).map(b => esc(M[b[0]].label.split(' (')[0].toLowerCase()) + ' ' + R(b[1])).join(', ')}.` : 'No other measure tried here matches income more closely.'} Worker shares are from 2011.`, me: pos('x_farmw') },
      { h: 'H2', t: 'Learning and nutrition, not enrolment, separate states', v: strong(st) && Math.abs(st.r) > Math.abs(en.r) ? 'part' : 'against',
        ev: `Stunting and income: ${R(st)}. Secondary enrolment and income: ${R(en)}. ${Math.abs(en.r) >= Math.abs(st.r) ? 'Enrolment still separates states at least as much as nutrition does.' : 'Nutrition separates states more than enrolment does.'} Learning scores are missing, so this is half a test.`, me: pos('stunting') },
      { h: 'H3', t: "Women's work is the largest untapped lever", v: 'cannot',
        ev: `Women's work rate against men's and income: ${R(ww)}. Women's share of non-farm workers and income: ${R(wj)}. These are from 2011 and 2013 and mix farm work with paid jobs, so they cannot settle it. It needs current labour survey data.`, me: pos('x_wwork') },
      { h: 'H4', t: 'Room in the budget shapes growth', v: cg && cg.r >= .5 ? 'for' : cg && cg.r >= .3 ? 'part' : 'against',
        ev: `Capital spending in 2011-12 to 2018-19 and growth afterwards: ${R(cg)}. Interest payments and growth afterwards: ${R(ig)}. The later period includes the pandemic.`, me: avgOf(E.cap, 'Average capital spending, 2011-12 to 2018-19') },
      { h: 'H5', t: 'State capacity governs investment', v: strong(cv) || strong(cvg) ? 'part' : 'against',
        ev: `Conviction rate and income: ${R(cv)}, and with growth: ${R(cvg)}. Violent crime and income: ${R(vc)}. Investment, court delays and police strength are missing, so this is a weak test.`, me: pos('conviction') },
      { h: 'H6', t: 'Demography splits the agenda in two', v: strong(tfrU) || strong(tfrD) ? 'part' : 'against',
        ev: `If true, high-fertility states would have more unemployment and low-fertility states more debt. Fertility and urban unemployment: ${R(tfrU)}. Fertility and debt: ${R(tfrD)}. Age structure is missing.`, me: pos('tfr') }
    ];
  }
  const HV = { for: 'Supported so far', part: 'Partly supported', against: 'Not supported by this data', cannot: 'Cannot be tested yet' };

  /* ---------- drawing ---------- */
  // Every state as a dot by rank on one measure, better to the right; peers darker, the state in blue.
  function strip(s, k, pr) {
    const V = vals(s.id), l = Object.keys(V).sort((a, b) => (V[a] - V[b]) * s.m.dir), n = l.length, W = 240, x = i => 8 + i / Math.max(1, n - 1) * (W - 16);
    const c = (q, i) => `<circle class="dg-d" data-tip="${esc(nm(q))}: ${esc(show(V[q], s.m))}" cx="${x(i).toFixed(1)}" cy="13" r="${q === k ? 6 : pr.includes(q) ? 4 : 3}" fill="${q === k ? '#257de0' : pr.includes(q) ? '#5B6478' : '#CBD2DD'}" stroke="#fff" stroke-width="${q === k ? 2 : 1}"/>`;
    return `<svg class="dg-strip" viewBox="0 0 ${W} 26" role="img" aria-label="${esc(s.m.label)}: ${esc(nm(k))} compared with all states"><line x1="8" x2="${W - 8}" y1="13" y2="13" stroke="#E4DFD5"/>${l.map((q, i) => q === k ? '' : c(q, i)).join('')}${c(k, l.indexOf(k))}</svg>`;
  }
  const yn = (v, a, b) => v == null ? `<span class="dg-t na" title="Only one year of data, or too few states">${a}: not testable</span>` : v ? `<span class="dg-t yes">✓ ${a}</span>` : `<span class="dg-t no">✕ ${b}</span>`;
  function sigRow(s, k, pr, link) {
    const m = s.m, src = `${esc(m.source)}, ${esc(m.year)}`;
    const lab = own[s.id] ? `<b>${esc(m.label)}</b>` : `<a href="${link(s.id)}"><b>${esc(m.label)}</b></a>`;
    const tags = `<span class="dg-g ${m.grade}" title="Data quality grade">${m.grade}</span>${m.dated ? `<span class="dg-old">${esc(m.year)} data</span>` : ''}${own[s.id] ? '<span class="dg-old">Stand-in</span>' : ''}`;
    if (s.none) return `<li class="dg-sig"><div class="dg-sl">${lab} ${tags}</div><p class="dg-na">${s.v == null ? 'No figure for this state.' : 'Too few peers have a figure.'}</p></li>`;
    return `<li class="dg-sig${s.flag ? ' flag' : ''}"><div class="dg-sl">${lab} ${tags}${m.note ? `<details class="dg-n"><summary>About this measure</summary><p>${esc(m.note)}</p><p>Source: ${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">${src}</a>` : src}</p></details>` : ''}</div>
      <div class="dg-v"><b>${show(s.v, m)}</b><span>${esc(unit(m))}</span><span>Peers' middle: ${show(s.med, m)}</span></div>
      <div class="dg-st">${strip(s, k, pr)}<div class="dg-ax"><span>worse</span><span>better</span></div></div>
      <div class="dg-ts">${yn(s.scarce, `Scarce: ${s.ahead} of ${s.n} peers do better`, `Not scarce: ${s.ahead} of ${s.n} peers do better`)}${yn(s.stuck, s.stuck == null ? 'Stuck' : `Stuck: slower than the middle state`, 'Not stuck: kept pace')}${yn(s.matters, s.matters == null ? 'Matters' : `Matters: moves with the outcome`, 'Weak link with the outcome')}</div></li>`;
  }
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const short = m => { const t = m.label.split(' (')[0]; return /^(GSDP|SDG|MPI)/.test(t) ? t : t[0].toLowerCase() + t.slice(1); };
  const chip = st => `<span class="dg-chip ${st}"><i aria-hidden="true">${ST[st][1]}</i>${ST[st][0]}</span>`;

  function answer(R, S) {
    const L = LENS[R.lens], n = esc(nm(R.k));
    if (!R.peers) return `<h3>Not enough data to diagnose ${n}</h3><p>No income or population figure is published for ${n} in the RBI tables, so it cannot be matched with similar states. The figures that exist are shown below.</p>`;
    if (!R.live.length) return `<h3>Not enough data to diagnose ${n}</h3><p>Too few of the signals are published for ${n} to compare it with its peers.</p>`;
    if (!R.top) return `<h3>No single ${L.word} stands out</h3><p>${n} keeps up with its peers on most signals in this lens. That fits a place where problems are local, or lie in things this data does not measure.</p>`;
    const T = R.top, lead = R.close ? `${esc(T.name)}, closely followed by ${esc(R.second.name[0].toLowerCase() + R.second.name.slice(1))}` : esc(T.name);
    const good = T.ok.filter(s => !s.scarce);
    return `<div class="dg-k">${weak(R.lens) ? 'Most exposed to' : `Most likely ${L.word}${T.st === 'possible' ? ', on weak evidence' : ''}`}</div><h3>${lead}</h3><p>${esc(T.why)}</p>
      <p><b>Evidence for.</b> ${T.fl.length ? `${n} is flagged on ${T.fl.length} of ${T.ok.length} signals: ${list(T.fl.map(s => esc(short(s.m))))}.` : `${n} trails its peers on average, but no signal passes two tests.`}</p>
      <p><b>Evidence against.</b> ${good.length ? `It is not behind most peers on ${list(good.map(s => esc(short(s.m))))}.` : 'None of the signals with data points the other way.'}${R.close ? ` The runner-up scores almost the same, so treat the two together.` : ''}</p>
      ${weak(R.lens) ? `<p class="dg-soft"><b>Weak lens.</b> None of the signals here moves with ${esc(L.outcome)} across states. They show where ${n} is most exposed. They do not explain its past swings, so look at the bad years in the growth record and ask what happened locally.</p>` : ''}
      ${S.t === 0 ? `<p class="dg-soft">${n} is ${R.lens === 'poor' ? 'better off than most states' : R.lens === 'unequal' ? 'less divided than most states on these measures' : 'steadier than most states'}, so read this as the next weak point and not as a crisis.</p>` : ''}`;
  }
  function edgeNote(R) {
    if (!R.peers) return ''; const I = D.values.pcnsdp, up = R.peers.filter(p => I[p] > I[R.k]).length;
    return up >= 8 ? `<p class="dg-soft">${up} of these 10 peers are richer than ${esc(nm(R.k))}, so many things will look scarce. Give more weight to the order of the list than to the number of flags.</p>` : up <= 2 ? `<p class="dg-soft">Only ${up} of these 10 peers ${up === 1 ? 'is' : 'are'} richer, so few things will look scarce. A constraint can still bind at a higher income.</p>` : '';
  }
  function growthChart(k) {
    const r = X.record[k], I = X.record.india; if (!r) return '<p class="dg-na">There is no yearly income series for this state, so its growth record cannot be shown.</p>';
    const g = r.growth, W = 640, H = 230, L = 50, Bm = 28, all = g.map(x => x[1]).concat(I ? I.growth.map(x => x[1]) : []), hi = Math.ceil(Math.max(5, ...all) / 5) * 5, lo = Math.floor(Math.min(0, ...all) / 5) * 5;
    const Y = v => 10 + (hi - v) / (hi - lo) * (H - 10 - Bm), bw = (W - L - 6) / g.length, IY = I ? Object.fromEntries(I.growth) : {};
    let s = `<svg class="dg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Yearly growth in real income per person, ${esc(nm(k))}">`;
    const st = hi - lo > 30 ? 10 : 5; for (let t = Math.ceil(lo / st) * st; t <= hi; t += st) s += `<line x1="${L}" x2="${W}" y1="${Y(t)}" y2="${Y(t)}" stroke="${t ? '#ECE7DD' : '#5B6478'}"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end" font-size="12">${t}%</text>`;
    g.forEach(([y, v], i) => { const x = L + i * bw + 4, w = bw - 8, a = Math.min(Y(v), Y(0)), h = Math.max(1.5, Math.abs(Y(v) - Y(0))), iv = IY[y];
      s += `<g class="dg-d" data-tip="${y}: ${v.toFixed(1)}%${iv != null ? `, India ${iv.toFixed(1)}%` : ''}"><rect x="${x - 4}" y="10" width="${bw}" height="${H - Bm - 10}" fill="transparent"/><rect x="${x}" y="${a}" width="${w}" height="${h}" rx="3" fill="${v < 0 ? '#f47230' : '#257de0'}"/>${iv != null ? `<line x1="${x - 2}" x2="${x + w + 2}" y1="${Y(iv)}" y2="${Y(iv)}" stroke="#14274E" stroke-width="2.5"/>` : ''}</g>${i % 2 === 0 ? `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle" font-size="12">${y.slice(2)}</text>` : ''}`; });
    return s + `</svg><div class="dg-leg"><span><i style="background:#257de0"></i>Growth</span><span><i style="background:#f47230"></i>Fall</span>${I ? '<span><i class="ln"></i>India</span>' : ''}</div>`;
  }
  function recordBox(k) {
    const r = X.record[k]; if (!r) return `<section class="dg-card"><h3>Growth record</h3>${growthChart(k)}</section>`;
    const pc = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%', drop = r.recovered;
    const fell = r.growth.find(g => g[0] === '2020-21'), h = r.hpr;
    return `<section class="dg-card"><h3>Growth record</h3><p class="dg-sub">Yearly growth in real income per person (per capita NSDP at 2011-12 prices).</p>${growthChart(k)}
      <ul class="dg-facts"><li><b>${r.down} of ${r.n}</b> years saw income fall</li><li><b>${pc(r.worst[1])}</b> in the worst year, ${r.worst[0]}</li><li>${drop === 'not yet' ? `<b>Not yet</b> back to the 2019-20 level by ${r.last}` : drop === '2020-21' ? '<b>No fall</b> below the 2019-20 level in the pandemic year' : drop ? `<b>${drop}</b>: back to the 2019-20 level${fell && fell[1] < 0 ? ` after a ${pc(Math.abs(fell[1]))} fall` : ''}` : 'No recovery date'}</li>${r.before != null ? `<li><b>${pc(r.before)} → ${pc(r.after)}</b> growth a year, before and after 2018-19</li>` : ''}</ul>
      <p class="dg-note"><b>Growth acceleration test.</b> ${h ? `The Growth Lab test looks for 3.5% growth a year for seven years, at least 2 points faster than the seven before. This site's series allows one start year, 2018-19. ${esc(nm(k))} went from ${pc(h.before)} to ${pc(h.after)} on this test's trend growth, which includes 2025-26, so it ${h.ok ? 'passes' : 'does not pass'}. The pandemic falls inside this window.` : 'This needs 15 years of income data in a row. The series for this state is shorter, so the test cannot be run.'}</p></section>`;
  }
  function districtBox(k) {
    const P = X.places[k]; if (!P) return `<section class="dg-card"><h3>Gaps between districts</h3><p class="dg-na">This state or UT has fewer than five districts with data, so a district gap is not worked out.</p></section>`;
    const W = 640, max = Math.max(10, Math.ceil(P[P.length - 1][1] / 10) * 10), x = v => 14 + v / max * (W - 28), used = [];
    const dots = P.map(([n, v]) => { let r = 0; while (used.some(u => u[1] === r && Math.abs(u[0] - x(v)) < 11)) r++; used.push([x(v), r]); return [n, v, x(v), r]; });
    const rows = Math.max(...dots.map(d => d[3])) + 1, H = rows * 11 + 34, a = P[0], z = P[P.length - 1];
    const step = max > 40 ? 20 : 10; let s = `<svg class="dg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Districts of ${esc(nm(k))} by poverty">`;
    for (let t = 0; t <= max; t += step) s += `<line x1="${x(t)}" x2="${x(t)}" y1="0" y2="${H - 22}" stroke="#ECE7DD"/><text x="${x(t)}" y="${H - 6}" text-anchor="middle" font-size="12">${t}%</text>`;
    s += dots.map(d => `<circle class="dg-d" data-tip="${esc(d[0])}: ${d[1].toFixed(1)}%" cx="${d[2].toFixed(1)}" cy="${H - 30 - d[3] * 11}" r="5" fill="#257de0" stroke="#fff"/>`).join('') + '</svg>';
    return `<section class="dg-card"><h3>Gaps between districts</h3><p class="dg-sub">Each dot is a district: share of people in multidimensional poverty, 2019-21.</p>${s}<p>From <b>${a[1].toFixed(1)}%</b> in ${esc(a[0])} to <b>${z[1].toFixed(1)}%</b> in ${esc(z[0])}.</p>
      <p class="dg-note">India has no official income inequality figure by state here. Surveys measure spending, not income, and those tables are not on the site yet. So this lens reads inequality as exclusion: who and which places are left out.</p></section>`;
  }
  function complexityBox(k) {
    const c = X.complexity[k], I = X.complexity_info, N = Object.keys(X.complexity).length;
    const head = `<h3>What the state knows how to make</h3><p class="dg-sub">Industry complexity, worked out from jobs in ${I.industries} industry groups in the 2013 Economic Census.</p>`;
    if (!c) return `<section class="dg-card">${head}<p class="dg-na">Fewer than 200,000 non-farm jobs were counted here in 2013, which is too few for a stable score.</p></section>`;
    const mx = Math.max(...c.strengths.map(s => s[1]), 1);
    const gap = c.gap == null ? '' : Math.abs(c.gap) < 15 ? 'Income today is about what this job mix would suggest.' : c.gap < 0 ? `Income today is about ${-c.gap}% lower than this job mix would suggest. In the Growth Lab reading, that leaves room to catch up if the binding constraint eases.` : `Income today is about ${c.gap}% higher than this job mix would suggest. In the Growth Lab reading, further growth depends more on adding new, more complex industries.`;
    return `<section class="dg-card">${head}<ul class="dg-facts"><li><b>${c.rank} of ${N}</b> on complexity</li><li><b>${c.diversity} of ${I.industries}</b> industry groups with an advantage</li></ul><p>${gap}</p>
      <div class="dg-two"><div><h4>Current strengths</h4><p class="dg-sub">Jobs compared with the Indian average (1.0×)</p>${c.strengths.length ? c.strengths.map(s => `<div class="dg-bar"><span>${esc(s[0])}</span><i><b style="width:${(s[1] / mx * 100).toFixed(0)}%"></b></i><em>${s[1].toFixed(1)}×</em></div>`).join('') : '<p class="dg-na">No tradable industry with at least 2,000 jobs has an advantage here.</p>'}</div>
      <div><h4>More complex industries nearby</h4><p class="dg-sub">Not yet a strength, but often found beside what the state does</p>${c.near.length ? `<ol class="dg-near">${c.near.map(s => `<li>${esc(s[0])} <span>${s[1].toFixed(2)}× today</span></li>`).join('')}</ol>` : '<p class="dg-na">None pass the tests for closeness and complexity.</p>'}</div></div>
      <p class="dg-note"><b>Read with care.</b> This is not the Atlas of Economic Complexity score, which uses exports by product. State exports by product are not on the site yet. The data is from 2013, covers non-farm jobs only, and counts jobs rather than output. Across ${I.n} states and UTs the score and income per person have a correlation of ${I.r_income.toFixed(2)}. The nearby list is a place to start asking, not a list of industries to subsidise.</p></section>`;
  }
  function mindbook(R) {
    const T = R.top; if (!T || R.lens !== 'poor') return '';
    const n = nm(R.k), easing = T.ids.map(id => { if (own[id]) return null; const ch = {}; D.states.forEach(s => { const p = SOI.seriesPts(id, s.slug, 2011); if (p.length >= 8) ch[s.slug] = (p[p.length - 1].v - p[0].v) * M[id].dir; }); const c = corr(ch, X.values.x_avg); return c ? [id, c] : null; }).filter(Boolean);
    const h = T.hippo && vals(T.hippo)[R.k], hm = T.hippo && M[T.hippo];
    const e = easing.length ? easing.map(([id, c]) => `${esc(short(M[id]))}: ${c.r >= .35 ? 'states that improved faster also grew faster' : c.r <= -.35 ? 'states that improved faster grew more slowly' : 'no clear pattern'} (${c.r > 0 ? '+' : '−'}${Math.abs(c.r).toFixed(2)}, ${c.n} states)`).join('; ') + '.' : 'No signal in this branch has a long enough yearly series to check.';
    return `<section class="dg-card"><h3>Four tests of a binding constraint</h3><p class="dg-sub">From the Growth Lab's Mindbook, applied to ${esc(T.name.toLowerCase())}.</p><dl class="dg-dl">
      <dt>1. Is it scarce?</dt><dd>${T.ok.filter(s => s.scarce).length} of ${T.ok.length} signals trail at least 7 in 10 peers. The Growth Lab would also look at price, such as wages, tariffs or interest rates. Those are not on the site.</dd>
      <dt>2. Does easing it help growth?</dt><dd>${e[0].toUpperCase() + e.slice(1)} This is a pattern across states, not proof.</dd>
      <dt>3. Do people work around it?</dt><dd>Cannot be tested here. It needs data such as private generators, migration for work or private tuition.</dd>
      <dt>4. Are the activities that need it missing?</dt><dd>${h != null && T.hippo ? `${esc(hm.label)}: <b>${show(h, hm)} times</b> (2013). ${h < .7 ? `They are rare in ${esc(n)}, which fits a binding constraint.` : h > 1.1 ? `They are common in ${esc(n)}, which counts against this being the binding constraint.` : 'They are close to the average, so this test does not decide it.'}` : 'No industry grouping has been set up for this branch yet, or the state has too few jobs in the 2013 census.'}</dd></dl></section>`;
  }
  const FRAMES = [
    ['Growth diagnostics', 'Hausmann, Rodrik and Velasco', 'https://growthlab.hks.harvard.edu/wp-content/uploads/2015/08/growth-diagnostics.pdf', 'The branches in the Poor lens. Exchange rates and national interest rates are left out, because states do not set them.'],
    ['Mindbook tests', 'Hausmann, Klinger and Wagner', 'https://growthlab.hks.harvard.edu/wp-content/uploads/2015/06/177.pdf', 'The four tests of whether a constraint binds. Two can be run in part, one needs more data, and one is available for skills and power only.'],
    ['Economic complexity and the product space', 'Hidalgo, Hausmann and others', 'https://atlas.hks.harvard.edu/glossary', 'Complexity, strengths and nearby industries, worked out from jobs instead of exports.'],
    ['Growth accelerations', 'Hausmann, Pritchett and Rodrik', 'https://nber.org/papers/w10566', 'The growth record in the Volatile lens.'],
    ['Growth through inclusion', 'Growth Lab, South Africa and Chiapas studies', 'https://growthlab.hks.harvard.edu/publications/growth-through-inclusion-south-africa', 'The Unequal lens: people and places shut out of productive work.']];
  function method(R) {
    const missing = [...new Set(LENS[R.lens].br.map(b => B[b].gap))];
    return `<section class="dg-card" id="dg-method"><h3>Data gaps in this lens</h3><ul class="dg-ul">${missing.map(g => `<li>${esc(g)}</li>`).join('')}</ul></section>
      <section class="dg-card"><h3>How the tool decides</h3><ol class="dg-ul"><li><b>Peers.</b> Each state is set beside the ${PEERS} states and UTs nearest to it in income per person and population.</li><li><b>Three tests per signal.</b> Scarce: at least 7 in 10 peers do better. Stuck: it improved less than the middle state in about the last five years. Matters: across states and UTs with at least 1 million people it moves with ${esc(LENS[R.lens].outcome)}, with a correlation of ${MATTERS} or more in the expected direction.</li><li><b>Flag.</b> A signal is flagged when it is scarce and passes one of the other two.</li><li><b>Rating.</b> Likely: half or more of the signals are flagged, out of at least three. If no signal in a lens moves with its outcome across states, nothing in it is rated above Possible. Possible: at least one is, or the state trails its peers on average. Unlikely: neither. Not enough data: fewer than half the signals, or fewer than two, have figures.</li><li><b>Order.</b> Branches are ranked by the average of two shares: signals flagged, and peers ahead.</li></ol>
      <p class="dg-note">The cut-offs are our choices. Thirty-six places cannot prove what causes growth, and some signals are results of low income as much as causes. A real diagnosis also needs prices, firm interviews and local knowledge.</p>
      <h4>Frameworks used</h4><ul class="dg-ul">${FRAMES.map(f => `<li><a href="${f[2]}" target="_blank" rel="noopener">${f[0]}</a> (${f[1]}). ${f[3]}</li>`).join('')}</ul><p class="dg-note">This tool applies published methods. It is not made or endorsed by Harvard's Growth Lab. Industry and worker data: Development Data Lab, <a href="https://www.devdatalab.org/shrug" target="_blank" rel="noopener">SHRUG 2.2</a> (CC BY-NC-SA 4.0).</p></section>`;
  }

  /* ---------- the tool ---------- */
  // opts: state, lens, link(id) for a measure, stateLink(k), compareLink(list), onChange(state, lens), heading (h1 or h2 tag)
  function mount(host, opts) {
    let k = D.stateBy[opts.state] ? opts.state : 'bihar', lens = LENS[opts.lens] ? opts.lens : 'poor', open = null;
    const H = opts.heading || 'h1';
    host.classList.add('dg');
    host.innerHTML = `<div class="dg-top"><${H}>Diagnose a state</${H}><p>Why is a state poor, unequal or volatile? Pick one and see what most likely holds it back, with the evidence for and against.</p>
      <label class="dg-pick"><span>State or union territory</span><select id="dg-sel"></select></label></div>
      <div class="dg-lenses" role="tablist" aria-label="Three lenses"></div><div class="dg-body" role="tabpanel" id="dg-panel"></div>`;
    const sel = host.querySelector('#dg-sel'), tabs = host.querySelector('.dg-lenses'), body = host.querySelector('.dg-body');
    SOI.stateOptions(sel, k); sel.onchange = () => { k = sel.value; open = null; draw(true); };
    function drawTabs() {
      tabs.innerHTML = Object.entries(LENS).map(([id, L]) => { const S = size(k, id), R = diagnose(k, id);
        return `<button role="tab" id="dg-tab-${id}" aria-controls="dg-panel" aria-selected="${id === lens}" tabindex="${id === lens ? 0 : -1}" data-l="${id}"><span class="dg-ln">${L.name}</span><span class="dg-lt t${S.t == null ? 'x' : S.t}">${S.tag}</span><span class="dg-lc">${R.top ? esc(R.top.name) : R.live.length ? 'Nothing stands out' : 'Not enough data'}</span></button>`; }).join('');
      body.setAttribute('aria-labelledby', 'dg-tab-' + lens);
    }
    function draw(tell) {
      const L = LENS[lens], S = size(k, lens), R = diagnose(k, lens), n = nm(k); drawTabs();
      if (!open) open = R.top ? R.top.b : L.br[0];
      const order = b => R.live.indexOf(b) + 1;
      body.innerHTML = `<section class="dg-card dg-ans"><h2>${esc(L.q(n))}</h2><ul class="dg-size">${S.facts.map(f => `<li><span>${esc(f.lab)}</span>${f.none ? '<b>No data</b>' : `<b>${f.v}</b><small>${esc(f.u)}${f.u ? ', ' : ''}rank ${f.r.r} of ${f.r.n}</small>`}</li>`).join('')}</ul>${answer(R, S)}</section>
        <section class="dg-card"><h3>${lens === 'poor' ? 'The decision tree' : lens === 'unequal' ? 'Barriers compared' : 'Sources of swings compared'}</h3><p class="dg-sub">${esc(L.frame)}. Choose a box to see its evidence.</p>
          <div class="dg-tree g${L.groups.length}">${L.groups.map(([g, t, d]) => `<div class="dg-grp"><h4>${t}</h4><p>${d}</p>${R.br.filter(b => b.group === g).map(b => `<button class="dg-br ${b.st}" data-b="${b.b}" aria-pressed="${b.b === open}"><b>${esc(b.name)}</b>${chip(b.st)}<small>${b.st === 'nodata' ? `${b.ok.length} of ${b.ids.length} signals have data` : `No. ${order(b)} of ${R.live.length}. ${b.fl.length} of ${b.ok.length} signals flagged`}</small></button>`).join('')}</div>`).join('')}</div><div class="dg-ev" id="dg-ev" tabindex="-1"></div></section>
        ${lens === 'poor' ? mindbook(R) + complexityBox(k) : lens === 'unequal' ? districtBox(k) : recordBox(k)}
        ${R.peers ? `<section class="dg-card"><h3>Who ${esc(n)} is compared with</h3><p class="dg-sub">The 10 states and UTs nearest in income per person and population.</p><p class="dg-peers">${R.peers.map(p => `<a href="${opts.stateLink(p)}">${esc(nm(p))}</a>`).join('')}</p>${edgeNote(R)}${opts.compareLink ? `<a class="dg-more" href="${opts.compareLink([k, ...R.peers.slice(0, 3)])}">Compare ${esc(n)} with its closest peers</a>` : ''}</section>` : ''}
        <section class="dg-card"><h3>The six hypotheses</h3><p class="dg-sub">Tested across the states and UTs with at least 10 million people. Figures such as +0.60 are correlations, from −1 to +1. They show what moves together, not what causes what.</p><div class="dg-hyp">${hypotheses(k).map(h => `<article class="${h.v}"><header><b>${h.h}</b><span class="dg-hv">${HV[h.v]}</span></header><h4>${esc(h.t)}</h4><p>${h.ev}</p><p class="dg-me">${esc(n)}. ${h.me}</p></article>`).join('')}</div></section>
        ${method(R)}`;
      drawEv(R);
      if (tell && opts.onChange) opts.onChange(k, lens);
      if (SOI.applyLang) SOI.applyLang();
    }
    function drawEv(R) {
      const b = R.br.find(x => x.b === open);
      body.querySelectorAll('.dg-br').forEach(e => e.setAttribute('aria-pressed', e.dataset.b === open));
      const pr = R.peers || [];
      body.querySelector('#dg-ev').innerHTML = `<h4>${esc(b.name)} ${chip(b.st)}</h4><p>${esc(b.why)}</p><div class="dg-leg"><span><i class="dot" style="background:#257de0"></i>${esc(nm(k))}</span><span><i class="dot" style="background:#5B6478"></i>Peers</span><span><i class="dot" style="background:#CBD2DD"></i>Other states</span><span>In order of rank</span></div>
        <ul class="dg-sigs">${b.sig.map(s => sigRow(s, k, pr, opts.link)).join('')}</ul>
        <div class="dg-two"><p><b>If this really binds, you would expect:</b> ${esc(b.expect)}</p><p><b>Ask locally:</b> ${esc(b.ask)}</p></div><p class="dg-note"><b>Data gap.</b> ${esc(b.gap)}</p>`;
    }
    tabs.onclick = e => { const b = e.target.closest('button'); if (b) { lens = b.dataset.l; open = null; draw(true); } };
    tabs.onkeydown = e => { const o = Object.keys(LENS), i = o.indexOf(lens), j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null; if (j == null) return; e.preventDefault(); lens = o[(j + o.length) % o.length]; open = null; draw(true); tabs.querySelector('[aria-selected="true"]').focus(); };
    body.onclick = e => { const b = e.target.closest('.dg-br'); if (b) { open = b.dataset.b; drawEv(diagnose(k, lens)); SOI.applyLang && SOI.applyLang(); const v = body.querySelector('#dg-ev'); if (innerWidth < 760) v.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
      const t = e.target.closest('.dg-d'); if (t) SOI.tip(e, esc(t.dataset.tip)); };
    body.onmousemove = e => { const t = e.target.closest('.dg-d'); SOI.tip(e, t ? esc(t.dataset.tip) : null); };
    body.onmouseleave = e => SOI.tip(e, null);
    draw(false);
  }
  return { load, mount, diagnose, size, hypotheses, peers, LENS, B, get extra() { return X; } };
})();
