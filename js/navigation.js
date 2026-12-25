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
