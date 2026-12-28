'use strict';
/* Parlor controllers: motion reading and gestures, the on-glass layouts, and the screen's view of each player's pad. */
const BTN = ['A', 'B', 'X', 'Y', 'L', 'R', 'up', 'down', 'left', 'right', 'menu', 'home', 'snap'];
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- motion ---------- */
const Motion = {
  on: false, last: 0, up: [0, 0, 1], w: [0, 0, 0], bias: [0, 0, 0], still: 0, yaw: 0, px: 0, py: 0, hist: [], sg: 1, st: 'idle', pk: 0, cool: 0, onswing: null, perm: null, permState: null,
  async prep() { if (!inClaude()) return; return this.pp ||= (async () => { try { this.perm = await claude.use('permissions'); await this.look(); } catch (e) { } UI.motionNews?.(); })(); },
  async look() { try { this.permState = await this.perm?.state?.('motion'); if (this.permState && typeof this.permState === 'object') this.permState = this.permState.motion || this.permState.state; } catch (e) { } return this.permState; },
  /* true where no page can get motion: inside the Claude apps, or a device without sensors */
  get blocked() { return typeof DeviceMotionEvent === 'undefined' || !isSecureContext || inClaude() && this.permState === 'unavailable'; },
  /* Call straight from a tap. Answers 'on', 'tap' (allowed, needs one more tap), 'denied', 'app' (not possible here) or 'silent' (no readings arrive). */
  async start() {
    if (this.on) return 'on'; if (this.blocked) return 'app'; const ios = typeof DeviceMotionEvent.requestPermission === 'function';
    if (inClaude() && this.permState !== 'granted') {
      if (!this.perm) await Promise.race([this.prep(), new Promise(r => setTimeout(r, 5000))]); if (this.blocked) return 'app';
      if (this.perm?.request && this.permState !== 'granted') { try { sessionStorage.setItem('parlor.mo', UI.mode === 'phone' ? 'phone' : 'here'); } catch (e) { } try { await this.perm.request(['motion']); } catch (e) { } await this.look(); if (this.permState === 'unavailable') return 'app'; if (this.permState !== 'granted') return 'denied'; if (ios) return 'tap'; }
    }
    if (ios) { let r; try { r = await DeviceMotionEvent.requestPermission(); } catch (e) { return inClaude() ? 'app' : 'tap'; } if (r !== 'granted') return 'denied'; }
    this.fn ||= e => this.read(e); addEventListener('devicemotion', this.fn); const t0 = performance.now(); this.last = 0;
    return new Promise(ok => { const f = () => { if (this.last > t0) { this.on = true; Store.dev.mo = 1; Store.save(); ok('on'); } else if (performance.now() - t0 > 2500) { removeEventListener('devicemotion', this.fn); ok('silent'); } else setTimeout(f, 60); }; f(); });
  },
  stop() { this.on = false; removeEventListener('devicemotion', this.fn); Store.dev.mo = 0; Store.save(); },
  read(e) {
    const g = e.accelerationIncludingGravity; let r = e.rotationRate; if (!g || g.x === null || g.x === undefined) return;
    const now = performance.now(), dt = clamp((now - this.last) / 1000, .001, .05), s = isIOS ? -1 : 1, D = PI / 180; this.last = now;
    const a = [g.x * s, g.y * s, g.z * s], al = V.len(a), nog = !r || r.alpha === null || r.alpha === undefined; if (nog) { /* no gyroscope: work out turning from how gravity and shaking change */ const u1 = V.norm(a), c = V.cross(u1, this.lu || u1), j = Math.abs(al - 9.81) * 26, q = V.mul(c, 1 / dt / D * (al > 7 && al < 13 ? .5 : 0)); this.lu = V.lerp(this.lu || u1, u1, .4); r = { beta: q[0] + (j > 200 ? j : 0), gamma: q[1], alpha: q[2] }; }
    let w = [r.beta - this.bias[0], r.gamma - this.bias[1], r.alpha - this.bias[2]];
    // learn resting drift while the phone lies still
    if (Math.hypot(...w) < 3 && Math.abs(al - 9.81) < .35) { if ((this.still += dt) > .6) for (let k = 0; k < 3; k++) this.bias[k] += w[k] * .02; } else this.still = 0;
    this.w = w; let u = V.mad(this.up, V.cross(this.up, V.mul(w, D)), dt); if (al > 3) u = V.lerp(u, V.mul(a, 1 / al), al > 7.5 && al < 12.5 ? .05 : .006); u = this.up = V.norm(u);
    const yr = V.dot(w, u), rt = V.norm(V.cross([0, 1, 0], u)), pr = V.dot(w, rt); this.yaw += yr * dt;
    const k = 1 / 26 * (Store.me?.sens || 1), soft = v => Math.abs(v) < 1.2 ? 0 : v; this.px = clamp(this.px - soft(yr) * dt * k, -1.05, 1.05); this.py = clamp(this.py - soft(pr) * dt * k * 1.3, -1.05, 1.05);
    // swing: tip speed ignores twisting about the phone's long side
    const tip = Math.hypot(w[0], w[2]), v = V.cross(V.mul(w, D), [0, 1, 0]), vl = V.len(v) || 1; this.hist.push([now, tip, w[1], V.dot(v, u) / vl, V.dot(v, rt) / vl, this.yaw]); if (this.hist.length > 90) this.hist.shift();
    if (this.st === 'idle') { if (tip > 240 && now > this.cool) { this.st = 'swing'; this.pk = tip; this.t0 = now; this.vs = V.dot(v, u); this.hs = V.dot(v, rt); this.rs = w[1]; } }
    else { this.pk = Math.max(this.pk, tip); this.vs += V.dot(v, u); this.hs += V.dot(v, rt); this.rs += w[1]; if (tip < this.pk * .86 && this.pk > 330 || now - this.t0 > 450) { if (this.pk > 330) { const l = Math.hypot(this.vs, this.hs) || 1; this.onswing?.({ p: clamp((this.pk - 250) / ((Store.me?.cal || 900) * 1.12 - 250) * (Store.me?.sens || 1), .08, 1), d: this.hs / l, v: this.vs / l, c: clamp(this.rs / 1600, -1, 1) }); } this.st = 'idle'; this.cool = now + 420; } }
  },
  centre() { this.px = this.py = 0; this.yaw = 0; },
  /* turn of a phone held sideways like a wheel, -1..1 */
  get wheel() { const u = this.up; if (Math.abs(u[0]) > .35) this.sg = Math.sign(u[0]); const m = Math.hypot(u[0], u[1]); if (m < .2) return 0; const tall = UI.mode !== 'phone' && innerHeight > innerWidth, a = (tall ? Math.atan2(-u[0], u[1]) : Math.atan2(this.sg * u[1], this.sg * u[0])) * 180 / PI, z = Math.sign(a) * Math.max(0, Math.abs(a) - 2.5) / 40 * (Store.me?.sens || 1); return clamp(Math.sign(z) * Math.pow(Math.abs(z), 1.15), -1, 1); },
  get flick() { return Math.abs(this.w[0]) > 330; },
};

