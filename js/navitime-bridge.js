// 読み取り規則はこのサイトのリリースに含める。拡張側は項目名と短い語句のみを受け取る。
export const bridgeVersion='1.10.0'
export const readingRules=JSON.stringify({
 v:1,
 classes:{time:'departure-arrival-time',price:'price',section:'section-name',
  node:'node-link',via:'via-station-name',clock:'time-list'},
 keep:['乗車位置','降車口','途中下車','降り口','のりば変更']
})
export function supportsRules(data){
 return data?.nagoyaBridgeVersion===bridgeVersion&&data.nagoyaTabCleanup==='ready'
}

// ユーザーが更新を開いたときだけ再読込する。権限の許可や更新の承認はSafari側で行う。
export function scriptUpdate({doc,win,save,canReload}){
 const key='nagoya-script-check'
 let waiting=false,away=false,checking=false
 let returned=false
 try{
  returned=win.sessionStorage.getItem(key)===bridgeVersion
  win.sessionStorage.removeItem(key)
 }catch{}
 function notify(){
  if(!returned||!supportsRules(doc.documentElement?.dataset))return
  returned=false
  doc.getElementById('scriptStatus').textContent='更新しました。次回から読み取り設定はアプリと一緒に更新されます。'
 }
 function check(){
  if(!waiting||!away||doc.hidden||checking)return
  waiting=away=false
  if(supportsRules(doc.documentElement?.dataset)){returned=true;notify();return}
  if(!canReload())return
  checking=true
  try{win.sessionStorage.setItem(key,bridgeVersion)}catch{}
  win.location.reload()
 }
 if(doc.addEventListener){
  doc.addEventListener('visibilitychange',()=>{
   if(doc.hidden)away=waiting
   else check()
  })
  win.addEventListener('pagehide',()=>{away=waiting})
  win.addEventListener('pageshow',check)
  win.addEventListener('nagoya-navitime-extension',notify)
 }
 notify()
 return (link,upgrade)=>{
  link.href=upgrade?'./js/navitime.user.js?v='+bridgeVersion:'./safari.html'
  link.target=upgrade?'_blank':'_self'
  link.rel='noopener'
  link.onclick=event=>{
   if(event?.defaultPrevented||event?.button>0||event?.metaKey||event?.ctrlKey||event?.altKey||event?.shiftKey)return
   save()
   waiting=upgrade
   away=false
  }
 }
}
