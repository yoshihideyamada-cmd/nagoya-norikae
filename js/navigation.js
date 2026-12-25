export function device({userAgent,platform,maxTouchPoints}){
 if(/iPhone|iPad|iPod/i.test(userAgent)||platform==='MacIntel'&&maxTouchPoints>1)return 'ios'
 return /Android/i.test(userAgent)?'android':'pc'
}

export function walkingUrl(os,app,{lat,lon,name}){
 const coords=Number.isFinite(lat)&&Number.isFinite(lon)
 const query=encodeURIComponent(name)
 const dest=coords?lat+','+lon:query
 if(os==='ios')return app==='google'
  ?'comgooglemaps://?daddr='+dest+'&directionsmode=walking'
  :'https://maps.apple.com/?daddr='+dest+'&dirflg=w'
 if(os==='android'&&app==='other')return coords?'geo:'+dest+'?q='+dest+'('+query+')':'geo:0,0?q='+query
 return 'https://www.google.com/maps/dir/?api=1&destination='+dest+'&travelmode=walking'+(os==='android'?'&dir_action=navigate':'')
}

// 最後の徒歩が0分なら乗車の段で扱う。
export function navigationStep(legs,i,destination,operator){
 const leg=legs[i],prev=legs[i-1],next=legs[i+1]
 if(next){
  if(leg.kind==='walk'&&prev?.kind==='subway'&&next.kind==='bus')
   return {target:next.from,prefix:'出口を出た'}
  return
 }
 const ride=leg.kind==='walk'?prev:leg
 const target=destination.facility?{name:destination.facility}:destination
 if(!ride)return {target,prefix:''}
 if(!destination.facility&&ride.kind==='bus'&&destination.bus&&
    (ride.b==null?ride.to.name===destination.name:destination.ids?.includes(ride.b)))
  return {station:true,bus:true}
 if(!destination.facility&&ride.kind==='subway'&&destination.rail&&ride.to.name===destination.name){
  if(!operator)return {station:true}
  return
 }
 return {target,prefix:ride.kind==='bus'?'バスを降りた':ride.kind==='ship'?'船を降りた':'出口を出た'}
}

const key='nagoya-navi-app'
export function navigation(os,choose,update){
 let saved=null,cancel=()=>{}
 if(os==='ios')try{
  const value=localStorage.getItem(key)
  if(value==='apple'||value==='google')saved=value
 }catch{}
 function remember(app){
  saved=app
  try{if(app)localStorage.setItem(key,app);else localStorage.removeItem(key)}catch{}
  update(!!app)
 }
 function open(target,app=saved){
  cancel()
  if(os==='ios'&&!app)return choose(target,false)
  const url=walkingUrl(os,app,target)
  if(os==='pc')return window.open(url,'_blank','noopener,noreferrer')
  if(os==='ios'&&app==='google'){
   const hidden=()=>{if(document.hidden)cancel()}
   const timer=setTimeout(()=>{
    cancel()
    if(!document.hidden){remember(null);choose(target,true)}
   },2000)
   cancel=()=>{
    clearTimeout(timer)
    document.removeEventListener('visibilitychange',hidden)
    window.removeEventListener('pagehide',cancel)
    cancel=()=>{}
   }
   document.addEventListener('visibilitychange',hidden)
   window.addEventListener('pagehide',cancel)
  }
  location.href=url
 }
 return {open,hasChoice:()=>!!saved,dispose:()=>cancel(),
  select(target,app){remember(app);open(target,app)},
  change(){cancel();remember(null)}}
}