/* ---------- controller face ----------
   Builds one of the layouts inside a box and keeps `s`, the state that is sent to the screen. */
class Ctl {
  constructor(box, over) { this.box = box; this.over = over; this.b = 0; this.k = BTN.map(() => 0); this.x = 0; this.y = 0; this.st = 0; this.w = [0, 0, 0, 0, 0, 0]; this.pt = [.5, .5, 0]; this.lk = [0, 0]; this.def = null; this.key = ''; this.tch = new Map(); this.on = () => { }; }
  press(n, d) { const i = BTN.indexOf(n), m = 1 << i; if (d && !(this.b & m)) { this.b |= m; this.k[i] = this.k[i] + 1 & 63; if (!this.over) { navigator.vibrate?.(8); AU.play('hover'); } this.on(); } else if (!d && this.b & m) { this.b &= ~m; this.on(); } }
  swing(g, kind) { this.w = [this.w[0] + 1 & 255, kind, +g.p.toFixed(3), +g.d.toFixed(3), +(g.v ?? 1).toFixed(3), +(g.c || 0).toFixed(3)]; if (!this.over) { navigator.vibrate?.(18); AU.play('whoosh', 0, .5); } this.on(); }
  clear() { this.b = 0; this.x = this.y = this.st = 0; this.tch.clear(); }
  /* only rebuilds when the kind of layout changes; labels update in place */
  set(def) {
    const key = def.k + (def.st || '') + (def.bar ? 'b' + def.bar : '') + (def.look ? 'k' : '') + (def.ex ? 'x' + def.ex.length : '') + (def.k === 'pad' ? BTN.filter(n => def[n]).join('') : '') + (def.auto ? 'a' : '') + (Motion.on ? 'm' : '') + (TV.on ? 't' : '') + (Store.me?.hand || 'R'); this.def = def; if (key !== this.key) { this.key = key; this.clear(); this.build(def); } this.labels(def);
  }
  labels(d) { for (const n of this.box.querySelectorAll('[data-t]')) { const v = d[n.dataset.t]; if (v !== undefined && n.textContent !== String(v)) n.textContent = v; } const it = this.box.querySelector('.c-item'); if (it) { it.classList.toggle('has', !!d.item); const pic = it.querySelector('i'); if (pic.dataset.i !== (d.item || '')) { pic.dataset.i = d.item || ''; pic.innerHTML = d.item && window.itemSvg ? itemSvg(d.item) : ''; } } }
  btn(n, cls, ...kids) { const b = el('div.c-b.' + cls, { 'data-b': n, role: 'button', 'aria-label': n }, kids); return b; }
  build(d) {
    const B = this.box, m = Motion.on; B.className = 'ctl ctl-' + d.k + (this.over ? ' over' : ' solo') + (Store.me?.hand === 'L' ? ' lefty' : ''); B.replaceChildren(); const t = (k, c = '') => el('span' + c, { 'data-t': k }, d[k] || '');
    if (d.k === 'menu') B.append(el('div.c-track', { 'data-z': 'track' }, el('p', m ? 'Point the phone at the screen' : 'Slide to move your ring, tap to choose')), el('div.c-row', el('div.c-dpad', ...['up', 'left', 'right', 'down'].map(n => { const b = this.btn(n, 'd-' + n); b.innerHTML = ICON({ up: '<path d="m6 14.500 6-6 6 6"/>', down: '<path d="m6 9.500 6 6 6-6"/>', left: IC.left, right: IC.right }[n], 28); return b; })), this.btn('A', 'c-main', 'Choose')), el('div.c-row.c-small', this.btn('B', 'c-pill', 'Back'), m ? el('button.c-pill.c-b', { onclick: () => Motion.centre() }, 'Recentre') : null, this.btn('home', 'c-pill', 'Home')));
    else if (d.k === 'wheel') B.append(el('div.c-steer' + (m ? '.tilt' : ''), m ? {} : { 'data-z': 'steer' }, el('div.c-knob'), el('p', m ? 'Tilt to steer' : 'Slide to steer')), el('div.c-wheelr' + (d.auto ? '.nogo' : ''), this.btn('X', 'c-item', el('i'), el('span', 'Item')), this.btn('Y', 'c-look', 'Look back'), this.btn('B', 'c-brake', 'Brake'), this.btn('R', 'c-drift', 'Drift'), d.auto ? null : this.btn('A', 'c-go', 'Go')));
    else if (d.k === 'bowl') { const S = d.st || 'aim'; B.append(el('div.c-zone', { 'data-z': m ? 'pend' : 'swipe' }, el('p.c-big', m ? 'Hold here and swing' : 'Swipe up to bowl'), el('p', m ? 'Swing back, then forward, and lift your thumb at the bottom. Keep hold of the phone.' : 'Faster swipe, faster ball. Curve the swipe to hook it.')), el('div.c-aim', ...[['left', 'right', 'Move'], ['L', 'R', 'Aim'], ['down', 'up', 'Ball']].map(q => el('div.c-pair', this.btn(q[0], 'c-step', icon('left', 26)), el('span', q[2]), this.btn(q[1], 'c-step', icon('right', 26)))))); }
    else if (d.k === 'racket') B.append(el('div.c-zone', { 'data-z': 'racket' }, el('p.c-big', t('big')), el('p', t('sub'))), el('div.c-aim', el('div.c-pair', this.btn('up', 'c-step.c-txt', 'To net'), this.btn('down', 'c-step.c-txt', 'Stay back'))));
    else if (d.k === 'pad' && d.bar && this.over) { if (d.bar === 1) B.append(el('div.c-bar', this.btn('L', 'c-step', icon('left', 26)), this.btn('A', 'c-rdy', t('A')), this.btn('R', 'c-step', icon('right', 26)))); }
    else if (d.k === 'pad') { const f = n => d[n] ? this.btn(n, 'f-' + n, t(n)) : null; B.append(...[el('div.c-stick', { 'data-z': 'stick' }, el('div.c-base', el('div.c-nub'))), d.look ? el('div.c-look2', { 'data-z': 'look' }, el('p', d.look === 2 ? 'Drag to move' : m ? 'Drag, or tilt to aim' : 'Drag to look')) : null, el('div.c-face' + (d.look ? '.lk' : ''), ['L', 'R', 'Y', 'X', 'B', 'A'].map(f)), d.ex ? el('div.c-ex', d.ex.map(q => this.btn(q[0], 'c-xb', q[1]))) : null].filter(Boolean)); }
    else if (d.k === 'vote') B.append(el('p.c-big', 'Pick the next game'), ...[['left', 'a'], ['up', 'b'], ['right', 'c']].map(q => d[q[1]] ? this.btn(q[0], 'c-wide.c-vt', t(q[1])) : null));
    else if (d.k === 'blade' || d.k === 'box' || d.k === 'club' || d.k === 'hoop') B.append(el('div.c-zone', { 'data-z': d.k === 'club' ? 'club' : d.k === 'hoop' ? 'racket' : 'hit' }, el('p.c-big', t('big')), el('p', t('sub'))), el('div.c-aim', el('div.c-pair', ...(d.btns || []).map(q => this.btn(q[0], 'c-step.c-txt', q[1])))));
    else if (d.k === 'lobby') B.append(el('div.c-wait', el('p.c-big', t('big')), el('p', t('sub'))), this.btn('A', 'c-main.c-wide', 'Ready'));
    else B.append(el('div.c-wait', el('p.c-big', t('big')), el('p', t('sub'))), this.btn('A', 'c-main.c-wide', 'Cheer'));
    if (this.over && TV.on && (d.k === 'wheel' || d.k === 'pad' && !d.look)) B.prepend(el('div.c-near', { 'data-z': 'near' }));
    this.rot = (d.k === 'wheel' || d.k === 'pad') && !this.over; B.classList.toggle('land', this.rot);
    if (!this.bound) {
      this.bound = true; const O = { passive: false };
      const ev = f => e => { if (e.target.closest?.('button')) return; if (e.cancelable) e.preventDefault(); f(e); };
      B.addEventListener('pointerdown', ev(e => { B.setPointerCapture?.(e.pointerId); this.down(e); }), O); B.addEventListener('pointermove', ev(e => this.move(e)), O); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) B.addEventListener(n, e => this.up(e)); for (const n of ['touchstart', 'touchmove', 'contextmenu', 'selectstart', 'gesturestart']) B.addEventListener(n, e => { if (!e.target.closest?.('button') && e.cancelable) e.preventDefault(); }, O);
    }
  }
  hitTest(e) { const q = document.elementFromPoint(e.clientX, e.clientY); return this.box.contains(q) ? q : null; }
  turned() { return this.rot && innerHeight > innerWidth; }
  /* with your eyes on the television, a thumb only has to land near a button */
  near(e) { let b = null, d = 1e9; for (const q of this.box.querySelectorAll('[data-b]')) { const r = q.getBoundingClientRect(); if (!r.width) continue; const l = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (l < d) { d = l; b = q; } } return d < 230 ? b : null; }
  down(e) {
    const q = this.hitTest(e), z0 = q?.closest('[data-z],.c-face,.c-wheelr'), z = z0?.dataset.z && z0.dataset.z !== 'near' ? z0 : null, b = q?.closest('[data-b]') || (z0 && !z ? this.near(e) : null), t = { b: null, z: null, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), pts: [[e.clientX, e.clientY, performance.now()]] }; this.tch.set(e.pointerId, t); AU.start();
    if (b) { t.b = b.dataset.b; t.el = b; b.classList.add('on'); this.press(t.b, 1); } else if (z) { t.z = z.dataset.z; t.r = z.getBoundingClientRect(); t.el = z; z.classList.add('on'); if (t.z === 'track') t.p0 = this.pt.slice(); if (t.z === 'steer') { t.c = this.turned() ? e.clientY : e.clientX; this.knob(z, t); } if (t.z === 'pend') { Motion.yaw = 0; this.press('A', 1); } if (t.z === 'racket' || t.z === 'hit' || t.z === 'club') this.press('A', 1); if (t.z === 'club') { Motion.yaw = 0; t.at = performance.now(); } if (t.z === 'stick') this.stick(t, e); if (t.z === 'look') { t.lx = e.clientX; t.ly = e.clientY; } }
  }
  stick(t, e) { const base = t.el.querySelector('.c-base'), r = t.r, tn = this.turned(); if (!t.o) { t.o = [e.clientX, e.clientY]; if (!tn) { base.style.left = clamp(e.clientX - r.left, 60, r.width - 60) + 'px'; base.style.top = clamp(e.clientY - r.top, 60, r.height - 60) + 'px'; } } let dx = e.clientX - t.o[0], dy = e.clientY - t.o[1]; if (tn) [dx, dy] = [dy, -dx]; const l = Math.hypot(dx, dy), k = Math.min(l, 58), z = l < 7 ? 0 : k / 58; this.x = l ? dx / l * z : 0; this.y = l ? -dy / l * z : 0; const n = t.el.querySelector('.c-nub'); n.style.transform = `translate(${l ? dx / l * k * .7 : 0}px,${l ? dy / l * k * .7 : 0}px)`; if (l > 80) { const f = (l - 80) / l; t.o[0] += (e.clientX - t.o[0]) * f; t.o[1] += (e.clientY - t.o[1]) * f; } }
  knob(z, t) { const k = z.querySelector('.c-knob'); if (k) k.style.transform = `translateX(${this.st * 46}px)`; }
  move(e) {
    const t = this.tch.get(e.pointerId); if (!t) return; t.x = e.clientX; t.y = e.clientY; const now = performance.now(); t.pts.push([t.x, t.y, now]); if (t.pts.length > 60) t.pts.shift();
    if (t.b !== null && this.def?.look) { let dx = e.clientX - (t.lx ?? t.x0), dy = e.clientY - (t.ly ?? t.y0); t.lx = e.clientX; t.ly = e.clientY; if (this.turned()) [dx, dy] = [dy, -dx]; this.lk[0] += dx * 5; this.lk[1] += dy * 5; } /* aim while holding fire */
    else if (t.b !== null) { const h = this.hitTest(e), q = h?.closest('[data-b]') || (h?.closest('[data-z=near],.c-face,.c-wheelr') ? this.near(e) : null), n = q?.dataset.b; if (n && n !== t.b) { t.el.classList.remove('on'); this.press(t.b, 0); t.b = n; t.el = q; q.classList.add('on'); this.press(n, 1); } }
    else if (t.z === 'steer') { const c = this.turned() ? e.clientY : e.clientX, v = clamp((c - t.c) / 62, -1.25, 1.25); if (Math.abs(v) > 1.2) t.c = c - Math.sign(v) * 74; this.st = clamp(Math.sign(v) * Math.pow(Math.abs(v), 1.2), -1, 1); this.knob(t.el, t); }
    else if (t.z === 'stick') this.stick(t, e);
    else if (t.z === 'look') { let dx = e.clientX - t.lx, dy = e.clientY - t.ly; t.lx = e.clientX; t.ly = e.clientY; if (this.turned()) [dx, dy] = [dy, -dx]; this.lk[0] += dx * 5; this.lk[1] += dy * 5; }
    else if (t.z === 'track') { this.pt = [clamp(t.p0[0] + (t.x - t.x0) / t.r.width * 1.25, 0, 1), clamp(t.p0[1] + (t.y - t.y0) / t.r.height * 1.1, 0, 1), 1]; }
    else if ((t.z === 'racket' || t.z === 'hit') && !t.done && Math.hypot(t.x - t.x0, t.y - t.y0) > 26) { t.done = 1; this.flick(t, 3); }
  }
  flick(t, kind) { const dt = Math.max(8, performance.now() - t.t0), dx = t.x - t.x0, dy = t.y0 - t.y, l = Math.hypot(dx, dy) || 1; this.swing({ p: clamp(l / dt / 1.3, .25, 1), d: dx / l, v: dy / l, c: 0 }, kind); }
  up(e) {
    const t = this.tch.get(e.pointerId); if (!t) return; this.tch.delete(e.pointerId); t.el?.classList.remove('on'); if (t.b !== null) return this.press(t.b, 0); const now = performance.now(), dt = now - t.t0;
    if (t.z === 'stick') { this.x = this.y = 0; const n = t.el.querySelector('.c-nub'); if (n) n.style.transform = ''; const b = t.el.querySelector('.c-base'); b.style.left = b.style.top = ''; } else if (t.z === 'steer') { this.st = 0; this.knob(t.el, t); } else if (t.z === 'track') { if (dt < 260 && Math.hypot(t.x - t.x0, t.y - t.y0) < 9) { this.press('A', 1); setTimeout(() => this.press('A', 0), 60); } }
    else if (t.z === 'racket' || t.z === 'hit') { this.press('A', 0); if (!t.done && dt < (t.z === 'hit' ? 230 : 420)) this.swing({ p: .55, d: 0, v: .2, c: 0 }, 3); }
    else if (t.z === 'swipe' || t.z === 'club' && !Motion.on) { if (t.z === 'club') this.press('A', 0); // the upward stroke only: ignore any pull-back before it
      let lo = 0; t.pts.forEach((p, i) => { if (p[1] >= t.pts[lo][1]) lo = i; }); const P = t.pts.slice(lo), a = P[0], b = P[P.length - 1], dx = b[0] - a[0], dy = a[1] - b[1]; if (this.def?.putt && t.z === 'club') { if (dy > 12) this.swing({ p: clamp(dy / ((t.r?.height || 300) * .7), 0, 1), d: clamp(dx / Math.max(dy, 40), -1, 1) * .5, v: 1, c: 0 }, 2); return; } if (dy < 60 || dy < Math.abs(dx) * .8 || P.length < 3) return;
      const i1 = Math.max(0, P.length - 1 - Math.max(2, P.findLastIndex ? P.length - 1 - P.findLastIndex(p => b[2] - p[2] > 130) : 5)), c = P[i1], sp = Math.hypot(b[0] - c[0], b[1] - c[1]) / Math.max(10, b[2] - c[2]), L = Math.hypot(dx, dy); let area = 0; for (let i = 1; i < P.length; i++) area += (P[i][0] - a[0]) * (P[i - 1][1] - a[1]) - (P[i - 1][0] - a[0]) * (P[i][1] - a[1]);
      this.swing({ p: clamp((sp - .25) / 2.3, 0, 1), d: clamp(dx / dy, -1, 1), v: 1, c: clamp(-area / (L * L) * 6, -1, 1) }, 2);
    } else if (t.z === 'pend' || t.z === 'club') { this.press('A', 0); const gf = t.z === 'club', pt = gf && this.def?.putt, H = Motion.hist.filter(h => now - h[0] < (gf ? 1100 : 380) && h[0] >= (t.at || 0)); let pk = 0, at = now, ro = 0, n = 0, yw = Motion.yaw; for (const h of H) if (h[1] > pk) { pk = h[1]; at = h[0]; yw = h[5] ?? yw; } for (const h of H) if (gf ? Math.abs(h[0] - at) < 70 : now - h[0] < 170) { ro += h[2]; n++; } if (pk < (pt ? 24 : 140)) return; this.swing({ p: pt ? clamp((pk - 18) / 250 * (Store.me?.sens || 1), 0, 1) : clamp((pk - 140) / ((Store.me?.cal || 900) * .66 - 80) * (Store.me?.sens || 1), 0, 1), d: clamp(-yw / 40, -1, 1) * .5, v: 1, c: clamp((n ? ro / n : 0) / 330, -1, 1) }, 2); }
  }
  poll() { if (!Motion.on) return; if (this.def?.k === 'wheel') { this.st = Motion.wheel; const k = this.box.querySelector('.c-knob'); if (k) k.style.transform = `rotate(${this.st * 45}deg)`; this.press('up', Motion.flick ? 1 : 0); } else if (this.def?.k === 'pad' && this.def.look && this.def.look !== 2 && Store.dev.gyro !== 'off') { const now = performance.now(), dt = clamp((now - (this.gt || now)) / 1000, 0, .05); this.gt = now; const aim = (Store.dev.gyro || 'aim') === 'aim' && this.def.fps; if (aim && !(this.b & 16) && !this.def.am || this.b & 512 && this.def.fps) return; const r = this.turned() || innerWidth > innerHeight, w = Motion.w, yr = V.dot(w, Motion.up), pr = r ? w[1] * -Motion.sg : w[0], sf = v => { const a = Math.abs(v); return a < 3 ? v * (a / 3) * (a / 3) : v; }, u = 27.8 * (Store.dev.gsen || 2) * dt; this.lk[0] -= sf(yr) * u; this.lk[1] -= sf(pr) * u; } else if (this.def?.k === 'blade') { this.x = clamp(-Motion.up[0], -1, 1); this.y = clamp(Motion.up[1], -1, 1); } else if (this.def?.k === 'box' || this.def?.k === 'hoop') { this.x = clamp(Math.abs(Motion.up[0]) < .22 ? 0 : -Motion.up[0] * 1.5, -1, 1); this.y = Motion.up[2] < -.35 ? -1 : 0; } else if (this.def?.k === 'menu') this.pt = [Motion.px * .5 + .5, Motion.py * .5 + .5, 1]; }
  /* compact message for the screen */
  msg() { return { b: this.b, k: this.k.join('.'), t: Math.round(this.st * 100), p: [Math.round(this.pt[0] * 1000), Math.round(this.pt[1] * 1000), this.pt[2]], w: this.w.join(','), j: [Math.round(this.x * 100), Math.round(this.y * 100)], q: [Math.round(this.lk[0]) & 65535, Math.round(this.lk[1]) & 65535], m: Motion.on ? 1 : 0 }; }
}

