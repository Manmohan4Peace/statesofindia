/* StatesOfIndia — shared data, charts, language and layout helpers (no build step). */
const SOI = (() => {
  const PILLARS = ['Social', 'Economic', 'Political', 'Infrastructure', 'Demography'];
  const GROUPS = { 'Large': 'large states', 'Small and hill': 'small and hill states', 'North East': 'North East states', 'Union Territory': 'Union Territories' };
  // Validated 8-slot categorical palette (dataviz reference instance). Colour follows the state, never its rank.
  const PAL = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  const MAXSEL = 8;
  // Pillar colours for sector badges and tiles; PILD is the darker shade for white text (4.5:1).
  const PILC = { Social: '#00b894', Economic: '#f47230', Political: '#6a4ce2', Infrastructure: '#257de0', Demography: '#ee7fac' };
  const PILD = { Social: '#007a64', Economic: '#b4500f', Political: '#5a3fd0', Infrastructure: '#1b65c0', Demography: '#a83d70' };
  const SEQ = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
  let DATA = null, MAP = null;
  const BASE = window.SOI_BASE || ''; // the app in /app/ sets '../'; website pages leave it empty

  /* ---------- language ---------- */
  let LANG = localStorage.getItem('soi-lang') || 'en';
  // English is written into the page; assets/tr.js then translates the whole page in place.
  function T(k) { return SOI_STR.en[k] || k; }
  function applyLang(root = document) {
    document.documentElement.lang = LANG;
    root.querySelectorAll('[data-t]').forEach(e => { if (e.dataset.tset !== '1') { e.textContent = T(e.dataset.t); e.dataset.tset = '1'; } });
    if (window.SOI_TR) SOI_TR.apply(LANG);
    if (LANG !== 'en' && SOI_FONTS[LANG] && !document.getElementById('font-' + LANG)) {
      const l = document.createElement('link'); l.id = 'font-' + LANG; l.rel = 'stylesheet';
      l.href = `https://fonts.googleapis.com/css2?family=${SOI_FONTS[LANG]}:wght@400;700&display=swap`; document.head.appendChild(l);
    }
    const n = document.getElementById('lang-note');
    if (n) { n.hidden = LANG === 'en'; n.textContent = T('lang_note'); n.dir = SOI_RTL.includes(LANG) ? 'rtl' : 'ltr'; }
  }
  function setLang(l) { LANG = l; localStorage.setItem('soi-lang', l); applyLang(); document.dispatchEvent(new Event('soi-lang')); }

  /* ---------- data ---------- */
  async function load() {
    if (DATA) return DATA;
    DATA = await (await fetch(BASE + 'data/states.json')).json();
    DATA.stateBy = Object.fromEntries(DATA.states.map(s => [s.slug, s]));
    DATA.indBy = Object.fromEntries(DATA.indicators.map(i => [i.id, i]));
    DATA.secOrder = DATA.sectors.map(s => s.id);
    DATA.regionBy = Object.fromEntries((DATA.regions || []).map(r => [r.slug, r]));
    if (window.SOI_TR) SOI_TR.setEntities([...DATA.states.map(s => s.name), ...(DATA.regions || []).map(r => r.name + ' region'), 'DNH and DD', 'Andaman and Nicobar',
      ...DATA.indicators.map(i => i.label)]);
    return DATA;
  }
  async function loadMap() { if (!MAP) MAP = await (await fetch(BASE + 'data/map.json')).json(); return MAP; }

  const isRegion = k => typeof k === 'string' && k.startsWith('r-');
  function name(k) { return k === 'india' ? T('india') : isRegion(k) ? DATA.regionBy[k].name + ' region' : DATA.stateBy[k].name; }
  function val(id, k) { return isRegion(k) ? (DATA.rvalues[id] || {})[k] : (DATA.values[id] || {})[k]; }
  // Share of states and UTs that a value does better than (0..1); null for neutral measures.
  function pctOf(id, v) {
    const ind = DATA.indBy[id]; if (v == null || !ind || ind.dir === 0) return null;
    const vs = Object.values(DATA.values[id] || {}); if (vs.length < 2) return null;
    const beat = vs.filter(x => ind.dir === 1 ? v > x : v < x).length, tie = vs.filter(x => x === v).length;
    return Math.min(1, Math.max(0, (beat + Math.max(0, tie - 1) / 2) / (vs.length - 1)));
  }
  function fmt(v, ind, dp) {
    if (v === null || v === undefined || Number.isNaN(v)) return '–';
    if (dp === undefined) dp = ind && ind.dp !== undefined ? ind.dp : 1;
    return Number(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }
  function show(v, ind, dp) {
    if (v === null || v === undefined) return '–';
    if (ind.unit === '₹') return '₹' + fmt(v, ind, dp);
    if (ind.unit === '%' || ind.unit.startsWith('% ')) return fmt(v, ind, dp) + '%';
    return fmt(v, ind, dp);
  }
  function unit(ind) { return ind.unit === '%' || ind.unit === '₹' ? '' : ind.unit.startsWith('% ') ? ind.unit.slice(2) : ind.unit; }
  function rank(indId, slug, pool) {
    const ind = DATA.indBy[indId], vals = DATA.values[indId] || {};
    if (vals[slug] === undefined) return null;
    const keys = Object.keys(vals).filter(k => !pool || pool.includes(k));
    const d = ind.dir === -1 ? 1 : -1;
    const sorted = keys.sort((x, y) => d * (vals[x] - vals[y]));
    return { r: sorted.findIndex(k => vals[k] === vals[slug]) + 1, n: keys.length };
  }
  function groupPool(slug) { const g = DATA.stateBy[slug].group; return DATA.states.filter(s => s.group === g).map(s => s.slug); }
  function pctile(indId, slug, pool) { const rk = rank(indId, slug, pool); return rk && rk.n > 1 ? 1 - (rk.r - 1) / (rk.n - 1) : null; }
  function better(ind, a, b) {
    if (a == null || b == null || ind.dir === 0 || a === b) return 0;
    return (ind.dir === 1 ? a > b : a < b) ? 1 : -1;
  }
  // "2011-12" -> 2011.5, "2019-21" -> 2020, "2024" -> 2024
  function yx(y) {
    const m = String(y).match(/^(\d{4})(?:-(\d{2,4}))?/); if (!m) return null;
    const a = +m[1]; if (!m[2]) return a;
    const b = m[2].length === 2 ? Math.floor(a / 100) * 100 + +m[2] : +m[2];
    return (a + b) / 2;
  }
  function seriesPts(indId, slug, lo = -1e9, hi = 1e9) {
    const s = ((isRegion(slug) ? DATA.rseries : DATA.series)[indId] || {})[slug] || {};
    return Object.entries(s).filter(([, v]) => v != null).map(([y, v]) => ({ y, x: yx(y), v })).filter(p => p.x != null && p.x >= lo && p.x <= hi + .99).sort((a, b) => a.x - b.x);
  }

  /* ---------- projection: least-squares trend with an 80% prediction interval ---------- */
  const T80 = [0, 3.078, 1.886, 1.638, 1.533, 1.476, 1.440, 1.415, 1.397, 1.383, 1.372, 1.363, 1.356, 1.350, 1.345, 1.341, 1.337, 1.333, 1.330, 1.328, 1.325];
  function project(pts, ind, toX, maxN = 10) {
    const p = pts.slice(-maxN); if (p.length < 4) return null;
    // Log scale (proportional change) for positive counts, money and rates; straight line for shares, years and scores.
    const logm = !/^%|years|score/.test(ind.unit) && ind.dir !== 0 || ['pop', 'birth_rate'].includes(ind.id);
    const tf = v => logm ? Math.log(v) : v, inv = v => logm ? Math.exp(v) : v;
    if (logm && p.some(q => q.v <= 0)) return null;
    const n = p.length, xs = p.map(q => q.x), ys = p.map(q => tf(q.v));
    const xm = xs.reduce((a, b) => a + b) / n, ym = ys.reduce((a, b) => a + b) / n;
    let sxx = 0, sxy = 0; xs.forEach((x, i) => { sxx += (x - xm) ** 2; sxy += (x - xm) * (ys[i] - ym); });
    const b = sxy / sxx, a = ym - b * xm;
    let sse = 0; xs.forEach((x, i) => sse += (ys[i] - (a + b * x)) ** 2);
    const s = Math.sqrt(sse / (n - 2)), t = T80[Math.min(n - 2, 20)] || 1.282;
    const lastX = xs[n - 1], out = [];
    const clamp = v => (ind.unit.startsWith('%') && !/GSDP|GSVA|a year|change/.test(ind.unit)) ? Math.max(0, Math.min(100, v)) : (logm || ind.dir !== 0 ? Math.max(0, v) : v);
    for (let x = Math.floor(lastX) + 1; x <= toX; x++) {
      const se = s * Math.sqrt(1 + 1 / n + (x - xm) ** 2 / sxx);
      const m = a + b * x;
      out.push({ x, v: clamp(inv(m)), lo: clamp(inv(m - t * se)), hi: clamp(inv(m + t * se)) });
    }
    return { pts: out, slope: b, log: logm, n, from: p[0].y, to: p[n - 1].y };
  }

  /* ---------- small DOM helpers ---------- */
  function qs(k) { return new URLSearchParams(location.search).get(k); }
  function setQs(obj) {
    const p = new URLSearchParams(location.search);
    Object.entries(obj).forEach(([k, v]) => v ? p.set(k, v) : p.delete(k));
    history.replaceState(null, '', location.pathname + '?' + p.toString());
  }
  function el(tag, attrs = {}, html = '') { const e = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); if (html) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function stateOptions(sel, current, placeholder, withRegions) {
    const groups = {};
    if (withRegions) groups['Region'] = DATA.regions.map(r => ({ slug: r.slug, name: r.name + ' region' }));
    DATA.states.forEach(s => (groups[s.type] = groups[s.type] || []).push(s));
    sel.innerHTML = (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') + Object.entries(groups).map(([t, list]) =>
      `<optgroup label="${t === 'Union Territory' ? 'Union Territories' : t + 's'}">` + list.map(s => `<option value="${s.slug}"${s.slug === current ? ' selected' : ''}>${esc(s.name)}</option>`).join('') + '</optgroup>').join('');
  }
  let tipEl;
  function tip(e, html) {
    if (!tipEl) { tipEl = el('div', { class: 'tip', role: 'status' }); document.body.appendChild(tipEl); }
    if (!html) { tipEl.style.opacity = 0; return; }
    tipEl.innerHTML = html; tipEl.style.opacity = 1;
    const x = Math.min(e.clientX + 14, innerWidth - tipEl.offsetWidth - 8);
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, e.clientY - tipEl.offsetHeight - 10) + 'px';
  }
  function csv(rows, name) {
    const body = rows.map(r => r.map(c => /[",\n]/.test(String(c ?? '')) ? '"' + String(c).replace(/"/g, '""') + '"' : (c ?? '')).join(',')).join('\n');
    const a = el('a', { href: 'data:text/csv;charset=utf-8,' + encodeURIComponent(body), download: name }); document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- charts ---------- */
  function niceTicks(lo, hi, n = 4) {
    const span = hi - lo || 1, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0) || step0;
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }
  function short(v) {
    const a = Math.abs(v);
    if (a >= 1e5) return (v / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + 'L';
    if (a >= 1e3) return (v / 1e3).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + 'k';
    return v.toLocaleString('en-IN', { maximumFractionDigits: a < 10 ? 1 : 0 });
  }

  // Ranked bars: every state with data, chosen states coloured and labelled, India as a reference line.
  function bars(indId, sel, opts = {}) {
    const ind = DATA.indBy[indId], vals = DATA.values[indId] || {};
    const regs = sel.filter(isRegion), memberOf = {};
    regs.forEach(r => DATA.regionBy[r].members.forEach(m => { if (!(m in memberOf)) memberOf[m] = r; }));
    let ks = Object.keys(vals); if (opts.only) ks = ks.filter(k => sel.includes(k) || memberOf[k]);
    if (!ks.length) return `<p class="na">No data for the chosen states.</p>`;
    const d = ind.dir === -1 ? 1 : -1; ks.sort((x, y) => d * (vals[x] - vals[y]));
    const srt = ks.map(k => vals[k]).sort((a, b) => a - b), p90 = srt[Math.floor(srt.length * .9)] || srt[srt.length - 1];
    const lo = Math.min(0, srt[0]); let hi = Math.max(srt[srt.length - 1], ind.india != null && ind.india < srt[srt.length - 1] * 1.6 ? ind.india : -Infinity);
    const clip = srt.length > 8 && p90 > 0 && hi > 3 * p90 ? 3 * p90 : null; if (clip) hi = clip;
    const many = ks.length > 12, bh = many ? 9 : 20, gap = many ? 3 : 6, L = many ? 8 : 150, R = 150, W = opts.w || 640;
    const H = ks.length * (bh + gap) + 22, X = v => L + (v - lo) / ((hi - lo) || 1) * (W - L - R);
    let s = `<svg class="chart bars anim" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ind.label)} by state, ${ind.dir === 0 ? 'highest first' : 'best first'}">`;
    ks.forEach((k, i) => {
      const y = i * (bh + gap) + 4, on = sel.includes(k), mr = memberOf[k], c = on ? PAL[sel.indexOf(k)] : mr ? PAL[sel.indexOf(mr)] + '80' : '#CBD2DD';
      const vv = clip ? Math.min(vals[k], clip) : vals[k], x0 = X(Math.min(0, vv)), w = Math.max(1, Math.abs(X(vv) - X(0)));
      s += `<g class="hit" data-k="${k}"><rect x="0" y="${y - gap / 2}" width="${W}" height="${bh + gap}" fill="transparent"/>`;
      s += `<rect x="${x0}" y="${y}" width="${w}" height="${bh}" rx="${Math.min(4, bh / 2)}" fill="${c}"/>`;
      if (clip && vals[k] > clip) s += `<path d="M${X(vv) - 10},${y - 1}l4,${bh + 2}M${X(vv) - 5},${y - 1}l4,${bh + 2}" stroke="#fff" stroke-width="2"/>`;
      if (!many) s += `<text x="${L - 8}" y="${y + bh / 2 + 4}" text-anchor="end" font-size="12" fill="${on ? '#16203A' : '#5B6478'}" font-weight="${on ? 700 : 400}">${esc(DATA.stateBy[k].name.replace('Dadra and Nagar Haveli and Daman and Diu', 'DNH and DD').replace('Andaman and Nicobar Islands', 'Andaman and Nicobar'))}</text>`;
      if (on || !many || (clip && vals[k] > clip)) s += `<text x="${X(Math.max(0, vv)) + 5}" y="${y + bh / 2 + 4}" font-size="${many ? 10 : 12}" fill="#16203A" font-weight="${on ? 700 : 400}">${many ? esc(DATA.stateBy[k].name.replace('Dadra and Nagar Haveli and Daman and Diu', 'DNH and DD').replace('Andaman and Nicobar Islands', 'Andaman and Nicobar')) + ' ' : ''}${show(vals[k], ind)}</text>`;
      s += '</g>';
    });
    regs.forEach(r => { const v = (DATA.rvalues[indId] || {})[r]; if (v == null || v < lo || v > hi) return; const x = X(v);
      s += `<line x1="${x}" x2="${x}" y1="0" y2="${H - 16}" stroke="${PAL[sel.indexOf(r)]}" stroke-width="2.5"/><text x="${x + 4}" y="12" font-size="11" font-weight="700" fill="#16203A">${esc(DATA.regionBy[r].name)} ${show(v, ind)}</text>`; });
    if (ind.india != null && ind.india >= lo && ind.india <= hi) {
      const x = X(ind.india); s += `<line x1="${x}" x2="${x}" y1="0" y2="${H - 16}" stroke="#14274E" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${x}" y="${H - 4}" font-size="11" text-anchor="middle" fill="#14274E">${T('india')} ${show(ind.india, ind)}</text>`;
    }
    return s + '</svg>';
  }
  function bindBarTips(root, indId) {
    root.addEventListener('mousemove', e => {
      const g = e.target.closest('.hit'); if (!g) return tip(e, null);
      const ind = DATA.indBy[g.closest('[data-ind]')?.dataset.ind || indId], k = g.dataset.k, rk = rank(ind.id, k);
      tip(e, `<b>${esc(DATA.stateBy[k].name)}</b><br>${show(DATA.values[ind.id][k], ind)} ${esc(unit(ind))}<br><span style="opacity:.8">${T('rank')} ${rk.r} of ${rk.n}</span>`);
    });
    root.addEventListener('mouseleave', e => tip(e, null));
  }

  // Multi-line chart over a year range. lines: [{k, name, color, pts:[{x,v,y}], dash}] ; proj: {pts:[{x,v,lo,hi}], color}
  function lines(ind, L, opts = {}) {
    const all = L.flatMap(l => l.pts); const pj = opts.proj ? opts.proj.pts : [];
    if (all.length < 2) return `<p class="na">Not enough years of data for a trend.</p>`;
    const xs = all.map(p => p.x).concat(pj.map(p => p.x)), vs = all.map(p => p.v).concat(pj.flatMap(p => [p.lo, p.hi]));
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 === x0) x1 = x0 + 1;
    let v0 = Math.min(...vs), v1 = Math.max(...vs); const pad = (v1 - v0) * .08 || 1; v0 = v0 - pad; v1 = v1 + pad;
    if (v0 > 0 && v0 < (v1 - v0) * .6) v0 = 0;
    const W = opts.w || 640, H = opts.h || 260, Lm = 48, Rm = opts.endLabels === false ? 14 : 120, Tm = 12, Bm = 26;
    const X = x => Lm + (x - x0) / (x1 - x0) * (W - Lm - Rm), Y = v => Tm + (1 - (v - v0) / (v1 - v0)) * (H - Tm - Bm);
    let s = `<svg class="chart lines anim" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ind.label)} over time">`;
    niceTicks(v0, v1).forEach(t => s += `<line x1="${Lm}" x2="${W - Rm}" y1="${Y(t)}" y2="${Y(t)}" stroke="#ECE7DD"/><text x="${Lm - 6}" y="${Y(t) + 4}" font-size="11" text-anchor="end" fill="#5B6478">${short(t)}</text>`);
    niceTicks(x0, x1, 6).filter(t => Number.isInteger(t)).forEach(t => s += `<text x="${X(t)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#5B6478">${t}</text>`);
    if (opts.proj && pj.length) {
      const last = opts.proj.from; const band = [last ? { x: last.x, lo: last.v, hi: last.v, v: last.v } : null, ...pj].filter(Boolean);
      s += `<path d="M${band.map(p => X(p.x) + ',' + Y(p.hi)).join('L')}L${band.slice().reverse().map(p => X(p.x) + ',' + Y(p.lo)).join('L')}Z" fill="${opts.proj.color}" fill-opacity=".14"/>`;
      s += `<polyline fill="none" stroke="${opts.proj.color}" stroke-width="2" stroke-dasharray="5 4" points="${band.map(p => X(p.x) + ',' + Y(p.v)).join(' ')}"/>`;
      const e = pj[pj.length - 1];
      if (opts.endLabels !== false) s += `<text x="${X(e.x) + 6}" y="${Y(e.v) + 4}" font-size="11" fill="#16203A">${show(e.v, ind)} in ${e.x}</text>`;
    }
    const ends = [];
    L.forEach(l => {
      if (!l.pts.length) return;
      const pts = l.pts.map(p => X(p.x).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
      s += `<polyline fill="none" stroke="${l.color}" stroke-width="${l.dash ? 1.5 : 2}" ${l.dash ? 'stroke-dasharray="4 3"' : ''} points="${pts}"/>`;
      l.pts.forEach(p => s += `<circle cx="${X(p.x)}" cy="${Y(p.v)}" r="${l.pts.length > 14 ? 2 : 3}" fill="${l.color}" stroke="#fff" stroke-width="1"/>`);
      const e = l.pts[l.pts.length - 1]; ends.push({ y: Y(e.v), x: X(e.x), name: l.name, color: l.color });
    });
    if (opts.endLabels !== false) {
      ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
      ends.forEach(e => s += `<rect x="${W - Rm + 6}" y="${e.y - 5}" width="8" height="8" rx="2" fill="${e.color}"/><text x="${W - Rm + 18}" y="${e.y + 3}" font-size="11" fill="#16203A">${esc(e.name.length > 16 ? e.name.slice(0, 15) + '…' : e.name)}</text>`);
    }
    s += `<line class="xh" x1="0" x2="0" y1="${Tm}" y2="${H - Bm}" stroke="#14274E" stroke-opacity=".35" visibility="hidden"/><rect class="hov" x="${Lm}" y="${Tm}" width="${W - Lm - Rm}" height="${H - Tm - Bm}" fill="transparent"/>`;
    s += '</svg>';
    const wrap = el('div', { class: 'linewrap' }, s);
    const svg = wrap.firstChild, xh = svg.querySelector('.xh');
    svg.querySelector('.hov')?.addEventListener('mousemove', e => {
      const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * W, xv = x0 + (mx - Lm) / (W - Lm - Rm) * (x1 - x0);
      let best = null; L.forEach(l => l.pts.forEach(p => { if (!best || Math.abs(p.x - xv) < Math.abs(best.x - xv)) best = p; }));
      pj.forEach(p => { if (!best || Math.abs(p.x - xv) < Math.abs(best.x - xv)) best = { x: p.x, proj: p }; });
      if (!best) return;
      xh.setAttribute('x1', X(best.x)); xh.setAttribute('x2', X(best.x)); xh.setAttribute('visibility', 'visible');
      let h;
      if (best.proj) h = `<b>${best.x}</b> (${T('proj').toLowerCase()})<br>${show(best.proj.v, ind)}; ${T('range80')} ${show(best.proj.lo, ind)} to ${show(best.proj.hi, ind)}`;
      else h = `<b>${best.y}</b><br>` + L.map(l => { const p = l.pts.find(q => q.x === best.x); return p ? `<span style="color:${l.color}">■</span> ${esc(l.name)}: ${show(p.v, ind)}` : ''; }).filter(Boolean).join('<br>');
      tip(e, h);
    });
    svg.querySelector('.hov')?.addEventListener('mouseleave', e => { tip(e, null); xh.setAttribute('visibility', 'hidden'); });
    return wrap;
  }

  // Choropleth map. sel: chosen states (outlined). onClick(slug).
  async function map(host, indId, sel = [], onClick) {
    const M = await loadMap(); const ind = DATA.indBy[indId], vals = DATA.values[indId] || {};
    const ks = Object.keys(vals), sorted = ks.map(k => vals[k]).sort((a, b) => a - b);
    const q = v => { if (v == null) return null; const i = sorted.filter(x => x <= v).length - 1; return Math.min(SEQ.length - 1, Math.floor(i / sorted.length * SEQ.length)); };
    const tiny = s => { const b = M.states[s].bb; return (b[2] - b[0]) * (b[3] - b[1]) < 260; };
    let s = `<svg class="chart map" viewBox="0 0 ${M.w} ${M.h}" role="group" aria-label="Map of India coloured by ${esc(ind.label)}">`;
    Object.entries(M.states).forEach(([k, g]) => {
      const c = vals[k] == null ? '#EEE9DF' : SEQ[ind.dir === -1 ? SEQ.length - 1 - q(vals[k]) : q(vals[k])], on = sel.includes(k);
      s += `<g class="st" data-k="${k}" tabindex="0" role="button" aria-label="${esc(DATA.stateBy[k].name)}"><path d="${g.d}" fill="${c}" stroke="${on ? '#14274E' : '#fff'}" stroke-width="${on ? 3 : 1}"/>`;
      if (tiny(k)) s += `<circle cx="${g.c[0]}" cy="${g.c[1]}" r="9" fill="${c}" stroke="${on ? '#14274E' : '#5B6478'}" stroke-width="${on ? 3 : 1}"/>`;
      s += '</g>';
    });
    sel.forEach((k, i) => { const g = M.states[k]; if (g) s += `<g pointer-events="none"><circle cx="${g.c[0]}" cy="${g.c[1]}" r="13" fill="${PAL[i]}" stroke="#fff" stroke-width="3"/><text x="${g.c[0]}" y="${g.c[1] + 5}" font-size="14" font-weight="800" text-anchor="middle" fill="#fff">${i + 1}</text></g>`; });
    s += '</svg>';
    const lo = sorted[0], hi = sorted[sorted.length - 1];
    host.innerHTML = s + `<div class="maplegend"><span>${show(ind.dir === -1 ? hi : lo, ind)}</span>${SEQ.map(c => `<i style="background:${c}"></i>`).join('')}<span>${show(ind.dir === -1 ? lo : hi, ind)}</span>
      <span class="muted">${ind.dir === 0 ? 'darker = higher (neither better nor worse)' : ind.dir === 1 ? 'darker = better (higher is better)' : 'darker = better (lower is better)'}; grey = no data</span></div>
      <p class="tiny muted">${esc(M.note)}</p>`;
    host.onmousemove = e => { const g = e.target.closest('.st'); if (!g) return tip(e, null); const k = g.dataset.k, rk = rank(indId, k);
      tip(e, `<b>${esc(DATA.stateBy[k].name)}</b><br>${show(vals[k], ind)} ${esc(unit(ind))}${rk ? `<br><span style="opacity:.8">${T('rank')} ${rk.r} of ${rk.n}</span>` : ''}`); };
    host.onmouseleave = e => tip(e, null);
    if (onClick) { host.onclick = e => { const g = e.target.closest('.st'); if (g) onClick(g.dataset.k); }; host.onkeydown = e => { const g = e.target.closest('.st'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(g.dataset.k); } }; }
  }

  // Small locator map: all of India in a pale tint, the chosen state (or a region's members) filled in its colour.
  async function locator(k, color, cls = 'locmini') {
    const M = await loadMap();
    if (!document.getElementById('soi-india')) {
      const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;width:0;height:0';
      d.innerHTML = `<defs><g id="soi-india">${Object.values(M.states).map(g => `<path d="${g.d}"/>`).join('')}</g></defs>`; document.body.appendChild(d);
    }
    const ks = isRegion(k) ? (DATA.regionBy[k]?.members || []) : [k];
    const hl = ks.map(x => M.states[x]).filter(Boolean).map(g => { const b = g.bb, small = (b[2] - b[0]) * (b[3] - b[1]) < 260;
      return `<path d="${g.d}" fill="${color}"/>` + (small ? `<circle cx="${g.c[0]}" cy="${g.c[1]}" r="26" fill="${color}" fill-opacity=".35"/><circle cx="${g.c[0]}" cy="${g.c[1]}" r="12" fill="${color}"/>` : ''); }).join('');
    return `<svg class="${cls}" viewBox="0 0 ${M.w} ${M.h}" aria-hidden="true"><use href="#soi-india" fill="${color}" fill-opacity=".2" stroke="#fff" stroke-width="2"/>${hl}</svg>`;
  }
  // Office holder with the form of address used by the state's government, e.g. "Shri X", "Thiru X", "Smt. X".
  function honour(p, role) { const n = p && p[role]; if (!n) return ''; const t = p[role + '_title']; return t ? t + ' ' + n : n; }
  // Sectors chosen for a comparison: up to MAXSEC sector ids, or ['all'].
  const MAXSEC = 4;
  function parseSectors(v) {
    const l = [...new Set(String(v || '').split(',').map(x => x.trim()).filter(x => x === 'all' || DATA.secOrder.includes(x)))];
    return l.includes('all') ? ['all'] : l.slice(0, MAXSEC);
  }

  function spark(pts, color, proj) {
    if (!pts || pts.length < 3) return '';
    const all = pts.map(p => p.v).concat(proj ? proj.pts.flatMap(p => [p.v]) : []);
    const lo = Math.min(...all), hi = Math.max(...all), xs = pts.map(p => p.x).concat(proj ? proj.pts.map(p => p.x) : []);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), W = 130, H = 34;
    const X = x => 3 + (x - x0) / ((x1 - x0) || 1) * (W - 6), Y = v => H - 4 - (v - lo) / ((hi - lo) || 1) * (H - 8);
    let s = `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" points="${pts.map(p => X(p.x).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ')}"/>`;
    if (proj) { const l = pts[pts.length - 1]; s += `<polyline fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="3 3" points="${[{ x: l.x, v: l.v }, ...proj.pts].map(p => X(p.x).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ')}"/>`; }
    const e = pts[pts.length - 1];
    return s + `<circle cx="${X(e.x)}" cy="${Y(e.v)}" r="3" fill="${color}"/></svg>`;
  }

  function header(active) {
    const items = [['index.html', 'nav_home', 'home'], ['compare.html', 'nav_compare', 'compare'], ['state.html', 'nav_know', 'state'], ['diagnose.html', 'nav_diag', 'diagnose'], ['indicators.html', 'nav_ind', 'indicators'], ['data.html', 'nav_data', 'data']];
    const h = el('header', { class: 'site-head' });
    h.innerHTML = `<div class="wrap"><a class="brand" href="index.html" aria-label="StatesOfIndia home"><img src="assets/logo-dark.svg" alt="StatesOfIndia"></a>
      <button class="menu-btn" aria-label="Menu">☰</button>
      <nav class="nav">${items.map(([u, t, k]) => `<a href="${u}" class="${k === active ? 'on' : ''}" data-t="${t}"></a>`).join('')}</nav>
      <div class="gsearch"><input type="search" id="gsq" placeholder="Search state or district" aria-label="Find a state or district" autocomplete="off"><div class="gsres" id="gsres" hidden></div></div>
      <label class="lang"><span class="sr">Language</span><select id="lang-sel" aria-label="Language">${SOI_LANGS.map(([c, n, en]) => `<option value="${c}"${c === LANG ? ' selected' : ''}>${n}${c === 'en' ? '' : ' · ' + en}</option>`).join('')}</select></label></div>
      <div id="lang-note" class="lang-note" hidden></div>`;
    h.querySelector('.menu-btn').onclick = () => h.querySelector('.nav').classList.toggle('open');
    h.querySelector('#lang-sel').onchange = e => setLang(e.target.value);
    // find any state or district by name
    let NAMES = null; const q = h.querySelector('#gsq'), res = h.querySelector('#gsres');
    const norm = x => x.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '');
    q.addEventListener('focus', async () => { if (!NAMES) NAMES = await (await fetch('data/districts/names.json')).json(); });
    q.addEventListener('input', async () => {
      if (!NAMES) NAMES = await (await fetch('data/districts/names.json')).json();
      const t = norm(q.value.trim()); if (t.length < 2) { res.hidden = true; return; }
      const hit = n => { const a = norm(n); return a.startsWith(t) ? 0 : a.includes(' ' + t) ? 1 : a.includes(t) ? 2 : -1; };
      const st = DATA.states.map(x => [hit(x.name), x.name, 'State or UT', `state.html?s=${x.slug}`]).filter(x => x[0] >= 0);
      const ds = Object.entries(NAMES).map(([id, [n, sl]]) => [hit(n), n, 'District, ' + (DATA.stateBy[sl]?.name || sl), `state.html?s=${sl}&d=${id}#districts`]).filter(x => x[0] >= 0);
      const all = [...st, ...ds].sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).slice(0, 9);
      res.innerHTML = all.length ? all.map(x => `<a href="${x[3]}"><b>${esc(x[1])}</b><small>${esc(x[2])}</small></a>`).join('') : '<p class="tiny muted" style="margin:6px 10px">No match. Districts follow Census 2011 boundaries; a newer district is inside its parent district.</p>';
      res.hidden = false;
    });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = res.querySelector('a'); if (a) location.href = a.href; } if (e.key === 'Escape') res.hidden = true; });
    document.addEventListener('click', e => { if (!e.target.closest('.gsearch')) res.hidden = true; });
    document.body.prepend(h);
    const f = el('footer', { class: 'site-foot' });
    f.innerHTML = `<div class="wrap fbar">
      <a class="fbrand" href="index.html"><img src="assets/logo-dark.svg" alt="StatesOfIndia"></a>
      <nav class="flinks" aria-label="Footer"><a href="compare.html" data-t="nav_compare"></a><a href="state.html" data-t="nav_know"></a><a href="diagnose.html" data-t="nav_diag"></a><a href="indicators.html" data-t="nav_ind"></a><a href="data.html" data-t="nav_data"></a><a href="about.html" data-t="nav_about"></a><a href="about.html#contact">Contact</a><a href="mailto:contact@statesofindia.org">contact@statesofindia.org</a></nav>
      <p class="fnote">Public data, every figure cited. Provided as is; check the original source before relying on a figure. District maps and data: <a href="https://www.districtinsights.org" target="_blank" rel="noopener">District Insights</a> (CC BY-NC-SA 4.0). Data updated ${DATA ? DATA.generated : ''}.</p></div>`;
    document.body.appendChild(f);
    applyLang();
  }

  return { isRegion, name, val, pctOf, load, loadMap, fmt, show, unit, rank, groupPool, pctile, better, yx, seriesPts, project, qs, setQs, el, esc, stateOptions, tip, csv,
    bars, bindBarTips, lines, map, spark, header, locator, honour, parseSectors, MAXSEC, PILC, PILD, T, applyLang, PILLARS, GROUPS, PAL, MAXSEL, get lang() { return LANG; }, get data() { return DATA; } };
})();
/* Scroll reveal and count-up, applied to any .reveal element and [data-count] number. */
(() => {
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .08 }) : null;
  const scan = () => document.querySelectorAll('.reveal:not(.in)').forEach(el => io ? io.observe(el) : el.classList.add('in'));
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', scan);
})();
