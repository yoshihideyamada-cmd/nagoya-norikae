const prefix='nagoya-norikae-'
const version='a4fe1be687e62259'
const cacheName=prefix+version
const assets=['./','./index.html','./about.html','./css/style.css','./manifest.webmanifest','./js/boot.js',
 './js/shortcut.js','./js/diagram.js','./data/shortcut.json',
 './js/app.js','./js/personal.js','./js/search.js','./js/itinerary.js','./js/lines.js','./js/guide.js','./js/places.js','./js/positions.js','./js/navigation.js','./js/underground.js','./js/google.js','./js/settings.js','./js/install.js',
 './data/transfers.json','./data/stations.json','./data/rail-exits.json','./data/station-guide.json','./data/underground.json','./icons/sign.svg','./icons/sign-180.png','./icons/sign-192.png','./icons/sign-512.png']
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(assets.map(path=>new Request(new URL(path,self.location.href),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(new URL(req.url).pathname.endsWith('/data/google.json')||req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  if(req.mode==='navigate'||new URL(req.url).pathname.endsWith('.html')){
   if(!['','index.html','about.html'].includes(req.url.slice(self.registration.scope.length).split('?')[0]))return fetch(req)
   const page=new URL(req.url).pathname.endsWith('/about.html')?'./about.html':'./index.html'
   return cache.match(page)
  }
  return await cache.match(req)||fetch(req)
 })())
})
