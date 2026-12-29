'use strict';
/* Every sound in the building. Nothing is a recording: each one is worked out here from the way the real thing rings,
   knocks, rolls or shouts, then kept as a short sample. */
const SR = 44100;
const DS = {
  a: s => new Float32Array(Math.max(1, s * SR | 0)),
  /* one ringing partial: pitch, level, seconds to fall silent, start */
  ring(o, f, v, d, t0 = 0, ph = 0) { const w = TAU * f / SR, r = Math.exp(-6.9 / (d * SR)), c = 2 * r * Math.cos(w), r2 = r * r; let i = t0 * SR | 0, y2 = v * Math.sin(ph), y1 = v * r * Math.sin(w + ph); const n = Math.min(o.length, i + d * SR * 1.35 | 0); if (i < n) o[i++] += y2; if (i < n) o[i++] += y1; for (; i < n; i++) { const y = c * y1 - r2 * y2; o[i] += y; y2 = y1; y1 = y; } return o; },
  bar(o, f, L, v = 1, t0 = 0) { for (const [k, a, d] of L) this.ring(o, f * k, a * v, d, t0); return o; },
  /* a thump whose pitch falls from f to f2 */
  thump(o, f, f2, d, v, t0 = 0, k = 5) { let p = 0; const i0 = t0 * SR | 0, n = Math.min(o.length - i0, d * SR | 0); for (let i = 0; i < n; i++) { const u = i / n; p += TAU * (f2 + (f - f2) * Math.exp(-u * k * 1.6)) / SR; o[i0 + i] += Math.sin(p) * v * Math.min(1, i / 40) * Math.exp(-u * k) * (1 - u); } return o; },
  /* two-pole filter over a whole array; f may slide to f2 */
  flt(x, ty, f, q = .7, f2 = 0) { let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const n = x.length, set = F => { const w = TAU * clamp(F, 20, SR * .45) / SR, s = Math.sin(w), c = Math.cos(w), al = s / (2 * q), a0 = 1 + al; if (ty === 'lp') { b1 = (1 - c) / a0; b0 = b2 = b1 / 2; } else if (ty === 'hp') { b1 = -(1 + c) / a0; b0 = b2 = -b1 / 2; } else { b0 = al / a0; b1 = 0; b2 = -b0; } a1 = -2 * c / a0; a2 = (1 - al) / a0; }; set(f); for (let i = 0; i < n; i++) { if (f2 && i % 48 === 0) set(f * Math.pow(f2 / f, i / n)); const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; },
  /* the same for a loop: going round twice leaves the end joined to the start */
  fltl(x, ...a) { const n = x.length, y = new Float32Array(n * 2); y.set(x); y.set(x, n); this.flt(y, ...a); x.set(y.subarray(n)); return x; },
  /* a puff of filtered noise: {t, d, a, v, ty, f, f2, q, c curve} */
  puff(o, p) { const n = p.d * SR | 0, x = new Float32Array(n), a = (p.a ?? .002) * SR, c = p.c ?? 5; for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; this.flt(x, p.ty || 'bp', p.f, p.q ?? .8, p.f2 || 0); const i0 = (p.t || 0) * SR | 0, m = Math.min(n, o.length - i0); for (let i = 0; i < m; i++) { const u = i / n; o[i0 + i] += x[i] * p.v * (i < a ? i / a : Math.exp(-(i - a) / n * c)) * (1 - u * u); } return o; },
  /* a noise swell shaped like a passing swing */
  sweep(o, p) { const n = p.d * SR | 0, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; this.flt(x, p.ty || 'bp', p.f, p.q || 1, p.f2); const i0 = (p.t || 0) * SR | 0; for (let i = 0; i < n && i0 + i < o.length; i++) { const u = i / n; o[i0 + i] += x[i] * p.v * Math.pow(Math.sin(PI * Math.pow(u, p.k || .8)), 2); } return o; },
  /* plucked string: a burst of noise going round a loop and losing its edge */
  pluck(o, f, d, br, v, t0 = 0, pos = .18) { const N = SR / f, dl = .5 - br * .42, L = Math.ceil(N - dl), fr = L - N + dl, b = new Float32Array(L + 2), r = Math.pow(.001, 1 / (f * d)); let lp = 0; for (let i = 0; i < L; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * br; b[i] = lp; } const ps = Math.max(1, pos * L | 0); const e = b.slice(); for (let i = 0; i < L; i++) b[i] = e[i] - e[(i + L - ps) % L] * .85; let k = 0, z = 0, pv = 0; const i0 = t0 * SR | 0; for (let i = i0; i < o.length; i++) { const s = b[k], nx = b[(k + 1) % L]; const w = s + (nx - s) * fr; const y = r * (w * (.5 + br * .42) + pv * (.5 - br * .42)); pv = w; b[k] = y; k = (k + 1) % L; z += (w - z) * .9; o[i] += z * v; } return o; },
  sat(o, k = 1.5) { const g = 1 / Math.tanh(k); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k) * g; return o; },
  norm(o, p = .9) { let m = 1e-6; for (let i = 0; i < o.length; i++) { const a = Math.abs(o[i]); if (a > m) m = a; } const g = p / m, F = Math.min(o.length, SR * .012 | 0); for (let i = 0; i < o.length; i++) o[i] *= g; for (let i = 0; i < F; i++) o[o.length - 1 - i] *= i / F; return o; },
  /* pitch path given as [time, hz] pairs, with a tone made of a few partials */
  voice(o, P, L, v, a = .01, r = .05, t0 = 0) { let p = 0, k = 0; const i0 = t0 * SR | 0, T = P[P.length - 1][0], n = Math.min(o.length - i0, T * SR | 0); for (let i = 0; i < n; i++) { const t = i / SR; while (k < P.length - 2 && t > P[k + 1][0]) k++; const [ta, fa] = P[k], [tb, fb] = P[k + 1], u = clamp((t - ta) / (tb - ta || 1), 0, 1); p += TAU * fa * Math.pow(fb / fa, u) / SR; let s = 0; for (let j = 0; j < L.length; j++) s += L[j] * Math.sin(p * (j + 1)); o[i0 + i] += s * v * Math.min(1, t / a, (T - t) / r); } return o; },
};
const any = L => L[Math.random() * L.length | 0], R3 = (a, b) => a + Math.random() * (b - a);

