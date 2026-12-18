/* StatesOfIndia dashboard visuals, built on SOI (core.js). */
const DASH = (() => {
  const { esc, show, T, PAL } = SOI;
  const D = () => SOI.data;
  const HEAT = ['#B3401E', '#E07B4F', '#F2B48C', '#EDE7DC', '#9DC8F7', '#338ced', '#1757ac']; // worse ... better (diverging, grey middle)
  const heatColor = p => p == null ? '#F3EEE4' : HEAT[Math.min(6, Math.floor(p * 7))];
  const ink = p => p == null ? '#9aa1b1' : (p < 2 / 7 || p >= 5 / 7) ? '#fff' : '#16203A';

  // Percentile of a state among all states (0 worst .. 1 best); neutral measures return null.
  function pct(id, k) { const ind = D().indBy[id]; if (!ind || ind.dir === 0) return null; return SOI.isRegion(k) ? SOI.pctOf(id, SOI.val(id, k)) : SOI.pctile(id, k); }
  function sectorScore(sec, k) {
    const ps = D().indicators.filter(i => i.sector === sec && i.dir !== 0).map(i => pct(i.id, k)).filter(p => p != null);
    return ps.length ? { s: ps.reduce((a, b) => a + b) / ps.length * 100, n: ps.length } : null;
  }

  // Heatmap: rows = measures, columns = states; cell colour = position among all states.
  function heat(inds, sel) {
    let h = `<div class="heatwrap"><table class="heat"><thead><tr><th>Measure</th>${sel.map((k, i) => `<th class="st"><span style="border-color:${PAL[i]}">${esc(SOI.name(k))}</span></th>`).join('')}<th class="st"><span style="border-color:#5B6478">${T('india')}</span></th></tr></thead><tbody>`;
    let last = null;
    inds.forEach(ind => {
      if (ind.sector !== last) { last = ind.sector; h += `<tr class="sec"><td colspan="${sel.length + 2}">${esc(T(ind.sector))}</td></tr>`; }
      h += `<tr><td class="m"><a href="indicator.html?id=${ind.id}">${esc(ind.label)}</a><span>${esc(ind.unit)} · ${esc(ind.year)}</span></td>` +
        sel.map(k => { const v = SOI.val(ind.id, k), p = pct(ind.id, k), r = SOI.isRegion(k) ? null : SOI.rank(ind.id, k);
          return `<td class="c" style="background:${heatColor(p)};color:${ink(p)}" title="${esc(SOI.name(k))}: ${r ? 'rank ' + r.r + ' of ' + r.n : p != null ? 'better than ' + Math.round(p * 100) + '% of states' : ''}">${v == null ? '–' : show(v, ind)}${r ? `<small>#${r.r}</small>` : ''}</td>`; }).join('') +
        `<td class="c india">${ind.india != null ? show(ind.india, ind) : '–'}</td></tr>`;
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
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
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
    let cur = opts.ind && G.values[opts.ind] ? opts.ind : (G.values.mpi_h ? 'mpi_h' : inds[0]?.id), pick = null;
    const themes = [...new Set(inds.map(i => i.theme))];
    host.innerHTML = `<div class="dx"><div class="dx-bar">${opts.onBack ? '<button class="btn ghost dx-back">← India</button>' : ''}<b class="dx-t">${esc(SOI.name(slug))}: districts</b>
      <select class="dx-sel" aria-label="District measure">${themes.map(t => `<optgroup label="${esc(t)}">${inds.filter(i => i.theme === t).map(i => `<option value="${i.id}"${i.id === cur ? ' selected' : ''}>${esc(i.label)}</option>`).join('')}</optgroup>`).join('')}</select>
      ${opts.link ? `<a class="btn" href="state.html?s=${slug}">${T('nav_know')} →</a>` : ''}</div>
      <div class="dx-body"><div class="dx-map"></div><div class="dx-side"></div></div><p class="tiny muted dx-note">${esc(DIDX.note)}</p></div>`;
    const mapEl = host.querySelector('.dx-map'), side = host.querySelector('.dx-side');
    if (host.clientWidth && host.clientWidth < 760) host.querySelector('.dx-body').style.gridTemplateColumns = '1fr';
    if (opts.onBack) host.querySelector('.dx-back').onclick = opts.onBack;
    host.querySelector('.dx-sel').onchange = e => { cur = e.target.value; draw(); };
    const rankIn = (id, d) => { const ind = DIDX.indicators.find(i => i.id === id), v = G.values[id] || {}, ks = Object.keys(v).filter(k => v[k][0] != null);
      if (v[d] == null) return null; const srt = ks.sort((a, b) => (ind.dir === -1 ? 1 : -1) * (v[a][0] - v[b][0])); return { r: srt.indexOf(d) + 1, n: ks.length, p: ks.length > 1 ? 1 - srt.indexOf(d) / (ks.length - 1) : null }; };
    const fmtv = (v, ind) => v == null ? '–' : (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-IN') : (+v).toLocaleString('en-IN', { maximumFractionDigits: 1 })) + (ind.unit === '%' ? '%' : '');
    function draw() {
      const ind = DIDX.indicators.find(i => i.id === cur), v = G.values[cur] || {};
      const ks = Object.keys(v), vs = ks.map(k => v[k][0]).sort((a, b) => a - b);
      const color = d => { if (v[d] == null) return '#EEE9DF'; if (ind.dir === 0) { const i = vs.indexOf(v[d][0]); return ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'][Math.min(6, Math.floor(i / vs.length * 7))]; } return heatColor(rankIn(cur, d).p); };
      let svg = `<svg class="chart dmap" viewBox="-4 -4 ${G.w + 8} ${G.h + 8}" role="img" aria-label="Districts of ${esc(SOI.name(slug))} by ${esc(ind.label)}">`;
      Object.entries(G.districts).forEach(([id, g], n) => svg += `<path class="dd" data-d="${id}" d="${g.d}" fill="${color(id)}" stroke="${id === pick ? '#14274E' : '#fff'}" stroke-width="${id === pick ? 2.5 : .8}" style="animation-delay:${Math.min(n * 12, 600)}ms" tabindex="0"/>`);
      mapEl.innerHTML = svg + `</svg><div class="heatkey"><span>${ind.dir === 0 ? 'Lower' : 'Worse'}</span>${(ind.dir === 0 ? ['#cce3fd', '#6aabf1', '#2370cd', '#0e3d7e'] : HEAT).map(c => `<i style="background:${c}"></i>`).join('')}<span>${ind.dir === 0 ? 'Higher' : 'Better'}</span><span class="muted">· within ${esc(SOI.name(slug))}</span></div>`;
      if (!pick) { const srt = ks.sort((a, b) => (ind.dir === -1 ? 1 : -1) * (v[a][0] - v[b][0]));
        const li = arr => arr.map(d => `<button class="dx-row" data-d="${d}"><span>${esc(G.districts[d]?.n || d)}</span><b>${fmtv(v[d][0], ind)}</b></button>`).join('');
        side.innerHTML = `<div class="tiny muted" style="font-weight:800">${esc(ind.label.toUpperCase())} · ${esc(v[ks[0]]?.[1] || '')}</div><div class="dx-sub">${ind.dir === 0 ? 'Highest' : 'Best'}</div>${li(srt.slice(0, 5))}<div class="dx-sub">${ind.dir === 0 ? 'Lowest' : 'Furthest behind'}</div>${li(srt.slice(-5).reverse())}<p class="tiny muted">${ks.length} districts with data. Click a district for its profile.</p>`;
      } else profile(pick);
    }
    function profile(d) {
      const g = G.districts[d]; let h = `<div class="dx-sub" style="margin-top:0">District profile</div><h3 style="margin:2px 0 8px">${esc(g.n)}</h3><div class="dx-prof">`;
      themes.forEach(t => { const list = inds.filter(i => i.theme === t && G.values[i.id][d]); if (!list.length) return;
        h += `<div class="dx-th">${esc(t)}</div>` + list.map(i => { const x = G.values[i.id][d], r = rankIn(i.id, d), ch = x.length > 2 ? x[0] - x[2] : null, g2 = ch == null || i.dir === 0 ? '' : (ch * i.dir > 0 ? 'good' : ch * i.dir < 0 ? 'bad' : 'flat');
          return `<div class="dx-p"><span>${esc(i.label)}</span><b style="background:${i.dir ? heatColor(r.p) : '#F3EEE4'};color:${i.dir && (r.p < 2 / 7 || r.p >= 5 / 7) ? '#fff' : '#16203A'}">${fmtv(x[0], i)}</b><small>${r.r}/${r.n}${ch != null ? ` <span class="badge ${g2}">${ch > 0 ? '+' : ''}${(+ch).toFixed(1)}</span>` : ''}</small></div>`; }).join(''); });
      side.innerHTML = h + `</div><button class="btn ghost dx-clear" style="margin-top:10px">All districts</button><p class="tiny muted">Rank is within ${esc(SOI.name(slug))} (1 = best). Badges show change since the previous survey round.</p>`;
      side.querySelector('.dx-clear').onclick = () => { pick = null; draw(); };
    }
    mapEl.onmousemove = e => { const p = e.target.closest('.dd'); if (!p) return SOI.tip(e, null); const ind = DIDX.indicators.find(i => i.id === cur), x = (G.values[cur] || {})[p.dataset.d], r = rankIn(cur, p.dataset.d);
      SOI.tip(e, `<b>${esc(G.districts[p.dataset.d].n)}</b><br>${esc(ind.label)}: ${x ? fmtv(x[0], ind) + ' (' + x[1] + ')' : 'no data'}${r ? `<br><span style="opacity:.8">${r.r} of ${r.n} districts</span>` : ''}`); };
    mapEl.onmouseleave = e => SOI.tip(e, null);
    const choose = d => { pick = d; draw(); };
    mapEl.onclick = e => { const p = e.target.closest('.dd'); if (p) choose(p.dataset.d); };
    mapEl.onkeydown = e => { const p = e.target.closest('.dd'); if (p && e.key === 'Enter') choose(p.dataset.d); };
    side.onclick = e => { const b = e.target.closest('.dx-row'); if (b) choose(b.dataset.d); };
    draw();
  }
  return { districts, pct, sectorScore, heat, sectorDots, bindDotTips, gauges, hbars, heatColor };
})();
