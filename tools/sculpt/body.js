/* the body, in hundredths of a meter from the hip point. One half; the other is its mirror. Arms rest slanted down, legs straight */
const { V, ell, sph, cone, path, spline, smin, smax, smooth, clamp, lerp, noise } = require('./sdf.js'); const HD = require('./head.js');
const HS = .83, HO = [0, 54.7, 1.7]; // size and place of the head
const S = [14.6, 36.6, -.6], A1 = .76, A2 = .70, dU = [Math.sin(A1), -Math.cos(A1), 0], E = V.mad(S, dU, 23.5), dF = V.norm([Math.sin(A2), -Math.cos(A2), .13]), W = V.mad(E, dF, 20.3), LH = [7.4, -3.5, 0], LK = V.mad(LH, V.norm([.045, -1, .0]), 31.2), LA = V.mad(LK, V.norm([.035, -1, -.03]), 31.2);
/* frames: x to the front (thumb side), y along the limb, z to the outside (back of the hand) */
const fr = (o, y, x0) => { const x = V.norm(V.sub(x0, V.mul(y, V.dot(x0, y)))), z = V.cross(x, y); return { o, x, y, z, p: (a, b, c) => [o[0] + x[0] * a + y[0] * b + z[0] * c, o[1] + x[1] * a + y[1] * b + z[1] * c, o[2] + x[2] * a + y[2] * b + z[2] * c], q: (X, Y, Z) => { X -= o[0]; Y -= o[1]; Z -= o[2]; return [X * x[0] + Y * x[1] + Z * x[2], X * y[0] + Y * y[1] + Z * y[2], X * z[0] + Y * z[1] + Z * z[2]]; } }; };
const FU = fr(S, dU, [0, 0, 1]), FF = fr(E, dF, [0, 0, 1]), FH = fr(W, dF, [0, 0, 1]);
/* an ellipsoid that lies along a limb */
const inF = (F, c, r) => { const e = ell(c, r); return (x, y, z) => { const q = F.q(x, y, z); return e(q[0], q[1], q[2]); }; };
const torso = [
  [ell([0, 22.5, -.3], [11.4, 17.5, 8.7]), 0], // ribs
  [ell([0, 9.5, -.3], [11.0, 14, 7.7]), 6], // belly
  [ell([0, -.6, -.6], [12.0, 9.6, 8.6]), 7], // hips
  [ell([5.7, -4.8, -4.4], [6.2, 7.0, 5.8]), 5], // seat
  [ell([5.6, 30.2, 4.3], [6.8, 5.2, 3.3], [.16, .24, -.2]), 5], // chest
  [cone([2.0, 43, -2.8], [11.6, 38.9, -1.6], 3.0, 2.4), 6], // neck to shoulder
  [ell([4.5, 35.6, 2.2], [8.6, 5.0, 4.6]), 5], [cone([1.5, 39.0, 5.2], [13.2, 39.8, .2], .62, .75), 2.0], // collar bone
  [ell([9.0, 25.0, -3.6], [4.6, 11.5, 4.7], [0, 0, -.1]), 5], // back
  [ell([6.4, 31.4, -7.0], [4.4, 5.6, 2.0], [-.1, -.2, .1]), 5], // shoulder blade
  [ell([9.0, 35.4, -.6], [6.6, 4.3, 5.4]), 6]];
const arm = [
  [cone(S, V.mad(S, dU, 9), 4.0, 3.5), 3.2], [inF(FU, [0, 2.2, .3], [4.3, 7.2, 3.75]), 3.0], // shoulder cap
  [cone(V.mad(S, dU, 4), E, 3.6, 3.0), 3.0], [inF(FU, [1.0, 13.4, -.3], [2.7, 6.8, 2.6]), 2.6], [inF(FU, [-1.1, 12.2, .5], [2.55, 7.6, 2.65]), 2.6], // biceps, triceps
  [sph(V.mad(E, [0, 0, -1], .4), 2.85), 1.6], [cone(E, V.mad(E, dF, 9), 3.0, 2.85), 1.4], [inF(FF, [1.1, 4.6, .55], [2.35, 6.2, 2.3]), 1.6], [inF(FF, [-.7, 5.4, -.55], [2.4, 6.6, 2.2]), 1.6],
  [cone(V.mad(E, dF, 8), W, 2.75, 1.78, { n: FF.z, k: .8 }), 1.6], [inF(FF, [0, 19.2, 0], [2.42, 3.0, 1.72]), 1.2]];