/* ---------- the things in the room ---------- [how many versions, length, painter(o, version)] */
const WOOD = [[1, 1, .085], [1.63, .7, .06], [2.71, .5, .04], [3.92, .28, .03]], METAL = [[1, 1, 1.1], [1.83, .7, .8], [2.76, .6, .6], [3.61, .4, .45], [5.4, .25, .3]], GLASS = [[1, 1, .3], [2.32, .6, .22], [4.25, .4, .13], [6.63, .2, .09]], BELL = [[.5, .25, 2.4], [1, 1, 2], [1.19, .4, 1.5], [1.56, .35, 1.2], [2, .5, 1.1], [2.66, .3, .8], [3.01, .22, .6], [4.1, .14, .4]];
const punch = (o, a, b, d, sl, v, br) => { DS.thump(o, a, b, d, 1, 0, 4.5); DS.puff(o, { d: .05, v: sl, ty: 'bp', f: br, q: .7, c: 6 }); DS.puff(o, { d: .1, v: v, ty: 'lp', f: 700, c: 6 }); };
const SMP = {
  /* menus */
  tap: [3, .12, o => { const f = R3(690, 760); DS.bar(o, f, [[1, .8, .045], [1.72, .5, .03], [2.9, .25, .018]]); DS.puff(o, { d: .012, v: .5, ty: 'lp', f: 3200 }); }],
  tick: [3, .07, o => { const f = R3(1450, 1650); DS.bar(o, f, [[1, .6, .025], [2.1, .3, .014]]); DS.puff(o, { d: .006, v: .3, ty: 'hp', f: 2500 }); }],
  tuck: [2, .16, o => { DS.bar(o, R3(300, 330), [[1, 1, .07], [1.6, .5, .05], [2.4, .2, .03]]); DS.puff(o, { d: .02, v: .35, ty: 'lp', f: 1800 }); }],
  shutter: [1, .34, o => { for (const [t, f, v] of [[0, 2100, 1], [.012, 1500, .7], [.11, 1750, .8], [.122, 1150, .7]]) { DS.puff(o, { t, d: .022, v, ty: 'bp', f, q: 1.2 }); DS.bar(o, f * .55, [[1, .35, .03], [2.3, .2, .02]], v, t); } DS.puff(o, { t: .13, d: .18, a: .02, v: .12, ty: 'bp', f: 900, f2: 1500, q: 3, c: 2 }); }],
  /* bowling */
  pin: [6, .3, (o, i) => { const f = [980, 1080, 1170, 1240, 1330, 1450][i]; DS.bar(o, f, WOOD); DS.bar(o, f * .41, [[1, .5, .07], [1.5, .3, .05]]); DS.puff(o, { d: .014, v: .9, ty: 'bp', f: 3400, q: .6 }); }],
  crack: [3, 1.15, o => { DS.thump(o, 150, 62, .24, 1.5); DS.puff(o, { d: .09, v: 1.4, ty: 'lp', f: 1500 }); for (let i = 0; i < 26; i++) { const t = i < 7 ? Math.random() * .035 : .03 + Math.pow(Math.random(), 1.7) * .62, v = (i < 7 ? 1 : .75 * Math.exp(-t * 2.6)) * R3(.5, 1), f = R3(860, 1650); DS.bar(o, f, WOOD, v * .55, t); DS.puff(o, { t, d: .012, v: v * .6, ty: 'bp', f: R3(2400, 4200), q: .7 }); } DS.sat(o, 1.3); }],
  laned: [2, .55, o => { DS.thump(o, 120, 58, .2, 1.3); DS.bar(o, 178, [[1, .7, .16], [1.52, .5, .12], [2.4, .3, .08]]); DS.puff(o, { d: .03, v: .7, ty: 'lp', f: 1400 }); DS.thump(o, 100, 60, .12, .4, .16); DS.puff(o, { t: .16, d: .02, v: .25, ty: 'lp', f: 1100 }); }],
  gutter: [2, 1.1, o => { DS.thump(o, 135, 66, .18, 1.1); DS.bar(o, 240, [[1, .7, .2], [1.41, .5, .16], [2.2, .3, .1]]); const x = DS.a(1); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (.6 + .4 * Math.sin(i / SR * TAU * 17)) * Math.exp(-i / SR * 2.6); DS.flt(x, 'bp', 310, 1.1); for (let i = 0; i < x.length; i++) o[i] += x[i] * 1.6; }],
  machine: [1, 1.3, o => { let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, e = Math.min(1, t * 7) * Math.min(1, (1.3 - t) * 5), f = 54 + 26 * Math.min(1, t * 2.4); p += f / SR; const s = p % 1; o[i] = ((s * 2 - 1) * .5 + Math.sin(TAU * p * 2) * .4 + Math.sin(TAU * p * 7) * .12) * e; } DS.flt(o, 'lp', 620, .8); DS.puff(o, { d: 1.2, a: .1, v: .3, ty: 'bp', f: 900, q: 1.5, c: 1.5 }); for (const t of [.03, .62, 1.12]) DS.bar(o, 520, [[1, .5, .07], [2.2, .35, .05], [3.7, .2, .03]], 1, t); }],
  clunk: [3, .3, o => { const f = R3(290, 340); DS.bar(o, f, [[1, .8, .1], [2.13, .5, .08], [3.4, .35, .06], [5.2, .2, .04]]); DS.thump(o, 130, 70, .1, .9); DS.puff(o, { d: .015, v: .7, ty: 'bp', f: 2300 }); }],
  /* bodies */
  slap: [4, .2, o => { punch(o, 175, 92, .09, 1.5, .8, R3(1500, 2100)); }],
  punch: [4, .3, o => { punch(o, 150, 62, .17, 1.5, 1.5, R3(900, 1300)); DS.sat(o, 1.6); }],
  smash: [3, .8, o => { punch(o, 160, 44, .3, 1.8, 2.2, R3(700, 950)); DS.thump(o, 72, 34, .5, 1.1, .01, 3.6); DS.puff(o, { t: .01, d: .4, v: .5, ty: 'lp', f: 900, f2: 200, c: 5 }); DS.sat(o, 2.1); }],
  glove: [4, .24, o => { DS.thump(o, 128, 74, .13, 1.1); DS.puff(o, { d: .055, v: 1.7, ty: 'lp', f: R3(1000, 1400), c: 5 }); DS.puff(o, { d: .02, v: .5, ty: 'bp', f: R3(1900, 2500), q: 1 }); }],
  gloveb: [3, .5, o => { DS.thump(o, 125, 50, .28, 1.5); DS.puff(o, { d: .09, v: 2.2, ty: 'lp', f: 1500, c: 5 }); DS.puff(o, { d: .03, v: .9, ty: 'bp', f: 2100, q: .9 }); DS.sat(o, 1.7); }],
  guard: [3, .18, o => { DS.thump(o, 210, 130, .07, .9); DS.puff(o, { d: .04, v: 1.1, ty: 'bp', f: R3(600, 850), q: .8 }); }],
  foam: [4, .2, o => { DS.bar(o, R3(205, 250), [[1, .9, .06], [2.05, .5, .045], [3.1, .2, .03]]); DS.puff(o, { d: .05, v: 1.1, ty: 'lp', f: 900 }); }],
  foamx: [3, .4, o => { DS.bar(o, 310, [[1, .9, .12], [1.94, .6, .09], [2.9, .35, .06]]); DS.bar(o, 235, [[1, .7, .1]], 1, .02); DS.puff(o, { d: .08, v: 1.1, ty: 'lp', f: 1500 }); DS.puff(o, { t: .05, d: .2, a: .05, v: .3, ty: 'bp', f: 800, f2: 400, q: 1, c: 3 }); }],
  foamh: [3, .32, o => { DS.thump(o, 150, 80, .14, 1); DS.puff(o, { d: .09, v: 1.8, ty: 'lp', f: 1050, c: 5 }); DS.bar(o, 190, [[1, .5, .07], [2, .3, .05]]); }],
  cloth: [4, .2, o => { DS.puff(o, { d: .15, a: .02, v: .8, ty: 'bp', f: R3(900, 1500), q: .6, c: 4 }); }],
  land: [4, .22, o => { DS.thump(o, 105, 60, .11, 1); DS.puff(o, { d: .08, v: .9, ty: 'lp', f: 620, c: 5 }); }],
  step: [6, .1, o => { DS.puff(o, { d: .035, v: 1, ty: 'lp', f: R3(600, 1100), c: 5 }); DS.puff(o, { t: R3(.02, .035), d: .025, v: .4, ty: 'bp', f: R3(1500, 2500), q: .7 }); DS.thump(o, 120, 80, .04, .5); }],
  whoosh: [5, .38, (o, i) => { DS.sweep(o, { d: .3 + i * .015, v: 1, f: 380 + i * 60, f2: 1500 + i * 160, q: 1.1, k: .62 }); DS.sweep(o, { t: .02, d: .26, v: .35, f: 2400, f2: 1100, q: .8 }); }],
  swipe: [4, .24, (o, i) => { DS.sweep(o, { d: .2, v: 1, f: 900 + i * 120, f2: 3400, q: 1.2, k: .55 }); }],
  leap: [4, .24, (o, i) => { const f = 250 + i * 16; DS.voice(o, [[0, f], [.05, f * 1.25], [.17, f * 2.05]], [1, .22, .1], .55, .008, .09); DS.puff(o, { d: .1, a: .01, v: .3, ty: 'bp', f: 1300, q: .7, c: 4 }); }],
  rubber: [4, .4, (o, i) => { const f = 420 + i * 70; DS.voice(o, [[0, f * 1.5], [.05, f], [.13, f * 1.7], [.3, f * .8]], [1, .5, .4, .25, .15], .5, .01, .12); for (let k = 0; k < o.length; k++) o[k] *= 1 + .35 * (Math.random() - .5); DS.flt(o, 'bp', f * 2.4, .8); }],
  shoe: [4, .22, (o, i) => { const f = 1700 + i * 210; DS.voice(o, [[0, f], [.04, f * 1.18], [.14, f * .93]], [1, .4, .3, .2], .5, .006, .05); for (let k = 0; k < o.length; k++) o[k] *= .5 + Math.random(); }],
  /* rackets and balls */
  racket: [4, .24, o => { DS.bar(o, R3(420, 460), [[1, .8, .06], [2.02, .55, .045], [3.2, .4, .03], [4.9, .2, .02]]); DS.thump(o, 215, 140, .06, .9); DS.puff(o, { d: .016, v: 1.1, ty: 'bp', f: 2700, q: .6 }); }],
  pock: [3, .36, o => { DS.bar(o, R3(350, 372), [[1, 1, .11], [2, .65, .08], [3.02, .45, .05], [4.7, .25, .03]]); DS.thump(o, 190, 96, .1, 1.3); DS.puff(o, { d: .022, v: 1.4, ty: 'bp', f: 3000, q: .6 }); DS.sat(o, 1.4); }],
  bounce: [4, .16, o => { DS.thump(o, R3(230, 255), 135, .07, 1); DS.puff(o, { d: .018, v: .7, ty: 'lp', f: 1500 }); }],
  cord: [2, .32, o => { DS.puff(o, { d: .2, v: 1, ty: 'bp', f: 520, q: .8, c: 5 }); DS.pluck(o, 98, .4, .25, .5); }],
  kick: [4, .26, o => { DS.thump(o, 165, 68, .13, 1.4); DS.puff(o, { d: .035, v: 1.3, ty: 'bp', f: R3(800, 1050), q: .7 }); DS.bar(o, 330, [[1, .25, .05]]); }],
  thud: [3, .22, o => { DS.thump(o, 200, 105, .09, 1); DS.puff(o, { d: .03, v: .8, ty: 'lp', f: 1000 }); }],
  post: [2, 1.3, o => { DS.bar(o, 498, [[1, .8, .8], [2.41, .6, .6], [3.9, .4, .4], [5.7, .25, .25]]); DS.thump(o, 170, 90, .1, 1.1); DS.puff(o, { d: .012, v: 1.1, ty: 'hp', f: 1800 }); }],
  dribble: [4, .3, o => { DS.thump(o, 120, 72, .12, 1.3); DS.bar(o, R3(455, 480), [[1, .3, .1], [1.98, .14, .06]]); DS.puff(o, { d: .02, v: .7, ty: 'lp', f: 1300 }); }],
  net: [3, .5, o => { DS.sweep(o, { d: .17, v: .8, f: 2600, f2: 5200, q: .7, ty: 'bp', k: .6 }); DS.sweep(o, { t: .09, d: .26, v: 1, f: 4300, f2: 1900, q: .7, k: .5 }); for (let i = 0; i < 16; i++) DS.puff(o, { t: .05 + Math.random() * .28, d: .012, v: .5, ty: 'hp', f: 3000 }); }],
  rim: [3, .75, o => { DS.bar(o, R3(395, 430), [[1, .8, .34], [1.6, .7, .28], [2.72, .5, .2], [4.3, .3, .12]]); DS.thump(o, 150, 90, .06, .7); DS.puff(o, { d: .01, v: .7, ty: 'hp', f: 1700 }); for (const t of [.045, .1]) DS.bar(o, 1220, [[1, .2, .05]], 1, t); }],
  board: [3, .45, o => { DS.bar(o, 232, [[1, 1, .16], [1.7, .7, .13], [2.62, .5, .1], [4, .25, .06]]); DS.thump(o, 140, 80, .1, .9); DS.puff(o, { d: .015, v: .7, ty: 'lp', f: 2200 }); }],
  crate: [3, .4, o => { DS.bar(o, R3(205, 235), [[1, 1, .1], [1.74, .7, .08], [2.7, .5, .06], [3.7, .3, .05]]); DS.thump(o, 120, 66, .12, 1.1); DS.puff(o, { d: .04, v: .8, ty: 'lp', f: 1500 }); }],
  drive: [2, .5, o => { DS.puff(o, { d: .008, v: 1.8, ty: 'hp', f: 2800 }); DS.bar(o, 2950, [[1, .55, .14], [1.61, .4, .1], [2.3, .2, .06]]); DS.bar(o, 1180, [[1, .5, .04]]); DS.thump(o, 210, 100, .07, 1.2); DS.sweep(o, { t: .02, d: .3, v: .25, f: 1500, f2: 700, q: .8, k: .4 }); }],
  iron: [3, .36, o => { DS.puff(o, { d: .01, v: 1.4, ty: 'bp', f: 3600, q: .7 }); DS.bar(o, 1900, [[1, .4, .06], [1.7, .2, .04]]); DS.puff(o, { t: .008, d: .14, v: 1, ty: 'bp', f: 700, q: .6, c: 5 }); DS.thump(o, 150, 80, .08, .9); }],
  putt: [3, .14, o => { DS.bar(o, R3(1250, 1380), [[1, .8, .035], [1.9, .5, .025], [3.1, .2, .015]]); DS.puff(o, { d: .007, v: .5, ty: 'bp', f: 2600 }); }],
  turf: [3, .2, o => { DS.thump(o, 140, 78, .07, 1); DS.puff(o, { d: .1, v: .9, ty: 'bp', f: 900, q: .5, c: 6 }); }],
  sand: [3, .45, o => { for (let i = 0; i < 34; i++) DS.puff(o, { t: Math.pow(Math.random(), 2) * .3, d: .03, v: R3(.3, 1), ty: 'bp', f: R3(1400, 4200), q: .7 }); DS.puff(o, { d: .2, v: .9, ty: 'bp', f: 1300, q: .5, c: 4 }); }],
  flag: [2, .7, o => { DS.bar(o, 1480, [[1, .7, .4], [2.76, .5, .25], [5.4, .25, .12]]); DS.puff(o, { d: .006, v: .6, ty: 'hp', f: 3000 }); }],
  cup: [2, .7, o => { let t = 0, v = 1, g = .13; for (let i = 0; i < 9; i++) { DS.bar(o, R3(560, 700), [[1, .8, .05], [1.86, .5, .04], [2.9, .3, .025]], v, t); DS.puff(o, { t, d: .008, v: v * .5, ty: 'bp', f: 2600 }); t += g; g *= .72; v *= .8; } }],
  /* blades, bells, glass */
  clash: [3, 1, o => { DS.bar(o, R3(1180, 1330), [[1, .6, .5], [1.47, .7, .6], [2.09, .5, .4], [2.56, .55, .35], [3.42, .35, .25], [4.9, .2, .15]]); DS.puff(o, { d: .02, v: 1.3, ty: 'hp', f: 2600 }); DS.thump(o, 230, 120, .05, .6); }],
  bell: [1, 2.6, o => { DS.bar(o, 620, BELL); DS.puff(o, { d: .008, v: .5, ty: 'hp', f: 2500 }); }],
  ringbell: [1, 2.6, o => { for (const t of [0, .27, .54]) { DS.bar(o, 1010, [[1, 1, 1.2], [1.51, .5, .9], [2.03, .6, .8], [2.74, .4, .5], [3.6, .2, .3]], 1, t); DS.puff(o, { t, d: .006, v: .8, ty: 'hp', f: 2500 }); } }],
  glass: [3, 1, o => { DS.puff(o, { d: .05, v: 1.1, ty: 'hp', f: 3000, c: 5 }); for (let i = 0; i < 26; i++) { const t = i < 5 ? 0 : Math.pow(Math.random(), 1.6) * .55; DS.bar(o, R3(1500, 5200), GLASS, R3(.15, .5) * Math.exp(-t * 2), t); } }],
  crash: [3, .9, o => { DS.thump(o, 150, 60, .2, 1.3); DS.puff(o, { d: .28, v: 1.4, ty: 'lp', f: 2600, f2: 500, c: 5 }); for (let i = 0; i < 12; i++) DS.bar(o, R3(320, 1900), METAL.map(m => [m[0], m[1], m[2] * .2]), R3(.1, .35), Math.random() * .16); for (let i = 0; i < 9; i++) DS.bar(o, R3(700, 1500), WOOD, R3(.1, .3), .1 + Math.random() * .4); DS.sat(o, 1.6); }],
  bump: [3, .26, o => { DS.thump(o, 175, 82, .13, 1.2); DS.bar(o, 260, [[1, .4, .08], [1.8, .25, .06]]); DS.puff(o, { d: .03, v: .7, ty: 'lp', f: 1300 }); }],
  boom: [3, 1.7, o => { DS.thump(o, 95, 30, .8, 1.6, 0, 3.4); DS.puff(o, { d: 1.5, v: 1.9, ty: 'lp', f: 1500, f2: 110, q: .6, c: 4.4 }); DS.puff(o, { d: .05, v: 1.3, ty: 'bp', f: 1500, q: .5 }); for (let i = 0; i < 18; i++) DS.puff(o, { t: .08 + Math.random() * .8, d: .03, v: .22, ty: 'bp', f: R3(500, 2000) }); DS.sat(o, 2); }],
  thunder: [2, 3, o => { DS.puff(o, { d: 2.8, a: .04, v: 2, ty: 'lp', f: 320, f2: 60, q: .7, c: 3 }); for (let i = 0; i < 8; i++) DS.puff(o, { t: Math.random() * 1.2, d: .7, a: .08, v: .7, ty: 'lp', f: R3(120, 260), c: 4 }); DS.sat(o, 1.4); }],
  /* play things */
  pop: [4, .16, (o, i) => { const f = 480 + i * 55; DS.voice(o, [[0, f], [.045, f * 2.3], [.09, f * 2.6]], [1, .2], .8, .002, .05); DS.puff(o, { d: .01, v: .7, ty: 'bp', f: 2300 }); }],
  bubble: [3, .5, o => { for (let i = 0; i < 6; i++) { const f = R3(380, 760), t = i * .06 + Math.random() * .03; DS.voice(o, [[0, f], [.07, f * 1.9]], [1, .1], .45, .006, .04, t); } }],
  splash: [3, 1.2, o => { DS.puff(o, { d: .5, a: .012, v: 1.3, ty: 'bp', f: 1500, f2: 500, q: .4, c: 4 }); DS.puff(o, { t: .08, d: .8, a: .06, v: .8, ty: 'hp', f: 2300, c: 5 }); DS.thump(o, 170, 60, .2, .9); for (let i = 0; i < 12; i++) { const f = R3(400, 1200); DS.voice(o, [[0, f], [.05, f * 1.7]], [1], .2, .005, .03, .12 + Math.random() * .7); } }],
  paper: [5, .2, o => { for (let i = 0; i < 9; i++) DS.puff(o, { t: Math.random() * .1, d: R3(.012, .04), v: R3(.3, 1), ty: 'bp', f: R3(1800, 5200), q: .9 }); DS.puff(o, { d: .12, a: .02, v: .4, ty: 'bp', f: 3000, q: .5, c: 4 }); }],
  slide: [1, .85, o => { DS.voice(o, [[0, 1350], [.2, 1150], [.45, 820], [.8, 330]], [1, .12, .05], .6, .02, .12); for (let i = 0; i < o.length; i++) o[i] *= 1 + .12 * Math.sin(i / SR * TAU * 7); }],
  whistle: [2, .52, (o, k) => { const T = k ? .5 : .4; for (let i = 0; i < T * SR; i++) { const t = i / SR, tr = .5 + .5 * Math.sin(TAU * 31 * t + Math.sin(TAU * 7 * t)), e = Math.min(1, t / .012, (T - t) / .04); o[i] = (Math.sin(TAU * 2080 * t + 1.1 * Math.sin(TAU * 31 * t)) * (.45 + .55 * tr) + Math.sin(TAU * 2380 * t) * .55 * (1 - tr * .6) + (Math.random() - .5) * .5) * e; } DS.flt(o, 'bp', 2250, .9); }],
  buzzer: [1, 1.25, o => { let a = 0, b = 0, c = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; a = (a + 183 / SR) % 1; b = (b + 231 / SR) % 1; c = (c + 92 / SR) % 1; o[i] = (Math.tanh((a * 2 - 1) * 2.5) + Math.tanh((b * 2 - 1) * 2.5) * .8 + (c * 2 - 1) * .5) * Math.min(1, t / .01, Math.max(0, (1.2 - t) / .06)); } DS.flt(o, 'lp', 2100, 1); }],
  horn: [1, 1.7, o => { const f = [146.8, 185, 220]; const p = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < o.length; i++) { const t = i / SR, e = Math.min(1, t / .09) * Math.min(1, Math.max(0, (1.65 - t) / .3)); let s = 0; for (let k = 0; k < 6; k++) { p[k] = (p[k] + f[k % 3] * (k > 2 ? 1.004 : .998) / SR) % 1; s += p[k] * 2 - 1; } o[i] = s * e / 4; } DS.flt(o, 'lp', 1250, .9); DS.flt(o, 'lp', 2200, .7); }],
  gong: [1, 3.2, o => { for (let i = 0; i < 26; i++) DS.ring(o, 92 * Math.pow(1 + i, .92) * R3(.97, 1.03), .5 / Math.sqrt(1 + i), R3(1.2, 3.1), i > 6 ? .03 : 0); DS.puff(o, { d: .05, v: .6, ty: 'lp', f: 900 }); }],
  /* energy */
  boost: [2, 1.15, o => { DS.puff(o, { d: 1.05, a: .04, v: 1.7, ty: 'lp', f: 900, f2: 3200, q: .7, c: 2.6 }); DS.puff(o, { d: .9, a: .02, v: .9, ty: 'bp', f: 260, f2: 420, q: 1, c: 2.4 }); DS.voice(o, [[0, 210], [.3, 520], [1, 640]], [1, .5, .33, .25, .2], .16, .03, .5); DS.sat(o, 1.5); }],
  zap: [4, .24, (o, i) => { let p = 0, m = 0; const f0 = 1500 + i * 130; for (let k = 0; k < o.length; k++) { const u = k / o.length, f = 260 + f0 * Math.exp(-u * 6); m += TAU * f * 1.51 / SR; p += TAU * f / SR; o[k] = Math.sin(p + 1.8 * (1 - u) * Math.sin(m)) * Math.exp(-u * 4.2) * Math.min(1, k / 30); } DS.puff(o, { d: .02, v: .5, ty: 'hp', f: 2800 }); }],
  zapb: [3, .5, (o, i) => { let p = 0, m = 0; for (let k = 0; k < o.length; k++) { const u = k / o.length, f = 92 + (820 + i * 80) * Math.exp(-u * 9); m += TAU * f * .5 / SR; p += TAU * f / SR; o[k] = Math.sin(p + 2.8 * (1 - u) * Math.sin(m)) * Math.exp(-u * 4.5) * Math.min(1, k / 40); } DS.puff(o, { d: .14, v: 1.1, ty: 'bp', f: 1400, f2: 400, q: .6 }); DS.thump(o, 120, 48, .2, .8); DS.sat(o, 1.6); }],
  charge: [1, .5, o => { DS.voice(o, [[0, 520], [.3, 880], [.45, 900]], [1, .4, .3, .2, .12], .4, .02, .2); for (let i = 0; i < o.length; i++) o[i] *= .7 + .3 * Math.sin(i / SR * TAU * 46); }],
  rise: [1, 1.1, o => { DS.sweep(o, { d: 1.05, v: 1, f: 500, f2: 6500, q: .7, k: 1.9 }); }],
  /* drum kit */
  dk: [2, .34, o => { DS.thump(o, 150, 47, .28, 1.4, 0, 4.4); DS.puff(o, { d: .008, v: .7, ty: 'lp', f: 3800 }); }],
  dke: [1, .42, o => { DS.thump(o, 230, 46, .38, 1.4, 0, 4.6); DS.puff(o, { d: .006, v: .6, ty: 'hp', f: 1500 }); DS.sat(o, 1.5); }],
  ds: [3, .3, o => { DS.bar(o, 188, [[1, .8, .11], [1.78, .5, .08]]); DS.puff(o, { d: .19, v: 1.3, ty: 'hp', f: 1500, c: 5.5 }); DS.puff(o, { d: .03, v: .8, ty: 'bp', f: 2600 }); }],
  dbr: [3, .3, o => { DS.sweep(o, { d: .24, v: 1, f: 3500, f2: 2300, q: .5, k: .5 }); DS.puff(o, { d: .05, v: .7, ty: 'bp', f: 1800, q: .6 }); }],
  drim: [2, .1, o => { DS.bar(o, 1720, [[1, .9, .03], [1.47, .6, .025], [.52, .5, .035]]); }],
  dcl: [3, .3, o => { for (const t of [0, .011, .023]) DS.puff(o, { t, d: .012, v: 1, ty: 'bp', f: 1500, q: 1.1 }); DS.puff(o, { t: .032, d: .18, v: 1, ty: 'bp', f: 1400, q: .9, c: 6 }); }],
  dh: [3, .08, o => { for (const f of [5350, 6170, 7420, 8230, 9410]) DS.ring(o, f, .25, .05, 0, Math.random() * 6); DS.puff(o, { d: .045, v: 1, ty: 'hp', f: 7200, c: 6 }); }],
  dho: [2, .42, o => { for (const f of [5350, 6170, 7420, 8230, 9410]) DS.ring(o, f, .22, .3, 0, Math.random() * 6); DS.puff(o, { d: .34, v: 1, ty: 'hp', f: 6800, c: 4.5 }); }],
  dride: [2, .9, o => { for (const f of [3180, 4130, 5290, 6640, 8010]) DS.ring(o, f * R3(.99, 1.01), .3, .7, 0, Math.random() * 6); DS.ring(o, 760, .2, .4); DS.puff(o, { d: .5, v: .5, ty: 'hp', f: 6000, c: 5 }); DS.puff(o, { d: .006, v: .8, ty: 'hp', f: 3000 }); }],
  dcr: [1, 2.1, o => { for (let i = 0; i < 14; i++) DS.ring(o, R3(2600, 9800), .13, R3(.8, 1.8), 0, Math.random() * 6); DS.puff(o, { d: 1.9, v: 1.1, ty: 'hp', f: 4200, c: 5 }); }],
  dt1: [1, .45, o => { DS.thump(o, 230, 138, .4, 1.2, 0, 4.4); DS.puff(o, { d: .02, v: .4, ty: 'lp', f: 2500 }); }], dt2: [1, .5, o => { DS.thump(o, 172, 98, .46, 1.2, 0, 4.2); DS.puff(o, { d: .02, v: .4, ty: 'lp', f: 2200 }); }], dt3: [1, .6, o => { DS.thump(o, 128, 70, .55, 1.3, 0, 4); DS.puff(o, { d: .02, v: .4, ty: 'lp', f: 1900 }); }],
  dtk: [2, 1.1, o => { DS.thump(o, 112, 58, .9, 1.5, 0, 4.2); DS.puff(o, { d: .05, v: .7, ty: 'lp', f: 1100 }); DS.bar(o, 178, [[1, .25, .2], [1.6, .15, .14]]); }],
  dsh: [3, .11, o => { DS.puff(o, { d: .085, a: .018, v: 1, ty: 'bp', f: 6200, q: .8, c: 4 }); }],
  dtb: [3, .24, o => { for (let i = 0; i < 5; i++) DS.ring(o, R3(6200, 10500), .3, .12, i * .004, 1); DS.puff(o, { d: .1, a: .003, v: .8, ty: 'hp', f: 6200, c: 5 }); }],
  dcgh: [2, .26, o => { DS.bar(o, 330, [[1, 1, .16], [1.6, .3, .07], [2.4, .15, .05]]); DS.puff(o, { d: .01, v: .5, ty: 'bp', f: 1900 }); }], dcgl: [2, .34, o => { DS.bar(o, 214, [[1, 1, .24], [1.55, .3, .09]]); DS.puff(o, { d: .01, v: .4, ty: 'bp', f: 1500 }); }],
  dcb: [1, .35, o => { DS.bar(o, 562, [[1, .8, .2], [1.503, .8, .18], [2.6, .2, .08]]); }], dag: [1, .5, o => { DS.bar(o, 880, [[1, .9, .3], [2.71, .3, .16], [4.4, .15, .08]]); }], dag2: [1, .5, o => { DS.bar(o, 1174, [[1, .9, .26], [2.71, .3, .14], [4.4, .15, .08]]); }],
  dwb: [1, .12, o => { DS.bar(o, 920, [[1, 1, .05], [2.3, .3, .025]]); }], dfr: [2, .7, o => { DS.thump(o, 104, 74, .6, 1.3, 0, 4); DS.puff(o, { d: .03, v: .6, ty: 'lp', f: 1300 }); }], dfs: [2, .2, o => { DS.bar(o, 420, [[1, .5, .07], [2.1, .4, .05]]); DS.puff(o, { d: .05, v: .8, ty: 'bp', f: 2400, q: .7 }); }],
  dtp: [1, 1.4, o => { DS.bar(o, 98, [[1, 1, 1.1], [1.504, .6, .7], [1.99, .35, .5], [2.44, .2, .35]]); DS.puff(o, { d: .04, v: .7, ty: 'lp', f: 700 }); }],
  /* birds and small noises for the places */
  bird: [6, .9, (o, i) => { const f = [3100, 3600, 2700, 4200, 3300, 2400][i], n = [3, 5, 2, 7, 4, 2][i]; for (let k = 0; k < n; k++) { const t = k * [.17, .1, .26, .07, .14, .3][i], g = f * R3(.95, 1.05); DS.voice(o, i % 2 ? [[0, g], [.03, g * 1.25], [.07, g * .9]] : [[0, g * 1.2], [.05, g * .92], [.11, g * 1.06]], [1, .06], .5 * (1 - k * .06), .008, .03, t); } }],
  gull: [2, 1.3, (o, i) => { for (let k = 0; k < 3; k++) { const f = 980 + i * 120; DS.voice(o, [[0, f * .8], [.07, f * 1.35], [.2, f * 1.15], [.3, f * .82]], [1, .6, .45, .3, .15], .3, .02, .08, k * .38); } }],
  crackle: [4, .12, o => { for (let i = 0; i < 4; i++) DS.puff(o, { t: Math.random() * .08, d: .008, v: R3(.3, 1), ty: 'bp', f: R3(1200, 4000) }); }],
  gate: [1, 2.6, o => { for (const [t, f] of [[0, 659.3], [.42, 523.3], [.84, 587.3], [1.26, 392]]) DS.bar(o, f, [[1, .7, 1.1], [2, .2, .6], [3, .1, .4]], 1, t); }],
};
/* ---------- instruments ---------- hit: one struck note; sus: a loop that can be held */
const INST = {
  mar: { mk: (o, f) => { DS.bar(o, f, [[1, 1, .62], [3.93, .38, .16], [9.4, .12, .05]]); DS.thump(o, f * .5, f * .45, .03, .3); DS.puff(o, { d: .01, v: .2, ty: 'lp', f: 1800 }); }, d: .9, g: .5 },
  vib: { mk: (o, f) => { DS.bar(o, f, [[1, 1, 2.4], [3.98, .24, .9], [10.1, .06, .2]]); for (let i = 0; i < o.length; i++) o[i] *= 1 - .18 * (.5 + .5 * Math.sin(i / SR * TAU * 5.1)); DS.puff(o, { d: .01, v: .12, ty: 'lp', f: 2500 }); }, d: 2.2, g: .42 },
  glo: { mk: (o, f) => DS.bar(o, f, [[1, 1, 1.5], [2.756, .4, .7], [5.404, .18, .3], [8.93, .08, .12]]), d: 1.4, g: .3 },
  kal: { mk: (o, f) => { DS.bar(o, f, [[1, 1, 1], [2, .16, .5], [5.42, .2, .12], [6.3, .1, .08]]); DS.puff(o, { d: .008, v: .25, ty: 'bp', f: 2400 }); }, d: 1.1, g: .45 },
  pno: { mk: (o, f) => { const n = Math.min(11, 9000 / f | 0); for (let k = 1; k <= n; k++) { const B = .00035, h = f * k * Math.sqrt(1 + B * k * k), v = Math.pow(k, -1.35) * (k % 7 === 0 ? .4 : 1), d = 2.7 / (1 + k * .32) * Math.pow(220 / f, .28); DS.ring(o, h * .9995, v * .6, d); DS.ring(o, h * 1.0007, v * .5, d * 1.25, 0, .4); } DS.thump(o, 170, 90, .04, .35); DS.puff(o, { d: .015, v: .22, ty: 'lp', f: 1500 }); }, d: 2.3, g: .42 },
  ep: { mk: (o, f) => { let p = 0, m = 0, q = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p += TAU * f / SR; m += TAU * f * 1.0004 / SR; q += TAU * f * 14 / SR; o[i] = Math.sin(p + (1.25 * Math.exp(-t * 3.4) + .16) * Math.sin(m) + .14 * Math.exp(-t * 26) * Math.sin(q)) * Math.min(1, t * 700) * Math.exp(-t * 1.75) + .16 * Math.sin(p * 2) * Math.exp(-t * 2.6); } }, d: 2.4, g: .4 },
  gtr: { mk: (o, f) => { DS.pluck(o, f, 2.4, .42, 1); DS.bar(o, 105, [[1, .06, .1], [1.95, .05, .08]]); DS.flt(o, 'lp', 4200, .6); }, d: 1.9, g: .5 },
  uke: { mk: (o, f) => { DS.pluck(o, f, 1.1, .5, 1, 0, .24); DS.flt(o, 'hp', 160, .7); }, d: 1.1, g: .5 },
  lute: { mk: (o, f) => { DS.pluck(o, f, 1.8, .7, 1, 0, .12); DS.pluck(o, f * 1.003, 1.7, .6, .5, .004, .15); }, d: 1.5, g: .42 },
  pizz: { mk: (o, f) => { DS.pluck(o, f, .5, .3, 1, 0, .3); DS.bar(o, f, [[1, .4, .16]]); }, d: .6, g: .55 },
  clv: { mk: (o, f) => { DS.pluck(o, f, .9, .85, 1, 0, .09); DS.flt(o, 'bp', 1500, .5); DS.sat(o, 1.8); }, d: .7, g: .38 },
  bup: { mk: (o, f) => { DS.pluck(o, f, 1.5, .16, 1.3, 0, .3); DS.bar(o, f, [[1, .75, .8], [2, .3, .4], [3, .1, .2]]); DS.puff(o, { d: .02, v: .25, ty: 'lp', f: 900 }); DS.flt(o, 'lp', 1500, .6); }, d: 1.3, g: .8, rel: .07 },
  bel: { mk: (o, f) => { for (let k = 1; k < 9; k++) DS.ring(o, f * k, Math.pow(k, -1.15) * (k === 1 ? 1.1 : 1), 1.7 / (1 + k * .55)); DS.puff(o, { d: .012, v: .3, ty: 'bp', f: 1800 }); DS.sat(o, 1.5); DS.flt(o, 'lp', 2100, .6); }, d: 1.4, g: .72, rel: .05 },
  sub: { mk: (o, f) => { for (let k = 1; k < 7; k += 1) DS.ring(o, f * k, k === 1 ? 1.2 : .5 / k, 1.5 / Math.sqrt(k)); DS.sat(o, 2); DS.flt(o, 'lp', 900, .7); }, d: 1.1, g: .72, rel: .04 },
  tuba: { sus: 1, mk: (o, f) => har(o, f, [1, .85, .6, .35, .2, .1, .05]), a: .035, r: .06, lp: 5, g: .62 },
  brs: { sus: 1, mk: (o, f) => { har(o, f, Array.from({ length: 16 }, (_, k) => Math.pow(k + 1, -.72)), 3); }, a: .03, r: .07, lp: 7, sw: 1, g: .3 },
  str: { sus: 1, mk: (o, f) => { har(o, f, Array.from({ length: 14 }, (_, k) => Math.pow(k + 1, -1.05)), 5); }, a: .22, r: .35, lp: 6, g: .26 },
  org: { sus: 1, mk: (o, f) => har(o, f, [.8, 1, .5, .5, 0, .28, 0, .22], 1), a: .008, r: .04, lp: 14, g: .3 },
  acc: { sus: 1, mk: (o, f) => har(o, f, [1, .5, .8, .35, .55, .22, .3, .12, .16, .1], 3), a: .03, r: .05, lp: 9, g: .3 },
  flt: { sus: 1, mk: (o, f) => { har(o, f, [1, .32, .12, .05], 1); const x = new Float32Array(o.length); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; DS.fltl(x, 'bp', f * 2, 1.4); for (let i = 0; i < o.length; i++) o[i] += x[i] * .12; }, a: .05, r: .08, lp: 9, vb: 1, g: .42 },
  clr: { sus: 1, mk: (o, f) => har(o, f, [1, .06, .62, .05, .36, .04, .18, .03, .09], 1), a: .03, r: .06, lp: 9, vb: .4, g: .34 },
  wsl: { sus: 1, mk: (o, f) => { har(o, f, [1, .03], 1); const x = new Float32Array(o.length); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; DS.fltl(x, 'bp', f, 5); for (let i = 0; i < o.length; i++) o[i] += x[i] * .25; }, a: .05, r: .09, lp: 20, vb: 1.2, g: .34 },
  led: { sus: 1, mk: (o, f) => { har(o, f, Array.from({ length: 18 }, (_, k) => 1 / (k + 1)), 3); }, a: .008, r: .06, lp: 9, sw: .6, vb: .5, g: .25 },
};
/* a loop made only of whole cycles, so that it never clicks; n slightly different players */
function har(o, f, L, n = 1) { const T = o.length / SR; for (let p = 0; p < n; p++) { const c = Math.round(f * T) + (n > 1 ? Math.round((p - (n - 1) / 2) * f * T * .0028) : 0), ph = Math.random() * TAU; for (let k = 0; k < L.length; k++) { if (!L[k] || c * (k + 1) / T > 15000) continue; const w = TAU * c * (k + 1) / o.length, C = 2 * Math.cos(w), a0 = ph * (k + 1); let y2 = Math.sin(a0 - w) * L[k], y1 = Math.sin(a0) * L[k]; for (let i = 0; i < o.length; i++) { o[i] += y1; const y = C * y1 - y2; y2 = y1; y1 = y; } } } return o; }

