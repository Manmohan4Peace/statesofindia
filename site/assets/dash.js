/* StatesOfIndia dashboard visuals, built on SOI (core.js). */
const DASH = (() => {
  const { esc, show, T, PAL } = SOI;
  const D = () => SOI.data;
  const HEAT = ['#B3401E', '#E07B4F', '#F2B48C', '#EDE7DC', '#9DC8F7', '#338ced', '#1757ac']; // worse ... better (diverging, grey middle)
  const heatColor = p => p == null ? '#F3EEE4' : HEAT[Math.min(6, Math.floor(p * 7))];
  const ink = p => p == null ? '#5B6478' : (p < 1 / 7 || p >= 6 / 7) ? '#fff' : '#16203A'; // white only on the two darkest cells (contrast 4.5:1)

  // Percentile of a state among all states (0 worst .. 1 best); neutral measures return null.
  function pct(id, k) { const ind = D().indBy[id]; if (!ind || ind.dir === 0) return null; return SOI.isRegion(k) ? SOI.pctOf(id, SOI.val(id, k)) : SOI.pctile(id, k); }
  function sectorScore(sec, k) {
    const ps = D().indicators.filter(i => i.sector === sec && i.dir !== 0).map(i => pct(i.id, k)).filter(p => p != null);
    return ps.length ? { s: ps.reduce((a, b) => a + b) / ps.length * 100, n: ps.length } : null;
  }

  // Values of a measure at a chosen end year: for each state the latest figure in or before that year.
  function at(ind, y) {
    const Dd = D(), cy = SOI.yx(ind.year);
    if (y == null || (cy != null && cy <= y + .99)) return { v: k => SOI.val(ind.id, k), year: ind.year, all: Dd.values[ind.id] || {}, india: ind.india };
    const pick = (ser) => { const pts = Object.entries(ser || {}).filter(([yy, v]) => v != null && SOI.yx(yy) != null && SOI.yx(yy) <= y + .99).sort((a, b) => SOI.yx(a[0]) - SOI.yx(b[0])); return pts.length ? pts[pts.length - 1] : null; };
    const S = Dd.series[ind.id] || {}, R = Dd.rseries[ind.id] || {}, all = {}, yrs = {};
    Object.keys(S).forEach(k => { if (k === 'india') return; const p = pick(S[k]); if (p) { all[k] = p[1]; yrs[p[0]] = (yrs[p[0]] || 0) + 1; } });
    const year = Object.entries(yrs).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const ip = pick(S.india);
    return { v: k => SOI.isRegion(k) ? pick(R[k])?.[1] ?? null : all[k] ?? null, year, all, india: ip ? ip[1] : null };
  }
  function pctIn(ind, v, all) {
    if (v == null || ind.dir === 0) return null; const vs = Object.values(all); if (vs.length < 2) return null;
    const beat = vs.filter(x => ind.dir === 1 ? v > x : v < x).length, tie = vs.filter(x => x === v).length;
    return Math.min(1, Math.max(0, (beat + Math.max(0, tie - 1) / 2) / (vs.length - 1)));
  }
  function rankIn(ind, k, all) {
    if (all[k] == null || ind.dir === 0) return null; const ks = Object.keys(all).sort((a, b) => (ind.dir === 1 ? -1 : 1) * (all[a] - all[b]));
    return { r: ks.filter(x => ind.dir === 1 ? all[x] > all[k] : all[x] < all[k]).length + 1, n: ks.length };
  }
  // Heatmap: rows = measures, columns = states; cell colour = position among all states (at the chosen end year if given).
  function heat(inds, sel, y) {
    let h = `<div class="heatwrap"><table class="heat"><thead><tr><th>Measure</th>${sel.map((k, i) => `<th class="st"><span style="border-color:${PAL[i]}">${esc(SOI.name(k))}</span></th>`).join('')}<th class="st"><span style="border-color:#5B6478">${T('india')}</span></th></tr></thead><tbody>`;
    let last = null;
    inds.forEach(ind => {
      if (ind.sector !== last) { last = ind.sector; h += `<tr class="sec"><td colspan="${sel.length + 2}">${esc(T(ind.sector))}</td></tr>`; }
      const A = at(ind, y);
      h += `<tr><td class="m"><a href="indicator.html?id=${ind.id}">${esc(ind.label)}</a><span>${esc(ind.unit)} · ${A.year ? esc(A.year) : 'no figure for ' + y + ' or earlier'}</span></td>` +
        sel.map(k => { const v = A.v(k), p = pctIn(ind, v, A.all), r = SOI.isRegion(k) ? null : rankIn(ind, k, A.all);
          return `<td class="c" style="background:${heatColor(p)};color:${ink(p)}" title="${esc(SOI.name(k))}: ${r ? 'rank ' + r.r + ' of ' + r.n : p != null ? 'better than ' + Math.round(p * 100) + '% of states' : ''}">${v == null ? '–' : show(v, ind)}${r ? `<small>#${r.r}</small>` : ''}</td>`; }).join('') +
        `<td class="c india">${A.india != null ? show(A.india, ind) : '–'}</td></tr>`;
    });
    return h + `</tbody></table></div><div class="heatkey"><span>Worse than most states</span>${HEAT.map(c => `<i style="background:${c}"></i>`).join('')}<span>Better than most</span><span class="muted">· light = middle of the pack · beige = neither better nor worse, or no data · #n = rank among all states</span></div>`;
  }

  // Sector score dot plot: one row per sector, a dot per state at its average position (0-100).
  function sectorDots(sel, secs, w) {
    const W = Math.max(420, w || 640), L = 150, R = 20, rowH = 30, H = secs.length * rowH + 30, X = v => L + v / 100 * (W - L - R);
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average position by sector">`;
    [0, 25, 50, 75, 100].forEach(t => s += `<line x1="${X(t)}" x2="${X(t)}" y1="4" y2="${H - 22}" stroke="${t === 50 ? '#B9C0CE' : '#ECE7DD'}" ${t === 50 ? 'stroke-dasharray="3 3"' : ''}/><text x="${X(t)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#5B6478">${t}</text>`);
    secs.forEach((sec, r) => {
      const y = 16 + r * rowH;
      s += `<text x="${L - 10}" y="${y + 4}" font-size="12" text-anchor="end" fill="#16203A">${esc(T(sec))}</text><line x1="${X(0)}" x2="${X(100)}" y1="${y}" y2="${y}" stroke="#F3EEE4" stroke-width="8" stroke-linecap="round"/>`;
      const pts = sel.map((k, i) => ({ k, i, sc: sectorScore(sec, k) })).filter(p => p.sc);
      if (pts.length > 1) { const xs = pts.map(p => X(p.sc.s)); s += `<line x1="${Math.min(...xs)}" x2="${Math.max(...xs)}" y1="${y}" y2="${y}" stroke="#B9C0CE" stroke-width="2"/>`; }
      pts.forEach(p => s += `<circle class="hit" data-k="${p.k}" data-sec="${esc(sec)}" data-v="${p.sc.s.toFixed(0)}" data-n="${p.sc.n}" cx="${X(p.sc.s)}" cy="${y}" r="8" fill="${PAL[p.i]}" stroke="#fff" stroke-width="2"/>`);
    });
    s += `<text x="${X(0)}" y="${H - 22 + 14}" font-size="0"></text></svg>`;
    return s;
  }
  function bindDotTips(root) {
    root.addEventListener('mousemove', e => { const c = e.target.closest('circle.hit'); if (!c) return SOI.tip(e, null);
      SOI.tip(e, `<b>${esc(SOI.name(c.dataset.k))}</b> · ${esc(T(c.dataset.sec))}<br>Average position ${c.dataset.v} of 100 across ${c.dataset.n} measures`); });
    root.addEventListener('mouseleave', e => SOI.tip(e, null));
  }

  // Gauge bars for one state: sector scores 0..100 with the middle (50) marked.
  function gauges(k) {
    return D().secOrder.map(sec => { const sc = sectorScore(sec, k); if (!sc) return '';
      const c = heatColor(sc.s / 100);
      return `<div class="gauge"><span class="g-l">${esc(T(sec))}</span><span class="g-b"><i style="width:${sc.s}%;background:${c}"></i><b></b></span><span class="g-v">${sc.s.toFixed(0)}</span></div>`; }).join('');
  }

  // Bars for a list of [label, value, color] sorted already.
  function hbars(rows, fmt, opts = {}) {
    const W = opts.w || 520, L = opts.L || 140, R = 70, bh = opts.bh || 14, gap = 5, H = rows.length * (bh + gap) + 6;
    const max = Math.max(...rows.map(r => r[1])), X = v => L + v / max * (W - L - R);
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Bar chart: ' + rows.map(r => r[0] + ' ' + fmt(r[1])).join(', '))}">`;
    rows.forEach(([lab, v, c, href], i) => { const y = i * (bh + gap) + 3;
      s += `<text x="${L - 8}" y="${y + bh - 3}" font-size="11.5" text-anchor="end" fill="#16203A">${esc(lab)}</text><rect x="${L}" y="${y}" width="${Math.max(1, X(v) - L)}" height="${bh}" rx="4" fill="${c}"/><text x="${X(v) + 5}" y="${y + bh - 3}" font-size="11.5" fill="#16203A">${fmt(v)}</text>`; });
    return s + '</svg>';
  }
  // District explorer: a state's districts coloured by one measure; click a district for its profile.
  let DIDX = null; const DCACHE = {};
  async function districts(host, slug, opts = {}) {
    if (!DIDX) DIDX = await (await fetch('data/districts/index.json')).json();
    const G = DCACHE[slug] || (DCACHE[slug] = await (await fetch(`data/districts/${slug}.json`)).json());
    const inds = DIDX.indicators.filter(i => G.values[i.id]);
    let cur = opts.ind && G.values[opts.ind] ? opts.ind : (G.values.mpi_h ? 'mpi_h' : inds[0]?.id), pick = opts.district && G.districts[opts.district] ? opts.district : null;
    const themes = [...new Set(inds.map(i => i.theme))];
    host.innerHTML = `<div class="dx"><div class="dx-bar">${opts.onBack ? '<button class="btn ghost dx-back">← India</button>' : ''}<b class="dx-t">${esc(SOI.name(slug))}: districts</b>
      <select class="dx-sel" aria-label="District measure">${themes.map(t => `<optgroup label="${esc(t)}">${inds.filter(i => i.theme === t).map(i => `<option value="${i.id}"${i.id === cur ? ' selected' : ''}>${esc(i.label)}</option>`).join('')}</optgroup>`).join('')}</select>
      <button class="btn ghost dx-csv">Download CSV</button>${opts.link ? `<a class="btn" href="state.html?s=${slug}#districts">${T('nav_know')} →</a>` : ''}</div>
      <div class="dx-body"><div class="dx-map"></div><div class="dx-side"></div></div><p class="tiny muted dx-note">${esc(DIDX.note)}</p></div>`;
    const mapEl = host.querySelector('.dx-map'), side = host.querySelector('.dx-side');
    if (host.clientWidth && host.clientWidth < 760) host.querySelector('.dx-body').style.gridTemplateColumns = '1fr';
    if (opts.onBack) host.querySelector('.dx-back').onclick = opts.onBack;
    host.querySelector('.dx-sel').onchange = e => { cur = e.target.value; draw(); };
    host.querySelector('.dx-csv').onclick = () => {
      const rows = [['district', 'state', 'district code (Census 2011)', ...inds.flatMap(i => [`${i.label} (${i.unit})`, 'year'])]];
      Object.entries(G.districts).forEach(([id, g]) => rows.push([g.n, SOI.name(slug), id, ...inds.flatMap(i => { const x = (G.values[i.id] || {})[id]; return x ? [x[0], x[1]] : ['', '']; })]));
      SOI.csv(rows, `statesofindia-districts-${slug}.csv`);
    };
    const rankIn = (id, d) => { const ind = DIDX.indicators.find(i => i.id === id), v = G.values[id] || {}, ks = Object.keys(v).filter(k => v[k][0] != null);
      if (v[d] == null) return null; const srt = ks.sort((a, b) => (ind.dir === -1 ? 1 : -1) * (v[a][0] - v[b][0])); return { r: srt.indexOf(d) + 1, n: ks.length, p: ks.length > 1 ? 1 - srt.indexOf(d) / (ks.length - 1) : null }; };
    const fmtv = (v, ind) => v == null ? '–' : (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-IN') : (+v).toLocaleString('en-IN', { maximumFractionDigits: 1 })) + (ind.unit.startsWith('%') ? '%' : '');
    const unitOf = ind => ind.unit === '%' ? '' : ind.unit.startsWith('% ') ? ind.unit.slice(2) : ind.unit;
    const chgTxt = (i, x) => { const ch = x[0] - x[2]; return `${ch > 0 ? '+' : ch < 0 ? '−' : ''}${Math.abs(ch).toFixed(1)}${i.unit.startsWith('%') ? ' pts' : ''} since ${x[3]}`; };
    function draw() {
      const ind = DIDX.indicators.find(i => i.id === cur), v = G.values[cur] || {};
      const ks = Object.keys(v), vs = ks.map(k => v[k][0]).sort((a, b) => a - b);
      const color = d => { if (v[d] == null) return '#EEE9DF'; if (ind.dir === 0) { const i = vs.indexOf(v[d][0]); return ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'][Math.min(6, Math.floor(i / vs.length * 7))]; } return heatColor(rankIn(cur, d).p); };
      let svg = `<svg class="chart dmap" viewBox="-4 -4 ${G.w + 8} ${G.h + 8}" role="img" aria-label="Districts of ${esc(SOI.name(slug))} by ${esc(ind.label)}">`;
      Object.entries(G.districts).forEach(([id, g], n) => svg += `<path class="dd" data-d="${id}" d="${g.d}" fill="${color(id)}" stroke="${id === pick ? '#14274E' : '#fff'}" stroke-width="${id === pick ? 2.5 : .8}" style="animation-delay:${Math.min(n * 12, 600)}ms" tabindex="0"/>`);
      mapEl.innerHTML = svg + `</svg><div class="heatkey"><span>${ind.dir === 0 ? 'Lower' : 'Worse'}</span>${(ind.dir === 0 ? ['#cce3fd', '#6aabf1', '#2370cd', '#0e3d7e'] : HEAT).map(c => `<i style="background:${c}"></i>`).join('')}<span>${ind.dir === 0 ? 'Higher' : 'Better'}</span><span class="muted">· within ${esc(SOI.name(slug))}</span></div>`;
      if (!pick) { const srt = ks.sort((a, b) => (ind.dir === -1 ? 1 : -1) * (v[a][0] - v[b][0]));
        const li = arr => arr.map(d => `<button class="dx-row" data-d="${d}"><span>${esc(G.districts[d]?.n || d)}</span><b>${fmtv(v[d][0], ind)}</b></button>`).join('');
        side.innerHTML = `<div class="tiny muted" style="font-weight:800;text-transform:uppercase">${esc(ind.label)} · ${esc(v[ks[0]]?.[1] || '')}</div><div class="dx-sub">${ind.dir === 0 ? 'Highest' : 'Best'}</div>${li(srt.slice(0, 5))}<div class="dx-sub">${ind.dir === 0 ? 'Lowest' : 'Furthest behind'}</div>${li(srt.slice(-5).reverse())}${unitOf(ind) ? `<p class="tiny muted" style="margin:6px 0 0">Unit: ${esc(unitOf(ind))}</p>` : ''}${ind.note ? `<p class="tiny muted" style="margin:6px 0 0">${esc(ind.note)}</p>` : ''}<p class="tiny muted">${ks.length} districts with data. Click a district for its profile.</p>`;
      } else profile(pick);
    }
    function profile(d) {
      const g = G.districts[d]; let h = `<div class="dx-sub" style="margin-top:0">District profile</div><h3 style="margin:2px 0 8px">${esc(g.n)}</h3><div class="dx-prof">`;
      themes.forEach(t => { const list = inds.filter(i => i.theme === t && G.values[i.id][d]); if (!list.length) return;
        h += `<div class="dx-th">${esc(t)}</div>` + list.map(i => { const x = G.values[i.id][d], r = rankIn(i.id, d), ch = x.length > 2 ? x[0] - x[2] : null, g2 = ch == null || i.dir === 0 ? '' : (ch * i.dir > 0 ? 'good' : ch * i.dir < 0 ? 'bad' : 'flat');
          return `<div class="dx-p"><span>${esc(i.label)}${unitOf(i) ? ` <small class="muted">(${esc(unitOf(i))})</small>` : ''}</span><b style="background:${i.dir ? heatColor(r.p) : '#F3EEE4'};color:${i.dir && (r.p < 1 / 7 || r.p >= 6 / 7) ? '#fff' : '#16203A'}">${fmtv(x[0], i)}</b><small>${i.dir ? `${r.r}/${r.n}` : 'context'}${ch != null ? ` <span class="badge ${g2}">${chgTxt(i, x)}</span>` : ''}</small></div>`; }).join(''); });
      side.innerHTML = h + `</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost dx-clear">All districts</button><button class="btn ghost dx-share">Copy link</button></div><p class="tiny muted">Rank is within ${esc(SOI.name(slug))} (1 = best). Badges show the change since the earlier survey round, with its year. "Context" measures are not ranked as better or worse.</p>`;
      side.querySelector('.dx-clear').onclick = () => { pick = null; draw(); if (opts.onPick) opts.onPick(null); };
      side.querySelector('.dx-share').onclick = async e => { const u = new URL(`state.html?s=${slug}&d=${d}#districts`, location.href).href; try { await navigator.clipboard.writeText(u); e.target.textContent = 'Copied'; } catch { prompt('Copy this link', u); } };
    }
    mapEl.onmousemove = e => { const p = e.target.closest('.dd'); if (!p) return SOI.tip(e, null); const ind = DIDX.indicators.find(i => i.id === cur), x = (G.values[cur] || {})[p.dataset.d], r = rankIn(cur, p.dataset.d);
      SOI.tip(e, `<b>${esc(G.districts[p.dataset.d].n)}</b><br>${esc(ind.label)}: ${x ? fmtv(x[0], ind) + ' (' + x[1] + ')' : 'no data'}${r ? `<br><span style="opacity:.8">${r.r} of ${r.n} districts</span>` : ''}`); };
    mapEl.onmouseleave = e => SOI.tip(e, null);
    const choose = d => { pick = d; draw(); if (opts.onPick) opts.onPick(d); };
    mapEl.onclick = e => { const p = e.target.closest('.dd'); if (p) choose(p.dataset.d); };
    mapEl.onkeydown = e => { const p = e.target.closest('.dd'); if (p && e.key === 'Enter') choose(p.dataset.d); };
    side.onclick = e => { const b = e.target.closest('.dx-row'); if (b) choose(b.dataset.d); };
    draw();
  }
  // India locator: every state grey, one highlighted.
  async function locator(host, k, onClick) {
    const M = await SOI.loadMap(); const g = M.states[k];
    let s = `<svg class="chart locator" viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="Where ${esc(SOI.name(k))} is in India">`;
    Object.entries(M.states).forEach(([x, q]) => s += `<path class="st" data-k="${x}" d="${q.d}" fill="${x === k ? '#F08A24' : 'rgba(255,255,255,.16)'}" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`);
    if (g) s += `<circle cx="${g.c[0]}" cy="${g.c[1]}" r="18" fill="none" stroke="#F08A24" stroke-width="3" class="pulse"/>`;
    host.innerHTML = s + '</svg>';
    if (onClick) host.onclick = e => { const p = e.target.closest('.st'); if (p) onClick(p.dataset.k); };
    host.onmousemove = e => { const p = e.target.closest('.st'); SOI.tip(e, p ? `<b>${esc(SOI.name(p.dataset.k))}</b>` : null); };
    host.onmouseleave = e => SOI.tip(e, null);
  }
  // Radar of sector scores, with the all-state middle (50) as a dashed ring.
  function radar(k, w = 460) {
    const secs = D().secOrder.map(s => [s, sectorScore(s, k)]).filter(x => x[1]);
    const n = secs.length, cx = w / 2, cy = w / 2 - 6, R = w / 2 - 118, ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    const pt = (i, v) => [cx + Math.cos(ang(i)) * R * v / 100, cy + Math.sin(ang(i)) * R * v / 100];
    let s = `<svg class="chart radar" viewBox="0 0 ${w} ${w - 10}" role="img" aria-label="Sector scores for ${esc(SOI.name(k))}">`;
    [25, 50, 75, 100].forEach(r => s += `<polygon points="${secs.map((_, i) => pt(i, r).join(',')).join(' ')}" fill="none" stroke="${r === 50 ? '#9aa1b1' : '#ECE7DD'}" ${r === 50 ? 'stroke-dasharray="4 3"' : ''}/>`);
    secs.forEach((x, i) => { const [ex, ey] = pt(i, 100), [lx, ly] = pt(i, 118); s += `<line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="#ECE7DD"/>`;
      s += `<text x="${lx}" y="${ly + 4}" font-size="10.5" text-anchor="${Math.abs(lx - cx) < 10 ? 'middle' : lx > cx ? 'start' : 'end'}" fill="#16203A">${esc(T(x[0]))} <tspan font-weight="800" fill="${x[1].s >= 42 && x[1].s < 58 ? '#5B6478' : heatColor(x[1].s / 100)}">${x[1].s.toFixed(0)}</tspan></text>`; });
    s += `<polygon class="rpoly" points="${secs.map((x, i) => pt(i, x[1].s).join(',')).join(' ')}" fill="#257de0" fill-opacity=".22" stroke="#257de0" stroke-width="2.5" stroke-linejoin="round"/>`;
    secs.forEach((x, i) => { const [px, py] = pt(i, x[1].s); s += `<circle cx="${px}" cy="${py}" r="4.5" fill="${heatColor(x[1].s / 100)}" stroke="#fff" stroke-width="1.5"><title>${esc(T(x[0]))}: ${x[1].s.toFixed(0)} of 100 (${x[1].n} measures)</title></circle>`; });
    return s + '</svg>';
  }
  // Diverging bars: the measures where the state stands furthest above and below the middle of all states.
  function strengths(k, w = 620, n = 6) {
    const rows = D().indicators.filter(i => i.dir !== 0).map(i => ({ i, p: pct(i.id, k) })).filter(x => x.p != null).sort((a, b) => b.p - a.p);
    const pick = [...rows.slice(0, n), ...rows.slice(-n)], LW = Math.min(330, w * .42), C = LW + (w - LW - 90) / 2, half = (w - LW - 90) / 2, bh = 18, gap = 7, H = pick.length * (bh + gap) + 34;
    let s = `<svg class="chart anim" viewBox="0 0 ${w} ${H}" role="img" aria-label="Strengths and weaknesses">`;
    s += `<text x="${C - 6}" y="12" font-size="11" text-anchor="end" fill="#B3401E" font-weight="700">◀ worse than most states</text><text x="${C + 6}" y="12" font-size="11" fill="#1757ac" font-weight="700">better than most ▶</text>`;
    pick.forEach((x, j) => { const y = 24 + j * (bh + gap) + (j >= n ? 10 : 0), d = (x.p - .5) * 2, bw = Math.abs(d) * half, v = SOI.val(x.i.id, k), r = SOI.rank(x.i.id, k);
      s += `<text x="${LW - 10}" y="${y + 13}" font-size="11.5" text-anchor="end" fill="#16203A">${esc(x.i.label.length > 48 ? x.i.label.slice(0, 47) + '…' : x.i.label)}</text>`;
      s += `<rect x="${d < 0 ? C - bw : C}" y="${y}" width="${Math.max(2, bw)}" height="${bh}" rx="4" fill="${heatColor(x.p)}" style="transform-origin:${d < 0 ? 'right' : 'left'} center"/>`;
      const tx = d < 0 ? C + 6 : C + bw + 6;
      s += `<text x="${tx}" y="${y + 13}" font-size="11.5" font-weight="700" fill="#16203A" text-anchor="start">${show(v, x.i)} <tspan font-weight="400" fill="#5B6478">#${r.r}/${r.n}</tspan></text>`; });
    s += `<line x1="${C}" x2="${C}" y1="18" y2="${H}" stroke="#14274E" stroke-width="1.5"/>`;
    return s + '</svg>';
  }
  const SHORT = { gsdp_cagr: 'Growth, 5-year average', w_sec: 'Women with secondary schooling', mpi: 'Multidimensional poverty', ur_urban: 'Urban unemployment', power_pc: 'Electricity per person', hh_san: 'Improved toilets', debt: 'Debt, % of GSDP', pcnsdp: 'Income per person', imr: 'Infant mortality', le: 'Life expectancy', conviction: 'Conviction rate' };
  // Rank ladder: headline measures, 1 (best) on the right; the state's dot coloured by position.
  function ladder(k, ids, w = 620) {
    const rows = ids.map(id => ({ ind: D().indBy[id], r: SOI.rank(id, k) })).filter(x => x.r);
    const L = 190, R = 40, rh = 30, H = rows.length * rh + 26;
    let s = `<svg class="chart" viewBox="0 0 ${w} ${H}" role="img" aria-label="Rank on headline measures">`;
    s += `<text x="${L}" y="12" font-size="11" fill="#5B6478">last</text><text x="${w - R}" y="12" font-size="11" fill="#5B6478" text-anchor="end">1st</text>`;
    rows.forEach((x, j) => { const y = 28 + j * rh, X = r => L + (1 - (r - 1) / Math.max(1, x.r.n - 1)) * (w - L - R), p = x.r.n > 1 ? 1 - (x.r.r - 1) / (x.r.n - 1) : .5;
      s += `<text x="${L - 12}" y="${y + 4}" font-size="11.5" text-anchor="end" fill="#16203A">${esc(SHORT[x.ind.id] || x.ind.label.split(' (')[0].slice(0, 34))}</text><line x1="${L}" x2="${w - R}" y1="${y}" y2="${y}" stroke="#F3EEE4" stroke-width="10" stroke-linecap="round"/>`;
      for (let r = 1; r <= x.r.n; r++) s += `<circle cx="${X(r)}" cy="${y}" r="2" fill="#CBD2DD"/>`;
      s += `<circle cx="${X(x.r.r)}" cy="${y}" r="9" fill="${x.ind.dir ? heatColor(p) : '#2370cd'}" stroke="#fff" stroke-width="2"><title>${esc(x.ind.label)}: rank ${x.r.r} of ${x.r.n}</title></circle><text x="${X(x.r.r)}" y="${y + 3.5}" font-size="9" font-weight="800" text-anchor="middle" fill="#fff">${x.r.r}</text>`; });
    return s + '</svg>';
  }
  return { locator, radar, strengths, ladder, districts, pct, sectorScore, heat, sectorDots, bindDotTips, gauges, hbars, heatColor };
})();
