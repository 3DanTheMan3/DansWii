'use strict';
/* ---------- DansWii as an app on the home screen ----------
   Shown once, right after someone makes their player (or on their next visit), and always there in Settings and on the first screen.
   Android and desktop browsers can add it with one tap. An iPhone has no such button, so it gets the exact steps for its own browser. */
const App = {
  ev: null, get on() { return !!navigator.standalone || ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode:${m})`).matches && (m !== 'fullscreen' || !document.fullscreenElement)); },
  /* which set of steps fits this browser. Nothing for the Claude app, TVs, or a browser that cannot do it */
  get kind() {
    if (window.PARLOR_APP) return window.PARLOR_APP; if (inClaude() || this.on) return null; const u = navigator.userAgent, pad = /iPad/.test(u) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; if (/TV|Tizen|Web0S|webOS|CrKey|AFT|BRAVIA|PlayStation|Xbox/i.test(u) && !isIOS) return null;
    if (/FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|Pinterest|\bGSA\//i.test(u)) return 'inside'; if (isIOS) { if (/CriOS|EdgiOS|FxiOS|OPT\/|DuckDuckGo/.test(u)) return 'iosother'; const v = +(/Version\/(\d+)/.exec(u)?.[1] || 0); return pad ? 'ipad' : v >= 27 ? 'ios27' : v >= 26 ? 'ios26' : 'ios'; }
    if (/Android/.test(u)) return this.ev ? 'one' : /SamsungBrowser/.test(u) ? 'samsung' : /Firefox/.test(u) ? 'firefox' : 'android'; return this.ev ? 'one' : /Macintosh/.test(u) && /Version\/(1[7-9]|[2-9]\d)/.test(u) && !/Chrom/.test(u) ? 'mac' : null;
  },
  steps(k) {
    const add = ['addb', ['Tap ', el('b', 'Add to Home Screen')]], more = [' If it isn’t in the list, tap ', el('b', 'View More'), ' first.'], end = ['check', ['Leave ', el('b', 'Open as Web App'), ' on and tap ', el('b', 'Add')]], sh = ['share', ['Tap ', el('b', 'Share')]];
    return {
      ios26: [[['dots', ['Tap ', el('b', '⋯'), ' beside the web address']], sh, [add[0], [...add[1], '.', ...more]], end], 'No ⋯ there? Tap the Share button in Safari’s bar instead.'],
      ios27: [[['dots', ['Tap the menu button beside the web address']], sh, [add[0], [...add[1], '.', ...more]], end], 'No menu button there? Tap the Share button in Safari’s bar instead.'],
      ios: [[['share', ['Tap ', el('b', 'Share'), ', the square with an arrow, at the bottom of Safari']], ['addb', ['Scroll down and tap ', el('b', 'Add to Home Screen')]], ['check', ['Tap ', el('b', 'Add'), ' in the corner']]]],
      ipad: [[['share', ['Tap ', el('b', 'Share'), ', the square with an arrow, at the top of Safari']], [add[0], [...add[1], '.', ...more]], ['check', ['Tap ', el('b', 'Add')]]]],
      iosother: [[['share', ['Tap the ', el('b', 'Share'), ' button beside the web address']], [add[0], [...add[1], '.', ...more]], ['check', ['Tap ', el('b', 'Add')]]], 'Can’t find it? Open this page in Safari instead.'],
      android: [[['vdots', ['Tap ', el('b', '⋮'), ' in the top corner of the browser']], ['addb', ['Tap ', el('b', 'Add to Home screen'), ' or ', el('b', 'Install app')]], ['check', ['Tap ', el('b', 'Install')]]]],
      samsung: [[['menu', ['Tap the ', el('b', 'three lines'), ' at the bottom of the browser']], ['addb', ['Tap ', el('b', 'Add page to'), ', then ', el('b', 'Home screen')]], ['check', ['Tap ', el('b', 'Add')]]]],
      firefox: [[['vdots', ['Tap ', el('b', '⋮'), ' beside the web address']], ['addb', ['Tap ', el('b', 'Add to Home screen'), ' or ', el('b', 'Install')]], ['check', ['Tap ', el('b', 'Add')]]]],
      mac: [[['menu', ['Open the ', el('b', 'File'), ' menu at the top of the screen']], ['addb', ['Choose ', el('b', 'Add to Dock')]], ['check', ['Press ', el('b', 'Add')]]]],
    }[k];
  },
  /* An app on an iPhone starts with empty storage. The player rides along in the address it is added with, which stays on the phone and is never sent anywhere */
  pack(room, mv) { const a = JSON.parse(JSON.stringify(Store.me)); let s = '', n = 0; do { if (n === 1) for (const f of Object.values(a.friends || {})) { delete f.l; delete f.h; } if (n === 2) { a.friends = {}; a.stats = {}; } s = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, a, j: room || '', t: Date.now(), tr: 1, ...(mv ? { mv: 1 } : {}) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } while (s.length > 7000 && ++n < 3); return s; },
  unpack(s) { try { const j = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); return j.v === 1 && typeof j.a?.name === 'string' ? j : null; } catch (e) { return null; } },
  carry(on, room) { if (!isIOS && !window.PARLOR_APP || !Store.me) return; const m = document.querySelector('link[rel=manifest]') || this.mf; if (on) { this.was = location.hash; /* without the manifest the icon keeps the address on screen, player and all */ if (m) { this.mf = m; m.remove(); } try { history.replaceState(null, '', location.pathname + location.search + '#me-' + this.pack(room)); } catch (e) { } } else { if (this.mf && !this.mf.isConnected) document.head.append(this.mf); try { history.replaceState(null, '', location.pathname + location.search + (this.was || '')); } catch (e) { } } },
  /* once per device, then on with whatever they were doing */
  first(f, room) { if (Store.dev.appAsk || !this.kind || UI.tvOnly || this.kind === 'mac') return f(); Store.dev.appAsk = 1; Store.save(); UI.sheetApp(f, room); },
};
Object.assign(IC, { share: '<path d="M12 15V3.500M8 7l4-3.800L16 7"/><path d="M8 10.500H6A1.500 1.500 0 0 0 4.500 12v7A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500h-2"/>', addb: '<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>', dots: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3.600"/>', vdots: '<path d="M12 5.500v.01M12 12v.01M12 18.500v.01" stroke-width="3.600"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', copy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 8.500V6A2.500 2.500 0 0 0 13 3.500H6A2.500 2.500 0 0 0 3.500 6v7A2.500 2.500 0 0 0 6 15.500h2.500"/>', web: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>', bin: '<path d="M4 6.500h16M9 6.500v-2h6v2M6 6.500l1 13h10l1-13M10 10.500v5.500M14 10.500v5.500"/>' });
/* the badge: a screen, two shapes and a remote */
const appIcon = s => { const e = el('span.appi'); e.innerHTML = `<svg viewBox="0 0 180 180" width="${s}" height="${s}" aria-hidden="true"><defs><linearGradient id="appg" x2="0" y2="1"><stop stop-color="#f2683f"/><stop offset="1" stop-color="#d9431f"/></linearGradient></defs><rect width="180" height="180" rx="40" fill="url(#appg)"/><rect x="68" y="112" width="30" height="20" rx="3" fill="#fff"/><rect x="30" y="43" width="120" height="75" rx="15" fill="#fff"/><rect x="39" y="52" width="102" height="57" rx="8" fill="#1c2130"/><circle cx="70" cy="81" r="14.500" fill="#ffd23f"/><path d="m109 65 16 29H93z" fill="#8fd0f0"/><rect x="107" y="100" width="34" height="55" rx="8" fill="#fff"/><circle cx="124" cy="127" r="9" fill="#2fb56a"/></svg>`; return e; };
/* ---------- the edges of an iPhone home screen app ----------
   The icon asks for a see-through status bar, so the game shows behind the clock. iOS then opens the page one status bar too short, and only stretches it to the
   whole screen when the page itself is taller than that: .iapp in style.css makes it as tall as the screen. For the moment before that, or if iOS never does it,
   the strip at the bottom takes the color just above it.
   The see-through setting is read only when an icon is added. Icons added on the evening of 28 December 2026 have a solid bar instead, colored by #bar, until they are added again. */
const Edge = {
  get app() { return !!window.PARLOR_IOSAPP || isIOS && !!navigator.standalone; },
  get gap() { const s = [screen.width, screen.height].sort((a, b) => a - b), g = s[Side.H() > Side.W() ? 1 : 0] - Side.H(); return this.app && g > 15 && g < 100 ? g : 0; },
  get sat() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rt')) || 0; },
  /* an icon with a solid bar behind the clock, which adding it again removes */
  get solid() { return Side.H() > Side.W() && this.gap > 0 && this.sat < 5; }, get old() { return this.solid && !Store.dev.tr; },
  /* the color showing at one edge of the page */
  at(top) {
    const rgb = s => { const m = /rgba?\(([\d.]+), ?([\d.]+), ?([\d.]+)(?:, ?([\d.]+))?\)/g, L = [...s.matchAll(m)].filter(q => +(q[4] ?? 1) > .7); return L.length ? L[top ? 0 : L.length - 1].slice(1, 4).map(Number) : null; };
    for (const e of Side.under(Side.W() / 2, top ? 14 : Side.H() - 2)) {
      if (e.id === 'gl') { if (R.off) return null; const c = this.cv ||= Object.assign(document.createElement('canvas'), { width: 8, height: 1 }), x = c.getContext('2d', { willReadFrequently: true }), g = $('#gl'); if (Side.on) x.drawImage(g, top === Side.dir > 0 ? 0 : g.width - 3, g.height * .3, 3, g.height * .4, 0, 0, 8, 1); else x.drawImage(g, g.width * .3, top ? 0 : g.height - 3, g.width * .4, 3, 0, 0, 8, 1); const d = x.getImageData(0, 0, 8, 1).data, s = [0, 0, 0]; for (let i = 0; i < 32; i++) if (i % 4 < 3) s[i % 4] += d[i] / 8; return s; }
      const s = getComputedStyle(e), c = rgb(s.backgroundImage) || rgb(s.backgroundColor); if (c && e !== document.body && e !== document.documentElement) return c;
    } return null;
  },
  tick(t) {
    if (t < this.next) return; this.next = t + (UI.playing ? 2500 : 500); const g = this.gap, tall = Side.H() > Side.W(), D = document.documentElement; if (tall) { this.bar = this.solid; D.classList.toggle('solid', this.bar); }
    if (g && (!tall || !this.bar)) this.set(D.style, '--edge', this.at(tall ? false : !!this.bar));
    if (tall && this.bar) { const c = this.at(true); if (c) { const Y = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255, k = Math.max(1, .48 / Math.max(Y, .04)); /* light enough to read the clock on */ this.set(D.style, '--bar', c.map(v => Math.min(235, v * k + (k > 1 ? 8 : 0)))); } }
    /* still short after a good while: turning the phone makes iOS measure again */
    if (tall && g && !this.bar) { this.t0 ||= t; if (t - this.t0 > 6000 && !Store.dev.turnTip && UI.scr === 'start') { Store.dev.turnTip = 1; Store.save(); UI.toast('Turn your phone sideways and back once to fill the whole screen'); } } else this.t0 = 0;
  },
  set(D, k, c) { const o = this[k]; if (!c || o && c.every((v, i) => Math.abs(v - o[i]) < 7)) return; this[k] = c; D.setProperty(k, `rgb(${c.map(Math.round).join(',')})`); }, next: 0,
};
/* an icon with the solid bar: copy the player, add the icon again from the browser */
UI.sheetFix = function () {
  const b = el('button.btn.pri', { 'data-f': 'main', onclick: () => { AU.play('click'); const link = location.href.split('#')[0] + (Store.me ? '#me-' + App.pack('', 1) : ''), ok = () => { b.textContent = 'Copied. Now open Safari'; }, no = () => { const i = el('input', { value: link, readonly: '', 'aria-label': 'Your link' }); b.replaceWith(i); i.select(); }; try { navigator.clipboard.writeText(link).then(ok, no); } catch (e) { no(); } } }, 'Copy my link');
  return this.sheet('app', 'Fill the whole screen', [el('p', 'This icon keeps a solid bar behind the clock because of a setting it was added with. Adding it again lets the picture fill the whole screen.'),
    el('ol.apps', [['copy', ['Tap ', el('b', 'Copy my link'), '. Your player and friends are in it']], ['web', ['Open ', el('b', 'Safari'), ', paste it in the address bar and go']], ['addb', ['Follow the steps there to add ', el('b', SITE), ' again']], ['bin', ['Delete the old icon']]].map(s => el('li', el('i', icon(s[0], 24)), el('span', s[1])))),
    el('p.quiet', 'Photos in Memories stay with the old icon, so save any you want to keep first.'), el('div.btnrow', b, el('button.btn', { 'data-f': 'back', onclick: () => { AU.play('click'); this.shut(); } }, 'Not now'))]);
};
/* that link, opened in the browser */
UI.sheetBring = function (q) {
  const a = Store.clean(q, String(q.id || uid()).replace(/[^a-z0-9]/g, '').slice(0, 24) || uid()), yes = () => { AU.play('win'); Store.d.acc[a.id] = a; Store.d.cur = a.id; Store.dev.appAsk = 1; Store.save(); this.me(); this.start(); this.sheetApp(); };
  return this.sheet('app', `Bring ${a.name} here?`, [el('div.appd', face(a)), el('p', `Carry on as ${a.name} in this browser, then add ${SITE} to your home screen.`), el('div.btnrow', el('button.btn.pri', { 'data-f': 'main', onclick: yes }, `Yes, bring ${a.name}`), el('button.btn', { 'data-f': 'back', onclick: () => { AU.play('click'); this.shut(); } }, 'Not now'))]);
};
UI.sheetApp = function (done, room) {
  const k = App.kind, end = () => { App.carry(false); this.shut(); done?.(); }; if (!k) { this.toast(App.on ? 'You’re already using the app' : 'This browser can’t add it as an app. Try Safari on an iPhone, or Chrome.'); return done?.(); }
  const S = App.steps(k), tiles = ['#7fb7e6', '#f0b35a', '#84c98a', '#c79be0', '#ef8f8f', '#7fd0cb', '#b7bdc9'], pic = el('div.appp', { 'aria-hidden': 'true' }, el('div.appg', tiles.slice(0, 4).map(c => el('i', { style: `background:${c}` })), el('span.appn', appIcon(58), el('b', SITE)), tiles.slice(4).map(c => el('i', { style: `background:${c}` }))));
  const why = el('p', 'It opens full screen from your home screen, with no web address or buttons in the way.'), later = el('button.btn', { 'data-f': 'back', onclick: () => { AU.play('click'); end(); } }, done ? 'Not now' : 'Close'); let body, go;
  if (k === 'one') { body = [why]; go = el('button.btn.pri', { 'data-f': 'main', onclick: async () => { AU.play('open'); const e = App.ev; App.ev = null; try { e.prompt(); const r = await e.userChoice; if (r?.outcome === 'accepted') this.toast(`${SITE} is on its way to your home screen`); } catch (x) { } end(); } }, icon('addb', 22), `Add ${SITE}`); }
  else if (k === 'inside') { const c = el('button.btn.pri', { 'data-f': 'main', onclick: () => navigator.clipboard?.writeText(location.href.split('#')[0]).then(() => { c.textContent = 'Link copied'; }) }, 'Copy the link'); body = [el('p', `You’re inside another app’s browser, which can’t do this. Copy the link and open it in ${isIOS ? 'Safari' : 'Chrome'}, then you’ll see how.`)]; go = c; }
  else { App.carry(true, room); body = [why, el('ol.apps', S[0].map(s => el('li', el('i', icon(s[0], 24)), el('span', s[1])))), S[1] ? el('p.quiet', S[1]) : null]; go = el('button.btn.pri', { 'data-f': 'main', onclick: () => { App.carry(false); AU.play('win'); this.sheet('app', 'All set', [el('div.appd', appIcon(96)), el('p', `Open ${SITE} from your home screen from now on. Your player comes with you. Or carry on here.`), el('div.btnrow', el('button.btn.pri', { 'data-f': 'main', onclick: end }, 'Carry on here'))], end); } }, 'I’ve added it'); }
  const s = this.sheet('app', `Make ${SITE} an app`, [el('div.appw', pic, el('div', body, el('div.btnrow', go, later)))], end); return s;
};
{
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); App.ev = e; $('.getapp')?.removeAttribute('hidden'); }); addEventListener('appinstalled', () => { App.ev = null; Store.dev.appAsk = 1; Store.save(); });
  const n0 = UI.need.bind(UI); UI.need = function (f) { const room = /^#join-([a-z0-9]{5})$/i.exec(location.hash)?.[1]; n0(() => App.first(f, room)); };
  const s0 = UI.start.bind(UI); UI.start = function () { s0(); if (Edge.old && !Store.dev.fullAsk) setTimeout(() => { if (this.scr === 'start' && !$('#sheet')) { Store.dev.fullAsk = 1; Store.save(); this.sheetFix(); } }, 900); const t = $('#ui .stray'); if (!t || App.on || inClaude() && !window.PARLOR_APP) return; let q = t.querySelector('.quick'); if (!q) t.append(q = el('div.quick')); q.append(el('button.btn.sm.getapp', { 'data-f': 1, hidden: !App.kind, onclick: () => { AU.play('click'); this.sheetApp(); } }, icon('addb', 20), 'Get the app')); };
  /* the first start of a freshly added app: bring the player in, and go back to the room they were joining */
  const r0 = UI.route.bind(UI); UI.route = function () { const m = /^#me-([\w-]{20,9000})$/.exec(location.hash); if (!m) return r0(); const j = App.unpack(m[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } if (j?.mv && !App.on) { setTimeout(() => this.sheetBring(j.a), 500); return false; } Store.dev.appAsk = 1; if (j?.tr) Store.dev.tr = 1; if (!j || !(App.on || window.PARLOR_APP)) return false; if (!Object.values(Store.d.acc).some(a => !a.tv)) { const a = Store.clean(j.a, String(j.a.id || uid()).replace(/[^a-z0-9]/g, '').slice(0, 24) || uid()); Store.d.acc[a.id] = a; Store.d.cur = a.id; Store.save(); this.me(); } if (Date.now() - j.t < 36e5 * 3 && cleanCode(j.j).length === 5 && Store.dev.lastJoin !== j.t) { Store.dev.lastJoin = j.t; Store.save(); this.need(() => Phone.open(cleanCode(j.j))); return true; } return false; };
  const st = UI.sheetSettings.bind(UI); UI.sheetSettings = function (b) { st(b); const q = $('#sheet .setq'); if (q && App.kind) q.append(el('button.btn.sm', { 'data-f': 1, onclick: () => this.sheetApp() }, icon('addb', 20), 'Get the app')); if (q && Edge.old) q.append(el('button.btn.sm', { 'data-f': 1, onclick: () => this.sheetFix() }, icon('addb', 20), 'Fill the whole screen')); };
  /* keep a copy of the site on the device, so that it opens quickly and works with no internet */
  if (!inClaude() && 'serviceWorker' in navigator && (location.protocol === 'https:' || window.PARLOR_SW) && document.querySelector('link[rel=manifest]')) addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { }); });
  addEventListener('pagehide', () => Store.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) Store.flush(); });
  if (Edge.app) { document.documentElement.classList.add('iapp'); /* asks the phone not to clear this app's saves when space runs low */ navigator.storage?.persist?.().catch(() => { }); const f0 = UI.frame.bind(UI); UI.frame = function (t) { f0(t); try { Edge.tick(t); } catch (e) { } }; }
}