/* a swing goes to whichever controller is in use: this phone as a remote, or the game on this very screen */
Motion.onswing = g => { const c = UI.mode === 'phone' ? Phone.ctl : UI.playing ? Local.ctl : null; if (c?.def && ['racket', 'blade', 'box', 'hoop', 'club'].includes(c.def.k)) c.swing(g, 1); };

/* ---------- the screen's view of one player's controller ---------- */
class Pad {
  constructor(id, kind, who) { this.id = id; this.kind = kind; this.b = 0; this.k = null; this.hits = {}; this.st = 0; this.sw = []; this.wn = null; this.px = .5; this.py = .5; this.ptr = 0; this.at = 0; this.live = true; this.bz = 0; this.x = 0; this.y = 0; this.lq = null; this.dl = [0, 0]; this.def = { k: 'wait', big: 'Connected', sub: '' }; this.who(who); }
  who(w) { this.name = cleanName(w.name); this.color = cleanColor(w.color); this.emoji = cleanEmoji(w.emoji); this.look = cleanLook(w.look); }
  feed(m) { // untrusted: every value is range-checked
    this.b = (m.b | 0) & 8191; const k = String(m.k || '').split('.').slice(0, 13).map(v => (v | 0) & 63); if (this.k) k.forEach((v, i) => { const d = v - (this.k[i] || 0) & 63; if (d && d < 12) this.hits[BTN[i]] = Math.min(4, (this.hits[BTN[i]] || 0) + d); }); this.k = k; this.st = clamp((+m.t || 0) / 100, -1, 1);
    if (Array.isArray(m.j)) { this.x = clamp(+m.j[0] / 100 || 0, -1, 1); this.y = clamp(+m.j[1] / 100 || 0, -1, 1); } this.mo = m.m ? 1 : 0; if (Array.isArray(m.q)) { const q = m.q.slice(0, 2).map(v => v & 65535); if (this.lq) for (let i = 0; i < 2; i++) { let d = q[i] - this.lq[i]; if (d > 32768) d -= 65536; if (d < -32768) d += 65536; if (Math.abs(d) < 6000) this.dl[i] += d; } this.lq = q; }
    if (Array.isArray(m.p)) { this.px = clamp(+m.p[0] / 1000 || 0, 0, 1); this.py = clamp(+m.p[1] / 1000 || 0, 0, 1); this.ptr = m.p[2] ? 1 : 0; }
    const w = String(m.w || '').split(',').map(Number); if (w.length === 6 && w.every(isFinite)) { if (this.wn !== null && w[0] !== this.wn) this.sw.push({ kind: w[1], p: clamp(w[2], 0, 1), d: clamp(w[3], -1, 1), v: clamp(w[4], -1, 1), c: clamp(w[5], -1, 1) }); this.wn = w[0]; } if (this.sw.length > 3) this.sw.shift(); this.at = performance.now();
  }
  down(n) { return !!(this.b & 1 << BTN.indexOf(n)); }
  hit(n) { if (this.hits[n] > 0) { this.hits[n]--; return true; } return false; }
  swing() { return this.sw.shift(); }
  flush() { this.hits = {}; this.sw = []; this.dl = [0, 0]; }
  drag() { const d = this.dl; this.dl = [0, 0]; return d; }
  buzz(p) { this.bz = (this.bz + 1) % 1000; this.bp = p || 1; if (this.kind === 'local' && Store.me?.vib) navigator.vibrate?.(p === 3 ? [40, 30, 80] : p === 2 ? 45 : 16); }
  set(def) { this.def = def; }
}
/* Player at the screen itself: touch layer, keyboard and any plugged-in gamepad, merged. */
const Local = {
  pad: null, ctl: null, keys: {}, kb: new Pad('kb', 'local', {}), charge: -1, spin: 0, usedTouch: matchMedia('(pointer:coarse)').matches,
  init(box) {
    this.ctl = new Ctl(box, true); addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.usedTouch = true; document.body.classList.add('touch'); } }, true); if (this.usedTouch) document.body.classList.add('touch');
    const K = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'L', KeyD: 'R', KeyW: 'W', KeyS: 'S', Space: 'space', ShiftLeft: 'shift', ShiftRight: 'shift', KeyE: 'E', Enter: 'enter', KeyQ: 'Q', KeyX: 'E', KeyJ: 'J', KeyK: 'K', KeyL: 'M', KeyU: 'U', KeyI: 'I', KeyR: 'r', KeyG: 'g', KeyF: 'f', KeyC: 'c', KeyT: 't' };
    addEventListener('keydown', e => { if (e.target.closest?.('input,textarea')) return; const k = K[e.code]; if (k && !e.repeat) { this.keys[k] = 1; this.key(k, 1); } if (UI.playing && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { const k = K[e.code]; if (k) { this.keys[k] = 0; this.key(k, 0); } }); addEventListener('blur', () => { for (const k in this.keys) if (this.keys[k]) { this.keys[k] = 0; this.key(k, 0); } });
  },
  key(k, d) {
    const p = this.pad; if (!p || !UI.playing) return; const def = p.def.k, C = this.ctl;
    if (def === 'pad' && p.def.fps) { const m = { space: 'A', c: 'B', shift: 'B', r: 'X', g: 'Y', Q: 'up', f: 'left', J: 'left', t: 'down', E: 'R', U: 'L' }[k]; if (m) C.press(m, d); return; } if (def === 'pad') { const m = { space: 'A', J: 'B', K: 'X', M: 'Y', enter: 'Y', shift: 'L', E: 'R', U: 'L', I: 'R', Q: p.def.ex ? 'up' : 'X' }[k]; if (m && (p.def[m] || p.def.ex?.some(q => q[0] === m))) C.press(m, d); return; } if (def === 'vote') { if (['left', 'right', 'up'].includes(k)) C.press(k, d); return; }
    if (def === 'club') { if (['left', 'right', 'up', 'down'].includes(k)) C.press(k, d); if (k === 'L' || k === 'R') C.press(k === 'L' ? 'left' : 'right', d); if (k === 'space' || k === 'enter') { if (d) { this.charge = performance.now(); C.press('A', 1); } else if (this.charge > 0) { const p = this.power(); this.charge = -1; C.press('A', 0); C.swing({ p, d: 0, v: 1, c: 0 }, 2); } } return; }
    if (def === 'blade' || def === 'box' || def === 'hoop') { if (def === 'hoop' && (k === 'K' || k === 'L')) { C.press(k === 'K' ? 'X' : 'Y', d); return; } if (k === 'space' || k === 'shift') { C.press(k === 'space' ? 'A' : 'B', d); if (d && k === 'space' && def === 'hoop') this.charge = performance.now(); } if (d) { const g = { J: [.8, -1, 0], M: [.8, 1, 0], I: [.8, 0, 1], K: [.8, 0, -1], U: [.8, -.7, .7], enter: [.9, 0, .1] }[k]; if (g) C.swing({ p: g[0], d: g[1], v: g[2], c: 0 }, 3); } return; }
    if (def === 'wheel') { const m = { up: 'A', W: 'A', down: 'B', S: 'B', space: 'R', shift: 'R', E: 'X', enter: 'X', Q: 'Y' }[k]; if (m) C.press(m, d); if ((k === 'up' || k === 'W') && d) C.press('up', 1), C.press('up', 0); }
    else if (def === 'bowl') { if (['left', 'right', 'L', 'R'].includes(k)) C.press(k, d); if ((k === 'Q' || k === 'E') && d) { C.press(k === 'E' ? 'up' : 'down', 1); C.press(k === 'E' ? 'up' : 'down', 0); } if (k === 'up' && d) this.spin = clamp(this.spin + .25, -1, 1); if (k === 'down' && d) this.spin = clamp(this.spin - .25, -1, 1); if (k === 'space' || k === 'enter') { if (d) this.charge = performance.now(); else if (this.charge > 0) { const p = this.power(); this.charge = -1; C.swing({ p, d: 0, v: 1, c: this.spin }, 2); } } }
    else if (def === 'racket') { if (['up', 'down', 'left', 'right'].includes(k)) C.press(k, d); if (d) { const g = { space: [.6, .2], enter: [.6, .2], W: [.7, .9], S: [.5, -.9], E: [1, .1], shift: [1, .1] }[k]; if (g) C.swing({ p: g[0], d: 0, v: g[1], c: 0 }, 1); } }
    else { const m = { left: 'left', right: 'right', L: 'left', R: 'right' }[k]; if (m) C.press(m, d); else if (d && (k === 'space' || k === 'enter')) { C.press('A', 1); C.press('A', 0); } }
  },
  mouse(on) { this.ml = on; if (!this.mb) { this.mb = 1; document.addEventListener('mousemove', e => { if (this.ml && document.pointerLockElement) { this.ctl.lk[0] += e.movementX * 4; this.ctl.lk[1] += e.movementY * 4; } }); $('#gl').addEventListener('mousedown', e => { if (!this.ml) return; if (document.pointerLockElement) { this.ctl.press(e.button === 2 ? 'L' : 'R', 1); } else try { const r = $('#gl').requestPointerLock?.(); r?.catch?.(() => { }); } catch (x) { } }); addEventListener('mouseup', e => { if (this.ml) { this.ctl.press('R', 0); this.ctl.press('L', 0); } }); addEventListener('contextmenu', e => this.ml && e.preventDefault()); } if (!on && document.pointerLockElement) document.exitPointerLock?.(); },
  power() { if (this.charge < 0) return 0; const t = (performance.now() - this.charge) / 900; return 1 - Math.abs(t % 2 - 1); },
  step(dt) {
    const p = this.pad; if (!p) return; const C = this.ctl; C.poll(); if (UI.playing && (C.def?.k !== p.def.k || Motion.on !== this.wasMo || JSON.stringify(p.def) !== this.dj)) { this.wasMo = Motion.on; this.dj = JSON.stringify(p.def); C.set(p.def); }
    const fps = p.def.fps; if (fps) { C.lk[0] += ((this.keys.right || 0) - (this.keys.left || 0)) * dt * 4200; C.lk[1] += ((this.keys.down || 0) - (this.keys.up || 0)) * dt * 2600; } const kx = (!fps && this.keys.right || this.keys.R ? 1 : 0) - (!fps && this.keys.left || this.keys.L ? 1 : 0); if (p.def.k === 'wheel') this.ks = damp(this.ks || 0, kx, 9, dt); const m = C.msg(); if (['pad', 'blade', 'box', 'hoop'].includes(p.def.k)) { const ky = (!fps && this.keys.up || this.keys.W ? 1 : 0) - (!fps && this.keys.down || this.keys.S ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); m.j = [Math.round(kx / l * 100), Math.round(ky / l * 100)]; } }
    let gp = null; try { gp = [...navigator.getGamepads()].find(g => g && g.connected); } catch (e) { } if (gp && UI.playing) { const B = i => gp.buttons[i]?.pressed; const map = p.def.k === 'wheel' ? { A: B(0) || B(7), B: B(1) || B(6), R: B(5) || B(4), X: B(2) || B(3), Y: B(10), up: B(0) } : p.def.k === 'pad' ? { A: B(0), B: B(1), X: B(2), Y: B(3), L: B(4) || B(6), R: B(5) || B(7) } : { A: B(0), left: B(14), right: B(15), up: B(12), down: B(13), L: B(4), R: B(5) }; for (const n in map) if (!!map[n] !== !!this['g' + n]) { this['g' + n] = map[n]; C.press(n, map[n]); } const ax = gp.axes[0] || 0; if (Math.abs(ax) > .12) m.t = Math.round(ax * 100); const ay = gp.axes[1] || 0; if (Math.hypot(ax, ay) > .18) m.j = [Math.round(ax * 100), Math.round(-ay * 100)]; const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0; if (Math.hypot(rx, ry) > .14) { C.lk[0] += rx * Math.abs(rx) * dt * 2600; C.lk[1] += ry * Math.abs(ry) * dt * 1900; } }
    if (Math.abs(this.ks || 0) > .02 && p.def.k === 'wheel') m.t = Math.round(clamp(this.ks, -1, 1) * 100); p.feed(m);
  },
};

