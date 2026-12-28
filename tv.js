'use strict';
/* ---------- bots or just friends ---------- */
/* how many people a mode needs when the computer is not playing. Anything not listed is fine alone or is played against the computer by design */
const NEEDP = { kart: { race: 2, cup: 2, team: 2, battle: 2 }, tennis: { single: 2, double: 4 }, fighter: { versus: 2, bracket: 2 }, brawl: { stock: 2, time: 2, team: 2 }, rocket: { match: 2 }, puzzle: { party: 2 }, hoops: { three: 2, copy: 2 }, golf: { match: 2, scram: 2 }, swords: { duel: 2, quick: 2 }, boxing: { versus: 2 }, soccer: { match: 2, five: 2, pens: 2 }, traps: { match: 2, code: 2 }, ragdoll: { ffa: 2, teams: 2, soccer: 2 }, shooter: { ffa: 2, team: 2, zone: 2, carry: 2, rounds: 2, ladder: 2 } };
/* sides have to be even, so one bot steps in for an odd number of people */
const EVENG = { rocket: ['match'], ragdoll: ['teams', 'soccer'], shooter: ['team', 'zone', 'carry', 'rounds'], hoops: ['three'], golf: ['scram'], brawl: ['team'] };
const Bots = {
  get on() { return Store.dev.bots !== false; }, set(v) { Store.dev.bots = !!v; Store.save(); AU.play(v ? 'join' : 'point', 0, .7); },
  need: (id, m) => NEEDP[id]?.[m] || 1,
  /* with bots off, settings about bots only get in the way */
  hides(id, m, o) { return !this.on && (['cpu', 'field'].includes(o.id) || ['lvl', 'rival'].includes(o.id) && !!NEEDP[id]?.[m] || o.id === 'size' && ['rocket', 'shooter'].includes(id)); },
  /* the same settings with the computer's places taken out */
  strip(id, O) { const o = { ...O, nb: 1 }; if (['kart', 'hoops'].includes(id)) o.field = 1; if (id === 'golf' || id === 'bowling') o[id === 'golf' ? 'field' : 'cpu'] = 0; if (id === 'brawl') o.field = 2; if (id === 'traps' || id === 'ragdoll') o.cpu = 0; if (id === 'rocket') { o.size = 1; o.team = 'vs'; } if (id === 'shooter') { o.size = 1; o.co = 0; } if (id === 'soccer') o.sides = 'vs'; if (id === 'tennis') o.team = 'vs'; return o; },
  row(id, f) { const b = el('div.botrow'), draw = () => b.replaceChildren(UI.seg([[true, 'Friends and bots'], [false, 'Just friends']], this.on, v => { this.set(v); draw(); f?.(); }), el('small', this.on ? 'The computer fills the empty places.' : id === 'soccer' ? 'People take different sides. The rest of each team is still played by the computer.' : EVENG[id] ? 'Only people play. One bot joins if the sides would be uneven.' : 'Only people play.')); draw(); return b; },
  ask(id, O, n, need) { const g = GAMES[id], m = g.modes.find(m => m.id === O.mode)?.name || '', go = () => { UI.shut(); this.set(true); UI.play(id, UI.lastAsk); }; UI.sheet('needp', need - n === 1 ? 'One more player needed' : `${need - n} more players needed`, [el('p', `${g.name}, ${m}, needs ${need} people when bots are off. ${n === 1 ? 'Only one person is' : n + ' people are'} here.`), el('div.btnrow', el('button.btn.pri', { 'data-f': 'main', onclick: () => { AU.play('click'); UI.tvOnly ? TVM.lobby() : UI.sheetRoom(); } }, icon('phone', 20), 'Add a phone'), el('button.btn', { 'data-f': 1, onclick: go }, icon('bot', 20), 'Play with bots'))]); },
};
IC.bot = '<rect x="4" y="8" width="16" height="11.500" rx="3.500"/><path d="M12 8V4.500M9 13v1.500M15 13v1.500M2 12.500v3M22 12.500v3"/><circle cx="12" cy="3.600" r="1"/>';

/* ---------- this screen is only a television ----------
   Nothing on it can be pressed. Phones join with the code and do everything. Holding the screen for two seconds gets out. */
