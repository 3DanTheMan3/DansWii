'use strict';
/* Playing together, each on their own screen.
   Both devices run the whole game. They start from the same seed and are fed the same buttons in the same order, 60 moments a second, so they
   stay identical without ever sending a picture. One of them, the host, decides which buttons count in which moment and passes that list on.
   Only presses travel, a few kilobytes a second, so it works over mobile data too, and everybody sees the full picture from their own place. */

/* ---------- a game in a bottle: chance and timers that come out the same everywhere ---------- */
const Sim = {
  busy: 0, time: 0, T: [], id: 1e9, rng: Math.random, real: { r: Math.random, s: window.setTimeout, c: window.clearTimeout },
  n: 0, start(seed) { const q = seeded(seed); this.n = 0; this.rng = () => { this.n++; return q(); }; this.time = 0; this.T = []; this.id = 1e9; },
  /* everything inside f belongs to the game */
  run(f) {
    if (this.busy) return f(); const M0 = Math.random, s0 = window.setTimeout, t0 = R.time; this.busy = 1; Math.random = this.rng; window.setTimeout = this.later; R.time = this.time;
    try { return f(); } finally { this.busy = 0; Math.random = M0; window.setTimeout = s0; R.time = t0; }
  },
  /* sound, sparks and notes do not belong to it: they may differ from one device to the next */
  out(f) { if (!this.busy) return f(); const M0 = Math.random, s0 = window.setTimeout; this.busy = 0; Math.random = this.real.r; window.setTimeout = this.real.s; try { return f(); } finally { this.busy = 1; Math.random = M0; window.setTimeout = s0; } },
  later: (f, ms = 0, ...a) => { Sim.T.push({ id: ++Sim.id, at: Sim.time + ms / 1000, f: () => f(...a) }); return Sim.id; },
  timers() { if (!this.T.length) return; const L = this.T.filter(q => q.at <= this.time + 1e-9); if (!L.length) return; this.T = this.T.filter(q => !L.includes(q)); L.sort((a, b) => a.at - b.at || a.id - b.id); for (const q of L) q.f(); },
  stop() { for (const q of this.T) this.real.s.call(window, q.f, Math.max(0, (q.at - this.time) * 1000)); this.T = []; },
};
window.clearTimeout = id => { if (id > 1e9) { const n = Sim.T.length; Sim.T = Sim.T.filter(q => q.id !== id); if (Sim.T.length < n) return; } return Sim.real.c.call(window, id); };
for (const O of [AU, FX, Face, Eggs, Live]) for (const k of Object.keys(O)) { const d = Object.getOwnPropertyDescriptor(O, k), f = d.value; if (typeof f !== 'function') continue; O[k] = function (...a) { if (!Sim.busy) return f.apply(this, a); return Sim.out(() => f.apply(this, a)); }; }
for (const k of ['toast', 'badge', 'award', 'bq', 'results']) { const f = UI[k]; UI[k] = function (...a) { return Sim.out(() => f.apply(this, a)); }; }

