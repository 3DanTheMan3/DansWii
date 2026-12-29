'use strict';
/* Parlor engine: maths, geometry, a small WebGL2 renderer with shadows, sky, water and particles. */
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeBack = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
  damp: (a, b, k, dt) => { const t = 1 - Math.exp(-k * dt); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; },
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
};

/* Matrices are column-major Float32Array(16). M() starts an identity; methods return new matrices. */
const M = {
  id: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  t(m, x, y, z) {
    const o = new Float32Array(m);
    o[12] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[13] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[14] = m[2] * x + m[6] * y + m[10] * z + m[14];
    return o;
  },
  s(m, x, y = x, z = x) { const o = new Float32Array(m); for (let i = 0; i < 4; i++) { o[i] *= x; o[4 + i] *= y; o[8 + i] *= z; } return o; },
  rx(m, a) { const c = Math.cos(a), s = Math.sin(a), o = new Float32Array(m); for (let i = 0; i < 4; i++) { o[4 + i] = m[4 + i] * c + m[8 + i] * s; o[8 + i] = m[8 + i] * c - m[4 + i] * s; } return o; },
  ry(m, a) { const c = Math.cos(a), s = Math.sin(a), o = new Float32Array(m); for (let i = 0; i < 4; i++) { o[i] = m[i] * c - m[8 + i] * s; o[8 + i] = m[8 + i] * c + m[i] * s; } return o; },
  rz(m, a) { const c = Math.cos(a), s = Math.sin(a), o = new Float32Array(m); for (let i = 0; i < 4; i++) { o[i] = m[i] * c + m[4 + i] * s; o[4 + i] = m[4 + i] * c - m[i] * s; } return o; },
  at: (x, y, z, ry = 0, s = 1) => { const c = Math.cos(ry) * s, n = Math.sin(ry) * s, o = new Float32Array(16); o[0] = c; o[2] = -n; o[5] = s; o[8] = n; o[10] = c; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o; },
  basis: (x, y, z, p) => new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]),
  quat(q, p, s = 1) {
    const [x, y, z, w] = q, o = new Float32Array(16);
    o[0] = (1 - 2 * (y * y + z * z)) * s; o[1] = 2 * (x * y + z * w) * s; o[2] = 2 * (x * z - y * w) * s;
    o[4] = 2 * (x * y - z * w) * s; o[5] = (1 - 2 * (x * x + z * z)) * s; o[6] = 2 * (y * z + x * w) * s;
    o[8] = 2 * (x * z + y * w) * s; o[9] = 2 * (y * z - x * w) * s; o[10] = (1 - 2 * (x * x + y * y)) * s;
    o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
  },
  pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
  dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
  /* A unit-length Y-up part stretched from a to b. */
  seg(a, b, r, r2 = r) {
    const d = V.sub(b, a), l = V.len(d) || 1e-4, y = V.mul(d, 1 / l);
    let x = V.cross(y, Math.abs(y[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); x = V.norm(x); const z = V.cross(x, y);
    return new Float32Array([x[0] * r, x[1] * r, x[2] * r, 0, d[0], d[1], d[2], 0, z[0] * r2, z[1] * r2, z[2] * r2, 0, a[0], a[1], a[2], 1]);
  },
  look(e, t, u = [0, 1, 0]) {
    const z = V.norm(V.sub(e, t)), x = V.norm(V.cross(u, z)), y = V.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(r, n, f) { const o = new Float32Array(16); o[0] = o[5] = 1 / r; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  inv(m) {
    const o = new Float32Array(16), a = m;
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  },
};
const Q = {
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  axis: (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; },
  norm: q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
};

const LIN = {};
/* '#rrggbb' to linear rgb, cached. */
function col(h) {
  if (typeof h !== 'string') return h;
  let c = LIN[h];
  if (!c) { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; c = LIN[h] = [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; }
  return c;
}
const mixHex = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };

/* ---------- geometry ---------- */
const Prim = {
  k: 1, n(v, lo = 3) { return this.k === 1 ? v : Math.max(Math.min(v, lo), Math.round(v * this.k)); }, /* k below 1 builds a lighter copy of the same shape, for things seen small */
  grid(nu, nv, f, flip) { // f(u,v)->[pos,nrm]
    const p = [], n = [], u = [], i = [];
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) { const r = f(a / nu, b / nv); p.push(...r[0]); n.push(...r[1]); u.push(a / nu, b / nv); }
    const w = nu + 1;
    for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const q = b * w + a; flip ? i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w) : i.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    return { p, n, u, i };
  },
  /* a surface given only by its points; normals are worked out. wrap: the u direction closes on itself */
  surf(nu, nv, f, flip, wrap) { nu = Prim.n(nu, 5); nv = Prim.n(nv, 3);
    const e = .5 / nu, h = .5 / nv; return Prim.grid(nu, nv, (u, v) => { const a = f(wrap ? (u + 1 - e) % 1 : Math.max(0, u - e), v), b = f(wrap ? (u + e) % 1 : Math.min(1, u + e), v), c = f(u, Math.max(0, v - h)), d = f(u, Math.min(1, v + h)); let n = V.cross(V.sub(d, c), V.sub(b, a)); if (V.len(n) < 1e-9) { const m = f(u, clamp(v, .02, .98)); n = V.cross(V.sub(f(u, clamp(v + h, .02, .98)), f(u, clamp(v - h, .02, .98))), V.sub(b, a)); if (V.len(n) < 1e-9) n = v < .5 ? [0, 1, 0] : [0, -1, 0]; } n = V.norm(n); return [f(u, v), flip ? V.mul(n, -1) : n]; }, flip);
  },
  /* stacked outlines: rings [[y, halfWidth, halfDepth, x?, z?, square?], ...] bottom to top, smoothed between */
  loft(rings, seg = 24, sub = 4, dent) {
    const N = rings.length - 1, at = v => { const q = clamp(v, 0, 1) * N, i = Math.min(N - 1, q | 0), t = q - i, P = k => rings[clamp(k, 0, N)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), o = []; for (let k = 0; k < 6; k++) { const A = a[k] || 0, B = b[k] || 0, C = c[k] || 0, D = d[k] || 0, m0 = (C - A) / 2, m1 = (D - B) / 2; o.push((2 * t * t * t - 3 * t * t + 1) * B + (t * t * t - 2 * t * t + t) * m0 + (3 * t * t - 2 * t * t * t) * C + (t * t * t - t * t) * m1); } return o; };
    return Prim.surf(seg, N * sub, (u, v) => { const r = at(1 - v), a = u * TAU, c = Math.cos(a), n = Math.sin(a), e = 1 - clamp(r[5], 0, .6), sx = Math.sign(c) * Math.pow(Math.abs(c), e), sz = Math.sign(n) * Math.pow(Math.abs(n), e), k = dent ? 1 + dent(a, r[0], 1 - v) : 1; return [r[3] + sx * Math.max(0, r[1]) * k, r[0], r[4] + sz * Math.max(0, r[2]) * k]; }, true, true);
  },
  /* a tube along points, tapered; flat squashes it into a ribbon-like lock facing side */
  tube(P, r0, r1, seg = 6, flat = 1, side) { if (Prim.k < 1) { seg = Prim.n(seg, 4); if (P.length > 5) P = P.filter((p, i) => i % 2 === 0 || i === P.length - 1); }
    const n = P.length - 1; let S = side || [0, 1, 0]; const F = P.map((p, i) => { const d = V.norm(V.sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)])); let x = V.cross(d, S); x = V.len(x) < .01 ? V.cross(d, [1, 0, 0]) : x; x = V.norm(x); return [p, x, V.cross(x, d)]; });
    return Prim.grid(seg, n, (u, v) => { const i = Math.round(v * n), [p, x, z] = F[i], a = u * TAU, t = i / n, r = typeof r1 === 'function' ? r1(t) * r0 : lerp(r0, r1, t), c = Math.cos(a), k = Math.sin(a), q = V.add(V.mul(x, c * r), V.mul(z, k * r * flat)); return [V.add(p, q), V.norm(V.add(V.mul(x, c * flat), V.mul(z, k)))]; });
  },
  join(...g) { const o = { p: [], n: [], u: [], i: [] }; for (const q of g) { const b = o.p.length / 3; o.p.push(...q.p); o.n.push(...q.n); o.u.push(...q.u); for (const k of q.i) o.i.push(k + b); } return o; },
  sphere: (r = 1, s = 20, t = 12) => Prim.grid(Prim.n(s, 6), Prim.n(t, 4), (u, v) => { const a = u * TAU, b = v * PI, n = [Math.sin(b) * Math.cos(a), Math.cos(b), -Math.sin(b) * Math.sin(a)]; return [V.mul(n, r), n]; }),
  plane: (w = 1, d = 1, nx = 1, nz = 1) => Prim.grid(nx, nz, (u, v) => [[(u - .5) * w, 0, (v - .5) * d], [0, 1, 0]]),
  disc(r = 1, s = 24) { const p = [0, 0, 0], n = [0, 1, 0], u = [.5, .5], i = []; for (let k = 0; k <= s; k++) { const a = k / s * TAU; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); n.push(0, 1, 0); u.push(.5 + Math.cos(a) / 2, .5 + Math.sin(a) / 2); if (k) i.push(0, k + 1, k); } return { p, n, u, i }; },
  box(w = 1, h = 1, d = 1) { return Prim.rbox(w, h, d, 0, 1); },
  rbox(w = 1, h = 1, d = 1, r = .1, s = 3) {
    r = Math.min(r, w / 2, h / 2, d / 2); const H = [w / 2 - r, h / 2 - r, d / 2 - r], S = [w / 2, h / 2, d / 2], g = [];
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const a = (ax + 1) % 3, b = (ax + 2) % 3, N = r ? s * 2 + 1 : 1;
      const m = (t, k) => { if (!r) return (t * 2 - 1) * S[k]; const q = Math.round(t * N); return q <= s ? -H[k] - r * Math.tan((s - q) / s * PI / 4) : H[k] + r * Math.tan((q - s - 1) / s * PI / 4); };
      g.push(Prim.grid(N, N, (u, v) => {
        const c = [0, 0, 0]; c[ax] = sg * S[ax]; c[a] = m(u, a); c[b] = m(v, b);
        if (!r) { const n = [0, 0, 0]; n[ax] = sg; return [c, n]; }
        const q = c.map((x, k) => clamp(x, -H[k], H[k])), n = V.norm(V.sub(c, q)); return [V.mad(q, n, r), n];
      }, sg > 0 ? true : false));
    }
    const o = Prim.join(...g); // fix winding by testing each triangle
    for (let k = 0; k < o.i.length; k += 3) { const [A, B, C] = [0, 1, 2].map(j => o.p.slice(o.i[k + j] * 3, o.i[k + j] * 3 + 3)), n = V.cross(V.sub(B, A), V.sub(C, A)); if (V.dot(n, V.add(V.add(A, B), C)) < 0) { const t = o.i[k + 1]; o.i[k + 1] = o.i[k + 2]; o.i[k + 2] = t; } }
    return o;
  },
  /* profile: [[radius,y],...] from bottom to top; a repeated point makes a hard edge */
  /* a cylinder with its middle at the origin (cyl stands on it) */ cyc(a, b, h, n) { const g = Prim.cyl(a, b, h, n), q = { ...g, p: g.p.slice() }; for (let i = 1; i < q.p.length; i += 3) q.p[i] -= h / 2; return q; },
  lathe(pr, s = 24) { s = Prim.n(s, 7);
    const seg = [[pr[0]]]; for (let k = 1; k < pr.length; k++) { const a = pr[k], b = pr[k - 1]; if (a[0] === b[0] && a[1] === b[1]) seg.push([a]); else seg[seg.length - 1].push(a); }
    return Prim.join(...seg.filter(g => g.length > 1).map(g => {
      const nr = g.map((q, k) => { const a = g[Math.max(0, k - 1)], b = g[Math.min(g.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
      return Prim.grid(s, g.length - 1, (u, v) => { const k = Math.round(v * (g.length - 1)), a = u * TAU, c = Math.cos(a), n = Math.sin(a); return [[g[k][0] * c, g[k][1], g[k][0] * n], V.norm([nr[k][0] * c, nr[k][1], nr[k][0] * n])]; });
    }));
  },
  cyl: (r0 = 1, r1 = 1, h = 1, s = 20) => Prim.lathe([[0, 0], [r0, 0], [r0, 0], [r1, h], [r1, h], [0, h]], s),
  /* unit part along +Y from 0 to 1, radius 1, round ends squashed by scale: used for limbs */
  limb: (t = 1, s = 12) => Prim.lathe([[0, -.09], [.6, -.06], [.95, 0], [1, .06], [lerp(1, t, .5), .5], [t, .94], [t * .95, 1], [t * .6, 1.06], [0, 1.09]], s),
  torus: (R = 1, r = .3, s = 28, t = 12, arc = TAU) => Prim.grid(Prim.n(s, 8), Prim.n(t, 4), (u, v) => { const a = u * arc, b = v * TAU, c = Math.cos(b), n = [c * Math.cos(a), Math.sin(b), c * Math.sin(a)]; return [[(R + r * c) * Math.cos(a), r * Math.sin(b), (R + r * c) * Math.sin(a)], n]; }),
  /* flat polygon [[x,y]..] (counter-clockwise, star-shaped about the origin) pushed out along z */
  extrude(poly, d = 1) {
    const p = [], n = [], u = [], i = [], N = poly.length;
    for (const z of [d / 2, -d / 2]) { const b = p.length / 3, s = Math.sign(z); p.push(0, 0, z); n.push(0, 0, s); u.push(.5, .5); poly.forEach(q => { p.push(q[0], q[1], z); n.push(0, 0, s); u.push(q[0], q[1]); }); for (let k = 0; k < N; k++) { const a = b + 1 + k, c = b + 1 + (k + 1) % N; s > 0 ? i.push(b, a, c) : i.push(b, c, a); } }
    for (let k = 0; k < N; k++) { const a = poly[k], c = poly[(k + 1) % N], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = (c[1] - a[1]) / l, ny = -(c[0] - a[0]) / l, b = p.length / 3; p.push(a[0], a[1], d / 2, a[0], a[1], -d / 2, c[0], c[1], -d / 2, c[0], c[1], d / 2); for (let j = 0; j < 4; j++) { n.push(nx, ny, 0); u.push(0, 0); } i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    return { p, n, u, i };
  },
};
/* what a color is made of, for models that share a palette; code numbers are listed in people.js */
const SURF = {}; const surfs = (code, ...c) => c.forEach(k => SURF[k] = code);
class Geo {
  constructor() { this.v = []; this.ix = []; this.n = 0; }
  add(g, m, color = '#ffffff', emis) {
    m = m || M.id();
    const X = [m[0], m[1], m[2]], Y = [m[4], m[5], m[6]], Z = [m[8], m[9], m[10]], cx = V.cross(Y, Z), cy = V.cross(Z, X), cz = V.cross(X, Y), neg = V.dot(X, cx) < 0;
    const sg = neg ? -1 : 1, P = g.p, N = g.n, U = g.u, k = P.length / 3; const fnc = typeof color === 'function', cs = fnc ? [] : null; let one = 0;
    /* a colour that changes across a shape keeps one material: fading from one material number to the next would pass through every material in between and draw thin dark lines */ if (fnc) { const n = {}; for (let i = 0; i < k; i++) { const c = cs[i] = color(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], U[i * 2], U[i * 2 + 1]), q = SURF[c] || 0; n[q] = (n[q] || 0) + 1; } let b = -1; for (const q in n) if (n[q] > b) { b = n[q]; one = +q; } }
    for (let i = 0; i < k; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3] * sg, b = N[i * 3 + 1] * sg, d = N[i * 3 + 2] * sg;
      let nx = cx[0] * a + cy[0] * b + cz[0] * d, ny = cx[1] * a + cy[1] * b + cz[1] * d, nz = cx[2] * a + cy[2] * b + cz[2] * d; const l = Math.hypot(nx, ny, nz) || 1;
      const c1 = fnc ? cs[i] : color, cc = col(c1), em = emis === undefined || emis === 0 ? fnc ? one : SURF[c1] || 0 : emis;
      this.v.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], nx / l, ny / l, nz / l, cc[0], cc[1], cc[2], em, U[i * 2], U[i * 2 + 1]);
    }
    for (let i = 0; i < g.i.length; i += 3) neg ? this.ix.push(g.i[i] + this.n, g.i[i + 2] + this.n, g.i[i + 1] + this.n) : this.ix.push(g.i[i] + this.n, g.i[i + 1] + this.n, g.i[i + 2] + this.n);
    this.n += k; return this;
  }
  mesh() { return R.mesh(this.v, this.ix); }
}
const mk = (prim, color, m, emis) => new Geo().add(prim, m, color, emis).mesh();

