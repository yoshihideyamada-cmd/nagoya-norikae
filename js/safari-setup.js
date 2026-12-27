const status=document.getElementById('safariScriptStatus')
const initialStatus=status.textContent
function showStatus(){
 const {nagoyaNavitime,nagoyaAutoReturn,nagoyaBackground,nagoyaTabCleanup}=document.documentElement.dataset
 const ready=nagoyaBackground==='ready'&&nagoyaTabCleanup==='ready'
 const previous=nagoyaAutoReturn==='ready'||nagoyaNavitime==='ready'
 document.getElementById('safariReady').hidden=!ready
 document.getElementById('safariInstall').hidden=ready
 document.getElementById('safariFirst').hidden=previous
 if(ready)status.textContent='検索用タブを自動で閉じるスクリプトを確認しました。'
 else if(previous)status.textContent='検索後にNAVITIMEのタブを自動で閉じるため、下のボタンからスクリプトを更新してください。'
 else status.textContent=initialStatus
}
document.getElementById('safariCheck').addEventListener('click',()=>location.reload())
window.addEventListener('nagoya-navitime-extension',showStatus)
window.addEventListener('pageshow',showStatus)
showStatus()
