/* the head, in hundredths of the head's own unit: chin at -12.8, crown at +12.8, z forward, x to the side (one half; the other is its mirror) */
const { ell, sph, cone, path, spline, smin, smax, smooth, clamp, lerp, noise } = require('./sdf.js');
const EYE = { c: [3.32, -.05, 7.42], r: 1.42 }, SLIT = -7.62;
/* edge of the eye opening, as heights over the eye's middle for a sideways place t from -1 (nose) to 1 (temple) */
const lidU = t => { const a = clamp(t, -1, 1); return .74 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a + .08) / 1.08, 2.3)), .8) + .10 * a - .02; }, lidL = t => { const a = clamp(t, -1, 1); return -.56 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a - .16) / 1.16, 2.2)), .85) + .10 * a - .02; };
const HW = 1.58;
const skull = [
  [ell([0, 3.0, -1.5], [7.55, 9.4, 9.5]), 0], [ell([2.7, 5.6, -2.4], [4.75, 5.5, 7.6]), 3.0], [ell([0, 4.9, 1.5], [6.6, 5.9, 8.35]), 2.6], [ell([0, .6, -4.8], [6.9, 6.6, 6.3]), 2.5]];
const face = [
  [ell([0, -3.4, 2.6], [5.75, 8.6, 7.0]), 2.0], // middle of the face
  [cone([4.55, -6.4, 0], [1.5, -11.1, 6.9], 1.3, 1.3), 3.2], // jaw line
  [cone([5.7, -.6, -.7], [4.6, -6.4, -.1], 1.25, 1.35), 2.0],
  [ell([3.95, -5.0, 2.6], [1.9, 4.6, 3.4], [0, 0, .16]), 2.6],
  [ell([0, -11.0, 7.75], [2.1, 1.75, 1.95]), 2.4], // chin
  [ell([2.5, -8.9, 5.7], [2.5, 2.5, 2.9], [0, .4, .3]), 2.6],
  [ell([4.55, -2.3, 5.75], [2.1, 1.5, 2.2], [0, .6, .2]), 2.6], // cheekbone
  [cone([5.5, -1.75, 4.2], [6.7, -1.35, -.4], .8, .6), 1.8],
  [ell([3.1, -4.6, 6.8], [2.3, 3.0, 2.05], [0, .35, 0]), 2.6], // cheek
  [cone([1.0, 1.8, 8.75], [4.6, 2.1, 6.85], .8, .7), 2.4], // brow
  [ell([0, 1.9, 8.55], [1.9, 1.6, 1.45]), 2.0],
  [ell([0, -6.7, 6.75], [3.7, 3.3, 3.55]), 2.0]]; // teeth make the mouth stand out