/* ---------- renderer ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec2 aU;
layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 i3;layout(location=8) in vec4 iT;
uniform mat4 uVP,uSM;uniform float uTime,uSway,uNB;uniform vec3 uSun;
out vec3 vW,vN,vL;out vec4 vC;out vec2 vU;out vec4 vS;
void main(){mat4 m=mat4(i0,i1,i2,i3);vec4 w=m*vec4(aP,1.);
if(uSway>0.){float h=aP.y*uSway;w.x+=sin(uTime*1.7+w.x*.3+w.z*.2)*h;w.z+=cos(uTime*1.3+w.z*.3)*h*.6;}
vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;vec3 n=cross(b,c)*aN.x+cross(c,a)*aN.y+cross(a,b)*aN.z;
vL=aP*vec3(length(a),length(b),length(c));vN=normalize(n)*sign(dot(a,cross(b,c))+1e-20);vW=w.xyz;vC=vec4(aC.rgb*iT.rgb,aC.a);vU=aU;
vS=uSM*vec4(w.xyz+vN*uNB,1.);gl_Position=uVP*w;}`;
const FSLIB = `
uniform vec3 uSky0,uSky1,uSky2,uSun,uSunC;uniform vec4 uFog;uniform vec3 uFogC;uniform float uTime,uClouds,uStars,uExp;
vec3 tm(vec3 c){c*=uExp;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p>.76){float n=1.-.0576/(p-.52);c*=n/p;float g=1.-1./(.15*(p-n)+1.);c=mix(c,vec3(n),g);}return pow(max(c,0.),vec3(.4545));}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*8.7)*.08;}
vec3 skyg(vec3 d){float t=clamp(d.y,-1.,1.);return t>0.?mix(uSky1,uSky0,pow(t,.55)):mix(uSky1,uSky2,pow(-t,.4));}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vW,vN,vL;in vec4 vC;in vec2 vU;in vec4 vS;out vec4 o;uniform int uSurf;uniform float uDet;
uniform vec3 uEye,uRim,uAmbS,uAmbG;uniform float uRough,uMetal,uEmis,uAlpha,uSpec,uTexOn,uUnlit,uShOn,uEnv,uSeeThru;uniform int uKind;
uniform sampler2D uTex;uniform sampler2DShadow uShadow;uniform vec4 uPL[4];uniform vec3 uPC[4];${FSLIB}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
uniform float uBox;vec3 envm(vec3 d,float r){vec3 c=skyg(d);if(uBox>0.){vec2 h=normalize(uSun.xz+vec2(1e-4));float z=dot(d.xz,h);if(z>.12){vec2 q=vec2(dot(d.xz,vec2(-h.y,h.x)),d.y-.12)/z;float e=.03+r*.55;vec2 b=vec2(.78,.62),m=smoothstep(b+e,b-e,abs(q-vec2(0.,.62)));float bar=smoothstep(.02,.02+e,abs(abs(q.x)-.27))*smoothstep(.02,.02+e,abs(q.y-.62));c+=uBox*vec3(1.,1.02,1.06)*m.x*m.y*mix(1.,bar,1.-r)*1.5;}float w=dot(d.xz,h);if(w<-.3){vec2 q=vec2(dot(d.xz,vec2(-h.y,h.x)),d.y-.3)/-w;c+=uBox*vec3(1.,.93,.82)*.35*smoothstep(1.1,.2,length(q*vec2(.8,1.5)));}}return c;}
float fw;float fz(float f){return 1.-smoothstep(.25,.9,fw*f);}
vec3 bmp(vec3 N,float h,float k){vec3 sx=dFdx(vW),sy=dFdy(vW),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-k*g+N*1e-9);}
float sh(){if(uShOn<.5)return 1.;vec3 p=vS.xyz/vS.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float s=0.,k=1./float(textureSize(uShadow,0).x);
float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831;for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,t=a+float(i)*2.39996;s+=texture(uShadow,vec3(p.xy+vec2(cos(t),sin(t))*sqrt(f)*k*2.3,p.z-.0009));}s/=12.;vec2 e=abs(p.xy-.5)*2.;return mix(s,1.,smoothstep(.85,1.,max(e.x,e.y)));}
uniform float uCov;
void main(){float cov=1.;vec3 N=normalize(vN),Vv=normalize(uEye-vW);if(!gl_FrontFacing&&uKind==2&&uSurf!=29)N=-N;
vec4 tx=uTexOn>.5?texture(uTex,vU):vec4(1.),dt=tx;if(uSurf==28)tx=vec4(1.);if(uSurf==40){float n=ns(vec2(vU.x*30.,vU.y*4.-uTime*1.7))*.55+ns(vec2(vU.x*71.+9.,vU.y*8.-uTime*2.9))*.45,e=smoothstep(0.,.1,vU.x+n*.05)*smoothstep(1.,.9,vU.x-n*.05);tx=vec4(mix(vec3(.5,.71,.78),vec3(1.),smoothstep(.3,.66,n)),e*mix(.72,1.,smoothstep(.3,.6,n))*smoothstep(0.,.03,vU.y));}float bsh=1.;if(uSurf==29){vec2 tz=vec2(textureSize(uTex,0))*.82,lx=dFdx(vU)*tz,ly=dFdy(vU)*tz;tx.a*=1.+.2*clamp(.5*log2(max(dot(lx,lx),dot(ly,ly))+1e-6),0.,6.);cov=uCov>.5?clamp((tx.a-.42)/max(fwidth(tx.a),.0001)+.5,0.,1.):step(.42,tx.a);if(cov<.03)discard;tx.a=1.;}vec3 alb=vC.rgb*tx.rgb;float al=uAlpha*tx.a;if(al<.02)discard;
float rough=uRough,metal=uMetal,spec=uSpec,emV=max(vC.a,0.),wrap=0.,sheen=0.,coat=0.,thru=0.;int sf=vC.a<-.5?int(.5-vC.a):uSurf;vec3 P=vL;fw=max(length(dFdx(vL)),length(dFdy(vL)));
if(uDet>.5&&uUnlit<.5&&uKind!=1){
if(sf==0){alb*=.955+.09*n3(P*6.);}
else if(sf==1){metal=1.;rough=.14;alb=mix(alb,vec3(.86,.88,.9),.5);}
else if(sf==2){rough=.86;spec=.55;float h=n3(P*170.)*fz(170.);N=bmp(N,h,.0016);alb*=.9+.2*n3(P*22.);}
else if(sf==3){rough=.34;coat=1.;alb*=1.+.22*(h3(floor(P*620.))-.5)*fz(620.);}
else if(sf==4){float q=n3(P*vec3(.7,2.4,2.4))*2.4+n3(P*vec3(2.2,8.,8.))*.55,r=fract((P.z+P.y*.7)*3.6+q),g=smoothstep(0.,.8,r)*(1.-smoothstep(.86,1.,r)),k=n3(P*vec3(8.,170.,170.))*fz(170.),p=smoothstep(.6,.82,n3(P*vec3(13.,240.,240.)))*fz(240.);float bw=smoothstep(.0,.09,alb.r-alb.b)*smoothstep(-.02,.04,alb.g-alb.b);alb*=mix(vec3(1.),mix(vec3(1.1,1.07,1.02),vec3(.72,.63,.55),g*.62)*(.88+.2*k)*(1.-.3*p),mix(.2,1.,bw));rough=.44+.14*g;N=bmp(N,k*.5-p,.0009);}
else if(sf==5||sf==18||sf==19){float w;if(sf==18)w=sin((P.x+P.y+P.z)*2300.)*.5+.5;else if(sf==19)w=abs(sin((P.x+P.z)*210.))*(.7+.3*sin(P.y*420.));else w=(sin((P.x+P.z)*2700.)+sin(P.y*2700.))*.25+.5;w*=fz(sf==19?210.:1500.);float f=n3(P*vec3(13.,6.,13.))+.5*n3(P*vec3(27.,15.,27.));N=bmp(N,f*.019+w*(sf==19?.0016:.0003),1.);rough=.88;spec=.4;sheen=sf==19?.4:.26;alb*=.9+.13*n3(P*30.)+(sf==18?.22*w:.07*w);}
else if(sf==6){float h=n3(P*130.)*fz(130.);N=bmp(N,h,.0011);rough=.42+.2*n3(P*18.);alb*=.88+.2*n3(P*14.);}
else if(sf==7){float h=n3(P*7.),k=n3(P*31.)*fz(31.);alb*=.7+.42*h+.28*k;rough=.62;spec=.6;thru=.5;N=bmp(N,h*.05+k*.022,1.);}
else if(sf==8){float a=n3(vW*vec3(.22,.0,.22)),b=n3(vW*vec3(1.7,.5,1.7)),e=n3(vW*vec3(9.,2.,9.))*fz(9.),c=n3(vW*vec3(58.,9.,31.)+e*2.)*fz(58.),d=n3(vW*vec3(150.,14.,83.))*fz(150.);float far1=1.-fz(58.);alb*=.62+.24*a+.24*b+.14*e+.3*(c+.5*far1)+.22*d;alb=mix(alb,alb*vec3(1.22,1.06,.62),smoothstep(.55,.95,a*.6+b*.5)*.45);alb*=mix(vec3(.86,1.,.9),vec3(1.06,1.02,.9),e);rough=.92;spec=.22;N=bmp(N,b*.03+e*.014+c*.013+d*.004,1.);sheen=.22;thru=.25;}
else if(sf==9){float a=n3(P*2.6),b=n3(P*19.)*fz(19.),c=n3(P*88.)*fz(88.);float ck=abs(n3(P*3.7+n3(P*9.)*.5)-.5)+.06*(1.-smoothstep(.58,.74,n3(P*.83+4.)));alb*=(.78+.22*a+.13*b+.12*c)*mix(.82,1.,smoothstep(.0,.012,ck)*fz(40.)+1.-fz(40.));rough=.8+.12*a;spec=.5;N=bmp(N,b*.008+c*.0018,1.);}
else if(sf==10){float h=n3(P*430.)*fz(430.);N=bmp(N,h,.00028);rough=.46;spec=.85;wrap=.32;alb*=.965+.07*n3(P*38.);}
else if(sf==11){float h=n3(vec3(vU.x*64.,vU.y*2.2,1.)),k=n3(vec3(vU.x*190.,vU.y*3.,7.));alb*=.6+.5*h+.26*k;rough=.58;spec=.3;}
else if(sf==12){metal=1.;float g=n3(P*vec3(260.,5.,260.))*fz(260.);rough=.36+.16*g;alb*=.9+.12*g;}
else if(sf==13){rough=.42;alb*=.97+.05*n3(P*9.);}
else if(sf==14){float a=n3(vW*vec3(.7,1.,.7)),c=n3(vW*vec3(90.))*fz(90.),d=n3(vW*vec3(17.))*fz(17.);float g1=h3(floor(vW*230.))*fz(230.),m=n3(vW*vec3(.16,1.,.16));alb*=.74+.14*a+.24*c+.08*d+.14*m+.12*step(.86,g1);rough=.86-.16*a;spec=.7;N=bmp(N,c*.0045+d*.003,1.);}
else if(sf==15){float a=n3(vW*vec3(.8,1.,.8)),b=n3(vW*vec3(7.))*fz(7.),c=n3(vW*vec3(60.))*fz(60.);alb*=.8+.16*a+.12*b+.14*c;rough=.95;spec=.2;N=bmp(N,b*.03+c*.004,1.);}
else if(sf==16){rough=.05;spec=1.5;}
else if(sf==20){float q=n3(P*vec3(.35,1.1,1.1)+9.)*3.2+n3(P*vec3(1.4,6.,6.))*.6,r=fract(P.z*1.7+q),g=smoothstep(0.,.82,r)*(1.-smoothstep(.88,1.,r)),k=n3(P*vec3(4.,120.,120.))*fz(120.),p=smoothstep(.6,.8,n3(P*vec3(7.,200.,200.)))*fz(200.);alb*=mix(vec3(1.16,1.1,1.04),vec3(.62,.52,.45),g*.7)*(.86+.24*k)*(1.-.34*p);rough=.3+.1*g+.06*k;coat=.55;N=bmp(N,k*.4-p*.8,.0004);}
else if(sf==21){float q=n3(P*2.2)*2.+n3(P*5.1)*.9,v=abs(sin((P.x+P.y*.6+P.z*.8)*2.6+q*2.4)),w=abs(sin((P.x*.7-P.z)*5.3+q*3.1));alb*=mix(vec3(.62,.62,.65),vec3(1.),smoothstep(0.,.16,v))*mix(.9,1.,smoothstep(0.,.1,w));rough=.16;spec=1.1;}
else if(sf==22){float f=n3(P*vec3(210.))*fz(210.);alb*=.7+.3*n3(P*9.);N=bmp(N,f,.0007);rough=.95;spec=.15;sheen=1.1;}
else if(sf==23){float f=n3(P*42.)*fz(42.);N=bmp(N,f,.0022);alb*=.97+.05*n3(P*1.3);rough=.78;spec=.5;}
else if(sf==24){vec2 q=vW.xz;float row=floor(q.y/.34),sh1=h3(vec3(row,3.,1.))*3.,cx=(q.x+sh1)/2.3,id=h3(vec3(row,floor(cx),5.)),e=min(min(fract(q.y/.34),1.-fract(q.y/.34))*.34,min(fract(cx),1.-fract(cx))*2.3),g=n3(vec3(q.x*2.,q.y*34.+id*40.,id*9.)),k=n3(vec3(q.x*9.,q.y*170.,id*7.))*fz(170.);alb*=(.76+.36*id)*(.82+.28*g+.12*k)*mix(.42,1.,smoothstep(0.,.012,e));rough=.34+.12*g;coat=.4;}
else if(sf==26){vec3 aN=abs(N);vec2 q=(aN.x>.6?P.zy:aN.y>.6?P.xz:P.xy)*vec2(3.7,11.);float row=floor(q.y);q.x+=mod(row,2.)*.5;float id=h3(vec3(floor(q.x),row,3.)),k=fz(11.);vec2 f=fract(q);float m=smoothstep(0.,.045,f.x)*smoothstep(1.,.955,f.x)*smoothstep(0.,.13,f.y)*smoothstep(1.,.87,f.y);float g=n3(P*vec3(60.))*fz(60.);alb*=(.86+.22*n3(P*.7));vec3 br=alb*(.74+.46*id+.14*g),mo=mix(alb,vec3(.8,.77,.72),.55)*.92;alb=mix(alb,mix(mo,br,m),k);rough=.88;spec=.4;N=bmp(N,m*k*.8+g*.12,.006);}
else if(sf==27){vec2 q=vW.xz/1.25,id=floor(q),f=fract(q);float t=h3(vec3(id,2.)),e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),v=abs(sin((vW.x+vW.z*.7)*2.1+t*9.+n3(vec3(vW.xz*1.7,t*7.))*4.2)),s=n3(vec3(vW.xz*70.,1.))*fz(70.);alb*=(.84+.2*t)*mix(.8,1.,smoothstep(0.,.13,v))*(.95+.1*s);if(mod(id.x+id.y,2.)<.5)alb*=vec3(.8,.78,.77);alb=mix(alb*.45,alb,smoothstep(.004,.012,e));rough=.24+.1*s;coat=.3;spec=.9;}
else if(sf==30){vec3 aN=abs(N);float h=aN.x>.6?P.z:P.x,k=fz(7.),w=smoothstep(.24,.5,abs(fract(h*3.4)-.5)*2.);if(aN.y>.6)k*=.5;N=bmp(N,w*k,.032);float r1=n3(P*vec3(1.1,.45,1.1)),r2=n3(P*vec3(8.,1.4,8.)),r3=n3(P*vec3(40.))*fz(40.);alb*=mix(.92,mix(.74,1.08,w),k)*(.9+.14*r1);alb=mix(alb,vec3(.17,.075,.035)*(.7+.6*r3),smoothstep(.66,.86,r1*.62+r2*.48)*.8);rough=.48+.35*r2;spec=.7;}
else if(sf==31){vec3 aN=abs(N);vec2 q=aN.x>.6?P.zy:aN.y>.6?P.xz:P.xy,f=abs(fract(q/vec2(2.4,1.25))-.5)*vec2(2.4,1.25);float e=min(1.2-f.x,.625-f.y),a=n3(P*1.1),b=n3(P*6.),c=n3(P*55.)*fz(55.),s1=n3(P*vec3(3.4,.3,3.4));alb*=(.7+.2*a+.13*b+.13*c)*mix(.78,1.,smoothstep(.004,.016+fw,e))*mix(.8,1.,smoothstep(.2,.55,s1));rough=.88;spec=.4;N=bmp(N,b*.006+c*.002+smoothstep(0.,.02,e)*.004,1.);}
else if(sf==32){vec3 aN=abs(N);float u=aN.x>aN.z?P.z:P.x,s1=sqrt(max(.06,1.-aN.y*aN.y)),k=fz(5.);vec2 q=vec2(u/.27,P.y/s1/.34);float id=h3(vec3(floor(q),1.));vec2 f=fract(q);float cv=1.-pow(abs(f.x*2.-1.),2.);alb*=(.72+.42*id)*(.86+.2*n3(P*.8))*mix(.8,mix(.42,1.08,smoothstep(0.,.24,1.-f.y))*(.66+.42*cv),k);N=bmp(N,(cv*.6+(1.-f.y)*.4)*k,.035);rough=.82;spec=.4;}
else if(sf==33){vec2 q=vW.xz*vec2(5.4,4.6);q.x+=mod(floor(q.y),2.)*.5;vec2 id=floor(q),f=fract(q)-.5;f+=(vec2(h3(vec3(id,1.)),h3(vec3(id,2.)))-.5)*.15;float d=1.-smoothstep(.27,.47,max(abs(f.x),abs(f.y))+.25*dot(f,f)),k=fz(5.);alb*=mix(.8,mix(.4,.72+.46*h3(vec3(id,3.)),d),k)*(.84+.28*n3(vW*.45));N=bmp(N,d*k,.018);rough=.7;spec=.7;}
else if(sf==34){vec3 aN=abs(N);vec2 q=(aN.x>.6?P.zy:aN.y>.6?P.xz:P.xy)*vec2(.92,aN.y>.6?.92:1.75);float row=floor(q.y);q.x+=mod(row,2.)*.47+h3(vec3(row,1.,2.))*.3;float id=h3(vec3(floor(q.x),row,3.));vec2 f=fract(q),g=min(f,1.-f);float w=n3(P*4.)*.02,j=smoothstep(.006,.03+w,min(g.x,g.y*.7)),b=n3(P*5.),c=n3(P*34.)*fz(34.),k=fz(3.);alb*=(.7+.3*id)*(.8+.22*b+.14*c)*mix(.94,mix(.58,1.,j),k);float ms=smoothstep(.52,.8,n3(vW*1.5)*.75+max(N.y,0.)*.3+.12*b);alb=mix(alb,vec3(.085,.125,.03)*(.7+.7*b),ms*.75);rough=.92;spec=.3;N=bmp(N,j*k*.02+b*.012+c*.003,1.);}
else if(sf==35){float a=n3(vW*.3),b=n3(vW*2.1),c=n3(vW*17.)*fz(17.),p=smoothstep(.74,.86,n3(vW*31.))*fz(31.);alb*=.62+.28*a+.22*b+.2*c+.3*p;rough=.95;spec=.2;N=bmp(N,b*.03+c*.008+p*.006,1.);}
else if(sf==25){rough=.1;spec=1.15;coat=.7;alb*=.985+.03*n3(P*5.);}
else if(sf==17){float a=n3(vW*2.),c=h3(floor(vW*130.))*fz(130.);alb*=.93+.08*a;rough=.7;N=bmp(N,n3(vW*9.)*.02,1.);emV+=step(.992,c)*.5;wrap=.25;}
}
if(uSurf==29){sf=29;rough=.74;spec=.3;wrap=.38;thru=.75;alb*=.82+.36*n3(vW*1.3);}
else if(uSurf==28){sf=28;metal=0.;rough=.93;spec=.2;float F=(dt.r-.5)*32.,S=(dt.g-.5)*16.,G=(dt.b-.5)*32.,T=-max(abs(vW.x)-4.,abs(vW.z)-6.),aa=max(.045,fw*.7),bi=uMetal,ln=step(.25,bi)*step(bi,.75),ds=step(.75,bi);bsh=dt.a;vec2 q=vW.xz;
float a1=n3(vec3(q*.09,1.)),a2=n3(vec3(q*.75,3.)),a3=mix(.5,n3(vec3(q*vec2(7.,5.),5.)),fz(7.)),a4=mix(.5,n3(vec3(q*vec2(46.,29.),7.)),fz(46.)),a5=mix(.5,n3(vec3(q*vec2(130.,90.),9.)),fz(130.));
vec3 fc=mix(mix(vec3(.092,.166,.034),vec3(.146,.176,.056),ln),vec3(.086,.178,.036),ds),gc=mix(mix(vec3(.128,.216,.056),vec3(.156,.206,.074),ln),vec3(.114,.22,.054),ds),nat=alb;
#define SQ(p,w) clamp(sin((p)*3.14159/(w))/(fw*3.2/(w)+.05),-1.,1.)
float d1=dot(q,vec2(.83,.557)),d2=dot(q,vec2(-.557,.83)),st=fz(.3);
vec3 ro=nat*(.62+.34*a1+.26*a2+.24*a3+.26*a4+.14*a5);ro=mix(ro,ro*mix(vec3(1.35,1.12,.6),vec3(1.22,1.04,.86),ln),smoothstep(.5,.8,a1*.55+a2*.45)*mix(.28,.6,ln));
vec3 sm=mix(ro,fc*(.6+.3*a2+.3*a3+.2*a4),.62);
vec3 fa=fc*(1.+st*(.085*SQ(d1,4.4)+.085*SQ(d2,4.4)))*(.8+.18*a1+.12*a2+.1*a3+.14*a4+.1*a5);
vec3 gr=gc*(1.+fz(1.6)*(.05*SQ(d1,.62)+.05*SQ(d2,.62)))*(.87+.12*a1+.07*a2+.08*a4+.1*a5);
vec3 te=fc*1.12*(1.+fz(.8)*.1*SQ(q.x,1.))*(.86+.14*a2+.16*a4+.1*a5);
float wb=(a2-.5)*.9;vec3 c=ro;c=mix(c,sm,smoothstep(-aa-.5,aa+.5,F+2.4+wb));c=mix(c,fa,smoothstep(-aa-.05,aa+.05,F+wb*.25));c=mix(c,te,smoothstep(-aa,aa,T));c=mix(c,mix(fa,gr,.35)*.94,smoothstep(-aa,aa,G+1.25));c=mix(c,gr,smoothstep(-aa*.6,aa*.6,G));
float y=vW.y,sl=1.-vN.y;if(ds>.5){float sn=smoothstep(-1.5,-3.6,F+wb*2.)*smoothstep(-1.,-3.2,G+wb*2.)*smoothstep(0.,-2.,T);vec3 dg=nat*(.74+.26*a1+.16*a2+.16*a3+.12*a5);dg*=mix(1.,.82,step(.8,a4)*fz(46.));c=mix(c,dg,sn);}
float bc=smoothstep(mix(.72,1.25,ln),mix(.28,.6,ln),y+(a2-.5)*.4);vec3 sh1=ln>.5?vec3(.62,.53,.37):ds>.5?vec3(.36,.2,.1):vec3(.13,.1,.055);c=mix(c,sh1*(.8+.25*a3+.15*a5),bc*step(G,-2.)*smoothstep(0.,-.5,S));c*=mix(1.,.55,smoothstep(.34,.06,y));if(y<0.)c*=exp(y*.55);
float rk=smoothstep(.2,.34,sl+(a2-.5)*.12);if(rk>0.){float b1=n3(vec3(q*.12,vW.y*1.1)),b2=n3(vec3(q*.35,vW.y*4.3)),b3=n3(vW*3.1);vec3 rc=ds>.5?mix(vec3(.36,.115,.045),vec3(.56,.27,.13),smoothstep(.3,.75,b1*.6+b2*.4)):ln>.5?mix(vec3(.11,.1,.085),vec3(.27,.24,.2),b1*.6+b2*.4):mix(vec3(.12,.09,.06),vec3(.24,.2,.15),b2);rc*=.68+.5*b3;c=mix(c,rc,rk*smoothstep(1.,-1.,S+1.)*step(G,-2.));N=bmp(N,(b2*.5+b3*.3)*rk*.16,1.);}
float lip=smoothstep(-.2-aa,-.04,S);c=mix(c,vec3(.085,.075,.038)*(.7+.6*a4),lip*.62);float sa=smoothstep(-aa*.7,aa*.7,S);
float rkl=sin(S*23.+a2*1.6)*fz(4.),gn=h3(floor(vW*190.))*fz(190.);vec3 sd=vec3(.70,.675,.62)*(.88+.1*a2+.075*rkl+.1*gn+.06*a4);sd*=mix(.72,1.,smoothstep(0.,.55,S));c=mix(c,sd,sa);
alb=c;N=bmp(N,mix((a2*.05+a3*.03+a4*.012)*smoothstep(1.,-2.,max(max(F,G),T))+a4*.004+a5*.002,rkl*.006+gn*.0015,sa),1.);thru=.22*(1.-sa);sheen=.18*(1.-sa)*(1.-rk);}
float wvh=0.;if(uKind==1){vec2 q=vW.xz,g=vec2(0);float t=uTime,f=.42,a=.2,px=max(length(dFdx(q)),length(dFdy(q)));for(int i=0;i<8;i++){float an=float(i)*2.13+.5;vec2 d=vec2(cos(an),sin(an));float ph=dot(q,d)*f+t*(.55+.75*sqrt(f))+3.4*ns(q*f*.31+float(i)*7.+t*.06),k=a*(1.-smoothstep(.5,2.2,px*f));g+=d*cos(ph)*k;wvh+=sin(ph)*k;f*=1.67;a*=.86;}N=normalize(vec3(g.x*.62,1.,g.y*.62));}
if(uUnlit>.5){vec3 c=alb*(1.+uEmis+emV*2.);float f=1.-exp(-pow(max(length(uEye-vW)-uFog.x,0.)*uFog.y,1.4));c=mix(c,uFogC,f*uFog.w);o=vec4(tm(c)*al,al);return;}
vec3 L=uSun,H=normalize(L+Vv);float nl=max(dot(N,L),0.),nv=max(dot(N,Vv),1e-3),nh=max(dot(N,H),0.),vh=max(dot(Vv,H),0.);
float s=nl>0.?sh()*bsh:0.;float a=rough*rough,a2=a*a,d=nh*nh*(a2-1.)+1.;vec3 F0=mix(vec3(.04*spec),alb,metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.)*spec;
float D=a2/(PI_*d*d),k=(rough+1.)*(rough+1.)/8.,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k));vec3 dif=alb*(1.-metal);float nw=max((dot(N,L)+wrap)/(1.+wrap),0.);vec3 dl=wrap>0.?mix(vec3(nw*mix(s,1.,.12)),vec3(nl*s),vec3(.35,.8,.88)):vec3(nl*s);
vec3 c=dif*uSunC*dl+F*min(D*G*.25*PI_,18.)*uSunC*nl*s;if(thru>0.)c+=dif*uSunC*max(-dot(N,L)*.7+.3,0.)*thru*.6*vec3(1.1,1.15,.6);
if(sf==11&&uDet>.5){vec3 px=dFdx(vW),py=dFdy(vW);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 T=py*ux.x-px*uy.x;T=normalize(T*sign(ux.x*uy.y-uy.x*ux.y)+N*1e-6);float th=dot(normalize(T+N*(n3(vec3(vU.x*50.,vU.y*2.,3.))-.6)*.35),H);float ks=pow(max(1.-th*th,0.),42.);c+=(ks*(.035+alb*.75)+pow(max(1.-th*th,0.),9.)*.14*alb)*uSunC*(nl*.7+.3)*s;}
vec3 amb=mix(uAmbG,uAmbS,N.y*.5+.5);c+=dif*amb;
vec3 rf=reflect(-Vv,N);vec3 env=mix(envm(rf,rough),amb,rough);vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);c+=env*Fr*uEnv*spec*(uKind==1?1.:1.-rough*.55);if(coat>0.){float fc=(.04+.96*pow(1.-nv,5.))*coat;c=c*(1.-fc*.6)+envm(rf,.05)*fc*uEnv*1.25;c+=uSunC*pow(nh,900.)*2.2*nl*s*coat;}if(sheen>0.)c+=alb*(amb+uSunC*.2*s)*pow(1.-nv,2.6)*sheen*2.4;
for(int i=0;i<4;i++){if(uPL[i].w<=0.)continue;vec3 q=uPL[i].xyz-vW;float r=length(q);q/=r;float at=1./(1.+r*r/(uPL[i].w*uPL[i].w));at*=at;float n=max(dot(N,q),0.);vec3 h=normalize(q+Vv);float sp=pow(max(dot(N,h),0.),mix(120.,6.,rough))*(1.-rough)*spec*2.;c+=(dif*n+sp*n)*uPC[i]*at;}
c+=uRim*pow(1.-nv,3.)*(.35+.65*max(N.y,0.));
if(uKind==1){vec3 R1=rf;R1.y=abs(R1.y)+.02;float fr=.025+.975*pow(1.-max(dot(N,Vv),.03),5.),st=smoothstep(-.35,.7,wvh);vec3 body=alb*(amb*1.05+uSunC*.27*(.45+.55*s))*mix(vec3(.62,.72,.8),vec3(1.18,1.22,1.12),st);c=mix(body,skyg(normalize(R1))*mix(.82,1.,s),clamp(fr*1.05,0.,1.));float gl1=pow(max(dot(rf,L),0.),420.)*5.+pow(max(dot(rf,L),0.),60.)*.22;c+=uSunC*gl1*s;float fm=smoothstep(.72,1.,st)*smoothstep(.45,.8,ns(vW.xz*vec2(1.1,.8)+uTime*.2))*(.2+.8*ns(vW.xz*8.+uTime*.3))*(1.-uMetal);c=mix(c,vec3(.95,.98,1.)*(amb+uSunC*.5*s),fm*.4);}
c+=alb*(uEmis+emV*2.);
float f=1.-exp(-pow(max(length(uEye-vW)-uFog.x,0.)*uFog.y,1.4));f=max(f,uFog.z*(1.-smoothstep(-4.,9.,vW.y))*smoothstep(10.,120.,length(uEye-vW)));
vec3 fc=mix(uFogC,skyg(-Vv),.35);c=mix(c,fc,clamp(f,0.,1.)*uFog.w);
o=uSurf==29?vec4(tm(c),cov):vec4(tm(c)*al,al);}`.replace(/PI_/g, '3.14159265');
const DVS = `#version 300 es
precision highp float;layout(location=0) in vec3 aP;layout(location=3) in vec2 aU;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 i3;uniform mat4 uVP;uniform float uTime,uSway;out vec2 u;
void main(){u=aU;vec4 w=mat4(i0,i1,i2,i3)*vec4(aP,1.);if(uSway>0.){float h=aP.y*uSway;w.x+=sin(uTime*1.7+w.x*.3+w.z*.2)*h;w.z+=cos(uTime*1.3+w.z*.3)*h*.6;}gl_Position=uVP*w;}`;
const DFS = `#version 300 es
precision mediump float;in vec2 u;uniform sampler2D uTex;uniform float uCut;void main(){if(uCut>.5&&texture(uTex,u).a<.4)discard;}`;
const SVS = `#version 300 es
precision highp float;out vec2 p;void main(){p=vec2((gl_VertexID<<1&2),(gl_VertexID&2))*2.-1.;gl_Position=vec4(p,.99999,1.);}`;
const SFS = `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform mat4 uIV;uniform vec2 uTan;${FSLIB}
void main(){vec3 d=normalize(mat3(uIV)*vec3(p*uTan,-1.));vec3 c=skyg(d);float sd=max(dot(d,uSun),0.);
c+=uSunC*(pow(sd,900.)*6.+pow(sd,24.)*.10+pow(sd,5.)*.05)*step(-.05,uSun.y);
if(uStars>0.&&d.y>0.){vec2 q=vec2(atan(d.x,d.z)*40.,d.y*60.);vec2 g=floor(q);float h=h2(g);vec2 r=fract(q)-.5-(vec2(h2(g+3.),h2(g+7.))-.5)*.6;c+=uStars*step(.86,h)*smoothstep(.09,.0,length(r))*(.6+.4*sin(uTime*2.+h*90.))*smoothstep(0.,.2,d.y);}
if(uClouds>0.&&d.y>.015){vec2 q=d.xz/(d.y+.14)*.75+uTime*.006;float n=fbm(q);float k=smoothstep(.5,.78,n)*uClouds*smoothstep(.015,.2,d.y);float l=fbm(q+uSun.xz*.12);vec3 cc=mix(vec3(1.),uSky1*.75+.1,clamp((l-.35)*1.7,0.,1.))*(uSunC*.28+uSky1*.55);c=mix(c,cc,k*.9);}
o=vec4(tm(c),1.);}`;
const PVS = `#version 300 es
precision highp float;layout(location=0) in vec2 aP;layout(location=1) in vec4 iA;layout(location=2) in vec4 iC;layout(location=3) in vec4 iV;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 u;out vec4 c;flat out float k;
void main(){u=aP;c=iC;k=iV.w;vec3 w;float s=iA.w;if(dot(iV.xyz,iV.xyz)>.0001){vec3 d=iV.xyz;vec3 n=normalize(cross(d,cross(uR,uU)));w=iA.xyz+d*aP.y+n*aP.x*s;}else w=iA.xyz+(uR*aP.x+uU*aP.y)*s;gl_Position=uVP*vec4(w,1.);}`;
const PFS = `#version 300 es
precision highp float;in vec2 u;in vec4 c;flat in float k;out vec4 o;void main(){float r=length(u),a;if(k<.5)a=smoothstep(1.,0.,r);else if(k<1.5)a=smoothstep(1.,.75,r);else if(k<2.5)a=smoothstep(1.,.9,r)*smoothstep(.62,.8,r);else a=1.;
a*=abs(c.a);if(a<.004)discard;vec3 q=pow(c.rgb,vec3(.4545));o=vec4(q*a,c.a<0.?0.:a);}`;

const QVS = `#version 300 es
precision highp float;out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1&2),(gl_VertexID&2));u=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
/* ambient shadow from the depth picture: how much nearby geometry closes in around each point */
const AFS = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;uniform sampler2D uD;uniform vec4 uV;uniform vec2 uTan,uNF;uniform float uRad;
float dz(vec2 q){float d=texture(uD,uV.xy+q*uV.zw).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
vec3 ps(vec2 q){float z=dz(q);return vec3((q*2.-1.)*uTan*z,-z);}
void main(){vec3 p=ps(u);if(-p.z>uNF.y*.92||-p.z>90.){o=vec4(1);return;}vec3 n=normalize(cross(dFdx(p),dFdy(p)));float r=uRad*clamp(-p.z*.12,.35,4.);vec2 k=r/(-p.z*uTan*2.);k=min(k,vec2(.12));float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831,s=0.;
for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,t=a+float(i)*2.39996;vec3 q=ps(u+vec2(cos(t),sin(t))*k*sqrt(f))-p;float l=length(q);s+=max(dot(q,n)/(l+1e-4)-.12,0.)*smoothstep(1.,.3,l/(r*1.35));}
float ao=1.-s/10.*1.75;ao=mix(ao,1.,smoothstep(45.,90.,-p.z));o=vec4(vec3(clamp(ao,0.,1.)),1.);}`;
const CFS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uD;uniform vec4 uV;uniform vec2 uPx;void main(){float s=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)s+=texture(uD,uV.xy+u*uV.zw+(vec2(x,y)-.5)*uPx).r;s/=16.;o=vec4(mix(vec3(.30,.25,.34),vec3(1),s),1.);}`;
const BFS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uD;uniform vec2 uPx;uniform float uM;void main(){vec3 c=vec3(0);if(uM<.5){for(int i=0;i<4;i++){vec3 q=texture(uD,u+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb;c+=q*smoothstep(.80,1.,max(q.r,max(q.g,q.b)));}c*=.25;}else{float w[5]=float[](.227,.194,.121,.054,.016);c=texture(uD,u).rgb*w[0];for(int i=1;i<5;i++)c+=(texture(uD,u+uPx*float(i)*1.4).rgb+texture(uD,u-uPx*float(i)*1.4).rgb)*w[i];}o=vec4(c,1);}`;
const EFS = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;uniform sampler2D uD,uB,uZ;uniform vec4 uF;uniform vec2 uNF,uPx;uniform float uVig;
float dz(vec2 q){float d=texture(uZ,q).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
float coc(float z){float q=1./uF.x-1./z;return clamp(((uF.y<0.?q:abs(q))-uF.w)*abs(uF.y),0.,uF.z);}
void main(){vec3 c=texture(uD,u).rgb;if(uF.z>0.){float z0=dz(u),c0=coc(z0),a=.6,w=1.,m1=clamp(floor(uF.z*uF.z*.55),10.,46.);int n1=int(m1);for(int i=0;i<n1;i++){float f=sqrt((float(i)+.5)/m1)*uF.z,t=a+float(i)*2.39996;vec2 q=u+vec2(cos(t),sin(t))*f*uPx;float z=dz(q),k=coc(z);if(z>z0)k=min(k,c0*2.);float m=smoothstep(f-1.2,f+1.2,k);vec3 s=texture(uD,q).rgb;c+=mix(c/w,s,m);w+=1.;}c/=w;}
vec3 b=texture(uB,u).rgb;c=1.-(1.-c)*(1.-b*.20);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.07);c=mix(c,c*c*(3.-2.*c),.16);vec2 v=u-.5;c*=1.-uVig*smoothstep(.12,.62,dot(v,v)*1.5);o=vec4(c,1);}`;
/* true reflections on a flat polished surface: follow the mirrored ray through the finished picture */
const GFS = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;uniform sampler2D uD,uC;uniform vec4 uV,uBx,uK;uniform vec2 uTan,uNF;uniform vec3 uEye,uX,uY,uZ;uniform mat4 uVP;
float dz(vec2 q){float d=texture(uD,uV.xy+q*uV.zw).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
vec3 pj(vec3 p){vec4 c=uVP*vec4(p,1.);return vec3(c.xy/c.w*.5+.5,c.w);}
float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
void main(){o=vec4(0);float z=dz(u);if(z>uNF.y*.9)return;vec2 q=(u*2.-1.)*uTan;vec3 v=uZ+q.x*uX+q.y*uY,p=uEye+v*z;if(abs(p.y-uK.x)>.003+z*.0016||p.x<uBx.x||p.z<uBx.y||p.x>uBx.z||p.z>uBx.w)return;
vec3 d=normalize(v);float nv=-d.y;if(nv<.01)return;d.y=-d.y;float w=(vn(p.xz*vec2(7.,46.))-.5)*uK.w;d=normalize(d+vec3(w*.3,0.,w));p.y=uK.x+.002;float T=uK.z,j=.35+.3*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),a=0.,b=0.;bool hit=false;vec3 s;
for(int i=1;i<=34;i++){float f=(float(i)-1.+j)/34.;a=T*f*f+.002;s=pj(p+d*a);if(s.x<0.||s.x>1.||s.y>1.||s.y<0.||s.z<uNF.x)break;float g=s.z-dz(s.xy);if(g>.002*s.z&&g<T*.16+ (a-b)*1.6){hit=true;break;}b=a;}
if(!hit)return;for(int i=0;i<6;i++){float m=(a+b)*.5;s=pj(p+d*m);if(s.z-dz(s.xy)>.002*s.z)a=m;else b=m;}s=pj(p+d*a);float r=uK.w*a*.35/(s.z*uTan.x);vec3 c=vec3(0);float ws=0.;for(int i=0;i<9;i++){float t=float(i)*2.39996+j*6.,f=sqrt((float(i)+.3)/9.)*(r+.0009);vec2 k=clamp(s.xy+vec2(cos(t),sin(t)*uTan.x/uTan.y)*f,vec2(.001),vec2(.999));c+=texture(uC,uV.xy+k*uV.zw).rgb;ws+=1.;}
float f=uK.y*(.05+.95*pow(1.-nv,3.4))*(1.-smoothstep(.55,1.,a/T))*smoothstep(0.,.05,s.x)*smoothstep(1.,.95,s.x)*smoothstep(1.,.94,s.y);f*=.82+.36*vn(p.xz*vec2(3.,60.));f=clamp(f,0.,.9);o=vec4(c/ws*f,f);}`;
const R = {
  bright: 1.05, fxq: 1, fbo: null,
  gl: null, q: [], tq: [], dpr: 1, scale: 1, quality: 'auto', shadow: true, time: 0, views: 0,
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.gl = gl; this.canvas = canvas;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.pM = prog(VS, FS); this.pD = prog(DVS, DFS); this.pS = prog(SVS, SFS); this.pP = prog(PVS, PFS); try { this.pA = prog(QVS, AFS); this.pC = prog(QVS, CFS); this.pB = prog(QVS, BFS); this.pE = prog(QVS, EFS); this.pG = prog(QVS, GFS); } catch (e) { console.warn('soft shadows off', e.message); this.pA = null; }
    this.white = this.tex(2, 2, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 2, 2); });
    this.sh = {}; this.empty = gl.createVertexArray();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    // particles
    this.pBuf = gl.createBuffer(); this.pVao = gl.createVertexArray(); this.pMax = 3000; this.pData = new Float32Array(this.pMax * 12);
    gl.bindVertexArray(this.pVao); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferData(gl.ARRAY_BUFFER, this.pData.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
    return true;
  },
  shadowMap(n) {
    if (this.sh[n]) return this.sh[n]; const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.sh[n] = { t, f, n };
  },
  mesh(v, ix) {
    const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), F = new Float32Array(v), big = F.length / 12 > 65535;
    let r = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < F.length; i += 12) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], F[i + k]); hi[k] = Math.max(hi[k], F[i + k]); }
    const c = V.mul(V.add(lo, hi), .5); for (let i = 0; i < F.length; i += 12) r = Math.max(r, Math.hypot(F[i] - c[0], F[i + 1] - c[1], F[i + 2] - c[2]));
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, F, gl.STATIC_DRAW); this.attr();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(ix) : new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    const m = { vao, vb, ib, n: ix.length, ty: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, r, c }; this.lean(m, F, ix, lo, big); if (this.track) this.track.push(m); return m;
  },
  /* a thinner list of triangles over the same points, for shadows and for things that are small on the screen. Points that share a small cube, a direction and a colour become one */
  lean(m, F, ix, lo, big) {
    const T = ix.length / 3; if (T < 260 || T > 32000 || m.r > 40) return; const at = new Map, rep = new Uint32Array(F.length / 12); let out, e;
    for (const f of [.07, .11, .16]) { e = m.r * f; at.clear(); out = []; for (let i = 0, j = 0; i < F.length; i += 12, j++) { const s = v => v > .45 ? 2 : v < -.45 ? 0 : 1, k = (((((F[i] - lo[0]) / e | 0) * 64 + ((F[i + 1] - lo[1]) / e | 0)) * 64 + ((F[i + 2] - lo[2]) / e | 0)) * 27 + s(F[i + 3]) * 9 + s(F[i + 4]) * 3 + s(F[i + 5])) * 125 + (F[i + 6] * 4.99 | 0) * 25 + (F[i + 7] * 4.99 | 0) * 5 + (F[i + 8] * 4.99 | 0), q = at.get(k); if (q === undefined) { at.set(k, j); rep[j] = j; } else rep[j] = q; }
    for (let i = 0; i < ix.length; i += 3) { const a = rep[ix[i]], b = rep[ix[i + 1]], c = rep[ix[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); } if (out.length < ix.length * .3) break; }
    if (out.length > ix.length * .7) return; const gl = this.gl; m.lx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.lx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(out) : new Uint16Array(out), gl.STATIC_DRAW); m.ln = out.length; m.le = e;
  },
  attr() { const gl = this.gl;[[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, o); }); },
  /* list of {m, c} -> static instanced mesh */
  /* far: a lighter model of the same thing for whole groups that are small on the screen, and for shadows */
  inst(mesh, list, far) {
    const gl = this.gl, F = new Float32Array(list.length * 20), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let sc = 0;
    list.forEach((q, i) => { F.set(q.m, i * 20); const c = q.c ? col(q.c) : [1, 1, 1]; F.set([c[0], c[1], c[2], 1], i * 20 + 16); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q.m[12 + k]); hi[k] = Math.max(hi[k], q.m[12 + k]); } sc = Math.max(sc, Math.hypot(q.m[0], q.m[1], q.m[2]), Math.hypot(q.m[4], q.m[5], q.m[6]), Math.hypot(q.m[8], q.m[9], q.m[10])); });
    const b = gl.createBuffer(), hook = me => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, me.vb); this.attr(); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 80, k * 16); gl.vertexAttribDivisor(4 + k, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, me.ib); gl.bindVertexArray(null); return vao; };
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW); const vao = hook(mesh);
    const o = { vao, ib2: b, ib0: mesh.ib, lx: mesh.lx, ln: mesh.ln, le: mesh.le * sc, n: mesh.n, ty: mesh.ty, count: list.length, F, c: V.mul(V.add(lo, hi), .5), r: V.dist(lo, hi) / 2 + (mesh.r + V.len(mesh.c)) * sc }; if (far) { o.va2 = hook(far); o.lx = far.ib; o.ln = far.n; o.le = mesh.r * sc * .047; } if (this.track) this.track.push(o); return o;
  },
  instUpdate(o) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, o.ib2); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.F); },
  free(list) { const gl = this.gl; for (const m of list) { if (m.isTex) gl.deleteTexture(m.t); else { gl.deleteVertexArray(m.vao); m.va2 && gl.deleteVertexArray(m.va2); m.vb && gl.deleteBuffer(m.vb); m.ib && gl.deleteBuffer(m.ib); m.ib2 && gl.deleteBuffer(m.ib2); m.vb && m.lx && gl.deleteBuffer(m.lx); } } },
  tex(w, h, f, rep) {
    const gl = this.gl, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h);
    const t = gl.createTexture(), o = { t, isTex: 1, c, x, redraw(g) { g(x, w, h); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); } };
    o.redraw(() => { }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const wr = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    if (this.track) this.track.push(o); return o;
  },
  /* a picture from plain numbers. The ground of a course keeps distances in one, leaves keep their colour in the see-through parts */
  data(w, h, d, o = {}) { const gl = this.gl, t = gl.createTexture(), q = { t, isTex: 1, w, h }; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); if (this.track) this.track.push(q); return q; },
  il: 0, it: 0, flipT: 0,
  resize() {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight, now = performance.now(); if (w !== this.lw || h !== this.lh) { const was = this.lw > this.lh, is = w > h; if (this.lw && was !== is) this.flipT = now; this.lw = w; this.lh = h; this.inT = 0; }
    /* in the middle of a swing a phone may think it was turned. Keep the picture as it was for a moment instead of rebuilding it twice */ if (this.hold && this.w && now - this.flipT < 900) return;
    if (!(this.inT > now)) { this.inT = now + 1500; const g = document.getElementById('hud'); if (g) { this.il = g.offsetLeft; this.it = g.offsetTop; } }
    const d = Math.min(window.devicePixelRatio || 1, 2) * this.scale; this.dpr = d;
    const W = Math.max(2, Math.round(w * d)), H = Math.max(2, Math.round(h * d)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    this.w = w; this.h = h;
  },
  cams: [], cam1: [], begin() { this.tris = this.calls = 0; this.q.length = 0; this.tq.length = 0; this.views = 0; this.cam1 = this.cams; this.cams = []; const gl = this.gl; this.fbo = null; if (this.fxq && this.pA && this.quality !== 'low') { const f = this.post(); if (f) { this.fbo = f.ms; gl.bindFramebuffer(gl.FRAMEBUFFER, f.ms); gl.disable(gl.SCISSOR_TEST); } } },
  /* off-screen pictures for the finishing pass, remade when the size changes */
  post() {
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height; let f = this.pf; if (f && f.W === W && f.H === H) return f.bad ? null : f; if (f) { for (const t of f.t) gl.deleteTexture(t); for (const r of f.r) gl.deleteRenderbuffer(r); for (const b of f.b) gl.deleteFramebuffer(b); }
    f = this.pf = { W, H, t: [], r: [], b: [] }; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = fm => { const r = gl.createRenderbuffer(); f.r.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fm, W, H); return r; }, tx = (fm, w, h, flt) => { const t = gl.createTexture(); f.t.push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fm, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, flt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }, fb = (c, d, ms) => { const b = gl.createFramebuffer(); f.b.push(b); gl.bindFramebuffer(gl.FRAMEBUFFER, b); if (c) ms ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) ms ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) f.bad = 1; return b; };
    gl.activeTexture(gl.TEXTURE0); f.ms = fb(rb(gl.RGBA8), rb(gl.DEPTH_COMPONENT24), 1); f.col = tx(gl.RGBA8, W, H, gl.LINEAR); f.dep = tx(gl.DEPTH_COMPONENT24, W, H, gl.NEAREST); f.res = fb(f.col, f.dep); f.aw = Math.max(1, W >> 1); f.ah = Math.max(1, H >> 1); f.ao = tx(gl.RGBA8, f.aw, f.ah, gl.LINEAR); f.aob = fb(f.ao); f.bw = Math.max(1, W >> 2); f.bh = Math.max(1, H >> 2); f.b1 = tx(gl.RGBA8, f.bw, f.bh, gl.LINEAR); f.b1b = fb(f.b1); f.b2 = tx(gl.RGBA8, f.bw, f.bh, gl.LINEAR); f.b2b = fb(f.b2); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (f.bad) this.fxq = 0; return f.bad ? null : f;
  },
  quad(p, b, x, y, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.viewport(x, y, w, h); gl.useProgram(p.p); gl.bindVertexArray(this.empty); },
  aoPass(v, X, Y, W, H, fov, asp) {
    const gl = this.gl, f = this.pf, near = v.near || .1, far = v.far || 600; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.res); gl.blitFramebuffer(0, 0, f.W, f.H, 0, 0, f.W, f.H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); f.zOk = 1;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.dep); this.quad(this.pA, f.aob, X >> 1, Y >> 1, W >> 1, H >> 1); let u = this.pA.u; gl.uniform1i(u.uD, 0); gl.uniform4f(u.uV, X / f.W, Y / f.H, W / f.W, H / f.H); gl.uniform2f(u.uTan, Math.tan(fov / 2) * asp, Math.tan(fov / 2)); gl.uniform2f(u.uNF, near, far); gl.uniform1f(u.uRad, v.ao ?? .42); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, f.ao); this.quad(this.pC, f.ms, X, Y, W, H); u = this.pC.u; gl.uniform1i(u.uD, 0); gl.uniform4f(u.uV, X / f.W, Y / f.H, W / f.W, H / f.H); gl.uniform2f(u.uPx, 1 / f.aw, 1 / f.ah); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true);
  },
  shinePass(v, X, Y, W, H, fov, asp, VP, Vm) {
    const gl = this.gl, f = this.pf, S = v.shine; if (!this.pG) return; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.res); gl.blitFramebuffer(0, 0, f.W, f.H, 0, 0, f.W, f.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); this.quad(this.pG, f.ms, X, Y, W, H); const u = this.pG.u; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.col); gl.uniform1i(u.uC, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.dep); gl.uniform1i(u.uD, 0); gl.uniform4f(u.uV, X / f.W, Y / f.H, W / f.W, H / f.H); gl.uniform2f(u.uTan, Math.tan(fov / 2) * asp, Math.tan(fov / 2)); gl.uniform2f(u.uNF, v.near || .1, v.far || 600); gl.uniform4f(u.uBx, ...(S.box || [-1e3, -1e3, 1e3, 1e3])); gl.uniform4f(u.uK, S.y || 0, S.k ?? .8, S.far ?? 2, S.rough ?? .05); gl.uniform3fv(u.uEye, v.eye); gl.uniform3f(u.uX, Vm[0], Vm[4], Vm[8]); gl.uniform3f(u.uY, Vm[1], Vm[5], Vm[9]); gl.uniform3f(u.uZ, -Vm[2], -Vm[6], -Vm[10]); gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  },
  /* finish the frame: gather, soft glow around bright spots, show */
  end() {
    if (!this.fbo || !this.views) return; const gl = this.gl, f = this.pf; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.res); gl.blitFramebuffer(0, 0, f.W, f.H, 0, 0, f.W, f.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    const u = this.pB.u, go = (t, b, x, y, m) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); this.quad(this.pB, b, 0, 0, f.bw, f.bh); gl.uniform1i(u.uD, 0); gl.uniform2f(u.uPx, x, y); gl.uniform1f(u.uM, m); gl.drawArrays(gl.TRIANGLES, 0, 3); }; go(f.col, f.b1b, 1 / f.W, 1 / f.H, 0); go(f.b1, f.b2b, 1 / f.bw, 0, 1); go(f.b2, f.b1b, 0, 1 / f.bh, 1);
    this.quad(this.pE, null, 0, 0, f.W, f.H); const F = this.focus, e = this.pE.u; gl.uniform1i(e.uD, 0); gl.uniform1i(e.uB, 1); gl.uniform1i(e.uZ, 2); gl.uniform1f(e.uVig, this.vig || 0); if (F && f.zOk) { gl.uniform4f(e.uF, F.d, F.k * f.H, Math.min(F.max ?? .02, .03) * f.H, F.slack || 0); gl.uniform2f(e.uNF, F.near, F.far); } else gl.uniform4f(e.uF, 1, 0, 0, 0); gl.uniform2f(e.uPx, 1 / f.W, 1 / f.H); f.zOk = 0; this.focus = null; this.vig = 0; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, f.dep); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.b1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.col); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.bindVertexArray(null); this.fbo = null;
  },
  /* mat: {tint, rough, metal, emis, alpha, spec, tex, unlit, kind, sway, noShadow, env, add, only, order} */
  draw(mesh, m, mat = R.def) { (mat.alpha !== undefined && mat.alpha < 1 || mat.blend ? this.tq : this.q).push({ mesh, m, mat }); },
  def: { rough: .6 },
  bindInst(d) {
    const gl = this.gl; gl.bindVertexArray(d.mesh.vao);
    if (!d.mesh.count) { const m = d.m, t = d.mat.tint ? col(d.mat.tint) : [1, 1, 1]; for (let k = 0; k < 4; k++) gl.vertexAttrib4f(4 + k, m[k * 4], m[k * 4 + 1], m[k * 4 + 2], m[k * 4 + 3]); gl.vertexAttrib4f(8, t[0], t[1], t[2], 1); }
  },
  /* lk: how many times bigger than a pixel the smallest detail of the thin copy may be at one meter; eye: where from, none for shadows */
  go(d, lk, eye) {
    const gl = this.gl, m = d.mesh; let n = m.n, thin = false; if (m.lx && lk && !d.mat.tex) { let e = m.le; if (!m.count) { const q = d.m; e *= Math.max(Math.hypot(q[0], q[1], q[2]), Math.hypot(q[4], q[5], q[6]), Math.hypot(q[8], q[9], q[10])); } thin = e < (eye ? lk * Math.max(0, V.dist(m.count ? m.c : M.pt(d.m, m.c), eye) - (m.count ? m.r : 0)) : m.va2 ? 9 : lk); }
    if (thin) { n = m.ln; if (m.va2) gl.bindVertexArray(m.va2); else gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.lx); } m.count ? gl.drawElementsInstanced(gl.TRIANGLES, n, m.ty, 0, m.count) : gl.drawElements(gl.TRIANGLES, n, m.ty, 0); if (thin && !m.va2) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.count ? m.ib0 : m.ib); this.tris += n / 3 * (m.count || 1); this.calls++;
  },
  vis(d, pl) {
    let c = d.mesh.c, r = d.mesh.r; if (!d.mesh.count) { const m = d.m; c = M.pt(m, c); r *= Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])); }
    for (const p of pl) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true;
  },
  planes(m) { const o = []; for (let i = 0; i < 6; i++) { const k = i >> 1, s = i & 1 ? 1 : -1, p = [m[3] + s * m[k], m[7] + s * m[4 + k], m[11] + s * m[8 + k], m[15] + s * m[12 + k]], l = Math.hypot(p[0], p[1], p[2]); o.push(p.map(v => v / l)); } return o; },
  /* draw one camera view. v: {x,y,w,h (css px), eye, target, up, fov (deg, vertical), near, far, env, focus, id, fx} */
  view(v) {
    const gl = this.gl, E = v.env, d = this.dpr, W = Math.max(1, Math.round(v.w * d)), H = Math.max(1, Math.round(v.h * d)), X = Math.round(v.x * d), Y = this.canvas.height - Math.round(v.y * d) - H, asp = W / H;
    let fov = v.fov * PI / 180; if (v.minH) { const need = 2 * Math.atan(Math.tan(v.minH * PI / 360) / asp); fov = Math.max(fov, need); }
    const Vm = M.look(v.eye, v.target, v.up), Pm = M.persp(fov, asp, v.near || .1, v.far || 600), VP = M.mul(Pm, Vm); v.vp = VP; v.fovR = fov; this.cams.push([v.eye, H / 2 / Math.tan(fov / 2)]);
    const sun = V.norm(E.sun), list = this.q, tl = this.tq;
    // shadows
    let SM = null, smap = null; const useSh = this.shadow && E.shadowR > 0;
    if (useSh) {
      smap = this.shadowMap(v.small ? 1024 : this.quality === 'low' ? 1024 : 2048); const r = E.shadowR, f = v.focus || v.target, tx = 2 * r / smap.n;
      const Ls = M.look(V.mad(f, sun, r * 3), f, Math.abs(sun[1]) > .98 ? [0, 0, 1] : [0, 1, 0]); Ls[12] = Math.round(Ls[12] / tx) * tx; Ls[13] = Math.round(Ls[13] / tx) * tx; SM = M.mul(M.ortho(r, .1, r * 7), Ls);
      gl.bindFramebuffer(gl.FRAMEBUFFER, smap.f); gl.viewport(0, 0, smap.n, smap.n); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pD.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.white.t); /* never the shadow picture itself */ gl.uniformMatrix4fv(this.pD.u.uVP, false, SM); gl.uniform1f(this.pD.u.uTime, this.time);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const pl = this.planes(SM);
      for (const q of list) { if (q.mat.noShadow || q.mat.only !== undefined && q.mat.only !== v.id || q.mat.hide === v.id && v.id !== undefined || !this.vis(q, pl)) continue; gl.uniform1f(this.pD.u.uSway, q.mat.sway || 0); const cu = q.mat.surf === 29 && q.mat.tex ? 1 : 0; gl.uniform1f(this.pD.u.uCut, cu); if (cu) { gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.pD.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, q.mat.tex.t); } this.bindInst(q); this.go(q, tx * 3.5); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.CULL_FACE);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(X, Y, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    const glob = u => { gl.uniform3fv(u.uSky0, col(E.sky[0])); gl.uniform3fv(u.uSky1, col(E.sky[1])); gl.uniform3fv(u.uSky2, col(E.sky[2])); gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunC, V.mul(col(E.sunC), (E.sunI ?? 2.6) * 1.09)); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uExp, (E.exp ?? 1) * this.bright); if (u.uClouds) gl.uniform1f(u.uClouds, E.clouds || 0); if (u.uStars) gl.uniform1f(u.uStars, E.stars || 0); };
    // sky
    gl.useProgram(this.pS.p); glob(this.pS.u); gl.uniformMatrix4fv(this.pS.u.uIV, false, M.inv(Vm)); gl.uniform2f(this.pS.u.uTan, Math.tan(fov / 2) * asp, Math.tan(fov / 2)); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    // meshes
    const P = this.pM, u = P.u; gl.useProgram(P.p); glob(u); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, v.eye);
    if (useSh) { gl.uniformMatrix4fv(u.uSM, false, SM); gl.uniform1f(u.uNB, E.shadowR / smap.n * 3.2); } gl.uniform1f(u.uShOn, useSh ? 1 : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (smap || this.shadowMap(1024)).t); gl.uniform1i(u.uShadow, 1); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
    const A = E.amb || [E.sky[0], E.sky[2]], ai = (E.ambI ?? .7) * .97; gl.uniform1f(u.uBox, this.quality === 'low' || this.plain ? 0 : E.box ?? (E.clouds ? 0 : .85)); gl.uniform1f(u.uDet, this.quality === 'low' || this.plain ? 0 : 1); gl.uniform3fv(u.uAmbS, V.mul(col(A[0]), ai)); gl.uniform3fv(u.uAmbG, V.mul(col(A[1]), ai)); gl.uniform3fv(u.uRim, V.mul(col(E.rim || '#ffffff'), E.rimI ?? .12));
    gl.uniform3fv(u.uFogC, col(E.fog?.[0] || E.sky[1])); gl.uniform4f(u.uFog, E.fog?.[1] ?? 40, E.fog?.[2] ?? 0, E.fog?.[3] ?? 0, 1);
    const pl4 = new Float32Array(16), pc = new Float32Array(12); (E.lights || []).slice(0, 4).forEach((l, i) => { pl4.set([...l.p, l.r], i * 4); pc.set(V.mul(col(l.c), l.i ?? 1), i * 3); }); gl.uniform4fv(u.uPL, pl4); gl.uniform3fv(u.uPC, pc);
    const pl = this.planes(VP), lk = 2 * Math.tan(fov / 2) / H * 2.6; let cull = true, lt = null, a2c = false; gl.uniform1f(u.uCov, 0); gl.enable(gl.CULL_FACE);
    const run = (q, tr) => {
      const m = q.mat; if (m.only !== undefined && m.only !== v.id || v.id !== undefined && m.hide === v.id || !this.vis(q, pl)) return;
      gl.uniform1f(u.uRough, m.rough ?? .6); gl.uniform1f(u.uMetal, m.metal || 0); gl.uniform1f(u.uEmis, m.emis || 0); gl.uniform1f(u.uAlpha, m.alpha ?? 1); gl.uniform1f(u.uSpec, m.spec ?? 1); gl.uniform1f(u.uUnlit, m.unlit ? 1 : 0); gl.uniform1i(u.uKind, m.kind || 0); gl.uniform1i(u.uSurf, m.surf || 0); gl.uniform1f(u.uSway, m.sway || 0); gl.uniform1f(u.uEnv, m.env ?? E.env ?? 1); gl.uniform1f(u.uTexOn, m.tex ? 1 : 0);
      const t = m.tex || this.white; if (t !== lt) { gl.bindTexture(gl.TEXTURE_2D, t.t); lt = t; }
      const wc = m.kind !== 2; if (wc !== cull) { cull = wc; wc ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE); } { const w = q.m, f = w && w[0] * (w[5] * w[10] - w[6] * w[9]) - w[1] * (w[4] * w[10] - w[6] * w[8]) + w[2] * (w[4] * w[9] - w[5] * w[8]) < 0; gl.frontFace(f || m.mirror ? gl.CW : gl.CCW); }
      { const c = !tr && m.surf === 29; if (c !== a2c) { a2c = c; c ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uCov, c ? 1 : 0); } }
      if (tr) { gl.depthMask(!!m.write); m.add ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      this.bindInst(q); this.go(q, lk, v.eye);
    };
    for (const q of list) run(q, false); if (a2c) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uCov, 0); a2c = false; }
    if (this.fbo && !v.small && v.ao !== 0) { this.aoPass(v, X, Y, W, H, fov, asp); if (v.shine) this.shinePass(v, X, Y, W, H, fov, asp, VP, Vm); gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (smap || this.shadowMap(1024)).t); gl.viewport(X, Y, W, H); lt = null; cull = true; gl.frontFace(gl.CCW); gl.activeTexture(gl.TEXTURE0); }
    if (tl.length) { gl.enable(gl.BLEND); const e = v.eye; for (const q of tl) { const c = q.mesh.count ? q.mesh.c : [q.m[12], q.m[13], q.m[14]]; q.d = (q.mat.order || 0) * 1e6 + V.dist(c, e); } tl.sort((a, b) => b.d - a.d); for (const q of tl) run(q, true); }
    gl.frontFace(gl.CCW); gl.enable(gl.CULL_FACE);
    if (v.fx !== false) this.parts(v, Vm, VP);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); this.views++;
  },
  parts(v, Vm, VP) {
    const gl = this.gl, D = this.pData; let n = 0;
    for (const p of FX.list) { if (n >= this.pMax) break; if (p.only !== undefined && p.only !== v.id) continue; const t = p.t / p.life, a = (p.fade ? Math.min(1, t * 6) : 1) * (1 - t * t) * p.a, s = lerp(p.s, p.s1, t), c = p.c, st = p.st; D.set([p.p[0], p.p[1], p.p[2], s, c[0] * p.i, c[1] * p.i, c[2] * p.i, p.add ? -a : a, st ? p.v[0] * st : 0, st ? p.v[1] * st : 0, st ? p.v[2] * st : 0, p.k], n * 12); n++; }
    if (!n) return; const u = this.pP.u; gl.useProgram(this.pP.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uR, Vm[0], Vm[4], Vm[8]); gl.uniform3f(u.uU, Vm[1], Vm[5], Vm[9]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 12); gl.bindVertexArray(this.pVao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.enable(gl.CULL_FACE); gl.depthMask(true);
  },
  /* how many pixels tall something s meters high at p was, in the last frame's nearest view */
  px(p, s) { let m = 0; for (const [e, k] of this.cam1) m = Math.max(m, s * k / Math.max(.2, V.dist(p, e))); return m; },
  /* world point -> css pixels inside a view, or null when behind */
  project(v, p) { const m = v.vp; if (!m) return null; const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w <= 0) return null; return [v.x - this.il + ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * v.w, v.y - this.it + (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * v.h, w]; },
};

/* ---------- particles: k 0 soft, 1 disc, 2 ring, 3 square ---------- */
const FX = {
  list: [],
  add(p, v, o) { if (this.list.length > 2400) this.list.shift(); const q = { p: p.slice(), v, t: 0, life: o.life || 1, s: o.s ?? .1, s1: o.s1 ?? o.s ?? .1, c: col(o.c || '#ffffff'), a: o.a ?? 1, i: o.i ?? 1, g: o.g || 0, d: o.d || 0, k: o.k || 0, add: o.add, st: o.st || 0, fade: o.fade, only: o.only, floor: o.floor }; this.list.push(q); return q; },
  burst(p, n, sp, o) { for (let i = 0; i < n; i++) { const a = rnd(TAU), z = rnd(-1, 1), r = Math.sqrt(1 - z * z), k = sp * rnd(.35, 1); this.add(p, [Math.cos(a) * r * k, Math.abs(z) * k * (o.up ?? 1) + (o.lift || 0), Math.sin(a) * r * k], { ...o, life: (o.life || 1) * rnd(.6, 1.1), c: Array.isArray(o.cs) ? pick(o.cs) : o.c }); } },
  step(dt) { let j = 0; const L = this.list; for (const p of L) { p.t += dt; if (p.t >= p.life) continue; p.v[1] -= p.g * dt; if (p.d) { const k = Math.exp(-p.d * dt); p.v[0] *= k; p.v[1] *= k; p.v[2] *= k; } p.p[0] += p.v[0] * dt; p.p[1] += p.v[1] * dt; p.p[2] += p.v[2] * dt; if (p.floor !== undefined && p.p[1] < p.floor) { p.p[1] = p.floor; p.v[1] *= -.35; p.v[0] *= .6; p.v[2] *= .6; } L[j++] = p; } L.length = j; },
  clear() { this.list.length = 0; },
};
if (typeof module !== 'undefined') module.exports = { V, M, Q, Prim, clamp, lerp, smooth, damp, angDiff, rnd, seeded, TAU, PI };
