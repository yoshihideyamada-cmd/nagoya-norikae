export function device({userAgent,platform,maxTouchPoints}){
 if(/iPhone|iPad|iPod/i.test(userAgent)||platform==='MacIntel'&&maxTouchPoints>1)return 'ios'
 return /Android/i.test(userAgent)?'android':'pc'
}

export function walkingUrl(os,app,{lat,lon,name,placeId}){
 const coords=Number.isFinite(lat)&&Number.isFinite(lon)
 const query=encodeURIComponent(name)
 const dest=coords?lat+','+lon:query
 if(os==='ios'&&app!=='google')return 'https://maps.apple.com/?daddr='+dest+'&dirflg=w'
 if(os==='android'&&app==='other')return coords?'geo:'+dest+'?q='+dest+'('+query+')':'geo:0,0?q='+query
 return 'https://www.google.com/maps/dir/?api=1&destination='+dest+
  (placeId?'&destination_place_id='+encodeURIComponent(placeId):'')+'&travelmode=walking'+(os==='pc'?'':'&dir_action=navigate')
}

const key='nagoya-navi-app'
export function navigation(os,choose,update){
 let saved=null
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
  if(os==='ios'&&!app)return choose(target)
  const url=walkingUrl(os,app,target)
  if(os==='pc')return window.open(url,'_blank','noopener,noreferrer')
  location.href=url
 }
 return {open,hasChoice:()=>!!saved,
  select(target,app){remember(app);open(target,app)},
  change(){remember(null)}}
}