/* ---------- each game's place: its echo, the odd sound in the distance, and which sound stands in for which. Nothing plays all the time: a steady wash of wind or crowd comes out of a phone as hiss ---------- */
const PLACE = {
  phone: { sp: 'room' },
  menu: { sp: 'room', ev: [['bird', .035, 3, 11, 'out']] },
  kart: { sp: 'out', ev: [['bird', .04, 3, 9]] },
  bowling: { sp: 'hall', ev: [['crack', .05, 5, 14, 'far'], ['pin', .03, 3, 9, 'far']], as: { drop: 'laned' } },
  tennis: { sp: 'out', ev: [['bird', .06, 2, 7]] },
  fighter: { sp: 'out', ev: [['crackle', .1, .3, 1.4]] },
  brawl: { sp: 'out', ev: [['bell', .02, 6, 17, 'far']] },
  rocket: { sp: 'arena', as: { bounce: 'dribble', bump: 'thud' } },
  puzzle: { sp: 'room', ev: [['tick', .035, 1, 1], ['paper', .03, 4, 12]] },
  hoops: { sp: 'gym', as: { horn: 'buzzer', box: 'board', squeak: 'shoe', hitbig: 'slam', hit: 'thud', clash: 'slap', gutter: 'back' } },
  golf: { sp: 'out', ev: [['bird', .07, 2, 7]], as: { hitbig: 'wood', hit: 'putt', pin: 'flag', paper: 'sand', land: 'turf' } },
  swords: { sp: 'out', ev: [['gull', .03, 6, 16]], as: { clash: 'foamx', block: 'foam', hit: 'foamh', hitbig: 'foamb', boom: 'drum' } },
  boxing: { sp: 'hall', as: { hit: 'glove', hitbig: 'gloveb', bell: 'ringbell', block: 'guard', drop: 'wood' } },
  soccer: { sp: 'arena', as: { hit: 'thud', pin: 'post', drop: 'wood', land: 'turf', box: 'thud', gutter: 'swipe' } },
  traps: { sp: 'hall', ev: [['gate', .03, 14, 32, 'far']], as: { crack: 'wood' } },
  ragdoll: { sp: 'out', ev: [['gull', .025, 7, 18]], as: { squeak: 'rubber' } },
  shooter: { sp: 'hall', ev: [['tick', .02, 1, 1]] },
};
const ECHO = { room: [.7, 5200, .3, 5], gym: [1.7, 3800, .34, 9], hall: [1.5, 3000, .3, 7], arena: [2.6, 2600, .34, 12], out: [.9, 2400, .16, 3] };

