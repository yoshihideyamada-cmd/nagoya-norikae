const prefix='nagoya-norikae-'
const version='c8f12dad0f5c3b76'
const release=''
const cacheName=prefix+version
const assets=['./','./index.html','./about.html','./setup.html','./safari.html','./js/setup.js','./js/safari-setup.js','./js/navitime.user.js','./css/style.css','./manifest.webmanifest','./js/boot.js',
 './js/update.js','./js/shortcut.js','./js/diagram.js','./js/concourse.js','./js/subway-layouts.js','./js/floor-map.js','./js/station-plans-a.js',
 './js/station-plans-b.js','./js/station-kanayama.js','./js/station-nagoya.js','./js/station-links.js','./js/station-bridges.js','./data/plans/kanayama-1f.svg','./data/shortcut.json','./data/bus-stops.json',
 './js/app.js','./js/personal.js','./js/search.js','./js/itinerary.js','./js/route-cards.js','./js/last-service.js','./js/last-sheet.js','./js/route-share.js','./js/route-link.js','./js/lines.js','./js/guide.js','./js/exits.js','./js/places.js','./js/positions.js','./js/navigation.js','./js/underground.js','./js/walking.js','./js/street-arrow.js','./js/google.js','./js/map-input.js','./js/arrival-map.js','./js/stop-comparison.js','./js/map-times.js','./js/walk-origin.js','./js/settings.js','./js/install.js',
 './js/fushimi-plans.js','./js/mall-plan.js','./js/mall-routes.js','./js/mori-plan.js','./data/plans/sakae-east-b1.svg','./js/local-routes.js','./js/local-journey.js','./js/navitime-bridge.js','./js/bus-schedule.js','./js/subway-schedule.js','./data/bus-schedule.json','./data/subway-schedule.json','./js/indoor.js','./js/kozoji.js','./js/metro-link.js','./js/metro-gates.js','./js/metro-loop.js','./js/metro-east.js','./js/metro-sakura.js','./js/metro-tsuruma.js','./js/meitetsu-exits.js','./js/kintetsu-exits.js','./js/platform-exit.js','./js/exit-plans.js','./js/metro-halls.js','./js/metro-landings.js','./js/rail-context.js','./js/jr-passages.js','./js/jr-lift-plans.js','./js/toyohashi-plans.js','./js/jr-express-plans.js','./js/jr-local-plans.js','./js/meitetsu-local-plans.js','./js/rail-profiles.js','./js/rail-floor-guide.js','./js/meitetsu-passages.js','./data/rail-landmarks.json','./js/plan-jr.js','./js/plan-kintetsu.js','./js/plan-meitetsu.js','./js/exit-area.js','./js/kanayama-exits.js','./js/subway-exit-plans.js','./data/station-areas.json',
 './data/transfers.json','./data/stations.json','./data/navitime-codes.json','./data/rail-exits.json','./data/station-guide.json','./data/underground.json','./icons/sign.svg','./icons/sign-180.png','./icons/sign-192.png','./icons/sign-512.png']
const releaseAsset=path=>release&&path==='./'?release+'index.html':
 release&&/^\.\/(?:[^/]+\.html$|css\/|js\/|data\/)/.test(path)&&path!=='./js/navitime.user.js'?release+path.slice(2):path
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 const files=new Set(assets.map(releaseAsset))
 await cache.addAll([...files].map(path=>new Request(new URL(path,self.location.href),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
 let expired=false
 const check=async()=>{
  const windows=await self.clients.matchAll({type:'window'})
  await Promise.allSettled(windows.map(async client=>{
   if(expired||!client.url.startsWith(self.registration.scope))return
   const {port1,port2}=new MessageChannel()
   const answered=await new Promise(resolve=>{
    const timer=setTimeout(()=>resolve(false),1000)
    port1.onmessage=()=>{clearTimeout(timer);resolve(true)}
    client.postMessage({type:'version'},[port2])
   })
   port1.close()
   if(!answered&&!expired&&client.url.startsWith(self.registration.scope))await client.navigate(client.url)
  }))
 }
 let timer
 await Promise.race([check().catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,2000)})])
 expired=true
 clearTimeout(timer)
})()))
self.addEventListener('message',e=>{
 if(e.data?.type==='version')e.ports[0]?.postMessage(version)
})
self.addEventListener('fetch',e=>{
 const req=e.request
 if(new URL(req.url).pathname.endsWith('/data/google.json')||req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  if(req.mode==='navigate'||new URL(req.url).pathname.endsWith('.html')){
   const page=req.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
   if(!['index.html','about.html','setup.html','safari.html'].includes(page))return fetch(req)
   return cache.match(releaseAsset('./'+page))
  }
  return await cache.match(req)||fetch(req)
 })())
})
