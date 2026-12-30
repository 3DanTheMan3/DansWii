'use strict';
/* Connections for the plain website. Two roads at once:
   1. straight from phone to screen (fastest, used whenever the networks allow it)
   2. through a free public message relay, which only needs an ordinary outgoing web connection, so it also works on cellular
   Messages on the relay are scrambled with a key made from the room code. */
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
/* the few parts of MQTT 3.1.1 this needs, written out by hand */
class Mq {
  constructor(url, o) { this.url = url; this.o = o; this.buf = new Uint8Array(0); this.up = false; this.dead = false; this.wait = 800; this.open(); }
  open() { if (this.dead) return; let w; try { w = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.again(); } w.binaryType = 'arraybuffer'; const guard = setTimeout(() => { if (!this.up) w.close(); }, 9000); w.onopen = () => { const id = 'pl' + uid(10); w.send(this.pack(0x10, [...this.str('MQTT'), 4, 2, 0, 40, ...this.str(id)])); }; w.onmessage = e => this.take(new Uint8Array(e.data)); w.onclose = () => { clearTimeout(guard); clearInterval(this.pt); const was = this.up; this.up = false; if (was) this.o.down?.(this); this.again(); }; w.onerror = () => { }; }
  again() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait); this.wait = Math.min(12000, this.wait * 1.7); }
  str(s) { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  pack(h, body) { const L = []; let n = body.length; do { let d = n % 128; n = n / 128 | 0; if (n) d |= 128; L.push(d); } while (n); const o = new Uint8Array(1 + L.length + body.length); o[0] = h; o.set(L, 1); o.set(body, 1 + L.length); return o; }
  sub(t) { this.ws.send(this.pack(0x82, [0, 1, ...this.str(t), 0])); }
  pub(t, data, keep) { if (!this.up || this.ws.bufferedAmount > 40000) return; const T = this.str(t), b = new Uint8Array(T.length + data.length); b.set(T); b.set(data, T.length); this.ws.send(this.pack(keep ? 0x31 : 0x30, b)); }
  take(d) { const b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length); let p = 0; while (p + 2 <= b.length) { let n = 0, m = 1, q = p + 1, c; do { if (q >= b.length) { this.buf = b.slice(p); return; } c = b[q++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (q + n > b.length) break; const k = b[p] >> 4, x = b.subarray(q, q + n); p = q + n; if (k === 2) { if (x[1] === 0) { this.up = true; this.wait = 800; clearInterval(this.pt); this.pt = setInterval(() => { try { this.ws.send(this.pack(0xC0, [])); } catch (e) { } }, 20000); this.o.up?.(this); } else this.ws.close(); } else if (k === 3) { const tl = x[0] << 8 | x[1]; this.o.msg?.(new TextDecoder().decode(x.subarray(2, 2 + tl)), x.slice(2 + tl), this); } } this.buf = b.slice(p); }
  close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.pt); try { this.ws?.close(); } catch (e) { } }
}
class RelayLink extends Link {
  async open() {
    const te = new TextEncoder(), h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('parlor-room-' + this.code))); this.top = 'prl2/' + [...h.slice(0, 9)].map(b => b.toString(16).padStart(2, '0')).join(''); this.key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', te.encode('parlor-key-' + this.code)), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.dead) return;
    const list = window.PARLOR_RELAY || RELAYS, add = u => { const m = new Mq(u, { up: m => { m.sub(this.role === 'host' ? this.top + '/p/+' : this.top + '/h'); this.stat(this.role === 'host' ? 'on' : 'connecting'); this.tx(1); }, msg: (t, d, m) => this.rx(t, d, m), down: () => { if (!this.M.some(q => q.up)) this.stat('connecting', 'net'); } }); this.M.push(m); }; this.M = []; if (this.role === 'host') list.forEach(add); else { add(list[0]); let i = 1; this.nt = setInterval(() => { if (this.heard && performance.now() - this.heard < 6000) return; if (i < list.length) add(list[i++]); }, 2600); } this.kt = setInterval(() => { this.tx(1); this.prune(6500); }, 1000);
  }
  async rx(t, d, m) { const id = this.role === 'host' ? t.split('/').pop() : 'host'; try { const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12)), st = JSON.parse(new TextDecoder().decode(p)); if (this.role !== 'host') { this.heard = performance.now(); if (this.pickd !== m) { this.pickd = m; this.stat('on'); this.tx(1); } } else m.busy = performance.now(); this.got(id, st); } catch (e) { } }
  /* at most about 25 a second while someone is relying on it, and one a second otherwise */
  tx(force) { if (this.dead || !this.key) return; const now = performance.now(), gap = this.calm ? 900 : this.role === 'host' ? (Net.busy() ? 45 : 90) : 40; if (!force && now - (this.last || 0) < gap) { this.lt ||= setTimeout(() => { this.lt = 0; this.tx(1); }, gap); return; } this.last = now; const iv = crypto.getRandomValues(new Uint8Array(12)); crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(this.state))).then(c => { if (this.dead) return; const b = new Uint8Array(12 + c.byteLength); b.set(iv); b.set(new Uint8Array(c), 12); const T = this.role === 'host' ? this.top + '/h' : this.top + '/p/' + this.state._i; for (const m of this.M) if (this.role === 'host' || !this.pickd || this.pickd === m) m.pub(T, b); }); }
  close() { this.dead = true; clearInterval(this.kt); clearInterval(this.nt); clearTimeout(this.lt); (this.M || []).forEach(m => m.close()); }
}
class WebLink extends Link {
  async open() {
    this.state._i = this.me = uid(9); this.state._n = 1; const mk = (C, w) => { const L = new C(this.code, this.role); L.state = this.state; L.got = (id, st) => this.take(st, w, id); L.gone = () => { }; L.prune = () => { }; L.onstatus = (s, y) => { L.s0 = s; L.y0 = y; this.sum(s, y); }; return L; }; this.A = mk(PeerLink, 'd'); this.B = mk(RelayLink, 'r'); this.via = new Map(); this.A.open(); this.B.open().catch(() => { }); this.kt = setInterval(() => { this.prune(6500); this.pace(); }, 700);
  }
  sum(s, y) { if (s === 'taken' && this.role === 'host') return this.stat('taken'); const S = [this.A?.s0, this.B?.s0]; if (S.includes('on')) { if (this.status !== 'on') this.stat('on'); } else if (S.every(q => q === 'none')) this.stat('none', y); else if (this.status !== 'connecting' || y === 'noroom') this.stat('connecting', y); }
  take(st, w, id) { const k = st?._i; if (!k || k === this.me) return; if (this.role === 'host' && st.r === 'host') return; const v = this.via.get(k) || this.via.set(k, {}).get(k), o = this.peers.get(k); v[w] = performance.now(); if (w === 'd') v.pid = id; if (o && st._n < o.st._n && st._n > o.st._n - 1e5) { o.at = performance.now(); return; } if (w === 'd' && this.vid && st.vw && !v.call) { v.call = this.A.P.call(id, this.vid); } if (w === 'd' && !st.vw && v.call) { v.call.close(); v.call = null; } this.got(k, st); }
  /* go easy on the public relay when everyone has a direct line */
  pace() { const now = performance.now(), V = [...this.via.values()].filter(v => now - Math.max(v.d || 0, v.r || 0) < 6000); if (this.B) this.B.calm = V.length > 0 && V.every(v => now - (v.d || 0) < 1500); this.direct = V.length > 0 && V.every(v => now - (v.d || 0) < 1500); }
  send(now) { this.state._n++; this.A?.cs && this.A.send(); this.B?.tx(now && !this.B.calm); }
  set(o, now) { Object.assign(this.state, o); this.send(now); }
  close() { this.dead = true; clearInterval(this.kt); this.A?.close(); this.B?.close(); }
  /* a live picture for friends who are somewhere else */
  share(stream) { this.vid = stream; this.set({ tv: stream ? 1 : 0 }); if (!stream) for (const v of this.via.values()) { v.call?.close(); v.call = null; } }
  watch(on, show) { this.set({ vw: on ? 1 : 0 }); const P = this.A?.P; if (P && !P.pw) { P.pw = 1; P.on('call', c => { c.answer(); c.on('stream', s => this.onvid?.(s)); }); } this.onvid = show; }
}
/* the site can hand its picture to a Chromecast and keep the phone as the controller */
const Cast = { ok: () => typeof PresentationRequest === 'function' && !inClaude() && location.protocol === 'https:', async go() { const code = newCode(), url = location.href.split('#')[0].split('?')[0] + '#tv-' + code, c = await new PresentationRequest([url]).start(); this.c = c; return code; } };
