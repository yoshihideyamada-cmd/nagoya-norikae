const $=id=>document.getElementById(id)
const status=$('safariScriptStatus')
const initialStatus=status.textContent
const relay=location.hash.startsWith('#nagoya-search=')
const marker='nagoyaReturnFromScript'
// インストールを押した履歴だけに復帰先を記録する。検索用の中継タブは対象外。
function markReturn(value){
 try{
  const state={...history.state}
  if(value)state[marker]=true
  else delete state[marker]
  history.replaceState(state,'')
 }catch{} // 履歴にアクセスできなくても手動でアプリへ戻れる。
}
let autoReturn=!relay&&history.state?.[marker]===true
if(autoReturn)markReturn(false)
const fromApp=autoReturn||['./','./index.html'].some(path=>
 new URL(path,location.href).href===document.referrer.split(/[?#]/)[0])
let waiting=false,away=false,reloading=false
function installed(){
 const data=document.documentElement.dataset
 return data.nagoyaBridgeVersion==='1.10.0'&&data.nagoyaTabCleanup==='ready'
}
function showStatus(){
 const {nagoyaNavitime,nagoyaAutoReturn,nagoyaTabCleanup,nagoyaBridgeVersion}=document.documentElement.dataset
 const ready=installed()
 const previous=nagoyaTabCleanup==='ready'||nagoyaAutoReturn==='ready'||nagoyaNavitime==='ready'||!!nagoyaBridgeVersion
 $('safariReady').hidden=!ready
 $('safariInstall').hidden=ready
 $('safariFirst').hidden=previous
 $('safariAction').textContent=previous?'Update（更新）':'Install（インストール）'
 if(ready)status.textContent='Ver.1.10.0 を確認しました。読み取り設定の自動反映が有効です。'
 else if(nagoyaBridgeVersion==='1.10.0')status.textContent='Ver.1.10.0 がまだ動作していません。Userscriptsの許可を確認してください。'
 else if(nagoyaTabCleanup==='ready')status.textContent='Ver.1.9.2でも引き続き検索できます。読み取り設定を自動で反映するには、一度だけ更新してください。'
 else if(previous)status.textContent='読み取り設定の自動反映と検索用タブの自動終了を使うには、スクリプトを更新してください。'
 else status.textContent=initialStatus
 if(ready&&autoReturn&&!document.hidden&&!reloading){
  autoReturn=false
  location.replace('./')
 }
}
function checkAgain(){
 if(reloading)return
 reloading=true
 if(autoReturn)markReturn(true)
 location.reload()
}
function resume(){
 if(document.hidden||reloading)return
 if(waiting&&away){
  waiting=away=false
  // 新しいスクリプトは通常、次のページ読み込み時に実行される。
  if(!installed())return checkAgain()
  autoReturn=fromApp
  if(autoReturn)markReturn(false)
 }
 showStatus()
}
if(!relay){
 $('safariOpen').addEventListener('click',event=>{
  if(event.defaultPrevented||event.button>0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
  waiting=true
  away=autoReturn=false
  if(fromApp)markReturn(true)
 })
 $('safariCheck').addEventListener('click',checkAgain)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)away=waiting
  else resume()
 })
 window.addEventListener('pagehide',()=>{away=waiting})
 window.addEventListener('pageshow',resume)
 window.addEventListener('nagoya-navitime-extension',showStatus)
 showStatus()
}