/* what each name plays: [sample, level, {r pitch spread, k pitch, t delay, rv echo}] */
const FXL = {
  hover: [['tick', .13, { r: .04 }]], click: [['tap', .36, { r: .04 }]], back: [['tuck', .34, { r: .04 }]], reel: [['tick', .2, { r: .2 }]],
  pin: [['pin', .55, { r: .08, rv: .5 }]], crack: [['crack', .95, { r: .04, rv: .6 }]], drop: [['land', .7, { r: .06 }]], laned: [['laned', .9, { r: .04, rv: .4 }]], gutter: [['gutter', .62, { rv: .4 }]], machine: [['machine', .34, { rv: .4 }]], clunk: [['clunk', .42, { r: .06, rv: .2 }]], wood: [['crate', .5, { r: .08, rv: .3 }]],
  hitlight: [['slap', .5, { r: .1, rv: .15 }]], hit: [['punch', .72, { r: .09, rv: .2 }]], hitbig: [['smash', .95, { r: .06, rv: .35 }]], glove: [['glove', .7, { r: .08, rv: .2 }]], gloveb: [['gloveb', .95, { r: .06, rv: .3 }]], guard: [['guard', .55, { r: .1, rv: .15 }]], block: [['guard', .6, { r: .1, rv: .2 }], ['tap', .2, { k: .8 }]], foam: [['foam', .6, { r: .1, rv: .15 }]], foamx: [['foamx', .75, { r: .06, rv: .3 }]], foamh: [['foamh', .7, { r: .08, rv: .2 }]], foamb: [['foamh', .95, { k: .82, r: .05, rv: .3 }], ['punch', .4, { k: .9 }]], slam: [['rim', .7, { k: .86, rv: .5 }], ['smash', .55, { rv: .4 }]], slap: [['slap', .5, { r: .1 }]],
  ko: [['smash', 1, { k: .8, rv: .7 }], ['gong', .5, { rv: .6, t: .03 }], ['rise', .16, { k: 1.4 }]], jump: [['leap', .24, { r: .06 }], ['cloth', .12, { r: .1 }]], hop: [['leap', .24, { k: 1.18, r: .06 }]], land: [['land', .55, { r: .1 }]], step: [['step', .3, { r: .15 }]], whoosh: [['whoosh', .42, { r: .12 }]], throw: [['swipe', .4, { r: .08 }], ['cloth', .2, { r: .1 }]], swipe: [['swipe', .36, { r: .1 }]], squeak: [['rubber', .3, { r: .1 }]], rubber: [['rubber', .34, { r: .12, rv: .2 }]], shoe: [['shoe', .16, { r: .12, rv: .5 }]],
  racket: [['racket', .7, { r: .05, rv: .3 }]], racketgood: [['pock', .92, { r: .03, rv: .45 }]], bounce: [['bounce', .6, { r: .06, rv: .2 }]], net: [['cord', .55, {}]], kick: [['kick', .85, { r: .06, rv: .25 }]], thud: [['thud', .7, { r: .08, rv: .2 }]], post: [['post', .6, { r: .02, rv: .6 }]], dribble: [['dribble', .62, { r: .04, rv: .45 }]], swish: [['net', .6, { r: .05, rv: .4 }]], rim: [['rim', .5, { r: .03, rv: .5 }]], board: [['board', .7, { r: .04, rv: .5 }]], box: [['crate', .6, { r: .07, rv: .3 }]], turf: [['turf', .7, { r: .08 }]], sand: [['sand', .6, { r: .1 }]], drive: [['drive', .85, { r: .03, rv: .2 }]], iron: [['iron', .75, { r: .05, rv: .15 }]], putt: [['putt', .5, { r: .04 }]], flag: [['flag', .34, { rv: .3 }]], cup: [['cup', .7, { r: .03 }]],
  clash: [['clash', .5, { r: .06, rv: .45 }]], bell: [['bell', .34, { rv: .6 }]], ringbell: [['ringbell', .5, { rv: .5 }]], glass: [['glass', .55, { r: .06, rv: .5 }]], crash: [['crash', .72, { r: .08, rv: .4 }]], bump: [['bump', .55, { r: .08 }]], boom: [['boom', .95, { r: .06, rv: .5 }]], thunder: [['thunder', .9, { rv: .5 }]], drum: [['dtk', .95, { rv: .5 }], ['dtk', .7, { k: .9, t: .22, rv: .5 }]],
  pop: [['pop', .5, { r: .1 }]], bubble: [['bubble', .5, { r: .08, rv: .3 }]], splash: [['splash', .8, { r: .08, rv: .3 }]], paper: [['paper', .34, { r: .12 }]], spin: [['slide', .34, { rv: .2 }]], whistle: [['whistle', .34, { r: .02, rv: .5 }]], buzzer: [['buzzer', .4, { rv: .5 }]], horn: [['horn', .42, { rv: .6 }]],
  boost: [['boost', .62, { r: .05, rv: .2 }]], zap: [['zap', .3, { r: .07, rv: .25 }]], zap2: [['zapb', .5, { r: .06, rv: .3 }]], shutter: [['shutter', .7, {}]], count2: [['dwb', .4, {}]],
};
const FXN = { /* sounds that are played on the instruments: [instrument, note, start, length, level] */
  open: [['vib', 65, 0, 1, .5], ['vib', 69, .06, 1, .45], ['vib', 72, .12, 1, .45], ['vib', 76, .18, 1.4, .5]], leave: [['mar', 72, 0, .3, .5], ['mar', 67, .1, .4, .5]], point: [['glo', 79, 0, .4, .4], ['glo', 84, .07, .6, .45]], badge: [['glo', 72, 0, .5, .4], ['glo', 76, .08, .5, .4], ['glo', 79, .16, .5, .4], ['glo', 84, .24, 1.2, .5], ['vib', 60, .24, 1.6, .4]], coin: [['glo', 83, 0, .1, .35], ['glo', 88, .06, .6, .42]],
  count: [['mar', 69, 0, .4, .8], ['ep', 57, 0, .4, .4]], go: [['brs', 69, 0, .5, .5], ['brs', 73, 0, .5, .45], ['brs', 76, 0, .5, .45], ['brs', 81, 0, .55, .5], ['mar', 81, 0, .5, .8]], item: [['glo', 76, 0, .2, .35], ['glo', 79, .05, .2, .35], ['glo', 83, .1, .2, .35], ['glo', 86, .15, .2, .35], ['glo', 91, .2, .7, .4]], warn: [['clr', 83, 0, .1, .5], ['clr', 83, .16, .13, .5]], charge1: [['glo', 76, 0, .5, .5], ['ep', 64, 0, .3, .4]], charge2: [['glo', 81, 0, .5, .55], ['ep', 69, 0, .3, .4]], charge3: [['glo', 86, 0, .8, .6], ['glo', 93, .05, .8, .4], ['ep', 74, 0, .4, .4]],
  goal: [['brs', 67, 0, .12, .5], ['brs', 72, 0, .12, .45], ['brs', 72, .15, .5, .55], ['brs', 76, .15, .5, .5], ['brs', 79, .15, .55, .5], ['glo', 91, .15, 1, .35]], mail: [['vib', 72, 0, .8, .6], ['vib', 79, .13, 1.2, .6]], lose: [['clr', 67, 0, .22, .6], ['clr', 65, .24, .22, .6], ['clr', 63, .48, .24, .6], ['tuba', 48, .74, .7, .6], ['clr', 60, .74, .7, .55]],
  win: [['brs', 67, 0, .1, .5], ['brs', 72, .12, .1, .5], ['brs', 76, .24, .1, .5], ['brs', 79, .36, .26, .6], ['brs', 72, .36, .26, .45], ['brs', 76, .66, .1, .5], ['brs', 72, .8, 1.2, .5], ['brs', 76, .8, 1.2, .5], ['brs', 79, .8, 1.2, .5], ['brs', 84, .8, 1.25, .6], ['tuba', 48, .8, 1.1, .7], ['glo', 96, .8, 1.4, .3], ['glo', 91, .92, 1.4, .25]],
};
const FXD = { win: [['dtp', .7, 0], ['dtp', .6, .36], ['dtp', .9, .8], ['dcr', .4, .8]], goal: [['dtp', .7, .15], ['dcr', .22, .15]], go: [['dtp', .7, 0], ['dcr', .26, 0]] };

