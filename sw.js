const NAME='jarvis-hub-v3.0.5';
const ASSETS=['./','./index.html','./style.css?v=3.0.5','./app.js?v=3.0.5','./firebase-config.js?v=3.0.5','./cloud.js?v=3.0.5','./manifest.webmanifest?v=3.0.5','./hub-assets/jarvis-robot-48.png','./hub-assets/jarvis-robot-192.png','./hub-assets/jarvis-robot-512.png','./hub-assets/jarvis-robot-maskable-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('jarvis-hub-')&&k!==NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin||!e.request.url.startsWith(self.registration.scope))return;
if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}
if(new URL(e.request.url).pathname.endsWith('/firebase-config.js')){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(NAME).then(c=>c.put(e.request,copy)).catch(()=>{});}return r}).catch(()=>caches.match(e.request)));return}
if(ASSETS.some(a=>new URL(a,self.registration.scope).href===e.request.url))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
