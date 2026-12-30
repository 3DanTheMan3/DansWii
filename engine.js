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
/* shuffles a list, the same way in every browser. Sorting by chance does not: each browser sorts in its own order */
Object.defineProperty(Array.prototype, 'mixed', { value() { for (let i = this.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, t = this[i]; this[i] = this[j]; this[j] = t; } return this; } });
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
  /* any 4 by 4 matrix backwards */
  inv4(m) {
    const o = new Float64Array(16), a = m[0] * m[5] - m[1] * m[4], b = m[0] * m[6] - m[2] * m[4], c = m[0] * m[7] - m[3] * m[4], d = m[1] * m[6] - m[2] * m[5], e = m[1] * m[7] - m[3] * m[5], f = m[2] * m[7] - m[3] * m[6], g = m[8] * m[13] - m[9] * m[12], h = m[8] * m[14] - m[10] * m[12], i = m[8] * m[15] - m[11] * m[12], j = m[9] * m[14] - m[10] * m[13], k = m[9] * m[15] - m[11] * m[13], l = m[10] * m[15] - m[11] * m[14], q = 1 / (a * l - b * k + c * j + d * i - e * h + f * g);
    o[0] = (m[5] * l - m[6] * k + m[7] * j) * q; o[1] = (m[2] * k - m[1] * l - m[3] * j) * q; o[2] = (m[13] * f - m[14] * e + m[15] * d) * q; o[3] = (m[10] * e - m[9] * f - m[11] * d) * q; o[4] = (m[6] * i - m[4] * l - m[7] * h) * q; o[5] = (m[0] * l - m[2] * i + m[3] * h) * q; o[6] = (m[14] * c - m[12] * f - m[15] * b) * q; o[7] = (m[8] * f - m[10] * c + m[11] * b) * q;
    o[8] = (m[4] * k - m[5] * i + m[7] * g) * q; o[9] = (m[1] * i - m[0] * k - m[3] * g) * q; o[10] = (m[12] * e - m[13] * c + m[15] * a) * q; o[11] = (m[9] * c - m[8] * e - m[11] * a) * q; o[12] = (m[5] * h - m[4] * j - m[6] * g) * q; o[13] = (m[0] * j - m[1] * h + m[2] * g) * q; o[14] = (m[13] * b - m[12] * d - m[14] * a) * q; o[15] = (m[8] * d - m[9] * b + m[10] * a) * q; return o;
  },
  inv(m) { return new Float32Array(this.inv4(m)); },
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
  /* k below 1 builds a lighter copy of the same shape, for things seen small. hd: everything else gets finer curves, rounded edges and rounded bends */
  k: 1, hd: 1, far: false, n(v, lo = 3) { return this.k < 1 ? Math.max(Math.min(v, lo), Math.round(v * this.k)) : this.hd ? Math.min(Math.max(v, 84), Math.round(v * 1.75)) : v; },
  grid(nu, nv, f, flip) { // f(u,v)->[pos,nrm]
    const w = nu + 1, N = w * (nv + 1), p = new Array(N * 3), n = new Array(N * 3), u = new Array(N * 2); let k = 0;
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++, k++) { const [P, Q] = f(a / nu, b / nv), t = k * 3; p[t] = P[0]; p[t + 1] = P[1]; p[t + 2] = P[2]; n[t] = Q[0]; n[t + 1] = Q[1]; n[t + 2] = Q[2]; u[k * 2] = a / nu; u[k * 2 + 1] = b / nv; }
    return { p, n, u, i: Prim.quads(nu, nv, flip) };
  },
  quads(nu, nv, flip) { const w = nu + 1, i = new Array(nu * nv * 6); let k = 0; for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const q = b * w + a; i[k] = q; i[k + 1] = flip ? q + 1 : q + w; i[k + 2] = flip ? q + w : q + 1; i[k + 3] = q + 1; i[k + 4] = flip ? q + w + 1 : q + w; i[k + 5] = flip ? q + w : q + w + 1; k += 6; } return i; },
  /* a surface given only by its points; normals are worked out from the neighbors. wrap: the u direction closes on itself */
  surf(nu, nv, f, flip, wrap) {
    if (this.k < 1) { nu = this.n(nu, 5); nv = this.n(nv, 3); } else if (this.hd) { const m = nu * nv, c = m > 9000 ? 1 : m > 3000 ? 1.3 : 1.75; nu = Math.round(nu * c); nv = Math.round(nv * c); }
    const w = nu + 1, N = w * (nv + 1), p = new Array(N * 3), n = new Array(N * 3), uv = new Array(N * 2); for (let b = 0, k = 0; b <= nv; b++) for (let a = 0; a <= nu; a++, k++) { const u = a / nu, v = b / nv, P = f(wrap && a === nu ? 0 : u, v); p[k * 3] = P[0]; p[k * 3 + 1] = P[1]; p[k * 3 + 2] = P[2]; uv[k * 2] = u; uv[k * 2 + 1] = v; }
    const sg = flip ? -1 : 1, X = [0, 0, 0], du = (a, b) => { const l = b * w + (wrap ? (a - 1 + nu) % nu : a ? a - 1 : 0), r = b * w + (wrap ? (a + 1) % nu : a < nu ? a + 1 : nu); for (let j = 0; j < 3; j++) X[j] = p[r * 3 + j] - p[l * 3 + j]; };
    for (let b = 0, k = 0; b <= nv; b++) for (let a = 0; a <= nu; a++, k++) { const t = (b ? k - w : k) * 3, d = (b < nv ? k + w : k) * 3, Y0 = p[d] - p[t], Y1 = p[d + 1] - p[t + 1], Y2 = p[d + 2] - p[t + 2]; du(a, b); let x = Y1 * X[2] - Y2 * X[1], y = Y2 * X[0] - Y0 * X[2], z = Y0 * X[1] - Y1 * X[0], l = Math.hypot(x, y, z); if (l < 1e-9) { /* a point where the surface closes: borrow the direction of the next row */ du(a, b ? b === nv ? nv - 1 : b : 1); x = Y1 * X[2] - Y2 * X[1]; y = Y2 * X[0] - Y0 * X[2]; z = Y0 * X[1] - Y1 * X[0]; l = Math.hypot(x, y, z); if (l < 1e-9) { x = z = 0; y = b * 2 < nv ? 1 : -1; l = 1; } } l = sg / l; n[k * 3] = x * l; n[k * 3 + 1] = y * l; n[k * 3 + 2] = z * l; }
    return { p, n, u: uv, i: this.quads(nu, nv, flip) };
  },
  /* stacked outlines: rings [[y, halfWidth, halfDepth, x?, z?, square?], ...] bottom to top, smoothed between */
  loft(rings, seg = 24, sub = 4, dent) {
    const N = rings.length - 1, at = v => { const q = clamp(v, 0, 1) * N, i = Math.min(N - 1, q | 0), t = q - i, P = k => rings[clamp(k, 0, N)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), o = []; for (let k = 0; k < 6; k++) { const A = a[k] || 0, B = b[k] || 0, C = c[k] || 0, D = d[k] || 0, m0 = (C - A) / 2, m1 = (D - B) / 2; o.push((2 * t * t * t - 3 * t * t + 1) * B + (t * t * t - 2 * t * t + t) * m0 + (3 * t * t - 2 * t * t * t) * C + (t * t * t - t * t) * m1); } return o; };
    return Prim.surf(seg, N * sub, (u, v) => { const r = at(1 - v), a = u * TAU, c = Math.cos(a), n = Math.sin(a), e = 1 - clamp(r[5], 0, .6), sx = Math.sign(c) * Math.pow(Math.abs(c), e), sz = Math.sign(n) * Math.pow(Math.abs(n), e), k = dent ? 1 + dent(a, r[0], 1 - v) : 1; return [r[3] + sx * Math.max(0, r[1]) * k, r[0], r[4] + sz * Math.max(0, r[2]) * k]; }, true, true);
  },
  /* a tube along points, tapered; flat squashes it into a ribbon-like lock facing side */
  tube(P, r0, r1, seg = 6, flat = 1, side) {
    let A = P.map((p, i) => i / (P.length - 1)); if (this.k < 1) { seg = this.n(seg, 4); if (P.length > 5) { const f = (p, i) => i % 2 === 0 || i === P.length - 1; A = A.filter(f); P = P.filter(f); } }
    else if (this.hd) { seg = Math.max(8, this.n(seg)); if (P.length > 2 && P.length < 15) { /* bends are turned, not mitered */ const Q = [P[0]], B = [0]; for (let i = 1; i < P.length - 1; i++) { const p = P[i], a = V.sub(P[i - 1], p), b = V.sub(P[i + 1], p), la = V.len(a), lb = V.len(b), cs = la && lb ? -V.dot(a, b) / la / lb : 1; if (cs > .992 || la < 1e-6 || lb < 1e-6) { Q.push(p); B.push(A[i]); continue; } const k = .32, m = cs > .85 ? 2 : 3; for (let j = 0; j <= m; j++) { const t = j / m, s = 1 - t; Q.push([0, 1, 2].map(c => p[c] + a[c] * k * s * s + b[c] * k * t * t)); B.push(A[i] + (t < .5 ? (A[i - 1] - A[i]) * k * s * s : (A[i + 1] - A[i]) * k * t * t)); } } Q.push(P[P.length - 1]); B.push(1); P = Q; A = B; } }
    const n = P.length - 1; let S = side || [0, 1, 0]; const F = P.map((p, i) => { const d = V.norm(V.sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)])); let x = V.cross(d, S); x = V.len(x) < .01 ? V.cross(d, [1, 0, 0]) : x; x = V.norm(x); return [p, x, V.cross(x, d)]; });
    return Prim.grid(seg, n, (u, v) => { const i = Math.round(v * n), [p, x, z] = F[i], a = u * TAU, t = A[i], r = typeof r1 === 'function' ? r1(t) * r0 : lerp(r0, r1, t), c = Math.cos(a), k = Math.sin(a), q = V.add(V.mul(x, c * r), V.mul(z, k * r * flat)); return [V.add(p, q), V.norm(V.add(V.mul(x, c * flat), V.mul(z, k)))]; });
  },
  join(...g) { const o = { p: [], n: [], u: [], i: [] }; for (const q of g) { const b = o.p.length / 3; for (let k = 0; k < q.p.length; k++) { o.p.push(q.p[k]); o.n.push(q.n[k]); } for (let k = 0; k < q.u.length; k++) o.u.push(q.u[k]); for (let k = 0; k < q.i.length; k++) o.i.push(q.i[k] + b); } return o; },
  sphere: (r = 1, s = 20, t = 12) => Prim.grid(Prim.n(s, 6), Prim.n(t, 4), (u, v) => { const a = u * TAU, b = v * PI, n = [Math.sin(b) * Math.cos(a), Math.cos(b), -Math.sin(b) * Math.sin(a)]; return [V.mul(n, r), n]; }),
  plane: (w = 1, d = 1, nx = 1, nz = 1) => Prim.grid(nx, nz, (u, v) => [[(u - .5) * w, 0, (v - .5) * d], [0, 1, 0]]),
  disc(r = 1, s = 24) { s = Math.max(s, Prim.n(s, 8)); const p = [0, 0, 0], n = [0, 1, 0], u = [.5, .5], i = []; for (let k = 0; k <= s; k++) { const a = k / s * TAU; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); n.push(0, 1, 0); u.push(.5 + Math.cos(a) / 2, .5 + Math.sin(a) / 2); if (k) i.push(0, k + 1, k); } return { p, n, u, i }; },
  /* A block. Its edges are turned over a little: each face is drawn in from the edge and the strip between two faces bends from one to the other, so light runs along it.
     That costs no more points than a sharp block. bx remembers the size, so that Geo can make it again when it is stretched */
  box(w = 1, h = 1, d = 1, sharp) {
    const S = [w / 2, h / 2, d / 2], m = Math.min(w, h, d), r = sharp || this.far || !this.hd || this.k < 1 || m <= 0 ? 0 : Math.min(m * .16, .028 + .004 * Math.sqrt(w * h * d) ** .6), p = [], n = [], u = [], i = [], at = {}, id = (ax, sg, a, b) => ((ax * 2 + (sg > 0 ? 1 : 0)) * 4) + (b > 0 ? 2 : 0) + (a > 0 ? 1 : 0);
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) { const a = (ax + 1) % 3, b = (ax + 2) % 3, k = p.length / 3; for (const y of [-1, 1]) for (const x of [-1, 1]) { const c = [0, 0, 0], q = [0, 0, 0]; c[ax] = sg * S[ax]; c[a] = x * (S[a] - r); c[b] = y * (S[b] - r); q[ax] = sg; p.push(...c); n.push(...q); u.push((x + 1) / 2, (y + 1) / 2); } sg > 0 ? i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    if (r) { const tri = (a, b, c) => { const P = q => [p[q * 3], p[q * 3 + 1], p[q * 3 + 2]], A = P(a), B = P(b), C = P(c), N = V.cross(V.sub(B, A), V.sub(C, A)); V.dot(N, V.add(V.add(A, B), C)) < 0 ? i.push(a, c, b) : i.push(a, b, c); };
      for (let ax = 0; ax < 3; ax++) { const a = (ax + 1) % 3, b = (ax + 2) % 3; for (const x of [-1, 1]) for (const y of [-1, 1]) { /* the edge along ax, between the faces a = x and b = y */ const A0 = id(a, x, y, -1), A1 = id(a, x, y, 1), B0 = id(b, y, -1, x), B1 = id(b, y, 1, x); tri(A0, A1, B0); tri(A1, B1, B0); } }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, y, z, x), id(2, z, x, y)); }
    return { p, n, u, i, bx: [w, h, d] };
  },
  rbox(w = 1, h = 1, d = 1, r = .1, s = 3) {
    r = Math.min(r, w / 2, h / 2, d / 2); if (!r) return Prim.box(w, h, d); const r0 = r; if (this.k < 1 || this.far) s = 1; else if (this.hd && r > .025 && s < 5) s++; const H = [w / 2 - r, h / 2 - r, d / 2 - r], S = [w / 2, h / 2, d / 2], g = [];
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const a = (ax + 1) % 3, b = (ax + 2) % 3, N = s * 2 + 1;
      const m = (t, k) => { const q = Math.round(t * N); return q <= s ? -H[k] - r * Math.tan((s - q) / s * PI / 4) : H[k] + r * Math.tan((q - s - 1) / s * PI / 4); };
      g.push(Prim.grid(N, N, (u, v) => { const c = [0, 0, 0]; c[ax] = sg * S[ax]; c[a] = m(u, a); c[b] = m(v, b); const q = c.map((x, k) => clamp(x, -H[k], H[k])), n = V.norm(V.sub(c, q)); return [V.mad(q, n, r), n]; }, sg > 0));
    }
    const o = Prim.join(...g), P = o.p, I = o.i; // fix winding by testing each triangle
    for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2]; if ((y1 * z2 - z1 * y2) * (P[a] + P[b] + P[c]) + (z1 * x2 - x1 * z2) * (P[a + 1] + P[b + 1] + P[c + 1]) + (x1 * y2 - y1 * x2) * (P[a + 2] + P[b + 2] + P[c + 2]) < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } }
    o.rb = [w, h, d, r0, s]; return o;
  },
  /* a cylinder with its middle at the origin (cyl stands on it) */ cyc(a, b, h, n) { const g = Prim.cyl(a, b, h, n), q = { ...g, p: g.p.slice() }; for (let i = 1; i < q.p.length; i += 3) q.p[i] -= h / 2; return q; },
  /* profile: [[radius,y],...] from bottom to top. A repeated point makes an edge, which is turned over a little like those of a block. Up to six sides, or eight on something big, are meant to be seen */
  lathe(pr, s = 24, round) {
    const R0 = Math.max(...pr.map(q => q[0])), fine = this.hd && this.k >= 1; if (this.k < 1) s = this.n(s, 7); else if (fine && (round ? s > 4 : s > 6 && !(s === 8 && R0 > 1))) s = Math.max(R0 < .03 ? 10 : 16, this.n(s));
    const G = [[pr[0]]]; for (let k = 1; k < pr.length; k++) { const a = pr[k], b = pr[k - 1]; if (a[0] === b[0] && a[1] === b[1]) G.push([a]); else G[G.length - 1].push(a); }
    /* a turned profile given as a few points becomes a flowing curve through them; sharp turns stay sharp */
    const flow = g => { const n = g.length; if (n < 4) return g; const D = [], l = []; for (let i = 0; i < n - 1; i++) { const x = g[i + 1][0] - g[i][0], y = g[i + 1][1] - g[i][1], q = Math.hypot(x, y) || 1e-6; D.push([x / q, y / q]); l.push(q); } const T = i => { if (!i || i === n - 1) { const d = D[i ? n - 2 : 0]; return g[i][0] < 1e-6 && Math.abs(d[0]) > .7 ? [Math.sign(d[0]), 0] : null; } const a = D[i - 1], b = D[i], c = a[0] * b[0] + a[1] * b[1]; if (c < .42) return null; const x = a[0] + b[0], y = a[1] + b[1], q = Math.hypot(x, y); return [x / q, y / q]; }, o = [g[0]]; for (let i = 0; i < n - 1; i++) { const a = g[i], b = g[i + 1], u = T(i) || D[i], v = T(i + 1) || D[i], m = u[0] * v[0] + u[1] * v[1] > .9995 || l[i] < R0 * .07 ? 1 : l[i] > R0 * .3 ? 4 : 3; for (let k = 1; k <= m; k++) { const t = k / m, h1 = t * t * (3 - 2 * t), h2 = t * (1 - t) * (1 - t) * Math.min(l[i], (l[i - 1] ?? l[i]) * 1.3), h3 = t * t * (t - 1) * Math.min(l[i], (l[i + 1] ?? l[i]) * 1.3); o.push(k === m ? b : [Math.max(0, lerp(a[0], b[0], h1) + u[0] * h2 + v[0] * h3), lerp(a[1], b[1], h1) + u[1] * h2 + v[1] * h3]); } } return o; };
    const L = G.filter(g => g.length > 1).map(g => fine && !round ? flow(g) : g), at = [], nm = [], cut = []; L.forEach((g, j) => { const N1 = g.map((q, k) => { const a = g[Math.max(0, k - 1)], b = g[Math.min(g.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; }), P = g.map(q => q.slice()), nx = L[j + 1], ed = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); cut.push([P, N1, 0]); });
    if (fine) for (let j = 0; j + 1 < cut.length; j++) { const A = cut[j][0], B = cut[j + 1][0], a = A[A.length - 1], a1 = A[A.length - 2], b = B[0], b1 = B[1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6 || a[0] < 1e-6) continue; const la = Math.hypot(a[0] - a1[0], a[1] - a1[1]), lb = Math.hypot(b1[0] - b[0], b1[1] - b[1]), r = Math.min(la * .3, lb * .3, R0 * .06, .03); if (r < 1e-4) continue; a[0] += (a1[0] - a[0]) / la * r; a[1] += (a1[1] - a[1]) / la * r; b[0] += (b1[0] - b[0]) / lb * r; b[1] += (b1[1] - b[1]) / lb * r; cut[j][2] = 1; }
    const p = [], n = [], u = [], i = [], w = s + 1, C = [], N = []; for (let a = 0; a <= s; a++) { C.push(Math.cos(a / s * TAU)); N.push(Math.sin(a / s * TAU)); }
    const strip = b => { for (let a = 0; a < s; a++) { const q = b + a; i.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } }; for (const [P, Q, join] of cut) { P.forEach((q, k) => { const b = p.length / 3; for (let a = 0; a <= s; a++) { p.push(q[0] * C[a], q[1], q[0] * N[a]); const x = Q[k][0] * C[a], z = Q[k][0] * N[a], l = Math.hypot(x, Q[k][1], z) || 1; n.push(x / l, Q[k][1] / l, z / l); u.push(a / s, k / (P.length - 1)); } if (k < P.length - 1 || join) strip(b); }); }
    return { p, n, u, i };
  },
  cyl: (r0 = 1, r1 = 1, h = 1, s = 20) => Prim.lathe([[0, 0], [r0, 0], [r0, 0], [r1, h], [r1, h], [0, h]], s, 1),
  /* unit part along +Y from 0 to 1, radius 1, round ends squashed by scale: used for limbs */
  limb: (t = 1, s = 12) => Prim.lathe([[0, -.09], [.6, -.06], [.95, 0], [1, .06], [lerp(1, t, .5), .5], [t, .94], [t * .95, 1], [t * .6, 1.06], [0, 1.09]], Math.max(s, Prim.hd && Prim.k >= 1 ? s > 4 ? 10 : 6 : s), 1),
  torus: (R = 1, r = .3, s = 28, t = 12, arc = TAU) => Prim.grid(Prim.n(s, 8), Prim.hd && Prim.k >= 1 ? Math.max(8, Prim.n(t)) : Prim.n(t, 4), (u, v) => { const a = u * arc, b = v * TAU, c = Math.cos(b), n = [c * Math.cos(a), Math.sin(b), c * Math.sin(a)]; return [[(R + r * c) * Math.cos(a), r * Math.sin(b), (R + r * c) * Math.sin(a)], n]; }),
  /* flat polygon [[x,y]..] (counter-clockwise, star-shaped about the origin) pushed out along z. Its rim is turned over a little, and gentle corners are smooth */
  extrude(poly, d = 1) {
    const p = [], n = [], u = [], i = [], N = poly.length, E = poly.map((a, k) => { const c = poly[(k + 1) % N], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-9; return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l, l]; }), sm = k => { const a = E[(k + N - 1) % N], b = E[k]; return this.hd && a[0] * b[0] + a[1] * b[1] > .78; }, ml = Math.min(...E.map(e => e[2])), sz = Math.max(...poly.map(q => Math.hypot(q[0], q[1]))), r = this.hd && this.k >= 1 ? Math.min(Math.abs(d) * .2, ml * .3, sz * .05, .025) : 0;
    const J = poly.map((q, k) => { const a = E[(k + N - 1) % N], b = E[k], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); if (l < .2) return [q[0] - (a[0] + b[0]) * r, q[1] - (a[1] + b[1]) * r]; const m = r / l / Math.max(.35, l / 2); return [q[0] - x * m, q[1] - y * m]; }), cap = {};
    for (const z of [d / 2, -d / 2]) { const b = p.length / 3, s = Math.sign(z) || 1; cap[s] = b; p.push(0, 0, z); n.push(0, 0, s); u.push(.5, .5); J.forEach((q, k) => { p.push(q[0], q[1], z); n.push(0, 0, s); u.push(poly[k][0], poly[k][1]); }); for (let k = 0; k < N; k++) { const a = b + 1 + k, c = b + 1 + (k + 1) % N; s > 0 ? i.push(b, a, c) : i.push(b, c, a); } }
    const h = d / 2 - Math.sign(d) * r; for (let k = 0; k < N; k++) { const a = poly[k], k2 = (k + 1) % N, c = poly[k2], e = E[k], nn = (at, o) => { if (!sm(at)) return [e[0], e[1]]; const x = e[0] + o[0], y = e[1] + o[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, A = nn(k, E[(k + N - 1) % N]), B = nn(k2, E[k2]), b = p.length / 3; p.push(a[0], a[1], h, a[0], a[1], -h, c[0], c[1], -h, c[0], c[1], h); n.push(A[0], A[1], 0, A[0], A[1], 0, B[0], B[1], 0, B[0], B[1], 0); for (let j = 0; j < 8; j++) u.push(0); i.push(b, b + 1, b + 2, b, b + 2, b + 3); if (r) { const f = cap[1] + 1, g = cap[-1] + 1; i.push(b + 3, f + k2, b, f + k2, f + k, b, b + 1, g + k, b + 2, g + k, g + k2, b + 2); } }
    return { p, n, u, i };
  },
};
/* what a color is made of, for models that share a palette; code numbers are listed in people.js */
const SURF = {}; const surfs = (code, ...c) => c.forEach(k => SURF[k] = code);
class Geo {
  constructor() { this.v = []; this.ix = []; this.n = 0; }
  add(g, m, color = '#ffffff', emis) {
    m = m || M.id(); if (g.bx || g.rb) { /* a stretched block would have stretched edges */ const a = Math.hypot(m[0], m[1], m[2]), b = Math.hypot(m[4], m[5], m[6]), c = Math.hypot(m[8], m[9], m[10]); if (a && b && c && (Math.abs(a - b) > .01 * a || Math.abs(b - c) > .01 * b)) { const q = g.bx || g.rb; g = g.bx ? Prim.box(q[0] * a, q[1] * b, q[2] * c) : Prim.rbox(q[0] * a, q[1] * b, q[2] * c, q[3] * Math.min(a, b, c), Math.min(3, q[4])); m = [m[0] / a, m[1] / a, m[2] / a, 0, m[4] / b, m[5] / b, m[6] / b, 0, m[8] / c, m[9] / c, m[10] / c, 0, m[12], m[13], m[14], 1]; } }
    const X = [m[0], m[1], m[2]], Y = [m[4], m[5], m[6]], Z = [m[8], m[9], m[10]], cx = V.cross(Y, Z), cy = V.cross(Z, X), cz = V.cross(X, Y), neg = V.dot(X, cx) < 0;
    const sg = neg ? -1 : 1, P = g.p, N = g.n, U = g.u, I = g.i, k = P.length / 3, v = this.v, ix = this.ix; const fnc = typeof color === 'function', cs = fnc ? [] : null; let one = 0;
    /* a color that changes across a shape keeps one material: fading from one material number to the next would pass through every material in between and draw thin dark lines */ if (fnc) { const n = {}; for (let i = 0; i < k; i++) { const c = cs[i] = color(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], U[i * 2], U[i * 2 + 1]), q = SURF[c] || 0; n[q] = (n[q] || 0) + 1; } let b = -1; for (const q in n) if (n[q] > b) { b = n[q]; one = +q; } }
    const bare = emis === undefined || emis === 0; let cc = fnc ? null : col(color); const em = !bare ? emis : fnc ? one : SURF[color] || 0; let at = v.length; const a0 = at;
    for (let i = 0; i < k; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3] * sg, b = N[i * 3 + 1] * sg, d = N[i * 3 + 2] * sg;
      const nx = cx[0] * a + cy[0] * b + cz[0] * d, ny = cx[1] * a + cy[1] * b + cz[1] * d, nz = cx[2] * a + cy[2] * b + cz[2] * d, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; if (fnc) cc = col(cs[i]);
      v[at] = m[0] * x + m[4] * y + m[8] * z + m[12]; v[at + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; v[at + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; v[at + 3] = nx / l; v[at + 4] = ny / l; v[at + 5] = nz / l; v[at + 6] = cc[0]; v[at + 7] = cc[1]; v[at + 8] = cc[2]; v[at + 9] = em; v[at + 10] = U[i * 2]; v[at + 11] = U[i * 2 + 1]; at += 12;
    }
    if (em === -4 || em === -12 || em === -20) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a0; i < at; i += 12) for (let j = 0; j < 3; j++) { const q = v[i + j]; if (q < lo[j]) lo[j] = q; if (q > hi[j]) hi[j] = q; } const d = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], ax = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2, w = em - (ax + 3 * (this.pt = ((this.pt || 0) + 1) % 4)) * .04; for (let i = a0 + 9; i < at; i += 12) v[i] = w; }
    let e = ix.length; const o = this.n; for (let i = 0; i < I.length; i += 3) { ix[e++] = I[i] + o; ix[e++] = I[neg ? i + 2 : i + 1] + o; ix[e++] = I[neg ? i + 1 : i + 2] + o; }
    this.n += k; return this;
  }
  mesh() { return R.mesh(this.v, this.ix); }
}
const mk = (prim, color, m, emis) => new Geo().add(prim.bx && prim.bx.every(q => q === 1) && !m ? Prim.box(1, 1, 1, 1) : prim, m, color, emis).mesh();

