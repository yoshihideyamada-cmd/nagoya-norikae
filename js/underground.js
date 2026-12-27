import {distance} from './places.js'
import {isOpen,exitLabel} from './guide.js'

// 地下1階をストリートビューでたどり、交通局の改札別アクセスガイドと照合した区間。
const exitPhotos={
 '金山/M/南改札口/4':[
  {text:'改札を出て左斜め前へ進み、T字路で左へ。4番出口の通路を進む',
   pano:'JrIQP_pJF8UQlPq5696Ffw',heading:110,caption:'左折したあとの通路'},
  {text:'通路の奥で右へ。4番出口の階段を上がる',
   pano:'cC2Ym59J2KIrsRcOug6J8g',heading:135,caption:'右へ曲がった先の階段'}
 ],
 '矢場町/M/南改札口/4':[
  {text:'改札を出て約10m進み、分岐で「4番出口」の左へ',
   pano:'jlRNQ0DqhlX9QpOUz8-taw',heading:11,caption:'左に曲がる手前'},
  {text:'左折後は通路を道なりに進み、4番出口の階段へ',
   pano:'RpC-a1H3QTlSolx1fRD9dA',heading:290,caption:'左折したあとの通路'}
 ]
}
const sakaeWest=[
 {text:'「1・2・7・8出口」の表示の下を、そのまま進む',
  pano:'-k4Kt3zm6WHY5HkaS8VQlQ',heading:270,caption:'西改札から出口側へ向いた通路'}
]
export function indoorExitRoute(station,line,way,number,lift){
 if(!way?.gate)return
 const symbol=line==='E'?'M':line
 if(station==='栄'&&symbol==='H'&&way.gate==='西改札口'&&
  (way.path?.length?way.start==='栄西'&&way.path[0].id==='錦大津':!lift&&['1','2','7','8'].includes(number))){
  return {afterGate:true,steps:sakaeWest}
 }
 const steps=!lift&&!way.path?.length&&exitPhotos[[station,symbol,way.gate,number].join('/')]
 if(steps)return {afterGate:false,steps}
}

const minute=s=>s.split(':').reduce((h,m)=>60*h+Number(m))
// 内閣府「国民の祝日について」振替休日・国民の休日を含む。
const holidays={
 2026:'01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23',
 2027:'01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23'
}
export function passable({open,close,margin=15,closedSundays,closedHolidays,closedDates},time,date){
 if(closedSundays||closedHolidays||closedDates){
  const day=new Date((date||new Date(Date.now()+9*3600000).toISOString().slice(0,10))+'T00:00:00Z')
  if(!Number.isFinite(+day))return false
  if(time>=1440)day.setUTCDate(day.getUTCDate()+1)
  const calendar=holidays[day.getUTCFullYear()]
  const iso=day.toISOString().slice(0,10)
  if(closedDates&&iso>=closedDates[0]&&iso<=closedDates[1])return false
  if(closedSundays&&day.getUTCDay()===0||closedHolidays&&(!calendar||calendar.includes(day.toISOString().slice(5,10))))return false
 }
 const start=open?minute(open):0
 if(!close)return time%1440>=start
 let end=minute(close)
 if(end<=start)end+=1440
 return ((time-start)%1440+1440)%1440<end-start-margin
}

