// ==UserScript==
// @name         なごや乗りかえ NAVITIME自動取り込み
// @namespace    https://yoshihideyamada-cmd.github.io/nagoya-norikae/
// @version      1.3.0
// @description  Safariで選んだ経路を、戻ったときに同じタブのなごや乗りかえに渡します。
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
 if(typeof GM==='undefined'||typeof GM.getTab!=='function'||typeof GM.saveTab!=='function')return
 if(location.hostname==='www.navitime.co.jp'&&location.pathname.startsWith('/transfer/')){
  let writes=GM.getTab().then(tab=>tab||{}).catch(()=>({}))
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
    await GM.saveTab({...tab,[key]:{id,expires:Date.now()+lifetime}})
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
