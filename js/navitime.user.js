// ==UserScript==
// @name         なごや乗りかえ NAVITIME自動取り込み
// @namespace    https://yoshihideyamada-cmd.github.io/nagoya-norikae/
// @version      1.5.0
// @description  バス停を照合し、Safariで選んだ経路をなごや乗りかえに渡します。
// @match        https://www.navitime.co.jp/transfer/*
// @match        https://yoshihideyamada-cmd.github.io/nagoya-norikae/*
// @run-at       document-end
// @noframes
// @grant        GM.getTab
// @grant        GM.saveTab
// ==/UserScript==

;(function(){
 'use strict'
 const key='nagoya-navitime-return'
 const lifetime=30*60*1000
 const valid=id=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const code=value=>typeof value==='string'&&/^\d{8}$/.test(value)
 const validStop=stop=>typeof stop?.name==='string'&&stop.name.length<=100&&
  Number.isFinite(stop.lat)&&Number.isFinite(stop.lon)&&Array.isArray(stop.operators)
 const operatorLabels={'名古屋市営':'名古屋市営','名古屋市営バス':'名古屋市営','名鉄バス':'名鉄バス',
  '東海市循環バス':'らんらんバス','らんらんバス':'らんらんバス'}
 function stopName(name){
  return name.normalize('NFKC').replace(/\s+/g,'')
   .replace(/(?:\([^()]+\)|〔(?:名古屋市営(?:バス)?|名鉄バス|東海市循環バス|らんらんバス)〕)$/,'')
   .replace(/[ケヶ]/g,'が')
 }
 async function lookupBus(stop){
  // 市バスの「市役所」は、NAVITIMEでは名古屋城の名称で登録されている。
  const name=stop.name==='市役所'&&Math.abs(stop.lat-35.18132)<.001&&Math.abs(stop.lon-136.90528)<.001
   ?'名古屋城':stop.name
  const matches=async address=>{
   const query=new URLSearchParams({word:name,type:'busstop.shuttle_busstop.highway_busstop',limit:'10'})
   if(address)query.set('address',address)
   const response=await fetch('/async/transport/node/autocomplete?'+query,{signal:AbortSignal.timeout(4500)})
   if(!response.ok)throw Error('NAVITIMEの候補を取得できません')
   const candidates=await response.json()
   if(!Array.isArray(candidates))return []
   const rows=new Map()
   for(const item of candidates){
    if(!code(item.id)||!item.types?.some(type=>type.endsWith('busstop'))||typeof item.name!=='string'||
     stopName(item.name)!==stopName(name))continue
    const qualifier=item.name.normalize('NFKC').match(/〔([^〕]+)〕$/)?.[1]
    const operator=operatorLabels[qualifier]
    if(operator&&stop.operators.length&&!stop.operators.includes(operator))continue
    const {lat,lon}=item.coord||{}
    const meters=111195*Math.hypot(lat-stop.lat,(lon-stop.lon)*Math.cos(stop.lat*Math.PI/180))
    if(Number.isFinite(meters)&&meters<=180)rows.set(item.id,{item,meters})
   }
   return [...rows.values()].sort((a,b)=>a.meters-b.meters)
  }
  try{
   let rows=await matches('23')
   if(!rows.length)rows=await matches()
   if(rows.length===1||rows.length>1&&rows[1].meters-rows[0].meters>=35)return rows[0].item
  }catch{}
 }
 function lookupStatus(message){
  let status=document.getElementById('nagoya-bus-lookup')
  if(!status){
   status=document.createElement('p')
   status.id='nagoya-bus-lookup'
   status.setAttribute('role','status')
   const input=document.querySelector('input[name="orvStationName"]')
   const form=input?.closest('form')
   if(form)form.prepend(status)
   else document.body.prepend(status)
  }
  status.textContent=message
 }
 async function resolveBusStops(tab){
  const transfer=tab[key]
  if(location.pathname!=='/transfer/'||!valid(transfer?.id)||transfer.expires<=Date.now())return tab
  if(transfer.unmatched?.length){
   lookupStatus('停留所「'+transfer.unmatched.join('・')+'」は一致を確認できませんでした。NAVITIMEで停留所を選んでください。')
   return tab
  }
  const stops=transfer.stops?.filter(stop=>['orv','dnv'].includes(stop?.side)&&validStop(stop.bus))
  if(!stops?.length)return tab
  lookupStatus('停留所の名称と位置を照合しています…')
  const url=new URL(location.href),unmatched=[]
  const results=await Promise.all(stops.map(stop=>lookupBus(stop.bus)))
  let changed=false
  for(const [i,{side,bus}] of stops.entries()){
   const result=results[i]
   if(!result){unmatched.push(bus.name);continue}
   url.searchParams.set(side+'StationCode',result.id)
   url.searchParams.set(side+'StationName',result.name)
   changed=true
  }
  const {stops:done,...keep}=transfer
  const next={...tab,[key]:{...keep,unmatched}}
  await GM.saveTab(next)
  if(changed){
   if(['orv','dnv'].every(side=>code(url.searchParams.get(side+'StationCode'))))url.pathname='/transfer/searchlist'
   location.replace(url.href)
  }else lookupStatus('停留所「'+unmatched.join('・')+'」は一致を確認できませんでした。NAVITIMEで停留所を選んでください。')
  return next
 }
 if(typeof GM==='undefined'||typeof GM.getTab!=='function'||typeof GM.saveTab!=='function')return
 if(location.hostname==='www.navitime.co.jp'&&location.pathname.startsWith('/transfer/')){
  let writes=GM.getTab().then(tab=>resolveBusStops(tab||{})).catch(()=>({}))
  document.addEventListener('click',event=>{
   if(!event.isTrusted)return
   const item=event.target.closest?.('.js-route-summary[data-route-id],.js-route-tab')
   if(!item)return
   const selector=item.matches('.js-route-tab')?'.js-route-tab':'.js-route-summary[data-route-id]'
   const items=[...document.querySelectorAll(selector)]
   const details=[...document.querySelectorAll('li.route > .route-detail')]
   if(items.length!==details.length)return
   const index=items.indexOf(item)
   const rows=[...details[index].children].filter(row=>row.matches('.stop,.vehicle:not(.last)'))
   // 検索一覧と詳細の時刻を照合してから、駅・時刻・移動区間の本文だけを受け渡す。
   const times=row=>row?.querySelector('.time-list')?.innerText.trim()
   const summary=document.querySelectorAll('.js-route-summary[data-route-id]')[index]
   const [from,to]=summary?.querySelector('.departure-arrival-time')?.textContent.match(/\d{1,2}:\d{2}/g)||[]
   if(!from||!to||!times(rows[0])?.includes(from)||!times(rows.at(-1))?.includes(to))return
   const text=rows.map(row=>row.matches('.stop')
    ?[times(row),row.querySelector('.place')?.innerText.trim()].filter(Boolean).join('\n')
    :row.innerText.trim()).join('\n')
   if(text.length>20000)return
   writes=writes.then(async tab=>{
    const transfer=tab[key]
    if(!valid(transfer?.id)||transfer.expires<=Date.now())return tab
    const next={...tab,[key]:{...transfer,text}}
    try{await GM.saveTab(next);return next}catch{return tab}
   })
  },true)
  return
 }
 if(!/^\/nagoya-norikae\/(?:index\.html|safari\.html)?$/.test(location.pathname))return
 document.documentElement.dataset.nagoyaNavitime='ready'
 document.documentElement.dataset.nagoyaBusLookup='ready'
 window.dispatchEvent(new Event('nagoya-navitime-extension'))
 if(location.pathname.endsWith('/safari.html'))return
 let importing=false,navigating=false
 document.addEventListener('click',event=>{
  const link=event.target.closest?.('#navitime')
  if(!event.isTrusted||event.defaultPrevented||!link||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  const url=new URL(link.href)
  if(url.origin!=='https://www.navitime.co.jp'||!url.pathname.startsWith('/transfer/'))return
  event.preventDefault()
  if(navigating)return
  navigating=true
  // 検索の識別子はタブの拡張機能と自サイト内だけに置き、NAVITIMEのURLには足さない。
  async function openRoute(){
   try{
    const id=crypto.randomUUID()
    sessionStorage.setItem(key,id)
    const tab=await GM.getTab()
    const buses=JSON.parse(link.dataset?.navitimeBusStops||'[]')
    const stops=['orv','dnv'].map((side,i)=>({side,bus:buses[i]})).filter(stop=>validStop(stop.bus))
    await GM.saveTab({...tab,[key]:{id,expires:Date.now()+lifetime,stops}})
   }catch{
    try{sessionStorage.removeItem(key)}catch{}
   }
   location.assign(url.href)
  }
  openRoute()
 })
 async function importRoute(){
  if(importing||location.hash)return
  const id=sessionStorage.getItem(key)
  if(!valid(id))return
  importing=true
  try{
   for(let attempt=0;attempt<4;attempt++){
    const tab=await GM.getTab()
    const result=tab?.[key]
    if(result?.id===id&&result.expires>Date.now()&&typeof result.text==='string'&&result.text.length<=20000){
     // 設定変更やリロードで新しい検索が始まった場合は古い結果を渡さない。
     if(location.hash||sessionStorage.getItem(key)!==id)return
     const next={...tab}
     delete next[key]
     await GM.saveTab(next)
     if(location.hash||sessionStorage.getItem(key)!==id)return
     sessionStorage.removeItem(key)
     location.hash='t='+encodeURIComponent(result.text)
     return
    }
    await pause(150)
   }
   if(sessionStorage.getItem(key)===id)
    window.dispatchEvent(new Event('nagoya-navitime-no-result'))
  }finally{importing=false}
 }
 const check=()=>importRoute().catch(()=>{})
 window.addEventListener('pageshow',()=>{
  navigating=false
  check()
 })
 check()
})()
