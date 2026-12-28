import {lastPlan,latestService,serviceClock,serviceMinutes} from './last-service.js'
import {readingRules} from './navitime-bridge.js'

export function setupLastSheet({$,el,net,code,bindScript}){
 const sheet=$('lastSheet'),cards=$('lastTrips'),status=$('lastStatus')
 let current
 const flags=()=>document.documentElement?.dataset||{}
 const canBatch=()=>flags().nagoyaLastService==='ready'
 const single=()=>flags().nagoyaBackground==='ready'&&!canBatch()
 function cancel(){
  if(!current)return
  clearTimeout(current.timer)
  if(current.single){
   try{sessionStorage.removeItem('nagoya-navitime-return')}catch{}
  }
  current=undefined
  delete $('lastService').dataset.navitimeLast
  window.dispatchEvent(new Event('nagoya-last-cancel'))
 }
 sheet.querySelector('.close').onclick=$('lastBack').onclick=()=>sheet.close()
 sheet.onclose=()=>{if(!sheet.open)cancel()}
 window.addEventListener('pagehide',()=>{if(sheet.open)sheet.close();cancel()})
 function times(trip){
  const row=el('div',null,'lastTimes')
  row.append(el('strong',serviceClock(trip.departure)),el('span','発'),el('span','→'),
   el('strong',serviceClock(trip.arrival)),el('span','着'))
  return row
 }
 const path=leg=>(leg.from?.name||leg.start)+' → '+(leg.to?.name||leg.end)
 function card(task,index,all){
  const box=el('section',null,'lastCard')
  const {legs,result}=task,leg=legs[0],multi=legs.length>1
  const heading=el('h3')
  if(multi){
   box.className+=' lastThrough'
   heading.textContent='乗り継げる最終出発'
  }else{
   heading.append(el('span',leg.bus?'終バス':'終電','lastKind'),el('span',leg.label))
  }
  box.append(heading)
  if(!multi)box.append(el('div',path(leg),'lastStops'))
  if(result){
   box.append(times(result))
   if(multi){
    for(const [j,l] of legs.entries()){
     const line=el('div',null,'lastLeg')
     const t=result.legs[j]
     const stops=el('span',path(l))
     stops.append(el('small',l.label+'　'+serviceClock(t.arrival)+'着'))
     line.append(el('b',serviceClock(t.departure)+'発'),stops)
     box.append(line)
    }
   }else if(index>0&&index<all.length-1){
    const connect=all[0].result?.legs[index-1]
    if(connect&&serviceMinutes(connect.departure)<serviceMinutes(result.departure)){
     const next=all[index+1]
     const missed=next.result&&serviceMinutes(result.arrival)>serviceMinutes(next.result.departure)
     const target=next.legs[0].bus?'終バス':'終電'
     const message=missed?target+'に間に合うのは ':'乗り継ぐなら '
     const note=el('p',message,'lastCaution')
     note.append(el('b',serviceClock(connect.departure)+'発'+(missed?'まで':'')))
     box.append(note)
    }
   }
   return box
  }
  if(task.pending)box.append(el('small','NAVITIMEで確認中…'))
  else{
   if(!task.ready)box.append(el('small','駅・バス停を特定できません。NAVITIMEで乗り場を確認してください。'))
   else if(task.checked)box.append(el('small',task.mismatch?'同じ経路の便を確認できませんでした。':'最終便の時刻を受信できませんでした。'))
   if(task.ready&&!task.checked&&single()){
    const start=el('a',multi?'乗り継げる最終を調べる':leg.bus?'終バスを調べる':'終電を調べる','lastLink')
    start.href=task.url
    start.onclick=e=>{
     if(!e.isTrusted||current?.single||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey){e.preventDefault();return}
     startSingle(start,task)
    }
    box.append(start)
   }else{
    const go=el('a','NAVITIMEで確認 ↗','lastLink')
    go.href=task.url||'https://www.navitime.co.jp/transfer/'
    go.rel='noopener noreferrer'
    go.target='_blank'
    box.append(go)
   }
  }
  return box
 }
 function draw(){
  const {tasks}=current
  const pending=tasks.filter(t=>t.pending).length
  const full=tasks[0]
  status.textContent=pending?'最終便を確認中…':tasks.length>1&&!full.result?
   '各区間の最終便に乗っても、乗り継げるとは限りません。':
   tasks.some(t=>t.result)?'NAVITIMEで経路が一致した最終候補です。':
   'NAVITIMEで最終便を確認できます。'
  const rows=tasks.map((t,i)=>card(t,i,tasks))
  if(tasks.length>1)rows.splice(1,0,el('h3','各区間の最終便','lastSeparate'))
  cards.replaceChildren(...rows)
 }
 function finish(tasks,items){
  for(const task of tasks){
   task.pending=false
   task.checked=true
   task.mismatch=!!items?.length
   task.result=latestService(task,items,net)
  }
  draw()
  if(!current.tasks.some(t=>t.pending))clearTimeout(current.timer)
 }
 function timeout(count){
  current.timer=setTimeout(()=>{
   if(!current)return
   finish(current.tasks.filter(t=>t.pending),[])
   cancel()
  },count*30000)
 }
 // 1.10 でも実際に押されたリンクだけを使って一件ずつ取得できる。
 // 取り込み先を専用シートに限定し、元の経路・検索条件は保存し直さない。
 function startSingle(link,task){
  if(link.id==='lastService'){
   const copy=link.cloneNode(true)
   copy.onclick=link.onclick
   link.replaceWith(copy)
  }
  current.single=task
  task.pending=true
  draw()
  link.id='navitime'
  link.href=task.url
  Object.assign(link.dataset,{navitimeBusStops:JSON.stringify(task.buses),navitimeRules:readingRules,
   navitimeChoices:'ready',navitimeBackground:'ready'})
  timeout(1)
 }
 function receiveSingle(batch){
  const task=current?.single
  if(!task)return false
  if(batch&&batch.request!==task.url)return false
  current.single=undefined
  finish([task],batch?.choices)
  return true
 }
 window.addEventListener('nagoya-last-result',()=>{
  const data=flags(),raw=data.nagoyaLastResult
  delete data.nagoyaLastResult
  if(!current||!sheet.open||!raw)return
  let msg
  try{msg=JSON.parse(raw)}catch{return}
  if(!msg||!current.id||msg.id!==current.id||!Number.isInteger(msg.index))return
  const job=current.jobs[msg.index]
  if(!job||job.url!==msg.request||!job.tasks[0].pending||!Array.isArray(msg.choices))return
  finish(job.tasks,msg.choices)
 })
 function open(e,trip){
  if(!e.isTrusted||e.button>0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||sheet.open){
   e.preventDefault()
   return
  }
  cancel()
  const {date}=trip
  const tasks=lastPlan({...trip,net,code})
  if(!tasks.length){e.preventDefault();return}
  const first=tasks[0].legs[0],last=tasks[0].legs.at(-1)
  $('lastDate').textContent=date.replaceAll('-','/')+'　'+(first.from?.name||first.start)+' → '+(last.to?.name||last.end)
  const setup=$('lastSetup')
  setup.hidden=canBatch()||single()&&tasks.length===1
  if(!setup.hidden){
   const upgrade=!!flags().nagoyaBridgeVersion
   setup.textContent=upgrade?'一括で調べるには連携を更新':'終電・終バスの自動取得を設定'
   bindScript(setup,upgrade)
  }
  const jobs=[]
  for(const task of tasks.filter(t=>t.ready)){
   const key=JSON.stringify([task.url,task.buses])
   let job=jobs.find(j=>j.key===key)
   if(!job&&jobs.length<8){
    job={url:task.url,buses:task.buses,tasks:[],key}
    jobs.push(job)
   }
   if(job)job.tasks.push(task)
  }
  const link=e.currentTarget
  current={tasks,jobs}
  if(canBatch()&&jobs.length){
   const id=current.id=crypto.randomUUID()
   const requests=jobs.map(({url,buses,tasks})=>{
    for(const t of tasks)t.pending=true
    return {url,buses}
   })
   link.dataset.navitimeRules=readingRules
   link.dataset.navitimeLast=JSON.stringify({id,requests})
   timeout(jobs.length)
   draw()
  }else if(single()&&tasks[0].ready)startSingle(link,tasks[0])
  else{e.preventDefault();draw()}
  sheet.showModal()
  sheet.scrollTop=0
 }
 function setTrip(trip){
  const link=$('lastService')
  link.hidden=!!trip.nodes[0].onFoot||!trip.rides.some((r,i)=>r||trip.nodes[i].busFrom)||
   trip.rides.some((r,i)=>!r&&!trip.nodes[i].busFrom&&!trip.nodes[i].raw?.includes('徒歩'))
  link.onclick=e=>open(e,trip)
 }
 return {setTrip,receiveSingle}
}
