const prefix='nagoya-norikae-'
const version='90f05d3ef8442df7'
const cacheName=prefix+version
const assets=['./about.html','./js/underground.js','./data/underground.json','./','./index.html','./css/style.css','./js/app.js','./js/guide.js','./js/positions.js','./js/install.js','./js/special.js','./icons/sign-180.png','./data/station-guide.json','./data/special-days.json','./js/worker.js','./js/date.js','./js/places.js','./js/router.js',
 './js/navigation.js','./data/stations.json','./data/meta.json','./data/trips.json','./manifest.webmanifest','./icons/sign.svg','./icons/sign-192.png','./icons/sign-512.png']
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
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  if(req.mode==='navigate'||new URL(req.url).pathname.endsWith('.html')){
   const page=new URL(req.url).pathname.endsWith('/about.html')?'./about.html':'./index.html'
   try{
    const response=await fetch(req)
    if(response.ok){await cache.put(page,response.clone());return response}
   }catch{}
   return cache.match(page)
  }
  return await cache.match(req)||fetch(req)
 })())
})