const nose = [[cone([.6, -.4, 8.3], [1.0, -3.6, 9.0], .75, .95), 1.7], [cone([0, .75, 8.95], [0, -3.2, 10.95], .55, .74), 1.5], [ell([0, -3.9, 11.15], [1.0, .92, 1.15]), .8], [ell([.38, -3.95, 11.45], [.6, .6, .62]), .6], [ell([1.16, -4.25, 10.0], [.56, .74, 1.1], [0, -.3, 0]), .55], [cone([0, -4.8, 11.1], [0, -5.25, 9.9], .32, .5), .5]];
const lipU = path(spline([[2.95, -7.42, 8.6], [2.1, -7.36, 9.5], [1.1, -7.2, 10.02], [.42, -7.1, 10.28], [0, -7.18, 10.3]], 14), Array.from({ length: 15 }, (_, i) => { const t = i / 14; return lerp(.18, .44, smooth(0, .75, t)); }), .12);
const lipL = path(spline([[2.9, -7.52, 8.6], [2.0, -7.98, 9.4], [1.05, -8.16, 9.92], [0, -8.22, 10.1]], 14), Array.from({ length: 15 }, (_, i) => { const t = i / 14; return lerp(.18, .55, smooth(0, .8, t)); }), .12);
/* where the lips meet */
const slit = x => SLIT + .06 * smooth(0, 1.2, x) + .1 * smooth(1.6, 3.0, x);
const cutN = ell([.56, -5.12, 10.55], [.33, .75, .6], [.1, -.35, .12]);
const socket = ell([3.45, .35, 9.35], [2.35, 1.35, 1.55], [0, .35, .06]), lidS = sph(EYE.c, EYE.r + .3), eyeB = sph(EYE.c, EYE.r + .012);
/* ear, in its own flat space: u to the back, v up, w away from the head */
const E0 = [7.05, -1.35, -1.9], earIn = (x, y, z) => { x -= E0[0]; y -= E0[1]; z -= E0[2]; const ca = Math.cos(.5), sa = Math.sin(.5), ct = Math.cos(.2), st = Math.sin(.2); /* stands off the head by half a radian, leans back a little */ const b = -z * ca + x * sa, w = z * sa + x * ca, u = b * ct + y * -st, v = y * ct + b * st; return [u, v, w]; };
const helix = path(spline([[.35, -.2, .15], [-.55, .25, .55], [-.85, 1.35, .75], [-.1, 2.75, .8], [1.25, 3.05, .8], [2.25, 2.0, .85], [2.35, .5, .85], [1.95, -1.0, .75], [1.2, -2.2, .55]], 26), Array.from({ length: 27 }, (_, i) => lerp(.27, .3, i / 26)), .1), anti = path(spline([[.35, 2.0, .5], [1.15, 1.35, .7], [1.4, .1, .78], [1.05, -1.0, .72], [.35, -1.5, .62]], 14), Array(15).fill(.26), .12), lobe = ell([.45, -2.55, .42], [.82, .85, .34]), plate = ell([.75, .35, .25], [1.65, 2.75, .32]), trag = ell([-.78, -.75, .45], [.36, .55, .4]), conch = ell([.35, -.35, .75], [.92, 1.15, .72]), stem = ell([.1, .1, -.5], [.9, 2.0, .9]);
const ear = (x, y, z) => { const [u, v, w] = earIn(x, y, z); if (u * u + v * v + w * w > 42) return Math.sqrt(u * u + v * v + w * w) - 3.8; let d = smin(plate(u, v, w), stem(u, v, w), .5); d = smin(d, helix(u, v, w), .28); d = smin(d, anti(u, v, w), .4); d = smin(d, lobe(u, v, w), .5); d = smax(d, -conch(u, v, w), .3); return smin(d, trag(u, v, w), .35); };
/* neck, down to where the body takes over */
const neck = [[cone([0, -7, -2.7], [0, -20, -3.9], 4.5, 4.95), 2.6], [cone([5.3, -4.6, -3.6], [1.0, -19.5, 1.0], 1.25, .9), 2.2], [cone([2.2, 0, -8.2], [2.6, -19, -6.6], 2.6, 3.4), 3.2], [cone([0, -12, 1.4], [0, -17, .55], 1.2, 1.3), 1.6]];
function mouthless(x, y, z) { let d = 1e9; for (const [f, k] of skull) d = d === 1e9 ? f(x, y, z) : smin(d, f(x, y, z), k); for (const [f, k] of face) d = smin(d, f(x, y, z), k); return d; }
function headCu(x, y, z, o = {}) {
  let d = mouthless(x, y, z); d = smin(d, ell2(x, y, z), 1.6);
  d = smax(d, -socket(x, y, z), 1.5); // eye sockets
  for (const [f, k] of nose) d = smin(d, f(x, y, z), k);
  if (z > 6 && y < -4 && y > -11.5) { d = smax(d, -phil(x, y, z), .5); d = smin(d, lipU(x, y, z), .34); d = smin(d, lipL(x, y, z), .34); d = smax(d, -sulc(x, y, z), .9); }
  if (z > 8.5 && y < -3.5) d = smax(d, -cutN(x, y, z), .3);
  /* eyelids: a shell over the ball with an almond cut out of it */
  { const ex = x - EYE.c[0], ey = y - EYE.c[1], ez = z - EYE.c[2], r = Math.sqrt(ex * ex + ey * ey + ez * ez); if (r < 6) { d = smin(d, lidS(x, y, z), .75); const t = ex / HW; /* fold above the lid */ const fy = lidU(t) * .9 + .52 - .1 * t * t, fo = Math.hypot((ey - fy) * 1.0, (r - EYE.r - .5)) - .16; if (Math.abs(t) < 1.15 && ez > 0) d = smax(d, -Math.max(fo, Math.abs(t) - 1.05), .3); /* inner corner */ d = smin(d, carunc(x, y, z), .2); if (ez > -.6) { const up = ey - lidU(t), lo = lidL(t) - ey, al = Math.max(up, lo) * .9, side = Math.abs(ex) - HW; d = smax(d, -Math.max(Math.max(al, side * .6), .1 - ez), .16); } d = Math.max(d, -eyeB(x, y, z)); } }
  if (x > 4.5 && z < 3 && y > -6.5 && y < 4) d = smin(d, ear(x, y, z), .45);
  if (y < 2) { let n = 1e9; for (const [f, k] of neck) n = n === 1e9 ? f(x, y, z) : smin(n, f(x, y, z), k); d = smin(d, n, 1.7); }
  /* the mouth: a thin slit into a hollow */
  if (z > 1 && y < -4 && y > -11.5) { const sl = Math.max(Math.abs(y - slit(x)) - .05 * smooth(3.0, 2.2, x) - .012, x - 2.95, 4 - z); d = smax(d, -sl, .1); d = smax(d, -cav(x, y, z), .15); }
  return d;
}
/* how far the bare skull reaches in a direction, for hair and hats */
const reach = d => { let r = 17; for (let i = 0; i < 80; i++) { const p = [Math.abs(d[0]) * r, d[1] * r, d[2] * r], f = smin(mouthless(...p), ell2(...p), 1.6); if (f < .004) break; r -= f * .6; } return r; };
const cav = ell([0, -7.7, 5.7], [2.75, 1.7, 3.1]), ell2 = ell([0, -9.2, 3.2], [3.6, 2.6, 4.2]), phil = cone([0, -5.55, 10.85], [0, -6.6, 11.0], .3, .42), sulc = ell([0, -9.5, 10.75], [1.8, .5, .85]), nasl = path(spline([[2.2, -4.4, 9.75], [3.05, -5.6, 9.5], [3.75, -7.0, 8.7]], 6), [.12, .16, .2, .2, .18, .14, .08], .1), carunc = ell([1.92, -.17, 8.12], [.3, .26, .42]);
const head = (x, y, z) => headCu(Math.abs(x) * 100, y * 100, z * 100) / 100;
const lipK = (x, y, z) => { x = Math.abs(x) * 100; y *= 100; z *= 100; const d = Math.min(lipU(x, y, z), lipL(x, y, z)); return smooth(.17, .02, d) * smooth(3.15, 2.7, x) * smooth(8.2, 8.7, z); };
module.exports = { reach, lipK, head, headCu, EYE, HW, lidU, lidL, slit, SLIT, earIn, ear };
