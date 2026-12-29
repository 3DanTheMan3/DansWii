import json
d=json.load(open('/home/claude/sculpt/toon.json'))
hand={k:d[k] for k in ('n','t','l','lo','hi','fin','sp')}
src=r'''/* The skeleton inside every person: hips, back, chest, neck, collar bones, shoulders, elbows, turning forearms, wrists, three joints in each finger and thumb, hips, knees, ankles and toes.
   One bending mesh covers the body, so nothing comes apart when a joint moves. Lengths are in meters for someone 1.5 m tall. */
const Rig = {
  /* bones. A side starts at 4 for the left arm and leg, 16 for the right, each finger bone from 30 */
  PEL: 0, SPI: 1, CHE: 2, NEK: 3, side: s => s > 0 ? 4 : 16, UA: 0, UT: 1, ELB: 2, FA: 3, FT: 4, HAN: 5, TH: 6, KNE: 7, SHI: 8, FOO: 9, TOE: 10, CLA: 11, hip: s => s > 0 ? 28 : 29, fing: s => s > 0 ? 30 : 45,
  ARM: [.235, .225], LEG: [.312, .312],
  w: new Float32Array(72), tl: [], add(b, v) { if (v <= 0) return; if (!this.w[b]) this.tl.push(b); this.w[b] += v; },
  /* the four strongest bones of a point, as bytes that sum to 255 */
  pick(J, W) { const w = this.w, t = this.tl; t.sort((a, b) => w[b] - w[a]); const n = Math.min(4, t.length); let s = 0, r = 255; for (let i = 0; i < n; i++) s += w[t[i]]; const o = []; for (let i = 0; i < n; i++) { const v = Math.round(w[t[i]] / s * 255); o.push(v); r -= v; } if (n) o[0] += r; for (let i = 0; i < 4; i++) { J.push(i < n ? t[i] : 0); W.push(i < n ? o[i] : 0); } for (const b of t) w[b] = 0; t.length = 0; },
  /* from one bone to the next across a joint, with a bone half way in between so that the bend stays round */
  joint(a, m, b, t, v = 1) { const k = 1 - t; this.add(a, k * k * v); this.add(m, 2 * k * t * v); this.add(b, t * t * v); },
  /* a frame at o with y along the bone and x as near to xr as it can be */
  frame(o, y, xr, k = 1) { const d = V.dot(xr, y), x = V.norm([xr[0] - y[0] * d, xr[1] - y[1] * d, xr[2] - y[2] * d]), z = V.cross(x, y); return new Float32Array([x[0] * k, x[1] * k, x[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, z[0] * k, z[1] * k, z[2] * k, 0, o[0], o[1], o[2], 1]); },
  /* a turn about a line through p */
  spin(p, ax, t) { const c = Math.cos(t), s = Math.sin(t), k = 1 - c, [x, y, z] = ax, m = [x * x * k + c, y * x * k + z * s, z * x * k - y * s, 0, x * y * k - z * s, y * y * k + c, z * y * k + x * s, 0, x * z * k + y * s, y * z * k - x * s, z * z * k + c, 0, 0, 0, 0, 1]; for (let i = 0; i < 3; i++) m[12 + i] = p[i] - (m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2]); return m; },

  /* a sleeve, arm or leg as one smooth tube. P: [radius, how far along], q: joints to bend smoothly at. col(x, y, z, along) in the tube's own space */
  tube(P, joints, colr, sf, o = {}) {
    const n = P.length, h = [], m = []; for (let i = 0; i < n - 1; i++) h.push([(P[i + 1][0] - P[i][0]), (P[i + 1][1] - P[i][1])]); /* round corners without overshooting */ const L = h.map(q => Math.hypot(q[0], q[1]) || 1e-6); for (let i = 0; i < n; i++) { if (!i || i === n - 1) { const q = h[i ? i - 1 : 0]; m.push([q[0], q[1]]); continue; } const a = h[i - 1], b = h[i], la = L[i - 1], lb = L[i], t = [(a[0] / la + b[0] / lb) / 2, (a[1] / la + b[1] / lb) / 2], sharp = (a[0] * b[0] + a[1] * b[1]) / la / lb < .35 ? .15 : 1; m.push([t[0] * sharp, t[1] * sharp]); }
    const R0 = []; for (let i = 0; i < n - 1; i++) { let k = Math.max(1, Math.ceil(L[i] / (Prim.k < 1 ? .05 : .02))); for (const j of joints) if (P[i][1] < j + .06 && P[i + 1][1] > j - .06) k = Math.max(k, Math.ceil(L[i] / (Prim.k < 1 ? .024 : .0085))); for (let c = 0; c < k; c++) { const t = c / k, t2 = t * t, t3 = t2 * t, A = 2 * t3 - 3 * t2 + 1, B = t3 - 2 * t2 + t, C = -2 * t3 + 3 * t2, D = t3 - t2, l = L[i], s0 = i ? l : 1, s1 = i < n - 2 ? l : 1; R0.push([Math.max(0, A * P[i][0] + B * m[i][0] * s0 + C * P[i + 1][0] + D * m[i + 1][0] * s1), A * P[i][1] + B * m[i][1] * s0 + C * P[i + 1][1] + D * m[i + 1][1] * s1]); } } R0.push(P[n - 1]);
    const nv = R0.length - 1, seg = Prim.k < 1 ? 10 : Prim.hd ? 24 : 16, p = [], N = [], U = [], ix = [], S = o.shape; for (let j = 0; j <= nv; j++) { const a = R0[Math.max(0, j - 1)], b = R0[Math.min(nv, j + 1)], dr = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dr, ds) || 1; for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, c = Math.cos(t), s = Math.sin(t), r = R0[j][0] + (S ? S(t, R0[j][1]) : 0); p.push(c * r, R0[j][1], s * r); N.push(c * ds / l, -dr / l, s * ds / l); U.push(i / seg, j / nv); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; ix.push(a, c, d, a, d, b); } return new Geo().add({ p, n: N, u: U, i: ix }, null, colr, sf);
  },

  /* ---------- the hand: sculpted by tools/sculpt ---------- */
  H: @@HAND@@,
  D: '@@DATA@@',
  hand() { if (this.hd) return this.hd; const h = this.H, s = atob(this.D), b = i => s.charCodeAt(i), P = [], N = [], A = [], T = [], L = []; let o = 0; for (let i = 0; i < h.n; i++) { for (let j = 0; j < 3; j++, o += 2) P.push(h.lo[j] + (b(o) | b(o + 1) << 8) / 4095 * (h.hi[j] - h.lo[j])); const q = V.norm([b(o) - 128, b(o + 1) - 128, b(o + 2) - 128]); N.push(...q); o += 3; A.push(b(o++) / 255); } for (let i = 0; i < h.t * 3; i++, o += 2) T.push(b(o) | b(o + 1) << 8); for (let i = 0; i < h.l * 3; i++, o += 2) L.push(b(o) | b(o + 1) << 8); return this.hd = { n: h.n, P, N, A, T, L }; },
  /* which finger bones hold a point of the hand */
  holdHand(x, y, z, palm, fb) {
    const F = this.H.fin; let bi = 0, bd = 1e9, bs = 0, bj = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const a = F[i][j], c = F[i][j + 1], d = V.sub(c, a), l = V.len(d), q = [x - a[0], y - a[1], z - a[2]], t = V.dot(q, d) / l, tc = clamp(t, 0, l), e = Math.hypot(q[0] - d[0] / l * tc, q[1] - d[1] / l * tc, q[2] - d[2] / l * tc) - (i === 4 ? .0015 : 0); if (e < bd - 1e-7) { bd = e; bi = i; bj = j; bs = t; } }
    const P = F[bi], k = fb + bi * 3, l0 = V.dist(P[0], P[1]), l1 = V.dist(P[1], P[2]), s = bj === 0 ? bs : bj === 1 ? l0 + bs : l0 + l1 + bs, a = bi < 4 ? smooth(-.006, .007, s) : smooth(-.002, .017, s) * smooth(.026, .015, bd), c = smooth(l0 - .0055, l0 + .0055, s), d = smooth(l0 + l1 - .005, l0 + l1 + .005, s); this.add(palm, 1 - a); this.add(k, a * (1 - c)); this.add(k + 1, a * c * (1 - d)); this.add(k + 2, a * c * d);
  },
  /* finger poses: how far the three joints of the fingers bend, how much they spread, the three joints of the thumb and how far it turns under. 0 easy, 1 around a handle, 2 a fist, 3 flat and spread */
  GRIP: [[.22, .3, .2, .03, .12, .16, .14, .1], [.85, .85, .45, -.02, .34, .42, .4, .5], [1.42, 1.5, .85, -.05, .5, .6, .7, .75], [-.12, -.16, -.12, .13, -.1, -.12, -.1, -.15]],
};
/* gathers the parts of one bending mesh */
class Bag {
  constructor() { this.v = []; this.ix = []; this.J = []; this.W = []; this.lo = null; this.n = 0; }
  /* hold(x, y, z, i): says which bones hold a point, through Rig.add. m moves the shape first */
  geo(g, hold, flip) { const v = g.v, n = v.length / 12; for (let i = 0; i < n; i++) { const o = i * 12; hold(v[o], v[o + 1], v[o + 2], i); Rig.pick(this.J, this.W); } for (let i = 0; i < v.length; i++) this.v.push(v[i]); if (flip) for (let i = this.v.length - v.length; i < this.v.length; i += 12) { this.v[i] = -this.v[i]; this.v[i + 3] = -this.v[i + 3]; } const I = g.ix, k = this.n; for (let i = 0; i < I.length; i += 3) flip ? this.ix.push(I[i] + k, I[i + 2] + k, I[i + 1] + k) : this.ix.push(I[i] + k, I[i + 1] + k, I[i + 2] + k); this.n += n; return this; }
  mesh() { return R.skinMesh(this.v, this.ix, this.J, this.W, this.lo); }
}
'''
src=src.replace('@@HAND@@',json.dumps(hand,separators=(',',':'))).replace('@@DATA@@',d['d'])
open('/home/claude/parlor/rig.js','w').write(src)
