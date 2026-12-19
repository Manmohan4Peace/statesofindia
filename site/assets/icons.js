/* StatesOfIndia: simple line icons, one per sector, plus a few for page sections. Stroke follows currentColor. */
(() => {
  const P = {
    'Economy and growth': '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    'Agriculture': '<path d="M12 21V10"/><path d="M12 14c-4 0-6.5-2.5-6.5-6.5 4 0 6.5 2.5 6.5 6.5z"/><path d="M12 11c0-4 2.5-6.5 6.5-6.5 0 4-2.5 6.5-6.5 6.5z"/>',
    'Industry': '<path d="M2.5 21h19"/><path d="M4 21V11l5 3v-3l5 3V8l6-3v16"/><path d="M8 18h1M12 18h1M16 18h1"/>',
    'Jobs': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18M11 13v2h2v-2"/>',
    'Trade': '<path d="M2.5 15.5l2.2 4.5h14.6l2.2-4.5z"/><path d="M6 15.5V10h5v5.5M11 15.5V7h6v8.5"/>',
    'Banking and finance': '<circle cx="12" cy="12" r="9"/><path d="M9 7.5h6M9 10.5h6M12.5 7.5c2.6 0 2.6 6-3 6l5 4"/>',
    'Health': '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/><path d="M7.5 12.5h2.2l1.3-2.2 2 4 1.3-1.8h2.2"/>',
    'Education': '<path d="M3 5.5h5.5A3.5 3.5 0 0 1 12 9v11a2.5 2.5 0 0 0-2.5-2.5H3z"/><path d="M21 5.5h-5.5A3.5 3.5 0 0 0 12 9v11a2.5 2.5 0 0 1 2.5-2.5H21z"/>',
    'Livelihoods': '<path d="M3 11l9-7 9 7"/><path d="M5 9.5V20h14V9.5M10 20v-5h4v5"/>',
    'Gender and inclusion': '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M10.5 20a5.5 5.5 0 0 1 11 0"/>',
    'Crime and justice': '<path d="M12 4v16M7.5 20h9M4.5 7h15"/><path d="M4.5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19.5 7L17 13a2.5 2.5 0 0 0 5 0z"/>',
    'Government budget': '<path d="M11 3.1A9 9 0 1 0 20.9 13H11z"/><path d="M14 2.6A8 8 0 0 1 21.4 10H14z"/>',
    'Governance': '<rect x="3.5" y="11" width="17" height="9.5" rx="1.5"/><path d="M8 11V4.5h8V11M10.5 7.5l1.2 1.2 2.3-2.4M7.5 15h9"/>',
    'Infrastructure': '<path d="M2 18.5h20M4 18.5V13M20 18.5V13M2 13.5c4.5-6.5 15.5-6.5 20 0M9 18.5v-7M15 18.5v-7"/>',
    'Environment': '<path d="M12 21v-6.5"/><path d="M12 3c4 3 6.5 6.2 6.5 9.4a6.5 6.5 0 0 1-13 0C5.5 9.2 8 6 12 3z"/><path d="M12 14.5l-2.5-2.5M12 12l2.5-2.5"/>',
    'Population': '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M6.5 20a5.5 5.5 0 0 1 11 0M1.5 19a3.5 3.5 0 0 1 3.5-3.5M22.5 19a3.5 3.5 0 0 0-3.5-3.5"/>',
    all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    // page sections
    states: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    measures: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    points: '<ellipse cx="12" cy="5.5" rx="8" ry="2.5"/><path d="M4 5.5v6.5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5.5M4 12v6.5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V12"/>',
    trend: '<path d="M3 20h18"/><path d="M4 16l5-5 3.5 3.5L20 7"/><circle cx="9" cy="11" r="1.2"/><circle cx="12.5" cy="14.5" r="1.2"/>',
    map: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6H4.5a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 13.5V17M8.5 20.5h7l-1-3.5h-5z"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    cards: '<rect x="3" y="5" width="8" height="14" rx="2"/><rect x="13" y="5" width="8" height="14" rx="2"/><path d="M5.5 9h3M15.5 9h3"/>',
    poor: '<path d="M4 8.5h14.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M4 8.5V7a2 2 0 0 1 2-2h10v3.5M16 14.2h1.5"/>',
    unequal: '<path d="M12 4v16M5 20h14"/><path d="M4 6.5l16-2"/><path d="M4 6.5l-2 5.5a2.5 2.5 0 0 0 4.5 0zM20 4.5l-2 5.5a2.5 2.5 0 0 0 4.5 0z"/>',
    volatile: '<path d="M2 12h3l2.5-6 4 12 3-9 2 4.5H22"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  };
  window.SOI_ICONS = P;
  // icon(name, cls): inline SVG string, decorative (aria-hidden).
  window.SOI_ICON = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.all}</svg>`;
})();
