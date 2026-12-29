const CACHE='ideaboard-shell-1.4.0-r2';
const FILES=['./','index.html','app.js','phase17.js','phase17-model.js','phase17.css','phase16-model.js','phase16.css','cross-board.js','connected-knowledge.js','connected-knowledge.css','post-preview.js','phase9-crdt.js','phase12-model.js','phase12-doc.js','phase13-model.js','phase13-workspace.js','phase13-doc.js','phase14-model.js','phase14-ui.js','phase14.css','phase9h-sync.js','phase9-infra.js','phase9-learning.js','phase9-visual.js','style.css','phase10.css','recent-boards.js','backend.js','config.js','phase8.js','phase8-model.js','phase8-export.js','local-transfer.js','model.js','features.js','theme.js','phase7.js','visual-model.js','visual.js','geo.js','atlas.js','atlas-data.js','table-model.js','icons.js','org-model.js','org-ui.js','org-backup.js','ai-core.js','ai-ui.js','ai-vault.js','manifest.webmanifest','icon-192.png','icon-512.png','fonts/Inter-Regular.woff2','fonts/Inter-Bold.woff2'];
const allowed=new Set(FILES.map(x=>new URL(x,self.registration.scope).pathname));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ideaboard-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!allowed.has(u.pathname))return;
 // Never cache backend/API responses, signed media, or a share-target navigation with private text.
 const key=new URL(u.pathname,location.origin).href;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&(!u.search||/^\?v=[\d.]+$/.test(u.search))){const copy=r.clone();caches.open(CACHE).then(c=>c.put(key,copy)).catch(()=>{})};return r}).catch(async()=>{const c=await caches.open(CACHE),r=await c.match(key);return r||new Response('Offline',{status:503})}));
});
