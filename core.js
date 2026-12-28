'use strict';
/* Parlor core: saved data, sound, QR codes, rooms and the links between screens and phones. */
const $ = (s, r = document) => r.querySelector(s);
/* el('div.cls#id', {attrs}, ...children): text children are always set as text, never markup */
function el(tag, at, ...kids) {
  const m = tag.split(/(?=[.#])/), e = document.createElement(m[0] || 'div');
  for (const p of m.slice(1)) p[0] === '.' ? e.classList.add(p.slice(1)) : e.id = p.slice(1);
  if (at !== null && at !== undefined && (typeof at !== 'object' || at instanceof Node || Array.isArray(at))) { kids.unshift(at); at = null; }
  for (const k in at || {}) { const v = at[k]; if (v === null || v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat(3)) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}
const uid = (n = 16) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); };
const ICON = (d, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  back: '<path d="M14.5 5 8 12l6.5 7"/>', mix: '<circle cx="7" cy="7" r="3.4"/><rect x="13.6" y="3.6" width="6.800" height="6.800" rx="1.500"/><path d="M7 13.500l3.700 6.700H3.300z"/><path d="m17 13.200 1.100 2.500 2.700.3-2 1.800.6 2.700-2.400-1.400-2.400 1.400.6-2.700-2-1.800 2.700-.3z"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.3h2"/>', screen: '<rect x="2.5" y="4" width="19" height="12.5" rx="2.2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  cast: '<path d="M3 8V6.200A2.200 2.200 0 0 1 5.200 4h13.600A2.200 2.200 0 0 1 21 6.200v11.600a2.200 2.200 0 0 1-2.200 2.200H14M3 12.200a7.800 7.800 0 0 1 7.800 7.800M3 16.200A3.800 3.800 0 0 1 6.800 20M3 20v.1"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/>', help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.3 9.4a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2.9-1.2 1.9M12 17.2v.1"/>',
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H3.8c0 3 1.2 4.6 3.6 4.9M17 5.5h3.2c0 3-1.2 4.6-3.6 4.9M12 14v3.5M8.5 20.5h7"/>', friends: '<circle cx="8.5" cy="8.5" r="3.4"/><path d="M2.5 19.5c.4-3.6 2.8-5.4 6-5.4s5.600 1.800 6 5.400"/><circle cx="17" cy="9.500" r="2.600"/><path d="M17.200 14.200c2.500 0 4 1.500 4.300 4.200"/>',
  pause: '<path d="M8.500 5v14M15.500 5v14"/>', left: '<path d="M15 5 8 12l7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.7-4.200 3.500-6.200 7.500-6.200s6.800 2 7.500 6.200"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', aim: '<circle cx="12" cy="12" r="7"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
};
const icon = (n, s) => { const e = el('span.ic'); e.innerHTML = ICON(IC[n], s); return e; };

/* ---------- saved data (this device only) ---------- */
const COLORS = ['#e4572e', '#f2a541', '#3a9d5d', '#1f8a9c', '#3867d6', '#8250c4', '#d6467f', '#7a5a3c'];
const EMOJI = {
  Faces: '😀 😎 🤠 🥳 🤓 😺 🤖 👻 👽 🤡 😈 🧐', Animals: '🦊 🐼 🐸 🐯 🦁 🐨 🐰 🐻 🐙 🦉 🐢 🦖 🐝 🦄 🐧 🦈', Food: '🍕 🍔 🌮 🍩 🍉 🍓 🥑 🍪 🧁 🍜 🌶️ 🍋', Things: '🚀 ⚡ 🔥 🌈 ⭐ 🎸 🎲 🎧 🛹 👑 💎 🪁', Hands: '👍 ✌️ 🤘 👊 🤙 👋',
};
const SKINS = ['#f6d3bc', '#ecbc98', '#dba67e', '#c68a5e', '#a86c45', '#84512f', '#5f3822', '#432719'];
const HAIRC = ['#1f1a19', '#4a2f1f', '#7a4c2c', '#d2a55c', '#a8432a', '#8d939c', '#2f4d94', '#d9789f', '#e9e4da', '#2f7a62'];
const EYEC = ['#5a3a22', '#2f6f9f', '#4b7a4a', '#7d6a3a', '#5b6673', '#2a1c14'];
const CLOTHC = ['#2f3e57', '#3a3d42', '#8a7a5f', '#6b7f5a', '#7d3f3a', '#e8e4da', '#4d6f94', '#5b4a72'];
const SHOEC = ['#f4f2ec', '#2a2c31', '#c8452f', '#2f62b8', '#e0a63a', '#4f7d57', '#8b5a36', '#b0b6be'];
/* Every choice in the character editor. A list of colours draws swatches; a list of names draws buttons. */
const LOOK = {
  body: ['Slim', 'Average', 'Athletic', 'Broad', 'Curvy', 'Big'], ht: ['Short', 'Shorter', 'Medium', 'Taller', 'Tall'], skin: SKINS,
  face: ['Oval', 'Round', 'Square', 'Long', 'Heart'], es: ['Round', 'Almond', 'Wide', 'Relaxed'], ec: EYEC, brow: ['Soft', 'Straight', 'Thick', 'Arched'], nose: ['Small', 'Straight', 'Broad', 'Button'], lips: ['Natural', 'Full', 'Thin'], beard: ['None', 'Stubble', 'Moustache', 'Goatee', 'Short beard', 'Full beard'], mark: ['None', 'Freckles', 'Rosy cheeks'],
  hair: ['Short', 'Bob', 'Spiky', 'Bun', 'Curls', 'Buzz cut', 'Side part', 'Long', 'Ponytail', 'Afro', 'Mohawk', 'Braids', 'Waves', 'None'], hc: HAIRC,
  top: ['T-shirt', 'Hoodie', 'Polo', 'Jersey', 'Jacket', 'Tank top', 'Shirt', 'Sweater'], bot: ['Jeans', 'Shorts', 'Joggers', 'Chinos', 'Leggings', 'Skirt'], bc: CLOTHC, shoe: ['Runners', 'High-tops', 'Boots', 'Slip-ons'], sc: SHOEC,
  hat: ['None', 'Cap', 'Backwards cap', 'Beanie', 'Headband', 'Bucket hat', 'Headphones', 'Crown'], specs: ['None', 'Round', 'Square', 'Sunglasses', 'Sport'],
};
/* checks a look from anywhere, and fills the gaps so that older players and computer rivals still look like someone */
const cleanLook = l => {
  l = l && typeof l === 'object' ? { ...l } : {}; if (!l.v) { if (l.hair === 5) { l.hair = 0; l.hat = 1; } else if (l.hair === 6) { l.hair = 0; l.hat = 3; } else if (l.hair === 7) l.hair = 13; }
  const q = seeded((l.skin | 0) * 7 + (l.hair | 0) * 131 + (l.hc | 0) * 977 + 5), o = { v: 2 }; for (const k in LOOK) { const n = LOOK[k].length, r = q(); let v = Math.floor(Number(l[k])); if (!(v >= 0 && v < n)) v = ['hat', 'specs', 'beard', 'mark'].includes(k) ? 0 : k === 'ht' ? 2 : r * n | 0; o[k] = v; } return o;
};
const randomLook = () => { const o = { v: 2 }; for (const k in LOOK) o[k] = Math.random() * LOOK[k].length | 0; if (Math.random() < .6) o.hat = 0; if (Math.random() < .65) o.specs = 0; if (Math.random() < .6 || [1, 3, 7, 8, 11].includes(o.hair)) o.beard = 0; if (Math.random() < .6) o.mark = 0; if (Math.random() < .85) o.hc = Math.random() * 5 | 0; return o; };
const Store = {
  d: null, mem: {},
  load() { try { this.d = JSON.parse(localStorage.getItem('parlor.v1')); } catch (e) { } if (!this.d || this.d.v !== 1) this.d = { v: 1, cur: null, acc: {}, dev: {} }; this.d.dev = { music: .6, sfx: .9, quality: 'auto', view: 'auto', theme: 'auto', motionReduce: false, recent: [], hideHost: false, ...this.d.dev }; },
  t: 0, save() { clearTimeout(this.t); this.t = setTimeout(() => this.now(), 150); }, now() { try { localStorage.setItem('parlor.v1', JSON.stringify(this.d)); this.ok = true; } catch (e) { this.ok = false; } },
  get me() { return this.d.acc[this.d.cur]; }, get dev() { return this.d.dev; },
  make(o = {}) { const a = { id: uid(), name: 'Player', color: pick(COLORS), emoji: pick(EMOJI.Animals.split(' ')), look: randomLook(), hand: 'R', sens: 1, vib: true, touch: false, stats: {}, badges: {}, friends: {}, best: {}, ...o }; this.d.acc[a.id] = a; this.d.cur = a.id; this.save(); return a; },
};
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 14) || 'Player';
const cleanColor = s => /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '#e4572e';
const cleanEmoji = s => { const g = [...new Intl.Segmenter().segment(String(s ?? '🙂'))][0]?.segment || '🙂'; return g.length <= 16 ? g : '🙂'; };

/* ---------- sound ---------- */
const AU = {
  c: null, song: null, step: 0, next: 0, heat: 0, loops: {},
  start() {
    if (this.c) { this.c.state === 'suspended' && this.c.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(c.destination);
    this.m = c.createGain(); this.fx = c.createGain(); this.m.connect(comp); this.fx.connect(comp); this.vol();
    const L = c.sampleRate * 1.6 | 0, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); }
    this.rv = c.createConvolver(); this.rv.buffer = ir; const rg = c.createGain(); rg.gain.value = .35; this.rv.connect(rg); rg.connect(comp);
    const N = c.sampleRate * 2, nb = this.nb = c.createBuffer(1, N, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    this.next = c.currentTime + .1; setInterval(() => this.tick(), 40); document.addEventListener('visibilitychange', () => { document.hidden ? c.suspend() : c.resume(); });
  },
  vol() { if (!this.c) return; this.m.gain.setTargetAtTime(Store.dev.music * .5, this.c.currentTime, .1); this.fx.gain.setTargetAtTime(Store.dev.sfx, this.c.currentTime, .05); },
  duck(t = .6) { if (!this.c) return; const g = this.m.gain, n = this.c.currentTime, v = Store.dev.music * .5; g.cancelScheduledValues(n); g.setTargetAtTime(v * .25, n, .03); g.setTargetAtTime(v, n + t, .25); },
  /* one voice. o: {f, f2, d, v, w (wave), a (attack), lp, q, pan, rv, bus, t} */
  n(o) {
    if (!this.c) return; const c = this.c, t = o.t ?? c.currentTime, x = c.createOscillator(), g = c.createGain(); let out = g; x.type = o.w || 'sine'; x.frequency.setValueAtTime(o.f, t); if (o.f2) x.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.fd || o.d)); if (o.det) x.detune.value = o.det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .3, t + (o.a ?? .004)); g.gain.exponentialRampToValueAtTime(.0004, t + o.d); x.connect(g);
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + o.d); f.Q.value = o.q || .5; g.connect(f); out = f; }
    this.route(out, o); x.start(t); x.stop(t + o.d + .05);
  },
  /* filtered noise. o: {f, f2, q, d, v, a, ty, pan, rv} */
  z(o) {
    if (!this.c) return; const c = this.c, t = o.t ?? c.currentTime, x = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); x.buffer = this.nb; x.loop = true; f.type = o.ty || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .3, t + (o.a ?? .003)); g.gain.exponentialRampToValueAtTime(.0004, t + o.d); x.connect(f); f.connect(g); this.route(g, o); x.start(t, Math.random() * 1.5); x.stop(t + o.d + .05);
  },
  route(node, o) { const c = this.c, b = o.bus || this.fx; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); node.connect(p); node = p; } node.connect(b); if (o.rv) { const g = c.createGain(); g.gain.value = o.rv; node.connect(g); g.connect(this.rv); } },
  /* sustained loop: loop('engine0','saw',f,v) updates every frame; v 0 fades out */
  loop(id, kind, f, v, lp) {
    if (!this.c) return; let L = this.loops[id]; const c = this.c, t = c.currentTime;
    if (!L) { if (v <= 0) return; const g = c.createGain(), fl = c.createBiquadFilter(); g.gain.value = 0; fl.type = kind === 'noise' ? 'bandpass' : 'lowpass'; let s; if (kind === 'noise') { s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; } else { s = c.createOscillator(); s.type = kind; } s.connect(fl); fl.connect(g); g.connect(this.fx); s.start(); L = this.loops[id] = { s, g, fl, kind }; }
    if (kind === 'noise') L.fl.frequency.setTargetAtTime(f, t, .05); else { L.s.frequency.setTargetAtTime(f, t, .04); L.fl.frequency.setTargetAtTime(lp || f * 5, t, .05); } L.g.gain.setTargetAtTime(v, t, .05);
  },
  quiet() { for (const k in this.loops) { const L = this.loops[k]; L.g.gain.setTargetAtTime(0, this.c.currentTime, .05); L.s.stop(this.c.currentTime + .4); } this.loops = {}; },
  crowd(v = .3, up = 1, d = 1.6) { for (let i = 0; i < 4; i++) this.z({ f: rnd(500, 1500), f2: rnd(700, 1900) * up, q: 1.5, d: d * rnd(.7, 1.1), v: v * .35, a: .12 * rnd(.5, 1.5), pan: rnd(-.7, .7), rv: .3 }); for (let i = 0; i < v * 26; i++) this.z({ t: this.c?.currentTime + rnd(.05, d), f: rnd(1100, 2400), q: 2, d: .04, v: v * .22, pan: rnd(-.8, .8) }); },
  play(name, p = 0, v = 1) {
    if (Store.dev.caps && CAPS[name] && v > .3) caption(CAPS[name]); if (!this.c) return; const j = rnd(.94, 1.06), n = o => this.n({ pan: p, ...o, v: (o.v ?? .3) * v }), z = o => this.z({ pan: p, ...o, v: (o.v ?? .3) * v }), T = this.c.currentTime;
    switch (name) {
      case 'hover': n({ f: 620 * j, d: .07, v: .06, w: 'triangle' }); break;
      case 'click': n({ f: 300 * j, f2: 170, d: .09, v: .3, w: 'triangle' }); z({ f: 1900 * j, d: .03, v: .22, q: 2 }); break;
      case 'back': n({ f: 260 * j, f2: 180, d: .12, v: .22, w: 'triangle' }); break;
      case 'open': [392, 494, 587, 784].forEach((f, i) => n({ f, d: .5, v: .11, w: 'triangle', t: T + i * .06, rv: .5 })); break;
      case 'join': { const b = 330 * Math.pow(2, (Math.random() * 5 | 0) / 12); [1, 1.25, 1.5].forEach((k, i) => n({ f: b * k, d: .3, v: .16, w: 'triangle', t: T + i * .07, rv: .4 })); break; }
      case 'leave': [440, 330].forEach((f, i) => n({ f, d: .25, v: .12, w: 'triangle', t: T + i * .09 })); break;
      case 'count': n({ f: 440, d: .28, v: .3, w: 'triangle' }); n({ f: 880, d: .15, v: .1 }); break;
      case 'go': n({ f: 880, d: .7, v: .3, w: 'triangle', rv: .4 }); n({ f: 1320, d: .5, v: .12, rv: .4 }); break;
      case 'point': [523, 659, 784].forEach((f, i) => n({ f, d: .28, v: .15, w: 'triangle', t: T + i * .055 })); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { n({ f, d: .5, v: .17, w: 'triangle', t: T + i * .11, rv: .4 }); n({ f: f / 2, d: .4, v: .1, w: 'sawtooth', lp: 900, t: T + i * .11 }); }); break;
      case 'badge': [784, 988, 1175, 1568].forEach((f, i) => n({ f, d: .7, v: .1, t: T + i * .08, rv: .6 })); break;
      case 'coin': n({ f: 1180 * j, d: .09, v: .1, w: 'triangle' }); n({ f: 1760 * j, d: .22, v: .1, w: 'triangle', t: T + .05 }); break;
      case 'pin': { const f = rnd(780, 1500); n({ f, f2: f * .8, d: .09, v: .24, w: 'triangle', rv: .3 }); n({ f: f * 2.4, d: .05, v: .1 }); z({ f: f * 1.7, q: 3, d: .05, v: .4, rv: .3 }); break; }
      case 'crack': z({ f: 900 * j, f2: 400, q: .8, d: .16, v: 1, rv: .5 }); n({ f: 210, f2: 90, d: .18, v: .6 }); n({ f: 1240 * j, d: .08, v: .3, w: 'triangle' }); break;
      case 'drop': n({ f: 96, f2: 58, d: .2, v: .7 }); z({ f: 260, q: .8, d: .1, v: .4 }); break;
      case 'gutter': n({ f: 120, f2: 60, d: .3, v: .5 }); z({ f: 300, q: 1, d: .5, v: .35 }); break;
      case 'machine': z({ f: 180, f2: 340, q: 3, d: .7, v: .16, a: .1 }); n({ f: 70, d: .6, v: .1, w: 'sawtooth', lp: 260, a: .06 }); break;
      case 'clunk': n({ f: 150 * j, f2: 80, d: .13, v: .35, w: 'square', lp: 500 }); z({ f: 700, d: .05, v: .2 }); break;
      case 'hop': n({ f: 230 * j, f2: 420, d: .11, v: .14, w: 'triangle' }); break;
      case 'charge1': case 'charge2': case 'charge3': { const k = +name[6]; n({ f: [0, 660, 880, 1175][k], d: .3, v: .13, w: 'triangle' }); n({ f: [0, 990, 1320, 1760][k], d: .35, v: .09, t: T + .04 }); break; }
      case 'boost': z({ f: 500, f2: 2600, q: .8, d: .7, v: .4 }); n({ f: 120, f2: 330, d: .5, v: .22, w: 'sawtooth', lp: 1200 }); break;
      case 'crash': z({ f: 420 * j, f2: 120, q: .6, d: .3, v: .7 }); n({ f: 130, f2: 50, d: .25, v: .5 }); break;
      case 'bump': n({ f: 170 * j, f2: 80, d: .12, v: .35 }); z({ f: 500, d: .06, v: .2 }); break;
      case 'item': [660, 880, 1100, 1320, 1650].forEach((f, i) => n({ f: f * j, d: .1, v: .09, w: 'square', lp: 2500, t: T + i * .05 })); break;
      case 'reel': n({ f: 900 * rnd(.8, 1.3), d: .03, v: .05, w: 'square', lp: 2600 }); break;
      case 'throw': z({ f: 700, f2: 2200, q: 1.2, d: .22, v: .3 }); n({ f: 380, f2: 720, d: .16, v: .14, w: 'triangle' }); break;
      case 'warn': n({ f: 990, d: .09, v: .12, w: 'square', lp: 2200 }); n({ f: 990, d: .09, v: .12, w: 'square', lp: 2200, t: T + .14 }); break;
      case 'spin': for (let i = 0; i < 5; i++) n({ f: 900 - i * 110, f2: 600 - i * 90, d: .11, v: .15, w: 'triangle', t: T + i * .1 }); break;
      case 'bubble': n({ f: 300, f2: 900, d: .3, v: .15, rv: .3 }); break;
      case 'pop': n({ f: 700, f2: 200, d: .08, v: .3 }); z({ f: 1800, d: .06, v: .3 }); break;
      case 'bell': [523, 1046.5, 1570, 2217].forEach((f, i) => n({ f: f * .75, d: 1.6 - i * .3, v: .14 / (i + 1), rv: .6 })); break;
      case 'splash': z({ f: 900, f2: 300, q: .5, d: .6, v: .5 }); break;
      case 'racket': n({ f: 520 * j, f2: 260, d: .09, v: .35, w: 'triangle' }); z({ f: 1500 * j, q: 1.4, d: .06, v: .5, rv: .25 }); break;
      case 'racketgood': n({ f: 760 * j, f2: 380, d: .12, v: .45, w: 'triangle', rv: .3 }); z({ f: 2100, q: 1.2, d: .09, v: .7, rv: .35 }); n({ f: 1520, d: .16, v: .08 }); break;
      case 'bounce': n({ f: 190 * j, f2: 95, d: .1, v: .4 }); z({ f: 600, d: .04, v: .2 }); break;
      case 'net': z({ f: 380, q: 1, d: .2, v: .4 }); break;
      case 'step': z({ f: rnd(300, 600), q: 2, d: .04, v: .07 }); break;
      case 'whoosh': z({ f: 400, f2: 1500, q: 1.4, d: .2, v: .25, a: .05 }); break;
      case 'thunder': z({ f: 90, f2: 45, q: .5, d: 1.8, v: .8, ty: 'lowpass', a: .05 }); break;
      case 'ooh': for (let i = 0; i < 5; i++) n({ f: rnd(200, 300), f2: rnd(150, 200), d: .9, v: .04, w: 'sawtooth', lp: 700, a: .15, pan: rnd(-.7, .7), rv: .4 }); break;
      case 'whistle': for (let i = 0; i < 2; i++) n({ f: 2300, f2: 2180, d: i ? .5 : .16, v: .12, w: 'square', lp: 5000, t: T + i * .2 }); break;
      case 'horn': [220, 277, 330].forEach(f => n({ f, d: .9, v: .16, w: 'sawtooth', lp: 1500, a: .03 })); break;
      case 'hitlight': z({ f: 1500 * j, q: .9, d: .07, v: .5 }); n({ f: 240 * j, f2: 120, d: .08, v: .35 }); break;
      case 'hit': z({ f: 900 * j, f2: 300, q: .7, d: .13, v: .75 }); n({ f: 190 * j, f2: 70, d: .15, v: .6 }); break;
      case 'hitbig': z({ f: 620 * j, f2: 140, q: .5, d: .26, v: 1.1, rv: .4 }); n({ f: 140, f2: 42, d: .32, v: .9 }); n({ f: 860 * j, d: .06, v: .2, w: 'square', lp: 2600 }); break;
      case 'ko': n({ f: 520, f2: 60, d: 1, v: .4, w: 'sawtooth', lp: 1400, lp2: 200, rv: .6 }); z({ f: 500, f2: 90, q: .5, d: .9, v: .9, rv: .6 }); break;
      case 'block': n({ f: 700 * j, f2: 520, d: .1, v: .25, w: 'triangle' }); z({ f: 2400, d: .05, v: .3 }); break;
      case 'jump': n({ f: 260 * j, f2: 520, d: .13, v: .13, w: 'triangle' }); break;
      case 'land': z({ f: 240, q: .8, d: .08, v: .25 }); break;
      case 'glass': for (let i = 0; i < 7; i++) n({ f: rnd(1800, 4600), d: rnd(.1, .4), v: .06, t: T + rnd(.14), rv: .5 }); z({ f: 4200, d: .15, v: .35 }); break;
      case 'zap': n({ f: 1500 * j, f2: 420, d: .09, v: .13, w: 'sawtooth', lp: 3800 }); break;
      case 'zap2': n({ f: 900 * j, f2: 160, d: .2, v: .26, w: 'square', lp: 2400 }); z({ f: 1800, f2: 500, d: .14, v: .3 }); break;
      case 'boom': z({ f: 200, f2: 60, q: .4, d: .6, v: 1.1, ty: 'lowpass', rv: .4 }); n({ f: 90, f2: 30, d: .5, v: .7 }); break;
      case 'kick': n({ f: 170 * j, f2: 70, d: .11, v: .55 }); z({ f: 800 * j, d: .05, v: .3 }); break;
      case 'swish': z({ f: 3200, f2: 1400, q: .9, d: .22, v: .3, a: .02 }); break;
      case 'rim': n({ f: 430 * j, d: .3, v: .22, w: 'triangle' }); n({ f: 1090 * j, d: .18, v: .1 }); break;
      case 'dribble': n({ f: 130 * j, f2: 64, d: .09, v: .35 }); break;
      case 'clash': n({ f: 1250 * j, f2: 900, d: .2, v: .22, w: 'triangle', rv: .3 }); n({ f: 1880 * j, d: .14, v: .12 }); z({ f: 2800, d: .07, v: .45 }); break;
      case 'cup': [520, 410, 470, 380].forEach((f, i) => n({ f, d: .09, v: .22, w: 'triangle', t: T + i * .06 })); break;
      case 'paper': z({ f: 2600 * j, q: .8, d: .06, v: .14 }); break;
      case 'squeak': n({ f: 700 * j, f2: 1300, d: .1, v: .12, w: 'triangle' }); break;
      case 'cheer': this.crowd(.5 * v, 1.2); break;
      case 'clap': this.crowd(.25 * v, 1, 1.1); break;
    }
  },
  tune(s) { if (this.song === s) return; this.song = s; this.step = 0; this.heat = 0; if (this.c) this.next = this.c.currentTime + .25; },
  tick() {
    const c = this.c; if (!c || c.state !== 'running') return; const S = SONGS[this.song]; if (!S) return; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05;
    const d = 60 / (S.bpm * (1 + (this.fast || 0))) / 4; while (this.next < c.currentTime + .16) { S.f(this.step, this.next + (S.sw && this.step % 2 ? d * S.sw : 0), this.heat); this.next += d; this.step++; }
  },
};
const CAPS = { crack: 'Pins crash', cheer: 'Crowd cheers', clap: 'Applause', ooh: 'Crowd gasps', warn: 'Warning beeps', go: 'Start horn', win: 'Fanfare', bell: 'Bell rings', thunder: 'Deep boom', splash: 'Splash', crash: 'Crash', whistle: 'Whistle', horn: 'Horn', count: 'Countdown beep', hitbig: 'Heavy hit', ko: 'Knockout' };
const caption = t => { let b = $('#caps'); if (!b) document.body.append(b = el('div#caps')); b.replaceChildren(el('span', t)); clearTimeout(b.t); b.t = setTimeout(() => b.replaceChildren(), 1500); };
const NOTE = m => 440 * Math.pow(2, (m - 69) / 12);
const Ins = {
  felt: (t, m, d = 1.6, v = .16) => { AU.n({ t, f: NOTE(m), d, v, w: 'triangle', a: .012, lp: 1400, lp2: 300, bus: AU.m, rv: .7 }); AU.n({ t, f: NOTE(m) * 2.001, d: d * .4, v: v * .16, a: .01, bus: AU.m }); },
  mar: (t, m, v = .15) => { AU.n({ t, f: NOTE(m), d: .42, v, a: .003, bus: AU.m, rv: .6 }); AU.n({ t, f: NOTE(m) * 4, d: .07, v: v * .35, bus: AU.m }); },
  bass: (t, m, d = .3, v = .3) => { AU.n({ t, f: NOTE(m), d, v, w: 'triangle', lp: 700, bus: AU.m }); AU.n({ t, f: NOTE(m), d: d * .7, v: v * .3, w: 'sawtooth', lp: 420, bus: AU.m }); },
  lead: (t, m, d = .22, v = .1) => { AU.n({ t, f: NOTE(m), d, v, w: 'sawtooth', lp: 2600, lp2: 900, bus: AU.m, rv: .25 }); AU.n({ t, f: NOTE(m), det: 9, d, v: v * .7, w: 'square', lp: 1800, bus: AU.m }); },
  pad: (t, ms, d, v = .035) => ms.forEach((m, i) => AU.n({ t, f: NOTE(m), det: i % 2 ? 6 : -6, d, v, w: 'sawtooth', a: .25, lp: 800, bus: AU.m, rv: .4 })),
  kick: (t, v = .5) => AU.n({ t, f: 130, f2: 44, fd: .09, d: .2, v, bus: AU.m }), sn: (t, v = .2) => { AU.z({ t, f: 1900, q: .7, d: .13, v, bus: AU.m }); AU.n({ t, f: 210, f2: 140, d: .09, v: v * .7, bus: AU.m }); }, hat: (t, v = .06, d = .04) => AU.z({ t, f: 8000, q: 1, d, v, ty: 'highpass', bus: AU.m }), shk: (t, v = .04) => AU.z({ t, f: 5200, q: 1.5, d: .05, v, a: .015, bus: AU.m }), rim: (t, v = .1) => AU.n({ t, f: 1700, d: .03, v, w: 'square', lp: 4000, bus: AU.m }),
};
const SONGS = {
  menu: { bpm: 66, f(s, t) { const C = [[53, 60, 64, 69], [50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 62, 64], [53, 60, 64, 67], [45, 52, 60, 64], [46, 53, 58, 65], [48, 55, 60, 67]], b = (s >> 4) % 8, c = C[b], k = s % 16; if (k === 0) Ins.felt(t, c[0], 3.4, .17); if (k === 4 || k === 10) Ins.felt(t, c[1], 2, .08); if (k === 6) Ins.felt(t, c[2], 2, .09); if (k === 8) Ins.felt(t, c[3], 2.4, .1); const M = { 0: [2, 77], 1: [12, 81], 2: [6, 74, 10, 77], 3: [4, 79, 12, 76], 5: [8, 84, 12, 81], 6: [6, 79, 11, 77], 7: [4, 72] }[b]; if (M && (s >> 7) % 3 !== 2) for (let i = 0; i < M.length; i += 2) if (M[i] === k) Ins.mar(t, M[i + 1], .1); } },
  kart: { bpm: 144, f(s, t, h) { const R = [45, 45, 41, 43, 45, 48, 41, 40], b = (s >> 4) % 8, r = R[b], k = s % 16, mn = [1, 1, 0, 0, 1, 0, 0, 0][b], T3 = mn ? 3 : 4; if (k % 4 === 0) Ins.kick(t, .42); if (k % 8 === 4) Ins.sn(t, .2); if (k % 2 === 0) Ins.hat(t, k % 4 === 2 ? .07 : .035); if ([0, 3, 6, 8, 11, 14].includes(k)) Ins.bass(t, r - (k === 11 ? -12 : 0) - 0, .16, .3); if ([2, 5, 10, 13].includes(k)) Ins.pad(t, [r + 12, r + 12 + T3, r + 19], .12, .05); const A = [[0, 76, 3, 79, 6, 81, 10, 79, 12, 76], [0, 74, 4, 76, 6, 72, 12, 69], [0, 72, 3, 74, 6, 76, 9, 79, 12, 77], [0, 74, 6, 71, 8, 74, 12, 79], [0, 81, 3, 83, 6, 84, 10, 83, 12, 79], [0, 76, 4, 79, 8, 76, 12, 74], [0, 72, 2, 72, 4, 74, 8, 77, 12, 76], [0, 76, 4, 74, 8, 71, 12, 68]][b]; if ((s >> 7) % 4 !== 1) for (let i = 0; i < A.length; i += 2) if (A[i] === k) Ins.lead(t, A[i + 1], .2, .075); if (h > .5 && k % 2 === 1) Ins.shk(t, .06); } },
  lounge: { bpm: 104, sw: .33, f(s, t, h) { const W = [[48, 52, 55, 57], [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]], CH = [[64, 67, 71, 74], [60, 64, 67, 72], [65, 69, 72, 76], [65, 69, 71, 76]], b = (s >> 4) % 4, k = s % 16; if (k % 4 === 0) Ins.bass(t, W[b][k >> 2], .34, .22); if (k === 4 || k === 12) Ins.rim(t, .05); if ([0, 4, 7, 8, 12, 15].includes(k)) Ins.hat(t, .025, .06); if (k === 3 || k === 10) CH[b].forEach(m => Ins.felt(t, m, .5, .035)); const L = [[2, 76, 4, 79, 7, 83, 10, 81], [4, 79, 8, 76, 14, 72], [2, 77, 6, 81, 8, 84, 12, 81], [4, 83, 7, 81, 8, 77, 12, 74]][b]; if ((s >> 6) % 3 !== 2) for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.mar(t, L[i + 1], .09); if (h > .5 && k % 2 === 0) Ins.shk(t, .05); } },
  court: { bpm: 118, f(s, t, h) { const R = [50, 55, 48, 53, 46, 52, 45, 45], Q = [[65, 69, 72], [65, 71, 74], [64, 67, 71], [64, 69, 72], [62, 65, 69], [62, 67, 70], [61, 64, 67], [61, 67, 69]], b = (s >> 4) % 8, k = s % 16; if (k === 0 || k === 8) Ins.bass(t, R[b], .3, .22); if (k === 6 || k === 14) Ins.bass(t, R[b] + 7, .18, .16); if ([0, 3, 6, 10, 12].includes(k)) Ins.rim(t, .05); if (k % 2 === 0) Ins.shk(t, k % 4 === 2 ? .035 : .018); if ([0, 5, 8, 11].includes(k)) Q[b].forEach(m => Ins.felt(t, m, .32, .035)); if (h > .3 && k % 4 === 0) Ins.kick(t, .25 * h); const L = [[0, 81, 6, 79, 10, 77], [0, 76, 8, 74], [2, 79, 6, 76, 12, 72], [0, 77], [4, 74, 8, 77, 12, 81], [0, 79, 6, 76], [2, 76, 8, 73], []][b]; if ((s >> 7) % 2 === 0) for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.mar(t, L[i + 1], .08); } },
};

