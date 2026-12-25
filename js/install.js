const $=id=>document.getElementById(id)
const ua=navigator.userAgent
const ios=/iPhone|iPad|iPod/i.test(ua)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
const android=/Android/i.test(ua)
const embedded=(ios||android)&&(/Line\/|Instagram|FBAN|FBAV|Twitter|MicroMessenger|; wv\b/i.test(ua)||ios&&!/Safari/i.test(ua))
const mode=matchMedia('(display-mode: standalone)')
let show=ios||android,expanded=false,promptEvent,installed=false,visible=false
try{if(localStorage.getItem('nagoya-dismiss'))show=false}catch{}
try{if(sessionStorage.getItem('nagoya-later'))show=false}catch{}
function update(){
 const done=installed||mode.matches||navigator.standalone
 $('installGuide').hidden=done||!show||!$('result').hidden||!$('segment').hidden
 $('showInstall').hidden=!!done||!$('installGuide').hidden
 $('installSteps').hidden=!expanded
 $('browserSteps').hidden=!embedded
 $('openSafari').hidden=!ios
 $('openChrome').hidden=!android
 $('iosSteps').hidden=embedded||android
 $('androidSteps').hidden=embedded||ios
 $('installBtn').hidden=!android||embedded||!promptEvent
 $('installMore').hidden=!$('installBtn').hidden
 $('installMore').setAttribute('aria-expanded',String(expanded))
 $('shareHint').hidden=!visible||!expanded||!!done
}
const screenObserver=new MutationObserver(update)
for(const id of ['result','segment'])screenObserver.observe($(id),{attributeFilter:['hidden']})
if(ios&&!embedded&&'IntersectionObserver' in window)
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe($('iosSteps'))
if(mode.addEventListener)mode.addEventListener('change',update)
else mode.addListener(update)
$('showInstall').onclick=$('installMore').onclick=()=>{
 show=expanded=true
 update()
 $('installSheet').showModal()
}
$('installClose').onclick=()=>$('installSheet').close()
$('installSheet').onclose=()=>{expanded=false;update()}
$('installLater').onclick=()=>{
 try{sessionStorage.setItem('nagoya-later','1')}catch{}
 show=false;update()
}
function dismiss(){
 $('installSheet').close()
 try{localStorage.setItem('nagoya-dismiss','1')}catch{}
 show=false;update()
}
$('installDone').onclick=dismiss
$('copyInstallLink').onclick=async()=>{
 const url=location.origin+location.pathname,input=$('installUrl')
 try{
  await navigator.clipboard.writeText(url)
  input.hidden=true
  $('installCopyMsg').textContent='コピーしました。SafariかChromeのアドレス欄に貼り付けてください。'
 }catch{
  $('installCopyMsg').textContent='下のリンクを長押ししてコピーし、SafariかChromeのアドレス欄に貼り付けてください。'
  input.value=url;input.hidden=false;input.focus();input.select();input.setSelectionRange(0,url.length)
 }
}
addEventListener('beforeinstallprompt',e=>{
 if(!android||embedded)return
 e.preventDefault();promptEvent=e;update()
})
$('installBtn').onclick=async()=>{
 if(!promptEvent)return
 const request=promptEvent
 promptEvent=null
 try{await request.prompt()}catch{$('installMore').click()}
 update()
}
addEventListener('appinstalled',()=>{installed=true;promptEvent=null;dismiss()})
update()
