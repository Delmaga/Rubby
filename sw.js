/* Service worker Rubby : réseau d'abord (toujours la dernière version), cache pour le hors-ligne */
const CACHE='rubby-v151';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    try{ const net=await fetch(r,{cache:'no-store'}); const c=await caches.open(CACHE); c.put(r,net.clone()); return net; }
    catch(err){ const hit=await caches.match(r); if(hit)return hit; throw err; }
  })());
});

/* notifications du PC quand l'app est fermée (envoyées directement par Rubby OS) */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Rubby', body: e.data ? e.data.text() : '' }; }
  const title = (d.app && d.app !== d.title ? d.app + ' · ' : '') + (d.title || 'Rubby');
  e.waitUntil(self.registration.showNotification(title, { body: d.body || '', icon: 'icon-180.png', badge: 'icon-180.png', tag: 'rubby-' + (d.at || Date.now()), data: { app: d.app || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ap = (e.notification.data || {}).app || '';
  const go = /^mail$/i.test(ap) ? './?open=mail' : ap === 'Rubby Mail' ? './os/?app=rubbymail' : ap === 'Support Rubby' ? './os/?app=support' : /^Rubby (RH|Compta|Informatique)$/.test(ap) ? './os/?app=' + ({ 'Rubby RH': 'rubbyrh', 'Rubby Compta': 'rubbycompta', 'Rubby Informatique': 'rubbyinfo' })[ap] : ap === 'Rubby Staff' ? './os/?app=rubbystaff' : './?open=notif';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!go.includes('/os/')) for (const c of all) { try { await c.focus(); c.postMessage({ t: 'open', to: go.split('=')[1] }); return; } catch (x) {} }
    await self.clients.openWindow(go);
  })());
});
