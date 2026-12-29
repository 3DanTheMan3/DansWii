s=open('/home/claude/parlor/rig.js').read()
if '/* ---------- the wardrobe' not in s:
    a=s.index("/* gathers the parts of one bending mesh */")
    s=s[:a].rstrip()+"\n"
    assert s.endswith("};\n"); s=s[:-3]
    s+=r'''
  /* ---------- the wardrobe: bodies, clothes, shoes and ears as sculpted meshes (wardrobe.js), in hundredths of a meter from the hips, arms slanted down ---------- */
  raw: null, parts: {}, rests: {}, wa: 0, wl: 0, at: 0, lt: 0,
  part(k) {
    if (this.parts[k]) return this.parts[k]; if (!this.raw) { const s = atob(HUMAN_DATA), b = this.raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); }
    const b = this.raw, h = HUMAN_MESH[k]; let o = h[0]; const [, n, nt, nl, half, mk] = h, lo = h.slice(6, 9), hi = h.slice(9, 12), P = new Float32Array(n * 3), N = new Float32Array(n * 3), vi = () => { let v = 0, s = 0, c; do { c = b[o++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; }, zz = () => { const v = vi(); return v & 1 ? -(v + 1 >> 1) : v >> 1; };
    for (let j = 0; j < 3; j++) { let a = 0; for (let i = 0; i < n; i++) { a += zz(); P[i * 3 + j] = (lo[j] + a / 65535 * (hi[j] - lo[j])) * 100; } } for (let j = 0; j < 2; j++) { let a = 0; for (let i = 0; i < n; i++) { a += zz(); N[i * 3 + j] = a / 511.5 - 1; } }
    for (let i = 0; i < n; i++) { let x = N[i * 3], y = N[i * 3 + 1], z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), c = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = c; } const l = 1 / Math.hypot(x, y, z); N[i * 3] = x * l; N[i * 3 + 1] = y * l; N[i * 3 + 2] = z * l; }
    const A = new Float32Array(n), K = new Float32Array(n); for (let i = 0; i < n; i++) A[i] = b[o++] / 255; if (mk) for (let i = 0; i < n; i++) K[i] = b[o++] / 255; const T = new Uint16Array(nt * 3), L = new Uint16Array(nl * 3); let hw = 0; for (let i = 0; i < nt * 3; i++) { const v = hw - vi(); T[i] = v; if (v === hw) hw++; } let a = 0; for (let i = 0; i < nl * 3; i++) { a += zz(); L[i] = a; } return this.parts[k] = { n, P, N, A, K, T, L, half };
  },
  /* shoulders, waist, hips, limbs, belly and chest of the six builds */
  BODY: [[.92, .9, .9, .88, 0, 0], [1, 1, 1, 1, 0, 0], [1.08, .97, 1, 1.08, 0, 0], [1.13, 1.1, 1.08, 1.12, .3, 0], [.95, .92, 1.1, .97, 0, .5], [1.12, 1.28, 1.2, 1.18, 1.1, 0]],
  back(m) { /* the way back from a stiff frame */ const d = i => -(m[i] * m[12] + m[i + 1] * m[13] + m[i + 2] * m[14]); return new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, d(0), d(4), d(8), 1]); },
  /* where the joints are while nobody moves, as ways back, for each side */
  rest(b) {
    if (this.rests[b]) return this.rests[b]; const G = HUMAN_RIG, dx = (this.BODY[b][0] - 1) * G.S[0], o = {}; for (const s of [1, -1]) { const p = (q, d = 0) => [(q[0] + d) * s * .01, q[1] * .01, q[2] * .01], u = q => [q[0] * s, q[1], q[2]], f = [0, 0, 1], up = u(G.dU), fo = u(G.dF), dt = u(G.dt), dl = u(G.dl), X = V.norm(V.cross(dt, f)), mid = (a, c) => V.norm(V.add(a, c)), q = this.frame(p(G.S, dx), up, f), z = [q[8], q[9], q[10]]; const fr = { UA: q, UT: q, ELB: this.frame(p(G.E, dx), mid(up, fo), V.cross(mid(up, fo), z)), FA: this.frame(p(G.E, dx), fo, V.cross(fo, z)), TH: this.frame(p(G.LH), dt, X), KNE: this.frame(p(G.LK), mid(dt, dl), X), SHI: this.frame(p(G.LK), dl, X) }; fr.FT = fr.FA; o[s] = { dU: up }; for (const k in fr) o[s][k] = this.back(fr[k]); } return this.rests[b] = o;
  },
  /* which bones hold a point of the resting body. kind: 0 skin, 1 a top, 2 trousers, 3 a skirt */
  hold(X, y, z, kind) {
    const G = HUMAN_RIG, sg = X < 0 ? -1 : 1, b = this.side(sg), x = Math.abs(X), qx = x - G.S[0], qy = y - G.S[1], qz = z - G.S[2], t1 = qx * G.dU[0] + qy * G.dU[1], ex = x - G.E[0], ey = y - G.E[1], ez = z - G.E[2], t2 = ex * G.dF[0] + ey * G.dF[1] + ez * G.dF[2]; let t = t1, rr;
    if (t2 > 0 && t1 > 18) { t = 23.5 + t2; rr = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - t2 * t2)); } else { t = Math.min(t1, 23.5); rr = t1 > 23.5 ? Math.hypot(ex, ey, ez) : Math.sqrt(Math.max(0, qx * qx + qy * qy + qz * qz - t1 * t1)); }
    const R1 = lerp(8.8, 12, smooth(8, 16, t)), a = smooth(-2.5, 4.5, t1) * smooth(R1, R1 - 2.3, rr); this.wa = a; this.at = t; if (a > 0) { const u = smooth(3, 18, t), e = smooth(17.6, 29.4, t), f = smooth(27, 41, t), k = (1 - e) * (1 - e) * a; this.add(b + this.UA, k * (1 - u)); this.add(b + this.UT, k * u); this.add(b + this.ELB, 2 * e * (1 - e) * a); this.add(b + this.FA, e * e * (1 - f) * a); this.add(b + this.FT, e * e * f * a); }
    const r = 1 - a; this.wl = 0; this.lt = -9; if (r <= 0) return; let lw = 0; if (y < 7) { const px = x - G.LH[0], py = y - G.LH[1], pz = z - G.LH[2]; let L = px * G.dt[0] + py * G.dt[1] + pz * G.dt[2]; if (L > 31.2) L = 31.2 + (x - G.LK[0]) * G.dl[0] + (y - G.LK[1]) * G.dl[1] + (z - G.LK[2]) * G.dl[2]; this.lt = L;
      if (L > -5) { lw = smooth(-4, 6.5, L) * (kind === 1 ? .5 : kind === 3 ? .8 * smooth(-4, 14, L) + .1 : 1); const e = smooth(24, 38.4, L), op = kind === 3 ? .5 * smooth(10, 0, x) : .5 * smooth(3.4, 0, x) * smooth(-17.5, -13.5, y), v = r * lw; this.add(b + this.TH, v * (1 - e) * (1 - e) * (1 - op)); this.add(this.side(-sg) + this.TH, v * (1 - e) * (1 - e) * op); this.add(b + this.KNE, v * 2 * e * (1 - e)); this.add(b + this.SHI, v * e * e); } }
    this.wl = lw * r; const w = r * (1 - lw); if (w <= 0) return; const t0 = smooth(1, 22, y), nk = smooth(44.3, 53, y), c = smooth(4, 12, x) * smooth(28, 37, y) * .8 * (1 - nk); this.add(this.PEL, w * (1 - t0) * (1 - t0)); this.add(this.SPI, w * 2 * t0 * (1 - t0)); const ch = w * t0 * t0; this.add(this.CHE, ch * (1 - nk) * (1 - c)); this.add(b + this.CLA, ch * (1 - nk) * c); this.add(this.NEK, ch * nk);
  },
  /* moves a point to a slimmer, broader or rounder build. Straight after hold(). [x, y, z, 1/sx, 1/sz, slope x, slope y] */
  build(X, y, z, B, top) {
    const [s, w, h, k, belly, bust] = B, sx = y > 12 ? lerp(w, s, smooth(12, 33, y)) : lerp(h, w, smooth(-3, 12, y)), nk = smooth(39, 43.5, y), SX = lerp(sx, 1, nk), sz = 1 + (SX - 1) * .85, ax = Math.abs(X); let gx = 0, gy = 0, Z = z * sz; if (belly) { const e = Math.exp(-(((y - 8) / 9.5) ** 2)) * smooth(-7, 5, z), d = belly * 2.1 * e; Z += d; gy += -d * 2 * (y - 8) / 90; }
    if (bust) { const cx = top ? Math.max(0, ax - 4.4) : ax - 5.4, dy = y - 28.4, ky = dy < 0 ? top ? 60 : 18 : 18, e = Math.exp(-(cx * cx) / 17 - dy * dy / ky) * smooth(0, 5, z) * bust * 2.7; Z += e; gx += -e * 2 * cx / 17 * Math.sign(X); gy += -e * 2 * dy / ky; }
    let x1 = X * SX, y1 = y, z1 = Z; const a = this.wa, l = this.wl, G = HUMAN_RIG; if (a > 0) { const sg = X < 0 ? -1 : 1, t = this.at, low = t > 23.5, O = low ? G.E : G.S, D = low ? G.dF : G.dU, u = low ? t - 23.5 : t, px = O[0] + D[0] * u, py = O[1] + D[1] * u, pz = O[2] + D[2] * u, kk = lerp(k, lerp(k, 1, .5), smooth(28, 45, t)), dx = (s - 1) * G.S[0]; x1 = lerp(x1, sg * (px + (ax - px) * kk + dx), a); y1 = lerp(y1, py + (y - py) * kk, a); z1 = lerp(z1, pz + (z - pz) * kk, a); }
    if (l > 0) { const t = this.lt, low = t > 31.2, O = low ? G.LK : G.LH, D = low ? G.dl : G.dt, u = low ? t - 31.2 : t, sg = X < 0 ? -1 : 1, px = O[0] + D[0] * u, pz = O[2] + D[2] * u, kk = lerp(lerp(h, k, smooth(0, 14, t)), lerp(k, 1, .5), smooth(36, 60, t)); x1 = lerp(x1, sg * (px + (ax - px) * kk), l); z1 = lerp(z1, pz + (z - pz) * kk, l); } const f = 1 - Math.max(a, l); return [x1, y1, z1, lerp(1, 1 / SX, f), lerp(1, 1 / sz, f), gx * f, gy * f];
  },
};
/* gathers the parts of one bending mesh: points, colors, bones, triangles and a thinner set of triangles */
class Bag {
  constructor() { this.v = []; this.ix = []; this.J = []; this.W = []; this.lo = []; this.n = 0; }
  /* one sculpted part. kind as in Rig.hold, or 'shoe'. col(x, y, z, open, mask, side): color; hide(x, y, z): under something else; cut: end a leg cleanly there */
  part(name, o) {
    const p = Rig.part(name), G = HUMAN_RIG; for (const sd of o.side ? [o.side] : p.half ? [1, -1] : [1]) {
      const mp = new Int32Array(p.n).fill(-1), hid = o.hide ? new Uint8Array(p.n) : null, mir = sd < 0; if (hid) for (let i = 0; i < p.n; i++) hid[i] = o.hide(p.P[i * 3] * sd, p.P[i * 3 + 1], p.P[i * 3 + 2]) ? 1 : 0;
      const put = i => { if (mp[i] >= 0) return mp[i]; let x = p.P[i * 3], y = p.P[i * 3 + 1], z = p.P[i * 3 + 2], nx = p.N[i * 3], ny = p.N[i * 3 + 1], nz = p.N[i * 3 + 2]; if (hid && hid[i] && o.cut !== undefined) { const d = o.cut - 31.2 - (x - G.LK[0]) * G.dl[0] - (y - G.LK[1]) * G.dl[1] - (z - G.LK[2]) * G.dl[2]; x += G.dl[0] * d; y += G.dl[1] * d; z += G.dl[2] * d; } if (mir) { x = -x; nx = -nx; } const c = o.col(x, y, z, p.A[i], p.K[i], sd);
        if (o.kind === 'shoe') { x *= o.k; y *= o.k; z *= o.k; const b = Rig.side(sd), t = smooth(5.4, 9.6, z); Rig.add(b + Rig.FOO, 1 - t); Rig.add(b + Rig.TOE, t); } else { Rig.hold(x, y, z, o.kind); if (o.B) { const q = Rig.build(x, y, z, o.B, o.kind === 1), n = V.norm([nx * q[3] - nz * q[5], ny - nz * q[6], nz * q[4]]); x = q[0]; y = q[1]; z = q[2]; nx = n[0]; ny = n[1]; nz = n[2]; } }
        Rig.pick(this.J, this.W); this.v.push(x * .01, y * .01, z * .01, nx, ny, nz, c[0], c[1], c[2], c[3], 0, 0); return mp[i] = this.n++; };
      const run = (T, out) => { for (let k = 0; k < T.length; k += 3) { const a = T[k], b = T[k + 1], c = T[k + 2]; if (hid && hid[a] && hid[b] && hid[c]) continue; const A = put(a), Bq = put(b), C = put(c); mir ? out.push(A, C, Bq) : out.push(A, Bq, C); } }; if (!o.lo) run(p.T, this.ix); run(p.L, o.lo ? this.ix : this.lo); if (o.lo) run(p.L, this.lo);
    } return this;
  }
  /* shapes made on the spot, in meters: buttons, collars, cords. toe: a shoe's foot bone. fine: too small for shadows */
  geo(g, o = {}) {
    const v = g.v, n = v.length / 12; for (let i = 0; i < n; i++) { let x = v[i * 12] * 100, y = v[i * 12 + 1] * 100, z = v[i * 12 + 2] * 100; if (o.toe !== undefined) { const t = smooth(5.4, 9.6, z); Rig.add(o.toe, 1 - t); Rig.add(o.toe + 1, t); } else { Rig.hold(x, y, z, o.kind ?? 1); if (o.B) { const q = Rig.build(x, y, z, o.B, true); x = q[0]; y = q[1]; z = q[2]; } } Rig.pick(this.J, this.W); this.v.push(x * .01, y * .01, z * .01); for (let k = 3; k < 12; k++) this.v.push(v[i * 12 + k]); }
    for (const k of g.ix) { this.ix.push(k + this.n); if (!o.fine) this.lo.push(k + this.n); } this.n += n; return this;
  }
  mesh() { const m = R.skinMesh(this.v, this.ix, this.J, this.W, this.lo); m.c = [0, .02, 0]; m.r = .98; return m; }
}
'''
    # the tube builder is no longer needed
    a=s.index("  /* a sleeve, arm or leg as one smooth tube."); b=s.index("  /* ---------- the hand: sculpted by tools/sculpt ---------- */"); s=s[:a]+s[b:]
    s=s.replace(", hip: s => s > 0 ? 28 : 29","")
open('/home/claude/parlor/rig.js','w').write(s)
