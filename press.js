'use strict';
/* ---------- buttons that forgive ----------
   A thumb is wide, it slides, and it often lands a little beside what it meant. Browsers drop such presses without a word. Here a press on any button of the menus counts if the finger comes up near where it went down, a near miss goes to the closest button, and every button answers at once by sinking a little. */
const Press = {
  SEL: 'button,a[href],input,select,textarea,label,summary,[role=button],[role=option],[role=switch],[role=slider]', cur: null, clicked: 0, own: -1e9, pass: 0,
  usable(b) { if (b.disabled || b.closest('[hidden],[inert]')) return false; const c = getComputedStyle(b); return c.visibility !== 'hidden' && c.pointerEvents !== 'none' && +c.opacity > .05; },
  /* the closest button to a point, if it is close enough and nothing lies over it */
  near(x, y, max) {
    let best = null, bd = max; const root = $('#sheet') || document; for (const b of root.querySelectorAll('button,a[href]')) { if (b.classList.contains('dio')) continue; const r = b.getBoundingClientRect(); if (r.width < 4 || r.left > x + max || r.right < x - max || r.top > y + max || r.bottom < y - max) continue; const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d >= bd || !this.usable(b)) continue; const e = document.elementFromPoint(clamp(x, r.left + 3, r.right - 3), clamp(y, r.top + 3, r.bottom - 3)); if (!e || !(b === e || b.contains(e))) continue; best = b; bd = d; } return best;
  },
  scroll(b) { let n = 0; for (let e = b; e; e = e.parentElement) n += e.scrollTop + e.scrollLeft; return n; },
  down(e) {
    this.lift(); if (e.touches.length > 1) return; const q = e.changedTouches[0], t = e.target; if (!t?.closest || t.closest('[data-z],[data-b],[data-raw],canvas:not(#gl)')) return; let b = t.closest(this.SEL), miss = 0; if (b?.matches('input,select,textarea,label')) return;
    /* buttons that act the moment they are touched must not act again */ for (let n = t; n && n !== document; n = n.parentNode) if (n.ontouchstart) return;
    if (!b || b.classList.contains('dio')) { b = this.near(q.clientX, q.clientY, UI.scr === 'game' && !$('#sheet') ? 10 : 18); miss = 1; } if (!b) return; this.cur = { b, miss, x: q.clientX, y: q.clientY, t: performance.now(), at: e.timeStamp, s: this.scroll(b), id: q.identifier }; b.classList.add('down');
  },
  /* the finger may slide, but not go off scrolling or somewhere else */
  gone(e) { const c = this.cur, q = [...e.changedTouches].find(q => q.identifier === c.id); return q && (Math.hypot(q.clientX - c.x, q.clientY - c.y) > (c.miss ? 16 : 34) || Math.abs(this.scroll(c.b) - c.s) > 5); },
  move(e) { if (this.cur && this.gone(e)) this.lift(); },
  up(e) {
    const c = this.cur; if (!c || ![...e.changedTouches].some(q => q.identifier === c.id)) return; const no = this.gone(e) || !c.b.isConnected || /* by the clock of the finger, not of a busy phone */ e.timeStamp - c.at > 3000; this.lift(1); if (no) return;
    if (c.miss) { this.own = performance.now(); setTimeout(() => this.fire(c.b), 0); } /* the browser's own click comes first, if it is coming at all */ else setTimeout(() => { if (this.clicked < c.t) this.fire(c.b); }, 70);
  },
  fire(b) { if (!b.isConnected || !this.usable(b)) return; this.own = performance.now(); this.pass = 1; try { b.click(); } finally { this.pass = 0; } },
  lift(soon) { const c = this.cur; if (!c) return; this.cur = null; if (soon) setTimeout(() => c.b.classList.remove('down'), 90); else c.b.classList.remove('down'); },
};
{
  /* touches, not pointers: a finger that slides a little keeps its touch, while the pointer is taken away for a scroll that never comes */
  const O = { capture: true, passive: true }; addEventListener('touchstart', e => Press.down(e), O); addEventListener('touchmove', e => Press.move(e), O); addEventListener('touchend', e => Press.up(e), O); addEventListener('touchcancel', () => Press.lift(), O);
  /* a press never counts twice, and a near miss does not also press what lay under the finger */
  addEventListener('click', e => { const now = performance.now(); if (!Press.pass && e.isTrusted && now - Press.own < 420) { e.stopPropagation(); e.preventDefault(); return; } Press.clicked = now; }, { capture: true });
}
