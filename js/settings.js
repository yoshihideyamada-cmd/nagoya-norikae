import {googleClient,keyName} from './google.js'
const $=id=>document.getElementById(id)
const client=googleClient(),field=$('key'),result=$('keyResult')
await client.ready
$('personal').open=!client.shared()
$('storeKey').onclick=()=>{
 if(!field.value.trim())return result.textContent='キーを入力してください。'
 try{
  localStorage.setItem(keyName,field.value.trim())
  result.textContent='この端末に保存しました。'
 }catch{result.textContent='保存できませんでした。'}
 field.value=''
}
$('deleteKey').onclick=()=>{
 field.value=''
 try{
  localStorage.removeItem(keyName)
  result.textContent='この端末のキーを消しました。'
 }catch{result.textContent='削除できませんでした。'}
}
$('testKey').onclick=async()=>{
 const secret=field.value.trim()
 if(!secret&&!client.enabled())return result.textContent='キーを入力してください。'
 $('testKey').disabled=true
 result.textContent='確認しています…'
 const {items,error}=await client.predict('名古屋駅',crypto.randomUUID(),undefined,undefined,secret)
 result.textContent=error||(items.length?'名古屋駅の候補を取得できました。':'候補がありませんでした。')
 $('testKey').disabled=false
}
