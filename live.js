'use strict';
/* What makes a body look alive between the poses: weight, momentum, follow-through, blows that travel through the back and neck, knees that take a landing, wind off a fast fist or foot and dust under the feet.
   People.draw asks for this for every person in every game. */
const Live = {
  /* the ground under everyone's feet, for dust: a color, or null indoors. Each game sets it */
  ground: null, dust: null,
  /* what flies up under the feet in each place. Indoors, on wood and on wet stone nothing does */
  G: {
    tennis: g => ({ clay: '#d08a62', canyon: '#d98f5f', grass: '#b7c98a', lake: '#b7c98a' })[g.o.court], hoops: g => ({ beach: '#ecdcb4' })[g.o.court], boxing: () => '#f3ead6', golf: () => '#c5d6a0',
    fighter: g => ({ temple: '#d6cba8', bell: '#ffffff', mesa: '#dba370', roof: '#d2ccc0', dock: '#d9c4a0' })[g.sk], brawl: g => ({ falls: '#d9d0b0', canyon: '#dfa674', lift: '#ffffff', castle: '#cfc8b4', train: '#d8bb92', site: '#d5cfc4', tide: '#efdcb0' })[g.ak],
    soccer: g => ({ snow: '#ffffff', rain: '#dcebf4' })[g.we] || (g.five ? null : '#b9cf94'), shooter: g => ['#cfc8bd', '#d3c6ab', '#ffffff', '#c0ae86', '#d6bc92', '#dea06c'][SMAPS.indexOf(g.map)],
  },
  where(id, g) { let c = null; try { c = this.G[id]?.(g) || null; } catch (e) { } this.ground = c; },
  /* a spring towards a goal: s = [value, speed] */
  spring(s, goal, w, z, dt) { let n = Math.max(1, Math.ceil(dt / .009)); const h = dt / n; while (n--) { s[1] += (w * w * (goal - s[0]) - 2 * z * w * s[1]) * h; s[0] += s[1] * h; } return s[0]; },
  /* a blow: d is the way it pushes in the world, k how hard (.3 a jab, 1 a knockout) */
  hit(who, d, k = .5, low = 0) { (who.blow ||= []).push([d, k, low]); },
  K: ['leanZ', 'lean', 'twist', 'nod', 'yaw', 'tilt'],
  work(who, p, m, st, dt, cut, U) {
    const S = st.sp ||= { leanZ: [0, 0], lean: [0, 0], twist: [0, 0], nod: [0, 0], yaw: [0, 0], tilt: [0, 0], v: [0, 0, 0], az: [0, 0], ax: [0, 0], dip: [0, 0], j: this.K.map(() => [0, 0]) }, px = [m[12], m[13], m[14]]; let q = { ...p };
    const back = !cut && S.p ? V.sub(px, S.p) : [0, 0, 0], far = V.len(back) > 1.2 * Math.max(1, U); if (cut || far) { for (const k of this.K) { S[k][0] = p[k] || 0; S[k][1] = 0; } S.v = [0, 0, 0]; S.az = [0, 0]; S.ax = [0, 0]; S.dip = [0, 0]; S.p = px; S.yv = 0; if (cut) { S.j.forEach(j => { j[0] = j[1] = 0; }); who.blow = null; } return q; } S.p = px; if (dt < .0005) { /* the same moment, drawn for another view */ if (S.off) for (const c in S.off) q[c] = (q[c] || 0) + S.off[c]; return q; }
    /* speed and pushing in the person's own directions */
    const v = V.mul(back, 1 / dt), fz = V.norm([m[8], 0, m[10]]), fx = V.norm([m[0], 0, m[2]]), k = 1 - Math.exp(-14 * dt), v1 = V.lerp(S.v, v, k), a = V.mul(V.sub(v1, S.v), 1 / dt), old = S.v; S.v = v1; const vy = v[1];
    if (!p.sit && !p.still) {
      const az = clamp(V.dot(a, fz), -26, 26) / U, ax = clamp(V.dot(a, fx), -26, 26) / U; q.leanZ = (q.leanZ || 0) + this.spring(S.az, az * .0085, 13, .6, dt); q.lean = (q.lean || 0) - this.spring(S.ax, ax * .0085, 13, .6, dt); q.nod = (q.nod || 0) - S.az[0] * .5; q.tilt = (q.tilt || 0) + S.ax[0] * .4;
      /* landing: the knees and the back give */ if (S.yv < -2.2 && vy > S.yv * .3) { S.dip[1] -= Math.min(2.6, -S.yv * .24); this.thud(px, -S.yv, U); } S.yv = lerp(S.yv || 0, vy, .6); const dip = this.spring(S.dip, 0, 15, .55, dt); if (Math.abs(dip) > .001) { q.bob = (q.bob || 0) + clamp(dip, -.17, .03); q.leanZ += clamp(-dip, 0, .17) * 1.1; }
    } else S.yv = 0;
    /* the trunk overshoots a little and settles */ if (!p.tight) for (const c of this.K) { const g = q[c] || 0, s = S[c]; this.spring(s, g, 24, .52, dt); q[c] = g + clamp(s[0] - g, -.6, .6) * .42; }
    /* blows run up the back: chest first, then the neck, the head last */
    if (who.blow) { for (const [d, pw, low] of who.blow) { const f = V.dot(d, fz), s = V.dot(d, fx), J = S.j, w = 15 * pw; J[0][1] += f * w * (low ? -.9 : .75); J[1][1] -= s * w * .7; J[2][1] += s * w * .8; J[3][1] += -f * w * 1.35 * (low ? -.6 : 1); J[4][1] += s * w * 1.2; J[5][1] -= s * w * 1.0; } who.blow = null; }
    S.j.forEach((j, i) => { if (j[0] || j[1]) { this.spring(j, 0, i < 3 ? 13 : 16, i < 3 ? .34 : .28, dt); if (Math.abs(j[0]) + Math.abs(j[1]) < 1e-4) j[0] = j[1] = 0; q[this.K[i]] = (q[this.K[i]] || 0) + clamp(j[0], -.75, .75); } });
    S.off = {}; for (const c of ['leanZ', 'lean', 'twist', 'nod', 'yaw', 'tilt', 'bob']) S.off[c] = (q[c] || 0) - (p[c] || 0); return q;
  },
  thud(p, v, U) { if (!this.ground || v < 3) return; const n = Math.min(14, 4 + v * .9 | 0); for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(.5, 1.5) * U; FX.add([p[0] + Math.cos(a) * .1, p[1] + .04, p[2] + Math.sin(a) * .1], [Math.cos(a) * s, rnd(.15, .6), Math.sin(a) * s], { life: rnd(.35, .7), s: .06 * U, s1: .26 * U, c: this.ground, a: .5, d: 3.4, g: .2 }); } },
  /* a foot sets down at speed */
  step(p, v, U) { const s = Math.hypot(v[0], v[2]); if (!this.ground || s < 3.2 * U) return; const n = s > 6 ? 3 : 2; for (let i = 0; i < n; i++) FX.add([p[0] + rnd(-.04, .04), p[1] + .03, p[2] + rnd(-.04, .04)], [-v[0] * rnd(.02, .14) + rnd(-.2, .2), rnd(.25, .7), -v[2] * rnd(.02, .14) + rnd(-.2, .2)], { life: rnd(.3, .55), s: .035 * U, s1: .15 * U, c: this.ground, a: .4, d: 2.6, g: .4 }); },
  /* a blow lands: a burst of short lines, a ring and a puff. d: the way it goes */
  crack(p, d, k = .5, c = '#fff4d6', o = {}) { const n = 6 + k * 12 | 0, e = V.norm(d || [0, 1, 0]); if (o.ring !== 0) FX.add(p, [0, 0, 0], { life: .16 + k * .08, s: .05, s1: .32 + k * .55, c: '#ffffff', a: .75, k: 2, only: o.only }); FX.add(p, [0, 0, 0], { life: .09, s: .22 + k * .3, s1: .06, c, a: .95, i: 1.6, add: 1, only: o.only }); for (let i = 0; i < n; i++) { const r = V.norm([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]), w = V.norm(V.add(V.mul(e, .7), r)), s = rnd(2.4, 6.5) * (.6 + k); FX.add(V.mad(p, w, .06), V.mul(w, s), { life: rnd(.1, .24), s: .013 + k * .008, c: i % 3 ? c : '#ffffff', a: 1, d: 5, st: .035, i: 1.3, only: o.only }); } },
  /* wind off something held: a blade, racket, club or bat. near and far are its two ends now; it shows only when the far end is fast. o.lim: meters a second where it starts */
  blade(who, key, near, far, o = {}) { const b = who.bl0 ||= {}, l = b[key], t = R.time; if (l && l[3] === t) return; b[key] = [...far, t]; if (!l || t - l[3] > .12 || t < l[3]) return; const v = V.dist(l, far) / (t - l[3]); if (v > 60) return; const k = smooth(o.lim ?? 5, (o.lim ?? 5) * 2.4, v), g = who.wg ||= who.id || (Live.uid = (Live.uid || 0) + 1); if (k > 0 || R.gust.has(g + key)) R.sweep(g + key, near, far, k, { life: .2, ...o }); },
  /* wind off a free hand or foot when it is truly fast. w: speed in the body's own space, meters a second */
  whip(who, key, p, r, w, lim, o) { const k = smooth(lim, lim * 2, w); if (k > 0 || R.gust.has(key)) { const g = who.wg ||= who.id || (Live.uid = (Live.uid || 0) + 1), a = V.add(p, [0, -r, 0]), b = V.add(p, [0, r, 0]); R.sweep(g + key, a, b, k * .75, o); } },
};
