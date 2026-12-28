const $=id=>document.getElementById(id)
const status=$('safariScriptStatus')
const progressKey='nagoya-setup-step'
const agent=window.navigator?.userAgent||''
const line=/Line\//i.test(agent)
const outside=line||window.navigator?.standalone||/iPhone|iPad|iPod/i.test(agent)&&(!/Safari/i.test(agent)||/CriOS|FxiOS|EdgiOS/i.test(agent))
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
let waiting=false,away=false,reloading=false,advanceTo=0
// 記録するのは表示する手順だけ。ほかのアプリから戻っても、許可や導入の成功とはみなさない。
let step=1
function moveTo(n){
 step=n
 advanceTo=0
 try{window.localStorage.setItem(progressKey,String(n))}catch{}
 showStatus()
}
function watchLink(id,next){
 $(id).addEventListener('click',event=>{
  if(event.defaultPrevented||event.button>0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
  advanceTo=next
 })
}
function departed(){
 away=waiting
 if(advanceTo)moveTo(advanceTo)
}
function setupWizard(){
 try{
  const saved=Number(window.localStorage.getItem(progressKey))
  if([2,3,4].includes(saved))step=saved
 }catch{}
 watchLink('openStore',2)
 watchLink('openNavitime',4)
 $('haveApp').onclick=()=>moveTo(2)
 $('enabledHere').onclick=()=>moveTo(3)
 $('allowedThere').onclick=()=>moveTo(4)
 $('prevSetup').onclick=()=>moveTo(Math.max(1,step-1))
 if(line)$('safariBrowserHint').textContent='LINEの「…」から、Safariでこのページを開いてください。'
 $('copySetup').onclick=async()=>{
  const url=new URL('./safari.html',location.href).href
  try{
   await window.navigator.clipboard.writeText(url)
   $('copySetup').textContent='コピーしました。Safariに貼り付けてください'
  }catch{
   const field=$('setupAddress')
   field.value=url
   field.hidden=false
   field.select()
  }
 }
}
function installed(){
 const data=document.documentElement.dataset
 return data.nagoyaBridgeVersion==='1.11.0'&&data.nagoyaTabCleanup==='ready'
}
function showStatus(){
 const {nagoyaNavitime,nagoyaAutoReturn,nagoyaTabCleanup,nagoyaBridgeVersion}=document.documentElement.dataset
 const ready=installed()
 const previous=nagoyaTabCleanup==='ready'||nagoyaAutoReturn==='ready'||nagoyaNavitime==='ready'||!!nagoyaBridgeVersion
 $('safariReady').hidden=!ready
 $('skipSetup').hidden=ready
 $('safariOutside').hidden=ready||!outside
 $('safariInstall').hidden=ready||!!outside
 if(ready){
  try{window.localStorage.removeItem(progressKey)}catch{}
 }
 $('safariFirst').hidden=previous
 $('safariPosition').textContent='手順 '+step+' / 4'
 $('setupProgress').value=step
 $('getApp').hidden=step!==1
 $('enableExtension').hidden=step!==2
 $('allowNavitime').hidden=step!==3
 $('safariLast').hidden=!previous&&step!==4
 $('prevSetup').hidden=previous||step===1
 $('installTitle').textContent=previous?'連携を更新する':'連携を仕上げる'
 $('safariAction').textContent=previous?'Update（更新）':'Install（インストール）'
 if(ready)status.textContent='Ver.1.11.0 を確認しました。終電・終バスの一括検索と読み取り設定の自動反映が有効です。'
 else if(nagoyaBridgeVersion==='1.11.0')status.textContent='Ver.1.11.0 がまだ動作していません。Userscriptsの許可を確認してください。'
 else if(nagoyaBridgeVersion==='1.10.0')status.textContent='Ver.1.10.0でも引き続き検索できます。終電・終バスをまとめて調べるには、一度だけ更新してください。'
 else if(nagoyaTabCleanup==='ready')status.textContent='Ver.1.9.2でも引き続き検索できます。読み取り設定を自動で反映するには、一度だけ更新してください。'
 else if(previous)status.textContent='読み取り設定の自動反映と検索用タブの自動終了を使うには、スクリプトを更新してください。'
 else status.textContent=autoReturn&&step===4?'まだ連携を確認できません。インストールとSafariの許可を確認してください。':''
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
 setupWizard()
 $('safariOpen').addEventListener('click',event=>{
  if(event.defaultPrevented||event.button>0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
  waiting=true
  away=autoReturn=false
  if(fromApp)markReturn(true)
 })
 $('safariCheck').addEventListener('click',checkAgain)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)departed()
  else resume()
 })
 window.addEventListener('pagehide',departed)
 window.addEventListener('pageshow',resume)
 window.addEventListener('nagoya-navitime-extension',showStatus)
 showStatus()
}
