'use strict';
/* Trap Builder's places. Kept plain on purpose: pale skies, one or two soft shapes far away and flat ground, so that the runners and the pieces are the only things with strong color and dark outlines. */
const BK = {
  lg(k, x0, y0, x1, y1, S) { const g = k.createLinearGradient(x0, y0, x1, y1); S.forEach((c, i) => Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(i / (S.length - 1), c)); return g; },
  r(k, x, y, w, h, f, rad = 0) { k.fillStyle = f; k.beginPath(); rad ? k.roundRect(x, y, w, h, rad) : k.rect(x, y, w, h); k.fill(); },
  p(k, P, f) { k.fillStyle = f; k.beginPath(); P.forEach((p, i) => i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1])); k.closePath(); k.fill(); },
  l(k, P, w, s) { k.strokeStyle = s; k.lineWidth = w; k.lineCap = k.lineJoin = 'round'; k.beginPath(); P.forEach((p, i) => i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1])); k.stroke(); },
  e(k, x, y, a, b, f, r = 0) { k.fillStyle = f; k.beginPath(); k.ellipse(x, y, a, b, r, 0, TAU); k.fill(); },
};
/* sky top and bottom, far shape, near shape, what the shapes are, ground body, ground top */
const TPLACE = [
  { sky: ['#b9dff5', '#eef8f6'], far: '#cfe8dc', near: '#bbdfc4', k: 'hills', body: ['#8a6b4f', '#5f4836'], top: '#6cbb4f' },
  { sky: ['#f6d9c2', '#fdf1e4'], far: '#efd2c0', near: '#e4bfad', k: 'town', body: ['#9b6a5c', '#6b4640'], top: '#e9e2d6' },
  { sky: ['#fbe3c0', '#fdf3e0'], far: '#f3d3ae', near: '#eac093', k: 'mesa', body: ['#b9623c', '#7e3f28'], top: '#e59a5e' },
  { sky: ['#c4dcf3', '#f1f7fd'], far: '#dbe7f4', near: '#cbdcee', k: 'peaks', body: ['#7186a3', '#4b5d7a'], top: '#ffffff' },
  { sky: ['#dfe4ee', '#f6f7fa'], far: '#d3dae7', near: '#d3dae7', k: 'shaft', body: ['#6f7b90', '#495468'], top: '#a9b5c8' },
  { sky: ['#cfe3f2', '#f4f8fb'], far: '#dde8ef', near: '#cfdfd8', k: 'peaks', body: ['#7d8a72', '#525e4c'], top: '#94bf6e' },
  { sky: ['#c2dfe9', '#eff7f6'], far: '#d2e6ea', near: '#d2e6ea', k: 'sea', body: ['#96724f', '#644a33'], top: '#d8b98c' },
  { sky: ['#8f95c4', '#cfd2ea'], far: '#a5aad2', near: '#b5b9da', k: 'moon', body: ['#8b87a6', '#5c5878'], top: '#dcd9ec' },
];
const TBG = {
  /* X(f) sets up a layer that moves f times as fast as the course. The ground is at 0 and up is negative */
  draw(i, X, t) {
    const c = TI.c, P = TPLACE[i], line = (f, col, g) => { X(f); c.fillStyle = col; c.beginPath(); c.moveTo(-60, 60); for (let x = -60; x <= 110; x += 1) c.lineTo(x, g(x)); c.lineTo(110, 60); c.closePath(); c.fill(); }, jag = (x, w, h, s) => { const n = Math.floor(x / w), u = x / w - n, H = k => h * (.62 + .38 * Math.sin(k * 2.7 + s)); return lerp(0, H(n), 1 - Math.abs(u * 2 - 1)); };
    switch (P.k) {
      case 'hills': line(.25, P.far, x => -9 - Math.sin(x * .11) * 2.2 - Math.sin(x * .05 + 1) * 2); line(.45, P.near, x => -4.4 - Math.sin(x * .16 + 2) * 1.5); break;
      case 'town': line(.25, P.far, x => -11 - (Math.floor(x / 5) * 37 % 7) * .9); line(.45, P.near, x => -5 - (Math.floor(x / 6.5) * 53 % 6) * .9); break;
      case 'mesa': line(.25, P.far, x => { const u = ((x % 30) + 30) % 30; return -5 - 8 * smooth(3, 5, u) * (1 - smooth(17, 20, u)); }); line(.45, P.near, x => { const u = (((x + 14) % 36) + 36) % 36; return -3 - 5 * smooth(4, 6, u) * (1 - smooth(24, 27, u)); }); break;
      case 'peaks': line(.22, P.far, x => -5 - jag(x, 15, 11, 1)); line(.42, P.near, x => -2 - jag(x + 6, 19, 8, 3)); break;
      case 'shaft': X(.5); for (let y = 0; y < 8; y++) BK.r(c, -40, -y * 7 - 3, 120, .5, P.far); break;
      case 'sea': X(.2); BK.r(c, -60, -6, 170, 70, '#bcdbe4'); BK.r(c, -60, -6, 170, .16, '#ffffff'); break;
      case 'moon': X(.1); BK.e(c, 28, -17, 3.4, 3.4, '#e9ebf8'); line(.4, P.near, x => -3.5 - Math.sin(x * .13) * 1.1 - Math.sin(x * .31 + 2) * .4); break;
    }
  },
  gm: new Map(), block(look, w, h, f) {
    const key = [look, w, h, f || 0].join(), o = this.gm.get(key); if (o) return o; const d = 40, pad = .5, cv = document.createElement('canvas'); cv.width = (w + pad * 2) * d; cv.height = (h + pad * 2) * d; const k = cv.getContext('2d'), P = TPLACE[look]; k.scale(d, d); k.translate(pad, pad); const slick = f === 1, top = slick ? '#e6fbff' : P.top, th = Math.min(.42, h * .5);
    k.save(); k.beginPath(); k.roundRect(0, 0, w, h, .16); k.clip(); BK.r(k, 0, 0, w, h, BK.lg(k, 0, 0, 0, Math.min(h, 10), P.body)); BK.r(k, 0, 0, w, th, top); BK.r(k, 0, th, w, .1, '#1c143030'); if (slick) { BK.r(k, 0, 0, w, h, BK.lg(k, 0, 0, w, 0, ['#d9f6ff66', '#d9f6ff22', '#d9f6ff66'])); for (let i = .6; i < w; i += 1.4) BK.l(k, [[i, .3], [i + .4, .1]], .08, '#ffffff'); } k.restore();
    k.beginPath(); k.roundRect(0, 0, w, h, .16); k.lineWidth = .09; k.strokeStyle = AMIX(P.body[1], '#120c20', .55); k.stroke(); const e = { cv, pad }; this.gm.set(key, e); if (this.gm.size > 60) this.gm.delete(this.gm.keys().next().value); return e;
  },
};
