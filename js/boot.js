// 初版は HTML だけが先に更新される。旧版と同名のモジュールは移行後に読む。
async function migrate(){
 if(navigator.onLine===false||!('caches' in window))return false
 const scope=new URL('./',location.href).href
 const keys=(await caches.keys()).filter(k=>k.startsWith('nagoya-norikae-'))
 for(const key of keys){
  const cache=await caches.open(key)
  if(!await cache.match(scope+'data/trips.json'))continue
  try{
   const reg=await navigator.serviceWorker?.getRegistration(scope)
   if(reg?.scope===scope)await reg.unregister()
  }catch{}
  await Promise.allSettled(keys.map(k=>caches.delete(k)))
  // キャッシュが残っても、同じ履歴項目で再読み込みするのは一度だけ。
  if(history.state?.nagoyaMigrated)return false
  history.replaceState({...history.state,nagoyaMigrated:true},'',location.href)
  location.reload()
  return true
 }
 return false
}
if(!await migrate().catch(()=>false)){
 import('./install.js').catch(()=>{})
 try{await import('./app.js')}
 catch{document.getElementById('status').textContent='読み込めません。接続して開き直してください。'}
}