const dl = V.norm(V.sub(LA, LK)), dt = V.norm(V.sub(LK, LH)), leg = [
  [cone(V.add(LH, [.1, -1, 0]), LK, 6.7, 4.1), 5], [ell([8.2, -14.5, 1.7], [5.2, 14, 5.0], [0, 0, .04]), 4], [ell([7.4, -16, -2.4], [4.8, 13, 4.5], [0, 0, .04]), 4], [ell([5.0, -9, .3], [4.4, 10, 5.0], [0, 0, .05]), 4],
  [ell(V.add(LK, [0, .2, 1.5]), [3.0, 3.6, 2.8]), 3.0], [cone(LK, V.mad(LK, dl, 14), 3.9, 3.3), 3], [ell(V.add(V.mad(LK, dl, 9.2), [.9, 0, -2.0]), [3.2, 7.8, 3.0]), 3], [ell(V.add(V.mad(LK, dl, 9.6), [-1.1, 0, -1.8]), [2.9, 7.8, 3.0]), 3], [cone(V.mad(LK, dl, 13), LA, 3.1, 2.35), 3],
  [ell(V.add(LA, [.4, .3, 0]), [2.8, 2.4, 2.8]), 2.0], [cone(LA, V.add(LA, [.6, -5.2, 9]), 2.6, 2.2), 3], [cone(LA, V.add(LA, [0, -5.2, -2.4]), 2.2, 2.7), 3], [cone(V.add(LA, [.3, -5.6, 8]), V.add(LA, [-.4, -6.5, 14.5]), 2.6, 1.5), 1.6]];
/* the hand, in its own frame: y to the fingertips, x to the thumb, z to the back */
const FIN = [ // knuckle, turn sideways, curl of three joints, lengths, thickness
  [[2.42, 7.3, .1], .07, [.16, .2, .14], [3.55, 2.15, 1.75], [.78, .71, .64]], [[.82, 7.65, .28], .015, [.18, .24, .16], [4.0, 2.55, 1.85], [.8, .73, .65]], [[-.8, 7.35, .22], -.05, [.2, .26, .17], [3.7, 2.4, 1.8], [.76, .69, .61]], [[-2.28, 6.75, -.02], -.13, [.22, .27, .18], [2.95, 1.8, 1.6], [.67, .6, .54]]];
