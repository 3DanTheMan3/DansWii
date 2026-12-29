import re
s=open('/home/claude/parlor/people.js').read()
def r(a,b):
    global s
    assert a in s,a[:100]
    s=s.replace(a,b,1)
# ---- body
a=s.index("  /* everything from the neck down except the hands, as one bending mesh */"); b=s.index("  /* both hands, white, so that skin or a glove")
body=open('/home/claude/sculpt/peop_body.js').read()
body=body[:body.index("  handsM() {")]
def q(x,y,n=1):
    global body
    assert x in body,x[:100]
    body=body.replace(x,y)
q("return [Math.sin(a) * (6.2 + d) * .01, (lerp(T[i], T[i + 1], q - i) + up) * .01, (-1.2 + c * ((c > 0 ? 5.7 : 5.75) + d)) * .01]; },","return [Math.sin(a) * (5.9 + d) * .01, (lerp(T[i], T[i + 1], q - i) + up) * .01, (-.8 + c * (5.5 + d)) * .01]; },")
q("p = Human.part(name)","p = Rig.part(name)"); q(".map(j => [p.P[j * 3] * 100, p.P[j * 3 + 1] * 100, p.P[j * 3 + 2] * 100])",".map(j => [p.P[j * 3], p.P[j * 3 + 1], p.P[j * 3 + 2]])")
q("this.get('~t' +","this.get('~b' +"); q("bd = Human.BODY[l.body]","bd = Rig.BODY[l.body], few = this.lo")
q("{ Human.body(x, y, z, 1); for (const k of Human.tl) Human.w[k] = 0; Human.tl.length = 0; return Human.wa > .3 ? Human.at : -1; }","{ Rig.hold(x, y, z, 1); for (const k of Rig.tl) Rig.w[k] = 0; Rig.tl.length = 0; return Rig.wa > .3 ? Rig.at : -1; }")
q("sl = [13.2, 99, 13.2, 13.2, 99, 3, 99, 99][t], hemL = [99, 27.5, 99, 99, 99, 99][b]","sl = [12.6, 99, 12.6, 12.6, 99, 3, 99, 99][t], hemL = [99, 24.6, 99, 99, 99, 99][b]")
q("return a < sl - 3.4 || a > 47 || sl > 90 && a < 40;","return a < sl - 3.4 || sl > 90 && a < 41;")
q("return y < 27 || Math.abs(x) < 9 && y < 36 && Math.hypot(x, z + 1.2) > 9;","return y < 27 || Math.abs(x) < 9 && y < 36 && Math.hypot(x, z + .8) > 9;"); q("return y < 30 || Math.hypot(x, z + 1.2) > 7.6;","return y < 30 || Math.hypot(x, z + .8) > 7.4;"); q("smooth(4.8, 6.6, Math.hypot(x, z + 1.2))","smooth(4.6, 6.4, Math.hypot(x, z + .8))")
q("col: (i, x, y, z, o) => { const a = arm","col: (x, y, z, o) => { const a = arm"); q("B.part('skin', { kind: 0,","B.part('skin', { lo: few, kind: 0,")
q("B.part(base, { kind: 1,","B.part(base, { lo: few, kind: 1,"); body=body.replace("col: (i, x, y, z,","col: (x, y, z,")
q("B.part('coat', { kind: 1,","B.part('coat', { lo: few, kind: 1,"); q("B.part(bots, { kind:","B.part(bots, { lo: few, kind:"); body=body.replace("B.part('tights', { kind: 2,","B.part('tights', { lo: few, kind: 2,"); q("B.part('shoe' + k, { kind: 'shoe', side: s,","B.part('shoe' + k, { lo: few, kind: 'shoe', k: 1.12, side: s,")
q("if (a > 1.2) return shade(a > 11.4 ? c : lt, o, cl);","if (a > 1.2) return shade(a > 10.9 ? c : lt, o, cl);"); q("if (Math.abs(x) > 11.4 && y < 22)","if (Math.abs(x) > 12.4 && y < 22)"); q("if (t === 2 && a > 11.6)","if (t === 2 && a > 11) return shade(dk, o, cl); if (t === 6 && a > 41.2)")
x=body.index("for (const s of [1, -1]) { const F = Human.rest(1)"); y=body.index("this.shade(C, .05), S_.cloth); } } }",x); body=body[:x]+body[y+len("this.shade(C, .05), S_.cloth); }"):]
q("hide: (x, y) => y > -2.2,","hide: (x, y) => y > -1,")
q("Math.abs(x) > 13.2 && Math.abs(z) < 2.2","Math.abs(x) > 13.4 && Math.abs(z) < 2.2")
q("lerp(38.4, -3.6, i / 22)","lerp(40, -2.4, i / 22)")
q("s * p[0] * .01, p[1] * .01, p[2] * .01]), .0027, .0027, 7","s * p[0] * .0112, p[1] * .0112, p[2] * .0112]), .003, .003, 7"); q("B.geo(L, { toe: 5 + (s < 0 ? 13 : 0) + 9 });","B.geo(L, { toe: Rig.side(s) + Rig.FOO, fine: 1 });")
q("['tee', 'knit', 'tee', 'tee', 'tee', 'tank', 'long', 'knit'][t]","['tee', 'knit', 'tee', 'tee', 'tee', 'tank', 'long', 'knit'][t]")
assert 'Human' not in body, body[body.index('Human')-80:body.index('Human')+80]
s=s[:a]+body+s[b:]
# ---- skin tone helper
r("  look(who) {","  /* skin that is a little redder in its folds than in the open */\n  flesh(S, o) { const a = .42 + .58 * o; return [S[0] * Math.pow(a, .75), S[1] * Math.pow(a, 1.1), S[2] * Math.pow(a, 1.25), S_.skin]; },\n  look(who) {")
# ---- skeleton: ways back from the resting pose
r("[sw] = this.B[l.body]","[sw] = G.BODY[l.body], RS = G.rest(l.body)")
r("const R1 = s > 0, b0 = G.side(s),","const R1 = s > 0, q0 = RS[s], b0 = G.side(s),")
r("const d0 = V.norm(M.dir(T, [s * rest[0], rest[1], 0]))","const d0 = V.norm(M.dir(T, q0.dU))")
r("put(b0 + G.UA, G.frame(a, yu, mixr(X0, Z0, tw * .4), U)); put(b0 + G.UT, fu);","put(b0 + G.UA, M.mul(G.frame(a, yu, mixr(X0, Z0, tw * .4), U), q0.UA)); put(b0 + G.UT, M.mul(fu, q0.UT));")
r("put(b0 + G.ELB, M.t(G.frame(e, ym, V.cross(ym, zu), U), 0, -.235, 0));","put(b0 + G.ELB, M.mul(G.frame(e, ym, V.cross(ym, zu), U), q0.ELB));")
r("put(b0 + G.FA, M.t(G.frame(e, yf, mixr(xf, zf, pr * .18), U), 0, -.235, 0)); put(b0 + G.FT, M.t(G.frame(e, yf, mixr(xf, zf, pr * .72), U), 0, -.235, 0));","put(b0 + G.FA, M.mul(G.frame(e, yf, mixr(xf, zf, pr * .18), U), q0.FA)); put(b0 + G.FT, M.mul(G.frame(e, yf, mixr(xf, zf, pr * .72), U), q0.FT));")
x=s.index("put(b0 + G.TH, th);"); y=s.index("      if (V.dist(kn[1], fw) > .02 * U)")
s=s[:x]+"put(b0 + G.TH, M.mul(th, q0.TH)); put(b0 + G.KNE, M.mul(G.frame(kn[0], yk, xk, U), q0.KNE)); put(b0 + G.SHI, M.mul(G.frame(kn[0], ys, xk, U), q0.SHI));\n"+s[y:]
r("{ /* the last bit of the arm goes with the hand, in the arm's own space */ } ","")
r(", rest = V.norm([.05, -1, 0]);",";")
s=re.sub(r"  B: \[\[\.92, \.9, \.9, \.88\].*?\n","",s)
r("a * (.86 + .14 * h.A[i]), S_.plastic, 0, 0)","a * (.86 + .14 * h.A[i]), S_.skin, 0, 0)")
# ---- head: one smooth skin with nose and ears
a=s.index("  head(l) {\n"); b=s.index("  /* eyes, lids for blinking, brows and three mouths")
s=s[:a]+r'''  head(l) {
    return this.get('~h' + [l.skin, l.face, l.nose, l.mark, l.beard === 1 ? 'b' + l.hc : '', l.hair === 13 ? 1 : 0].join('.'), () => {
      const H = new HeadShape(l), S = col(SKINS[l.skin]), pale = l.skin < 4, rosy = mixC(SKINS[l.skin], pale ? '#ff7d6a' : '#c2503c', .5), warm = mixC(SKINS[l.skin], pale ? '#f2a48c' : '#8a3f2a', .35), sh = mixC(SKINS[l.skin], HAIRC[l.hc], .5), g = new Geo(), I = M.id(), gs = (x, y, a, b) => Math.exp(-((x / a) ** 2) - ((y / b) ** 2));
      const [nx, ny, nz] = [[.0125, .0115, .0165], [.0112, .0185, .0185], [.0205, .0128, .017], [.0152, .0142, .0225]][l.nose], n0 = -.016 + (l.nose === 1 ? .004 : 0);
      /* the face is modeled into the one skin: a nose with a bridge, soft cheeks, a chin, shallow hollows for the eyes */
      const skin = d => { const p = H.at(d), x = p[0], y = p[1], ax = Math.abs(x); if (p[2] > 0) { const f = smooth(0, .05, p[2]), e = ((x / nx) ** 2 + ((y - n0) / ny) ** 2), nose = nz * 1.12 * Math.exp(-Math.pow(e, 1.25) * .8) + .0032 * gs(x, y - n0 - .024, .0085, .022); p[2] += f * (nose - .0032 * gs(ax - .042, y - .02, .02, .02) + .0022 * gs(ax - .056, y + .034, .024, .02) + .0022 * gs(x, y + .104, .026, .014) - .0012 * gs(x, y + .082, .03, .01) + .0012 * gs(ax - .04, y - .052, .026, .009)); p[1] += f * nose * (l.nose === 3 ? .1 : l.nose === 1 ? -.08 : 0); } return p; };
      g.add(Prim.surf(76, 58, (u, v) => { const t = u * 2 - 1, a = PI * Math.sign(t) * Math.pow(Math.abs(t), 1.35), w = v * 2 - 1, b = PI * (.5 + .5 * (w * .72 + .28 * w * w * w)) + .1 * Math.sin(v * PI); return skin([Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]); }, false, true), null, (x, y, z) => {
        let c = S; const ax = Math.abs(x), fr = smooth(.03, .07, z); c = mixC(c, rosy, fr * ((l.mark === 2 ? .85 * smooth(.026, .01, Math.hypot(ax - .066, (y + .034) * 1.1)) : .26 * gs(ax - .064, y + .034, .024, .02)) + .3 * gs(x, y - n0, nx * 1.2, ny * 1.2) + .08 * gs(x, y + .106, .03, .014))); if (l.beard === 1 && z > -.02) c = mixC(c, sh, .6 * smooth(-.03, -.06, y)); const under = smooth(-.075, -.13, y) * .16 + .1 * gs(ax - .042, y - .03, .02, .014) * fr; return [c[0] * (1 - under * .7), c[1] * (1 - under), c[2] * (1 - under)]; }, S_.skin);
      /* ears with a rim, a fold and a lobe */ { const E = Rig.part('ear'), k = 1.08, T = this.lo ? E.L : E.T; for (const s of [-1, 1]) { const m = M.ry(M.t(I, s * (H.f[1] * .985 + .0012), -.006, -.006), s * -.12), at = g.n; for (let i = 0; i < E.n; i++) { const p = M.pt(m, [s * E.P[i * 3] * .01 * k, E.P[i * 3 + 1] * .01 * k, E.P[i * 3 + 2] * .01 * k]), n = V.norm(M.dir(m, [s * E.N[i * 3], E.N[i * 3 + 1], E.N[i * 3 + 2]])), o = E.A[i], c = this.flesh(mixC(S, warm, .25 + .6 * smooth(.9, .4, o)), o); g.v.push(...p, ...n, c[0], c[1], c[2], S_.skin, 0, 0); } for (let i = 0; i < T.length; i += 3) s > 0 ? g.ix.push(T[i] + at, T[i + 1] + at, T[i + 2] + at) : g.ix.push(T[i] + at, T[i + 2] + at, T[i + 1] + at); g.n += E.n; } }
      if (l.mark === 1) { const fc = mixC(S, '#8a4524', .6), q = seeded(4); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = s * lerp(.034, .078, q()), y = lerp(-.046, -.012, q()), f = H.front(x, y), n = V.norm(f); g.add(Prim.sphere(1, 7, 5), M.s(M.basis(V.norm(V.cross([0, 1, 0], n)), [0, 1, 0], n, V.mad(f, n, .0008)), lerp(.0016, .0028, q()), lerp(.0016, .0028, q()), .0009), fc, S_.skin); } }
      return g.mesh();
    });
  },
'''+s[b:]
# ---- hair with strands you can see
r("const g = new Geo(), H = new HeadShape({ ...l, nose: 0, lips: 0 }), C = HAIRC[l.hc], D","/* grooves that run from the crown, fine and coarse together */ const nx = (a, f, p) => Math.sin(a * f + p + 1.7 * Math.sin(a * f * .37 + p * 2)), gro = d => { const q = V.norm([d[0], d[1] * .388 + d[2] * .922, d[2] * .388 * 0 - d[1] * .922 * 0 + d[2]]), a = Math.atan2(d[0], d[2] * .922 + d[1] * .388); return 1 + .085 * nx(a, 13, .4) + .06 * nx(a, 29, 2.1) + .04 * nx(a, 58, 4.4); }; const g = new Geo(), H = new HeadShape({ ...l, nose: 0, lips: 0 }), C = HAIRC[l.hc], D")
r("const cap = (th, o = {}) => g.add(Prim.surf(46, 30,","const cap = (th, o = {}) => g.add(Prim.surf(104, 44,")
r("* (1 + (o.lump || 0) * Math.sin(a * 7 + b * 3) * Math.sin(b * 8)); return","* (1 + (o.lump || 0) * Math.sin(a * 7 + b * 3) * Math.sin(b * 8)) * lerp(1, gro(d), smooth(.97, .8, d[1] * .92 - d[2] * .38)); return")
r("g.add(Prim.surf(44, 14, (u, v) => { const a = lerp(aa, TAU - aa, u), y = lerp(.05,","g.add(Prim.surf(120, 16, (u, v) => { const a = lerp(aa, TAU - aa, u), y = lerp(.05,")
r("rr = th * ed + flare * v * v","rr = th * ed * (1 + .1 * nx(a, 13, .4) + .08 * nx(a, 31, 1.1) + .05 * nx(a, 64, 3.3)) + flare * v * v")
r("g.add(Prim.surf(60, 40, (u, v) => { const a = u * TAU, b = v * PI, d = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], k = smooth(-.02, .13, H.line(d, o.up || 0))","g.add(Prim.surf(100, 46, (u, v) => { const a = u * TAU, b = v * PI, d = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], k = smooth(-.02, .13, H.line(d, o.up || 0))")
r("return V.add(V.mad(p, V.norm(p), .0036 * Math.pow(k, .5)), V.mul(e, w)); }","return V.add(V.mad(p, V.norm(p), .0036 * Math.pow(k, .5)), V.mul(e, w * lerp(1, gro(d), .8 * smooth(.99, .85, d[1])))); }")
open('/home/claude/parlor/people.js','w').write(s)
i=open('/home/claude/parlor/index.html').read()
if 'wardrobe.js' not in i: i=i.replace('<script src="rig.js"></script>','<script src="wardrobe.js"></script>\n<script src="rig.js"></script>'); open('/home/claude/parlor/index.html','w').write(i)