Object.assign(SONGS, {
  fight: { bpm: 128, f(s, t, h) { const k = s % 16, b = (s >> 4) % 8, r = [38, 38, 41, 36, 38, 38, 43, 45][b]; if ([0, 6, 10].includes(k)) Ins.kick(t, .45); if (k === 4 || k === 12) Ins.sn(t, .22); if (k % 2 === 0) Ins.hat(t, .035); if ([0, 3, 6, 9, 12, 14].includes(k)) Ins.bass(t, r + (k === 9 ? 12 : 0), .15, .28); const L = [[0, 74, 3, 77, 6, 79, 8, 81], [2, 79, 6, 77, 10, 74], [0, 77, 4, 81, 8, 84, 12, 81], [0, 76, 6, 72], [0, 74, 2, 74, 4, 77, 8, 82], [4, 81, 8, 79, 12, 77], [0, 79, 3, 82, 6, 86, 10, 82], [0, 81, 4, 80, 8, 81]][b]; if ((s >> 7) % 3 !== 2) for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.lead(t, L[i + 1], .22, .065); if (h > .5 && k % 4 === 2) Ins.pad(t, [r + 24, r + 31], .15, .05); } },
  carnival: { bpm: 136, f(s, t, h) { const k = s % 12, b = Math.floor(s / 12) % 8, C = [[48, 64, 67], [43, 62, 67], [45, 60, 64], [41, 60, 65], [48, 64, 67], [43, 62, 65], [41, 57, 60], [43, 59, 62]][b]; if (k === 0) { Ins.bass(t, C[0], .2, .3); Ins.kick(t, .3); } if (k === 4 || k === 8) { Ins.pad(t, [C[1], C[2]], .12, .07); Ins.hat(t, .04); } const L = [[0, 79, 4, 76, 8, 79], [0, 83, 6, 79], [0, 81, 4, 84, 8, 81], [0, 77, 6, 81], [0, 79, 2, 81, 4, 83, 8, 84], [0, 83, 6, 74], [0, 77, 4, 76, 8, 74], [0, 71, 6, 74]][b]; for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.mar(t, L[i + 1], .13); if (h > .5 && k % 2 === 1) Ins.shk(t, .05); } },
  pulse: { bpm: 126, f(s, t, h) { const k = s % 16, b = (s >> 4) % 4, r = [40, 36, 43, 38][b]; if (k % 4 === 0) Ins.kick(t, .4); if (k % 4 === 2) Ins.hat(t, .05); if (k % 2 === 1) Ins.bass(t, r, .11, .2); if (k === 4 || k === 12) Ins.sn(t, .1); if (k === 0) Ins.pad(t, [r + 24, r + 31, r + 36], 1.6, .03); const L = [[0, 76, 3, 79, 6, 83, 11, 81], [2, 79, 8, 76], [0, 74, 3, 79, 6, 83, 10, 86], [4, 81, 10, 78]][b]; if ((s >> 6) % 3) for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.lead(t, L[i + 1], .3, .045); } },
  paper: { bpm: 92, f(s, t, h) { const k = s % 16, b = (s >> 4) % 8, C = [[55, 62, 67, 71], [52, 59, 67, 71], [48, 60, 64, 67], [50, 57, 62, 66]][b % 4]; if (k % 4 === 0) Ins.mar(t, C[k >> 2], .11); if (k === 0) Ins.bass(t, C[0] - 12, .4, .14); const L = [[2, 79, 6, 83, 10, 86], [0, 84, 6, 83], [2, 79, 8, 76, 12, 79], [4, 78, 10, 74], [2, 83, 6, 86, 10, 91], [0, 90, 8, 88], [2, 84, 6, 83, 10, 79], [0, 78, 8, 79]][b]; for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.felt(t, L[i + 1], .9, .1); if (k % 8 === 4) Ins.rim(t, .04); } },
  isle: { bpm: 78, f(s, t) { const k = s % 16, b = (s >> 4) % 8, C = [[50, 57, 62, 66], [47, 54, 62, 66], [43, 55, 59, 62], [45, 57, 61, 64]][b % 4]; if (k % 4 === 0) Ins.felt(t, C[k >> 2], 2.4, .09); if (k === 0) Ins.bass(t, C[0] - 12, 1, .1); const L = [[4, 78, 10, 81], [0, 78, 8, 74], [4, 74, 8, 79, 12, 78], [0, 76], [4, 86, 10, 85], [0, 81, 8, 78], [4, 79, 8, 83], [0, 81]][b]; if ((s >> 7) % 2) for (let i = 0; i < L.length; i += 2) if (L[i] === k) Ins.mar(t, L[i + 1], .08); } },
});
/* ---------- QR codes (byte mode, medium correction, versions 1-10) ---------- */
function qr(text) {
  const T = [0, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]], AL = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const D = new TextEncoder().encode(text); let v = 1, cap = 0; for (; v <= 10; v++) { const q = T[v]; cap = q[1] * q[2] + (q[3] || 0) * (q[4] || 0); if (D.length + (v > 9 ? 3 : 2) <= cap) break; } if (v > 10) return null;
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); }; put(4, 4); put(D.length, v > 9 ? 16 : 8); D.forEach(b => put(b, 8)); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0); const B = []; for (let i = 0; i < bits.length; i += 8) B.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0)); for (let k = 0; B.length < cap; k++) B.push(k % 2 ? 17 : 236);
  const E = [], G = []; let x = 1; for (let i = 0; i < 255; i++) { E[i] = x; G[x] = i; x <<= 1; if (x > 255) x ^= 285; } const mul = (a, b) => a && b ? E[(G[a] + G[b]) % 255] : 0, q = T[v], ne = q[0]; let g = [1]; for (let i = 0; i < ne; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, E[i]); }); g = h; }
  const bl = [], ec = []; let o = 0; for (let k = 1; k < q.length; k += 2) for (let i = 0; i < q[k]; i++) { const d = B.slice(o, o += q[k + 1]), r = d.concat(new Array(ne).fill(0)); for (let a = 0; a < d.length; a++) { const f = r[a]; if (f) g.forEach((c, j) => r[a + j] ^= mul(c, f)); } bl.push(d); ec.push(r.slice(d.length)); }
  const S = []; for (let i = 0; i < Math.max(...bl.map(b => b.length)); i++) bl.forEach(b => i < b.length && S.push(b[i])); for (let i = 0; i < ne; i++) ec.forEach(b => S.push(b[i]));
  const n = 17 + v * 4, m = Array.from({ length: n }, () => new Array(n).fill(null)), set = (r, c, k) => { if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = k; };
  const fin = (r, c) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) set(r + i, c + j, i >= 0 && i < 7 && j >= 0 && j < 7 && (i % 6 === 0 || j % 6 === 0 || i > 1 && i < 5 && j > 1 && j < 5) ? 1 : 0); }; fin(0, 0); fin(0, n - 7); fin(n - 7, 0);
  for (const r of AL[v]) for (const c of AL[v]) { if (m[r][c] !== null) continue; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1 ? 1 : 0); } for (let i = 8; i < n - 8; i++) { if (m[6][i] === null) m[6][i] = i % 2 ? 0 : 1; if (m[i][6] === null) m[i][6] = i % 2 ? 0 : 1; } m[n - 8][8] = 1;
  const F = [], hold = (r, c) => { if (m[r][c] === null) { m[r][c] = 0; } F.push(r * n + c); }; for (let i = 0; i < 9; i++) { hold(8, i); hold(i, 8); } for (let i = 0; i < 8; i++) { hold(8, n - 1 - i); hold(n - 1 - i, 8); } if (v > 6) { let d = v << 12; for (let i = 17; i > 11; i--) if (d >> i & 1) d ^= 7973 << i - 12; const w = v << 12 | d; for (let i = 0; i < 18; i++) { const b = w >> i & 1; m[i / 3 | 0][n - 11 + i % 3] = b; m[n - 11 + i % 3][i / 3 | 0] = b; } }
  const free = m.map(r => r.map(c => c === null)); let p = 0, up = true; for (let c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const k of [c, c - 1]) if (free[r][k]) { m[r][k] = S[p >> 3] >> 7 - (p & 7) & 1 || 0; p++; } } up = !up; }
  const MK = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + (c / 3 | 0)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2]; let best = null, bs = 1e9;
  MK.forEach((f, k) => {
    const a = m.map((r, i) => r.map((b, j) => free[i][j] && f(i, j) === 0 ? b ^ 1 : b)); let d = k << 10; for (let i = 14; i > 9; i--) if (d >> i & 1) d ^= 1335 << i - 10; const w = (k << 10 | d) ^ 21522; for (let i = 0; i < 15; i++) { const b = w >> i & 1; if (i < 6) a[i][8] = b; else if (i < 8) a[i + 1][8] = b; else a[n - 15 + i][8] = b; if (i < 8) a[8][n - 1 - i] = b; else if (i < 9) a[8][7] = b; else a[8][14 - i] = b; } a[n - 8][8] = 1;
    let s = 0; for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) { let run = 1; for (let j = 1; j < n; j++) { const c = t ? a[j][i] === a[j - 1][i] : a[i][j] === a[i][j - 1]; if (c) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } } for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) if (a[i][j] === a[i - 1][j] && a[i][j] === a[i][j - 1] && a[i][j] === a[i - 1][j - 1]) s += 3; if (s < bs) { bs = s; best = a; }
  }); return best;
}
function qrSvg(text) { const m = qr(text); if (!m) return el('p', 'Use the code instead.'); const n = m.length; let d = ''; m.forEach((r, i) => r.forEach((b, j) => { if (b) d += `M${j + 2} ${i + 2}h1v1h-1z`; })); const s = el('div.qr', { role: 'img', 'aria-label': 'QR code to join this room' }); s.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path fill="#16181c" d="${d}"/></svg>`; return s; }

/* ---------- links between devices ----------
   Every device publishes one small state object and hears everyone else's. Button presses travel as running
   counts, so a lost message never loses a press. */
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', newCode = () => Array.from({ length: 5 }, () => CODE[Math.random() * CODE.length | 0]).join('');
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^JOIN/, '').slice(0, 5);
class Link {
  constructor(code, role) { this.code = code; this.role = role; this.peers = new Map(); this.state = {}; this.status = 'connecting'; this.onpeers = () => { }; this.onstatus = () => { }; this.dead = false; }
  stat(s, why) { if (this.dead) return; this.status = s; this.why = why; this.onstatus(s, why); }
  got(id, st) { if (st && typeof st === 'object') { this.peers.set(id, { id, st, at: performance.now() }); this.onpeers(this.peers); } }
  gone(id) { if (this.peers.delete(id)) this.onpeers(this.peers); }
  prune(ms) { const t = performance.now(); let n = 0; for (const [k, p] of this.peers) if (t - p.at > ms) { this.peers.delete(k); n++; } if (n) this.onpeers(this.peers); }
}
class RoomLink extends Link { /* Claude's own live room. Everyone with the page open shares one lobby; the room code picks out our group. */
  async open() {
    const slow = setTimeout(() => !this.r && this.stat('connecting', 'slow'), 6000); let room = null; try { room = await claude.use('room'); } catch (e) { } clearTimeout(slow); if (this.dead) return; if (!room) return this.stat('none', 'signin');
    this.r = room; const bad = e => this.stat('none', e?.code || 'signin'), take = L => { for (const p of L) { const s = !p.sameTab && p.presence?.['g_' + this.role2]; if (s && s.r && s.c === this.code) { const o = this.peers.get(p.peer); if (!o || o.st !== s) this.peers.set(p.peer, { id: p.peer, st: s, at: performance.now() }); } else this.peers.delete(p.peer); } };
    this.u = [room.onPeers(ch => { for (const p of ch.left) this.peers.delete(p.peer); take(ch.peers); this.onpeers(this.peers); }, bad), room.onConnection(c => { this.stat(c ? 'on' : 'connecting'); if (c) this.send(); }, bad)]; this.send();
  }
  get role2() { return this.role === 'host' ? 'pad' : 'host'; }
  send() { return this.r?.presence({ ['g_' + this.role]: { ...this.state, c: this.code } }).catch(e => { if (e?.code === 'invalid_argument') console.warn('room message refused', e.message); }); }
  set(o) { Object.assign(this.state, o); this.send(); }
  close() { this.dead = true; (this.u || []).forEach(f => f()); this.r?.presence({ ['g_' + this.role]: null }).catch(() => { }); }
}
class PeerLink extends Link { // direct phone-to-screen data channels, for a normal web address such as GitHub Pages
  static lib() { return this.p ||= new Promise((ok, no) => { if (window.Peer) return ok(); const s = el('script', { src: 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js' }); s.onload = ok; s.onerror = () => { this.p = null; no(); }; document.head.append(s); }); }
  async open() {
    try { await PeerLink.lib(); } catch (e) { return this.stat('none', 'net'); } if (this.dead) return;
    const id = 'parlor-v1-' + this.code.toLowerCase(), cfg = { debug: 0, config: { iceServers: window.PARLOR_ICE || [...(Store.dev.rUrl ? [{ urls: Store.dev.rUrl, username: Store.dev.rUser || '', credential: Store.dev.rPass || '' }] : []),{ urls: 'stun:stun.l.google.com:19302' }] } }; this.cs = new Map();
    const P = this.P = this.role === 'host' ? new Peer(id, cfg) : new Peer(cfg);
    const wire = c => { c.on('open', () => { this.cs.set(c.peer, c); c.send(this.state); this.stat('on'); }); c.on('data', d => this.got(c.peer, d)); const x = () => { this.cs.delete(c.peer); this.gone(c.peer); if (this.role !== 'host' && !this.dead) { this.stat('connecting'); clearTimeout(this.rt); this.rt = setTimeout(() => this.dial(id, wire), 1500); } }; c.on('close', x); c.on('error', x); };
    P.on('open', () => { if (this.role === 'host') this.stat('on'); else this.dial(id, wire); }); P.on('connection', wire); P.on('disconnected', () => !this.dead && setTimeout(() => !this.dead && !P.destroyed && P.reconnect(), 1200));
    P.on('error', e => { if (e.type === 'unavailable-id') this.stat('taken'); else if (e.type === 'peer-unavailable') { this.stat('connecting', 'noroom'); clearTimeout(this.rt); this.rt = setTimeout(() => !this.dead && this.dial(id, wire), 2500); } else if (e.type === 'browser-incompatible') this.stat('none', 'browser'); else this.stat('connecting', 'net'); });
    this.kt = setInterval(() => { this.send(); this.prune(5000); }, 250);
  }
  dial(id, wire) { if (!this.dead && !this.P.destroyed) wire(this.P.connect(id, { reliable: false, serialization: 'json' })); }
  send() { const s = JSON.stringify(this.state); for (const c of this.cs?.values() || []) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 20000) c.send(this.state); return s; }
  set(o) { Object.assign(this.state, o); this.send(); }
  close() { this.dead = true; clearInterval(this.kt); clearTimeout(this.rt); this.P?.destroy(); }
}
class TabLink extends Link { // two tabs of one browser: used by the automated tests and handy for trying things out
  async open() { this.me = uid(6); this.b = new BroadcastChannel('parlor-' + this.code); this.b.onmessage = e => { const d = e.data; if (d.bye) this.gone(d.id); else { const fresh = !this.peers.has(d.id); this.got(d.id, d.st); if (fresh) this.tx(); } }; this.stat('on'); this.tx(); this.kt = setInterval(() => { this.tx(); this.prune(4000); }, 500); }
  tx() { this.b?.postMessage({ id: this.me, st: this.state }); } set(o) { Object.assign(this.state, o); this.tx(); } close() { this.dead = true; clearInterval(this.kt); this.b?.postMessage({ id: this.me, bye: 1 }); this.b?.close(); }
}
const inClaude = () => typeof window.claude?.use === 'function';
const makeLink = (code, role) => new (window.PARLOR_NET === 'tab' ? TabLink : inClaude() ? RoomLink : WebLink)(code, role);
/* The public address of this page. Inside Claude the page runs in a frame, so its own link is written here at publish time. */
const HOME_URL = 'https://claude.ai/artifact/EdayM3LWq29CQEFjFwc2CF';
const joinUrl = code => (inClaude() ? HOME_URL : location.href.split('#')[0]) + '#join-' + code;
if (typeof module !== 'undefined') module.exports = { qr };
