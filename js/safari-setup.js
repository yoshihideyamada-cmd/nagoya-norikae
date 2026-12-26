const status=document.getElementById('safariScriptStatus')
function showStatus(){
 const {nagoyaNavitime,nagoyaAutoReturn}=document.documentElement.dataset
 if(nagoyaAutoReturn==='ready')status.textContent='自動で戻る設定が有効です。'
 else if(nagoyaNavitime==='ready')status.textContent='以前のスクリプトです。上のリンクから「Update（更新）」を押してください。'
}
window.addEventListener('nagoya-navitime-extension',showStatus)
showStatus()