Object.assign(AU, {
  B: {}, busyN: 0, lastP: {}, as: null, where: '', ex: 0,
  /* ---- switching on ---- */
  start() {
    if (this.c) { if (this.c.state !== 'running' && !document.hidden) this.c.resume?.().catch?.(() => { }); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    /* on an iPhone, game sound otherwise follows the ring switch and stays silent when the phone is on silent */ try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    const c = new C({ latencyHint: 'interactive' }); this.wire(c); c.resume?.().catch?.(() => { }); this.next = c.currentTime + .12; setInterval(() => this.tick(), 60); document.addEventListener('visibilitychange', () => { document.hidden ? c.suspend() : c.resume(); }); this.scene(UI.mode === 'phone' ? 'phone' : UI.playing ? UI.last5 : 'menu'); this.warm();
  },
  wire(c) {
    this.c = c; const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .16; const out = this.outG = c.createGain(); out.gain.value = .92; lim.connect(out); out.connect(c.destination); this.lim = lim;
    const g = v => { const q = c.createGain(); q.gain.value = v; return q; }; this.m = g(0); this.mdk = g(1); this.fx = g(0); this.amb = g(0); this.m.connect(this.mdk); this.mdk.connect(lim); this.fx.connect(lim); this.amb.connect(lim); this.rv = c.createConvolver(); this.rg = g(.3); this.rv.connect(this.rg); this.rg.connect(lim); this.space('room');
    const N = SR * 2, nb = this.nb = c.createBuffer(1, N, SR), d = nb.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1; const D = Store.d ? Store.dev : { music: .6, sfx: .9 }; this.m.gain.value = D.music * .75; this.fx.gain.value = D.sfx; this.amb.gain.value = D.sfx * .9;
  },
  vol() { if (!this.c) return; const D = Store.dev, t = this.c.currentTime; this.m.gain.setTargetAtTime(D.music * .75, t, .08); this.fx.gain.setTargetAtTime(D.sfx, t, .05); this.amb.gain.setTargetAtTime(D.sfx * .9, t, .1); },
  duck(t = .6, k = .4) { if (!this.c) return; const g = this.mdk.gain, n = this.c.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(k, n, .03); g.setTargetAtTime(1, n + t, .3); },
  /* echo: early taps off the walls, then a tail that loses its top end */
  space(k) { if (this.spk === k) return; this.spk = k; const [d, f, g, er] = ECHO[k], c = this.c, sr = c.sampleRate, n = d * sr | 0, b = c.createBuffer(2, n, sr); for (let q = 0; q < 2; q++) { const x = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n, a = clamp(TAU * f * Math.pow(.25, u) / sr, 0, 1); lp += ((Math.random() * 2 - 1) - lp) * a; x[i] = lp * Math.pow(1 - u, 2.2) * Math.exp(-u * 3.4) * Math.min(1, i / (sr * .012)) * 2.4; } for (let e = 0; e < er; e++) { const at = R3(.006, .02 + d * .035) * sr | 0; x[at] += R3(.35, .8) * (Math.random() < .5 ? -1 : 1) * (1 - e / er * .6); } b.copyToChannel(x, q); } this.rv.buffer = b; this.rg.gain.value = g; },
  /* ---- samples ---- */
  smp(k) { const S = SMP[k]; if (!S) return null; const e = this.B[k] ||= []; const i = S[0] > 1 ? (e.l = ((e.l ?? -1) + 1 + (Math.random() * (S[0] - 1) | 0)) % S[0]) : 0; return e[i] ||= this.make(S[1], o => S[2](o, i)); },
  make(d, f, loop) { const o = DS.a(d); f(o); if (loop) { let m = 1e-6; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= .9 / m; } else DS.norm(o); const b = this.c.createBuffer(1, o.length, SR); b.copyToChannel(o, 0); return b; },
  /* plays one buffer. o: {t, k pitch, v, p pan, rv, bus, lp, d, a} */
  shot(b, o) {
    if (!b || !this.c) return; const c = this.c; if (this.busyN > 72 && o.v < .3 && o.bus !== this.m) return; const t = Math.max(o.t ?? c.currentTime, c.currentTime), x = c.createBufferSource(), g = c.createGain(); x.buffer = b; x.playbackRate.value = o.k || 1; g.gain.value = o.v; x.connect(g); if (o.d) { g.gain.setValueAtTime(o.v, t + o.d); g.gain.setTargetAtTime(0, t + o.d, o.rel || .04); }
    let n = g; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n.connect(f); n = f; } if (o.p && c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = clamp(o.p, -1, 1); n.connect(s); n = s; } n.connect(o.bus || this.fx); if (o.rv) { const r = c.createGain(); r.gain.value = o.rv; n.connect(r); r.connect(this.rv); } this.busyN++; x.onended = () => { this.busyN--; g.disconnect(); }; x.start(t); if (o.d) x.stop(t + o.d + (o.rel || .04) * 7); return x;
  },
  /* plays a note. Samples are kept every five half steps and stretched in between */
  note(ins, m, t, d, v, o = {}) {
    const I = INST[ins]; if (!I || !this.c) return; const c = this.c, r = Math.round(m / 5) * 5, e = this.B['i' + ins] ||= {}, b = e[r] ||= I.sus ? this.make(.5, q => I.mk(q, NOTE(r)), 1) : this.make(I.d * (r < 45 ? 1.2 : 1), q => I.mk(q, NOTE(r))), k = Math.pow(2, (m - r) / 12) * (I.sus ? NOTE(r) * .5 / Math.round(NOTE(r) * .5) : 1), bus = o.bus || this.fx, lv = v * I.g * (o.g || 1); t = Math.max(t, c.currentTime);
    if (!I.sus) return this.shot(b, { t, k, v: lv, d: o.damp || I.rel ? d : 0, rel: I.rel, bus, rv: o.rv ?? .25, p: o.p });
    const x = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); x.buffer = b; x.loop = true; x.playbackRate.value = k; f.type = 'lowpass'; f.Q.value = .5; const F = Math.min(13000, NOTE(m) * I.lp * (.6 + v * .7)); if (I.sw) { f.frequency.setValueAtTime(F * .3, t); f.frequency.linearRampToValueAtTime(F, t + .05 * I.sw + .02); f.frequency.setTargetAtTime(F * .6, t + .09, .2); } else f.frequency.value = F;
    const a = Math.min(I.a, d * .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + a); g.gain.setTargetAtTime(lv * .8, t + a, .25); g.gain.setTargetAtTime(0, t + Math.max(d, a), I.r); if (I.vb && d > .28) { const l = c.createOscillator(), q = c.createGain(); l.frequency.value = 5.3; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(k * .0055 * I.vb, t + Math.min(.4, d)); l.connect(q); q.connect(x.playbackRate); l.start(t); l.stop(t + d + I.r * 6); }
    x.connect(f); f.connect(g); let n = g; if (o.p && c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = o.p; g.connect(s); n = s; } n.connect(bus); const rv = o.rv ?? .3; if (rv) { const q = c.createGain(); q.gain.value = rv; n.connect(q); q.connect(this.rv); } this.busyN++; x.onended = () => { this.busyN--; n.disconnect(); }; x.start(t); x.stop(t + d + I.r * 7);
  },
  /* ---- effects ---- */
  play(name, p = 0, v = 1) {
    if (Store.dev.caps && CAPS[name] && v > .3) caption(CAPS[name]); if (!this.c || this.c.state === 'closed') return; name = this.as?.[name] || name; const T = this.c.currentTime; if (T - (this.lastP[name] ?? -1) < .02) return; this.lastP[name] = T;
    if (name === 'cheer' || name === 'clap' || name === 'ooh') return this.people(name, p, v); if (name === 'win' || name === 'goal') this.duck(name === 'win' ? 1.7 : .7, .3); if (name === 'ko' || name === 'boom') this.duck(.35, .55);
    const L = FXL[name], N = FXN[name], D = FXD[name]; if (name === 'join') { const b = 60 + any([0, 2, 4, 5, 7]); [0, 4, 7, 12].forEach((k, i) => this.note('mar', b + k, T + i * .065, .5, .55 * v)); return; }
    if (L) for (const [k, g, o] of L) this.shot(this.smp(k), { t: T + (o.t || 0), k: (o.k || 1) * (o.r ? 1 + R3(-o.r, o.r) : 1), v: g * v, p, rv: (o.rv || 0) }); if (N) for (const [i, m, t, d, g] of N) this.note(i, m, T + t, d, g * v * (i === 'glo' ? 2 : 1), { p, rv: .4 }); if (D) for (const [k, g, t] of D) this.shot(this.smp(k), { t: T + t, v: g * v, rv: .4 }); if (!L && !N) this.miss = name;
  },
  crowd(v = .3) { this.people('cheer', 0, v * 1.6); },
  /* ---- sustained sounds that follow the game ---- kind: a loop below, or 'noise' */
  loop(id, kind, f, v, lp) {
    if (!this.c) return; let L = this.loops[id]; const c = this.c, t = c.currentTime; if (!L) { if (!(v > .001)) return; const g = c.createGain(), fl = c.createBiquadFilter(), s = c.createBufferSource(); g.gain.value = 0; const S = LOOPS[kind]; s.buffer = S ? (this.B['l' + kind] ||= this.make(S[0], S[1], 1)) : this.nb; s.loop = true; fl.type = S ? 'lowpass' : 'bandpass'; fl.frequency.value = S ? 9000 : f; s.connect(fl); fl.connect(g); g.connect(this.fx); if (id === 'roll') { const r = c.createGain(); r.gain.value = .5; g.connect(r); r.connect(this.rv); } s.start(t, Math.random() * .4); L = this.loops[id] = { s, g, fl, S }; }
    if (L.S) { L.s.playbackRate.setTargetAtTime(clamp(f, .1, 5), t, .05); L.fl.frequency.setTargetAtTime(lp || 9000, t, .06); } else L.fl.frequency.setTargetAtTime(f, t, .05); L.g.gain.setTargetAtTime(v, t, .05);
  },
  /* ---- crowds and places, worked out in the background ---- */
  off(d, f, loop) { const X = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!X) return Promise.reject(); const xf = loop ? .8 : 0, r = 32000, c = new X(2, (d + xf) * r | 0, r); f(c); return new Promise((ok, no) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); p?.then?.(ok, no); }).then(b => { let m = 1e-6; const n = b.length, F = xf * r | 0; for (let q = 0; q < 2; q++) { const x = b.getChannelData(q); if (F) for (let i = 0; i < F; i++) { const u = i / F; x[i] = x[i] * Math.sqrt(u) + x[n - F + i] * Math.sqrt(1 - u); } for (let i = 0; i < n; i += 3) m = Math.max(m, Math.abs(x[i])); } for (let q = 0; q < 2; q++) { const x = b.getChannelData(q); for (let i = 0; i < n; i++) x[i] *= .9 / m; } b.end = d; return b; }); },
  get(k) { const e = this.B['c' + k]; if (e?.b) return e.b; if (!e) { const S = GRAND[k], q = this.B['c' + k] = {}; this.off(S[0], S[1], S[2]).then(b => { q.b = b; q.f?.forEach(f => f(b)); }, () => { }); } return null; },
  people(k, p, v) { if (!this.c) return; const b = this.get(k + (Math.random() * 2 | 0)) || this.get(k + '0') || this.get(k + '1'); this.ex = Math.max(this.ex, Math.min(1, v)); if (b) this.shot(b, { v: { cheer: .85, clap: .6, ooh: .6 }[k] * Math.min(1.3, v), p: p * .5, k: R3(.95, 1.05), rv: .3 }); },
  scene(id) { if (!this.c) return; const S = PLACE[id] || PLACE.menu; this.as = S.as || null; if (this.where === id) return; this.where = id; this.space(S.sp); this.evs = (S.ev || []).map(e => ({ e, at: this.c.currentTime + R3(1, e[3] + 1) })); },
  /* get the common sounds ready a little at a time, so that nothing hitches */
  warm(L = ['tap', 'tick', 'tuck', 'whoosh', 'land', 'step', 'slap', 'punch', 'smash', 'pop', 'dk', 'ds', 'dh', 'dtp', 'dcr'], F) { const Q = F ? F.slice() : []; for (const k of L) if (SMP[k]) for (let i = 0; i < SMP[k][0]; i++) Q.push(() => { const S = SMP[k], e = this.B[k] ||= []; e[i] ||= this.make(S[1], o => S[2](o, i)); }); if (!F) for (const k of ['cheer0', 'clap0', 'ooh0', 'cheer1']) Q.push(() => this.get(k)); const go = () => { const f = Q.shift(); if (!f) return; try { f(); } catch (e) { } setTimeout(go, 12); }; setTimeout(go, 60); },
  tick() {
    const c = this.c; if (!c || c.state !== 'running') return; const T = c.currentTime; for (const q of this.evs || []) if (T > q.at) { const [k, v, a, b, far] = q.e; q.at = T + R3(a, b); this.shot(this.smp(k), { v, p: R3(-.8, .8), k: a === b ? 1 : R3(.9, 1.1), rv: far ? .9 : .4, lp: far === 'far' ? 900 : far === 'out' ? 3200 : 0, bus: this.amb }); }
    const S = SONGS[this.song]; if (!S) return; if (this.next < T - .5) this.next = T + .08; const d = 60 / (S.bpm * (1 + (this.fast || 0))) / 4; while (this.next < T + .28) { S.f(this.step, this.next + (S.sw && this.step % 2 ? d * S.sw : 0), this.heat, d); this.next += d; this.step++; }
  },
});
const LOOPS = {
  engine: [1, o => { /* 48 firings a second from a small twin */ const n = 48; for (let i = 0; i < n; i++) { const t = i / n, v = i % 2 ? .8 : 1; for (const [f, a, d] of [[96, 1, .05], [205, .7, .03], [410, .5, .018], [780, .3, .01]]) { const i0 = t * SR | 0, L = d * SR * 1.4 | 0; for (let k = 0; k < L; k++) o[(i0 + k) % o.length] += Math.sin(TAU * f * k / SR) * a * v * Math.exp(-k / (d * SR) * 4); } const i1 = t * SR | 0; for (let k = 0; k < 260; k++) o[(i1 + k) % o.length] += (Math.random() - .5) * .5 * v * (1 - k / 260); } }],
  skid: [2, o => { const T = o.length; for (const [c, a] of [[1960, 1], [2380, .7], [2990, .5], [1420, .45]]) { let p = 0; for (let i = 0; i < T; i++) { const w = .012 * Math.sin(TAU * 26 * i / T) + .018 * Math.sin(TAU * 61 * i / T + c); p += TAU * c / 2 * (1 + w) / SR; o[i] += Math.sin(p) * a * (.7 + .3 * Math.sin(TAU * 34 * i / T + c)); } } for (let i = 0; i < T; i++) o[i] = o[i] * .5 * (.55 + Math.random() * .9) + (Math.random() - .5) * .7; DS.fltl(o, 'bp', 1250, .6); }],
  roll: [2, o => { for (let i = 0; i < o.length; i++) o[i] = Math.random() * 2 - 1; const x = o.slice(); DS.fltl(o, 'lp', 210, .8); DS.fltl(x, 'bp', 620, .7); for (let i = 0; i < o.length; i++) o[i] = o[i] * (1.6 + .5 * Math.sin(TAU * 9 * i / o.length)) + x[i] * .3; }],
  jet: [2, o => { for (let i = 0; i < o.length; i++) o[i] = Math.random() * 2 - 1; const x = o.slice(); DS.fltl(o, 'lp', 520, .7); DS.fltl(x, 'bp', 1900, .5); for (let i = 0; i < o.length; i++) o[i] = o[i] * 1.8 + x[i] * .45; }],
  motor: [1, o => { har(o, 110, [1, .5, .7, .3, .4, .2, .25, .1, .1], 1); for (let i = 0; i < o.length; i++) o[i] *= .85 + .15 * Math.sin(TAU * 22 * i / o.length); }],
};
/* many voices at once: each one a buzz shaped by a mouth */
const MOUTH = { ah: [[760, 1], [1220, .55], [2600, .2]], ay: [[520, 1], [1850, .5], [2500, .25]], oh: [[470, 1], [860, .6], [2500, .1]], oo: [[330, 1], [780, .45], [2300, .06]], eh: [[600, 1], [1700, .5], [2500, .2]] };
function mouths(c, n, f) { const mix = c.createGain(); mix.connect(c.destination); for (let i = 0; i < n; i++) { const hi = Math.random() < .5, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), far = R3(.35, 1); o.type = 'sawtooth'; g.gain.value = 0; const F = [0, 1, 2].map(() => { const q = c.createBiquadFilter(), a = c.createGain(); q.type = 'bandpass'; q.Q.value = 6; o.connect(q); q.connect(a); a.connect(g); return [q, a]; }), say = (v, t) => MOUTH[v].forEach(([hz, a], k) => { F[k][0].frequency.setTargetAtTime(hz * (hi ? 1.14 : 1), t, .04); F[k][1].gain.setTargetAtTime(a, t, .04); }); if (p.pan) p.pan.value = R3(-.9, .9); g.connect(p); p.connect(mix); f({ o, g: g.gain, say, hi, far, f0: hi ? R3(190, 290) : R3(98, 165), i }); o.start(); } return mix; }
function hands(c, dur, rate, v, fade) { const b = c.createBuffer(1, c.sampleRate * .06 | 0, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / c.sampleRate * 95); for (let i = 0; i < rate * dur; i++) { const t = Math.random() * dur, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); s.buffer = b; s.playbackRate.value = R3(.7, 1.3); f.type = 'bandpass'; f.frequency.value = R3(850, 2300); f.Q.value = 1.1; g.gain.value = v * R3(.3, 1) * (fade ? fade(t / dur) : 1); if (p.pan) p.pan.value = R3(-.95, .95); s.connect(f); f.connect(g); g.connect(p); p.connect(c.destination); s.start(t); } }
function hiss(c, ty, f, q, v, wob) { const n = c.length, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; F.type = ty; F.frequency.value = f; F.Q.value = q; g.gain.value = v; s.connect(F); F.connect(g); g.connect(c.destination); wob?.(F.frequency, g.gain, n / c.sampleRate); s.start(); return g; }
const cheer1 = long => c => { const D = long; mouths(c, 34, m => { const t0 = R3(0, .28), L = D - t0 - R3(.2, .9), up = R3(1.25, 1.75); m.o.frequency.setValueAtTime(m.f0 * 1.05, t0); m.o.frequency.linearRampToValueAtTime(m.f0 * up, t0 + .3); m.o.frequency.setTargetAtTime(m.f0 * 1.05, t0 + L * .5, L * .4); m.say(any(['ah', 'ay', 'eh']), 0); if (Math.random() < .5) m.say(any(['ah', 'ay']), t0 + L * .4); m.g.setValueAtTime(0, t0); m.g.linearRampToValueAtTime(.11 * m.far, t0 + .14); m.g.setTargetAtTime(0, t0 + L * .5, L * .22); const v = c.createOscillator(), q = c.createGain(); v.frequency.value = R3(4, 7); q.gain.value = m.f0 * .03; v.connect(q); q.connect(m.o.frequency); v.start(); }); hands(c, D, 62, .5, u => Math.min(1, u * 5) * Math.pow(1 - u, .8)); hiss(c, 'bandpass', 1300, .6, 0, (f, g, T) => { g.setValueAtTime(0, 0); g.linearRampToValueAtTime(.1, .25); g.setTargetAtTime(0, T * .4, T * .2); }); };
const ooh1 = d => c => mouths(c, 26, m => { const t0 = R3(0, .2), L = d - t0 - R3(.2, .6); m.o.frequency.setValueAtTime(m.f0 * 1.35, t0); m.o.frequency.exponentialRampToValueAtTime(m.f0 * R3(.78, .95), t0 + L); m.say(any(['oo', 'oh', 'oh']), 0); m.g.setValueAtTime(0, t0); m.g.linearRampToValueAtTime(.12 * m.far, t0 + .16); m.g.setTargetAtTime(0, t0 + L * .55, L * .16); });
const GRAND = {
  cheer0: [3, cheer1(3)], cheer1: [3.6, cheer1(3.6)], ooh0: [1.8, ooh1(1.8)], ooh1: [2.2, ooh1(2.2)], clap0: [2.4, c => hands(c, 2.3, 95, .6, u => Math.min(1, u * 9) * Math.pow(1 - u, .7))], clap1: [2.8, c => hands(c, 2.7, 80, .6, u => Math.min(1, u * 9) * Math.pow(1 - u, .7))],
};