const TVM = {
  t0: 0, gone: 0,
  start(code) {
    UI.tvOnly = true; UI.localOn = false; if (!Store.me) Store.make({ name: 'TV', tv: 1 }); if (code) try { sessionStorage.setItem('parlor.room', code); if (Room.link && Room.code !== code) { Room.link.close(); Room.link = null; Room.pads.clear(); } } catch (e) { } document.body.classList.add('tvonly'); try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => { }); } catch (e) { } this.wake(); this.guard(); this.lobby(); clearInterval(this.iv); this.iv = setInterval(() => this.watch(), 500);
  },
  stop() { UI.tvOnly = false; UI.localOn = null; clearInterval(this.iv); this.wl?.release?.(); document.body.classList.remove('tvonly'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { }); $('.tvhold')?.remove(); UI.shut(); if (UI.playing) UI.quit(); Room.link?.close(); Room.link = null; Room.pads.clear(); UI.mix = null; if (Store.me?.tv) { const id = Store.d.cur; Store.d.cur = Object.keys(Store.d.acc).find(k => !Store.d.acc[k].tv) || id; if (Store.d.cur !== id) delete Store.d.acc[id]; Store.save(); UI.me(); } UI.start(); },
  wake() { navigator.wakeLock?.request('screen').then(l => { this.wl = l; }).catch(() => { }); if (!this.w1) { this.w1 = 1; document.addEventListener('visibilitychange', () => { if (!document.hidden && UI.tvOnly) this.wake(); }); } },
  ready: () => [...Room.pads.values()].filter(p => p.live && p.ready),
  /* real touches, clicks and keys stop here. A phone's choices arrive as clicks made by the page, which pass */
  guard() {
    if (this.g) return; this.g = 1; const down = e => { if (!UI.tvOnly || !e.isTrusted) return; AU.start(); clearTimeout(this.ht); if (e.type === 'keydown' && e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); if (!this.kt) return; if (performance.now() - this.kt > 2000) { this.kt = 0; this.stop(); } return; } this.kt = performance.now(); this.ht = setTimeout(() => { if (!UI.tvOnly) return; const h = el('div.tvhold', el('i'), 'Keep holding to leave TV mode'); document.body.append(h); this.h2 = setTimeout(() => { h.remove(); if (e.type !== 'keydown') this.stop(); }, 1500); }, 500); e.preventDefault?.(); e.stopImmediatePropagation(); }, up = e => { if (!this.kt && !UI.tvOnly) return; clearTimeout(this.ht); clearTimeout(this.h2); this.kt = 0; $('.tvhold')?.remove(); if (UI.tvOnly && e.isTrusted) { e.preventDefault?.(); e.stopImmediatePropagation(); } }, eat = e => { if (UI.tvOnly && e.isTrusted) { e.preventDefault?.(); e.stopImmediatePropagation(); } };
    const O = { capture: true, passive: false }; addEventListener('pointerdown', down, O); addEventListener('keydown', down, O); for (const n of ['pointerup', 'pointercancel', 'keyup']) addEventListener(n, up, O); for (const n of ['click', 'dblclick', 'contextmenu', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel']) addEventListener(n, eat, O);
  },
  /* the waiting screen: one big code, whoever has joined, and then who to play with */
  lobby() { if (this.busy) return; this.busy = 1; UI.shut(); if (UI.playing) UI.quit(); UI.mix = null; UI.home(); this.busy = 0; UI.scr = 'lobby'; Menu.cam = 'start'; UI.foc = null; this.sig = ''; this.box = el('div.tvl'); UI.screen(this.box); this.draw(); },
  draw() {
    const P = [...Room.pads.values()].filter(p => p.live), R = P.filter(p => p.ready), st = Room.link?.status, sig = [Room.code, st, ...P.map(p => p.id + p.ready + p.name + p.color + (p.rl || ''))].join(); if (sig === this.sig || !this.box?.isConnected) return; this.sig = sig; const go = v => { Store.dev.bots = v; Store.save(); AU.play('open'); UI.home(); }, u = joinUrl(Room.code), n = R.length;
    this.box.replaceChildren(el('section.tvc', qrSvg(u), el('div', el('small', 'Room code'), el('b.bigcode', Room.code || '•••••'))), el('section.tvr', el('h1', n ? `${R.map(p => p.name).slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1')}${n > 3 ? ` and ${n - 3} more` : ''} ${n === 1 ? 'is' : 'are'} in` : 'Scan to play'), n ? el('p', 'More people can still scan the code. When everyone is here, choose on a phone:') : el('ol.steps', el('li', 'Point your phone’s camera at the square and tap the link.'), el('li', `Or open ${inClaude() ? 'this page' : location.host + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '')} on your phone and type the code.`), el('li', 'Your phone becomes the controller.')),
      P.length ? el('div.folkrow', P.map(p => el('span.who', { style: `--c:${p.color}` }, el('i.em', face(p)), p.name, p.ready ? null : el('small', 'joining')))) : st === 'none' ? el('p.err', 'This screen can’t reach the internet. Check the connection.') : el('div.dots', el('i'), el('i'), el('i')),
      n ? el('div.choices', UI.choice('friends', 'Just friends', n === 1 ? 'Only people play. You’ll need one more for most games' : 'Only people play', () => go(false), n > 1 ? '.pri' : ''), UI.choice('bot', 'Friends and bots', 'The computer fills the empty places', () => go(true), n > 1 ? '' : '.pri')) : null), el('p.tvx', 'Wrong screen? Press and hold it for two seconds.')); UI.foc = null;
  },
  /* no phones left: the game waits, and the code comes back */
  watch() {
    if (!UI.tvOnly) return; const n = this.ready().length; if (UI.scr === 'lobby') return this.draw(); if (n) { this.gone = 0; if (this.lostS) { this.lostS = 0; if (UI.paused) UI.resume(); else UI.shut(); } return; } if (++this.gone < 7 || this.lostS) return; if (UI.playing && UI.scr === 'game') { if (!UI.paused) UI.pause(); this.lostS = 1; UI.sheet('tvlost', 'Waiting for a phone', [el('div.joinbox', qrSvg(joinUrl(Room.code)), el('div', el('p', 'The game is paused. Scan the code, or type it on your phone, to carry on.'), el('b.bigcode', Room.code)))], () => { }); } else { this.gone = 0; this.lobby(); }
  },
};
{
  const p0 = UI.play.bind(UI); UI.play = function (id, quick) {
    const P = this.players(); if (this.tvOnly && !P.length) return TVM.lobby(); this.lastAsk = quick; if (Bots.on || quick?.nb) return p0(id, quick); const O = quick || this.optsFor(id), n = P.length || 1, need = Bots.need(id, O.mode); if (n < need) { if (this.mix) return p0(id, quick); return Bots.ask(id, O, n, need); } return p0(id, Bots.strip(id, O));
  };
  const h0 = UI.home.bind(UI); UI.home = function () { h0(); if (this.tvOnly) { this.localOn = false; if (!TVM.busy && !TVM.ready().length && this.scr === 'home') TVM.lobby(); } };
  const j0 = UI.joined.bind(UI); UI.joined = function (q) { j0(q); if (this.scr === 'lobby') TVM.draw(); };
}
