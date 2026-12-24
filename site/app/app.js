/* StatesOfIndia app. Uses the website's data (../data/states.json) and helpers (../assets/core.js, as SOI). */
(() => {
  const V = document.getElementById('view');
  const { esc, show, unit, rank, pctOf, better, seriesPts, PAL } = SOI;
  const CA = PAL[0], CB = PAL[1];
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('soiapp-' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('soiapp-' + k, JSON.stringify(v)); } catch { } }
  };
  let D;
  const shortName = n => n.replace('Dadra and Nagar Haveli and Daman and Diu', 'DNH and DD').replace('Andaman and Nicobar Islands', 'Andaman and Nicobar');
  const nm = k => D.stateBy[k] ? D.stateBy[k].name : k;
  const has = (id, k) => (D.values[id] || {})[k] != null;
  const v = (id, k) => (D.values[id] || {})[k];
  const scored = () => D.indicators.filter(i => i.dir !== 0);
  const ICO = SOI_ICON, MAXSEC = SOI.MAXSEC;
  const pilOf = s => (D.sectors.find(x => x.id === s) || {}).pillar;
  // sectors chosen for a comparison: 'Key' alone, or up to four sector ids
  const parseSecs = x => { const l = [...new Set(String(x || '').split(',').filter(s => D.secOrder.includes(s)))].slice(0, MAXSEC); return l.length ? l : ['Key']; };
  const secPath = l => l[0] === 'Key' ? '' : '/' + encodeURIComponent(l.join(','));
  const secChip = (s, on) => `<button class="chip sc${on ? ' on' : ''}" data-s="${esc(s)}" aria-pressed="${on}" style="--c:${s === 'Key' ? '#14274E' : SOI.PILD[pilOf(s)]}"><span class="sic">${ICO(s === 'Key' ? 'all' : s)}</span>${s === 'Key' ? 'Key measures' : esc(s)}</button>`;
  // tap a sector: Key measures is on its own; other sectors add up to four
  const toggleSec = (l, s) => s === 'Key' ? ['Key'] : (() => { const b = l.filter(x => x !== 'Key'); const n = b.includes(s) ? b.filter(x => x !== s) : b.length < MAXSEC ? [...b, s] : b; return n.length ? n : ['Key']; })();

  function stateSelect(id, cur, cls) {
    const g = {}; D.states.forEach(s => (g[s.type] = g[s.type] || []).push(s));
    return `<select id="${id}" class="${cls || ''}">` + Object.entries(g).map(([t, l]) => `<optgroup label="${t}s">` +
      l.map(s => `<option value="${s.slug}"${s.slug === cur ? ' selected' : ''}>${esc(s.name)}</option>`).join('') + '</optgroup>').join('') + '</select>';
  }
  function lastPair() { const p = store.get('pair', ['bihar', 'kerala']); return p.every(k => D.stateBy[k]) ? p : ['bihar', 'kerala']; }
  function rememberPair(a, b) {
    store.set('pair', [a, b]);
    const r = store.get('recent', []).filter(x => !(x[0] === a && x[1] === b)); r.unshift([a, b]); store.set('recent', r.slice(0, 5));
  }
  function rankTxt(id, k) { const r = rank(id, k); return r ? `Rank ${r.r} of ${r.n}` : 'No data'; }
  function head(title) { document.title = title ? title + ' · StatesOfIndia' : 'StatesOfIndia app'; }

  /* ---------- Home ---------- */
  function home() {
    head(); const [a, b] = lastPair(); let hs = parseSecs(store.get('secs', []).join(','));
    const k = id => { const i = D.indBy[id]; return i && i.india != null ? `<a class="kpi" href="#/measure/${id}"><b>${show(i.india, i)}${i.unit.startsWith('%') || i.unit === '₹' ? '' : ' <small style="font-size:.7rem;font-weight:600">' + esc(i.unit) + '</small>'}</b><span>${esc(i.label)}, ${esc(i.year)}</span></a>` : ''; };
    const recent = store.get('recent', []).filter(p => p.every(x => D.stateBy[x]));
    const pairs = [['bihar', 'kerala'], ['uttar-pradesh', 'tamil-nadu'], ['gujarat', 'maharashtra'], ['assam', 'west-bengal'], ['punjab', 'haryana']];
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    V.innerHTML = `<section id="journey"></section><section class="hero">
        <div class="kicker">The state of India, state by state</div>
        <h1>Compare any two states</h1>
        <p class="small">${D.indicators.length} public measures for ${D.states.length} states and union territories. Every figure cites its source.</p>
        <div class="kpis" aria-label="India at a glance">${k('pcnsdp')}${k('imr')}${k('mpi')}${k('w_sec')}</div>
      </section>
      <section class="card">
        <h2>Start a comparison</h2>
        <div class="pick"><label class="f">State A${stateSelect('pa', a, 'sa')}</label><button class="swap" id="sw" aria-label="Swap states">⇄</button><label class="f">State B${stateSelect('pb', b, 'sb')}</label></div>
        <div class="lbl"><span>Sectors</span><small>Key measures, or up to four sectors</small></div>
        <div class="secpick" id="hsec"></div>
        <button class="btn" id="go">Compare</button>
      </section>
      ${recent.length ? `<section class="card"><h3>Recent</h3><div class="pairs">${recent.map(p => `<a class="pill" href="#/compare/${p[0]}/${p[1]}">${esc(shortName(nm(p[0])))} and ${esc(shortName(nm(p[1])))}</a>`).join('')}</div></section>` : ''}
      <section class="card"><h3>Try these</h3><div class="pairs">${pairs.map(p => `<a class="pill" href="#/compare/${p[0]}/${p[1]}">${esc(nm(p[0]))} and ${esc(nm(p[1]))}</a>`).join('')}</div></section>
      ${standalone ? '' : `<section class="card flat"><h3>Keep it on your phone</h3><p class="small muted">${ios ? 'In Safari, tap Share, then Add to Home Screen.' : 'Use the Install app button at the top, or your browser menu, then Install or Add to Home Screen.'} The app works offline once installed.</p></section>`}`;
    const jy = V.querySelector('#journey'); SOI_JOURNEY.mount(jy, '../').catch(() => jy.remove());
    const pa = V.querySelector('#pa'), pb = V.querySelector('#pb');
    V.querySelector('#sw').onclick = () => { const t = pa.value; pa.value = pb.value; pb.value = t; };
    const hsec = V.querySelector('#hsec'), drawH = () => { hsec.innerHTML = ['Key', ...D.secOrder].map(s => secChip(s, hs.includes(s))).join(''); };
    drawH(); hsec.onclick = e => { const c = e.target.closest('.chip'); if (c) { hs = toggleSec(hs, c.dataset.s); drawH(); } };
    V.querySelector('#go').onclick = () => { location.hash = `#/compare/${pa.value}/${pb.value}${secPath(hs)}`; };
  }

  /* ---------- Compare ---------- */
  function track(id, a, b) {
    const i = D.indBy[id]; if (i.dir === 0) return '';
    const pA = pctOf(id, v(id, a)), pB = pctOf(id, v(id, b)), pI = i.india != null ? pctOf(id, i.india) : null;
    const dot = (p, c, who) => p == null ? '' : `<i style="left:${(p * 100).toFixed(1)}%;background:${c}" title="${esc(who)}"></i>`;
    return `<div class="track" aria-hidden="true">${pI != null ? `<em style="left:${(pI * 100).toFixed(1)}%" title="India"></em>` : ''}${dot(pA, CA, nm(a))}${dot(pB, CB, nm(b))}</div><div class="track-l"><span>Worst state</span><span>Best state</span></div>`;
  }
  function measRow(i, a, b) {
    const va = v(i.id, a), vb = v(i.id, b), w = better(i, va, vb);
    const u = unit(i);
    return `<div class="meas" data-id="${i.id}"><button aria-expanded="false"><div class="lab"><span>${esc(i.label)}</span><span class="u">${esc(u)}${u ? ' · ' : ''}${esc(i.year)}</span></div>
      <div class="vals"><div class="v a${w === 1 ? ' win' : ''}"><b>${show(va, i)}</b><small>${esc(rankTxt(i.id, a))}</small></div><div class="v b${w === -1 ? ' win' : ''}"><b>${show(vb, i)}</b><small>${esc(rankTxt(i.id, b))}</small></div></div>
      ${track(i.id, a, b)}</button><div class="more" hidden></div></div>`;
  }
  function expand(box, id, a, b) {
    const i = D.indBy[id], more = box.querySelector('.more'), btn = box.querySelector('button');
    const open = more.hidden; more.hidden = !open; btn.setAttribute('aria-expanded', open);
    if (!open || more.dataset.done) return; more.dataset.done = '1';
    const L = [{ k: a, name: nm(a), color: CA, pts: seriesPts(id, a) }, { k: b, name: nm(b), color: CB, pts: seriesPts(id, b) }];
    more.innerHTML = `<div class="legend"><span><i style="background:${CA}"></i>${esc(nm(a))}</span><span><i style="background:${CB}"></i>${esc(nm(b))}</span></div>`;
    if (L.some(l => l.pts.length > 1)) more.appendChild(SOI.lines(i, L, { w: 360, h: 200, endLabels: false }));
    else more.insertAdjacentHTML('beforeend', '<p class="na">Only one year is published for this measure, so there is no trend.</p>');
    more.insertAdjacentHTML('beforeend', `<p class="tiny muted" style="margin:8px 0 6px">India: ${i.india != null ? show(i.india, i) : 'not available'}. <span class="grade ${i.grade}">${i.grade}</span> ${esc(i.source)}.</p>
      <a class="small" href="#/measure/${id}?s=${a},${b}" style="font-weight:700">All states on this measure ›</a>`);
  }
  function compare(a, b, sec) {
    if (!D.stateBy[a] || !D.stateBy[b]) { [a, b] = lastPair(); history.replaceState(null, '', `#/compare/${a}/${b}`); }
    rememberPair(a, b); head(`${nm(a)} and ${nm(b)}`);
    const both = scored().filter(i => has(i.id, a) && has(i.id, b));
    const wa = both.filter(i => better(i, v(i.id, a), v(i.id, b)) === 1).length, wb = both.filter(i => better(i, v(i.id, a), v(i.id, b)) === -1).length;
    const secs = D.sectors.map(s => s.id).filter(s => D.indicators.some(i => i.sector === s && (has(i.id, a) || has(i.id, b))));
    let cur = parseSecs(sec).filter(s => s === 'Key' || secs.includes(s)); if (!cur.length) cur = ['Key'];
    store.set('secs', cur[0] === 'Key' ? [] : cur);
    V.innerHTML = `<section class="card">
        <div class="pick"><label class="f">State A${stateSelect('pa', a, 'sa')}</label><button class="swap" id="sw" aria-label="Swap states">⇄</button><label class="f">State B${stateSelect('pb', b, 'sb')}</label></div>
        <div class="locs"><span id="la"></span><span id="lb"></span></div>
      </section>
      <section class="score" aria-label="Score">
        <div class="a"><b>${wa}</b><span>measures where ${esc(nm(a))} does better</span></div>
        <div class="b"><b>${wb}</b><span>measures where ${esc(nm(b))} does better</span></div>
      </section>
      <p class="tiny muted" style="margin:8px 2px 14px">Out of ${both.length} measures with data for both and a clear better direction${both.length - wa - wb ? `; ${both.length - wa - wb} are tied` : ''}. The dot track shows where each state sits among all states; the grey mark is India.</p>
      <div class="chips" aria-label="Sectors, up to four">${['Key', ...secs].map(s => secChip(s, cur.includes(s))).join('')}</div>
      <p class="tiny muted chipnote" id="cnote"></p>
      <div id="ms"></div>`;
    const ms = V.querySelector('#ms');
    const draw = () => {
      V.querySelectorAll('.chips .chip').forEach(x => { const o = cur.includes(x.dataset.s); x.classList.toggle('on', o); x.setAttribute('aria-pressed', o); });
      V.querySelector('#cnote').textContent = cur[0] === 'Key' ? 'Tap sectors to compare up to four together.' : `${cur.length} of ${MAXSEC} sectors. Tap a sector again to remove it.`;
      ms.innerHTML = cur.map(s => {
        const list = D.indicators.filter(i => (s === 'Key' ? i.core : i.sector === s) && (has(i.id, a) || has(i.id, b)));
        const note = s !== 'Key' && D.gaps && D.gaps[s] ? `<p class="tiny muted">${esc(D.gaps[s])}</p>` : '';
        return `<section class="card ms" style="--c:${s === 'Key' ? '#14274E' : SOI.PILD[pilOf(s)]}"><div class="msh"><span class="sic">${ICO(s === 'Key' ? 'all' : s)}</span><h2>${s === 'Key' ? 'Key measures' : esc(s)}</h2><span class="tiny muted">${list.length}</span></div>${note}` + (list.length ? list.map(i => measRow(i, a, b)).join('') : '<p class="na">No data for these two.</p>') + '</section>';
      }).join('');
    };
    draw();
    const on = V.querySelector('.chips .chip.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    V.querySelector('.chips').onclick = e => {
      const c = e.target.closest('.chip'); if (!c) return;
      cur = toggleSec(cur, c.dataset.s); store.set('secs', cur[0] === 'Key' ? [] : cur);
      history.replaceState(null, '', `#/compare/${a}/${b}${secPath(cur)}`); draw();
    };
    ms.onclick = e => { const btn = e.target.closest('.meas > button'); if (btn) expand(btn.parentElement, btn.parentElement.dataset.id, a, b); };
    SOI.locator(a, CA).then(h => { const x = V.querySelector('#la'); if (x) x.innerHTML = h; }).catch(() => { });
    SOI.locator(b, CB).then(h => { const x = V.querySelector('#lb'); if (x) x.innerHTML = h; }).catch(() => { });
    const go = (x, y) => { location.hash = `#/compare/${x}/${y}${secPath(cur)}`; };
    const pa = V.querySelector('#pa'), pb = V.querySelector('#pb');
    pa.onchange = pb.onchange = () => go(pa.value, pb.value);
    V.querySelector('#sw').onclick = () => go(b, a);
  }

  /* ---------- States ---------- */
  function states() {
    head('States');
    const g = {}; D.states.forEach(s => (g[s.type] = g[s.type] || []).push(s));
    V.innerHTML = `<h1>States and union territories</h1><input type="search" id="q" placeholder="Search ${D.states.length} states and UTs" aria-label="Search states">` +
      Object.entries(g).map(([t, l]) => `<div class="sec-h"><h2>${t}s</h2><span class="tiny muted">${l.length}</span></div><section class="card" style="padding:4px 14px"><ul class="list">` +
        l.map(s => { const p = (D.profile.states || {})[s.slug] || {}, ri = rank('pcnsdp', s.slug);
          return `<li data-n="${esc(s.name.toLowerCase())}"><a class="row" href="#/state/${s.slug}"><span class="grow"><b>${esc(s.name)}</b><small>${esc([p.capital, s.group !== s.type ? s.group : '', ri ? `income rank ${ri.r} of ${ri.n}` : ''].filter(Boolean).join(' · '))}</small></span><span class="chev"></span></a></li>`; }).join('') + '</ul></section>').join('');
    V.querySelector('#q').oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      V.querySelectorAll('li[data-n]').forEach(li => li.hidden = q && !li.dataset.n.includes(q));
      V.querySelectorAll('section.card').forEach(c => { const all = c.querySelectorAll('li'), hid = c.querySelectorAll('li[hidden]'); c.hidden = all.length === hid.length; c.previousElementSibling.hidden = c.hidden; });
    };
  }
  function profile(k) {
    const s = D.stateBy[k]; if (!s) return states();
    head(s.name);
    const p = (D.profile.states || {})[k] || {};
    const f = (l, x) => x == null || x === '' ? '' : `<div><small>${l}</small><b>${esc(x)}</b></div>`;
    const ranked = scored().filter(i => has(i.id, k)).map(i => ({ i, r: rank(i.id, k) })).filter(x => x.r && x.r.n >= 10)
      .map(x => ({ ...x, p: 1 - (x.r.r - 1) / (x.r.n - 1) })).sort((x, y) => y.p - x.p);
    const top = ranked.slice(0, 5), low = ranked.slice(-5).reverse();
    const rl = arr => `<ul class="list">${arr.map(x => `<li><a class="row" href="#/measure/${x.i.id}?s=${k}"><span class="rk">${x.r.r}</span><span class="grow">${esc(x.i.label)}<small>${show(v(x.i.id, k), x.i)} ${esc(unit(x.i))} · of ${x.r.n}</small></span><span class="chev"></span></a></li>`).join('')}</ul>`;
    const [pa, pb] = lastPair(), other = pa === k ? pb : pa;
    const pillars = SOI.PILLARS.map(pl => {
      const secs = D.sectors.filter(x => x.pillar === pl).map(x => x.id);
      const rows = D.indicators.filter(i => secs.includes(i.sector) && has(i.id, k));
      if (!rows.length) return '';
      return `<div class="sec-h"><h2>${pl}</h2><span class="tiny muted">${rows.length} measures</span></div><section class="card" style="padding:4px 14px"><ul class="list">` + rows.map(i => {
        const pts = seriesPts(i.id, k);
        return `<li><a class="row" href="#/measure/${i.id}?s=${k}"><span class="grow">${esc(i.label)}<small><b style="color:var(--ink)">${show(v(i.id, k), i)}</b> ${esc(unit(i))} · ${esc(i.year)}${i.dir !== 0 ? ' · ' + esc(rankTxt(i.id, k)) : ''}</small></span>${SOI.spark(pts, CA)}<span class="chev"></span></a></li>`;
      }).join('') + '</ul></section>';
    }).join('');
    V.innerHTML = `<a class="back" href="#/states">‹ All states</a>
      <section class="hero shero"><span class="hloc" id="hloc"></span><div class="kicker">${esc(s.type)}${s.group !== s.type ? ' · ' + esc(s.group) : ''}</div><h1>${esc(s.name)}</h1>
        <a class="btn" href="#/compare/${k}/${other === k ? 'kerala' : other}">Compare with ${esc(nm(other === k ? 'kerala' : other))}</a><a class="btn ghost" href="#/diagnose/${k}">Diagnose ${esc(s.name)}</a></section>
      <section class="card"><h2>Who runs it</h2><div class="facts">
        ${f(p.cm ? "Hon'ble Chief Minister" : 'Chief Minister', p.cm ? SOI.honour(p, 'cm') + (p.cm_party ? ` (${p.cm_party})` : '') : (s.type === 'Union Territory' ? 'None (administered by the Centre)' : null))}
        ${f(s.type === 'Union Territory' ? "Hon'ble Lieutenant Governor or Administrator" : "Hon'ble Governor", SOI.honour(p, 'governor'))}
        ${f('Ruling party', p.ruling_party)}${f('Capital', p.capital)}
        ${f('Assembly seats', p.assembly_seats)}${f('Last election', p.last_election)}${f('Next election due by', p.next_election_due)}
        ${f('Seats in Parliament', p.lok_sabha != null ? `${p.lok_sabha} Lok Sabha, ${p.rajya_sabha ?? 0} Rajya Sabha` : null)}
        ${f('High Court', p.high_court)}${f('Chief Justice', p.chief_justice)}
      </div><p class="tiny muted" style="margin:10px 0 0">As of ${esc(D.profile.as_of || '')}. ${esc(D.profile.note || '')} ${esc(D.profile.titles_note || '')}</p></section>
      ${ranked.length ? `<section class="card"><h2>Ranks best</h2>${rl(top)}</section><section class="card"><h2>Ranks lowest</h2>${rl(low)}</section>` : ''}
      ${pillars}`;
    SOI.locator(k, '#F08A24').then(h => { const x = V.querySelector('#hloc'); if (x) x.innerHTML = h; }).catch(() => { });
  }

  /* ---------- Measures ---------- */
  function measures() {
    head('Measures');
    V.innerHTML = `<h1>All ${D.indicators.length} measures</h1><input type="search" id="q" placeholder="Search measures, e.g. literacy" aria-label="Search measures">` +
      SOI.PILLARS.map(pl => D.sectors.filter(s => s.pillar === pl).map(s => {
        const l = D.indicators.filter(i => i.sector === s.id); if (!l.length) return '';
        return `<div class="sec-h"><span class="sic" style="--c:${SOI.PILD[pl]}">${ICO(s.id)}</span><h2>${esc(s.id)}</h2><span class="tiny muted">${esc(pl)}</span></div><section class="card" style="padding:4px 14px"><ul class="list">` +
          l.map(i => `<li data-n="${esc((i.label + ' ' + i.sector + ' ' + i.source).toLowerCase())}"><a class="row" href="#/measure/${i.id}"><span class="grow">${esc(i.label)}<small><span class="grade ${i.grade}">${i.grade}</span> ${esc(i.year)} · India ${i.india != null ? show(i.india, i) : '–'}</small></span><span class="chev"></span></a></li>`).join('') + '</ul></section>';
      }).join('')).join('');
    V.querySelector('#q').oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      V.querySelectorAll('li[data-n]').forEach(li => li.hidden = q && !li.dataset.n.includes(q));
      V.querySelectorAll('section.card').forEach(c => { c.hidden = c.querySelectorAll('li').length === c.querySelectorAll('li[hidden]').length; c.previousElementSibling.hidden = c.hidden; });
    };
  }
  function measure(id, sel) {
    const i = D.indBy[id]; if (!i) return measures();
    head(i.label);
    sel = (sel || []).filter(k => D.stateBy[k]).slice(0, 2); if (!sel.length) sel = lastPair();
    const vals = D.values[id] || {}, d = i.dir === -1 ? 1 : -1;
    const ks = Object.keys(vals).sort((x, y) => d * (vals[x] - vals[y]));
    const max = Math.max(...ks.map(k => Math.abs(vals[k])), Math.abs(i.india || 0)) || 1;
    const L = sel.map((k, n) => ({ k, name: nm(k), color: n ? CB : CA, pts: seriesPts(id, k) }));
    V.innerHTML = `<a class="back" href="#/measures">‹ All measures</a>
      <section class="card"><h1 style="font-size:1.25rem">${esc(i.label)}</h1>
        <div class="meta"><span><span class="grade ${i.grade}">${i.grade}</span> grade</span><span>${esc(i.year)}</span><span>${esc(i.unit)}</span><span>${i.dir === 1 ? 'Higher is better' : i.dir === -1 ? 'Lower is better' : 'Neither higher nor lower is better'}</span></div>
        <p style="margin:0"><b>India: ${i.india != null ? show(i.india, i) : 'not available'}</b></p>
      </section>
      <section class="card"><h2>Over time</h2><div class="legend">${L.map(l => `<span><i style="background:${l.color}"></i>${esc(l.name)}</span>`).join('')}</div><div id="ln"></div>
        <p class="tiny muted" style="margin:6px 0 0">Change the states from Compare. Tap a state below to see its profile.</p></section>
      <section class="card"><h2>On the map</h2><div id="mp"><p class="na">Loading map…</p></div></section>
      <section class="card" style="padding:12px 14px"><h2>${i.dir === 0 ? 'All states, highest first' : 'All states, best first'}</h2><ul class="list">${ks.map((k, n) => {
        const c = k === sel[0] ? ' on' : k === sel[1] ? ' on2' : '';
        return `<li class="rank-row${c}"><a class="row" href="#/state/${k}"><span class="rk">${n + 1}</span><span class="grow"><b style="font-weight:${c ? 800 : 500}">${esc(shortName(nm(k)))}</b> <span class="small">${show(vals[k], i)}</span><div class="bar"><span style="width:${(Math.abs(vals[k]) / max * 100).toFixed(1)}%"></span></div></span></a></li>`;
      }).join('')}</ul></section>
      <section class="card flat"><h3>Source</h3><p class="small">${i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.source)}</a>` : esc(i.source)}${i.origin ? `. Original data: ${esc(i.origin)}` : ''}.</p>${i.note ? `<p class="small muted">${esc(i.note)}</p>` : ''}</section>`;
    const ln = V.querySelector('#ln');
    if (L.some(l => l.pts.length > 1)) ln.appendChild(SOI.lines(i, L, { w: 360, h: 210, endLabels: false })); else ln.innerHTML = '<p class="na">Only one year is published for this measure, so there is no trend.</p>';
    SOI.map(V.querySelector('#mp'), id, sel, k => { location.hash = '#/state/' + k; }).catch(() => { V.querySelector('#mp').innerHTML = '<p class="na">The map could not load.</p>'; });
  }

  /* ---------- Diagnose: the same tool as the website page ---------- */
  function diagnose(k, lens) {
    head('Diagnose'); const s = D.stateBy[k] ? k : store.get('diag', lastPair()[0]);
    V.innerHTML = '<div id="dg"><p class="loading">Loading data…</p></div>';
    const host = V.querySelector('#dg');
    DIAG.load().then(() => {
      if (!host.isConnected) return;
      DIAG.mount(host, { state: s, lens, link: id => '#/measure/' + id + '?s=' + document.getElementById('dg-sel').value, stateLink: p => '#/diagnose/' + p, compareLink: l => '#/compare/' + l[0] + '/' + l[1],
        onChange: (st, ln) => { store.set('diag', st); history.replaceState(null, '', '#/diagnose/' + st + '/' + ln); } });
    }).catch(() => { host.innerHTML = '<section class="card"><h2>Could not load the diagnosis data</h2><p class="small">Connect to the internet once so the app can save it on this device, then try again.</p></section>'; });
  }

  /* ---------- Sources ---------- */
  function sources() {
    head('Sources');
    const by = {}; D.indicators.forEach(i => { const s = by[i.source] = by[i.source] || { url: i.url, n: 0, years: new Set(), grades: new Set() }; s.n++; s.years.add(i.year); s.grades.add(i.grade); });
    V.innerHTML = `<h1>Sources and methods</h1>
      <section class="card"><p class="small" style="margin:0">Data updated <b>${esc(D.generated)}</b>. ${D.indicators.length} measures for ${D.states.length} states and union territories. The app uses the same data files as the website.</p></section>
      <div class="sec-h"><h2>Data sources</h2></div>
      <section class="card" style="padding:4px 14px"><ul class="list">${Object.entries(by).sort((x, y) => y[1].n - x[1].n).map(([s, o]) => `<li><a class="row" href="${esc(o.url || '#')}" target="_blank" rel="noopener"><span class="grow">${esc(s)}<small>${o.n} measure${o.n > 1 ? 's' : ''} · grade ${[...o.grades].sort().join(', ')}</small></span><span class="chev"></span></a></li>`).join('')}
        ${(D.profile.sources || []).map(([l, u]) => `<li><a class="row" href="${esc(u)}" target="_blank" rel="noopener"><span class="grow">${esc(l)}<small>Office holders, checked ${esc(D.profile.as_of || '')}</small></span><span class="chev"></span></a></li>`).join('')}</ul></section>
      <div class="sec-h"><h2>Quality grades</h2></div>
      <section class="card"><table class="g">
        <tr><td><span class="grade A">A</span></td><td>Official count or administrative data</td></tr>
        <tr><td><span class="grade B">B</span></td><td>Official sample survey, with a margin of error</td></tr>
        <tr><td><span class="grade C">C</span></td><td>Derived, modelled or composite figure</td></tr>
        <tr><td><span class="grade D">D</span></td><td>Non-government source, shown but not scored</td></tr></table></section>
      <section class="card flat"><h3>How to read it</h3><p class="small">Ranks count only states and UTs with data for that measure. "Better" follows the direction of the measure: lower infant mortality is better, higher income is better. Some measures, such as the urban share, are neither better nor worse and are not scored.</p>
        <p class="small">District maps and data: <a href="https://www.districtinsights.org" target="_blank" rel="noopener">District Insights</a> (CC BY-NC-SA 4.0).</p>
        <p class="small muted" style="margin:0">Data compiled from publicly available official sources and provided as is. Check the original source before relying on a figure.</p></section>
      <section class="card flat" id="contact"><h3>Contact</h3><p class="small">Corrections, data suggestions or questions: write to <a href="mailto:contact@statesofindia.org"><b>contact@statesofindia.org</b></a>.</p>
        <a class="btn" href="mailto:contact@statesofindia.org?subject=StatesOfIndia%20app">Email us</a></section>
      <a class="btn ghost" href="../data.html">Full methods and downloads on the website</a>
      <a class="btn ghost" href="../index.html">Open the full website</a>`;
  }

  /* ---------- router ---------- */
  function route() {
    const [path, q] = location.hash.replace(/^#\/?/, '').split('?'), parts = path.split('/').map(decodeURIComponent);
    const qs = new URLSearchParams(q || ''), t = parts[0] || 'home';
    const tab = { compare: 'compare', state: 'states', states: 'states', measure: 'measures', measures: 'measures', diagnose: 'diagnose', sources: 'sources' }[t] || 'home';
    document.querySelectorAll('.tabs a').forEach(a => { a.classList.toggle('on', a.dataset.tab === tab); a.toggleAttribute('aria-current', a.dataset.tab === tab); });
    SOI.tip(null, null);
    if (t === 'compare') { const [a, b] = parts[1] ? [parts[1], parts[2]] : lastPair(); compare(a, b, parts[3]); }
    else if (t === 'states') states();
    else if (t === 'state') profile(parts[1]);
    else if (t === 'diagnose') diagnose(parts[1], parts[2]);
    else if (t === 'measures') measures();
    else if (t === 'measure') measure(parts[1], (qs.get('s') || '').split(',').filter(Boolean));
    else if (t === 'sources') sources();
    else home();
    window.scrollTo(0, 0);
  }

  /* ---------- offline, install, service worker ---------- */
  const off = document.getElementById('offline');
  const net = () => { off.hidden = navigator.onLine; };
  addEventListener('online', net); addEventListener('offline', net); net();
  let deferred; const ib = document.getElementById('install');
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; ib.hidden = false; });
  ib.onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; ib.hidden = true; };
  addEventListener('appinstalled', () => { ib.hidden = true; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));

  SOI.load().then(d => { D = d; addEventListener('hashchange', route); route(); })
    .catch(() => { V.innerHTML = '<section class="card"><h2>Could not load the data</h2><p class="small">Connect to the internet once so the app can save the data on this device, then try again.</p><button class="btn" onclick="location.reload()">Try again</button></section>'; });
})();
