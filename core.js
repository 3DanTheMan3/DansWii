'use strict';
const SITE = 'DansWii';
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
/* the browsers inside televisions are often a few years old */
if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = Document.prototype.replaceChildren = DocumentFragment.prototype.replaceChildren = function (...k) { while (this.lastChild) this.lastChild.remove(); this.append(...k); };
const uid = (n = 16) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); };
const ICON = (d, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  star: '<path d="m12 3.2 2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.900 6.600 19.900l1.100-6.100-4.500-4.200 6.100-.8z"/>',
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
/* Every choice in the character editor. A list of colors draws swatches; a list of names draws buttons. */
const LOOK = {
  body: ['Slim', 'Average', 'Athletic', 'Broad', 'Curvy', 'Big'], ht: ['Short', 'Shorter', 'Medium', 'Taller', 'Tall'], skin: SKINS,
  face: ['Oval', 'Round', 'Square', 'Long', 'Heart'], es: ['Round', 'Almond', 'Wide', 'Relaxed'], ec: EYEC, brow: ['Soft', 'Straight', 'Thick', 'Arched'], nose: ['Small', 'Straight', 'Broad', 'Button'], lips: ['Natural', 'Full', 'Thin'], beard: ['None', 'Stubble', 'Mustache', 'Goatee', 'Short beard', 'Full beard'], mark: ['None', 'Freckles', 'Rosy cheeks'],
  hair: ['Short', 'Bob', 'Spiky', 'Bun', 'Curls', 'Buzz cut', 'Side part', 'Long', 'Ponytail', 'Afro', 'Mohawk', 'Braids', 'Waves', 'None', 'Crew cut', 'Fade', 'Quiff', 'Pompadour', 'Slick back', 'Flat top', 'French crop', 'Curtains', 'Comb over', 'Faux hawk', 'Curly top', 'Twists', 'Locs', 'Cornrows', 'Man bun', 'Undercut', 'Mullet', 'Shaggy', 'Swept back', 'Bald on top', 'Bowl cut', 'Big spikes'], hc: HAIRC,
  top: ['T-shirt', 'Hoodie', 'Polo', 'Jersey', 'Jacket', 'Tank top', 'Shirt', 'Sweater'], bot: ['Jeans', 'Shorts', 'Joggers', 'Chinos', 'Leggings', 'Skirt'], bc: CLOTHC, shoe: ['Runners', 'High-tops', 'Boots', 'Slip-ons'], sc: SHOEC,
  hat: ['None', 'Cap', 'Backwards cap', 'Beanie', 'Headband', 'Bucket hat', 'Headphones', 'Crown'], specs: ['None', 'Round', 'Square', 'Sunglasses', 'Sport'],
};
/* checks a look from anywhere, and fills the gaps so that older players and computer rivals still look like someone */
const cleanLook = l => {
  l = l && typeof l === 'object' ? { ...l } : {}; if (!l.v) { if (l.hair === 5) { l.hair = 0; l.hat = 1; } else if (l.hair === 6) { l.hair = 0; l.hat = 3; } else if (l.hair === 7) l.hair = 13; }
  const q = seeded((l.skin | 0) * 7 + (l.hair | 0) * 131 + (l.hc | 0) * 977 + 5), o = { v: 2 }; for (const k in LOOK) { const n = LOOK[k].length, r = q(); let v = Math.floor(Number(l[k])); if (!(v >= 0 && v < n)) v = ['hat', 'specs', 'beard', 'mark'].includes(k) ? 0 : k === 'ht' ? 2 : r * n | 0; o[k] = v; } if (l.cu || l.gh || l.gb || l.gf || l.gt || l.xp || l.kit) cleanGear(l, o); return o;
};
/* what somebody has earned and put on: head, back, finish and trail (gh gb gf gt), their gear in each game (cu: { kart: [car, wheels, extra] }) and their stars in each game (xp) */
const cleanGear = (l, o) => { const n = (v, m) => { v = Math.floor(Number(v)); return v > 0 && v <= m ? v : 0; }; for (const k of ['gh', 'gb', 'gf', 'gt', 'kit']) { const v = n(l[k], 40); if (v) o[k] = v; } for (const [k, m] of [['cu', 40], ['xp', 9999]]) { const q = l[k]; if (!q || typeof q !== 'object') continue; const r = {}; for (const g of Object.keys(q).slice(0, 20)) if (/^[a-z]{3,8}$/.test(g)) r[g] = k === 'xp' ? n(q[g], m) : Array.isArray(q[g]) ? q[g].slice(0, 5).map(v => n(v, m)) : []; o[k] = r; } };
/* how the hairstyles are grouped in the player editor */
const HAIRG = [['Short', [0, 5, 14, 15, 20, 22, 6, 16, 17, 18, 19, 23, 2, 35, 10, 33]], ['Curls, twists and braids', [24, 4, 9, 25, 26, 27, 11]], ['Medium and long', [21, 29, 28, 31, 32, 30, 34, 1, 3, 8, 12, 7]], ['No hair', [13]]];
const randomLook = () => { const o = { v: 2 }; for (const k in LOOK) o[k] = Math.random() * LOOK[k].length | 0; if (Math.random() < .42) o.hair = pick([1, 3, 4, 7, 8, 9, 11, 12, 26]); if (Math.random() < .6) o.hat = 0; if (Math.random() < .65) o.specs = 0; if (Math.random() < .6 || [1, 3, 7, 8, 11].includes(o.hair)) o.beard = 0; if (Math.random() < .6) o.mark = 0; if (Math.random() < .85) o.hc = Math.random() * 5 | 0; return o; };
/* a short shake, for phones that can and people who want it */
const buzz = p => { if (Store.me?.vib !== false) navigator.vibrate?.(p); };
const Store = {
  d: null, mem: {},
  load() { try { this.d = JSON.parse(localStorage.getItem('parlor.v1')); } catch (e) { } if (!this.d || this.d.v !== 1) this.d = { v: 1, cur: null, acc: {}, dev: {} }; this.d.dev = { music: .6, sfx: .9, quality: 'auto', view: 'auto', theme: 'auto', motionReduce: false, recent: [], hideHost: false, ...this.d.dev }; },
  t: 0, save() { clearTimeout(this.t); this.t = setTimeout(() => this.now(), 150); }, /* closing the app a moment after a change must not lose it */ flush() { if (this.t) this.now(); }, now() { clearTimeout(this.t); this.t = 0; try { localStorage.setItem('parlor.v1', JSON.stringify(this.d)); this.ok = true; } catch (e) { this.ok = false; } },
  get me() { return this.d.acc[this.d.cur]; }, get dev() { return this.d.dev; },
  blank: () => ({ hand: 'R', sens: 1, vib: true, touch: false, emoji: '🙂', stats: {}, badges: {}, friends: {}, best: {} }),
  clean(q, id) { const o = k => q[k] && typeof q[k] === 'object' && !Array.isArray(q[k]) ? q[k] : {}; return { ...this.blank(), ...q, id, name: cleanName(q.name), color: cleanColor(q.color), emoji: cleanEmoji(q.emoji), look: cleanLook(q.look), stats: o('stats'), badges: o('badges'), friends: o('friends'), best: o('best') }; },
  make(o = {}) { const a = { id: uid(), name: 'Player', color: pick(COLORS), emoji: pick(EMOJI.Animals.split(' ')), look: randomLook(), hand: 'R', sens: 1, vib: true, touch: false, stats: {}, badges: {}, friends: {}, best: {}, ...o }; this.d.acc[a.id] = a; this.d.cur = a.id; this.save(); return a; },
};
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 14) || 'Player';
const cleanColor = s => /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '#e4572e';
const cleanEmoji = s => { const t = String(s ?? '🙂'), g = (Intl.Segmenter ? [...new Intl.Segmenter().segment(t)][0]?.segment : [...t].slice(0, 2).join('')) || '🙂'; return g.length <= 16 ? g : '🙂'; };

