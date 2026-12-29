'use strict';
/* ---------- reading a phone's movement ----------
   Keeps three directions, all as seen from the phone: which way is up, which way the television is, and which way is right.
   Everything a swing means (left, up, forward, how hard) is measured against those, so it does not matter how the phone is held.
   Numbers: turning in degrees a second about the phone's own x, y and z; pushing in meters a second squared. */
class Sense {
  constructor() { this.map = 0; this.asg = 1; this.e = [0, 0]; this.en = 0; this.sn = 0; this.ref = 1000; this.sens = 1; this.want = ''; this.onswing = null; this.reset(); }
  reset() { this.u = [0, 0, 1]; this.f = [0, 1, 0]; this.r = [1, 0, 0]; this.w = [0, 0, 0]; this.wp = [0, 0, 0]; this.bias = [0, 0, 0]; this.still = 0; this.first = 1; this.fok = 0; this.lost = 0; this.yaw = 0; this.vw = [0, 0, 0]; this.am = 0; this.hist = []; this.st = 0; this.cool = 0; this.lastT = -1e9; this.lastPk = 0; this.lastN = [0, 0, 0]; this.pr = null; this.ps = 0; this.tip = 0; }
  /* the phone's idea of "towards the television" while it is held quietly: where it points, or, held upright, where its back faces */
  aim(near) { const flat = v => { const k = V.sub(v, V.mul(this.u, V.dot(v, this.u))); return [k, V.len(k)]; }, [y, ly] = flat([0, 1, 0]), [z, lz] = flat([0, 0, -1]), C = []; if (ly > .3) C.push([V.mul(y, 1 / ly), ly > .6 ? 2 : 0]); if (lz > .3) C.push([V.mul(z, 1 / lz), 1]); if (!C.length) return null; return C.sort((a, b) => near ? V.dot(b[0], near) - V.dot(a[0], near) : b[1] - a[1])[0][0]; }
  center() { const c = this.aim(null); if (c) { this.f = c; this.fok = 1; this.lost = 0; } this.yaw = 0; this.side(); }
  side() { this.f = V.norm(V.sub(this.f, V.mul(this.u, V.dot(this.f, this.u)))); this.r = V.cross(this.f, this.u); }
  spin(v, a) { /* turn a direction that is fixed in the room into the phone's new view of it */ const l = V.len(a); if (l < 1e-7) return v; const k = V.mul(a, -1 / l), c = Math.cos(l), s = Math.sin(l); return V.add(V.add(V.mul(v, c), V.mul(V.cross(k, v), s)), V.mul(k, V.dot(k, v) * (1 - c))); }
  /* t in ms. ag: push including gravity, al: push without it (or null), rr: the browser's alpha, beta, gamma, ou: up according to the phone's own compass-and-gyro mix (or null) */
  read(t, dt, ag, al, rr, ou) {
    const D = Math.PI / 180, G = 9.81, g = V.mul(ag, this.asg), gl = V.len(g), n60 = dt * 60;
    /* a few phones report pushes the other way round. Their own idea of "up" settles it */
    if (ou && gl > 7 && gl < 13) { const c = V.dot(V.mul(g, 1 / gl), ou); this.sn = c < -.6 ? this.sn + 1 : Math.max(0, this.sn - 2); if (this.sn > 14) { this.asg *= -1; this.sn = 0; this.first = 1; return; } }
    /* browsers disagree about which number is which axis. Watch how "up" really moves and keep the reading that explains it */
    const A = [rr, [rr[1], rr[2], rr[0]]], seen = ou || (Math.abs(gl - G) < .9 ? V.mul(g, 1 / gl) : null);
    if (seen && this.pr && t - this.pt < 60) { const m = V.mul(V.sub(seen, this.pr), 1 / dt), s = Math.hypot(...rr); if (s > 25 && s < (ou ? 700 : 260)) { for (let k = 0; k < 2; k++) this.e[k] = this.e[k] * .97 + V.len(V.sub(m, V.cross(this.pr, V.mul(A[k], D)))) / (s * D) * .03; if (++this.en > 30 && this.e[1 - this.map] < this.e[this.map] * .55) { this.map = 1 - this.map; this.en = 0; this.bias = [0, 0, 0]; this.onmap?.(this.map); } } } this.pr = seen; this.pt = t;
    let w = V.sub(A[this.map], this.bias); if (this.first) { this.first = 0; if (gl > 3) this.u = V.mul(g, 1 / gl); this.wp = w; const c = this.aim(null); if (c) this.f = c; this.side(); }
    /* resting: learn the sensor's drift */ const sp = V.len(w), calm = sp < 14 && Math.abs(gl - G) < .7; if (sp < 4 && Math.abs(gl - G) < .4) { if ((this.still += dt) > .5) this.bias = V.add(this.bias, V.mul(w, .025 * n60)); } else this.still = 0;
    const a = V.mul(V.add(w, this.wp), .5 * dt * D); this.wp = w; this.w = w; this.u = this.spin(this.u, a); this.f = this.spin(this.f, a);
    if (ou && V.dot(ou, this.u) > .2) this.u = V.lerp(this.u, ou, Math.min(1, .3 * n60)); else if (gl > 3) { const tr = Math.exp(-(((gl - G) / 1.5) ** 2)); this.u = V.lerp(this.u, V.mul(g, 1 / gl), Math.min(1, (calm ? .16 : .045 * tr) * n60)); } this.u = V.norm(this.u); this.side();
    if (calm) { this.ct = (this.ct || 0) + dt; if (this.ct > .28) { const c = this.aim(this.fok ? this.f : null), k = c ? V.dot(c, this.f) : 0; if (!this.fok && c) { this.f = c; this.fok = 1; } else if (k > .55) { this.f = V.lerp(this.f, c, .02 * n60); this.lost = 0; } else if (c && (this.lost += dt) > 2.6) { this.f = this.aim(null) || c; this.lost = 0; } this.side(); } } else this.ct = 0;
    const yr = V.dot(w, this.u); this.yaw += yr * dt; this.yr = yr;
    /* pointing: up and down is measured across the way the phone points, and across the screen when it is held upright */ const k = smooth(.7, .95, Math.abs(this.u[1])), c = V.cross([0, 1, 0], this.u), xs = V.sub([1, 0, 0], V.mul(this.u, this.u[0])); this.pr2 = V.dot(w, V.norm(V.add(V.mul(c, 1 - k), V.mul(xs, k + .001))));
    /* the push without gravity, as right, up and forward */ const L = al ? V.mul(al, this.asg) : V.sub(g, V.mul(this.u, G)), aw = [V.dot(L, this.r), V.dot(L, this.u), V.dot(L, this.f)], dk = Math.exp(-dt / .2); this.vw = this.vw.map((q, i) => (Math.abs(aw[i]) < .25 && calm ? q * .7 : q * dk) + aw[i] * dt); this.aw = aw;
    this.swings(t, dt, w, D); if (this.want === 'box' || this.want === 'blade') this.pushes(t, dt);
  }
  /* turning swings: rackets, blades, clubs, wrists */
  swings(t, dt, w, D) {
    const tip = Math.hypot(w[0], w[2]), v = [-w[2] * D, 0, w[0] * D], vr = V.dot(v, this.r), vu = V.dot(v, this.u), vf = V.dot(v, this.f), vl = V.len(v) || 1; this.hist.push([t, tip, w[1], vu / vl, vr / vl, this.yaw, vf / vl, dt]); if (this.hist.length > 150) this.hist.shift(); const was = this.tip; this.tip = tip;
    const on = Math.max(170, this.ref * .2), need = Math.max(250, this.ref * (this.want === 'blade' ? .46 : .42)) / Math.sqrt(this.sens), q = this.q; if (!this.st) { if (tip > on && t > this.cool) { this.st = 1; this.q = { t0: t, pk: tip, tp: t, s: [0, 0, 0], tw: 0, sm: 0, done: 0 }; this.q.s = [vr * tip * dt, vu * tip * dt, vf * tip * dt]; } return; }
    const dot = vr * q.s[0] + vu * q.s[1] + vf * q.s[2]; if (dot < 0 && tip < q.pk * .8 && V.len(q.s) > 0 || q.done && tip < q.pk * .3) { /* it changed direction, as when a wind-up turns into the real swing */ if (tip < on) { this.near(q, t); this.st = 0; return; } this.near(q, t); Object.assign(q, { t0: t, pk: tip, tp: t, s: [0, 0, 0], tw: 0, sm: 0, done: 0 }); }
    if (tip < on * .6) { this.near(q, t); this.st = 0; return; } if (q.done) return; if (tip > q.pk) { q.pk = tip; q.tp = t; } const h = tip * dt; q.s[0] += vr * h; q.s[1] += vu * h; q.s[2] += vf * h; q.tw += w[1] * dt;
    /* speak up as it reaches full speed, not after. A wind-up travels away from the television and the real swing travels towards it, so going away has to be much faster to count */
    const sl = (tip - was) / dt; q.sm = Math.max(q.sm, sl); const back = this.fok ? smooth(-.12, -.34, q.s[2] / (V.len(q.s) || 1)) : 0; if (tip < need * (1 + .75 * back) || t - q.t0 < 28 || sl > q.sm * .3) return; const gap = t - this.lastT; if (gap < 750 && q.pk < this.lastPk * (gap < 260 ? .95 : .62) || t < this.cool) { q.done = 1; return; } const pk = q.pk + Math.max(0, sl) * .018;
    q.done = 1; this.lastT = t; this.lastPk = q.pk; this.cool = t + 110; const S = q.s, l3 = V.len(S) || 1, l2 = Math.hypot(S[0], S[1]) || 1, l = this.want === 'racket' || this.want === 'box' ? l3 : l2; if (this.want === 'box' && t - this.pushT < 420) return; const p = this.power(pk); this.ref = clamp(this.ref + (pk - this.ref) * (pk > this.ref ? .12 : .04), 480, 1800); this.onswing?.({ p, d: clamp(S[0] / l, -1, 1), v: clamp(S[1] / l, -1, 1), c: clamp(q.tw / 60, -1, 1), pk, t });
  }
  /* someone who swings gently: movements that almost counted, with nothing bigger after them, bring the bar down */
  near(q, t) { if (q.done || q.pk < this.ref * .24 || this.fok && q.s[2] < 0) return; if (t - (this.nt || -1e9) > 700) { this.nt = t; this.ref = clamp(this.ref * .93, 480, 1800); } }
  /* which way the arm really travelled at its fastest, -1 left to 1 right. A person's own habit of swinging a little across is learned and taken out */
  path(at) { const H = this.hist.filter(h => Math.abs(h[0] - at) < 60); if (!H.length) return 0; const a = H.reduce((s, h) => s + h[4] * h[1], 0) / H.reduce((s, h) => s + h[1], 1e-6), o = this.off ??= 0; this.off = clamp(o + (a - o) * (this.offN = (this.offN || 0) + 1) ** -.7 * .6, -.6, .6); return clamp((a - (this.offN < 2 ? a * .5 : o)) * 1.7, -1, 1); }
  /* a golf stroke since t0: split into back and forward at each pause or turn, ignoring small wobbles. Only the last, forward part counts. go: it has just passed the ball */
  stroke(t0, now, putt) {
    const L = []; let c = null; for (const h of this.hist) { if (h[0] < t0) continue; const tip = h[1], v = [h[4], h[3], h[6]], lo = putt ? 5 : 45; if (c && (tip < c.pk * .2 || tip < lo || c.s[0] * v[0] + c.s[1] * v[1] + c.s[2] * v[2] < 0 && tip < c.pk * .5)) c = null; if (tip < lo) continue; if (!c) L.push(c = { pk: 0, at: h[0], a: 0, s: [0, 0, 0], ro: 0, n: 0 }); c.a += tip * h[7]; for (let k = 0; k < 3; k++) c.s[k] += v[k] * tip * h[7]; c.ro += h[2]; c.n++; if (tip > c.pk) { c.pk = tip; c.at = h[0]; } c.end = h[0]; c.tip = tip; }
    const B = L.filter(q => q.a > (putt ? 2.5 : 18)), f = B[B.length - 1], b = B[B.length - 2]; if (!f) return null; const turn = b && f.s[0] * b.s[0] + f.s[1] * b.s[1] + f.s[2] * b.s[2] < 0; return { pk: f.pk, at: f.at, ro: f.ro / f.n, go: !!turn && f.a > b.a * .3 && f.pk > (putt ? 16 : 190) && (f.tip < f.pk * .8 || now - f.end > 30) && now - f.at > 25 };
  }
  power(pk) { return clamp((.1 + .9 * (pk - this.ref * .3) / (this.ref * .95)) * this.sens, .08, 1); }
  /* straight pushes: jabs, hooks, uppercuts, and a thrust with a blade. These hardly turn the phone, so they are read from how fast the hand is moving */
  pushes(t, dt) {
    const v = this.vw, s = V.len(v), box = this.want === 'box', q = this.p1; if (!q) { if (s > .45 && V.len(this.aw) > 6) this.p1 = { s, t0: t, am: 0 }; return; } if (s < .3 || t - q.t0 > 520) { this.p1 = null; return; } const n = V.mul(v, 1 / s), a = V.dot(this.aw, n); q.am = Math.max(q.am, a); if (q.done || s < (box ? .95 : 1.15) || a > q.am * .4) return;
    q.done = 1; const gap = t - (this.pushT ?? -1e9); if (gap < 520 && (V.dot(n, this.lastN) < -.2 || s < this.lastS * .8) || gap < 170 || t - this.lastT < 260 && !box) return; if (!box && (n[2] < .72 || this.hist.slice(-9).some(h => h[1] > Math.max(300, this.ref * .42)))) return; if (box && n[2] < -.45) return;
    this.pushT = t; this.lastN = n; this.lastS = s; this.lastT = t; this.lastPk = 0; const p = clamp((s - .55) / 2.5 * this.sens, .12, 1); this.onswing?.({ p, d: box ? n[0] : 0, v: box ? n[1] : 0, c: 0, push: 1, t });
  }
}
