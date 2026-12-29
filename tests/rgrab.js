// Measures what happens to two workers when one takes hold of the other
const { open } = require('./pw.js');
(async () => {
  const o = await open({ w: 900, h: 500 }), p = await o.mk();
  const r = await p.evaluate(() => {
    const run = (name, f, opt = {}) => { let out = { name, maxA: 0, maxB: 0, hopA: 0, hopB: 0, drA: 0, drB: 0, far: 0, limb: 0, ev: {} }; const N = 24; let w = { ...out };
      for (let s = 0; s < N; s++) { const q = seeded(s * 7 + 3), W = new RagWorld({ ev: k => { out.ev[k] = (out.ev[k] || 0) + 1; } }); W.box([0, -.5, 0], [30, .5, 30]); const d = .55 + q() * .5, a = q() * TAU, A = new Rag(W, 0, 0, 0, a), B = new Rag(W, Math.sin(a) * d, 0, Math.cos(a) * d, opt.face ? a + PI : q() * TAU); if (opt.koB) { B.ko = 5; B.str = .05; } W.R = [A, B]; if (opt.three) { const C = new Rag(W, Math.sin(a + 1.6) * .8, 0, Math.cos(a + 1.6) * .8, a - 1.5); W.R.push(C); }
        for (let i = 0; i < 20; i++) W.tick(); let thrown = 0; for (let i = 0; i < 60 * (opt.sec || 5); i++) { f(A, B, i / 60, W, q); W.tick(); if (opt.koB && i < 290) B.ko = 3; if (opt.end && i / 60 > opt.end) thrown = 1; const u = A.mv(), v = B.mv(), h = (z) => Math.hypot(z[0], z[2]); if (thrown) continue; out.maxA = Math.max(out.maxA, Math.hypot(...u)); out.maxB = Math.max(out.maxB, Math.hypot(...v)); out.hopA = Math.max(out.hopA, A.P[1]); out.hopB = Math.max(out.hopB, B.P[1]); for (const r of [A, B]) for (let k = 0; k < 16; k++) out.limb = Math.max(out.limb, Math.hypot(r.U[k * 3], r.U[k * 3 + 1], r.U[k * 3 + 2])); }
        out.drA = Math.max(out.drA, Math.hypot(A.P[0], A.P[2])); out.drB = Math.max(out.drB, Math.hypot(B.P[0], B.P[2])); out.rep = (out.rep || 0) + W.repairs; } for (const k in out) if (typeof out[k] === 'number') out[k] = +out[k].toFixed(2); out.ev = Object.entries(out.ev).map(e => e.join(' ')).join(', '); return out; };
    const G = (r, x = 0, z = 0) => { r.inp = { x, z, L: 1, R: 1 }; }, N = (r, x = 0, z = 0) => { r.inp = { x, z }; };
    return [
      run('stand, hold still', (A, B) => { G(A); N(B); }),
      run('both hold each other', (A, B) => { G(A); G(B); }),
      run('hold and push', (A, B, t) => { const f = A.fwd(); G(A, f[0], f[2]); N(B); }),
      run('hold and pull back', (A, B, t) => { const f = A.fwd(); t < .5 ? G(A) : G(A, -f[0], -f[2]); N(B); }),
      run('held one runs away', (A, B, t) => { const f = A.fwd(); G(A); t < .5 ? N(B) : N(B, f[0], f[2]); }),
      run('held one circles', (A, B, t) => { G(A); N(B, Math.sin(t * 3), Math.cos(t * 3)); }),
      run('lift awake', (A, B, t) => { G(A); if (t > .5) A.inp.B = 1; N(B); }),
      run('lift awake, facing', (A, B, t) => { G(A); if (t > .5) A.inp.B = 1; N(B); }, { face: 1 }),
      run('both lift each other', (A, B, t) => { G(A); G(B); if (t > .5) { A.inp.B = 1; B.inp.B = 1; } }, { face: 1 }),
      run('lift limp', (A, B, t) => { G(A); A.inp.B = 1; }, { koB: 1 }),
      run('lift limp and walk', (A, B, t) => { G(A, t > 1.5 ? 1 : 0, 0); A.inp.B = 1; }, { koB: 1 }),
      run('held one mashes', (A, B, t) => { G(A); if (t > .5) A.inp.B = 1; N(B); B.inp.mash = Math.floor(t * 60) % 8 === 0; }),
      run('three in a tangle', (A, B, t, W) => { for (const r of W.R) { G(r); r.inp.B = t > .6 ? 1 : 0; } }, { three: 1 }),
      run('one hand', (A, B, t) => { A.inp = { x: Math.sin(t), z: Math.cos(t), R: 1 }; N(B); }),
    ];
  });
  console.table(r.map(x => ({ what: x.name, 'A m/s': x.maxA, 'B m/s': x.maxB, 'A hip': x.hopA, 'B hip': x.hopB, 'A went': x.drA, 'B went': x.drB, limb: x.limb, rep: x.rep }))); r.forEach(x => console.log(x.name.padEnd(24), x.ev));
  await o.done();
})();
