'use strict';
/* Walking routes for computer players. Recast turns the solid shapes of a map into a surface that can be walked on, Detour finds the way across it, and a
   small sampler picks the step that keeps clear of everybody else. Where a browser does not run WebAssembly the games fall back to their simpler ways. */
const Nav = {
  ok: false, n: 0, x: null, on: null,
  async load() {
    try {
      const b = Uint8Array.from(atob(NAVWASM), c => c.charCodeAt(0)), { instance } = await WebAssembly.instantiate(b, { m: { sin: Math.sin, cos: Math.cos, acos: Math.acos, atan2: Math.atan2, pow: Math.pow } });
      this.x = instance.exports; this.s = this.x.nv_alloc(16384); this.ok = true;
    } catch (e) { console.warn('simple routes only', e.message); this.ok = false; }
  },
  F(p, n) { return new Float32Array(this.x.memory.buffer, p, n); },
  /* room for a list of numbers over there */
  put(L, T = Float32Array) { const p = this.x.nv_alloc(Math.max(4, L.length * 4)); new T(this.x.memory.buffer, p, L.length).set(L); return p; },
  /* o: boxes [x0,y0,z0,x1,y1,z1] in one list, tris {v, t}, links [{a, b, k}] with k 1 drop, 2 jump, 3 both ways, and the size of a walker. Returns the number of pieces of floor, 0 when it did not work */
  build(owner, o) {
    this.on = null; this.n = 0; if (!this.ok) return 0; const x = this.x, B = o.boxes || [], v = o.tris?.v || [], t = o.tris?.t || [], L = o.links || [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < B.length; i += 6) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B[i + k]); hi[k] = Math.max(hi[k], B[i + 3 + k]); } for (let i = 0; i < v.length; i++) { lo[i % 3] = Math.min(lo[i % 3], v[i]); hi[i % 3] = Math.max(hi[i % 3], v[i]); } if (o.lo) for (let k = 0; k < 3; k++) { lo[k] = Math.max(lo[k], o.lo[k]); hi[k] = Math.min(hi[k], o.hi[k]); } hi[1] += (o.tall || 1.5) + .5;
    const P = [this.put(v), this.put(t, Int32Array), this.put(B), this.put([o.cell || .2, o.up || .1, o.tall || 1.5, o.r || .32, o.step ?? .5, o.slope || 48, o.min || 1.2, o.snap || 1.2]), this.put(L.flatMap(l => [...l.a, ...l.b])), x.nv_alloc(L.length + 4), this.put(lo), this.put(hi)]; new Uint8Array(x.memory.buffer, P[5], L.length).set(L.map(l => l.k));
    let n = 0; try { n = x.nv_build(P[0], v.length / 3, P[1], t.length / 3, P[2], B.length / 6, P[3], P[4], P[5], L.length, P[6], P[7]); } catch (e) { console.warn('routes', e.message); this.ok = false; return 0; } P.forEach(p => x.nv_free(p)); if (n <= 0) return 0; this.on = owner; return this.n = n;
  },
  has(owner) { return this.ok && this.on === owner; },
  near(p, w = 1.5, h = 2) { const f = this.F(this.s, 8); f.set(p); if (!this.x.nv_near(this.s, w, h, this.s + 16)) return null; const o = this.F(this.s + 16, 3); return [o[0], o[1], o[2]]; },
  /* places worth avoiding on the next walk: [x, z, radius, cost] */
  danger(L) { const n = Math.min(32, L.length), f = this.F(this.s + 8192, n * 4); for (let i = 0; i < n; i++) f.set(L[i], i * 4); this.x.nv_danger(this.s + 8192, n); },
  /* corners from a to b: {x, y, z, k}, k 1 when a drop starts there and 2 when a jump does. path.all is false when the goal cannot be reached and this is as close as it gets */
  path(a, b, avoid) { this.danger(avoid || []); const s = this.s, f = this.F(s, 6); f.set(a); f.set(b, 3); const n = this.x.nv_path(s, s + 12, s + 64, 120, s + 32), q = this.F(s + 64, n * 4), o = []; for (let i = 0; i < n; i++) o.push({ x: q[i * 4], y: q[i * 4 + 1], z: q[i * 4 + 2], k: q[i * 4 + 3] }); if (!n) return null; o.all = new Int32Array(this.x.memory.buffer, s + 32, 1)[0] === 1; return o; },
  len(P) { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z) + Math.abs(P[i].y - P[i - 1].y) * .5; return l; },
  /* how much of the straight way from a to b can be walked, 0 to 1 */
  ray(a, b) { const f = this.F(this.s, 6); f.set(a); f.set(b, 3); return this.x.nv_ray(this.s, this.s + 12); },
  random(p, r = 0) { const f = this.F(this.s, 3); f.set(p || [0, 0, 0]); this.x.nv_seed(Math.random() * 4e9 >>> 0); if (!this.x.nv_random(this.s, p ? r : 0, this.s + 16)) return null; const o = this.F(this.s + 16, 3); return [o[0], o[1], o[2]]; },
  /* distance to the nearest wall or edge */
  wall(p, r = 3) { this.F(this.s, 3).set(p); return this.x.nv_wall(this.s, r, this.s + 16); },
  /* the wished velocity [x, z], changed as little as it takes not to walk into anyone. others: [x, z, vx, vz, radius] */
  avoid(p, r, vmax, v, w, others, walls = 1) { const f = this.F(this.s, 80), n = Math.min(10, others.length); f.set([p[0], p[1], p[2], v[0], 0, v[1], w[0], 0, w[1]]); for (let i = 0; i < n; i++) f.set(others[i], 9 + i * 5); this.x.nv_avoid(this.s, r, vmax, this.s + 12, this.s + 24, this.s + 36, n, walls, this.s + 400); const o = this.F(this.s + 400, 3); return [o[0], o[2]]; },
  /* the nearest edge or wall: how far, and which way leads back inside */
  edge(p, r = 3) { const d = this.wall(p, r), f = this.F(this.s + 16, 3); return { d, x: f[0], z: f[2] }; },
  tris() { const p = this.x.nv_alloc(9 * 4 * 6000), n = this.x.nv_tris(p, 6000), o = Array.from(this.F(p, n * 9)); this.x.nv_free(p); return o; },
};
/* one walker's memory of its route. to() asks for a new one, step() says which way to go now: {x, z, jump, drop, end} */
class Walker {
  constructor(o = {}) { this.o = o; this.P = null; this.i = 1; this.stk = 0; this.d0 = 1e9; }
  get done() { return !this.P || this.i >= this.P.length; }
  to(from, goal, avoid) { this.P = Nav.path(from, goal, avoid); this.i = 1; this.stk = 0; this.d0 = 1e9; return !!this.P; }
  step(p, dt, r = .5) {
    const P = this.P; if (!P || this.i >= P.length) return null; let n = P[this.i], d = Math.hypot(n.x - p[0], n.z - p[2]); const link = P[this.i - 1].k;
    /* a corner counts as passed when it is close, or when the next one can already be walked to straight */
    while (this.i < P.length && d < (link || n.k ? .38 : r) && Math.abs(n.y - p[1]) < 1.1) { this.i++; this.stk = 0; this.d0 = 1e9; if (this.i >= P.length) return null; n = P[this.i]; d = Math.hypot(n.x - p[0], n.z - p[2]); if (P[this.i - 1].k) break; }
    this.stk = d < this.d0 - .05 ? 0 : this.stk + dt; this.d0 = Math.min(this.d0, d); const k = P[this.i - 1].k; return { x: (n.x - p[0]) / (d || 1), z: (n.z - p[2]) / (d || 1), d, dy: n.y - p[1], jump: k === 2, drop: k === 1, lost: this.stk > 1.3, n };
  }
}
