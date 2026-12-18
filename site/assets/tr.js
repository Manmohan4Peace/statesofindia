/* StatesOfIndia page translator.
   Every visible English text on a page (static HTML, charts, tooltips, data labels) is looked up in a
   per-language dictionary keyed by the English text. Numbers and names of states, regions, measures
   and sectors become numbered slots, so "Bihar ranks 36 of 36" matches the key "{A} ranks {1} of {2}".
   Anything without a translation stays in English. Dictionaries live in assets/lang/<code>.js. */
(function () {
  const DICT = window.SOI_DICT = window.SOI_DICT || {};
  const ORIG = new WeakMap(), LAST = new WeakMap(), AORIG = new WeakMap();
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'label'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);
  let lang = 'en', ents = [], entRe = null, obs = null, missing = new Set(), loading = {};
  const NUM = /\d{4}[-–]\d{2}(?!\d)|(?:(?<![\dA-Za-z])[-−+])?\d(?:[\d,]*\d)?(?:\.\d+)?/g, LET = /[A-Za-z]/;

  function setEntities(list) {
    ents = [...new Set(list.filter(Boolean))].sort((a, b) => b.length - a.length);
    entRe = ents.length ? new RegExp('(?<![A-Za-z])(' + ents.map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z])', 'g') : null;
  }
  // English text -> { key, nums, names }
  function norm(s) {
    const names = [], nums = [];
    let k = s;
    if (entRe) k = k.replace(entRe, m => { names.push(m); return '\u0001' + String.fromCharCode(64 + names.length) + '\u0002'; });
    k = k.replace(NUM, m => { nums.push(m); return '{' + nums.length + '}'; });
    k = k.replace(/\u0001(.)\u0002/g, '{$1}');
    return { key: k, nums, names };
  }
  function low(d) {
    if (!d.__low) { d.__low = {}; for (const k in d) if (typeof d[k] === 'string') d.__low[k.toLowerCase()] = d[k]; }
    return d.__low;
  }
  function look(d, s) {
    if (d[s] != null) return d[s];
    if (s === s.toUpperCase() && /[A-Z]{3}/.test(s)) { const r = look(d, s.toLowerCase().replace(/^./, c => c.toUpperCase())) ?? low(d)[s.toLowerCase()]; if (r != null) return r; }
    const n = norm(s);
    const tpl = d[n.key] ?? (/[A-Za-z]/.test(n.key.replace(/\{[A-Z]\}/g, '')) ? null : n.key);
    if (n.key !== s && tpl != null) {
      return tpl.replace(/\{(\d+|[A-Z])\}/g, (m, g) => /\d/.test(g) ? (n.nums[g - 1] ?? m)
        : (x => d[x] != null ? d[x] : x)(n.names[g.charCodeAt(0) - 65] ?? m));
    }
    return null;
  }
  // translate a phrase, or failing that its parts "a · b", "a: b", "a (b)", one level at a time
  function deep(d, core, lvl) {
    let out = look(d, core);
    if (out != null || lvl > 2) return out;
    const sub = p => look(d, p) ?? (LET.test(p) ? deep(d, p, lvl + 1) : p);
    for (const sep of [' · ', ' — ', ' | ', '; ', ': ', ', ']) if (core.includes(sep)) {
      const parts = core.split(sep).map(p => p.trim() ? sub(p) : p);
      if (parts.some(p => p == null)) continue; return parts.join(sep);
    }
    if (core.startsWith('· ')) { const r = sub(core.slice(2)); return r == null ? null : '· ' + r; }
    const pw = core.match(/^\(([^()]*)\)$/); if (pw) { const r = sub(pw[1]); return r == null ? null : `(${r})`; }
    const pm = core.match(/^(.*?) \(([^()]*)\)$/);
    if (pm) { const a = sub(pm[1]), b = sub(pm[2]); if (a != null && b != null) return `${a} (${b})`; }
    return null;
  }
  function tr(s, d) {
    d = d || DICT[lang];
    if (!d || !LET.test(s)) return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2].replace(/\s+/g, ' ');
    if (!core) return s;
    let out = deep(d, core, 0);
    if (out == null && core.endsWith('…')) out = look(d, core.slice(0, -1).trim());
    if (out == null) { missing.add(norm(core).key); return s; }
    return m[1] + out + m[3];
  }
  function skip(el) {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (SKIP.has(e.tagName) || e.translate === false || e.classList.contains('notranslate')) return true;
    }
    return false;
  }
  function doText(n) {
    let src = ORIG.get(n);
    if (src === undefined || (LAST.has(n) && n.nodeValue !== LAST.get(n))) { src = n.nodeValue; ORIG.set(n, src); }
    if (!n.parentElement || skip(n.parentElement)) return;
    const v = lang === 'en' ? src : tr(src);
    if (v !== n.nodeValue) n.nodeValue = v;
    LAST.set(n, v);
  }
  function doAttrs(el) {
    let o = AORIG.get(el);
    if (!o) { o = {}; AORIG.set(el, o); }
    for (const a of ATTRS) if (el.hasAttribute(a)) {
      const cur = el.getAttribute(a);
      if (!(a in o) || (o['_' + a] !== cur)) o[a] = cur;
      const v = lang === 'en' ? o[a] : tr(o[a]);
      o['_' + a] = v; if (v !== cur) el.setAttribute(a, v);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (SKIP.has(root.tagName)) return; doAttrs(root); }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  function observe() {
    if (obs) return;
    obs = new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'characterData') { if (m.target.nodeValue !== LAST.get(m.target)) doText(m.target); }
        else if (m.type === 'attributes') doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    });
    obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function title() {
    if (!document.__t0) document.__t0 = document.title;
    document.title = lang === 'en' ? document.__t0 : tr(document.__t0);
  }
  // fold the short UI strings of i18n.js (SOI_STR) into the dictionary, keyed by their English text
  function merge(l) {
    const d = DICT[l] = DICT[l] || {}, S = typeof SOI_STR !== 'undefined' ? SOI_STR : {};
    if (d.__merged || !S[l]) return; d.__merged = 1;
    for (const k in S[l]) if (S.en[k] && d[S.en[k]] == null) d[S.en[k]] = S[l][k];
  }
  function apply(l) {
    lang = l;
    if (l !== 'en' && DICT[l]) merge(l);
    if (l !== 'en' && !DICT[l]) {
      if (!loading[l]) {
        loading[l] = true;
        const s = document.createElement('script');
        s.src = 'assets/lang/' + l + '.js';
        s.onload = () => { merge(l); if (lang === l) apply(l); };
        s.onerror = () => { merge(l); if (lang === l) apply(l); };
        document.head.appendChild(s);
      }
      return;
    }
    walk(document.body); title(); observe();
  }
  window.SOI_TR = { apply, tr, norm, setEntities, walk, get missing() { return [...missing]; }, get lang() { return lang; } };
})();
