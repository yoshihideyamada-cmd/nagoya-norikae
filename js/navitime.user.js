// ==UserScript==
// @name         なごや乗りかえ NAVITIME自動取り込み
// @description  ページメニュー → Userscripts → Install（更新時はUpdate）。NAVITIMEの検索結果をなごや乗りかえに取り込みます。
// @namespace    https://yoshihideyamada-cmd.github.io/nagoya-norikae/
// @version      1.11.0
// @updateURL    https://yoshihideyamada-cmd.github.io/nagoya-norikae/js/navitime.user.js
// @downloadURL  https://yoshihideyamada-cmd.github.io/nagoya-norikae/js/navitime.user.js
// @match        https://www.navitime.co.jp/transfer/*
// @match        https://yoshihideyamada-cmd.github.io/nagoya-norikae/*
// @run-at       document-end
// @noframes
// @grant        GM.getTab
// @grant        GM.saveTab
// @grant        GM.openInTab
// @grant        GM.closeTab
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.listValues
// ==/UserScript==

;(function(){
 'use strict'
 const key='nagoya-navitime-return'
 const app='https://yoshihideyamada-cmd.github.io/nagoya-norikae/'
 const lifetime=30*60*1000
 // 検索1回分の読み取り項目。セレクターや正規表現を外からは受け取らない。
 const defaults={time:'departure-arrival-time',price:'price',section:'section-name',
  node:'node-link',via:'via-station-name',clock:'time-list'}
 function cleanRules(input){
  if(input?.v!==1)return
  const classes={},keep=[]
  for(const key of Object.keys(defaults)){
   const name=input.classes?.[key]
   if(typeof name==='string'&&/^[A-Za-z_][A-Za-z0-9_-]{0,47}$/.test(name))classes[key]=name
  }
  if(Array.isArray(input.keep))for(const term of input.keep){
   if(typeof term==='string'&&/^[ぁ-ゖァ-ヺ一-鿿々ー0-9０-９]{1,20}$/.test(term)){
    const word=term.normalize('NFKC')
    if(!keep.includes(word))keep.push(word)
    if(keep.length===10)break
   }
  }
  if(keep.length||Object.keys(classes).length)return {v:1,classes,keep}
 }
 function linkRules(value){
  if(typeof value!=='string'||value.length>4096)return
  try{return cleanRules(JSON.parse(value))}catch{}
 }
 let rules
 function matchedRules(transfer){
  if(!transfer?.rules||!current(transfer,transfer.id))return
  if(transfer.target===location.href||searchMatches(transfer))return cleanRules(transfer.rules)
 }
 function field(row,...keys){
  for(const names of [rules?.classes,defaults])for(const key of keys){
   const name=names?.[key]
   if(!name||names===defaults&&rules?.classes[key]===name)continue
   const node=row?.querySelector?.('.'+name)
   if(node)return node
  }
 }
 const valid=id=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const code=value=>typeof value==='string'&&/^\d{8}$/.test(value)
 const validStop=stop=>typeof stop?.name==='string'&&stop.name.length<=100&&
  Number.isFinite(stop.lat)&&Number.isFinite(stop.lon)&&Array.isArray(stop.operators)
 const operatorLabels={'名古屋市営':'名古屋市営','名古屋市営バス':'名古屋市営','名鉄バス':'名鉄バス',
  '東海市循環バス':'らんらんバス','らんらんバス':'らんらんバス'}
 function stopName(name){
  return name.normalize('NFKC').replace(/\s+/g,'')
   .replace(/(?:\([^()]+\)|〔(?:名古屋市営(?:バス)?|名鉄バス|東海市循環バス|らんらんバス)〕)$/,'')
   .replace(/[ケヶ]/g,'が')
 }
 async function lookupBus(stop){
  // 市バスの「市役所」は、NAVITIMEでは名古屋城の名称で登録されている。
  const name=stop.name==='市役所'&&Math.abs(stop.lat-35.18132)<.001&&Math.abs(stop.lon-136.90528)<.001
   ?'名古屋城':stop.name
  const matches=async address=>{
   const query=new URLSearchParams({word:name,type:'busstop.shuttle_busstop.highway_busstop',limit:'10'})
   if(address)query.set('address',address)
   const response=await fetch('/async/transport/node/autocomplete?'+query,{signal:AbortSignal.timeout(4500)})
   if(!response.ok)throw Error('NAVITIMEの候補を取得できません')
   const candidates=await response.json()
   if(!Array.isArray(candidates))return []
   const rows=new Map()
   for(const item of candidates){
    if(!code(item.id)||!item.types?.some(type=>type.endsWith('busstop'))||typeof item.name!=='string'||
     stopName(item.name)!==stopName(name))continue
    const qualifier=item.name.normalize('NFKC').match(/〔([^〕]+)〕$/)?.[1]
    const operator=operatorLabels[qualifier]
    if(operator&&stop.operators.length&&!stop.operators.includes(operator))continue
    const {lat,lon}=item.coord||{}
    const meters=111195*Math.hypot(lat-stop.lat,(lon-stop.lon)*Math.cos(stop.lat*Math.PI/180))
    if(Number.isFinite(meters)&&meters<=180)rows.set(item.id,{item,meters})
   }
   return [...rows.values()].sort((a,b)=>a.meters-b.meters)
  }
  try{
   let rows=await matches('23')
   if(!rows.length)rows=await matches()
   if(rows.length===1||rows.length>1&&rows[1].meters-rows[0].meters>=35)return rows[0].item
  }catch{}
 }
 function lookupStatus(message){
  let status=document.getElementById('nagoya-bus-lookup')
  if(!status){
   status=document.createElement('p')
   status.id='nagoya-bus-lookup'
   status.setAttribute('role','status')
   const input=document.querySelector('input[name="orvStationName"]')
   const form=input?.closest('form')
   if(form)form.prepend(status)
   else document.body.prepend(status)
  }
  status.textContent=message
 }
 async function resolveBusStops(tab){
  const transfer=tab[key]
  if(location.pathname!=='/transfer/'||!valid(transfer?.id)||transfer.expires<=Date.now())return tab
  if(transfer.unmatched?.length){
   lookupStatus('停留所「'+transfer.unmatched.join('・')+'」は一致を確認できませんでした。NAVITIMEで停留所を選んでください。')
   return tab
  }
  const stops=transfer.stops?.filter(stop=>['orv','dnv'].includes(stop?.side)&&validStop(stop.bus))
  if(!stops?.length)return tab
  lookupStatus('停留所の名称と位置を照合しています…')
  const url=new URL(location.href),unmatched=[]
  const results=await Promise.all(stops.map(stop=>lookupBus(stop.bus)))
  if(transfer.background&&(!await ownsWorker(transfer,url.href)||transfer.expires<=Date.now()))return {}
  let changed=false
  for(const [i,{side,bus}] of stops.entries()){
   const result=results[i]
   if(!result){unmatched.push(bus.name);continue}
   url.searchParams.set(side+'StationCode',result.id)
   url.searchParams.set(side+'StationName',result.name)
   changed=true
  }
  const {stops:done,...keep}=transfer
  if(changed&&['orv','dnv'].every(side=>code(url.searchParams.get(side+'StationCode'))))url.pathname='/transfer/searchlist'
  if(keep.target===location.href)keep.target=url.href
  const next={...tab,[key]:{...keep,unmatched}}
  await GM.saveTab(next)
  if(changed){
   if(transfer.background&&(detached||location.href!==transfer.target))return {}
   location.replace(url.href)
  }else lookupStatus('停留所「'+unmatched.join('・')+'」は一致を確認できませんでした。NAVITIMEで停留所を選んでください。')
  return next
 }
 function feedback(message,link=false){
  let notice=document.getElementById('nagoya-route-status')
  if(!notice){
   notice=document.createElement('div')
   notice.id='nagoya-route-status'
   notice.setAttribute('role','status')
   notice.style.cssText='position:fixed;bottom:calc(16px + env(safe-area-inset-bottom,0px));left:12px;right:12px;z-index:2147483647;max-width:420px;margin:auto;background:#15181e;color:white;padding:16px;border-radius:14px;border-left:6px solid #ffc400;box-shadow:0 3px 15px #0005;font:bold 16px/1.5 system-ui;text-align:center'
   document.body.append(notice)
  }
  notice.textContent=message
  // 遷移中に経路タブを選び直せるよう、通知でタップを遮らない。
  notice.style.pointerEvents=link?'auto':'none'
  if(link){
   const resume=document.createElement('a')
   resume.href=app
   resume.textContent='なごや乗りかえに戻る'
   resume.style.cssText='display:block;color:#ffc400;padding:10px 0'
   notice.append(resume)
  }
  return notice
 }
 // スマホ版の詳細にはIDがなくても、各経路の直上に時刻と運賃がある。
 // 同時刻の候補は乗換駅の順序も合わせる。並び順では対応付けない。
 const stampsOf=s=>field(s,'time')?.textContent?.match(/\d{1,2}:\d{2}/g)
 const clock=s=>stampsOf(s)?.map(v=>v.padStart(5,'0')).join('/')
 const fare=s=>field(s,'price')?.textContent?.normalize('NFKC').replace(/\s/g,'').match(/[\d,]+円/)?.[0]||''
 const tag=s=>clock(s)+'|'+fare(s)
 // .place には駅名の隣に「同じホーム乗換」などの案内も入る。
 function placeName(el){
  const name=field(el,'section','node')||el
  return (name?.textContent||name?.innerText||'').replace(/\s+/g,'')
 }
 const namesOf=nodes=>Array.from(nodes||[],n=>placeName(n).normalize('NFKC'))
 function viaNames(row){
  const name=rules?.classes.via
  if(name&&name!==defaults.via){
   const nodes=row.querySelectorAll?.('.'+name)
   if(nodes?.length)return namesOf(nodes)
  }
  return namesOf(row.querySelectorAll?.('.'+defaults.via))
 }
 function panel(detail){
  return detail.parentElement?.querySelector?.(':scope > .summary-area > .route-summary')
 }
 function groups(summaries,details){
  const panels=details.map(panel)
  if(!panels.every(s=>s&&clock(s)))return
  const a=summaries.map(tag).sort(),b=panels.map(tag).sort()
  if(a.every((k,i)=>k===b[i]))return panels
 }
 // 詳細と一覧をIDで対応させる。IDが無い同時刻の便は順番だけで決めない。
 function ordered(summaries,details){
  if(!summaries.length||summaries.length!==details.length)return
  const ids=summaries.map(s=>s.dataset?.routeId)
  if(new Set(ids).size!==ids.length||ids.some(id=>!id))return
  const keys=details.map(d=>d.dataset?.routeId||d.parentElement?.dataset?.routeId)
  if(keys.some(Boolean)){
   if(new Set(keys).size!==ids.length||!ids.every(id=>keys.includes(id)))return
   const sorted=ids.map(id=>details[keys.indexOf(id)])
   if(sorted.some((d,i)=>panel(d)&&tag(panel(d))!==tag(summaries[i])))return
   return sorted
  }
  const panels=groups(summaries,details)
  if(panels){
   const indices=summaries.map(s=>{
    const matches=panels.flatMap((p,j)=>tag(s)===tag(p)?[j]:[])
    if(matches.length===1)return matches[0]
    const stops=viaNames(s)
    const same=matches.filter(j=>JSON.stringify(namesOf(details[j].querySelectorAll?.(':scope > .stop .place')).slice(1,-1))===JSON.stringify(stops))
    return same.length===1?same[0]:-1
   })
   if(!indices.includes(-1)&&new Set(indices).size===details.length)return indices.map(j=>details[j])
   return
  }
  if(details.some(panel))return
  const times=summaries.map(clock)
  if(times.every(Boolean)&&new Set(times).size===times.length)return details
 }
 function selection(item){
  const summaries=[...document.querySelectorAll('.js-route-summary[data-route-id]')]
  const details=ordered(summaries,[...document.querySelectorAll('li.route > .route-detail')])
  if(!details)return
  // 詳細のタブ列は経路の数だけ繰り返される。押した列の中で位置を求める。
  const items=item.matches('.js-route-tab')?[...item.parentElement.querySelectorAll('.js-route-tab')]:summaries
  const index=items.indexOf(item)
  if(index<0||items.length!==details.length||summaries.length!==details.length)return
  const rows=[...details[index].children].filter(row=>row.matches('.stop,.vehicle:not(.last)'))
  const times=row=>field(row,'clock')?.innerText?.trim()
  const [from,to]=stampsOf(summaries[index])||[]
  const same=(time,expected)=>time?.match(/\d{1,2}:\d{2}/)?.[0].replace(/^0/,'')===expected.replace(/^0/,'')
  if(!from||!to||rows.length<3||!same(times(rows[0]),from)||!same(times(rows.at(-1)),to))return
  const parts=[]
  for(const row of rows){
   if(row.matches('.stop')){
    const time=times(row),place=placeName(row.querySelector('.place'))
    if(!time||!place)return
    parts.push(time,place)
   }else parts.push(row.innerText.trim())
  }
  const text=parts.join('\n')
  if(text.length<=20000&&parts.every(Boolean))return text
 }
 // 自分で開始した1回の検索と、同じタブで開いた結果だけを照合する。
 function searchMatches(transfer){
  if(!transfer?.target||location.pathname!=='/transfer/searchlist'||transfer.unmatched?.length)return false
  const actual=new URL(location.href),wanted=new URL(transfer.target)
  if(wanted.pathname!==actual.pathname||actual.origin!==wanted.origin)return false
  for(const side of ['orv','dnv'])if(!code(wanted.searchParams.get(side+'StationCode')))return false
  actual.searchParams.sort()
  wanted.searchParams.sort()
  return actual.search===wanted.search
 }
 // 広告、リンク、時刻表へのボタン、お知らせは渡さず、移動に使う項目を取り出す。
 function service(row){
  // 翌日以降の検索では路線名の前に注記が入る。先頭の項目を選ぶ前に除く。
  const body=row.innerText.normalize('NFKC').replace(/※\s*経路結果は翌日以降の便となります。?/g,' ').replace(/時刻表/g,' ')
  const fields=body.split(/\n|\s*\|\s*/).map(x=>x.trim()).filter(Boolean)
  // 徒歩区間では改札と出口が先頭に並び、その後に次のバス乗り場が出ることがある。
  if(fields.some(x=>/^徒歩(?:$|\s|\d)/.test(x))){
   const stand=body.match(/\d+\s*番(?:のりば|乗り場|乗場)/)?.[0]
   return stand?'徒歩 '+stand:'徒歩'
  }
  return fields.filter((x,i)=>!i||/行き?$|方面$|番(?:ホーム|のりば|乗り場|乗場)|ドアが開|^\d+駅$|乗り|から乗車|払い|バス|^名古屋市営|^直通/.test(x)||
    rules?.keep.some(word=>x.includes(word)))
   .filter(x=>!/[【】]|https?:|時刻表|お知らせ|ダイヤ改正/.test(x))
   .map(x=>x.replace(/\d{1,2}:\d{2}\s*[発着]/g,' ').replace(/\s+/g,' ').trim())
   .filter(Boolean).join(' ')
 }
 function routeFacts(item,detail){
  if(detail.dataset?.routeId&&detail.dataset.routeId!==item.dataset.routeId)return
  const times=stampsOf(item)
  const rows=[...detail.children].filter(r=>r.matches('.stop,.vehicle:not(.last)'))
  if(!times||times.length<2||rows.length<3||rows.length%2===0)return
  const places=[],parts=[]
  let stand=''
  for(const [i,row] of rows.entries()){
   if(i%2){
    if(row.matches('.stop'))return
    let line=service(row)
    if(!line||line.length>600)return
    // のりばは歩行区間ではなく、次の乗車区間に対応する。
    if(line.startsWith('徒歩 ')){
     stand=line.slice(3)
     line='徒歩'
    }else if(stand){
     if(!/番(?:ホーム|のりば|乗り場|乗場)|線(?:快速|特急|急行|普通|\s|$)/.test(line))line+=' '+stand
     stand=''
    }
    parts.push(line)
    continue
   }
   if(!row.matches('.stop'))return
   const t=field(row,'clock')?.innerText?.normalize('NFKC')
   const stamps=[...(t||'').matchAll(/(\d{1,2}:\d{2})\s*([発着])/g)]
   const place=placeName(row.querySelector('.place'))
   if(!place||place.length>100||stamps.map(v=>v[2]).join('')!==(!i?'発':i===rows.length-1?'着':'着発'))return
   places.push(place)
   parts.push(...stamps.map(m=>m[1]+' '+m[2]),place)
  }
  const same=(a,b)=>a.replace(/^0/,'')===b.replace(/^0/,'')
  if(!same(parts[0].split(' ')[0],times[0])||!same(parts.at(-2).split(' ')[0],times[1]))return
  const price=fare(item)
  const text=parts.join('\n')
  if(text.length<=20000)return {text,places,price}
 }
 const signature=choices=>Array.isArray(choices)&&JSON.stringify(choices.map(c=>[c.text,c.places,c.price]))
 function candidates(allowPartial=false){
  const summaries=[...document.querySelectorAll('.js-route-summary[data-route-id]')]
  const rows=[...document.querySelectorAll('li.route > .route-detail')]
  const details=ordered(summaries,rows)
  if(details){
   const choices=summaries.map((s,i)=>routeFacts(s,details[i]))
   if(choices.every(Boolean))return choices
  }
  // 時刻・運賃・経由駅まで一致する別便は、各詳細自身のヘッダーと本文を一組で読む。
  // 他のカードの運賃を借りない。部分的な読込中は最後の再検査まで待つ。
  if(!rows.length||rows.length!==summaries.length||rows.some(r=>r.dataset?.routeId||r.parentElement?.dataset?.routeId))return
  const ids=new Set(summaries.map(s=>s.dataset.routeId))
  if(ids.size!==rows.length||ids.has(''))return
  const panels=groups(summaries,rows)
  if(!panels)return
  const own=panels.map((s,i)=>routeFacts(s,rows[i]))
  if(own.every(Boolean))return own
  if(allowPartial&&own.some(Boolean))return own.filter(Boolean)
 }
 if(typeof GM==='undefined'||typeof GM.getTab!=='function'||typeof GM.saveTab!=='function')return
 // 1回の検索につき、呼び出し元と専用タブで一時的に共有する。駅名や条件を中継URLに入れない。
 const supportsBackground=['openInTab','closeTab','getValue','setValue','deleteValue'].every(n=>typeof GM[n]==='function')
 const jobKey=id=>key+':background:'+id
 const relay='#nagoya-search='
 const waitForResults=25000
 const current=(record,id)=>record?.id===id&&valid(id)&&Number.isFinite(record.expires)&&record.expires>Date.now()
 const allowed=url=>url.origin==='https://www.navitime.co.jp'&&['/transfer/','/transfer/searchlist'].includes(url.pathname)&&
  !url.username&&!url.password&&!url.hash
 async function clearJob(id){
  try{await GM.deleteValue(jobKey(id))}catch{}
 }
 // 親タブは移動先を確認できない。専用タブ自身で、検索IDと現在のページを毎回照合する。
 let detached=false,closing=false
 window.addEventListener('pagehide',()=>{detached=true})
 async function ownsWorker(transfer,href){
  if(detached||location.href!==href||!transfer?.background||!valid(transfer.id))return false
  const own=(await GM.getTab())?.[key]
  return !detached&&location.href===href&&own?.background&&own.id===transfer.id&&
   own.request===transfer.request&&own.target===transfer.target&&own.expires===transfer.expires&&
   own.workerId===transfer.workerId
 }
 async function closeWorker(transfer,href){
  if(closing||detached||location.href!==href)return
  closing=true
  // 一時的な拒否や、成功応答の後もページが残る場合に備える。移動・終了後は再試行しない。
  for(const delay of [0,600,1200]){
   if(delay)await pause(delay)
   try{
    if(!await ownsWorker(transfer,href))return
    // Userscripts の closeTab(0) は呼び出し元が対象になる。ID は openInTab の正の整数のみ。
    const tabId=transfer.workerId
    if(!delay&&Number.isSafeInteger(tabId)&&tabId>0)GM.closeTab(tabId).catch(()=>{})
    else if(delay===1200&&typeof window.close==='function')window.close()
    else GM.closeTab().catch(()=>{})
   }catch{}
  }
 }
 function watchWorker(transfer,href){
  // 読み込みの停滞・拡張の保存エラーでも、検索の期限を過ぎたら専用ページを終了する。
  setTimeout(()=>closeWorker(transfer,href),Math.max(0,transfer.expires-Date.now()))
 }
 // 中継タブは、直前にアプリで準備した検索を一度だけ引き受ける。
 async function receiveJob(id){
  if(!supportsBackground||!valid(id)||sessionStorage.getItem(key))return
  const href=location.href
  const job=await GM.getValue(jobKey(id))
  if(!current(job,id)||!['opening','pending'].includes(job.state)||!allowed(new URL(job.request)))return
  const tab=await GM.getTab()||{}
  if(tab[key]||detached||location.href!==href)return
  const transfer={id,expires:job.expires,request:job.request,target:job.request,stops:job.stops,
   rules:cleanRules(job.rules),background:true,workerId:job.workerId}
  await GM.saveTab({...tab,[key]:transfer})
  watchWorker(transfer,href)
  if(!await ownsWorker(transfer,href))return
  let pending=await GM.getValue(jobKey(id))
  while(current(pending,id)&&pending.state==='opening'&&!detached&&location.href===href){
   await pause(100)
   pending=await GM.getValue(jobKey(id))
  }
  if(!current(pending,id)||pending.state!=='pending'||pending.request!==job.request||pending.expires!==job.expires)
   return closeWorker(transfer,href)
  if(job.state==='opening'){
   if(!await ownsWorker(transfer,href))return
   transfer.workerId=pending.workerId
   transfer.stops=pending.stops
   transfer.rules=cleanRules(pending.rules)
   await GM.saveTab({...tab,[key]:transfer})
  }
  const running={id,expires:job.expires,request:job.request,state:'running'}
  await GM.setValue(jobKey(id),running)
  if(!detached&&location.href===href&&current(running,id))location.replace(job.request)
 }
 async function sendChoices(transfer,choices){
  const {id,request,expires}=transfer
  if(!supportsBackground||!transfer.background||!valid(id))return
  const href=location.href
  const matches=searchMatches(transfer)
  if(!matches&&href!==transfer.target)return
  try{
   const job=await GM.getValue(jobKey(id))
   if(!await ownsWorker(transfer,href)||!current(job,id)||job.state!=='running'||job.request!==request||job.expires!==expires)return
   const ok=matches&&Array.isArray(choices)&&choices.length
   await GM.setValue(jobKey(id),{id,request,expires,state:ok?'result':'failed',choices:ok?choices:[]})
  }finally{await closeWorker(transfer,href)}
 }
 function deliver(request,choices){
  document.documentElement.dataset.nagoyaCandidates=JSON.stringify({request,choices})
  window.dispatchEvent(new Event('nagoya-navitime-candidates'))
 }
 if(location.hostname==='www.navitime.co.jp'&&location.pathname.startsWith('/transfer/')){
  const pageUrl=location.href
  const loading=GM.getTab().then(async tab=>{
   const transfer=tab?.[key]
   if(transfer?.background){
    if(!supportsBackground||transfer.claimed||!valid(transfer.id)||!Number.isFinite(transfer.expires)||
     transfer.expires+waitForResults<Date.now()||detached||location.href!==pageUrl)return {}
    // 同じタブを手動で使い直した場合は、同じ検索URLに戻っても自動で閉じない。
    // バス停の照合先へ自動で進む場合だけ resolveBusStops が次のURLを改めて登録する。
    await GM.saveTab({...tab,[key]:{...transfer,claimed:true}}).catch(()=>{})
    if(!allowed(new URL(pageUrl))||transfer.target!==pageUrl&&!searchMatches(transfer))return {}
    watchWorker(transfer,pageUrl)
    const job=await GM.getValue(jobKey(transfer.id))
    if(!current(job,transfer.id)||job.state!=='running'||job.request!==transfer.request||job.expires!==transfer.expires){
     await closeWorker(transfer,pageUrl)
     return {}
    }
   }
   // 他の検索や通常の閲覧に、先の検索向けの項目を適用しない。
   if(location.href===pageUrl)rules=matchedRules(transfer)
   return resolveBusStops(tab||{})
  }).catch(()=>({}))
  let latest=0,writes=loading,worker=false
  loading.then(tab=>{worker=!!tab[key]?.background})
  // 一覧と全区間が揃い、連続して同じ内容になってから戻る。取得のための再検索はしない。
  async function collect(){
   const initial=(await loading)[key]
   if(!initial?.request)return
   const active=()=>!latest&&valid(initial?.id)&&initial.expires>Date.now()&&searchMatches(initial)&&
    (!initial.background||location.href===pageUrl)
   // 置換直後の検索フォームのDOMを新しい検索結果と取り違えない。
   if(initial?.background&&location.href!==pageUrl)return
   if(initial?.background&&!active()){
    // 未登録のバス停が解決した直後は、新しいページで結果を受け取る。
    if(!latest&&location.href===pageUrl&&initial.target===pageUrl)await sendChoices(initial)
    return
   }
   if(!active()||initial.text||initial.choices)return
   let previous=''
   for(let tick=0;tick<21&&active();tick++){
    // 結果の読み込み中にアプリで中止されたら、一覧が揃う前でも終了する。
    if(initial.background&&tick>0&&tick%3===0&&!await GM.getValue(jobKey(initial.id)))
     return closeWorker(initial,pageUrl)
    const choices=candidates(tick>=19)
    const current=choices&&signature(choices)
    if(current&&current===previous){
     const tab=await GM.getTab(),transfer=tab?.[key]
     if(!active()||transfer?.id!==initial.id||!(transfer.expires>Date.now())||transfer.text||transfer.choices||!searchMatches(transfer))return
     writes=writes.then(async()=>{
      if(!active())return
      if(initial.background)return sendChoices(initial,choices)
      await GM.saveTab({...tab,[key]:{...transfer,choices}})
      if(!active())return
      const stored=(await GM.getTab())?.[key]
      if(!active()||stored?.id!==initial.id||signature(stored.choices)!==current)return
      feedback('なごや乗りかえで経路を選べます。戻ります…')
      await pause(180)
      const saved=(await GM.getTab())?.[key]
      if(!active()||saved?.id!==initial.id||signature(saved.choices)!==current)return
      const fallback=()=>{if(active())feedback('候補を受け取りました。',true)}
      setTimeout(fallback,2500)
      try{location.replace(app)}catch{fallback()}
     }).catch(()=>{if(active()&&!initial.background)feedback('この画面で経路を選んでください。')})
     return
    }
    previous=current
    await pause(200)
   }
   if(active()&&initial.background)return sendChoices(initial)
   if(active())feedback('この画面で経路を選ぶと、アプリに戻ります。')
  }
  collect().catch(()=>{})
  window.addEventListener('pagehide',()=>{latest++})
  document.addEventListener('click',event=>{
   if(!event.isTrusted||event.button>0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
   const item=event.target.closest?.('.js-route-summary[data-route-id],.js-route-tab')
   if(!item||worker)return
   const attempt=++latest
   writes=writes.then(async()=>{
    const initial=(await loading)[key]
    if(initial?.background||!valid(initial?.id)||!(initial.expires>Date.now())||attempt!==latest)return
    const tab=await GM.getTab(),transfer=tab?.[key]
    if(transfer?.id!==initial.id||attempt!==latest)return
    if(transfer.choices){
     delete transfer.choices
     await GM.saveTab(tab)
    }
    // NAVITIME が詳細を表示してから照合する。選び直し中の古い結果は使わない。
    rules=matchedRules(transfer)
    let text=selection(item)
    if(!text){
     await pause(250)
     if(attempt!==latest)return
     rules=matchedRules(transfer)
     text=selection(item)
    }
    if(!text){
     if(transfer.text)await GM.saveTab({...tab,[key]:{...transfer,text:undefined}})
     const notice=feedback('経路を確認できませんでした。もう一度選んでください。')
     setTimeout(()=>{if(attempt===latest)notice.remove()},3500)
     return
    }
    if(transfer.text)await GM.saveTab({...tab,[key]:{...transfer,text:undefined}})
    await GM.saveTab({...tab,[key]:{...transfer,text}})
    if(attempt!==latest)return
    feedback('なごや乗りかえに反映中…')
    pause(500).then(async()=>{
     if(attempt!==latest)return
     const saved=(await GM.getTab())?.[key]
     if(attempt!==latest||saved?.id!==initial.id||saved.text!==text||!(saved.expires>Date.now()))return
     // 再検索で履歴が増えても、固定の公開先へ同じタブで戻る。
     const fallback=()=>{if(attempt===latest)feedback('経路を保存しました。',true)}
     setTimeout(fallback,2500)
     try{location.replace(app)}catch{fallback()}
    }).catch(()=>feedback('経路の保存を確認できませんでした。もう一度選んでください。'))
   }).catch(()=>{
    if(attempt===latest)feedback('経路を保存できませんでした。もう一度選んでください。')
   })
  },true)
  return
 }
 if(!/^\/nagoya-norikae\/(?:index\.html|safari\.html)?$/.test(location.pathname))return
 document.documentElement.dataset.nagoyaBridgeVersion='1.11.0'
 if(location.pathname.endsWith('/safari.html')&&location.hash.startsWith(relay)){
  receiveJob(location.hash.slice(relay.length)).catch(()=>{})
  return
 }
 document.documentElement.dataset.nagoyaSameTime='ready'
 document.documentElement.dataset.nagoyaStationLabels='ready'
 if(supportsBackground){
  document.documentElement.dataset.nagoyaBackground='ready'
  document.documentElement.dataset.nagoyaTabCleanup='ready'
  document.documentElement.dataset.nagoyaLastService='ready'
 }
 document.documentElement.dataset.nagoyaNavitime='ready'
 document.documentElement.dataset.nagoyaBusLookup='ready'
 document.documentElement.dataset.nagoyaAutoReturn='ready'
 document.documentElement.dataset.nagoyaRouteChoices='ready'
 window.dispatchEvent(new Event('nagoya-navitime-extension'))
 if(location.pathname.endsWith('/safari.html'))return
 // Safariの強制終了で残った検索だけを次回起動時に削除する。
 async function cleanExpired(){
  if(!supportsBackground||typeof GM.listValues!=='function')return
  for(const name of await GM.listValues()){
   if(!name.startsWith(jobKey('')))continue
   const id=name.slice(jobKey('').length)
   if(!valid(id))continue
   const old=await GM.getValue(name)
   if(old?.id===id&&old.expires<=Date.now())await clearJob(id)
  }
 }
 cleanExpired().catch(()=>{})
 let importing=false,navigating=false
 let activeId,lastBatch
 function done(id,choices,request){
  if(activeId!==id)return
  activeId=undefined
  clearJob(id)
  const own=sessionStorage.getItem(key)===id
  if(own)sessionStorage.removeItem(key)
  if(lastBatch){
   lastBatch.finish(own?choices||[]:null)
   return
  }
  navigating=false
  if(!own)return
  if(choices)deliver(request,choices)
  else window.dispatchEvent(new Event('nagoya-navitime-no-result'))
 }
 async function background(url,link,rules,buses){
  const batch=lastBatch
  let id,started=false
  try{
   id=crypto.randomUUID()
   const request=url.href,expires=Date.now()+waitForResults
   const active=()=>activeId===id&&sessionStorage.getItem(key)===id&&Date.now()<expires&&(!batch||batch.current())
   sessionStorage.setItem(key,id)
   started=true
   activeId=id
   if(!batch)window.dispatchEvent(new Event('nagoya-navitime-start'))
   setTimeout(()=>done(id),waitForResults)
   const stops=busStops(link,buses)
   await GM.setValue(jobKey(id),{id,request,expires,state:'opening'})
   if(!active()){await clearJob(id);return}
   const opened=await GM.openInTab(app+'safari.html'+relay+id,true)
   if(!active())return
   const workerId=Number.isSafeInteger(opened?.id)&&opened.id>0?opened.id:undefined
   await GM.setValue(jobKey(id),{id,request,expires,stops,rules,state:'pending',workerId})
   if(!active()){await clearJob(id);return}
   while(active()){
    await pause(250)
    if(!active())break
    const job=await GM.getValue(jobKey(id))
    if(!active()||!current(job,id)||job.request!==request||job.expires!==expires)break
    if(job.state==='result'&&Array.isArray(job.choices)&&job.choices.length){
     done(id,job.choices,request)
     return
    }
    if(job.state!=='pending'&&job.state!=='running')break
   }
  }catch{
   if(!started){
    if(batch){batch.finish([]);return}
    navigating=false
    window.dispatchEvent(new Event('nagoya-navitime-no-result'))
   }
  }finally{if(started)done(id)}
 }
 function busStops(link,buses=JSON.parse(link.dataset?.navitimeBusStops||'[]')){
  return ['orv','dnv'].map((side,i)=>({side,bus:buses[i]})).filter(stop=>validStop(stop.bus))
 }
 // 終電・終バスはボタンを押した時点の区間のみ。全件を照合してから専用タブを一つずつ開く。
 function lastRequests(raw){
  if(!supportsBackground||!raw||raw.length>32768)return
  const {id,requests}=JSON.parse(raw)
  if(!valid(id)||!Array.isArray(requests)||!requests.length||requests.length>8)return
  const seen=new Set()
  let day
  for(const {url,buses=[]} of requests){
   if(typeof url!=='string'||url.length>2048||!Array.isArray(buses)||buses.length>2)return
   const target=new URL(url),p=target.searchParams
   if(!allowed(target)||target.href!==url||p.get('basis')!=='3'||p.get('hour')!=='00'||p.get('minute')!=='00')return
   const date=(p.get('month')||'').replace('/','-')+'-'+p.get('day')
   if(!/^\d{4}\/\d{2}$/.test(p.get('month'))||!/^\d{2}$/.test(p.get('day'))||
      new Date(date).toISOString().slice(0,10)!==date||day&&day!==date)return
   day=date
   for(const [name,value] of p){
    if(p.getAll(name).length!==1)return
    if(/^(?:(?:orv|dnv)Station(?:Code|Name)|basis|month|day|hour|minute)$/.test(name))continue
    if(/^thrStationCode[1-3]$/.test(name)&&code(value))continue
    if(name==='sort'&&/^[0124]$/.test(value)||name==='wspeed'&&/^(156|125|100|83|66)$/.test(value))continue
    if(!/^(mtrplbus|intercitybus|sprexprs|utrexprs|othexprs|airplane|ferry)$/.test(name)||!/^[01]$/.test(value))return
   }
   let missing=false
   for(const [i,side] of ['orv','dnv'].entries()){
    const name=p.get(side+'StationName'),station=p.get(side+'StationCode'),bus=buses[i]
    if(name!==null&&(!name.trim()||name.length>120||/[\u0000-\u001f]/.test(name)))return
    if(station!==null){
     if(!code(station)||bus!=null)return
    }else{
     if(!validStop(bus)||!bus.name.trim()||Math.abs(bus.lat)>90||Math.abs(bus.lon)>180||
        Object.keys(bus).some(key=>!['name','lat','lon','operators'].includes(key))||
        !bus.operators.every(op=>typeof op==='string'&&op.length<=100))return
     missing=true
    }
   }
   if(missing!==(target.pathname==='/transfer/'))return
   p.sort()
   // 両端とも未照合なら停留所名・位置はURLに含まれない。
   const pair=JSON.stringify([target.href,[buses[0],buses[1]].map(b=>b&&[b.name,b.lat,b.lon,b.operators])])
   if(seen.has(pair))return
   seen.add(pair)
  }
  return {id,requests}
 }
 async function searchLast(button){
  const raw=button.dataset.navitimeLast
  let batch
  try{batch=lastRequests(raw)}catch{return}
  if(!batch||navigating)return
  const rules=linkRules(button.dataset.navitimeRules)
  batch.current=()=>lastBatch===batch&&button.isConnected!==false&&button.dataset.navitimeLast===raw
  navigating=true
  lastBatch=batch
  try{
   for(const [index,{url,buses=[]}] of batch.requests.entries()){
    if(!batch.current())break
    const choices=await new Promise(resolve=>{
     batch.finish=resolve
     background(new URL(url),button,rules,buses)
    })
    if(!choices||!batch.current())break
    document.documentElement.dataset.nagoyaLastResult=JSON.stringify({id:batch.id,index,request:url,choices})
    window.dispatchEvent(new Event('nagoya-last-result'))
   }
  }finally{if(lastBatch===batch)cancelLast()}
 }
 function cancelLast(){
  if(!lastBatch)return
  if(activeId)done(activeId)
  lastBatch=undefined
  navigating=false
 }
 window.addEventListener('nagoya-last-cancel',cancelLast)
 window.addEventListener('pagehide',()=>{
  cancelLast()
  if(!activeId)return
  try{if(sessionStorage.getItem(key)===activeId)sessionStorage.removeItem(key)}catch{}
  done(activeId)
 })
 document.addEventListener('click',event=>{
  if(activeId&&sessionStorage.getItem(key)!==activeId)done(activeId)
  if(!navigating||!event.target.closest?.('#navitime,#lastService'))return
  event.preventDefault()
  event.stopImmediatePropagation()
 },true)
 document.addEventListener('click',event=>{
  const link=event.target.closest?.('#navitime,#lastService')
  if(!event.isTrusted||event.defaultPrevented||!link||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  if(link.id==='lastService'){
   if(!navigating&&supportsBackground&&link.dataset?.navitimeLast){
    event.preventDefault()
    searchLast(link)
   }
   return
  }
  const url=new URL(link.href)
  if(url.origin!=='https://www.navitime.co.jp'||!url.pathname.startsWith('/transfer/'))return
  event.preventDefault()
  if(navigating)return
  navigating=true
  const rules=linkRules(link.dataset?.navitimeRules)
  if(supportsBackground&&link.dataset?.navitimeBackground==='ready'&&link.dataset.navitimeChoices==='ready'&&allowed(url)){
   background(url,link,rules)
   return
  }
  // 検索の識別子はタブの拡張機能と自サイト内だけに置き、NAVITIMEのURLには足さない。
  async function openRoute(){
   try{
    const id=crypto.randomUUID()
    sessionStorage.setItem(key,id)
    const tab=await GM.getTab()
    const stops=busStops(link)
    const request=link.dataset?.navitimeChoices==='ready'?url.href:undefined
    await GM.saveTab({...tab,[key]:{id,expires:Date.now()+lifetime,stops,request,rules,target:rules?url.href:request}})
   }catch{
    try{sessionStorage.removeItem(key)}catch{}
   }
   location.assign(url.href)
  }
  openRoute()
 })
 async function importRoute(){
  if(importing||location.hash)return
  const id=sessionStorage.getItem(key)
  if(!valid(id))return
  importing=true
  try{
   for(let attempt=0;attempt<4;attempt++){
    const tab=await GM.getTab()
    const result=tab?.[key]
    const choices=Array.isArray(result?.choices)&&result.choices.length&&typeof result.request==='string'
    if(result?.id===id&&result.expires>Date.now()&&(choices||typeof result.text==='string'&&result.text.length<=20000)){
     // 設定変更やリロードで新しい検索が始まった場合は古い結果を渡さない。
     if(location.hash||sessionStorage.getItem(key)!==id)return
     const next={...tab}
     delete next[key]
     await GM.saveTab(next)
     if(location.hash||sessionStorage.getItem(key)!==id)return
     sessionStorage.removeItem(key)
     if(choices){
      deliver(result.request,result.choices)
      return
     }
     document.documentElement.dataset.nagoyaNavitimeImport='pending'
     location.replace('#t='+encodeURIComponent(result.text))
     return
    }
    await pause(150)
   }
   if(sessionStorage.getItem(key)===id)
    window.dispatchEvent(new Event('nagoya-navitime-no-result'))
  }finally{importing=false}
 }
 const check=()=>importRoute().catch(()=>{})
 window.addEventListener('pageshow',()=>{
  if(activeId)return
  navigating=false
  check()
 })
 check()
})()