/* One button that walks through whatever this phone needs before its sensors can be read. */
function motionBtn(label, done, cls = 'sm') {
  const b = el('button.btn.' + cls, { 'data-f': 1, onclick: async () => { AU.start(); const t = b.textContent; b.disabled = true; b.textContent = 'Checking the sensors'; const r = await Motion.start(); b.disabled = false; b.textContent = t; if (r === 'on') { AU.play('point'); return done(); } if (r === 'tap') { b.textContent = 'Allowed. Tap once more to turn it on'; return; } motionHelp(r, b.closest('.ph-mid,.sbody,.pscroll')?.querySelector('#mohelp')); } }, label); return b;
}
function motionHelp(why, box) {
  const url = UI.mode === 'phone' ? joinUrl(Phone.code) : inClaude() ? HOME_URL : location.href, copy = el('button.btn.sm', { 'data-f': 1, onclick: () => navigator.clipboard?.writeText(url).then(() => { copy.textContent = 'Copied'; }).catch(() => { copy.replaceWith(el('code.lnk', url)); }) }, 'Copy the link');
  const T = why === 'app' ? (inClaude() ? ['Motion needs a browser', 'The Claude app doesn’t let pages read a phone’s movement. Copy the link, open Safari or Chrome, paste it in the address bar, and sign in to Claude there. Touch controls work here right now.', copy] : ['This device has no motion sensors', 'Touch controls do everything too.']) : why === 'denied' ? ['Motion is switched off for this page', isIOS ? 'Close this tab and open the page again to be asked once more, or check Settings, Apps, Safari, Motion & Orientation Access.' : 'Tap the icon beside the web address, allow Motion sensors, then reload.'] : ['No readings are arriving', isIOS ? 'In Settings, open Apps, then Safari, and switch on Motion & Orientation Access. Then reload this page.' : 'In the browser’s site settings, allow Motion sensors. Then reload this page.'];
  box ? box.replaceChildren(el('div.note', el('b', T[0]), el('p', T[1]), T[2] || null)) : UI.toast(T[0]);
}

