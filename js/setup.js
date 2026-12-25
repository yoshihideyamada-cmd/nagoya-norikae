const prefix=document.getElementById('prefix')
prefix.textContent=new URL('./',location.href)+'#t='
document.getElementById('standalone').hidden=!(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches)

for(const [id,value] of [
 ['copyLink',new URL('./setup.html',location.href).href],
 ['copyName',document.getElementById('shortcutName').textContent],
 ['copyText',prefix.textContent]
]){
 const button=document.getElementById(id)
 const status=button.parentElement.querySelector('[role=status]')
 const input=button.parentElement.querySelector('input')
 button.onclick=async()=>{
  status.textContent=''
  input.hidden=true
  try{
   await navigator.clipboard.writeText(value)
   status.textContent='コピーしました'
  }catch{
   status.textContent='下の文を長押しして「コピー」を押してください。'
   input.value=value
   input.hidden=false
   input.focus()
   input.select()
  }
 }
}

const checks=[...document.querySelectorAll('.check input')]
try{
 const saved=JSON.parse(localStorage.getItem('nagoya-setup'))
 checks.forEach((box,i)=>box.checked=saved?.[i]===true)
}catch{}
for(const box of checks)box.onchange=()=>{
 try{localStorage.setItem('nagoya-setup',JSON.stringify(checks.map(box=>box.checked)))}catch{}
}

const result=document.getElementById('shareResult')
document.getElementById('sample').onclick=async()=>{
 result.textContent=''
 try{
  await navigator.share({text:'金山→名城線左回り→自由ヶ丘 2番出口'})
 }catch(error){
  if(error.name!=='AbortError')result.textContent='見本を共有できませんでした。下の「本番」の手順で乗換NAVITIMEから試してください。'
 }
}