const fj = FIN.map(([o, a, c, L, r]) => { const P = [o]; let q = o, b = 0; for (let i = 0; i < 3; i++) { b += c[i]; const d = [Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), -Math.sin(b)]; q = V.mad(q, d, L[i]); P.push(q); } return { P, r }; });
const TH = { P: [[1.55, 1.7, -.75], [3.35, 4.35, -1.55], [4.25, 6.75, -1.95], [4.55, 8.75, -2.2]], r: [1.2, .92, .8, .66] };
const palm = [[ell([.1, 4.2, -.1], [3.1, 4.2, 1.15]), 0], [cone([0, -.5, 0], [.15, 3, 0], 1.7, 1.9, { n: [0, 0, 1], k: .62 }), 1.6], [ell([1.75, 3.0, -.85], [1.35, 2.6, 1.15], [0, 0, -.42]), 1.2], [ell([-1.75, 3.2, -.6], [1.15, 2.9, 1.05], [0, 0, .08]), 1.1], ...FIN.map(([o]) => [cone([o[0] * .55, 2.4, .12], [o[0], o[1] - .15, o[2]], .78, .85), .75])];
const thumb = [cone(TH.P[0], TH.P[1], 1.15, .93), cone(TH.P[1], TH.P[2], .9, .79), cone(TH.P[2], TH.P[3], .78, .62)];
const fingers = fj.map(({ P, r }) => { const a = [cone(P[0], P[1], r[0] + .06, r[1], { n: [0, 0, 1], k: 1 }), cone(P[1], P[2], r[1], r[2]), cone(P[2], P[3], r[2], r[2] - .1)], k1 = sph(V.add(P[1], [0, 0, .06]), r[1] + .05), k2 = sph(V.add(P[2], [0, 0, .05]), r[2] + .04); return (x, y, z) => { let d = smin(a[0](x, y, z), a[1](x, y, z), .35); d = smin(d, a[2](x, y, z), .3); d = smin(d, k1(x, y, z), .3); return smin(d, k2(x, y, z), .25); }; });
/* nails */
const nail = [...fj.map(({ P, r }) => [P[2], P[3], r[2]]), [TH.P[2], TH.P[3], TH.r[3]]].map(([a, b, r], i) => { const y = V.norm(V.sub(b, a)), up = i === 4 ? V.norm([.45, 0, .9]) : [0, 0, 1], z = V.norm(V.sub(up, V.mul(y, V.dot(up, y)))), x = V.cross(y, z), c = V.mad(V.mad(a, y, V.len(V.sub(b, a)) * .86), z, r * .82); return (px, py, pz) => { const q = [px - c[0], py - c[1], pz - c[2]], u = V.dot(q, x) / (r * .78), v = V.dot(q, y) / (r * .98), w = V.dot(q, z) / (r * .5); return Math.pow(Math.abs(u), 3) + Math.pow(Math.abs(v), 3) + w * w * w * w; }; });
const hand = (x, y, z) => { let d = 1e9; for (const [f, k] of palm) d = d === 1e9 ? f(x, y, z) : smin(d, f(x, y, z), k); let t = smin(thumb[0](x, y, z), thumb[1](x, y, z), .4); t = smin(t, thumb[2](x, y, z), .35); d = smin(d, t, 1.0); let g = 1e9; for (const f of fingers) g = smin(g, f(x, y, z), .14); d = smin(d, g, .55); for (const n of nail) { const q = n(x, y, z); if (q < 3) d += .05 * smooth(1.15, .8, q) - .075 * smooth(1.7, 1.2, q) * smooth(.95, 1.2, q); } return d; };
const chain = (L, x, y, z, k0) => { let d = 1e9; for (const [f, k] of L) d = d === 1e9 ? f(x, y, z) : smin(d, f(x, y, z), k); return d; };
const bodyTu = (x, y, z, o = {}) => { let d = chain(torso, x, y, z); if (!o.noArm) { const a = chain(arm, x, y, z); d = smin(d, a, 4); } if (y < 14) d = smin(d, chain(leg, x, y, z), 4); if (y < 2) d = smax(d, -cleft(x, y, z), 1.4); if (o.neck) { if (y > 31) d = smin(d, smin(neckA(x, y, z), neckB(x, y, z), 4), 3); } else if (!o.noHead && y > 31) { const h = HD.headCu((x - HO[0]) / HS, (y - HO[1]) / HS, (z - HO[2]) / HS) * HS; d = smin(d, h, 3); } if (!o.noArm && !o.noHand) { const q = FH.q(x, y, z); if (q[1] > -4 && Math.hypot(q[0], q[1] - 6, q[2]) < 16) d = smin(d, hand(q[0], q[1], q[2]), .9); } return d; };
const neckA = cone([0, 52, -.6], [0, 38.1, -1.55], 3.6, 4.15), neckB = cone([1.75, 52, -5.0], [2.15, 39, -3.8], 2.05, 2.85);
const cleft = cone([0, -6, -11.6], [0, -15, -6.6], .5, .7);
const body = (x, y, z) => bodyTu(Math.abs(x) * 100, y * 100, z * 100) / 100;
module.exports = { body, bodyTu, HS, HO, S, E, W, dU, dF, FU, FF, FH, LH, LK, LA, dt, dl, fj, TH, FIN, nail, hand, torso, arm, leg, chain };
