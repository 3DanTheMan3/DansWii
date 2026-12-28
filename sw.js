/* Keeps a copy of the site on the device. The page itself is always asked for fresh first; files carry a version in their address, so a kept copy is never out of date. */
const C = 'danswii-1', ART = ['kart', 'bowling', 'tennis', 'fighter', 'brawl', 'rocket', 'puzzle', 'hoops', 'golf', 'swords', 'boxing', 'soccer', 'traps', 'ragdoll', 'shooter'].map(g => `art/${g}.jpg`);
async function keep(res) {
  const c = await caches.open(C), t = await res.clone().text(); if (!/<title>DansWii/.test(t)) return; await c.put('./', res); const L = [...t.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css|png|webmanifest)(?:\?v=\w+)?)"/g)].map(m => m[1]).concat(ART), want = new Set(L.map(u => new URL(u, self.registration.scope).href));
  await Promise.all(L.map(async u => { if (!await c.match(u)) try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (e) { } })); for (const k of await c.keys()) if (k.url.includes('?v=') && !want.has(k.url)) await c.delete(k);
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(fetch('./', { cache: 'no-cache' }).then(r => r.ok && keep(r)).catch(() => { })); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), here = q.url.startsWith(self.registration.scope), font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (q.method !== 'GET' || !here && !font || /\/(tests|one-file)\//.test(u.pathname)) return;
  if (q.mode === 'navigate') return e.respondWith((async () => { const old = await caches.match('./', { cacheName: C }); try { const r = await Promise.race([fetch(q, { cache: 'no-cache' }), ...(old ? [new Promise((_, no) => setTimeout(no, 4000))] : [])]); if (r.ok && !r.redirected) e.waitUntil(keep(r.clone())); /* the site used to live at /parlor/ */ if (r.status === 404 && /\/parlor\/$/.test(self.registration.scope)) return Response.redirect(self.registration.scope.replace(/parlor\/$/, 'DansWii/'), 302); return r; } catch (x) { return old || Response.error(); } })());
  e.respondWith((async () => { const c = await caches.open(C), hit = await c.match(q), get = async () => { const r = await fetch(q); if (r.ok || font && r.type === 'opaque') await c.put(q, r.clone()); return r; }; if (!hit) return get(); if (here && !u.search) e.waitUntil(get().catch(() => { })); return hit; })());
});
