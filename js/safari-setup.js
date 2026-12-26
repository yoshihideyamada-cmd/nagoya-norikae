const status=document.getElementById('safariScriptStatus')
const initialStatus=status.textContent
function showStatus(){
 const {nagoyaNavitime,nagoyaAutoReturn,nagoyaRouteChoices}=document.documentElement.dataset
 const ready=nagoyaRouteChoices==='ready'
 const previous=nagoyaAutoReturn==='ready'||nagoyaNavitime==='ready'
 document.getElementById('safariReady').hidden=!ready
 document.getElementById('safariInstall').hidden=ready
 document.getElementById('safariFirst').hidden=previous
 if(ready)status.textContent='このページで経路候補の自動取り込みが有効です。'
 else if(previous)status.textContent='旧版です。アプリで経路を選ぶには、スクリプトを更新してください。'
 else status.textContent=initialStatus
}
document.getElementById('safariCheck').addEventListener('click',()=>location.reload())
window.addEventListener('nagoya-navitime-extension',showStatus)
window.addEventListener('pageshow',showStatus)
showStatus()
