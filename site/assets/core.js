/* StatesOfIndia — shared data and layout helpers */
const SOI = (() => {
  const PILLARS = ['Economy', 'People', 'Infrastructure and environment', 'Governance, fiscal and political'];
  const GROUPS = { 'Large': 'large states', 'Small and hill': 'small and hill states', 'North East': 'North East states', 'Union Territory': 'Union Territories' };
  let DATA = null;

  async function load() {
    if (DATA) return DATA;
    const r = await fetch('data/states.json');
    DATA = await r.json();
    const secOrder = [];
    DATA.indicators.forEach(i => { const k = i.pillar + '|' + i.sector; if (!secOrder.includes(k)) secOrder.push(k); });
    DATA.indicators = DATA.indicators.map((x, n) => [x, n]).sort((x, y) =>
      (PILLARS.indexOf(x[0].pillar) - PILLARS.indexOf(y[0].pillar)) || (secOrder.indexOf(x[0].pillar + '|' + x[0].sector) - secOrder.indexOf(y[0].pillar + '|' + y[0].sector)) || (x[1] - y[1])).map(x => x[0]);
    DATA.stateBy = Object.fromEntries(DATA.states.map(s => [s.slug, s]));
    DATA.indBy = Object.fromEntries(DATA.indicators.map(i => [i.id, i]));
    return DATA;
  }

  function fmt(v, ind) {
    if (v === null || v === undefined || Number.isNaN(v)) return '–';
    const dp = ind && ind.dp !== undefined ? ind.dp : 1;
    return Number(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }
  function unitShort(ind) {
    const u = ind.unit;
    if (u === '%' ) return '%';
    if (u === '₹') return '';
    return '';
  }
  function show(v, ind) {
    if (v === null || v === undefined) return '–';
    if (ind.unit === '₹') return '₹' + fmt(v, ind);
    if (ind.unit === '%') return fmt(v, ind) + '%';
    return fmt(v, ind);
  }

  // Rank: 1 = best. dir 0 (neutral) ranks from highest.
  function rank(indId, slug, pool) {
    const ind = DATA.indBy[indId], vals = DATA.values[indId] || {};
    if (vals[slug] === undefined) return null;
    const keys = Object.keys(vals).filter(k => !pool || pool.includes(k));
    const d = ind.dir === -1 ? 1 : -1;
    const sorted = keys.sort((x, y) => d * (vals[x] - vals[y]));
    const v = vals[slug];
    const r = sorted.findIndex(k => vals[k] === v) + 1;
    return { r, n: keys.length };
  }
  function groupPool(slug) {
    const g = DATA.stateBy[slug].group;
    return DATA.states.filter(s => s.group === g).map(s => s.slug);
  }
  // percentile 0..1 where 1 = best, within a pool
  function pctile(indId, slug, pool) {
    const rk = rank(indId, slug, pool);
    if (!rk || rk.n < 2) return null;
    return 1 - (rk.r - 1) / (rk.n - 1);
  }
  function better(ind, a, b) {
    if (a === undefined || b === undefined || a === null || b === null || ind.dir === 0 || a === b) return 0;
    return (ind.dir === 1 ? a > b : a < b) ? 1 : -1;
  }

  function qs(k) { return new URLSearchParams(location.search).get(k); }
  function setQs(obj) {
    const p = new URLSearchParams(location.search);
    Object.entries(obj).forEach(([k, v]) => v ? p.set(k, v) : p.delete(k));
    history.replaceState(null, '', location.pathname + '?' + p.toString());
  }
  function el(tag, attrs = {}, html = '') {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (html) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function stateOptions(sel, current, exclude) {
    const groups = {};
    DATA.states.forEach(s => (groups[s.type] = groups[s.type] || []).push(s));
    sel.innerHTML = Object.entries(groups).map(([t, list]) =>
      `<optgroup label="${t}s">` + list.map(s => `<option value="${s.slug}"${s.slug === current ? ' selected' : ''}>${esc(s.name)}</option>`).join('') + '</optgroup>'
    ).join('');
  }

  // Tooltip
  let tipEl;
  function tip(e, html) {
    if (!tipEl) { tipEl = el('div', { class: 'tip', role: 'status' }); document.body.appendChild(tipEl); }
    if (!html) { tipEl.style.opacity = 0; return; }
    tipEl.innerHTML = html; tipEl.style.opacity = 1;
    const x = Math.min(e.clientX + 12, innerWidth - tipEl.offsetWidth - 8);
    tipEl.style.left = x + 'px'; tipEl.style.top = (e.clientY - 34) + 'px';
  }

  // Strip plot: every state as a faint dot on one axis, A and B highlighted, India as a tick.
  function strip(indId, a, b) {
    const ind = DATA.indBy[indId], vals = DATA.values[indId] || {};
    const ks = Object.keys(vals); if (!ks.length) return '';
    let lo = Math.min(...ks.map(k => vals[k])), hi = Math.max(...ks.map(k => vals[k]));
    const showIndia = ind.india != null && ind.india <= hi * 1.5 && ind.india >= lo - Math.abs(lo) * .5;
    if (showIndia) { lo = Math.min(lo, ind.india); hi = Math.max(hi, ind.india); }
    if (hi === lo) hi = lo + 1;
    const W = 300, P = 8, X = v => P + (v - lo) / (hi - lo) * (W - 2 * P);
    // "better" end on the right for readability
    const flip = ind.dir === -1;
    const XX = v => flip ? W - X(v) : X(v);
    let s = `<svg viewBox="0 0 ${W} 46" role="img" aria-label="${esc(ind.label)}: all states on one scale">`;
    s += `<line x1="${P}" x2="${W - P}" y1="22" y2="22" stroke="#E4DFD5" stroke-width="2"/>`;
    ks.forEach(k => {
      if (k === a || k === b) return;
      s += `<circle class="dot" data-k="${k}" cx="${XX(vals[k]).toFixed(1)}" cy="22" r="4" fill="#B9C0CE" fill-opacity=".7"/>`;
    });
    if (showIndia) s += `<line x1="${XX(ind.india)}" x2="${XX(ind.india)}" y1="10" y2="34" stroke="#14274E" stroke-width="2"/><text x="${XX(ind.india)}" y="44" font-size="9" text-anchor="middle" fill="#5B6478">India</text>`;
    [[a, 'var(--a)'], [b, 'var(--b)']].forEach(([k, c]) => {
      if (k && vals[k] !== undefined) s += `<circle class="dot" data-k="${k}" cx="${XX(vals[k]).toFixed(1)}" cy="22" r="7" fill="${c}" stroke="#fff" stroke-width="2"/>`;
    });
    s += `<text x="${P}" y="8" font-size="9" fill="#9aa1b1">${ind.dir === 0 ? 'lower' : 'worse'}</text><text x="${W - P}" y="8" font-size="9" fill="#9aa1b1" text-anchor="end">${ind.dir === 0 ? 'higher' : 'better'}</text>`;
    return s + '</svg>';
  }
  function bindStripTips(root) {
    root.addEventListener('mousemove', e => {
      const d = e.target.closest('.dot');
      if (!d) return tip(e, null);
      const row = e.target.closest('[data-ind]'); if (!row) return;
      const ind = DATA.indBy[row.dataset.ind], k = d.dataset.k;
      tip(e, `<b>${esc(DATA.stateBy[k].name)}</b> · ${show(DATA.values[ind.id][k], ind)} ${ind.unit !== '%' && ind.unit !== '₹' ? esc(ind.unit) : ''}`);
    });
    root.addEventListener('mouseleave', e => tip(e, null));
  }

  function spark(series, color) {
    const ys = Object.keys(series || {}).filter(y => series[y] != null).sort();
    if (ys.length < 3) return '';
    const v = ys.map(y => series[y]); const lo = Math.min(...v), hi = Math.max(...v) || 1;
    const W = 120, H = 32, X = i => 2 + i / (ys.length - 1) * (W - 4), Y = x => H - 3 - (x - lo) / ((hi - lo) || 1) * (H - 6);
    return `<svg class="spark" viewBox="0 0 ${W} ${H}"><polyline fill="none" stroke="${color}" stroke-width="2" points="${v.map((x, i) => X(i).toFixed(1) + ',' + Y(x).toFixed(1)).join(' ')}"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1])}" r="3" fill="${color}"/></svg>`;
  }

  function header(active) {
    const items = [['index.html', 'Home', 'home'], ['compare.html', 'Compare states', 'compare'], ['state.html', 'State profiles', 'state'], ['indicators.html', 'Indicators', 'indicators'], ['data.html', 'Data and methods', 'data']];
    const h = el('header', { class: 'site-head' });
    h.innerHTML = `<div class="wrap"><a class="brand" href="index.html" aria-label="StatesOfIndia home"><img src="assets/logo-a-compare.svg" alt="StatesOfIndia"></a>
      <button class="menu-btn" aria-label="Menu">Menu</button>
      <nav class="nav">${items.map(([u, t, k]) => `<a href="${u}" class="${k === active ? 'on' : ''}">${t}</a>`).join('')}</nav></div>`;
    h.querySelector('.menu-btn').onclick = () => h.querySelector('.nav').classList.toggle('open');
    document.body.prepend(h);
    const f = el('footer', { class: 'site-foot' });
    f.innerHTML = `<div class="wrap cols">
      <div><img src="assets/logo-a-compare-dark.svg" alt="StatesOfIndia" style="height:38px"><p style="margin-top:12px">Why are states poor, unequal and volatile? How can they become rich, equal and stable? A free tool to compare any two Indian states on public data.</p>
      <p class="small">Data compiled from official public sources, each cited beside its figure. Provided as is; check the original source before relying on a figure.</p></div>
      <div><b style="color:#fff">Explore</b><br><a href="compare.html">Compare states</a><br><a href="state.html">State profiles</a><br><a href="indicators.html">Indicators</a></div>
      <div><b style="color:#fff">About</b><br><a href="data.html">Data and methods</a><br><a href="about.html">About and roadmap</a><br><span class="small">Data updated ${DATA ? DATA.generated : ''}</span></div></div>`;
    document.body.appendChild(f);
  }

  return { load, fmt, show, rank, groupPool, pctile, better, qs, setQs, el, esc, stateOptions, strip, bindStripTips, spark, header, PILLARS, GROUPS, tip, get data() { return DATA; } };
})();