// 複数の改札を始点にして、各節までの最短経路と案内板の順を保存する。
const operators=['JR','名鉄','近鉄']
const serviceLine=code=>operators.includes(code)?code:code?.[0]
function entrance(line,ref){
 if(line==='JR'&&ref==='G8')return 'JR8階段'
 if((line==='JR'||line==='H'||line==='名鉄'||line==='近鉄')&&ref==='E9')return '太閤通口前'
}
export function underground({nodes,edges,areas,cues={}},guide){
 const adj=new Map(),gates=new Map(),trees=new Map()
 const sides=new Map(),first=new Map(),common=new Map()
 for(const [id,node] of Object.entries(nodes)){
  adj.set(id,[])
  if(node.type==='exit'){
   if(node.station)common.set(node.station+'/'+node.ref,id)
   const key=node.mall+'/'+node.ref,other=first.get(key)
   if(other){
    const [west,east]=[node,other].sort((a,b)=>a.lon-b.lon)
    sides.set(west,'（西側）')
    sides.set(east,'（東側）')
   }else first.set(key,node)
  }
  if(node.type==='gate'){
   if(!gates.has(node.station))gates.set(node.station,[])
   gates.get(node.station).push(id)
  }
 }
 for(const {a,b,area,floor,jrOnly,only} of edges){
  const m=distance(nodes[a],nodes[b])
  adj.get(a).push({to:b,area,m,floor,jrOnly,only})
  adj.get(b).push({to:a,area,m,floor,jrOnly,only})
 }
 function paths(station,code,time,date){
  const line=serviceLine(code)
  const open=Object.keys(areas).filter(k=>time==null||passable(areas[k],time,date))
  const key=[station,code,...open].join('/')
  if(trees.has(key))return trees.get(key)
  const found=new Map(),pending=new Set()
  for(const id of gates.get(station)){
   if((nodes[id].line||nodes[id].operator)!==line)continue
   // 地下街側だけに載っている改札を出発点にせず、ホームにつながる別の改札から探す。
   if(!operators.includes(line)&&!guide.platforms[code]?.gates.some(g=>g.name===nodes[id].gate))continue
   found.set(id,{gate:nodes[id].gate,start:id,m:0,path:[]})
   pending.add(id)
  }
  while(pending.size){
   let id
   for(const k of pending)if(!id||found.get(k).m<found.get(id).m)id=k
   pending.delete(id)
   const p=found.get(id)
   for(const {to,area,m,floor,jrOnly,only} of adj.get(id)){
    if(jrOnly&&line!=='JR'||only&&!(Array.isArray(only)?only.includes(line):only===line))continue
    if(station==='国際センター'&&area!=='ユニモール'||['久屋大通','栄町'].includes(station)&&area!=='セントラルパーク')continue
    if(!open.includes(area)||found.has(to)&&found.get(to).m<=p.m+m)continue
    const step={id:to,area:areas[area].name||area,label:nodes[to].label}
    if(floor)step.floor=floor
    found.set(to,{gate:p.gate,start:p.start,m:p.m+m,path:[...p.path,step]})
    pending.add(to)
   }
  }
  trees.set(key,found)
  return found
 }
 function choose(station,target,time,code,date){
  if(!gates.has(station))return
  const line=serviceLine(code)
  const exits=operators.includes(line)?{}:guide.exits[station]||{}
  const local=guide.platforms[code]?.gates||[]
  const better=(old,ground,cost)=>!old||cost<old.cost
  let normal,traditional
  for(const [number,p] of Object.entries(exits)){
   if(!isOpen(p,time,undefined,date)||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))continue
   for(const id of gates.get(station)){
    const g=nodes[id]
    if(g.line!==line||!local.some(l=>l.name===g.gate&&l.exits.includes(number)))continue
    const m=distance(g,p),ground=distance(p,target),cost=m+1.3*ground
    const option={gate:g.gate,number,m,ground,cost,path:[]}
    if(!traditional||ground<traditional.ground||ground===traditional.ground&&m<traditional.m)traditional=option
    if(better(normal,ground,cost))normal=option
   }
  }
  function best(tree){
   let winner=normal
   for(const [id,p] of tree){
    const node=nodes[id]
    if(node.type!=='exit'||node.internal||entrance(line,node.ref)||!isOpen(node,time,undefined,date))continue
    const ground=distance(node,target),cost=p.m+1.3*ground
    if(better(winner,ground,cost))winner={...p,exit:node,ground,cost}
   }
   return winner
  }
  const tree=paths(station,code,time,date)
  const chosen=nodes[target.mallExit]
  if(chosen&&isOpen(chosen,time,undefined,date)){
   // 駅側から入る階段そのものが目的地なら、地上で案内を終了する。
   const end=entrance(line,chosen.ref)||chosen.internal&&target.mallExit
   if(end&&tree.has(end)){
    const result={...tree.get(end),direct:true,destination:target.name,connection:true}
    return {...result,...instructions(result,target,cues)}
   }
  }
  const direct=target.enter?.filter(e=>tree.has(e.node)&&isOpen(e,time,undefined,date))
   .map(e=>tree.get(e.node)).sort((a,b)=>a.m-b.m)[0]
  const center=target.center&&tree.get(target.center)
  let result
  if(direct||center)result={destination:target.name,...(direct||center),direct:!!direct,center:!!center,ground:0}
  else{
   result=best(tree)
   if(!result)return
   if(result.number){
    const all=paths(station,code,null)
    const closed=!!(best(all)?.exit||target.center&&all.has(target.center)||
     target.enter?.some(e=>all.has(e.node)&&!tree.has(e.node)))
    if(closed)result=traditional
    result={...result,closed}
   }
  }
  return {...result,...instructions(result,target,cues)}
 }
 const service=stop=>operators.includes(stop.operator)?stop.operator:stop.code
 function lookup(stop,target,time,date){
  if(gates.has(stop.name))return choose(stop.name,target,time,service(stop),date)
 }
 function outdoor(stop,target,time,date){
  const options=[]
  if(!gates.has(stop.name))return options
  const code=service(stop)
  for(const [id,path] of paths(stop.name,code,time,date)){
   const exit=nodes[id]
   if(exit.type!=='exit'||exit.internal||entrance(serviceLine(code),exit.ref)||!isOpen(exit,time,undefined,date))continue
   const side=sides.get(exit)||''
   const way={...path,exit,side}
   options.push({origin:exit,mallExit:id,way:{...way,...instructions(way,target,cues)},label:exit.mall+' '+exit.ref+'出口'+side})
  }
  return options
 }
 return {lookup,outdoor,shared:(station,n)=>common.get(station+'/'+n),has:name=>gates.has(name)}
}

