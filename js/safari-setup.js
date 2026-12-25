const status=document.getElementById('safariScriptStatus')
function showStatus(){
 if(document.documentElement.dataset.nagoyaNavitime==='ready')
  status.textContent='有効です。このページでUserscriptsが動作しています。'
}
window.addEventListener('nagoya-navitime-extension',showStatus)
showStatus()
