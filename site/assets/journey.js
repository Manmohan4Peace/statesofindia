/* India's journey to 2047: how far India has come since 1960, and the Viksit Bharat aim.
   Shared by the website home page and the app. Data: data/india_growth.json (pipeline/scripts/build_india.py).
   SOI_JOURNEY.mount(host, base) draws the panel; SOI_JOURNEY.float(panel) adds the floating button that
   appears once the panel has scrolled out of view. Load after core.js. */
const SOI_JOURNEY = (() => {
  let G = null;
  const usd = v => '$' + Math.round(v).toLocaleString('en-US');
  const tn = v => `$${v < .1 ? v.toFixed(2) : v.toFixed(1).replace(/\.0$/, '')} trillion`;
  const M = [
    { id: 'gdp', tab: 'Economy', what: 'Size of the economy (GDP, current US dollars)', f: tn, src: 'wdi',
      say: m => `After inflation, the economy is ${Math.round(m.real_times)} times its 1960 size.` },
    { id: 'pc', tab: 'Income per person', what: 'GDP per person (current US dollars)', f: usd, src: 'wdi',
      say: m => `After inflation, output per person is ${Math.round(m.real_times)} times its 1960 level.` },
    { id: 'life', tab: 'Life expectancy', what: 'Life expectancy at birth', f: v => `${Math.round(v)} years`, src: 'wdi',
      say: m => `People born today can expect to live ${Math.round(m.series[m.series.length - 1][1] - m.series[0][1])} years longer than those born in 1960.` },
    { id: 'poverty', tab: 'Extreme poverty', what: 'People living on less than $3.00 a day (2021 prices)', f: v => `${v}%`, src: 'pip',
      say: m => { const s = m.series, a = s[0], b = s[s.length - 1]; return `Extreme poverty is down from ${a[1]}% in ${a[0]} to ${b[1]}% in ${b[0]}.`; },
      note: 'Surveys since 2022-23 use a newer method, so compare them with earlier years with care.' }];
  const ends = id => { const s = G.measures[id].series; return [s[0], s[s.length - 1]]; };
  const load = async base => G || (G = await (await fetch(base + 'data/india_growth.json')).json());

  function chart(d, width) {
    const s = G.measures[d.id].series, W = width, H = 170, L = 8, R = 14, T = 30, B = 22, y0 = s[0][0], y1 = s[s.length - 1][0], top = Math.max(...s.map(p => p[1]));
    const X = y => L + (y - y0) / (y1 - y0) * (W - L - R), Y = v => T + (1 - v / top) * (H - T - B);
    const line = s.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '), last = s[s.length - 1];
    const years = [y0, ...[1980, 2000].filter(y => y - y0 > 8), y1];
    const w = SOI.el('div', { class: 'jy-chart' }, `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${SOI.esc(d.what)}: ${d.f(s[0][1])} in ${y0}, ${d.f(last[1])} in ${y1}">
      <defs><linearGradient id="jyfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F9A54A" stop-opacity=".42"/><stop offset="1" stop-color="#F9A54A" stop-opacity=".03"/></linearGradient></defs>
      <line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="jy-base"/>
      <polygon fill="url(#jyfill)" points="${X(y0)},${H - B} ${line} ${X(y1)},${H - B}"/>
      <polyline class="jy-line" pathLength="1" points="${line}"/>
      <circle cx="${X(y1)}" cy="${Y(last[1])}" r="5" class="jy-dot"/>
      ${years.map((y, i) => `<text x="${X(y)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === years.length - 1 ? 'end' : 'middle'}">${y}</text>`).join('')}
      <line class="jy-xh" y1="${T - 6}" y2="${H - B}" visibility="hidden"/><circle class="jy-hd" r="4.5" visibility="hidden"/></svg>`);
    const svg = w.firstElementChild, xh = svg.querySelector('.jy-xh'), hd = svg.querySelector('.jy-hd');
    svg.addEventListener('pointermove', e => {
      const r = svg.getBoundingClientRect(), y = y0 + ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (y1 - y0);
      const p = s.reduce((a, b) => Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a);
      xh.setAttribute('x1', X(p[0])); xh.setAttribute('x2', X(p[0])); hd.setAttribute('cx', X(p[0])); hd.setAttribute('cy', Y(p[1]));
      [xh, hd].forEach(n => n.setAttribute('visibility', 'visible'));
      SOI.tip(e, `<b>${p[0]}</b><br>${d.f(p[1])}`);
    });
    svg.addEventListener('pointerleave', e => { [xh, hd].forEach(n => n.setAttribute('visibility', 'hidden')); SOI.tip(e, null); });
    return w;
  }

  async function mount(host, base = '') {
    await load(base);
    const left = G.target_year - new Date().getFullYear(), src = k => `<a href="${G.sources[k].url}" target="_blank" rel="noopener">${SOI.esc(G.sources[k].name)}</a>`;
    host.classList.add('jy');
    host.innerHTML = `<div class="jy-top"><div><h2>India's journey to 2047</h2><p>Viksit Bharat: the goal of a developed India by 2047</p></div><div class="jy-left"><b>${left}</b><span>years to go</span></div></div>
      <div class="jy-tabs" role="group" aria-label="Choose what to see">${M.map(d => `<button type="button" data-m="${d.id}">${d.tab}</button>`).join('')}</div><div class="jy-body"></div>`;
    const body = host.querySelector('.jy-body');
    const draw = id => {
      const d = M.find(x => x.id === id), m = G.measures[id], [a, b] = ends(id);
      host.querySelectorAll('.jy-tabs button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === id));
      body.innerHTML = `<div class="jy-what">${d.what}</div><div class="jy-steps${m.aim ? '' : ' two-up'}">
          <div><span>${a[0]}</span><b>${d.f(a[1])}</b></div><div class="now"><span>${b[0]}</span><b>${d.f(b[1])}</b></div>
          ${m.aim ? `<div class="aim"><span>${G.target_year} aim</span><b>${d.f(m.aim)}</b></div>` : ''}</div>
        <p class="jy-say">${d.say(m)}</p>
        ${m.aim ? `<p class="jy-pace">Reaching the aim takes about ${m.pace.need}% growth a year in US dollars. The last ten years averaged ${m.pace.past}%.</p>` : d.note ? `<p class="jy-pace">${d.note}</p>` : ''}
        <p class="jy-src"><span>Source</span>: ${src(d.src)}${m.aim ? `. <span>Aim</span>: ${src('aim')}. <span>An aim, not a forecast.</span>` : ''}</p>`;
      body.insertBefore(chart(d, Math.max(280, Math.min(640, body.clientWidth || 520))), body.querySelector('.jy-say'));
    };
    host.querySelector('.jy-tabs').onclick = e => { const b = e.target.closest('button'); if (b) draw(b.dataset.m); };
    draw('gdp');
  }

  function float(panel) {
    if (!G || !('IntersectionObserver' in window)) return;
    const store = { get: () => { try { return sessionStorage.getItem('soi-journey'); } catch { return null; } }, off: () => { try { sessionStorage.setItem('soi-journey', 'off'); } catch { } } };
    if (store.get() === 'off') return;
    const [, g] = ends('gdp');
    const w = SOI.el('aside', { class: 'jy-float', 'aria-label': "India's journey to 2047", hidden: '' }, `<div class="jy-pop" id="jy-pop" hidden><h3>How far India has come</h3>
        <dl>${M.map(d => { const [a, b] = ends(d.id), m = G.measures[d.id]; return `<dt>${d.tab}</dt><dd><span>${d.f(a[1])}</span><span aria-hidden="true"> → </span><b>${d.f(b[1])}</b><small>${a[0]} to ${b[0]}</small>${m.aim ? `<small class="aim">${G.target_year} aim: ${d.f(m.aim)}</small>` : ''}</dd>`; }).join('')}</dl>
        <button type="button" class="jy-up">See the full journey</button></div>
      <div class="jy-pill"><button type="button" class="jy-open" aria-expanded="false" aria-controls="jy-pop"><i aria-hidden="true"></i><span><b>India's journey to 2047</b><small>${tn(g[1])} economy today</small></span></button><button type="button" class="jy-x" aria-label="Hide">×</button></div>`);
    document.body.appendChild(w);
    const pop = w.querySelector('.jy-pop'), open = w.querySelector('.jy-open');
    const toggle = on => { pop.hidden = !on; open.setAttribute('aria-expanded', on); };
    open.onclick = () => toggle(pop.hidden);
    w.querySelector('.jy-x').onclick = () => { store.off(); io.disconnect(); w.remove(); };
    w.querySelector('.jy-up').onclick = () => { toggle(false); panel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' }); };
    w.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { toggle(false); open.focus(); } });
    const io = new IntersectionObserver(es => { const seen = es[es.length - 1].isIntersecting; w.hidden = seen; if (seen) toggle(false); });
    io.observe(panel);
  }
  return { mount, float };
})();
