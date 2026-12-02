/* Service worker Rubby : réseau d'abord (toujours la dernière version), cache pour le hors-ligne */
const CACHE='rubby-v33';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    try{ const net=await fetch(r,{cache:'no-store'}); const c=await caches.open(CACHE); c.put(r,net.clone()); return net; }
    catch(err){ const hit=await caches.match(r); if(hit)return hit; throw err; }
  })());
});
