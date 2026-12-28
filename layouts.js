'use strict';
/* ---------- home screen layouts ----------
   The same buttons every time, arranged four ways. Chosen per device, and kept separately for one phone and a TV. */
const LAYS = {
  table: ['Table', 'Little models on the table', '<rect x="8" y="58" width="144" height="34" rx="7" fill="#fff"/><rect x="14" y="64" width="40" height="7" rx="3.500" fill="#1c2130"/><rect x="118" y="63" width="28" height="11" rx="5" fill="#d9431f"/><g fill="#cdbfa6"><rect x="14" y="79" width="21" height="9" rx="2.500"/><rect x="39" y="79" width="21" height="9" rx="2.500"/><rect x="64" y="79" width="21" height="9" rx="2.500"/><rect x="89" y="79" width="21" height="9" rx="2.500"/><rect x="114" y="79" width="21" height="9" rx="2.500"/></g><path d="M56 44h48l6 9H50z" fill="#8a5a38"/><circle cx="80" cy="35" r="10" fill="#4aa3c7"/><path d="M12 47h26l4 6H8zM122 47h26l4 6h-34z" fill="#8a5a38" opacity=".6"/>'],
  grid: ['Grid', 'Every game at a glance', '<rect x="8" y="16" width="144" height="76" rx="8" fill="#fff"/><g fill="#cdbfa6">' + [0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => `<rect x="${15 + c * 26.6}" y="${22 + r * 16.5}" width="23" height="13" rx="3"/>`).join('')).join('') + '</g><rect x="41.600" y="22" width="23" height="13" rx="3" fill="none" stroke="#d9431f" stroke-width="2.500"/><rect x="15" y="77" width="44" height="7" rx="3.500" fill="#1c2130"/><rect x="117" y="75" width="28" height="11" rx="5" fill="#d9431f"/>'],
  list: ['List', 'Names down the side', '<rect x="8" y="16" width="44" height="76" rx="7" fill="#fff"/><g fill="#cdbfa6"><rect x="13" y="22" width="9" height="7" rx="2"/><rect x="13" y="47" width="9" height="7" rx="2"/><rect x="13" y="59.500" width="9" height="7" rx="2"/><rect x="13" y="72" width="9" height="7" rx="2"/></g><rect x="11" y="32.500" width="38" height="11" rx="4" fill="#d9431f"/><g fill="#1c2130" opacity=".55"><rect x="25" y="24" width="20" height="3.500" rx="1.700"/><rect x="25" y="49" width="16" height="3.500" rx="1.700"/><rect x="25" y="61.500" width="21" height="3.500" rx="1.700"/><rect x="25" y="74" width="14" height="3.500" rx="1.700"/></g><rect x="60" y="68" width="92" height="24" rx="7" fill="#fff"/><rect x="66" y="75" width="34" height="8" rx="4" fill="#1c2130"/><rect x="118" y="74" width="28" height="11" rx="5" fill="#d9431f"/><path d="M80 50h50l7 10H73z" fill="#8a5a38"/><circle cx="105" cy="39" r="12" fill="#4aa3c7"/>'],
  big: ['Big picture', 'One game fills the screen', '<path d="M66 66h82l10 16H56z" fill="#8a5a38"/><circle cx="107" cy="46" r="21" fill="#4aa3c7"/><path d="M0 46v54h160V80C100 88 60 74 0 46z" fill="#fffaf0" opacity=".9"/><rect x="10" y="58" width="50" height="11" rx="5" fill="#1c2130"/><rect x="10" y="75" width="30" height="13" rx="6" fill="#d9431f"/><g fill="#1c2130"><rect x="96" y="90" width="12" height="4" rx="2" fill="#d9431f"/><circle cx="114" cy="92" r="2" opacity=".35"/><circle cx="121" cy="92" r="2" opacity=".35"/><circle cx="128" cy="92" r="2" opacity=".35"/></g>'],
};
IC.lay = '<rect x="3.500" y="4" width="17" height="16" rx="3"/><path d="M3.500 13.500h17M12 13.500V20"/>';
const Lay = {
  get key() { return document.body.classList.contains('mirror') ? 'lay1' : 'lay'; },
  get cur() { const k = Store.dev[this.key]; return LAYS[k] ? k : this.key === 'lay1' ? 'big' : 'table'; },
  set(k) { Store.dev[this.key] = k; Store.save(); },
  dress() { const h = $('#ui .home'); if (h) h.dataset.lay = this.cur; },
  /* bring the chosen game into view, whichever way the pictures run */
  show(c, f, now) { const b = now ? 'auto' : 'smooth'; if (!c || !f) return; if (['grid', 'list'].includes(this.cur)) { const t = c.offsetTop, h = c.offsetHeight; if (t < f.scrollTop + 8 || t + h > f.scrollTop + f.clientHeight - 8) f.scrollTo({ top: t + h / 2 - f.clientHeight / 2, behavior: b }); } else f.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - f.clientWidth / 2, behavior: b }); },
  /* the space left for the model */
  room(g, W, H, tall) {
    const T = g('.top')?.bottom || 0, k = this.cur; if (k === 'list') { const a = g('.film'), b = g('.trow'); return tall ? [0, T, W, b?.top || H * .5] : [a?.right || 0, T, W, b?.top || H]; }
    if (k === 'big') { const b = g('.trow'); return tall ? [0, T, W, (b?.top || H * .6) + 10] : [W * .43, T * .7, W * 1.01, H * .95]; } return [0, T, W, g('.tray')?.top || H];
  },
};
{
  const h0 = UI.home.bind(UI); UI.home = function () { h0(); Lay.dress(); this.pickLabel(1); };
  UI.sheetLay = function () {
    const box = el('div.layg'), draw = () => box.replaceChildren(...Object.entries(LAYS).map(([k, l]) => { const p = el('span.layp'); p.innerHTML = `<svg viewBox="0 0 160 100" aria-hidden="true"><rect width="160" height="100" rx="10" fill="#ead9bd"/><path d="M0 60h160v30a10 10 0 0 1-10 10H10A10 10 0 0 1 0 90z" fill="#b98a5e"/><rect x="8" y="5" width="24" height="6" rx="3" fill="#fff"/><rect x="52" y="5" width="56" height="6" rx="3" fill="#fff"/><rect x="128" y="5" width="24" height="6" rx="3" fill="#fff"/>${l[2]}</svg>`; return el('button.layb', { 'data-f': k === Lay.cur ? 'main' : 1, 'aria-pressed': k === Lay.cur ? 'true' : 'false', onclick: () => { AU.play('open'); Lay.set(k); Lay.dress(); if (this.scr === 'home') this.pickLabel(1); draw(); } }, p, el('b', l[0]), el('small', l[1])); })); draw();
    this.sheet('lays', 'Home screen layout', [box, el('button.btn.pri', { 'data-f': 1, onclick: () => { AU.play('click'); this.shut(); } }, 'Done')]);
  };
  /* arrows follow the pictures in the grid and the list */
  const n0 = UI.nav.bind(UI); UI.nav = function (d, by) {
    const f = this.foc, on = f?.classList.contains('cov'), k = Lay.cur; if (this.scr !== 'home' || $('#sheet') || !['grid', 'list'].includes(k)) return n0(d, by); const L = [...document.querySelectorAll('.film .cov')], to = i => { this.focus(L[i], by); }; if (!f || !f.isConnected) return to(this.idx);
    if (on) { const i = L.indexOf(f), R0 = e => e.getBoundingClientRect(), a = R0(f); if (k === 'list') { const step = { up: -1, down: 1 }[d]; if (step) { if (i + step < 0) return this.focus($('.dock .dk'), by); if (i + step < L.length) to(i + step); return; } if (d === 'right') return this.focus($('.play'), by); return; } if (d === 'left' || d === 'right') { const j = i + (d === 'left' ? -1 : 1); if (L[j]) to(j); return; } const dn = d === 'down', C = L.filter(e => dn ? R0(e).top > a.top + 8 : R0(e).top < a.top - 8); if (!C.length) return this.focus(dn ? $('.play') : $('.dock .dk'), by); const s = e => Math.abs(R0(e).top - a.top) * 4 + Math.abs(R0(e).left - a.left); return to(L.indexOf(C.sort((x, y) => s(x) - s(y))[0])); }
    const low = f.closest('.tact'); if (low && (k === 'grid' && d === 'up' || k === 'list' && d === 'left' && f.classList.contains('play'))) return to(this.idx); if (f.closest('.top') && d === 'down') return to(this.idx); return n0(d, by);
  };
  /* a swipe anywhere on the picture moves to the next game */
  let sx = 0, sy = 0, st = 0; addEventListener('touchstart', e => { st = 0; if (UI.scr !== 'home' || UI.tvOnly || $('#sheet') || e.touches.length > 1 || e.target.closest?.('.film,.dock,.top')) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = performance.now(); }, { passive: true });
  addEventListener('touchend', e => { if (!st || UI.scr !== 'home') return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; st = 0; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { UI.shift(dx < 0 ? 1 : -1); if (e.cancelable) e.preventDefault(); } }, { passive: false });
}