/* ---------- renderer ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec2 aU;
layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 i3;layout(location=8) in vec4 iT;layout(location=9) in vec4 aJ;layout(location=10) in vec4 aB;uniform float uSkin;layout(std140) uniform Bones{vec4 bn[216];};
uniform mat4 uVP,uSM;uniform float uTime,uSway,uNB,uFur;uniform vec3 uSun;
out vec3 vW,vN,vL,vM;out vec4 vC;out vec2 vU;out vec4 vS;
void main(){mat4 m=mat4(i0,i1,i2,i3);vec4 w=m*vec4(aP,1.);
if(uSway>0.){float h=aP.y*uSway;w.x+=sin(uTime*1.7+w.x*.3+w.z*.2)*h;w.z+=cos(uTime*1.3+w.z*.3)*h*.6;}
vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;vec3 n=cross(b,c)*aN.x+cross(c,a)*aN.y+cross(a,b)*aN.z;
vec3 sc=vec3(length(a),length(b),length(c));vL=aP*sc;vM=aN/max(sc,1e-6);vN=normalize(n)*sign(dot(a,cross(b,c))+1e-20);vW=w.xyz;vC=vec4(aC.rgb*iT.rgb,aC.a);vU=aU;
if(uSkin>.5){ivec4 j=ivec4(aJ+.5)*3;vec4 r0=bn[j.x]*aB.x+bn[j.y]*aB.y+bn[j.z]*aB.z+bn[j.w]*aB.w,r1=bn[j.x+1]*aB.x+bn[j.y+1]*aB.y+bn[j.z+1]*aB.z+bn[j.w+1]*aB.w,r2=bn[j.x+2]*aB.x+bn[j.y+2]*aB.y+bn[j.z+2]*aB.z+bn[j.w+2]*aB.w,p=vec4(aP,1.);w=vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.);vN=normalize(vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN))+1e-9);vL=aP*2.1;vM=aN;vW=w.xyz;
/* one layer of fur: every hair leaves along the surface, then leans back and, when long, hangs */
if(uFur>0.){float l=aU.x,k=smoothstep(.012,.032,l),s=length(vec3(r0.x,r1.x,r2.x)),h=uFur;vec3 q=vec3(0.,-.35,-1.),c=vec3(dot(r0.xyz,q),dot(r1.xyz,q),dot(r2.xyz,q))/s,g=vec3(0.,-1.,0.);c-=vN*dot(c,vN);g-=vN*dot(g,vN);w.xyz+=s*l*(vN*h*mix(.72,.34,k)+c*h*h*mix(.55,.35,k)+g*h*h*k*.75);vW=w.xyz;}}
vS=uSM*vec4(w.xyz+vN*uNB,1.);gl_Position=uVP*w;}`;
const FSLIB = `
uniform vec3 uSky0,uSky1,uSky2,uSun,uSunC;uniform vec4 uFog;uniform vec3 uFogC;uniform float uTime,uClouds,uStars,uExp;
vec3 tm(vec3 c){c*=uExp;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p>.76){float n=1.-.0576/(p-.52);c*=n/p;float g=1.-1./(.15*(p-n)+1.);c=mix(c,vec3(n),g);}return pow(max(c,0.),vec3(.4545));}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*8.7)*.08;}
vec3 skyg(vec3 d){float t=clamp(d.y,-1.,1.);return t>0.?mix(uSky1,uSky0,pow(t,.55)):mix(uSky1,uSky2,pow(-t,.4));}`;
const WINF = `uniform float uWn;uniform vec4 uWa,uWb;float win(vec3 p,vec3 L){bool z=uWa.x>.5;float n=z?L.z:L.x,s=(uWa.y-(z?p.z:p.x))/(abs(n)<1e-4?1e-4:n);if(s<=0.)return 1.;vec3 h=p+L*s;float w=z?h.x:h.z,k=clamp(floor((w-uWb.x)/uWb.y+.5),0.,uWb.z-1.),d=abs(w-uWb.x-k*uWb.y),y=abs(h.y-uWa.z),e=.03+s*.018;return smoothstep(uWb.w+e,uWb.w-e,d)*smoothstep(uWa.w+e,uWa.w-e,y)*(1.-smoothstep(.05+e,.05-e*.4,min(d,y))*.8);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;precision highp sampler2DArray;
in vec3 vW,vN,vL,vM;in vec4 vC;in vec2 vU;in vec4 vS;out vec4 o;uniform int uSurf;uniform float uDet;
uniform vec3 uEye,uRim,uAmbS,uAmbG;uniform float uRough,uMetal,uEmis,uAlpha,uSpec,uTexOn,uUnlit,uShOn,uEnv,uSeeThru;uniform int uKind;
uniform sampler2D uTex;uniform sampler2DArray uMA,uMB;uniform sampler2DShadow uShadow;uniform float uMk;${WINF}uniform vec4 uPL[4];uniform vec3 uPC[4];${FSLIB}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
uniform float uBox;vec3 envm(vec3 d,float r){vec3 c=skyg(d);if(uBox>0.){vec2 h=normalize(uSun.xz+vec2(1e-4));float z=dot(d.xz,h);if(z>.12){vec2 q=vec2(dot(d.xz,vec2(-h.y,h.x)),d.y-.12)/z;float e=.03+r*.55;vec2 b=vec2(.78,.62),m=smoothstep(b+e,b-e,abs(q-vec2(0.,.62)));float bar=smoothstep(.02,.02+e,abs(abs(q.x)-.27))*smoothstep(.02,.02+e,abs(q.y-.62));c+=uBox*vec3(1.,1.02,1.06)*m.x*m.y*mix(1.,bar,1.-r)*1.5;}float w=dot(d.xz,h);if(w<-.3){vec2 q=vec2(dot(d.xz,vec2(-h.y,h.x)),d.y-.3)/-w;c+=uBox*vec3(1.,.93,.82)*.35*smoothstep(1.1,.2,length(q*vec2(.8,1.5)));}}return c;}
float fw;float fz(float f){return 1.-smoothstep(.25,.9,fw*f);}
vec3 bmp(vec3 N,float h,float k){vec3 sx=dFdx(vW),sy=dFdy(vW),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-k*g+N*1e-9);}
uniform float uSfOn;uniform mat4 uSF;uniform sampler2DShadow uShF;
/* trees and buildings further off throw shadows too, from a second, coarser picture that is only redrawn now and then */
float shf(){if(uSfOn<.5)return 1.;vec3 p=(uSF*vec4(vW+normalize(vN)*.26,1.)).xyz*.5+.5;vec2 e=abs(p.xy-.5)*2.;float m=max(e.x,e.y);if(m>1.||p.z>1.)return 1.;float s=0.,k=1./float(textureSize(uShF,0).x),a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831;for(int i=0;i<5;i++){float t=a+float(i)*2.39996;s+=texture(uShF,vec3(p.xy+vec2(cos(t),sin(t))*sqrt((float(i)+.4)/5.)*k*1.7,p.z-.0012));}return mix(s*.2,1.,smoothstep(.85,1.,m));}
float sh(){if(uShOn<.5)return 1.;vec3 p=vS.xyz/vS.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return shf();float s=0.,k=1./float(textureSize(uShadow,0).x);
float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831;for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,t=a+float(i)*2.39996;s+=texture(uShadow,vec3(p.xy+vec2(cos(t),sin(t))*sqrt(f)*k*2.3,p.z-.0009));}s/=12.;vec2 e=abs(p.xy-.5)*2.;float g=smoothstep(.85,1.,max(e.x,e.y));return g>0.?mix(s,shf(),g):s;}
/* real surfaces: one repeating picture seen from the three sides, blended where a shape turns. gA colour and shade, gB roughness and mask, gG the slope of the bumps in space */
vec4 gA,gB;vec3 gG,gT;float gO=1.;
void side(vec2 q,vec2 x,vec2 y,float L,float w,vec3 U,vec3 V){vec4 b=textureGrad(uMB,vec3(q,L),x,y);gA+=w*textureGrad(uMA,vec3(q,L),x,y);gB+=w*b;gG+=w*((b.x*2.-1.)*U+(b.y*2.-1.)*V);}
void trip(vec3 p,vec3 n,float s,float L,vec3 x,vec3 y){p*=s;x*=s;y*=s;vec3 a=abs(n);a*=a;a*=a*abs(n);a/=a.x+a.y+a.z;a=max(a-.05,0.);a/=a.x+a.y+a.z;gA=gB=vec4(0);gG=vec3(0);if(a.x>0.)side(p.zy,x.zy,y.zy,L,a.x,vec3(0,0,1),vec3(0,1,0));if(a.y>0.)side(p.xz,x.xz,y.xz,L,a.y,vec3(1,0,0),vec3(0,0,1));if(a.z>0.)side(p.xy,x.xy,y.xy,L,a.z,vec3(1,0,0),vec3(0,1,0));}
vec3 tilt(vec3 N,vec3 g,vec3 x,vec3 y){vec3 a=dFdx(vW),b=dFdy(vW),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);return normalize(abs(d)*N-sign(d)*(dot(g,x)*r1+dot(g,y)*r2)+N*1e-12);}
/* a line of width w at distance e, fading out instead of flickering once it is thinner than a pixel */
float ln(float e,float w){float p=fw*.75+1e-5;return(1.-smoothstep(w-p,w+p,e))*min(1.,w/p);}
/* blocks with a worn edge: f place in the block, h half its size, j joint, b edge. x y slope, z joint */
vec3 blk(vec2 f,vec2 h,float j,float b){vec2 d=h-abs(f);float e=min(d.x,d.y),k=(1.-smoothstep(j,j+b,e))*smoothstep(j*.25,j,e)*min(1.,b/(fw+1e-5));return vec3(d.x<d.y?vec2(-sign(f.x),0.):vec2(0.,-sign(f.y)),1.)*vec3(k,k,ln(e,j));}
uniform float uCov,uSkin,uFur;
float hf(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){float cov=1.,fsh=1.;if(vU.x>.0005&&uSkin>.5&&uSurf==41){vec3 q=vL/2.1;float k=smoothstep(.012,.032,vU.x),w=max(length(dFdx(q)),length(dFdy(q))),S=mix(620.,300.,k);S*=exp2(-max(0.,ceil(log2(w*S*1.5+1e-6))));q+=.35/S*vec3(sin(q.y*S*.31+q.z*S*.17),sin(q.z*S*.29+q.x*S*.19),sin(q.x*S*.33+q.y*S*.13));vec3 i=floor(q*S),f=fract(q*S)-.5,n=normalize(vM+1e-6),jt=vec3(hf(i),hf(i+3.),hf(i+5.))-.5;float r=hf(i+7.),c=ns(q.xy*S*.13+q.z*S*.09),t=(.4+.6*r)*(.55+.55*c);if(uFur>0.){f-=jt*.42;f-=n*dot(f,n);if(uFur>t||length(f)>.7*(1.-.72*uFur/t))discard;}fsh=mix(mix(.8,.78,k),1.1,uFur/max(t,.25))*(.88+.24*r)*(.9+.2*c);if(uFur<=0.)fsh=mix(.88,.82,k)*(.84+.32*r);}vec3 N=normalize(vN),Vv=normalize(uEye-vW);if(!gl_FrontFacing&&uKind==2&&uSurf!=29)N=-N;if(uSkin>.5&&uSurf!=41){vec3 ng=cross(dFdx(vW),dFdy(vW));float lg=length(ng);if(lg>1e-14){ng/=lg;if(dot(ng,Vv)<0.)ng=-ng;float d=dot(N,ng);N=normalize(mix(ng,N,smoothstep(-.1,.5,d)));}}
vec4 tx=uTexOn>.5?texture(uTex,vU):vec4(1.),dt=tx;if(uSurf==28)tx=vec4(1.);if(uSurf==40){float n=ns(vec2(vU.x*30.,vU.y*4.-uTime*1.7))*.55+ns(vec2(vU.x*71.+9.,vU.y*8.-uTime*2.9))*.45,e=smoothstep(0.,.1,vU.x+n*.05)*smoothstep(1.,.9,vU.x-n*.05);tx=vec4(mix(vec3(.5,.71,.78),vec3(1.),smoothstep(.3,.66,n)),e*mix(.72,1.,smoothstep(.3,.6,n))*smoothstep(0.,.03,vU.y));}float bsh=1.;if(uSurf==29){vec2 tz=vec2(textureSize(uTex,0))*.82,lx=dFdx(vU)*tz,ly=dFdy(vU)*tz;tx.a*=1.+.2*clamp(.5*log2(max(dot(lx,lx),dot(ly,ly))+1e-6),0.,6.);cov=uCov>.5?clamp((tx.a-.42)/max(fwidth(tx.a),.0001)+.5,0.,1.):step(.42,tx.a);if(cov<.03)discard;tx.a=1.;}vec3 alb=vC.rgb*tx.rgb*fsh;float al=uAlpha*tx.a;if(al<.02)discard;
float rough=uRough,metal=uMetal,spec=uSpec,emV=max(vC.a,0.),wrap=0.,sheen=0.,coat=0.,thru=0.;int sf=uSurf>99?uSurf-100:vC.a<-.5?int(.5-vC.a):uSurf;vec3 P=vL;fw=max(length(dFdx(vL)),length(dFdy(vL)));
vec3 N0=N,Pd=vec3(0),Pe=vec3(0);
if(uDet>.5&&uUnlit<.5&&uKind!=1){vec3 M=normalize(vM+1e-9),Q=P,X=vec3(0),aM=abs(M),U=aM.x>.6?vec3(0,0,1):vec3(1,0,0),V=aM.x<=.6&&aM.y>.6?vec3(0,0,1):vec3(0,1,0);Pd=dFdx(P);Pe=dFdy(P);
float L=23.,S=2.,nk=1.,ak=1.,rk=.5,hk=1.;int ax=0;bool grow=sf==9||sf==15||sf==17||sf==23||sf==35||sf==36||sf==34||sf==31;bool wd=sf==4||sf==12||sf==20;if(wd&&vC.a<-.5){int e=int((-vC.a-float(sf))*25.+.5);ax=e%3;Q+=float(e/3)*vec3(.31,.47,.23);}
bool world=sf==8||sf==14||sf==15||sf==17||sf==35||sf==24||sf==27||sf==33;if(world){Q=vW;M=N;Pd=dFdx(vW);Pe=dFdy(vW);}
if(sf==0){nk=.6;alb*=.97+.06*n3(P*3.);}
else if(sf==1){metal=1.;rough=.15;alb=mix(alb,vec3(.86,.88,.9),.5);S=3.;rk=.3;nk=.35;}
else if(sf==2){L=6.;S=5.;rough=.84;spec=.55;}
else if(sf==3){rough=.32;coat=1.;nk=.35;rk=.25;alb*=1.+.22*(h3(floor(P*620.))-.5)*fz(620.);}
else if(sf==4){L=0.;S=1.25;rough=.5;ak=mix(.3,1.,smoothstep(.0,.09,alb.r-alb.b)*smoothstep(-.02,.04,alb.g-alb.b));}
else if(sf==5){L=1.;S=7.;rough=.88;spec=.4;sheen=.26;rk=.3;X=vec3(n3(P*vec3(13.,6.,13.))-.5,0.,n3(P*vec3(11.,7.,11.)+9.)-.5)*.5;}
else if(sf==18){L=2.;S=6.5;rough=.88;spec=.4;sheen=.2;rk=.3;X=vec3(n3(P*vec3(13.,6.,13.))-.5,0.,n3(P*vec3(11.,7.,11.)+9.)-.5)*.45;}
else if(sf==19){L=3.;S=4.4;rough=.9;spec=.35;sheen=.4;rk=.3;}
else if(sf==6){L=4.;S=3.6;rough=.44;alb*=.92+.16*n3(P*3.);}
else if(sf==7){L=20.;S=1.05;rough=.55;spec=.6;thru=.5;alb*=.86+.3*n3(P*1.7);nk=1.2;}
else if(sf==8){L=16.;S=.62;float a=n3(vW*vec3(.22,.0,.22)),b=n3(vW*vec3(1.7,.5,1.7));alb*=.74+.3*a+.26*b;alb=mix(alb,alb*vec3(1.22,1.06,.62),smoothstep(.55,.95,a*.6+b*.5)*.45);rough=.9;spec=.24;sheen=.22;thru=.25;X=vec3(n3(vW*2.3)-.5,0.,n3(vW*2.3+7.)-.5)*.16*fz(2.);}
else if(sf==9){L=7.;S=.75;rough=.78;spec=.55;alb*=.84+.32*n3(P*.8);}
else if(sf==10){L=18.;S=7.;rough=.46;spec=.75;wrap=.36;nk=.26;rk=.22;hk=.3;alb*=mix(vec3(1.),vec3(1.03,.975,.965),smoothstep(.35,.75,n3(P*18.)))*(.985+.03*n3(P*57.));}
else if(sf==41){rough=.74;spec=.22;nk=0.;ak=0.;rk=0.;sheen=.3;wrap=.35;}else if(sf==11){float h=n3(vec3(vU.x*64.,vU.y*2.2,1.)),k=n3(vec3(vU.x*190.,vU.y*3.,7.));alb*=.6+.5*h+.26*k;rough=.58;spec=.3;nk=0.;}
else if(sf==38){/* polished metal that keeps its own color, like gold */metal=1.;rough=.2;S=3.;rk=.22;nk=.22;ak=.4;}
else if(sf==12){metal=1.;L=5.;S=2.2;rough=.36;rk=.45;}
else if(sf==13){rough=.42;nk=.7;alb*=.975+.05*n3(P*4.);}
else if(sf==14){L=12.;S=1.5;float a=n3(vW*vec3(.7,1.,.7)),m=n3(vW*vec3(.16,1.,.16));alb*=.86+.16*a+.12*m;rough=.84-.16*a;spec=.7;}
else if(sf==15){bool st=abs(N.y)<.55;L=st?15.:13.;S=st?.55:.42;alb*=.84+.3*n3(vW*vec3(.5,1.,.5));rough=.95;spec=.22;}
else if(sf==16){rough=.05;spec=1.5;nk=0.;ak=0.;rk=0.;}
else if(sf==20){L=0.;S=1.1;rough=.32;coat=.6;nk=.5;alb*=.96;}
else if(sf==21){L=11.;S=.8;rough=.15;spec=1.1;rk=.3;}
else if(sf==22){L=19.;S=3.4;rough=.95;spec=.15;sheen=1.1;alb*=.86+.24*n3(P*5.);}
else if(sf==23){L=8.;S=.6;rough=.8;spec=.5;alb*=.94+.12*n3(P*.7);}
else if(sf==24&&abs(N.y)<.6){/* boards on a wall stand upright */L=0.;S=1.25;float c=abs(N.x)>abs(N.z)?vW.z:vW.x,r=floor(c/.22),id=h3(vec3(r,2.,7.));vec3 e=blk(vec2((fract(c/.22)-.5)*.22,0.),vec2(.11,9.),.003,.007);Q=vW+vec3(id*3.7,id*8.3,id*5.1);ax=1;alb*=(.8+.36*id)*(1.-.6*e.z);X=(abs(N.x)>abs(N.z)?vec3(0,0,1):vec3(1,0,0))*e.x*.55;rough=.5;nk=.7;}
else if(sf==24){L=0.;S=1.25;float r=floor(vW.z/.34),o=h3(vec3(r,3.,1.))*3.,cx=(vW.x+o)/2.3,id=h3(vec3(r,floor(cx),5.));vec3 e=blk(vec2((fract(cx)-.5)*2.3,(fract(vW.z/.34)-.5)*.34),vec2(1.15,.17),.003,.007);Q=vec3(vW.x+id*7.3,vW.y,vW.z+id*11.7);alb*=(.8+.36*id)*(1.-.62*e.z);X=vec3(e.x,0.,e.y)*.55;rough=.36;coat=.45;nk=.6;}
else if(sf==25){rough=.1;spec=1.15;coat=.7;nk=.3;rk=.12;}
else if(sf==26){L=10.;S=1.7;vec2 q=vec2(dot(P,U)/.27,dot(P,V)/.0909);float r=floor(q.y);q.x+=mod(r,2.)*.5;float id=h3(vec3(floor(q.x),r,3.)),ie=h3(vec3(r,floor(q.x),8.)),m;vec3 e=blk((fract(q)-.5)*vec2(.27,.0909),vec2(.135,.0455),.0055,.006);Q=P+U*id*9.+V*ie*7.;m=e.z;vec3 br=alb*(.7+.5*id)*mix(vec3(1.),vec3(.8,.72,.74),step(.88,ie)*.7),mo=mix(alb,vec3(.8,.77,.72),.62)*.92;alb=mix(br,mo,m)*(.86+.24*n3(P*.7));X=(U*e.x+V*e.y)*.8;gO=1.-.35*m;rough=.88;spec=.4;}
else if(sf==27){L=11.;S=.7;vec2 q=vW.xz/1.25,id=floor(q);float t=h3(vec3(id,2.));vec3 e=blk((fract(q)-.5)*1.25,vec2(.625),.003,.008);Q=vW+vec3(t*9.,0.,t*5.);alb*=.9+.18*t;if(mod(id.x+id.y,2.)<.5)alb*=vec3(.8,.78,.77);alb*=1.-.5*e.z;X=vec3(e.x,0.,e.y)*.4;rough=.2;coat=.4;spec=.95;rk=.3;}
else if(sf==30){L=17.;S=.7;float h=dot(P,U),k=fz(4.)*(aM.y>.6?.6:1.);X=U*cos(h*21.36)*.62*k;alb*=.9+.14*sin(h*21.36)*k;rough=.42;spec=.8;}
else if(sf==31){L=9.;S=.55;vec2 q=vec2(dot(P,U),dot(P,V))/vec2(2.4,1.25);vec3 e=blk((fract(q)-.5)*vec2(2.4,1.25),vec2(1.2,.625),.005,.012);float t=h3(vec3(floor(q),4.)),w=n3(P*vec3(3.4,.3,3.4));Q=P+t*5.;alb*=(.86+.12*t)*mix(.84,1.,smoothstep(.2,.55,w))*(1.-.45*e.z);X=(U*e.x+V*e.y)*.5;rough=.86;spec=.42;}
else if(sf==32){L=10.;S=1.6;float s1=sqrt(max(.06,1.-aM.y*aM.y));vec3 W=aM.x>aM.z?vec3(0,0,1):vec3(1,0,0);vec2 q=vec2(dot(P,W)/.27,P.y/s1/.34),f=fract(q);float id=h3(vec3(floor(q),1.)),k=fz(4.),cv=f.x*2.-1.,lip=smoothstep(.0,.1,f.y);alb*=(.78+.4*id)*(.88+.2*n3(P*.8))*mix(1.,(1.-.3*cv*cv)*(1.-.55*smoothstep(.9,1.,f.y)),k);Q=P+id*6.;X=(W*-cv*.95+vec3(0,1,0)*(1.-lip)*1.1)*k;gO=1.-.4*smoothstep(.86,1.,f.y)*k;rough=.8;spec=.42;}
else if(sf==33){L=7.;S=1.3;vec2 q=vW.xz*vec2(5.4,4.6);q.x+=mod(floor(q.y),2.)*.5;vec2 id=floor(q),f=fract(q)-.5;f+=(vec2(h3(vec3(id,1.)),h3(vec3(id,2.)))-.5)*.15;float m=max(abs(f.x),abs(f.y))+.25*dot(f,f),d=1.-smoothstep(.36,.47,m),k=fz(4.),t=h3(vec3(id,3.));alb*=mix(.82,mix(.42,.76+.44*t,d),k)*(.86+.26*n3(vW*.45));Q=vW+t*8.;vec2 e=-f*2.4*smoothstep(.12,.42,m)*smoothstep(.52,.44,m)*k;X=vec3(e.x,0.,e.y);gO=mix(1.,.45+.55*d,k);rough=.66;spec=.7;}
else if(sf==34){L=7.;S=.8;vec2 z=vec2(1.087,aM.y>.6?1.087:.571),q=vec2(dot(P,U),dot(P,V))/z;float r=floor(q.y);q.x+=mod(r,2.)*.47+h3(vec3(r,1.,2.))*.3;float id=h3(vec3(floor(q.x),r,3.)),ie=h3(vec3(r,floor(q.x),6.)),b=n3(P*5.);vec3 e=blk((fract(q)-.5)*z,z*.5,.007+.012*b,.022);Q=P+U*id*7.+V*ie*5.;alb*=(.76+.3*id)*(.86+.24*b)*(1.-.45*e.z);float ms=smoothstep(.52,.8,n3(vW*1.5)*.75+max(N.y,0.)*.3+.12*b);alb=mix(alb,vec3(.085,.125,.03)*(.7+.7*b),ms*.75);X=(U*e.x+V*e.y)*.75;gO=1.-.35*e.z;rough=.88;spec=.35;}
else if(sf==35){L=15.;S=.5;alb*=.7+.34*n3(vW*.3)+.24*n3(vW*2.1);rough=.94;spec=.22;X=vec3(n3(vW*2.1)-.5,0.,n3(vW*2.1+5.)-.5)*.2*fz(2.);}
else if(sf==36){L=22.;S=.72;rough=.92;spec=.25;alb*=.9+.2*n3(P*1.1);nk=1.2;}
else if(sf==37){vec3 pl=normalize(vec3(0.,1.,-.42*smoothstep(-.06,.09,P.y))),d=P-pl*dot(P,pl);float r=length(d)+1e-4;d/=r;vec3 a=cross(pl,d);float y=dot(P,pl),k1=n3(vec3(d*21.+y*5.))-.5,k2=n3(d*70.+y*9.)-.5,k3=n3(d*170.+y*7.)-.5,f1=fz(21./r),f2=fz(70./r),f3=fz(170./r);alb*=(1.+.46*k1*f1+.5*k2*f2+.42*k3*f3)*mix(vec3(1.),vec3(1.16,1.02,.9),smoothstep(.05,.3,k1)*f1*.6);X=a*(k1*1.1*f1+k2*1.15*f2+k3*.8*f3);gT=cross(M,a);rough=.5;spec=.55;nk=0.;ak=0.;rk=0.;gO=1.+.3*min(0.,k1*f1);}
else if(sf==17){L=14.;S=.4;float a=n3(vW*2.);alb*=.95+.07*a;rough=.7;wrap=.25;}
if(uSkin>.5)X*=.3;if(nk+ak+rk>0.){vec3 px=Pd,py=Pe,q=Q,m=M;if(sf==5||sf==18||sf==19){px*=1.8;py*=1.8;}if(ax==1){q=q.yzx;m=m.yzx;px=px.yzx;py=py.yzx;}else if(ax==2){q=q.zxy;m=m.zxy;px=px.zxy;py=py.zxy;}float gw=0.;if(grow){float g=max(0.,log2(fw*S*230.)/2.4),n=floor(g);gw=smoothstep(.55,1.,g-n);S*=pow(.19,n);}trip(q,m,S,L,px,py);if(gw>0.){vec4 a=gA,b=gB;vec3 c=gG;trip(q+3.7,m,S*.19,L,px,py);gA=mix(a,gA,gw);gB=mix(b,gB,gw);gG=mix(c,gG,gw);}if(ax==1)gG=gG.zxy;else if(ax==2)gG=gG.yzx;
alb*=mix(vec3(1.),gA.rgb*2.,ak);rough=clamp(rough+(gB.z-.5)*rk,.04,1.);gO*=mix(1.,gA.a,hk*ak);X+=gG*nk;
if(sf==30){float r=gB.a*smoothstep(.35,.75,n3(P*vec3(.9,.35,.9)));alb=mix(alb,vec3(.23,.095,.04)*(.7+.6*gA.r*2.),r*.85);rough=mix(rough,.9,r);}
if(sf==17)emV+=gB.a*.6*fz(130.);}
N=tilt(N,X,Pd,Pe);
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
alb=c;N=bmp(N,mix((a2*.05+a3*.03)*smoothstep(1.,-2.,max(max(F,G),T)),rkl*.006,sa),1.);if(uDet>.5){vec3 qx=dFdx(vW),qy=dFdy(vW);float sm=smoothstep(-1.5,1.,max(F,G)),L=sa>.5?13.:16.;trip(vW,vec3(0,1,0),sa>.5?.6:mix(.62,1.9,sm),L,qx,qy);float w=(sa>.5?.8:mix(.95,.5,sm)*(1.-rk));alb*=mix(vec3(1.),gA.rgb*2.,w);gO=mix(1.,gA.a,w*.8);N=tilt(N,gG*w,qx,qy);}thru=.22*(1.-sa);sheen=.18*(1.-sa)*(1.-rk);}
float wvh=0.;if(uKind==1){vec2 q=vW.xz,g=vec2(0);float t=uTime,f=.42,a=.2,px=max(length(dFdx(q)),length(dFdy(q)));for(int i=0;i<8;i++){float an=float(i)*2.13+.5;vec2 d=vec2(cos(an),sin(an));float ph=dot(q,d)*f+t*(.55+.75*sqrt(f))+3.4*ns(q*f*.31+float(i)*7.+t*.06),k=a*(1.-smoothstep(.5,2.2,px*f));g+=d*cos(ph)*k;wvh+=sin(ph)*k;f*=1.67;a*=.86;}N=normalize(vec3(g.x*.62,1.,g.y*.62));}
if(uUnlit>.5){vec3 c=alb*(1.+uEmis+emV*2.);float f=1.-exp(-pow(max(length(uEye-vW)-uFog.x,0.)*uFog.y,1.4));c=mix(c,uFogC,f*uFog.w);o=vec4(tm(c)*al,al<1.?al:uMk);return;}
vec3 L=uSun,H=normalize(L+Vv);float nl=max(dot(N,L),0.),nv=max(dot(N,Vv),1e-3),nh=max(dot(N,H),0.),vh=max(dot(Vv,H),0.);
float s=nl>0.?sh()*bsh*mix(1.,gO,.35):0.;if(uSkin>.5||sf==10||sf==37)s=mix(1.,s,smoothstep(.02,.34,nl));if(uWn>0.)s*=mix(1.-uWn,1.+uWn*.55,win(vW,L));float a=rough*rough;{vec3 nx=dFdx(N),ny=dFdy(N);a=sqrt(a*a+min(.3*(dot(nx,nx)+dot(ny,ny)),.12));}float a2=a*a,d=nh*nh*(a2-1.)+1.;vec3 F0=mix(vec3(.04*spec),alb,metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.)*spec;
float D=a2/(PI_*d*d),k=(rough+1.)*(rough+1.)/8.,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k));vec3 dif=alb*(1.-metal);float nw=max((dot(N,L)+wrap)/(1.+wrap),0.);vec3 dl=wrap>0.?mix(vec3(nw*mix(s,1.,.12)),vec3(nl*s),vec3(.52,.84,.9)):vec3(nl*s);
vec3 c=dif*uSunC*dl+F*min(D*G*.25*PI_,18.)*uSunC*nl*s;if(thru>0.)c+=dif*uSunC*max(-dot(N,L)*.7+.3,0.)*thru*.6*vec3(1.1,1.15,.6);
if((sf==11||sf==37)&&uDet>.5){vec3 px=dFdx(vW),py=dFdy(vW),T;if(sf==37){float A=dot(Pd,Pd),B=dot(Pd,Pe),C=dot(Pe,Pe),D=dot(gT,Pd),E=dot(gT,Pe),q=A*C-B*B+1e-20;T=normalize(px*(D*C-E*B)/q+py*(E*A-D*B)/q+N*1e-6);}else{vec2 ux=dFdx(vU),uy=dFdy(vU);T=py*ux.x-px*uy.x;T=normalize(T*sign(ux.x*uy.y-uy.x*ux.y)+N*1e-6);}float th=dot(normalize(T+N*(sf==37?.12:(n3(vec3(vU.x*50.,vU.y*2.,3.))-.6)*.35)),H);float ks=pow(max(1.-th*th,0.),42.);c+=(ks*(.035+alb*.75)+pow(max(1.-th*th,0.),9.)*.14*alb)*uSunC*(nl*.7+.3)*s;}
vec3 amb=mix(uAmbG,uAmbS,N.y*.5+.5)*gO;c+=dif*amb;
vec3 rf=reflect(-Vv,N);vec3 env=mix(envm(rf,rough),amb,rough);vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);c+=env*Fr*uEnv*spec*gO*(uKind==1?1.:1.-rough*.55);if(coat>0.){vec3 Nc=normalize(mix(N0,N,.25));float nc=max(dot(Nc,Vv),1e-3),fc=(.04+.96*pow(1.-nc,5.))*coat;c=c*(1.-fc*.6)+envm(reflect(-Vv,Nc),.05)*fc*uEnv*1.25;c+=uSunC*pow(max(dot(Nc,H),0.),900.)*2.2*nl*s*coat;}if(sheen>0.)c+=alb*(amb+uSunC*.2*s)*pow(1.-nv,2.6)*sheen*2.4;
for(int i=0;i<4;i++){if(uPL[i].w<=0.)continue;vec3 q=uPL[i].xyz-vW;float r=length(q);q/=r;float at=1./(1.+r*r/(uPL[i].w*uPL[i].w));at*=at;float n=max(dot(N,q),0.);vec3 h=normalize(q+Vv);float sp=pow(max(dot(N,h),0.),mix(120.,6.,rough))*(1.-rough)*spec*2.;c+=(dif*n+sp*n)*uPC[i]*at;}
c+=uRim*pow(1.-nv,3.)*(.35+.65*max(N.y,0.));
if(uKind==1){vec3 R1=rf;R1.y=abs(R1.y)+.02;float fr=.025+.975*pow(1.-max(dot(N,Vv),.03),5.),st=smoothstep(-.35,.7,wvh);vec3 body=alb*(amb*1.05+uSunC*.27*(.45+.55*s))*mix(vec3(.62,.72,.8),vec3(1.18,1.22,1.12),st);c=mix(body,skyg(normalize(R1))*mix(.82,1.,s),clamp(fr*1.05,0.,1.));float gl1=pow(max(dot(rf,L),0.),420.)*5.+pow(max(dot(rf,L),0.),60.)*.22;c+=uSunC*gl1*s;float fm=smoothstep(.72,1.,st)*smoothstep(.45,.8,ns(vW.xz*vec2(1.1,.8)+uTime*.2))*(.2+.8*ns(vW.xz*8.+uTime*.3))*(1.-uMetal);c=mix(c,vec3(.95,.98,1.)*(amb+uSunC*.5*s),fm*.4);}
c+=alb*(uEmis+emV*2.);
float f=1.-exp(-pow(max(length(uEye-vW)-uFog.x,0.)*uFog.y,1.4));f=max(f,uFog.z*(1.-smoothstep(-4.,9.,vW.y))*smoothstep(10.,120.,length(uEye-vW)));
vec3 fc=mix(uFogC,skyg(-Vv),.35);c=mix(c,fc,clamp(f,0.,1.)*uFog.w);
o=uSurf==29?vec4(tm(c),cov):vec4(tm(c)*al,al<1.?al:uMk);}`.replace(/PI_/g, '3.14159265');
const DVS = `#version 300 es
precision highp float;layout(location=0) in vec3 aP;layout(location=3) in vec2 aU;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 i3;layout(location=9) in vec4 aJ;layout(location=10) in vec4 aB;uniform float uSkin;layout(std140) uniform Bones{vec4 bn[216];};uniform mat4 uVP;uniform float uTime,uSway;out vec2 u;
void main(){u=aU;vec4 w=mat4(i0,i1,i2,i3)*vec4(aP,1.);if(uSkin>.5){ivec4 j=ivec4(aJ+.5)*3;vec4 p=vec4(aP,1.);w=vec4(dot(bn[j.x]*aB.x+bn[j.y]*aB.y+bn[j.z]*aB.z+bn[j.w]*aB.w,p),dot(bn[j.x+1]*aB.x+bn[j.y+1]*aB.y+bn[j.z+1]*aB.z+bn[j.w+1]*aB.w,p),dot(bn[j.x+2]*aB.x+bn[j.y+2]*aB.y+bn[j.z+2]*aB.z+bn[j.w+2]*aB.w,p),1.);}if(uSway>0.){float h=aP.y*uSway;w.x+=sin(uTime*1.7+w.x*.3+w.z*.2)*h;w.z+=cos(uTime*1.3+w.z*.3)*h*.6;}gl_Position=uVP*w;}`;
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
/* light in the air: walk along each line of sight and ask the shadow picture where the sun gets through; lamps add their own cones */
const LFS = `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DShadow;in vec2 u;out vec4 o;uniform sampler2D uD;uniform sampler2DShadow uS,uSf;uniform mat4 uSF;uniform vec4 uV,uP;uniform vec2 uTan,uNF;uniform vec3 uEye,uX,uY,uZ,uSun,uC;uniform mat4 uSM;uniform int uCn;uniform vec4 uCp[3],uCd[3],uCc[3];uniform float uBm,uTime;${WINF}
float hn(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hn(i),hn(i+vec2(1,0)),f.x),mix(hn(i+vec2(0,1)),hn(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 b1=normalize(cross(uSun,vec3(0.,1.,.02))),b2=cross(uSun,b1);float d=texture(uD,uV.xy+u*uV.zw).r*2.-1.,z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));vec2 q=(u*2.-1.)*uTan;vec3 v=uZ+q.x*uX+q.y*uY;float l=length(v),T=min(z*l,uP.z);v/=l;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dt=T/22.,S=0.;vec3 k=vec3(0);
for(int i=0;i<22;i++){float t=(float(i)+j)*dt;vec3 p=uEye+v*t;if(uP.x>0.){vec3 h=(uSM*vec4(p,1.)).xyz*.5+.5;vec2 e=abs(h.xy-.5)*2.;float a=max(e.x,e.y)<1.&&h.z<1.?texture(uS,vec3(h.xy,h.z-.0012)):1.;if(uP.w>.5){h=(uSF*vec4(p,1.)).xyz*.5+.5;e=abs(h.xy-.5)*2.;float m=max(e.x,e.y);if(m<1.&&h.z<1.)a*=texture(uSf,vec3(h.xy,h.z-.001));a*=1.-smoothstep(.8,1.,m);}else if(uWn<=0.)a*=1.-smoothstep(.75,1.,max(e.x,e.y));if(uWn>0.)a*=win(p,uSun)*step(0.,dot(vec3(uWa.x>.5?uSun.z:uSun.x),vec3(uWa.y-(uWa.x>.5?p.z:p.x))));if(uBm>0.){vec2 g=vec2(dot(p,b1),dot(p,b2));float n=vn(g*.17+uTime*.012)*.62+vn(g*.47-uTime*.02)*.38;a*=mix(1.,smoothstep(.47,.68,n)*2.3,uBm);}S+=a*exp(-t*uP.x*.6);}
for(int n=0;n<uCn;n++){vec3 r=p-uCp[n].xyz;float a=dot(r,uCd[n].xyz),b=length(r);if(a>0.&&a<uCp[n].w){float c=smoothstep(uCd[n].w,mix(uCd[n].w,1.,.55),a/b),f=1.-a/uCp[n].w;k+=uCc[n].rgb*c*f*f/(1.+a*a*uCc[n].w);}}}
S=1.-exp(-S*dt*uP.x);float c=dot(v,uSun),g=uP.y,ph=.3+.7*pow((1.-g)*(1.-g)/(1.+g*g-2.*g*c),.75)*1.3;o=vec4(sqrt(clamp(uC*S*min(ph,2.2)+k*dt,0.,1.)),1.);}`;
const BXFS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uD;uniform vec4 uV;uniform vec2 uPx;void main(){vec3 s=vec3(0);vec2 a=uV.xy+uPx*.5,b=uV.xy+uV.zw-uPx*.5;for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=texture(uD,clamp(uV.xy+u*uV.zw+(vec2(x,y)-1.5)*uPx,a,b)).rgb;o=vec4(s/16.,1.);}`;
const EFS = `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler3D;in vec2 u;out vec4 o;uniform sampler2D uD,uB,uZ,uVo;uniform sampler3D uL;uniform vec4 uF,uV;uniform vec2 uNF,uPx,uMb;uniform float uVig,uVl;uniform mat4 uRP;
float dz(vec2 q){float d=texture(uZ,q).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
float coc(float z){float q=1./uF.x-1./z;return clamp(((uF.y<0.?q:abs(q))-uF.w)*abs(uF.y),0.,uF.z);}
void main(){vec4 e=texture(uD,u);vec3 c=e.rgb;float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
/* speed: where was this point one picture ago? Things that keep pace with the camera (alpha 0) stay sharp and are left out of the smear behind them */
if(uMb.x>0.&&e.a>.02){vec2 l=(u-uV.xy)/uV.zw;vec4 q=uRP*vec4(vec3(l,texture(uZ,u).r)*2.-1.,1.);vec2 v=(l-(q.xy/q.w*.5+.5))*uV.zw*uMb.x*e.a;float n=length(v/uPx);if(n>.7&&q.w>0.){v*=min(1.,uMb.y/n);float w=1.;vec2 a=uV.xy+uPx,b=uV.xy+uV.zw-uPx;for(int i=0;i<10;i++){vec4 t=texture(uD,clamp(u+v*((float(i)+ig)/10.-.5),a,b));c+=t.rgb*t.a;w+=t.a;}c/=w;}}
if(uF.z>0.){float z0=dz(u),c0=coc(z0),a=.6,w=1.,m1=clamp(floor(uF.z*uF.z*.55),10.,46.);int n1=int(m1);for(int i=0;i<n1;i++){float f=sqrt((float(i)+.5)/m1)*uF.z,t=a+float(i)*2.39996;vec2 q=u+vec2(cos(t),sin(t))*f*uPx;float z=dz(q),k=coc(z);if(z>z0)k=min(k,c0*2.);float m=smoothstep(f-1.2,f+1.2,k);vec3 s=texture(uD,q).rgb;c+=mix(c/w,s,m);w+=1.;}c/=w;}
if(uVl>0.){vec3 v=texture(uVo,u).rgb;c=1.-(1.-c)*(1.-v*v*uVl);}
vec3 b=texture(uB,u).rgb;c=1.-(1.-c)*(1.-b*.20);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.07);c=mix(c,c*c*(3.-2.*c),.16);c=texture(uL,clamp(c,0.,1.)*.9375+.03125).rgb;vec2 v=(u-uV.xy)/uV.zw-.5;c*=1.-uVig*smoothstep(.12,.62,dot(v,v)*1.5);o=vec4(c+(ig-.5)/255.,1);}`;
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
/* wind behind something fast: a ribbon through the air where a blade, bat or fist just was, made of fine streaks that thin out */
const TVS = `#version 300 es
precision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec4 aC;layout(location=2) in vec3 aU;uniform mat4 uVP;out vec4 c;out vec3 u;void main(){c=aC;u=aU;gl_Position=uVP*vec4(aP,1.);}`;
const TFS = `#version 300 es
precision highp float;in vec4 c;in vec3 u;out vec4 o;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float v=u.y,a=u.x,s=n(vec2(v*23.+u.z*7.,a*2.2+u.z))*.6+n(vec2(v*61.+u.z*3.,a*4.+u.z*5.))*.4,k=smoothstep(.34+a*.3,.86,s)*.85+.22*(1.-a);float e=smoothstep(0.,.16,v)*smoothstep(1.,.9,v)*(.35+.65*v);float t=c.a*k*e*(1.-a)*(1.-a*.4);o=vec4(c.rgb*t,t*.72);}`;
const R = {
  bright: 1.05, fxq: 1, fbo: null, mb: 0, air: 1, blur: 1, lk: 1, many: 0, place: 0, vl: [], pv: {}, om: new WeakMap, fr: 0,
  gl: null, q: [], tq: [], dpr: 1, scale: 1, quality: 'auto', shadow: true, time: 0, views: 0,
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.gl = gl; this.canvas = canvas;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.prog = prog; this.pM = prog(VS, FS); this.pD = prog(DVS, DFS); this.pS = prog(SVS, SFS); this.pP = prog(PVS, PFS); try { this.pT = prog(TVS, TFS); this.pA = prog(QVS, AFS); this.pC = prog(QVS, CFS); this.pB = prog(QVS, BFS); this.pE = prog(QVS, EFS); this.pG = prog(QVS, GFS); this.pL = prog(QVS, LFS); this.pX = prog(QVS, BXFS); } catch (e) { console.warn('soft shadows off', e.message); this.pA = null; }
    this.white = this.tex(2, 2, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 2, 2); });
    this.sh = {}; this.empty = gl.createVertexArray(); this.bones.b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.bones.b); gl.bufferData(gl.UNIFORM_BUFFER, 3584 * 8, gl.DYNAMIC_DRAW); this.bones.cap = 8; gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, this.bones.b, 0, 3584);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    // particles
    this.pBuf = gl.createBuffer(); this.pVao = gl.createVertexArray(); this.pMax = 3000; this.pData = new Float32Array(this.pMax * 12);
    gl.bindVertexArray(this.pVao); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferData(gl.ARRAY_BUFFER, this.pData.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
    return true;
  },
  shadowMap(k) {
    if (this.sh[k]) return this.sh[k]; const n = k & ~1; const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.sh[k] = { t, f, n };
  },
  /* bones: every person on the screen has a run of 72 matrices of three rows, all in one buffer that is filled once per picture */
  bones: { f: new Float32Array(896 * 16), n: 0, up: 0, cap: 0, on: -1 },
  bone() { const B = this.bones; if ((B.n + 1) * 896 > B.f.length) { const f = new Float32Array(B.f.length * 2); f.set(B.f); B.f = f; } const k = B.n++; return [k, k * 896]; },
  boneUp() { const B = this.bones, gl = this.gl; if (B.up >= B.n) return; gl.bindBuffer(gl.UNIFORM_BUFFER, B.b); if (B.n > B.cap || !B.up) { B.cap = Math.max(B.cap, B.n, 8); while (B.cap < B.n + 4) B.cap *= 2; gl.bufferData(gl.UNIFORM_BUFFER, B.cap * 3584, gl.DYNAMIC_DRAW); B.up = 0; } gl.bufferSubData(gl.UNIFORM_BUFFER, B.up * 3584, B.f, B.up * 896, (B.n - B.up) * 896); B.up = B.n; B.on = -1; },
  /* a mesh that bends: J four bones a point, W their shares, lo a thinner list of triangles over the same points */
  skinMesh(v, ix, J, W, lo) {
    const gl = this.gl, m = this.mesh(v, ix.length ? ix : [0, 0, 0]); gl.bindVertexArray(m.vao); const b = m.jb = gl.createBuffer(), n = v.length / 12, D = new Uint8Array(n * 8); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { D[i * 8 + k] = J[i * 4 + k]; D[i * 8 + 4 + k] = W[i * 4 + k]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, D, gl.STATIC_DRAW); gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 4, gl.UNSIGNED_BYTE, false, 8, 0); gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 4, gl.UNSIGNED_BYTE, true, 8, 4); gl.bindVertexArray(null);
    if (m.lx) { gl.deleteBuffer(m.lx); m.lx = null; } if (lo && lo.length) { m.lx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.lx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, n > 65535 ? new Uint32Array(lo) : new Uint16Array(lo), gl.STATIC_DRAW); m.ln = lo.length; m.le = .0135; } return m;
  },
  mesh(v, ix) {
    const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), F = new Float32Array(v), big = F.length / 12 > 65535;
    let r = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < F.length; i += 12) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], F[i + k]); hi[k] = Math.max(hi[k], F[i + k]); }
    const c = V.mul(V.add(lo, hi), .5); for (let i = 0; i < F.length; i += 12) r = Math.max(r, Math.hypot(F[i] - c[0], F[i + 1] - c[1], F[i + 2] - c[2]));
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, F, gl.STATIC_DRAW); this.attr();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(ix) : new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    if (typeof Mats !== 'undefined') this.mb |= Mats.bits(F); const m = { vao, vb, ib, n: ix.length, ty: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, r, c }; this.lean(m, F, ix, lo, big); if (this.track) this.track.push(m); return m;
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
  inst(mesh, list, far, fd) {
    const gl = this.gl, F = new Float32Array(list.length * 20), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let sc = 0;
    list.forEach((q, i) => { F.set(q.m, i * 20); const c = q.c ? col(q.c) : [1, 1, 1]; F.set([c[0], c[1], c[2], 1], i * 20 + 16); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q.m[12 + k]); hi[k] = Math.max(hi[k], q.m[12 + k]); } sc = Math.max(sc, Math.hypot(q.m[0], q.m[1], q.m[2]), Math.hypot(q.m[4], q.m[5], q.m[6]), Math.hypot(q.m[8], q.m[9], q.m[10])); });
    const b = gl.createBuffer(), hook = me => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, me.vb); this.attr(); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 80, k * 16); gl.vertexAttribDivisor(4 + k, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, me.ib); gl.bindVertexArray(null); return vao; };
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW); const vao = hook(mesh);
    const o = { vao, ib2: b, ib0: mesh.ib, lx: mesh.lx, ln: mesh.ln, le: mesh.le * sc, n: mesh.n, ty: mesh.ty, count: list.length, F, c: V.mul(V.add(lo, hi), .5), r: V.dist(lo, hi) / 2 + (mesh.r + V.len(mesh.c)) * sc }; if (far) { o.va2 = hook(far); o.lx = far.ib; o.ln = far.n; o.le = mesh.r * sc * .047; o.fd = fd; } if (this.track) this.track.push(o); return o;
  },
  instUpdate(o) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, o.ib2); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.F); },
  free(list) { const gl = this.gl; for (const m of list) { if (m.isTex) gl.deleteTexture(m.t); else { gl.deleteVertexArray(m.vao); m.va2 && gl.deleteVertexArray(m.va2); m.vb && gl.deleteBuffer(m.vb); m.ib && gl.deleteBuffer(m.ib); m.ib2 && gl.deleteBuffer(m.ib2); m.jb && gl.deleteBuffer(m.jb); m.vb && m.lx && gl.deleteBuffer(m.lx); } } },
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
  /* the views of the last picture, so that a tap can be matched with a place */ seen: [], cams: [], cam1: [], begin() { this.det = this.quality !== 'low' && !this.plain && typeof Mats !== 'undefined'; if (this.det) { Mats.want |= this.mb; Mats.tick(); this.det = Mats.ok; } this.fr++; this.many = this.views; this.vl = []; this.tris = this.calls = 0; this.bones.n = this.bones.up = 0; this.q.length = 0; this.tq.length = 0; this.views = 0; this.cam1 = this.cams; this.cams = []; const gl = this.gl; this.fbo = null; if (this.fxq && this.pA && this.quality !== 'low') { const f = this.post(); if (f) { this.fbo = f.ms; gl.bindFramebuffer(gl.FRAMEBUFFER, f.ms); gl.disable(gl.SCISSOR_TEST); gl.clearColor(.94, .93, .9, 1); gl.clear(gl.COLOR_BUFFER_BIT); } } },
  /* off-screen pictures for the finishing pass, remade when the size changes */
  post() {
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height; let f = this.pf; if (f && f.W === W && f.H === H) return f.bad ? null : f; if (f) { for (const t of f.t) gl.deleteTexture(t); for (const r of f.r) gl.deleteRenderbuffer(r); for (const b of f.b) gl.deleteFramebuffer(b); }
    f = this.pf = { W, H, t: [], r: [], b: [] }; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = fm => { const r = gl.createRenderbuffer(); f.r.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fm, W, H); return r; }, tx = (fm, w, h, flt) => { const t = gl.createTexture(); f.t.push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fm, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, flt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }, fb = (c, d, ms) => { const b = gl.createFramebuffer(); f.b.push(b); gl.bindFramebuffer(gl.FRAMEBUFFER, b); if (c) ms ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) ms ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) f.bad = 1; return b; };
    gl.activeTexture(gl.TEXTURE0); f.ms = fb(rb(gl.RGBA8), rb(gl.DEPTH_COMPONENT24), 1); f.col = tx(gl.RGBA8, W, H, gl.LINEAR); f.dep = tx(gl.DEPTH_COMPONENT24, W, H, gl.NEAREST); f.res = fb(f.col, f.dep); f.aw = Math.max(1, W >> 1); f.ah = Math.max(1, H >> 1); f.ao = tx(gl.RGBA8, f.aw, f.ah, gl.LINEAR); f.aob = fb(f.ao); f.bw = Math.max(1, W >> 2); f.bh = Math.max(1, H >> 2); f.b1 = tx(gl.RGBA8, f.bw, f.bh, gl.LINEAR); f.b1b = fb(f.b1); f.b2 = tx(gl.RGBA8, f.bw, f.bh, gl.LINEAR); f.b2b = fb(f.b2); f.v1 = tx(gl.RGBA8, f.bw, f.bh, gl.LINEAR); f.v1b = fb(f.v1); f.v2 = tx(gl.RGBA8, f.bw, f.bh, gl.LINEAR); f.v2b = fb(f.v2); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (f.bad) this.fxq = 0; return f.bad ? null : f;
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
  volPass(v, E, X, Y, W, H, fov, asp, Vm, SM, smap, sun) {
    const gl = this.gl, f = this.pf, A = E.air || {}, C = (A.lamps || []).slice(0, 3), big = Math.max(sun[1], .15), k = SM ? (A.d ?? (E.clouds ? .007 : .004)) * (this.fmOn ? clamp(58 / this.fmOn.R, .6, 1.3) : E.win ? 1 : clamp(24 / E.shadowR, .3, 2.2)) : 0; if (!k && !C.length) return 0; const x = X >> 2, y = Y >> 2, w = Math.max(1, W >> 2), h = Math.max(1, H >> 2);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false); this.quad(this.pL, f.v1b, x, y, w, h); let u = this.pL.u; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (smap || this.shadowMap(1024)).t); gl.uniform1i(u.uS, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.dep); gl.uniform1i(u.uD, 0);
    gl.uniform4f(u.uV, X / f.W, Y / f.H, W / f.W, H / f.H); const FM = this.fmOn; gl.uniform4f(u.uP, k, A.g ?? .62, A.far ?? (E.win ? 34 : FM ? FM.R * 1.3 : (E.shadowR || 20) * 2.4), FM ? 1 : 0); gl.uniform1i(u.uSf, 5); if (FM) gl.uniformMatrix4fv(u.uSF, false, FM.SM); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, (FM ? FM.m : this.shadowMap(1024)).t); gl.activeTexture(gl.TEXTURE0); gl.uniform2f(u.uTan, Math.tan(fov / 2) * asp, Math.tan(fov / 2)); gl.uniform2f(u.uNF, v.near || .1, v.far || 600); gl.uniform3fv(u.uEye, v.eye); gl.uniform3f(u.uX, Vm[0], Vm[4], Vm[8]); gl.uniform3f(u.uY, Vm[1], Vm[5], Vm[9]); gl.uniform3f(u.uZ, -Vm[2], -Vm[6], -Vm[10]); gl.uniform3fv(u.uSun, sun); const c = V.lerp(col(E.sunC), col(E.sky[1]), .25), m = Math.max(...c); gl.uniform3fv(u.uC, V.mul(c, (A.i ?? 1.9) / m)); if (SM) gl.uniformMatrix4fv(u.uSM, false, SM); this.winU(u, E); gl.uniform1f(u.uBm, A.beam ?? (E.win ? 0 : .85)); gl.uniform1f(u.uTime, this.time);
    gl.uniform1i(u.uCn, C.length); if (C.length) { const p = new Float32Array(12), d = new Float32Array(12), e = new Float32Array(12); C.forEach((l, i) => { p.set([...l.p, l.l], i * 4); d.set([...V.norm(l.d || [0, -1, 0]), Math.cos((l.a ?? 24) * PI / 180)], i * 4); e.set([...V.mul(col(l.c || '#ffe9c4'), l.i ?? .06), l.k ?? .02], i * 4); }); gl.uniform4fv(u.uCp, p); gl.uniform4fv(u.uCd, d); gl.uniform4fv(u.uCc, e); } gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.v1); this.quad(this.pX, f.v2b, x, y, w, h); u = this.pX.u; gl.uniform1i(u.uD, 0); gl.uniform4f(u.uV, x / f.bw, y / f.bh, w / f.bw, h / f.bh); gl.uniform2f(u.uPx, 1 / f.bw, 1 / f.bh); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); return 1;
  },
  winU(u, E) { const gl = this.gl, w = E.win; gl.uniform1f(u.uWn, w ? w.k ?? .5 : 0); if (w) { gl.uniform4f(u.uWa, w.z !== undefined ? 1 : 0, w.z ?? w.x, w.y, w.h / 2); gl.uniform4f(u.uWb, w.at, w.gap || 1, w.n || 1, w.w / 2); } },
  /* the look of a place: a small table that every colour passes through. Shadows lean towards the sky, lights towards the sun, dull colours are lifted more than strong ones */
  LOOK: { golden: { t: .05, sh: ['#3c3a78', .1], hi: ['#ffc98a', .12], c: .1, v: .12 }, forest: { t: .015, sh: ['#1d4a4a', .1], hi: ['#fff0b0', .1], c: .12, v: .1 }, snow: { t: -.03, sh: ['#3a5f9a', .1], hi: ['#ffffff', .05], c: .1, v: .08 }, desert: { t: .035, sh: ['#1f5560', .1], hi: ['#ffd9a0', .1], c: .11, v: .06 }, none: { t: 0, sh: ['#808080', 0], hi: ['#808080', 0], c: 0, v: 0 }, night: { t: -.02, sh: ['#1c2f7a', .14], hi: ['#ffd8a0', .1], c: .08, v: .16 }, hall: { t: .03, sh: ['#4a2f3a', .07], hi: ['#ffe2b4', .09], c: .1, v: .08 }, sea: { t: 0, sh: ['#12507a', .1], hi: ['#fff2cf', .09], c: .1, v: .12 }, candy: { t: .01, sh: ['#6a3a9a', .1], hi: ['#ffe6f0', .08], c: .05, v: .1 } },
  look(E) {
    const key = [E.look, E.sky, E.sunC, E.stars ? 1 : 0].join(), gl = this.gl; if (this.lk0 === key) return this.lut; this.lk0 = key; const L = this.LOOK[E.look] || { t: (col(E.sunC)[0] - col(E.sunC)[2]) * .045, sh: [mixHex(E.sky[0], '#203a6a', .5), .09], hi: [mixHex(E.sunC, '#ffffff', .3), .08], c: .1, v: E.stars ? .15 : .1 }, h = x => { const a = x.replace('#', ''); return [0, 2, 4].map(i => parseInt(a.substr(i, 2), 16) / 255); }, S = h(L.sh[0]), H = h(L.hi[0]), N = 16, D = new Uint8Array(N * N * N * 4); const lm = c => c[0] * .3 + c[1] * .59 + c[2] * .11, sl = lm(S), hl = lm(H); let i = 0;
    for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { let c = [r / 15, g / 15, b / 15], l = lm(c); const mx = Math.max(...c), mn = Math.min(...c), sat = mx - mn, w = (1 - l) * (1 - l) * L.sh[1] * smooth(0, .12, l), y = l * l * L.hi[1]; c[0] += L.t * l * (1 - l) * 2; c[2] -= L.t * l * (1 - l) * 2; c = c.map((q, k) => { q += (S[k] - sl) * w * 1.6 + (H[k] - hl) * y * 1.2; q = l + (q - l) * (1 + L.v * (1 - sat)); return lerp(q, q * q * (3 - 2 * q), L.c * 1.5); }); for (let k = 0; k < 3; k++) D[i++] = clamp(c[k], 0, 1) * 255 + .5; D[i++] = 255; }
    this.lut ||= gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, this.lut); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, a, b); gl.activeTexture(gl.TEXTURE0); return this.lut;
  },
  /* how much of the camera's own movement a thing takes part in: 1 for the ground, 0 for a kart that is being followed */
  pace(q, vp, pv) { const w = q.was, n = q.now; if (!w || Math.abs(w[0] - n[0]) + Math.abs(w[1] - n[1]) + Math.abs(w[2] - n[2]) < 1e-5) return 1; const P = (m, p) => { const k = 1 / Math.max(.05, m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]); return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) * k, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) * k]; }, a = P(vp, n), b = P(pv, w), c = P(pv, n), x = a[0] - c[0], y = a[1] - c[1], l = x * x + y * y; return l < 1e-7 ? 0 : clamp(((a[0] - b[0]) * x + (a[1] - b[1]) * y) / l, 0, 1); },
  /* finish the frame: gather, soft glow around bright spots, speed, light in the air, colour, show */
  end() {
    if (!this.fbo || !this.views) return; const gl = this.gl, f = this.pf; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.res); gl.blitFramebuffer(0, 0, f.W, f.H, 0, 0, f.W, f.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    const u = this.pB.u, go = (t, b, x, y, m) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); this.quad(this.pB, b, 0, 0, f.bw, f.bh); gl.uniform1i(u.uD, 0); gl.uniform2f(u.uPx, x, y); gl.uniform1f(u.uM, m); gl.drawArrays(gl.TRIANGLES, 0, 3); }; go(f.col, f.b1b, 1 / f.W, 1 / f.H, 0); go(f.b1, f.b2b, 1 / f.bw, 0, 1); go(f.b2, f.b1b, 0, 1 / f.bh, 1);
    const L = this.vl, lut = this.look(this.lastE || { sky: ['#5b9be0', '#cfe4f5', '#b9ad98'], sunC: '#ffffff' }); this.quad(this.pE, null, 0, 0, f.W, f.H); const F = this.focus, e = this.pE.u; gl.uniform1i(e.uD, 0); gl.uniform1i(e.uB, 1); gl.uniform1i(e.uZ, 2); gl.uniform1i(e.uVo, 3); gl.uniform1i(e.uL, 4); gl.uniform1f(e.uVig, this.vig || 0); if (F && f.zOk) { gl.uniform4f(e.uF, F.d, F.k * f.H, Math.min(F.max ?? .02, .03) * f.H, F.slack || 0); gl.uniform2f(e.uNF, F.near, F.far); } else gl.uniform4f(e.uF, 1, 0, 0, 0); gl.uniform2f(e.uPx, 1 / f.W, 1 / f.H); this.focus = null; this.vig = 0; for (const [i, t, k] of [[4, lut, 1], [3, f.v2], [2, f.dep], [1, f.b1], [0, f.col]]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k ? gl.TEXTURE_3D : gl.TEXTURE_2D, t); }
    const one = (X, Y, W, H, m, vo) => { gl.uniform4f(e.uV, X / f.W, Y / f.H, W / f.W, H / f.H); gl.uniform1f(e.uVl, vo || 0); if (m && f.zOk) { gl.uniform2f(e.uMb, m[1], .024 * f.W); gl.uniformMatrix4fv(e.uRP, false, m[0]); } else gl.uniform2f(e.uMb, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (L.length === 1 && L[0][2] >= f.W && L[0][3] >= f.H) one(...L[0]); else { one(0, 0, f.W, f.H); gl.enable(gl.SCISSOR_TEST); for (const q of L) { gl.scissor(q[0], q[1], q[2], q[3]); one(...q); } gl.disable(gl.SCISSOR_TEST); }
    f.zOk = 0; gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.bindVertexArray(null); this.fbo = null;
  },
  /* mat: {tint, rough, metal, emis, alpha, spec, tex, unlit, kind, sway, noShadow, env, add, only, order} */
  draw(mesh, m, mat = R.def) {
    const tr = mat.alpha !== undefined && mat.alpha < 1 || mat.blend, q = { mesh, m, mat }; (tr ? this.tq : this.q).push(q);
    if (!tr && this.fbo && this.blur > 0 && !mesh.count && mesh.c) { /* where was this one picture ago? The n-th drawing of a shape is taken to be the same thing each time */ let e = this.om.get(mesh); if (!e) this.om.set(mesh, e = { f: 0, a: [], b: [], n: 0 }); if (e.f !== this.fr) { const t = e.a; e.a = e.f === this.fr - 1 ? e.b : []; e.b = t; e.b.length = 0; e.f = this.fr; } q.now = M.pt(m, mesh.c); q.was = e.a[e.b.length]; e.b.push(q.now); }
  },
  def: { rough: .6 },
  bindInst(d, u) {
    const gl = this.gl, k = d.mat.sk; gl.bindVertexArray(d.mesh.vao); if (k !== undefined) { if (this.bones.on !== k) { this.bones.on = k; gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, this.bones.b, k * 3584, 3584); } } gl.uniform1f(u.uSkin, k !== undefined ? 1 : 0);
    if (!d.mesh.count) { const m = d.m, t = d.mat.tint ? col(d.mat.tint) : [1, 1, 1]; for (let k = 0; k < 4; k++) gl.vertexAttrib4f(4 + k, m[k * 4], m[k * 4 + 1], m[k * 4 + 2], m[k * 4 + 3]); gl.vertexAttrib4f(8, t[0], t[1], t[2], 1); }
  },
  /* lk: how many times bigger than a pixel the smallest detail of the thin copy may be at one meter; eye: where from, none for shadows */
  go(d, lk, eye) {
    const gl = this.gl, m = d.mesh; let n = m.n, thin = false; if (m.lx && lk && (!d.mat.tex || m.va2)) { let e = m.le; if (!m.count) { const q = d.m; e *= Math.max(Math.hypot(q[0], q[1], q[2]), Math.hypot(q[4], q[5], q[6]), Math.hypot(q[8], q[9], q[10])); } thin = e < (eye ? lk * Math.max(0, V.dist(m.count ? m.c : M.pt(d.m, m.c), eye) - (m.count ? m.r : 0)) : m.va2 ? 9 : lk); if (m.fd && eye) thin = V.dist(m.c, eye) - m.r > m.fd / Math.sqrt(this.lk); }
    if (thin) { n = m.ln; if (m.va2) gl.bindVertexArray(m.va2); else gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.lx); } m.count ? gl.drawElementsInstanced(gl.TRIANGLES, n, m.ty, 0, m.count) : gl.drawElements(gl.TRIANGLES, n, m.ty, 0); if (thin && !m.va2) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.count ? m.ib0 : m.ib); this.tris += n / 3 * (m.count || 1); this.calls++;
  },
  vis(d, pl) {
    let c = d.mesh.c, r = d.mesh.r; if (!d.mesh.count) { const m = d.m; c = M.pt(m, c); r *= Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])); }
    for (const p of pl) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true;
  },
  planes(m) { const o = []; for (let i = 0; i < 6; i++) { const k = i >> 1, s = i & 1 ? 1 : -1, p = [m[3] + s * m[k], m[7] + s * m[4 + k], m[11] + s * m[8 + k], m[15] + s * m[12 + k]], l = Math.hypot(p[0], p[1], p[2]); o.push(p.map(v => v / l)); } return o; },
  cast(mp, SM, list, v, tx, ok) {
    const gl = this.gl, u = this.pD.u; gl.bindFramebuffer(gl.FRAMEBUFFER, mp.f); gl.viewport(0, 0, mp.n, mp.n); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pD.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.white.t); /* never the shadow picture itself */ gl.uniformMatrix4fv(u.uVP, false, SM); gl.uniform1f(u.uTime, this.time);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const pl = this.planes(SM);
    for (const q of list) { const m = q.mat; if (!ok(q) || m.only !== undefined && m.only !== v.id || m.hide === v.id && v.id !== undefined || !this.vis(q, pl)) continue; gl.uniform1f(u.uSway, m.sway || 0); const cu = m.surf === 29 && m.tex ? 1 : 0; gl.uniform1f(u.uCut, cu); if (cu) { gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, m.tex.t); } this.bindInst(q, u); this.go(q, tx * 3.5); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.CULL_FACE);
  },
  /* draw one camera view. v: {x,y,w,h (css px), eye, target, up, fov (deg, vertical), near, far, env, focus, id, fx} */
  view(v) {
    if (Net.on && Net.skip(v)) return; this.boneUp(); const gl = this.gl, E = v.env, d = this.dpr, W = Math.max(1, Math.round(v.w * d)), H = Math.max(1, Math.round(v.h * d)), X = Math.round(v.x * d), Y = this.canvas.height - Math.round(v.y * d) - H, asp = W / H;
    let fov = v.fov * PI / 180; if (v.minH) { const need = 2 * Math.atan(Math.tan(v.minH * PI / 360) / asp); fov = Math.max(fov, need); }
    const Vm = M.look(v.eye, v.target, v.up), Pm = M.persp(fov, asp, v.near || .1, v.far || 600), VP = M.mul(Pm, Vm); v.vp = VP; v.fovR = fov; if (!v.small) (this.seen.f !== this.fr ? this.seen = Object.assign([], { f: this.fr }) : this.seen).push({ VP, x: v.x, y: v.y, w: v.w, h: v.h, eye: v.eye }); const vk = (v.id ?? '') + ':' + this.views, pv = this.pv[vk]; { const w = [-Vm[2], -Vm[6], -Vm[10]]; this.pv[vk] = { VP, eye: v.eye.slice(), w, f: this.fr }; v.pv = this.fbo && !v.small && this.blur > 0 && (v.blur ?? 1) > 0 && pv && pv.f === this.fr - 1 && V.dist(pv.eye, v.eye) < 2.6 && V.dot(pv.w, w) > .97 ? pv.VP : null; } this.cams.push([v.eye, H / 2 / Math.tan(fov / 2)]);
    const sun = V.norm(E.sun), list = this.q, tl = this.tq;
    // shadows
    let SM = null, smap = null; const useSh = this.shadow && E.shadowR > 0;
    if (useSh) {
      smap = this.shadowMap(v.small ? 1024 : this.quality === 'low' ? 1024 : 2048); const r = E.shadowR, f = v.focus || v.target, tx = 2 * r / smap.n;
      const Ls = M.look(V.mad(f, sun, r * 3), f, Math.abs(sun[1]) > .98 ? [0, 0, 1] : [0, 1, 0]); Ls[12] = Math.round(Ls[12] / tx) * tx; Ls[13] = Math.round(Ls[13] / tx) * tx; SM = M.mul(M.ortho(r, .1, r * 7), Ls);
      this.cast(smap, SM, list, v, tx, q => !q.mat.noShadow);
    }
    /* the wider picture: only outdoors with one view, redrawn when the place, the light or the spot has changed, and every few seconds */
    let FM = null; if (useSh && this.air > 0 && this.fbo && !v.small && E.clouds && (E.wide ?? 1) && this.many < 2) {
      FM = this.fm ||= { m: null, c: [1e9, 0, 0] }; const f = v.focus || v.target, R0 = clamp(E.shadowR * 4.5, 42, 90); FM.m ||= this.shadowMap(1025); if (FM.E !== E || FM.game !== this.place || V.dist(FM.c, f) > R0 * .2 || --FM.w < 0) { FM.E = E; FM.game = this.place; FM.w = 300; FM.R = R0; FM.c = f.slice(); const n = FM.m.n, Ls = M.look(V.mad(f, sun, R0 * 2), f, Math.abs(sun[1]) > .98 ? [0, 0, 1] : [0, 1, 0]), tx = 2 * R0 / n; Ls[12] = Math.round(Ls[12] / tx) * tx; Ls[13] = Math.round(Ls[13] / tx) * tx; FM.SM = M.mul(M.ortho(R0, .1, R0 * 4.5), Ls); this.cast(FM.m, FM.SM, list, v, tx, q => q.mat.veg || !q.mat.noShadow && (q.mesh.count || q.mesh.r > .8)); }
    } this.fmOn = FM;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(X, Y, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    const glob = u => { gl.uniform3fv(u.uSky0, col(E.sky[0])); gl.uniform3fv(u.uSky1, col(E.sky[1])); gl.uniform3fv(u.uSky2, col(E.sky[2])); gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunC, V.mul(col(E.sunC), (E.sunI ?? 2.6) * 1.09)); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uExp, (E.exp ?? 1) * this.bright); if (u.uClouds) gl.uniform1f(u.uClouds, E.clouds || 0); if (u.uStars) gl.uniform1f(u.uStars, E.stars || 0); };
    // sky
    gl.useProgram(this.pS.p); glob(this.pS.u); gl.uniformMatrix4fv(this.pS.u.uIV, false, M.inv(Vm)); gl.uniform2f(this.pS.u.uTan, Math.tan(fov / 2) * asp, Math.tan(fov / 2)); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    // meshes
    const P = this.pM, u = P.u; gl.useProgram(P.p); glob(u); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, v.eye);
    if (useSh) { gl.uniformMatrix4fv(u.uSM, false, SM); gl.uniform1f(u.uNB, E.shadowR / smap.n * 3.2); } gl.uniform1f(u.uShOn, useSh ? 1 : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (smap || this.shadowMap(1024)).t); gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uShF, 5); gl.uniform1f(u.uSfOn, FM ? 1 : 0); if (FM) gl.uniformMatrix4fv(u.uSF, false, FM.SM); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, (FM ? FM.m : this.shadowMap(1024)).t); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
    const A = E.amb || [E.sky[0], E.sky[2]], ai = (E.ambI ?? .7) * .97; this.winU(u, E); gl.uniform1f(u.uMk, 1); let mk0 = 1; gl.uniform1f(u.uBox, this.quality === 'low' || this.plain ? 0 : E.box ?? (E.clouds ? 0 : .85)); gl.uniform1f(u.uDet, this.det ? 1 : 0); gl.uniform1i(u.uMA, 2); gl.uniform1i(u.uMB, 3); if (this.det) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, Mats.A); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, Mats.B); gl.activeTexture(gl.TEXTURE0); } gl.uniform3fv(u.uAmbS, V.mul(col(A[0]), ai)); gl.uniform3fv(u.uAmbG, V.mul(col(A[1]), ai)); gl.uniform3fv(u.uRim, V.mul(col(E.rim || '#ffffff'), E.rimI ?? .12));
    gl.uniform3fv(u.uFogC, col(E.fog?.[0] || E.sky[1])); gl.uniform4f(u.uFog, E.fog?.[1] ?? 40, E.fog?.[2] ?? 0, E.fog?.[3] ?? 0, 1);
    const pl4 = new Float32Array(16), pc = new Float32Array(12); (E.lights || []).slice(0, 4).forEach((l, i) => { pl4.set([...l.p, l.r], i * 4); pc.set(V.mul(col(l.c), l.i ?? 1), i * 3); }); gl.uniform4fv(u.uPL, pl4); gl.uniform3fv(u.uPC, pc);
    const pl = this.planes(VP), lk = 2 * Math.tan(fov / 2) / H * 2.6 * this.lk; let cull = true, lt = null, a2c = false; gl.uniform1f(u.uCov, 0); gl.enable(gl.CULL_FACE);
    const run = (q, tr) => {
      const m = q.mat; if (m.only !== undefined && m.only !== v.id || v.id !== undefined && m.hide === v.id || !this.vis(q, pl)) return;
      gl.uniform1f(u.uRough, m.rough ?? .6); gl.uniform1f(u.uMetal, m.metal || 0); gl.uniform1f(u.uEmis, m.emis || 0); gl.uniform1f(u.uAlpha, m.alpha ?? 1); gl.uniform1f(u.uSpec, m.spec ?? 1); gl.uniform1f(u.uUnlit, m.unlit ? 1 : 0); gl.uniform1i(u.uKind, m.kind || 0); gl.uniform1i(u.uSurf, m.surf || 0); if (m.surf) this.mb |= Mats.mask(m.surf); gl.uniform1f(u.uSway, m.sway || 0); gl.uniform1f(u.uEnv, m.env ?? E.env ?? 1); gl.uniform1f(u.uTexOn, m.tex ? 1 : 0);
      const t = m.tex || this.white; if (t !== lt) { gl.bindTexture(gl.TEXTURE_2D, t.t); lt = t; }
      const wc = m.kind !== 2; if (wc !== cull) { cull = wc; wc ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE); } { const w = q.m, f = w && w[0] * (w[5] * w[10] - w[6] * w[9]) - w[1] * (w[4] * w[10] - w[6] * w[8]) + w[2] * (w[4] * w[9] - w[5] * w[8]) < 0; gl.frontFace(f || m.mirror ? gl.CW : gl.CCW); }
      { const c = !tr && m.surf === 29; if (c !== a2c) { a2c = c; c ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uCov, c ? 1 : 0); } }
      if (tr) { gl.depthMask(!!m.write); gl.blendFuncSeparate(gl.ONE, m.add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); } else { const k = v.pv && q.now ? this.pace(q, VP, v.pv) : 1; if (k !== mk0) { mk0 = k; gl.uniform1f(u.uMk, k); } }
      this.bindInst(q, u); this.go(q, lk, v.eye);
      /* fur is the same shape drawn again a little further out each time, with only the hairs kept */ if (m.fur && !tr && this.quality !== 'low') { const c = M.pt(q.m, q.mesh.c), px = q.mesh.r * Math.hypot(q.m[0], q.m[1], q.m[2]) / Math.max(.05, V.dist(c, v.eye)) / Math.tan(fov / 2) * H, n = Math.round(clamp(px * .055, 0, m.fur * (this.quality === 'high' ? 1 : .6))); for (let i = 1; i <= n; i++) { gl.uniform1f(u.uFur, i / n); this.go(q, lk, v.eye); } if (n) gl.uniform1f(u.uFur, 0); }
    };
    for (const q of list) run(q, false); if (a2c) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uCov, 0); a2c = false; }
    let vo = 0; if (this.fbo && !v.small && v.ao !== 0) { this.aoPass(v, X, Y, W, H, fov, asp); if (v.shine) this.shinePass(v, X, Y, W, H, fov, asp, VP, Vm); if (this.air > 0 && this.pL && v.air !== 0) vo = this.volPass(v, E, X, Y, W, H, fov, asp, Vm, SM, smap, sun) * this.air; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H); gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (smap || this.shadowMap(1024)).t); gl.viewport(X, Y, W, H); lt = null; cull = true; gl.frontFace(gl.CCW); gl.activeTexture(gl.TEXTURE0); }
    if (tl.length) { gl.enable(gl.BLEND); const e = v.eye; for (const q of tl) { const c = q.mesh.count ? q.mesh.c : [q.m[12], q.m[13], q.m[14]]; q.d = (q.mat.order || 0) * 1e6 + V.dist(c, e); } tl.sort((a, b) => b.d - a.d); for (const q of tl) run(q, true); }
    gl.frontFace(gl.CCW); gl.enable(gl.CULL_FACE);
    if (v.fx !== false) { this.winds(v, VP); this.parts(v, Vm, VP); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); if (this.fbo && !v.small) { this.lastE = E; this.vl.push([X, Y, W, H, v.pv ? [M.mul(v.pv, M.inv4(VP)), this.blur * (v.blur ?? 1) * .55] : null, vo]); } this.views++;
  },
  parts(v, Vm, VP) {
    const gl = this.gl, D = this.pData; let n = 0;
    for (const p of FX.list) { if (n >= this.pMax) break; if (p.only !== undefined && p.only !== v.id) continue; const t = p.t / p.life, a = (p.fade ? Math.min(1, t * 6) : 1) * (1 - t * t) * p.a, s = lerp(p.s, p.s1, t), c = p.c, st = p.st; D.set([p.p[0], p.p[1], p.p[2], s, c[0] * p.i, c[1] * p.i, c[2] * p.i, p.add ? -a : a, st ? p.v[0] * st : 0, st ? p.v[1] * st : 0, st ? p.v[2] * st : 0, p.k], n * 12); n++; }
    if (!n) return; const u = this.pP.u; gl.useProgram(this.pP.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uR, Vm[0], Vm[4], Vm[8]); gl.uniform3f(u.uU, Vm[1], Vm[5], Vm[9]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 12); gl.bindVertexArray(this.pVao); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.enable(gl.CULL_FACE); gl.depthMask(true);
  },
  /* call once per picture while something moves: key, its near end, its far end and how strong the wind is (0 to 1). Nothing shows while it is slow */
  gust: new Map,
  sweep(key, a, b, k, o = {}) { let g = this.gust.get(key); if (!g) { if (k <= .02) return; this.gust.set(key, g = { p: [], s: Math.random() * 9 }); k = 0; } const l = g.p[g.p.length - 1], t = this.time; if (l && (t - l[6] > .2 || t < l[6] || Math.hypot(a[0] - l[0], a[1] - l[1], a[2] - l[2]) > 3.5)) { g.p.length = 0; k = 0; } else if (l && t - l[6] < .004) return; g.c = o.c || '#ffffff'; g.life = o.life || .22; g.only = o.only; g.hide = o.hide; g.p.push([a[0], a[1], a[2], b[0], b[1], b[2], t, clamp(k, 0, 1)]); if (g.p.length > 40) g.p.shift(); },
  winds(v, VP) {
    const gl = this.gl; if (!this.pT || !this.gust.size) return; const D = this.tD ||= new Float32Array(10 * 6000), t = this.time; let n = 0; const add = (p, c, al, age, side, sd) => { D[n++] = p[0]; D[n++] = p[1]; D[n++] = p[2]; D[n++] = c[0]; D[n++] = c[1]; D[n++] = c[2]; D[n++] = al; D[n++] = age; D[n++] = side; D[n++] = sd; };
    for (const [key, g] of this.gust) { while (g.p.length && t - g.p[0][6] > g.life) g.p.shift(); if (!g.p.length || g.p[0][6] > t + .01) { this.gust.delete(key); continue; } if (g.p.length < 2 || g.only !== undefined && g.only !== v.id || v.id !== undefined && g.hide === v.id) continue; const c = col(g.c), P = g.p, m = P.length - 1, at = q => { const i = Math.min(m - 1, q | 0), f = q - i, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(m, i + 2)], o = []; for (let k = 0; k < 8; k++) o.push(k > 5 ? lerp(b[k], d[k], f) : .5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f)); return o; }, S = Math.min(m * 5, 90); let L = null; for (let i = 0; i <= S; i++) { const q = at(i / S * m), age = clamp((t - q[6]) / g.life, 0, 1); if (L && n < D.length - 60) { const a0 = L.slice(0, 3), b0 = L.slice(3, 6), a1 = q.slice(0, 3), b1 = q.slice(3, 6); add(a0, c, L[7], L.g, 0, g.s); add(b0, c, L[7], L.g, 1, g.s); add(a1, c, q[7], age, 0, g.s); add(a1, c, q[7], age, 0, g.s); add(b0, c, L[7], L.g, 1, g.s); add(b1, c, q[7], age, 1, g.s); } L = q; L.g = age; } }
    if (!n) return; if (!this.tV) { this.tV = gl.createVertexArray(); this.tB = gl.createBuffer(); gl.bindVertexArray(this.tV); gl.bindBuffer(gl.ARRAY_BUFFER, this.tB); gl.bufferData(gl.ARRAY_BUFFER, D.byteLength, gl.DYNAMIC_DRAW); for (const [l, s, o] of [[0, 3, 0], [1, 4, 12], [2, 3, 28]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 40, o); } } gl.useProgram(this.pT.p); gl.uniformMatrix4fv(this.pT.u.uVP, false, VP); gl.bindVertexArray(this.tV); gl.bindBuffer(gl.ARRAY_BUFFER, this.tB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, n / 10); gl.enable(gl.CULL_FACE); gl.depthMask(true); this.calls++;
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
