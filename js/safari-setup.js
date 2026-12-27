const status=document.getElementById('safariScriptStatus')
const initialStatus=status.textContent
function showStatus(){
 const {nagoyaNavitime,nagoyaAutoReturn,nagoyaBackground,nagoyaStationLabels}=document.documentElement.dataset
 const ready=nagoyaBackground==='ready'&&nagoyaStationLabels==='ready'
 const previous=nagoyaAutoReturn==='ready'||nagoyaNavitime==='ready'
 document.getElementById('safariReady').hidden=!ready
 document.getElementById('safariInstall').hidden=ready
 document.getElementById('safariFirst').hidden=previous
 if(ready)status.textContent='バックグラウンド検索に対応したスクリプトを確認しました。'
 else if(previous)status.textContent='駅名や同時刻の候補を正しく読み取るため、下のボタンからスクリプトを更新してください。'
 else status.textContent=initialStatus
}
document.getElementById('safariCheck').addEventListener('click',()=>location.reload())
window.addEventListener('nagoya-navitime-extension',showStatus)
window.addEventListener('pageshow',showStatus)
showStatus()