/* ---------- sound ---------- the mixer's bones; sound.js and songs.js fill it in */
const AU = {
  c: null, song: null, step: 0, next: 0, heat: 0, fast: 0, loops: {}, start() { }, play() { }, loop() { }, tune() { }, vol() { }, scene() { },
  quiet() { if (this.c) for (const k in this.loops) { const L = this.loops[k]; L.g.gain.setTargetAtTime(0, this.c.currentTime, .05); L.s.stop(this.c.currentTime + .5); } this.loops = {}; },
};
const SONGS = {};
const CAPS = { crack: 'Pins crash', cheer: 'Crowd cheers', clap: 'Applause', ooh: 'Crowd gasps', warn: 'Warning beeps', go: 'Start horn', win: 'Fanfare', bell: 'Bell rings', thunder: 'Deep boom', splash: 'Splash', crash: 'Crash', whistle: 'Whistle', horn: 'Horn', count: 'Countdown beep', hitbig: 'Heavy hit', ko: 'Knockout' };
const caption = t => { let b = $('#caps'); if (!b) document.body.append(b = el('div#caps')); b.replaceChildren(el('span', t)); clearTimeout(b.t); b.t = setTimeout(() => b.replaceChildren(), 1500); };
const NOTE = m => 440 * Math.pow(2, (m - 69) / 12);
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