/* ---------- a voice that reads out the big moments, using the device's own speech ---------- */
const Say = {
  v: null, last: 0, on: () => Store.dev.voice !== false && typeof speechSynthesis !== 'undefined' && UI.mode === 'screen',
  pick() { if (this.v) return this.v; const L = speechSynthesis.getVoices(), en = L.filter(v => /^en/i.test(v.lang)); return this.v = en.find(v => /Samantha|Google US English|Aria|Jenny|Ava|Allison|Daniel/i.test(v.name)) || en.find(v => v.localService) || en[0] || null; },
  it(t, force) { try { if (!this.on() || !AU.c || Store.dev.sfx < .05) return; const now = performance.now(); if (!force && now - this.last < 2300) return; t = String(t).replace(/[^\p{L}\p{N} ,.'’!?-]/gu, ' ').trim(); if (!t || t.length > 60) return; this.last = now; if (force) speechSynthesis.cancel(); else if (speechSynthesis.speaking) return; const u = new SpeechSynthesisUtterance(t), v = this.pick(); if (v) u.voice = v; u.lang = v?.lang || 'en-US'; u.rate = 1.08; u.pitch = 1.05; u.volume = clamp(Store.dev.sfx, 0, 1); u.onstart = () => AU.duck(1.1, .5); speechSynthesis.speak(u); } catch (e) { } },
};
/* only short, worthwhile calls are read out */
const CALLS = /^(strike|spare|double|three in a row|split|gutter|go|run|ace|game|match|deuce|goal|penalties|half time|full time|foul|free throw|sudden death|time|down|k\.?o\.?|knockout|perfect|on fire|hole in one|eagle|birdie|wave clear|cleared|round \d+|final round|a draw|a tie|game point|match point|set point|play on|fault|let|out|double fault|\d+ meters|.{2,14} wins|.{2,14} wins it|team wins)$/i;
