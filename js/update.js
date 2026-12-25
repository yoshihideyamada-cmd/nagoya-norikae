let holds=0,resume=()=>{},editing=()=>false
export function holdUpdate(isEditing){
 if(isEditing)editing=isEditing
 holds++
 return ()=>{if(!--holds)resume()}
}

function start(sw){
 const $=id=>document.getElementById(id)
 const button=$('checkUpdate'),label=$('version')
 let pending,bar,manual=false,requested=false,reloading=false,last=-Infinity
 function reload(){
  requested=true
  if(!pending||holds||location.hash.startsWith('#t=')||reloading)return
  reloading=true
  try{sessionStorage.setItem('nagoya-reloaded',pending)}catch{}
  location.reload()
 }
 function offer(){
  if(!pending||holds||location.hash.startsWith('#t='))return
  if(requested||manual)return reload()
  if(bar)return
  const dialog=document.querySelector('dialog[open]')
  if(!dialog&&!document.activeElement?.matches('input,textarea,select,[contenteditable]')&&!editing()&&!$('key')?.value)return reload()
  bar=document.createElement('div')
  bar.id='updateBar'
  bar.setAttribute('role','status')
  const apply=document.createElement('button')
  apply.textContent='更新'
  apply.onclick=reload
  bar.append('新しくなりました',apply)
  const container=dialog||document.body
  container.prepend(bar)
  dialog?.addEventListener('close',()=>document.body.prepend(bar),{once:true})
 }
 resume=offer
 sw.addEventListener('message',e=>{
  if(e.data?.type==='version')e.ports[0]?.postMessage(true)
 })
 function readVersion(changed){
  const worker=sw.controller
  if(!worker||(!label&&!changed))return
  const {port1,port2}=new MessageChannel()
  port1.onmessage=({data})=>{
   port1.close()
   if(worker!==sw.controller)return
   if(label)label.textContent='版 '+data.slice(0,6)
   if(!changed)return
   try{if(sessionStorage.getItem('nagoya-reloaded')===data)return}catch{}
   pending=data
   offer()
  }
  worker.postMessage({type:'version'},[port2])
 }
 let hasController=!!sw.controller
 sw.addEventListener('controllerchange',()=>{
  readVersion(hasController)
  hasController=!!sw.controller
 })
 readVersion(false)
 const register=()=>sw.register('./sw.js',{updateViaCache:'none'})
 let registration=register().catch(()=>null)
 async function check(){
  last=Date.now()
  let reg=await registration
  if(!reg)reg=await (registration=register().catch(()=>null))
  await reg.update()
  return reg
 }
 async function back(){
  if(bar)return reload()
  if(Date.now()-last<60000)return
  try{await check()}catch{}
 }
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')back()})
 window.addEventListener('pageshow',e=>{if(e.persisted)back()})
 if(!button)return
 button.hidden=false
 button.onclick=async()=>{
  if(pending)return reload()
  manual=true
  button.disabled=true
  const status=$('updateStatus'),before=sw.controller
  status.textContent='確認中…'
  try{
   const reg=await check()
   const worker=reg.installing||reg.waiting||reg.active
   if(worker&&worker!==before){
    status.textContent='更新中…'
    if(worker.state!=='activated')await new Promise((resolve,reject)=>{
     function check(){
      if(worker.state==='activated')resolve()
      else if(worker.state==='redundant')reject()
      else return
      worker.removeEventListener('statechange',check)
     }
     worker.addEventListener('statechange',check)
     check()
    })
    if(before)requested=true
   }
   status.textContent='最新です'
  }catch{status.textContent='更新を確認できませんでした。'}
  button.disabled=false
  manual=false
 }
}
try{if(navigator.serviceWorker)start(navigator.serviceWorker)}catch{}
