class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const out = v => v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : esc(v);
export const html = (s, ...v) => raw(s.reduce((a, x, i) => a + x + (i < v.length ? out(v[i]) : ''), ''));
const P = {
  home: '<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>',
  pad: '<path d="M7 7h10a5 5 0 0 1 5 5l-.6 4.4a2.6 2.6 0 0 1-4.6 1.2L15 15H9l-1.8 2.6a2.6 2.6 0 0 1-4.6-1.2L2 12a5 5 0 0 1 5-5zM7 10v3M5.5 11.5h3M15.5 10.5h.01M18 12.5h.01"/>',
  pulse: '<path d="M2 12h4l3-8 5 16 3-8h5"/>', help: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 13h3v6H5a1 1 0 0 1-1-1zM20 13h-3v6h2a1 1 0 0 0 1-1zM19 19c0 2-3 2.5-6 2.5"/>',
  chat: '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9h8M8 12.5h5"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/>', bell: '<path d="M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20.5h4"/>',
  find: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 5 5"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  bolt: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>', shield: '<path d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  sync: '<path d="M20 8a8.5 8.5 0 0 0-15-1M4 3v4.5h4.5M4 16a8.5 8.5 0 0 0 15 1M20 21v-4.5h-4.5"/>', cart: '<path d="M2 3h3l3 12h11l2.5-8.5H6"/><circle cx="9.5" cy="19.5" r="1.5"/><circle cx="17.5" cy="19.5" r="1.5"/>',
  up: '<path d="M12 21V4M5 11l7-7 7 7"/>', chart: '<path d="M4 21v-7h3v7zM10.5 21V8h3v13zM17 21V3h3v18z"/>', check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5.5-6.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
};
export const icon = n => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`);
export const money = (k, l) => new Intl.NumberFormat(l === 'en' ? 'en-US' : 'tr-TR', { style: 'currency', currency: 'TRY' }).format(k / 100);
export const date = (t, l) => new Intl.DateTimeFormat(l === 'en' ? 'en-GB' : 'tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(t * 1000));