/* ---------- this device as a phone controller ---------- */
const Phone = {
  link: null, ctl: null, code: '', bz: null, host: null, sent: '',
  open(code) {
    UI.mode = 'phone'; Store.dev.role = 'phone'; Store.save(); document.body.classList.add('is-phone'); $('#phone').hidden = false; R.off = true; AU.song = null; AU.scene('phone'); if (code) this.join(code); else this.ask();
  },
  leave() { this.link?.close(); this.link = null; this.host = null; cancelAnimationFrame(this.raf); clearInterval(this.iv); $('#phone').hidden = true; document.body.classList.remove('is-phone'); R.off = false; try { sessionStorage.removeItem('parlor.join'); } catch (e) { } UI.mode = 'screen'; UI.start(); },
  view(...k) { $('#phone').replaceChildren(el('div.ph', ...k)); },
  bar(t) { return el('header.ph-bar', el('button.ibtn', { onclick: () => this.leave(), 'aria-label': 'Leave' }, icon('back')), el('b', t), el('span.ph-me.em', { style: `--c:${Store.me.color}` }, face(Store.me))); },
  ask(err) {
    const inp = el('input#code.code-in', { maxlength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCDE', 'aria-label': 'Room code' }), go = () => { const c = cleanCode(inp.value); c.length === 5 ? this.join(c) : inp.focus(); }; inp.addEventListener('input', () => { inp.value = cleanCode(inp.value); if (inp.value.length === 5) go(); });
    const rec = Store.dev.recent.slice(0, 4);
    this.view(this.bar('Join a room'), el('div.ph-mid', el('h1', 'Type the code on the big screen'), inp, err ? el('p.err', err) : null, el('button.btn.pri.wide', { onclick: go }, 'Join'), el('button.btn.wide', { onclick: () => { AU.play('click'); Scan.open(); } }, icon('qr', 22), 'Scan the square on the screen'), el('p.quiet', 'Or point this phone’s camera at the square code on the screen.'), el('div#near'), rec.length ? el('div.recent', el('h2', 'Recent rooms'), rec.map(r => el('button.btn', { onclick: () => this.join(r.c) }, r.c, el('small', ' with ' + r.h)))) : null)); setTimeout(() => inp.focus(), 60); const near = UI.onnear = () => { const b = $('#near'), H = (Room.near || []).filter(h => h && cleanCode(h.c).length === 5 && !Friends.blocked(String(h.i))); if (b) b.replaceChildren(...(H.length ? [el('h2', 'Open right now'), ...H.slice(0, 4).map(h => el('button.btn.wide.pri', { onclick: () => this.join(cleanCode(h.c)) }, `${cleanEmoji(h.e)} ${cleanName(h.n)}’s room`))] : [])); }; Room.lobby().then(() => Room.shout()); near();
  },
  join(code) {
    this.code = code; this.link?.close(); try { sessionStorage.setItem('parlor.join', code); } catch (e) { }
    const L = this.link = makeLink(code, 'pad'); L.onstatus = (s, w) => this.status(s, w); L.onpeers = m => this.hear(m); this.ctl ||= new Ctl(el('div'), false); L.set(this.card()); L.open(); this.host = null; this.wait('Looking for room ' + code); this.seen = 0;
    clearTimeout(this.to); this.to = setTimeout(() => { if (!this.host && this.link === L) this.wait('Still looking for room ' + code, 'Check the code, and that the big screen still shows it.' + (inClaude() ? ' Both devices need to be signed in to Claude and able to open this page.' : ''), true); }, 9000);
  },
  card() { const a = Store.me; let s = ''; try { s = sessionStorage.getItem('parlor.sid') || ''; if (!s) sessionStorage.setItem('parlor.sid', s = uid(6)); } catch (e) { } this.sid = s || (this.sid || uid(6)); return { r: 'pad', v: 1, s: this.sid, i: a.id, n: a.name, c: a.color, e: a.emoji, l: a.look, kt: kitStr(cleanKit(a.kit)), rd: 0 }; },
  wait(t, sub, again) { this.phase = 'wait'; this.view(this.bar('Room ' + this.code), el('div.ph-mid', el('div.dots', el('i'), el('i'), el('i')), el('h1', t), sub ? el('p', sub) : null, again ? el('button.btn', { onclick: () => { this.link.close(); this.ask(); } }, 'Type a different code') : null)); },
  status(s, w) { if (s === 'none') { this.phase = 'bad'; this.view(this.bar('Room ' + this.code), el('div.ph-mid', el('h1', 'This phone can’t connect here'), el('p', w === 'signin' ? 'Open this page signed in to Claude, with an account it is shared with, then try again.' : w === 'browser' ? 'This browser is missing the connection feature the game needs. Try Safari or Chrome.' : 'The connection service did not answer. Check the internet and try again.'), el('button.btn.pri', { onclick: () => this.join(this.code) }, 'Try again'), el('button.btn', { onclick: () => this.leave() }, 'Play on this phone instead'))); } },
  hear(m) {
    let h = null; for (const p of m.values()) if (p.st.r === 'host' && p.st.c === this.code) h = p.st; if (!h) { if (this.host && !this.lost) { this.lost = setTimeout(() => { this.lost = 0; if (!this.now) { this.host = null; this.wait('The big screen has gone', 'It will reconnect by itself if it comes back.', true); } }, 3500); } this.now = null; return; }
    clearTimeout(this.lost); this.lost = 0; this.now = h; const first = !this.host; this.host = h; if (h.bl) { this.link.close(); return this.ask('You can’t join that room.'); }
    if (first) { const R0 = Store.dev.recent = Store.dev.recent.filter(r => r.c !== this.code); R0.unshift({ c: this.code, h: cleanName(h.hn) }); R0.length = Math.min(R0.length, 6); Store.save(); this.gate(); } this.friends(h); this.apply();
  },
  friends(h) { for (const f of Array.isArray(h.pl) ? h.pl.slice(0, 8) : []) if (f && f.i && f.i !== Store.me.id) Friends.met(f); },
  gate() { /* the tap that is allowed to ask for motion */
    if (this.phase === 'play') return; this.phase = 'gate'; const no = Motion.blocked, ok = () => Store.me.cal ? this.play() : this.setup(() => this.play());
    this.view(this.bar('Room ' + this.code), el('div.ph-mid', el('div.badge-lg.em', { style: `--c:${Store.me.color}` }, face(Store.me)), el('h1', `You’re in, ${Store.me.name}`), el('div.col', no ? null : Motion.on ? el('button.btn.pri.wide', { onclick: ok }, 'Start') : motionBtn('Join with motion controls', ok, 'pri.wide'), el('button.btn.wide' + (no ? '.pri' : ''), { onclick: () => { AU.start(); this.play(); } }, Motion.on ? 'Use touch instead' : 'Join with touch controls')), el('div#mohelp'), el('p.quiet', 'Swinging? Hold the phone firmly, clear some space, and use a strap or case. Never let go of it.')));
    if (no) motionHelp('app', $('#mohelp')); UI.motionNews = () => { if (this.phase === 'gate' && Motion.blocked !== no) this.gate(); };
  },
  /* fifteen friendly seconds: rest, point, one comfortable swing. Power is then scaled to that swing. */
  setup(done) {
    this.phase = 'setup'; const steps = [['Hold still', 'Rest the phone in your hand for a moment.'], ['Point at the big screen', 'This becomes the middle.'], ['Make one comfortable swing', 'As hard as you’d like to swing all evening. Hold on tight.']]; let i = 0, t0 = performance.now(), pk = 0; const m = el('i.meter', el('i')), show = () => this.view(this.bar('Quick setup'), el('div.ph-mid', el('h1', steps[i][0]), el('p', steps[i][1]), m, i === 1 ? el('button.btn.pri.wide', { onclick: next }, 'Pointing at it') : null, el('button.btn', { onclick: end }, 'Skip'))), end = () => { clearInterval(iv); done(); }, next = () => { if (i === 1) Motion.centre(); i++; t0 = performance.now(); pk = 0; AU.play('point'); if (i > 2) { return end(); } show(); };
    const iv = setInterval(() => { const w = Motion.w, tip = Math.hypot(w[0], w[2]), t = (performance.now() - t0) / 1000; if (i === 0) { if (V.len(w) > 25) t0 = performance.now(); m.firstChild.style.width = clamp(t / 1.5, 0, 1) * 100 + '%'; if (t > 1.5) next(); } else if (i === 2) { pk = Math.max(pk, tip); m.firstChild.style.width = clamp(pk / 1400, 0, 1) * 100 + '%'; if (pk > 320 && tip < pk * .3) { Store.me.cal = clamp(Math.round(pk), 420, 1800); Store.save(); navigator.vibrate?.(40); next(); } } }, 30); show();
  },
  /* live readings, for checking a phone */
  check() {
    const bx = el('div'), out = el('pre.diag'), c = new Ctl(bx, false); let sw = 'none yet', n = 0; bx.className = 'ctl'; const old = Motion.onswing; Motion.onswing = g => { n++; sw = `${Math.round(g.p * 100)}% ${g.v > .5 ? 'upward' : g.v < -.5 ? 'downward' : g.d > 0 ? 'right' : 'left'}`; }; const f = v => v.map(x => x.toFixed(1).padStart(7)).join(' '); $('#phone').hidden = false; document.body.classList.add('is-phone');
    const iv = setInterval(() => { out.textContent = `motion      ${Motion.on ? 'on' : 'off'}\nup          ${f(Motion.up)}\nturning     ${f(Motion.w)}\nwheel       ${Motion.wheel.toFixed(2)}\npointer     ${f([Motion.px, Motion.py])}\nswings      ${n}, last ${sw}\ntouches     ${tc.size}\nroom        ${Room.link?.status || this.link?.status || 'none'}\nfull swing  ${Store.me?.cal || 'not set'}`; }, 60), tc = new Map(), z = el('div.c-zone', el('p', 'Touch here with several fingers')); for (const t of ['pointerdown', 'pointermove']) z.addEventListener(t, e => { e.preventDefault(); if (e.buttons) tc.set(e.pointerId, 1); }); for (const t of ['pointerup', 'pointercancel']) z.addEventListener(t, e => tc.delete(e.pointerId)); const quit = () => { clearInterval(iv); Motion.onswing = old; $('#phone').hidden = true; document.body.classList.remove('is-phone'); };
    $('#phone').replaceChildren(el('div.ph', el('header.ph-bar', el('button.ibtn', { onclick: quit, 'aria-label': 'Close' }, icon('back')), el('b', 'Controller check')), el('div.ph-mid', out, z, el('button.btn.pri', { onclick: async e => { const b = e.currentTarget; const r = await Motion.start(); b.textContent = { on: 'Motion is on', tap: 'Tap once more', denied: 'Motion was not allowed', app: 'Not possible in this app', silent: 'No readings arrived' }[r]; } }, 'Turn on motion'), el('button.btn', { onclick: () => { clearInterval(iv); Motion.onswing = old; this.setup(quit); } }, 'Set up my swing again'))));
  },
  play() {
    this.phase = 'play'; AU.song = null; AU.scene('phone'); navigator.wakeLock?.request('screen').then(w => this.wl = w).catch(() => { }); const box = el('div'); this.ctl = new Ctl(box, false); this.link.set({ rd: 1, ...this.ctl.msg() }); this.sent = ''; const dot = el('span.sig', { title: 'Connection' });
    $('#phone').replaceChildren(el('div.ph.ph-play', { style: `--c:${Store.me.color}` }, el('header.ph-bar', el('button.ibtn', { onclick: () => this.leave(), 'aria-label': 'Leave the room' }, icon('back')), el('b', Store.me.name), dot, el('button.ibtn.frb', { 'data-dot': '', onclick: () => { AU.play('click'); UI.sheetFriends(); }, 'aria-label': 'Friends' }, icon('friends')), el('button.ibtn.cam', { onclick: () => { this.ctl.press('snap', 1); this.ctl.press('snap', 0); this.ctl.on(); AU.play('shutter'); navigator.vibrate?.(20); }, 'aria-label': 'Take a photo of the game' }, icon('camera')), el('button.ibtn', { onclick: () => { this.ctl.press('menu', 1); this.ctl.press('menu', 0); this.ctl.on(); }, 'aria-label': 'Pause' }, icon('pause'))), box)); this.ctl.key = ''; this.apply();
    const flush = f => { const m = this.ctl.msg(), j = JSON.stringify(m); if (j !== this.sent || f) { this.sent = j; this.link?.set(m); } }; this.ctl.on = () => flush(true); clearInterval(this.iv); this.iv = setInterval(() => { this.ctl.poll(); flush(); dot.className = 'sig ' + (this.link?.status || ''); }, 24);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.phase === 'play') navigator.wakeLock?.request('screen').catch(() => { }); });
  },
  /* the phone's own speaker answers in the voice of whatever it is pretending to be */
  beep(q) { const T = { racket: ['tap', 'racket', 'racketgood'], bowl: ['tap', 'pin', 'crack'], club: ['tap', 'iron', 'drive'], blade: ['tap', 'foam', 'foamb'], box: ['tap', 'glove', 'gloveb'], hoop: ['tap', 'rim', 'swish'], wheel: ['coin', 'boost', 'crash'], pad: ['click', 'hitlight', 'hit'] }[this.ctl?.def?.k]; const n = T ? T[clamp((q | 0) - 1, 0, 2)] : q === 3 ? 'point' : 'click'; AU.play(n === 'tap' ? 'click' : n, 0, T ? .8 : .6); },
  apply() {
    if (this.phase !== 'play' || !this.host) return; const me = this.host.to?.[this.sid]; if (!me) return this.ctl.set({ k: 'wait', big: 'You’re next in line', sub: 'The room is full. You’ll join in when a place opens.' }); if (me.d && typeof me.d === 'object') { this.ctl.set(me.d); $('#phone .ph')?.classList.toggle('idle', ['menu', 'wait', 'lobby'].includes(me.d.k)); }
    if (this.bz !== null && me.z !== this.bz) { if (Store.me.vib) navigator.vibrate?.(me.q === 3 ? [40, 30, 90] : me.q === 2 ? 50 : 20); this.beep(me.q); const b = $('#phone .ph'); b?.classList.remove('flash'); void b?.offsetWidth; b?.classList.add('flash'); } this.bz = me.z;
    if (typeof me.a === 'string' && me.a !== this.aw) { this.aw = me.a; const [, k, g, v] = me.a.split('|'), G = GAMES[g]; if (k === 'k') { Store.me.kit = cleanKit(g); Store.save(); } if (G && k === 'g') { const q = Store.me.stats[g] ||= { plays: 0, wins: 0 }; q.plays++; if (v === '1') q.wins++; Store.save(); } else if (G && k === 'b') { const d = G.badges.find(x => x[0] === v); if (d && !Store.me.badges[g + '.' + v]) { Store.me.badges[g + '.' + v] = Date.now(); Store.save(); AU.play('badge'); UI.toast('New medal: ' + d[1], null, null, 'cup'); } } }
  },
};
