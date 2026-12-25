const status=document.getElementById('safariScriptStatus')
function showStatus(){
 const {nagoyaNavitime,nagoyaBusLookup}=document.documentElement.dataset
 if(nagoyaBusLookup==='ready')status.textContent='有効です。経路の自動取り込みとバス停の照合を使えます。'
 else if(nagoyaNavitime==='ready')status.textContent='バス停の自動照合を使うには、上のボタンからスクリプトを入れ直してください。'
}
window.addEventListener('nagoya-navitime-extension',showStatus)
showStatus()
