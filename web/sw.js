// Raise the number in C with every new version.
const C='pdf-tools-v1',F=['./','manifest.json','icon-192.png','icon-512.png','icon-180.png','lib.js','licenses.txt'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pdf-tools-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  if(e.request.url.includes('/lib.js'))return e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request))); // big and never changes within a version
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});
