'use strict';
/* ---------- the room from the sofa ----------
   With the phone as the controller nobody can touch the picture on the television. So the ring can do on the home screen what a finger does: choose the panel, the globe, the clock, whatever is there. And in a game a photo of Wonton or Gracie counts as finding them. */
const Far = {
  /* what is there to be pressed, in points of the whole window: [x, y, half width, half height, what to do] */
  things() {
    const L = [], c = R.canvas.getBoundingClientRect(), v = Menu.v, box = (e, f) => { const b = e?.getBoundingClientRect(); if (b?.width) L.push([b.left + b.width / 2, b.top + b.height / 2, b.width / 2, b.height / 2, f]); }; box($('.brand b'), () => Eggs.letters($('.brand b'))); box($('#clk'), () => Parlor.clock()); if (!v || Lay.cur === 'grid') return L;
    const at = (p, w, h, room) => { if (room && Look.B?.room === undefined) return; const q = R.project(v, p); if (q) L.push([q[0] + c.left + R.il, q[1] + c.top + R.it, w, h, () => Parlor.tap(q[0], q[1], true)]); };
    if (!Wires.f) at(Wires.at, 16, 18); if (Parlor.wc.on) at(Parlor.wc.at, 16, 16); if (!Parlor.globe.f) at(Room3.gp, 20, 20, 1); for (const s of Parlor.spot || []) at([s[0], .28, s[1]], 12, 22);
    for (const q of Eggs.pets) { if (q.on === false || Eggs.on !== 'home') continue; const p = R.project(v, [q.p[0], q.p[1] + .18 * q.sc, q.p[2]]); if (p) L.push([p[0] + c.left + R.il, p[1] + c.top + R.it, 22, 16, () => Eggs.hello(q, { human: 1 })]); } return L;
  },
  /* Choose was pressed with the ring here. A ring is steered from across the room, so close is good enough */
  press(p, X, Y) {
    if (UI.scr !== 'home' || $('#sheet')) return false; const e = document.elementFromPoint(X, Y); if (!e || e.closest('button:not(.dio),[data-f],.tray')) return false; const m = Math.max(18, innerHeight * .03); let b = null, bd = 1e9; for (const q of this.things()) { const d = Math.hypot(Math.max(0, Math.abs(X - q[0]) - q[2]), Math.max(0, Math.abs(Y - q[1]) - q[3])); if (d < m && d < bd) { bd = d; b = q; } } if (b) { b[4](); return this.did(p, X, Y); }
    const c = R.canvas.getBoundingClientRect(), on = e.closest('.dio'); if (Menu.v && Lay.cur !== 'grid' && !e.closest('header') && Parlor.tap(X - c.left - R.il, Y - c.top - R.it, !!on)) return this.did(p, X, Y); /* the last thing may have just fallen off: one press too many must not open a game */ if (p.fx && R.time - p.fx[0] < 1.6 && Math.hypot(X - p.fx[1], Y - p.fx[2]) < 40) return this.did(p, X, Y); if (on) { on.click(); return true; } return false;
  },
  did(p, X, Y) { p.fx = [R.time, X, Y]; return true; },
  /* waving the ring quickly from side to side over a model shakes it */
  wave(p, X, Y) {
    const w = p.wv ||= { x: X, d: 0, n: 0, t: -9 }; if (R.time - w.t > .8) w.n = 0; const d = X - w.x; if (Math.sign(d) === w.d || !d) { w.x = X; return; } if (Math.abs(d) < innerWidth * .03) return; w.d = Math.sign(d); w.x = X; if (UI.scr !== 'home' || $('#sheet') || Lay.cur === 'grid' || !document.elementFromPoint(X, Y)?.closest('.dio')) { w.n = 0; return; } w.t = R.time; if (++w.n < 3) return; Parlor.tw = w.d * .12; AU.play('whoosh', 0, .3); if (w.n >= 9) { w.n = 0; Parlor.snow(); }
  },
  /* one phone's ring, every picture. True if a press was used up here */
  ring(p, X, Y, moved) { if (moved || p.b) { Eggs.by = p; if (Eggs.hs) Eggs.hs.q = R.time; } if (moved) this.wave(p, X, Y); },
  /* a photo was taken: whoever of the two is in it, and not just a dot in the distance, has been found */
  photo(pad) {
    if (UI.scr !== 'game' || UI.paused || !Eggs.on || UI.game instanceof Tutor) return; for (const q of Eggs.pets) if (q.on !== false && q.t > 1 && this.big(q) > .016) Eggs.hello(q, { pad: pad || Local.pad, human: 1 });
  },
  /* how large one of them is in the picture, as a part of its height. Nothing if they are not in it */
  big(q) { let k = 0; for (const v of R.seen || []) { const p = [q.p[0], q.p[1] + .18 * q.sc, q.p[2]], m = v.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < .05) continue; const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, y2 = (m[1] * p[0] + m[5] * (p[1] + .4 * q.sc) + m[9] * p[2] + m[13]) / w; if (Math.abs(x) < .98 && Math.abs(y) < .98) k = Math.max(k, Math.abs(y2 - y) / 2 * v.h / R.h); } return k; },
};
{ const s0 = UI.snap.bind(UI); UI.snap = function (pad) { const t = this.snapT; s0(pad); if (this.snapT !== t && this.mode !== 'phone') Far.photo(pad); }; addEventListener('pointerdown', e => { if (e.isTrusted) Eggs.by = null; }, { capture: true, passive: true }); }