const Net = {
  on: false, host: true, me: 0, f: 0, pads: [], out: [], ptr: null, TICK: 1 / 60,
  /* one moment of the game: first the buttons, then two steps */
  tick(ev) {
    for (const e of ev || []) this.event(e); Sim.time += this.TICK;
    Sim.run(() => { Sim.timers(); for (let k = 0; k < 2 && UI.scr === 'game' && UI.game; k++) try { UI.game.step(STEP); } catch (e) { UI.oops(e); } }); this.f++;
  },
  /* a button drawn by a game. At home it simply works. Together, the press goes round to everybody and happens in the same moment for all. h: whose button it is, null for anyone's */
  acts: new Map(),
  tap(h, key, f) { if (!this.on) return e => { e.stopPropagation(); f(); }; this.acts.set(key, { f, h: h ? h.pad : null }); return e => { e.stopPropagation(); if (h && h.pad !== Local.pad) return; /* the answer takes a moment to come back, so a second tap on Ready would undo the first */ if (/^r\d|^skip/.test(key)) { const t = performance.now(); if (this.tk === key && t - this.tt < 1500) return; this.tk = key; this.tt = t; e.currentTarget?.classList.add('sent'); } this.act(key); }; },
  act(a, v) { this.out.push(v === undefined ? { a } : { a, v }); },
  /* the same as pressing a button of the controller */
  key(k) { Local.ctl.press(k, 1); Local.ctl.press(k, 0); },
  /* what a player or this device chose last time. Together, everyone's own choice came along with their card, and progress is the host's */
  own(pad, k) { return this.on ? pad?.card?.dv?.[k] : Store.dev[k]; }, dev(k) { return this.on ? this.d.hd?.[k] : Store.dev[k]; },
  keys(p) { return this.on ? !!p.card?.kb && !p.mo : p.kind === 'local' && !Local.usedTouch; },
  /* does this player play with thumbs on glass? their own device knows, and says so when the match starts */
  thumbs(p) { return this.on ? !p.card?.kb : p.kind === 'local' && document.body.classList.contains('touch'); },
  all() { return [...new Set([Local.pad, ...this.pads, ...Room.pads.values()])]; },
  /* d: { id, O, seed, pl: [cards], me } */
  begin(d) {
    d = { ...d, hd: JSON.parse(JSON.stringify(d.hd || {})) }; this.on = true; this.f = 0; this.acts.clear(); this.out = []; this.ptr = null; this.me = d.me; this.d = d; this.pads = d.pl.map((c, i) => { let p; if (i === d.me) p = Local.pad; else p = d.pads?.[i] || new Pad('n' + i, 'net', {}); p.who({ name: c.n, color: c.c, emoji: c.e, look: c.l, hand: c.h }); p.card = c; p.acc = c.i; p.kit = cleanKit(c.kt); p.mo = c.mo ? 1 : 0; p.live = true; p.ready = true; p.feed(ZERO()); p.flush(); return p; }); Sim.start(d.seed); UI.tutNext = d.id; UI.play(d.id, d.O);
  },
  /* what the others need to know about this player before a game starts */
  card() { const m = Store.me, d = Store.dev; Gear.sync(m); return { i: m.id, n: m.name, c: m.color, e: m.emoji, l: m.look, h: m.hand === 'L' ? 'L' : 'R', kt: cleanKit(m.kit), mo: Motion.on ? 1 : 0, kb: Local.usedTouch ? 0 : 1, os: 1, tu: { a: { ...TU.own.a }, n: TU.own.n | 0, w: Eggs.has('wonton') ? 1 : 0, g: Eggs.has('gracie') ? 1 : 0 }, dv: { ball: d.ball | 0, fsty: d.fsty | 0, tbk: d.tbk || '', ldt: d.ldt0 || null } }; },
  /* progress and unlocks that shape a game: the host's count for everybody */
house(P = []) { const d = Store.dev, tu = this.card().tu, o = { bxc: d.bxc | 0, tu }; /* what anybody has found is open for all */ for (const p of P) { const t = p.xc?.tu; if (!t) continue; tu.n = Math.max(tu.n, t.n); for (const k in t.a) tu.a[k] ||= 1; tu.w |= t.w; tu.g |= t.g; } for (let i = 0; i < 10; i++) o['pz' + i] = d['pz' + i] | 0; return o; },
  end() { if (!this.on) return; this.on = false; Sim.stop(); for (const p of this.pads) { p.card = null; } this.pads = []; },
};
const ZERO = () => ({ b: 0, k: BTN.map(() => 0).join('.'), t: 0, w: '0,0,0,0,0,0', j: [0, 0], q: [0, 0], m: 0, p: [500, 500, 0] });

