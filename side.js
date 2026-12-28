'use strict';
/* ---------- keep the picture sideways ----------
   An iPhone gives a web app no way to stop it turning, and its own rotation lock only holds upright. So when the lock is on and the phone turns the page upright, the whole page is
   turned back by a quarter, and everything inside goes on as if nothing happened: sizes, touches and style rules are all answered for the sideways shape.
   A phone used as a controller and a phone shown on a TV are left alone. Android can lock itself, and is asked to first. */
const Side = {
  on: false, dir: 1, ready: false,
  /* the size of the window as it really is */
  W: () => innerWidth, H: () => innerHeight, under: (x, y) => document.elementsFromPoint(x, y),
  /* phones only: a finger for a pointer, and small */
  get can() { return !!window.PARLOR_PHONE || matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 620 && !inClaude(); },
  get locked() { return !!Store.dev.side; },
  get want() { return this.locked && this.can && UI.mode !== 'phone' && !UI.tvOnly && !TV.on && UI.scr !== 'one'; },
  /* the way the phone was last held: 1 with its top to the left, -1 with its top to the right */
  held() { const a = window.orientation ?? screen.orientation?.angle; return a === 90 ? 1 : a === -90 || a === 270 ? -1 : 0; },
  fit() {
    const W = this.W(), H = this.H(); if (W > H) { const d = this.held(); if (d) this.last = d; } const on = this.want && H > W, dir = Store.dev.sideD || 1; if (!on) { if (this.on) this.off(); return; }
    if (this.on && this.w === W && this.h === H && this.dir === dir) return; this.prep(); const was = this.on; this.on = true; this.dir = dir; this.w = W; this.h = H; const b = document.body.style, r = document.documentElement.style, top = 'env(safe-area-inset-top,0px)', end = 'env(safe-area-inset-bottom,0px)';
    Object.assign(b, { position: 'fixed', left: 0, top: 0, width: H + 'px', height: W + 'px', transformOrigin: '0 0', transform: dir > 0 ? `translate(${W}px,0) rotate(90deg)` : `translate(0,${H}px) rotate(-90deg)` });
    for (const [k, v] of [['--sw', H / 100 + 'px'], ['--sh', W / 100 + 'px'], ['--sl', top], ['--sr', top], ['--st', '0px'], ['--sb', `calc(${end}*.6)`]]) r.setProperty(k, v); if (!was) this.sheets(true);
  },
  off() { this.on = false; const b = document.body.style, r = document.documentElement.style; for (const k of ['position', 'left', 'top', 'width', 'height', 'transformOrigin', 'transform']) b[k] = ''; for (const k of ['--sw', '--sh', '--sl', '--sr', '--st', '--sb']) r.removeProperty(k); this.sheets(false); },
  sheets(on) { this.css.disabled = !on; for (const s of this.own) s.disabled = on; },
  /* once, the first time it is needed */
  prep() {
    if (this.ready) return; this.ready = true; const G = (o, k) => { while (o) { const d = Object.getOwnPropertyDescriptor(o, k); if (d) return d; o = Object.getPrototypeOf(o); } }, S = this;
    /* the style rules again, with width and height trading places */
    this.own = [...document.styleSheets].filter(s => { try { return s.cssRules.length && !/fonts\.googleapis/.test(s.href || ''); } catch (e) { return false; } }); const flip = { width: 'height', height: 'width', portrait: 'landscape', landscape: 'portrait' };
    const text = this.own.flatMap(s => [...s.cssRules]).map(r => (r.selectorText || '').includes('.iapp') ? r.cssText : r.cssText.replace(/@media[^{]*/g, m => m.replace(/(min|max)-aspect-ratio: ?(\d+) ?\/ ?(\d+)/g, (_, a, x, y) => `${a === 'min' ? 'max' : 'min'}-aspect-ratio:${y}/${x}`).replace(/\b(width|height|portrait|landscape)\b/g, k => flip[k]))
      .replace(/(-?(?:\d*\.)?\d+)[ds]?v([wh])\b/g, (_, n, k) => `calc(${n}*var(--s${k}))`).replace(/touch-action: ?pan-[xy]/g, 'touch-action:pan-x pan-y')).join('\n') + '\ninput[type=range]{touch-action:none}';
    this.css = el('style'); this.css.textContent = text; document.head.append(this.css); this.css.disabled = true;
    /* sizes */
    const iw = G(window, 'innerWidth').get, ih = G(window, 'innerHeight').get; this.W = () => iw.call(window); this.H = () => ih.call(window); for (const [k, a, b] of [['innerWidth', iw, ih], ['innerHeight', ih, iw]]) Object.defineProperty(window, k, { configurable: true, get: () => (S.on ? b : a).call(window) });
    /* touches */
    const X = (x, y) => S.dir > 0 ? y : S.h - y, Y = (x, y) => S.dir > 0 ? S.w - x : x; for (const P of [window.MouseEvent, window.PointerEvent, window.Touch]) for (const [a, b] of [['clientX', 'clientY'], ['x', 'y']]) { const p = P?.prototype, dx = p && Object.getOwnPropertyDescriptor(p, a), dy = p && Object.getOwnPropertyDescriptor(p, b); if (!dx?.get || !dy?.get) continue; Object.defineProperty(p, a, { configurable: true, enumerable: true, get() { const x = dx.get.call(this); return S.on ? X(x, dy.get.call(this)) : x; } }); Object.defineProperty(p, b, { configurable: true, enumerable: true, get() { const y = dy.get.call(this); return S.on ? Y(dx.get.call(this), y) : y; } }); }
    /* the browser's own sliders only listen along the glass */
    let r = null; const slide = e => { const b = r.getBoundingClientRect(), lo = +r.min || 0, hi = +(r.max || 100), st = +r.step || 1, t = 13, u = clamp((e.clientX - b.left - t) / Math.max(1, b.width - t * 2), 0, 1), v = String(+(lo + Math.round(u * (hi - lo) / st) * st).toFixed(4)); if (v !== r.value) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); } };
    addEventListener('touchstart', e => { if (S.on && e.target.matches?.('input[type=range]')) e.preventDefault(); }, { capture: true, passive: false }); addEventListener('pointerdown', e => { if (S.on && e.target.matches?.('input[type=range]')) { r = e.target; slide(e); } }, true); addEventListener('pointermove', e => { if (r && S.on) slide(e); }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (r) r.dispatchEvent(new Event('change', { bubbles: true })); r = null; }, true);
    /* where things are */
    const box = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { const r = box.call(this); return S.on ? S.dir > 0 ? new DOMRect(r.top, S.w - r.right, r.height, r.width) : new DOMRect(S.h - r.bottom, r.left, r.height, r.width) : r; };
    const at = Document.prototype.elementFromPoint, all = Document.prototype.elementsFromPoint, back = (x, y) => S.dir > 0 ? [S.w - y, x] : [y, S.h - x]; this.under = (x, y) => all.call(document, x, y); document.elementFromPoint = (x, y) => at.apply(document, S.on ? back(x, y) : [x, y]); document.elementsFromPoint = (x, y) => all.apply(document, S.on ? back(x, y) : [x, y]);
  },
  native(on) { try { if (on) { if (!isIOS && App.on) screen.orientation?.lock?.('landscape')?.catch?.(() => { }); } else if (!isIOS) screen.orientation?.unlock?.(); } catch (e) { } },
  set(v, quiet) { this.told = 1; Store.dev.side = v ? 1 : 0; if (v) Store.dev.sideD = this.W() > this.H() ? this.held() || this.last || 1 : Store.dev.sideD || 1; Store.save(); this.native(v); this.fit(); this.mark(); if (!quiet) UI.toast(v ? 'Locked sideways' : 'Unlocked. The picture turns with your phone', null, null, v ? 'lock' : 'unlock'); },
  turn() { Store.dev.sideD = -(Store.dev.sideD || 1); Store.save(); this.fit(); },
  mark() { const b = $('.dk-lock'); if (b) { const v = this.locked; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v ? 'true' : 'false'); b.replaceChildren(icon(v ? 'lock' : 'unlock', 22), el('span', v ? 'Locked' : 'Lock')); } },
};
Object.assign(IC, { lock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>', unlock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7a4 4 0 0 1 7.600-1.700"/>' });
{
  const hm = UI.home.bind(UI); UI.home = function () { hm(); const d = $('#ui .dock'); if (!d || !Side.can || TV.on) return; d.append(el('button.dk.dk-lock', { 'data-f': 1, 'aria-label': 'Keep the picture sideways', onclick: () => { AU.play('click'); Side.set(!Side.locked); } })); Side.mark(); Side.fit(); };
  const ps = UI.pause.bind(UI); UI.pause = function (who) { const p = this.paused; ps(who); const c = $('#sheet.pause .col'); if (p || !c || !Side.can || TV.on || !Side.locked && Side.H() > Side.W()) return; const b = el('button.btn.wide', { 'data-f': 1, onclick: () => { AU.play('click'); Side.set(!Side.locked, 1); b.textContent = t(); } }), t = () => Side.locked ? 'Unlock turning' : 'Lock sideways'; b.textContent = t(); c.children[1].before(b); };
  const st = UI.sheetSettings.bind(UI); UI.sheetSettings = function (back) {
    st(back); const h = [...document.querySelectorAll('#sheet h3')].find(q => q.textContent === 'This device'); if (!h || !Side.can || TV.on) return; const f = el('button.btn.sm', { 'data-f': 1, hidden: !Side.on, onclick: () => { AU.play('click'); Side.turn(); } }, 'Turn it over');
    h.after(this.row('Keep it sideways', el('div.btnrow', f, this.tog(Side.locked, v => { Side.set(v, 1); f.hidden = !Side.on; }, 'Keep it sideways')), 'The picture stays put when the phone tilts'));
  };
  const go = () => Side.fit(); addEventListener('resize', go); addEventListener('orientationchange', go);
  /* the first time a phone is turned sideways, say that it can be kept that way; and when it opens locked, offer the way out */
  setInterval(() => { go(); if (!Side.can || UI.playing || $('#sheet') || !['start', 'home'].includes(UI.scr) || TV.on || UI.mode === 'phone') return; if (Side.on && !Side.told) { Side.told = 1; UI.toast('Locked sideways', 'Unlock', () => Side.set(0), 'lock'); } else if (!Side.locked && Side.W() > Side.H() && !Store.dev.sideTip && Store.me) { Store.dev.sideTip = 1; Store.save(); UI.toast('Keep it sideways, even when the phone tilts?', 'Lock', () => Side.set(1), 'lock'); } }, 300);
  /* already locked: turned before the first picture is drawn */
  const th = UI.theme.bind(UI); UI.theme = function () { th(); if (!Side.locked) return; Side.native(true); Side.fit(); };
}