export function instructions(r,target,cues){
 const turns={}
 if(r.start?.startsWith('伏見東')){
  const ref=r.exit?.ref
  const steps=['東改札口を出る','左手に店が並ぶ伏見地下街を直進']
  if(ref){
   const cue={A:'左のA階段を上がり、左へ',B:'Aを過ぎ、左のB階段を上がって右へ',
    C:'A・Bを過ぎて、左のC階段へ',D:'Cを過ぎて、左のD階段へ',E:'Dを過ぎて突き当たりを左へ。右手のE階段へ'}
   steps.push(cue[ref],'伏見地下街の'+ref+'出口から外へ出る')
  }else steps.push('A・Bの階段を過ぎると地下街の中央です')
  return {steps,turns}
 }
 if(r.path?.at(-1)?.id==='オアシス連絡'&&r.direct&&['栄北','栄東'].includes(r.start))
  return {steps:[r.gate+'を出る','下りた先がオアシス21「銀河の広場」です'],turns}
 if(['金山名鉄','金山JR'].includes(r.start))return {steps:[r.gate+'を出る','北口方面へ。地下鉄のエスカレーターで地下1階へ','地下鉄の改札には入らず、3番出口側から中改札口の前の金山地下街へ'],turns}
 if(r.start==='金山北M')return {steps:['北改札口を出る','正面に約4m進む。T字路が金山地下街です'],turns}
 const steps=[],e=r.exit
 const name=r.center?target.name:e?e.mall+'の'+e.ref+'出口'+(r.side||'')+(e.toward?'（'+e.toward+'方面）':''):'駅の'+exitLabel(r.number)
 if(r.start==='名鉄名古屋北'){
  steps.push('北改札を出る','まっすぐ進み、突き当たりで左へ。正面の階段を下りる')
 }else if(r.start==='近鉄地下'){
  steps.push('地下改札口を出る','特急券売場の左側から階段を上がる。直進して、正面の階段を下りる')
 }else if(r.start==='国際中'){
  steps.push('改札口を出て正面の突き当たりを左へ','1番出口の階段を通り過ぎ、4番出口との分岐で右、すぐ左。上りスロープからユニモールへ')
 }else if(r.start?.startsWith('久屋南')){
  if(r.start==='久屋南S')steps.push('名城線2番ホームで「南改札口」の表示をたどる')
  steps.push('南改札口を出る','すぐ左のセントラルパークに入る')
 }else if(r.gate)steps.push(r.gate+'を出る')
 const path=r.path
 for(const [i,p] of path.entries()){
  const from=i?path[i-1].id:r.start,to=path[i+1]?.id
  if(['名鉄名古屋北','近鉄地下'].includes(r.start)){
   if(['名駅中地下','近鉄連絡階段'].includes(p.id))continue
   if(p.id==='GW西南'&&to==='GW南')steps.push('階段を下りたら左へ。ゲートウォークを進む')
   if(p.id==='GW西南'&&to==='名南')steps.push('階段を下りたら右へ。地下鉄東山線の南改札口方面へ')
  }
  const cue=to&&cues[p.id]?.find(c=>c.from===from&&c.to===to)
  if(cue){
   turns[steps.length]=cue
   steps.push(cue.text)
   continue
  }
  if(p.area!==path[i-1]?.area){
   const next=path.slice(i+1).find(x=>x.area!==p.area)
   if(next)steps.push(p.area+'を通って「'+next.area+'」の案内板のほうへ')
   else if(!i&&r.start!=='国際中'&&!r.start?.startsWith('久屋南'))steps.push('「'+p.area+'」の案内板のほうへ')
  }
  if(p.id==='桜通改札前')steps.push('改札に入らず、手前を左へ')
  else if(p.id==='時計分岐')steps.push('金の時計側の交差点で右へ。太閤通口まで直進')
  else if(p.label&&p.label!==target.name&&!(r.connection&&i===path.length-1))steps.push(p.label+'を通る')
 }
 if(r.center||r.connection){steps.push(target.name+'に到着');return {steps,turns}}
 steps.push(r.direct?(target.name?.startsWith('森の地下街')||r.start?.startsWith('JR')?target.name+'の案内表示へ':target.name+'へは外に出ずに地下から入れます'):name+'から外へ出る')
 return {steps,turns}
}
