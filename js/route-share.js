import {clock,shortName,stop} from './route-cards.js'

// 乗換駅の着と発を区別する。発だけ分かる駅では、前の便の着に流用しない。
export const alightTime=node=>node.arrival||(node.kind==='発'?undefined:node.time)

function vehicle(ride,node){
 if(node.busFrom){
  const code=shortName(node.bus?.code)
  const bound=shortName(node.bus?.bound)
  return ['バス',code,/行き?$/.test(bound)?bound:''].filter(Boolean).join(' ')
 }
 if(!ride)return ''
 const op=ride.symbol||ride.line.startsWith(ride.op)?'':ride.op
 const service=/^(快速特急|快速急行|特別快速|新快速|区間快速|特急|準急|急行|普通|快速|各駅停車)$/.test(node.service)?node.service:''
 const direction=ride.ring?(ride.dir==='up'?'右回り':'左回り'):''
 return [op,ride.line,direction,service].filter(Boolean).join(' ')
}

// 共有に使うのは表示中の経路の項目のみ。原文、住所欄、位置情報、時刻表の別便は使わない。
export function routeMessage({nodes,rides,goal,slot,exit,minutes,onward='徒歩'}){
 const lines=[]
 let previous,missingTime=false,lastName=''
 const event=(station,value,kind)=>{
  const time=clock(value)
  if(!time){missingTime=true;return station+' '+kind}
  const h=Number(time.slice(0,2)),m=time.slice(-2)
  const next=h>=24||previous>=24||previous>=18&&h<6
  previous=next?h%24+24:h
  return (next?'翌':'')+String(h%24).padStart(2,'0')+':'+m+' '+station+' '+kind
 }
 const destination=slot||goal?.facility||goal?.name
 const place=typeof destination==='string'?destination.replace(/[\r\n\t]+/g,' ').trim():''
 const walk=(exit?' '+exit+'から':' ')+'徒歩'+(minutes>0?' 約'+minutes+'分':'')
 if(nodes[0].onFoot){
  const origin=nodes[0].station
  const name=origin.name+(origin.gps?'':origin.bus?'（バス停）':'駅')
  if(place===origin.name&&!goal?.facility)return {text:name,missingTime}
  lines.push(name,'　↓'+walk,place||'目的地')
 }else{
  for(const [i,ride] of rides.entries()){
   const leg=nodes[i],end=nodes[i+1]
   const from=ride?.from.name||stop(leg)||stop({name:leg.busFrom})||'出発地'
   const to=ride?.to.name||stop(end)||'到着地'
   const line=vehicle(ride,leg)
   if(!line&&leg.raw?.includes('徒歩')){
    const between=i>0&&i<rides.length-1
    if(between)lines.push('　↓ 徒歩で乗換')
    else{
     if(!i)lines.push(event(from,leg.kind==='着'?undefined:leg.time,'発'))
     lines.push('　↓ 徒歩',event(to,alightTime(end),'着'))
    }
   }else{
    if(i&&!nodes[i-1].raw?.includes('徒歩'))lines.push('')
    lines.push(event(from,leg.kind==='着'?undefined:leg.time,'発'),
     '　↓ '+(line||'移動'),event(to,alightTime(end),'着'))
   }
   lastName=to
  }
  if(place&&place!==lastName&&place!==stop(nodes.at(-1))){
   lines.push('　↓'+(onward==='徒歩'?walk:' '+onward),place)
  }else if(exit)lines.push('　↓ '+exit+'へ')
 }
 return {text:lines.join('\n'),missingTime}
}

export function lineURL(text){
 return 'https://line.me/R/share?text='+encodeURIComponent(text)
}

// リンクは本文の編集欄と分離して、改行や追記で途中が切れないようにする。
export function setupShare($,links){
 const sheet=$('shareSheet'),draft=$('shareDraft'),link=$('openLine'),notice=$('shareNotice')
 const attach=$('includeLink'),optIn=$('privateLink'),manual=$('shareManual')
 let route,url
 function message(){
  if(!url)return draft.value
  const label=route.nodes[0].onFoot?'徒歩案内を開く':'乗車位置・経路を開く'
  return draft.value.trimEnd()+'\n\n'+label+'\n'+url
 }
 function update(){
  const blank=!draft.value.trim()
  $('copyRoute').disabled=blank
  $('copyLink').hidden=!url
  if(blank)link.removeAttribute('href')
  else link.href=lineURL(message())
  link.setAttribute('aria-disabled',String(blank))
  notice.textContent=''
  manual.hidden=true
  manual.value=''
 }
 function prepare(){
  url=''
  const gps=route.nodes[0].station?.gps,place=route.slot
  const privateOnly=gps||route.nodes[0].onFoot&&place
  $('privateLinkRow').hidden=!(gps||place)||!attach.checked
  $('privateLinkLabel').textContent=[gps&&'出発地点',place].filter(Boolean).join('と')+'の位置をリンクに含める'
  let note='リンクなしで文面だけを送ります。'
  if(attach.checked){
   if(privateOnly&&!optIn.checked)note='位置を含めるとリンクを付けられます。今は文面だけを送ります。'
   else try{
    const hash=links.encode(route,optIn.checked)
    if(!hash)throw new Error()
    url=new URL('./',location.href).href+hash
    note=place&&!optIn.checked?'リンクでは降りる場所まで案内します。':
     optIn.checked?'リンクを知っている人はこの位置を確認できます。':
     '相手はアプリのインストール不要です。文面を編集しても経路は変わりません。'
   }catch{
    note='この経路のリンクを作れませんでした。文面だけを送ります。'
   }
  }
  $('linkNote').textContent=note
  update()
 }
 draft.oninput=update
 attach.onchange=()=>{optIn.checked=false;prepare()}
 optIn.onchange=prepare
 async function copy(getText){
  const text=getText()
  if(!text)return
  try{
   await navigator.clipboard.writeText(text)
   if(sheet.open&&text===getText())notice.textContent='コピーしました'
  }catch{
   if(!sheet.open||text!==getText())return
   manual.hidden=false
   manual.value=text
   manual.focus()
   manual.select()
   manual.setSelectionRange(0,text.length)
   notice.textContent='選択した文を長押ししてコピーしてください'
  }
 }
 $('copyRoute').onclick=()=>copy(message)
 $('copyLink').onclick=()=>copy(()=>url)
 sheet.onclose=()=>{
  draft.value=url=''
  route=undefined
  optIn.checked=false
  update()
 }
 return value=>{
  route=value
  const {text,missingTime}=routeMessage(route)
  draft.value=text
  draft.rows=Math.min(12,Math.max(4,text.split('\n').length+1))
  $('shareMissing').hidden=!missingTime
  attach.checked=true
  optIn.checked=false
  prepare()
  sheet.showModal()
 }
}