/* ---------- two or more devices, one game ---------- */
const NVER = (() => { let h = 7; for (const s of document.querySelectorAll('script[src]')) for (const c of s.getAttribute('src')) h = h * 31 + c.charCodeAt(0) | 0; return (h >>> 0).toString(36); })();
Object.assign(Net, {
  /* party: whose room this device has joined. folk: the others in it. L: the line to the host. d: the game being played. log: every moment of it so far, kept by the host */
  party: null, folk: [], L: null, log: [], names: [], seq: 0, seat: 0, vid: 0, q: [], qn: 0, buf: [], bi: 0, jit: 2, stall: 0,
  can: () => !inClaude() && (typeof WebSocket !== 'undefined'), ok(s) { if (s.nv === NVER) return true; if (!(this.old ||= new Set()).has(s.s)) { this.old.add(s.s); UI.toast(`${cleanName(s.n || 'Your friend')} needs to reload the site to play along`); } return false; },
  os() { return [...Room.pads.values()].filter(p => p.os && p.live); },
  /* building and typing in codes happen on one screen, so they are not offered while a friend is on another */
  fits(id, m) { return !this.with() || !({ traps: ['make', 'code'], puzzle: ['build'] }[id] || []).includes(m); },
  /* whose card belongs on this screen? A friend with a screen of their own has theirs over there. And who is everybody still waiting for? */
  here(h) { return !this.on || h.pad === Local.pad || h.pad.kind === 'phone' && !h.pad.os; },
  still(L, h) { const W = L.filter(q => q !== h && !q.rdy && q.pad.live).map(q => q.name); return W.length > 2 ? 'the others' : W.join(' and '); },
  /* is somebody with their own screen here? */ with() { return !!this.party || UI.mode === 'screen' && this.os().some(p => p.ready); },
  busy() { return this.on || !!this.tail; }, holds(q) { return this.on && this.host && this.pads.includes(q); }, hears(p) { return !this.on || !p || p === Local.pad; },
  /* ---- numbers on the way: only what changed ---- */
  KEYS: ['b', 'k', 't', 'w', 'jx', 'jy', 'qx', 'qy', 'm', 'px', 'py', 'ptr'],
  flat(m, B, ptr) { const k = String(m.k || '').split('.').map(v => (v | 0) & 63), w = String(m.w || '0,0,0,0,0,0').split(','); if (!B.k) { B.k = k; B.w = w[0] | 0; B.q = [m.q?.[0] | 0, m.q?.[1] | 0]; } const p = ptr || [500, 500, 0]; w[0] = (w[0] | 0) - B.w & 255; return [m.b | 0, k.map((v, i) => v - (B.k[i] | 0) & 63).join('.'), m.t | 0, w.join(','), m.j?.[0] | 0, m.j?.[1] | 0, (m.q?.[0] | 0) - B.q[0] & 65535, (m.q?.[1] | 0) - B.q[1] & 65535, m.m ? 1 : 0, p[0] | 0, p[1] | 0, p[2] ? 1 : 0]; },
  okm: a => Array.isArray(a) && a.length === 12 && a.every((v, i) => i === 1 || i === 3 ? typeof v === 'string' && v.length < 70 && /^[\d.,\-e]*$/.test(v) : Number.isInteger(v)),
  diff(i, a) { const l = this.last[i]; let m = 0; const v = []; a.forEach((x, k) => { if (x !== l[k]) { m |= 1 << k; v.push(x); l[k] = x; } }); return m ? [i, m, ...v] : null; },
  /* one event of a moment: [who, what changed, values], [who, 'a', button, value], [who, 'l', here or not], ['f'] everybody lets go */
  event(e) {
    if (e[0] === 'c') { if (!this.host && e[1] !== this.sum() && !this.dr) { this.dr = 1; console.warn('out of step at', this.f); this.send('d'); } return; } if (e[0] === 'f') { this.pads.forEach((p, i) => { p.feed(this.obj(this.cur[i])); p.flush(); }); return; } const i = e[0], p = this.pads[i]; if (!p) return;
    if (e[1] === 'a') return void Sim.run(() => { if (p === Local.pad && this.tk === String(e[2])) this.tk = ''; const f = this.acts.get(String(e[2])); if (!f) console.warn('unknown button', this.d?.id, e[2]); else if (f.h === null || f.h === p) f.f(e[3], p); }); if (e[1] === 'l') { p.live = !!e[2]; return; }
    if (typeof e[1] === 'object') { p.feed(e[1]); return; } const c = this.cur[i]; let n = 2; for (let k = 0; k < 12; k++) if (e[1] & 1 << k) c[k] = e[n++]; p.feed(this.obj(c));
  },
  obj: c => ({ b: c[0], k: c[1], t: c[2], w: c[3], j: [c[4], c[5]], q: [c[6], c[7]], m: c[8], p: [c[9], c[10], c[11]] }), zero: () => [0, BTN.map(() => 0).join('.'), 0, '0,0,0,0,0,0', 0, 0, 0, 0, 0, 500, 500, 0],
  /* a fingerprint of the match, to notice if two devices ever disagree */
  sum() { const g = UI.game; if (!g || UI.scr !== 'game') return 0; let s = Sim.n + '|' + g.st; for (const k of ['P', 'R', 'F', 'A', 'M', 'C', 'pl']) if (Array.isArray(g[k])) for (const o of g[k]) if (o && typeof o === 'object') for (const q of k === 'F' ? ['hp', 'score'] : ['x', 'y', 'z', 'hp', 'score', 'pts']) if (typeof o[q] === 'number') s += ',' + o[q]; /* what everyone has picked before the start */ for (const p of g.humans || g.hum || []) if (p) s += '|' + [p.rdy ? 1 : 0, p.kr, p.sty, Array.isArray(p.g) ? p.g.join('.') : '', p.a?.ok ? 1 : 0, Array.isArray(p.a?.W) ? p.a.W.join('.') : '', p.ok ? 1 : 0]; let h = 7; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; },
  /* a long run without any change is one number */
  pack(L, a, b, max = 7000) { const o = []; let n = 0, s = 0, i = a; for (; i < b && s < max; i++) { const e = L[i]; if (!e) { n++; continue; } if (n) { o.push(n); n = 0; } o.push(e); s += JSON.stringify(e).length; } if (n) o.push(n); return o; },

  /* ---- the host ---- */
  /* options from another device are only taken if this game knows them */
  opts(id, O) { const g = GAMES[id], c = { ...UI.optsFor(id) }, q = g.quick || {}; for (const k in O || {}) { const v = O[k], o = g.opts.find(o => o.id === k); if (k === 'mode' ? g.modes.some(m => m.id === v) : o ? o.values.some(x => x[0] === v) || q[k] === v || ['string', 'number'].includes(typeof v) && String(v).length < 16 : k in q && q[k] === v) c[k] = v; } return c; },
  launch(id, O) {
    if (!this.fits(id, O?.mode)) return UI.toast(`${GAMES[id].modes.find(m => m.id === O.mode).name} works on one screen. Pick another mode to play together`);
    if (this.party) { if (this.h?.gm && !this.on) return UI.toast(`${this.party.n} is in the middle of a game`); this.send('p', { id, O }); UI.toast(`Starting ${GAMES[id].name} for everyone`); return; }
    if (this.on) { this.on = false; Sim.stop(); } this.tail = null; const P = UI.players(), one = P.indexOf(Local.pad), pl = P.map(p => p === Local.pad ? { ...this.card(), s: 'host' } : { ...(p.os ? p.xc : {}), i: p.acc, n: p.name, c: p.color, e: p.emoji, l: p.look, h: p.hand, kt: p.kit, s: p.id, os: p.os ? 1 : 0, mo: p.os ? p.xc?.mo ? 1 : 0 : p.mo ? 1 : 0, kb: p.os ? p.xc?.kb ? 1 : 0 : 0 });
    const d = JSON.parse(JSON.stringify({ g: this.seq = this.seq % 9e5 + 1 + (Math.random() * 90 | 0), id, O, seed: Math.random() * 4e9 >>> 0, pl, hd: this.house(P) })); this.names = pl.map(p => ({ i: p.i, n: p.n, c: p.c, e: p.e })); this.log = []; this.wt = 0; this.go = 0; this.flushq = 0; for (const p of P) { p.ak = 0; p.gs = 0; p.acts = []; p.gone = 0; p.nm = null; p.raw = null; p.nb = {}; }
    this.host = true; Sim.real.s.call(window, () => { this.begin({ ...d, me: one, pads: P }); this.wide = d; }, 0);
  },
  /* the big description goes round until everybody has it, then only its number */
  word() {
    /* what is not there any more has to be said, a message only adds to the last one */ const o = { nv: NVER, gm: UI.playing ? UI.last5 : 0, ng: 0, fr: 0, pz: 0, vt: 0 }, O = [...Room.pads.values()].filter(p => p.os); if (!O.length) return o; o.cq = Object.fromEntries(O.map(p => [p.id, p.qk || 0]));
    const V = UI.voting; if (V) o.vt = V.c; if (this.host && (this.on || this.tail)) { const g = this.d.g, L = O.filter(p => this.pads0.includes(p) && !p.gone && !p.left); o.ng = L.some(p => p.gs !== g) ? this.wide || { g } : { g }; const R = L.filter(p => p.gs === g); if (R.length) { /* whoever is far behind gets their own turn, so that nobody else has to wait */ const mn = Math.min(...R.map(p => p.ak)), N = R.filter(p => this.log.length - p.ak < 240), a = N.length && N.length < R.length && (this.alt ^= 1) ? Math.min(...N.map(p => p.ak)) : mn; o.fr = [g, a, this.pack(this.log, a, this.log.length, o.ng.id ? 3000 : 7000)]; if (this.tail && R.every(p => p.ak >= this.log.length)) this.tail = null; } if (this.tail && performance.now() > this.tail) this.tail = null; if (this.on && UI.paused) o.pz = this.pzBy || Store.me.name; }
    return o;
  },
  /* a message from somebody on their own screen */
  from(q, s) {
    if (s.x && typeof s.x === 'object' && s.x !== q.x0) { q.x0 = s.x; const d = s.x.dv || {}, L = d.ldt && typeof d.ldt === 'object' ? { m: String(d.ldt.m), s: String(d.ldt.s), g: String(d.ldt.g) } : null, t = s.x.tu || {}; q.xc = { mo: s.x.mo ? 1 : 0, kb: s.x.kb ? 1 : 0, dv: { ball: clamp(d.ball | 0, 0, 3), fsty: d.fsty & 7, tbk: Number.isInteger(d.tbk) ? d.tbk : '', ldt: L }, tu: { n: clamp(t.n | 0, 0, 999), a: Object.fromEntries(Object.keys(t.a || {}).slice(0, 40).filter(k => /^\d{1,2}$/.test(k)).map(k => [k, 1])), w: t.w ? 1 : 0, g: t.g ? 1 : 0 } }; }
    if (q.gs !== (s.gs | 0)) { q.gs = s.gs | 0; q.ak = 0; } if (Number.isInteger(s.ak) && s.ak > (q.ak || 0) && s.ak <= this.log.length) q.ak = s.ak; if (this.okm(s.m)) q.nm = s.m;
    if (Array.isArray(s.q)) for (const [n, k, v, g] of s.q.slice(0, 24)) { if (!(n > (q.qk || 0))) continue; q.qk = n; this.ask(q, k, v, g); }
  },
  ask(q, k, v, g) {
    if (k === 'a') { if (this.on && g === this.d.g && q.acts && q.acts.length < 20 && v && /^[\w.]{1,16}$/.test(String(v.a)) && (v.v === undefined || Number.isInteger(v.v))) q.acts.push(v); return; }
    if (k === 'p') { const id = String(v?.id || ''); if (!GAMES[id]) return; if (UI.playing && !(this.on && g === this.d.g)) return; UI.shut(); UI.toast(`${q.name} picked ${GAMES[id].name}`); this.launch(id, this.opts(id, v.O)); return; }
    if (k === 'v') { if (UI.voting) UI.cast(q, v | 0); return; } if (!this.on || g !== this.d.g) return; if (k === 'z') { if (!UI.paused) { this.pzBy = q.name; this.p0(q.name); } } else if (k === 'r') { if (UI.paused) UI.resume(); } else if (k === 'd') { /* it should never happen. If it does, once more from the start is fairer than two different matches */ if ((this.drn = (this.drn || 0) + 1) > 2) return; UI.toast('The screens got out of step, so this game starts again'); this.launch(this.d.id, this.d.O); } else if (k === 'b') { q.left = 1; q.gone = 1; UI.toast(`${q.name} left the game. The computer takes over`); }
  },
  late() { return this.pads.filter(p => p.os && !p.gone && p.gs !== this.d.g); },
  runHost(dt) {
    if (!this.go) { const L = this.late(); if (L.length && (this.wt += dt) < 20) return this.note(L.length === 1 ? `Getting ${L[0].name} ready` : 'Getting everyone ready'); this.go = 1; for (const p of L) { p.gone = 1; } this.note(''); }
    if (Math.abs(dt - this.TICK) < .004) dt = this.TICK; this.acc = (this.acc || 0) + dt; let n = 0; while (this.on && this.acc > this.TICK - 1e-4 && n++ < 5) { this.acc -= this.TICK; this.moment(); } if (n > 5) this.acc = 0;
  },
  moment() {
    const ev = []; this.pads.forEach((p, i) => { let a = null; if (i === this.me) a = this.mine && this.flat(this.mine, this.base, this.ptr); else if (p.os) a = p.nm; else if (p.raw) a = this.flat(p.raw, p.nb ||= {}); const e = a && this.diff(i, a); if (e) ev.push(e); if (i !== this.me && !!p.live !== !p.gone) ev.push([i, 'l', p.gone ? 0 : 1]); for (const c of i === this.me ? this.out.splice(0) : p.acts?.splice(0) || []) ev.push([i, 'a', c.a, ...(c.v === undefined ? [] : [c.v])]); });
    if (this.flushq) { this.flushq = 0; ev.push(['f']); } if (this.f % 120 === 119) ev.unshift(['c', this.sum()]); this.log.push(ev.length ? ev : 0); this.tick(ev);
  },

  /* ---- everybody else ---- */
  join(code, n) {
    code = cleanCode(code); if (code.length !== 5) return; if (!this.can()) return Phone.open(code);
    UI.need(() => {
      UI.shut(); if (UI.playing) UI.quit(); if (UI.mode === 'phone') Phone.leave(); if (TV.on) TV.stop(); this.drop(); Room.link?.close(); Room.link = null; Room.pads.clear(); Room.code = ''; this.host = false; this.code = code; let s = ''; try { s = sessionStorage.getItem('parlor.sid') || ''; if (!s) sessionStorage.setItem('parlor.sid', s = uid(6)); } catch (e) { } this.sid = s || uid(6);
      const L = this.L = makeLink(code, 'pad'); L.onstatus = (s, w) => { if (this.L !== L) return; if (s === 'none') this.lost('The connection service did not answer. Check the internet and try again.'); }; L.onpeers = m => this.L === L && this.hear(m); this.q = []; this.gs = 0; this.ak = 0; this.t0 = performance.now(); this.at = 0; L.set(this.full()); L.open(); UI.localOn = true; UI.home(); this.looking(n);
    });
  },
  looking(n) { this.lk = n || ''; UI.sheet('nj', n ? `Joining ${n}` : 'Joining your friend', [el('div.dots', el('i'), el('i'), el('i')), el('p', 'Connecting your two devices. You will both see the game on your own screen.'), el('button.btn', { 'data-f': 'main', onclick: () => this.leave() }, 'Cancel')], () => this.leave()); },
  lost(t) { const c = this.code, n = this.party?.n || this.lk; this.leave(1); UI.sheet('nj', n ? `Can’t reach ${n}` : 'Nobody there', [el('p', t), el('div.btnrow', el('button.btn.pri', { 'data-f': 'main', onclick: () => this.join(c, n) }, 'Try again'), el('button.btn', { 'data-f': 1, onclick: () => UI.shut() }, 'Close'))]); },
  full() { const a = Store.me, x = this.card(); return { r: 'pad', v: 1, nv: NVER, os: 1, s: this.sid, i: a.id, n: a.name, c: a.color, e: a.emoji, l: a.look, h: a.hand === 'L' ? 'L' : 'R', kt: kitStr(cleanKit(a.kit)), rd: 1, x: { mo: x.mo, kb: x.kb, dv: x.dv, tu: x.tu } }; },
  lite: { n: undefined, c: undefined, e: undefined, l: undefined, h: undefined, kt: undefined, x: undefined },
  drop() { const L = this.L; this.L = null; this.party = null; this.folk = []; this.h = null; this.buf = []; L?.close(); this.note(''); },
  leave(quiet) { const n = this.party?.n; if (this.on) UI.quit(); this.drop(); this.host = true; UI.shut(); Room.open(); if (UI.mode === 'screen' && UI.scr !== 'start') UI.home(); if (!quiet && n) UI.toast(`You left ${n}’s room`); },
  send(k, v) { this.q.push([++this.qn, k, v ?? 0, this.d?.g || 0]); if (this.q.length > 20) this.q.shift(); this.fresh = 1; },
  hear(m) {
    let h = null; for (const p of m.values()) if (p.st.r === 'host' && p.st.c === this.code) h = p.st; if (!h) return; const now = performance.now(); if (h.bl) return this.lost('You can’t join that room.');
    if (h.nv !== NVER) { if (this.nvw) return; this.nvw = 1; const old = h.nv === undefined; this.leave(1); UI.sheet('nj', 'One of you has an older version', [el('p', old ? 'Ask your friend to close the site and open it again, then invite you once more.' : 'Close the site and open it again on both devices, then join once more.'), el('button.btn.pri', { 'data-f': 'main', onclick: () => location.reload() }, 'Reload here')]); this.nvw = 0; return; }
    this.h = h; this.at = now; const n = cleanName(h.hn); if (!this.party) { this.party = { n, code: this.code }; if ($('#sheet.nj')) UI.shut(); AU.play('join'); buzz(20); UI.toast(`You’re with ${n}. Pick a game, or wait for ${n} to pick`, null, null, 'friends'); UI.roomChip(); } this.party.n = n;
    const k = h.cq?.[this.sid] | 0; if (this.q.length) this.q = this.q.filter(q => q[0] > k);
    if (Array.isArray(h.pl) && !h.ng) { const j = JSON.stringify(h.pl); if (j !== this.plj) { this.plj = j; this.folk = h.pl.filter(p => p && p.i !== Store.me.id).slice(0, 7).map((p, i) => { const q = new Pad('f' + i, 'net', { name: p.n, color: p.c, emoji: p.e, look: p.l }); q.acc = String(p.i).slice(0, 24); q.ready = true; Friends.met({ i: q.acc, n: q.name, c: q.color, e: q.emoji, l: q.look }); return q; }); UI.roomChip(); } }
    /* a game */ const g = h.ng; if (g && g.g !== this.gs) { if (g.id && GAMES[g.id]) { const me = g.pl.findIndex(p => p.s === this.sid); if (me < 0) { if (this.wn !== g.g) { this.wn = g.g; UI.toast(`${n} is playing ${GAMES[g.id].name}. You’ll join the next one`); } } else if (g.g !== this.dead) this.follow(g, me); } }
    if (this.on && h.fr?.[0] === this.d.g) this.take(h.fr[1], h.fr[2]); /* nothing more will come. What has arrived is still played, since the very last moment may be the one that ends the match */ if (this.on && !g) { if (this.have > this.bi && UI.scr === 'game' && !UI.paused) this.ebb = 1; else this.bye(); }
    if (this.on && UI.scr === 'game') { if (h.pz && !UI.paused) { this.wz = 1; this.p0(String(h.pz).slice(0, 14)); } else if (!h.pz && UI.paused && this.wz) { this.wz = 0; this.r0(); } }
    /* Party Mix: everybody has a say in what comes next */ if (h.vt && !this.vt && !UI.playing) { this.vt = 1; UI.sheet('vt', 'What next?', [el('div.votes', h.vt.filter(i => GAMES[i]).map((id, i) => el('button', { 'data-f': i ? 1 : 'main', onclick: () => { this.send('v', i); AU.play('point'); UI.shut(); } }, cover(id, '.wide'), el('b', GAMES[id].name))))], () => UI.shut()); } else if (!h.vt && this.vt) { this.vt = 0; if ($('#sheet.vt')) UI.shut(); }
  },
  bye() { UI.toast(`${this.party?.n || 'Your friend'} ended the game`); this.ebb = 0; this.quiet = 1; UI.quit(); UI.home(); },
  follow(d, me) { this.ebb = 0; UI.shut(); UI.voting = null; UI.mix = null; if (this.on) { this.on = false; Sim.stop(); } this.buf = []; this.bi = 0; this.have = 0; this.jit = 3; this.stall = 0; this.hold = 1; this.wz = 0; this.dr = 0; try { this.begin({ ...d, O: this.opts(d.id, d.O), me }); } catch (e) { console.error(e); this.on = false; this.dead = d.g; UI.home(); return; } this.gs = d.g; this.ak = 0; this.lt = performance.now(); this.note('Getting ready'); },
  take(a, L) { if (!Array.isArray(L) || !Number.isInteger(a) || a > this.have) return; let i = a; const was = this.have; for (const e of L) if (typeof e === 'number') { for (let k = 0; k < e; k++, i++) if (i === this.have) { this.buf.push(0); this.have++; } } else { if (i === this.have) { this.buf.push(e); this.have++; } i++; } if (this.have > was) { const now = performance.now(), gap = (now - this.lt) * .06; this.lt = now; if (gap < 40) this.jit = Math.max(this.jit * .985, gap); this.fresh = 1; } },
  runGuest(dt) {
    let av = this.have - this.bi; const want = clamp(Math.ceil(this.jit * 1.15) + 1, 2, 26); if (!av && this.ebb) return this.bye(); if (!av) { this.stall += dt; this.hold = 1; if (this.stall > (this.bi ? 1 : 3)) this.note(`Waiting for ${this.party?.n || 'your friend'}`); return; } if (this.hold && av < want && this.stall < .6 && !this.ebb) { this.stall += dt; return; } this.hold = 0; this.stall = 0; this.note(av > 200 ? 'Catching up' : '');
    if (Math.abs(dt - this.TICK) < .004) dt = this.TICK; const rate = av > 60 ? 40 : 1 + clamp((av - want) * .03, -.06, .6); this.acc = Math.min((this.acc || 0) + dt * 60 * rate, av + 1); let n = Math.min(Math.floor(this.acc + 1e-3), av); const T = performance.now(); while (n-- > 0 && this.on && performance.now() - T < 24) { this.acc -= 1; this.tick(this.buf[this.bi] || []); this.buf[this.bi++] = 0; }
  },
  run(dt) { this.host ? this.runHost(dt) : this.runGuest(dt); },
  /* once for every picture */
  pump(dt) {
    if (this.on) this.look(); if (!this.L) return; const now = performance.now(), quiet = now - (this.at || this.t0);
    if (!this.party) { if (quiet > 16000) this.lost(`${this.lk || 'Your friend'} isn’t in that room right now. Ask for a new invite.`); return; } if (quiet > 30000) return this.lost('The connection was lost.'); if (quiet > 5000 && !this.on) this.note(`Looking for ${this.party.n}`); else if (!this.on) this.note('');
    const o = {}; if (this.on) { const a = this.mine && this.flat(this.mine, this.base, this.ptr); for (const c of this.out.splice(0)) this.send('a', c); const j = a && JSON.stringify(a); if (a && j !== this.mj) { this.mj = j; o.m = a; this.fresh = 1; } } o.ak = this.have || 0; o.gs = this.gs; o.q = this.q; const lite = this.on && this.h?.ng && !this.h.ng.id; if (lite !== this.was) { this.was = lite; Object.assign(o, lite ? this.lite : this.full()); this.fresh = 1; } if (!lite && Store.me.look !== this.lk0) { this.lk0 = Store.me.look; Object.assign(o, this.full()); this.fresh = 1; }
    if (this.fresh && now - (this.ls || 0) > 13) { const b = o.m ? o.m[0] : this.lb, hot = b !== this.lb || this.q.length > 0; this.lb = b; this.fresh = 0; this.ls = now; this.L.set(o, hot); } else if (this.fresh) this.mj = ''; 
  },
  /* which of the views is mine, and the frames of the others go away */
  look() {
    const g = UI.game; if (!g || UI.scr !== 'game') return; const L = Array.isArray(g.vw) ? g.vw : g.hc && g.split ? g.hc : g.hum || g.humans || [], pad = x => x?.who?.pad || x?.w?.pad || x?.p?.pad || x?.pad, i = L.findIndex(x => pad(x) === Local.pad), s = i < 0 ? 0 : i; this.seat = s; this.vid = g instanceof ShootGame ? L[s]?.i : s;
    const hide = (A, f) => { if (A?.length > 1) for (let k = 0; k < A.length; k++) { const e = f(A[k]); if (e?.classList) { const no = k !== s; if (e.classList.contains('netoff') !== no) e.classList.toggle('netoff', no); if (!no && e.classList.contains('split')) e.classList.remove('split'); if (!no && e.classList.contains('sm')) e.classList.remove('sm'); } } };
    document.body.classList.remove('split'); if (Array.isArray(g.V)) hide(g.V, x => x?.v); if (g instanceof TennisGame && g.split) hide(g.hum, x => x.vw); if (Array.isArray(g.vs)) hide(g.vs, x => x?.v || x?.el || x); if (Array.isArray(g.pn)) hide(g.pn, x => x?.e); if (Array.isArray(g.box)) hide(g.box, x => x); if (g.pk instanceof Element && !g.pk.hidden) hide([...g.pk.children], x => x);
  },
  skip(v) { if (v.id === undefined || v.id > 89 || v.id === this.vid) return false; const Vm = M.look(v.eye, v.target, v.up), asp = v.w / v.h; let fov = v.fov * PI / 180; if (v.minH) fov = Math.max(fov, 2 * Math.atan(Math.tan(v.minH * PI / 360) / asp)); v.vp = M.mul(M.persp(fov, asp, v.near || .1, v.far || 600), Vm); v.fovR = fov; return true; },
  note(t) { if (t === this.nt) return; this.nt = t; let e = $('#netw'); if (!t) return e?.remove(); if (!e) document.body.append(e = el('div#netw', { role: 'status' }, el('i'), el('span'))); e.lastChild.textContent = t; },
  /* the match is over: the host keeps handing out the last moments until everybody has seen them */
  over() { if (!this.on) return; this.drn = 0; this.ebb = 0; if (this.host) this.tail = performance.now() + 30000; this.on = false; this.note(''); for (const p of this.pads) if (p !== Local.pad && p.kind !== 'net') { p.live = !p.gone || p.left; p.left = 0; if (p.os) p.gone = 0; } Sim.stop(); document.body.classList.remove('net'); },
});
{
  const b0 = Net.begin.bind(Net); Net.begin = function (d) { this.last = d.pl.map(this.zero); this.cur = d.pl.map(this.zero); this.base = {}; this.mine = null; this.mj = ''; this.acc = 0; this.pads0 = d.pads || []; document.body.classList.add('net'); this.wake(); return b0(d); };
  Net.wake = function () { navigator.wakeLock?.request('screen').then(l => { this.wl = l; }).catch(() => { }); };
  /* whoever starts a game starts it for everybody */
  const p1 = UI.play.bind(UI); UI.play = function (id, quick) { if (!Net.on && Net.with() || Net.on && !Net.starting && Net.d) { if (Net.on && !Net.host) { Net.send('p', { id, O: quick || Net.d.O }); UI.shut(); return; } return Net.launch(id, quick || Places.draw(id, this.optsFor(id)) || { ...this.optsFor(id) }); } return p1(id, quick); };
  addEventListener('keydown', () => { Net.keyed = 1; }, true); addEventListener('pointerdown', () => { Net.keyed = 0; }, true);
  const b1 = Net.begin; Net.begin = function (d) { this.starting = 1; try { return b1.call(this, d); } finally { this.starting = 0; } };
  Net.p0 = UI.pause.bind(UI); Net.r0 = UI.resume.bind(UI);
  UI.pause = function (who) { if (Net.on && !Net.host) { if (Net.h?.pz) return Net.p0(who || Net.h.pz); return Net.send('z'); } if (Net.on) Net.pzBy = who || Store.me.name; return Net.p0(who); };
  UI.resume = function () { if (Net.on && !Net.host && this.paused) { this.shut(); if (Net.h?.pz) Net.send('r'); return; } const was = this.paused; Net.r0(); if (Net.on && was) Net.flushq = 1; };
  const q1 = UI.quit.bind(UI); UI.quit = function () { if (Net.on) { if (Net.host) { Net.on = false; Net.tail = null; for (const p of Net.pads) if (p !== Local.pad) { p.live = !p.gone || p.left; p.left = 0; if (p.os) p.gone = 0; } } else { if (!Net.quiet) Net.send('b'); Net.quiet = 0; Net.dead = Net.d.g; Net.on = false; } Net.note(''); Sim.stop(); document.body.classList.remove('net'); } return q1(); };
  const r1 = UI.results; UI.results = function (o) { if (!Net.on) return r1.call(this, o); if (o.next) { /* a cup goes on: the next race starts for everybody when anyone asks for it */ const nx = o.next; Net.acts.set('next', { h: null, f: () => { if (UI.scr === 'results') nx(); } }); return r1.call(this, { ...o, next: () => Net.act('next') }); } r1.call(this, o); Net.over(); };
  const ro = Room.open.bind(Room); Room.open = function () { if (Net.L) return; return ro(); };
  /* invites open the game on this very screen when that is how this device is being used */
  Friends.joinIn = function (id) { const f = Store.me.friends[id]; if (!f?.inv) return; UI.shut(); if (UI.mode === 'phone') return Phone.join(f.inv.c); Net.join(f.inv.c, f.n); };
  const c0 = UI.roomChip.bind(UI); UI.roomChip = function () { c0(); const b = $('#room .roomc'); if (b && Net.party) { const n = el('button.roomc.withf', { 'data-f': 1, onclick: () => { AU.play('click'); this.sheetParty(); } }, icon('friends', 24), el('span', el('small', 'Playing with'), el('b', Net.party.n))); b.replaceWith(n); } };
  UI.sheetParty = function () { const n = Net.party?.n; if (!n) return; this.sheet('rm', `With ${n}`, [el('div.plist', this.players().map(p => el('div.srow', el('span.who', { style: `--c:${p.color}` }, el('i.em', face(p)), p.name, p === Local.pad ? el('small', ' you') : null)))), el('p.quiet', 'Everybody sees the game on their own screen. Anyone can pick the next game.'), el('div.btnrow', el('button.btn', { 'data-f': 1, onclick: () => Net.leave() }, `Leave ${n}’s room`), el('button.btn', { 'data-f': 1, onclick: () => { const c = Net.code; Net.leave(1); Phone.open(c); } }, 'Be a controller instead'))]); };
  /* a link for somebody far away */
  const rt = UI.route.bind(UI); UI.route = function () { const m = /^#with-([a-z0-9]{5})$/i.exec(location.hash); if (!m) return rt(); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } this.need(() => { if (UI.scr !== 'home') UI.home(); Net.join(m[1]); }); return true; };
  const s1 = UI.sheetRoom.bind(UI); UI.sheetRoom = function () {
    if (Net.party) return this.sheetParty(); s1(); const j = $('#sheet .joinbox'); if (!j || !Net.can()) return; $('#sheet .far1')?.remove(); const u = location.href.split('#')[0] + '#with-' + Room.code, cp = () => navigator.clipboard?.writeText(u).then(() => this.toast('Link copied'), () => this.toast(u));
    j.after(el('div.fld.far1', el('h2', 'A friend somewhere else?'), el('p.quiet', 'They play on their own screen, wherever they are.'), el('div.btnrow', navigator.share ? el('button.btn.pri', { 'data-f': 1, onclick: () => navigator.share({ title: SITE, text: `Play ${SITE} with me`, url: u }).catch(() => { }) }, 'Send a link') : el('button.btn.pri', { 'data-f': 1, onclick: cp }, 'Copy a link'), Store.me && !Store.me.tv ? el('button.btn', { 'data-f': 1, onclick: () => { AU.play('click'); this.sheetFriends(); } }, 'Invite a friend') : null)));
  };
  /* somebody who scans the square may also want their own picture */
  const g0 = Phone.gate.bind(Phone); Phone.gate = function () { g0(); if (this.phase !== 'gate' || !Net.can() || this.host?.nv !== NVER) return; const c = $('#phone .col'); if (c && !c.querySelector('.own')) c.append(el('button.btn.wide.own', { onclick: () => { const k = this.code, n = cleanName(this.host?.hn || ''); AU.start(); this.leave(); Net.join(k, n); } }, 'Play on my own screen')); };
  /* back in the menu after a solo game: an invite that came meanwhile */
  const h2 = UI.home.bind(UI); UI.home = function () { h2(); if (Net.party || UI.mode !== 'screen') return; for (const [id, f] of Object.entries(Store.me?.friends || {})) if (f.inv && !f.inv.sh && Date.now() - f.inv.at < 9e5) { f.inv.sh = 1; Store.save(); this.toast(`${f.n} is playing. Join in?`, 'Join', () => Friends.joinIn(id)); break; } };
}
