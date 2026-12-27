import {exitLabel} from './exits.js'
import {gateApproach} from './guide.js'
import {platformExit} from './platform-exit.js'

// 階・設備の接続関係だけ判明しているときは、地図の上に架空の道を描かない。
// 上から下へ読む、設備を中心にした順路図。平面の経路を収録した区間はそちらを優先する。
const levels={'港側':0,'踊り場':-1.5,'地下':-1,'地下ホーム':-1.5,'地下改札階':-.5,'半地下':-.5,'地上':1,
 '高架':2,'高架階':2,'橋上':2,'橋上階':2,'築堤上':2,'中2階':1.5,'中3階':2.5,'上階':2,
 'M1F':0,'M2F':1.5,'連絡橋':2}
export function level(f){
 return levels[f]??(/^B\d+$/.test(f)?-Number(f.slice(1)):/^\d+F$/.test(f)?parseInt(f):undefined)
}
function change(floor,next){
 const delta=level(next)-level(floor)
 return delta>0?'上がる':delta<0?'下りる':'進む'
}
function sign(name){
 if(/改札/.test(name))return 'gate'
 if(/エレベーター|EV/.test(name))return 'lift'
 if(/エスカレーター/.test(name))return 'escalator'
 if(/階段/.test(name))return 'stairs'
 if(/出口|出入口|[東西南北]口|地上へ/.test(name))return 'exit'
 if(/ホーム/.test(name))return 'train'
 return 'walk'
}
function floorCard({floor,names},prev,next){
 const labels=[...names]
 const action=next&&change(floor,next.floor)
 if(prev)labels.unshift(prev.floor+'から')
 if(next)labels.push(next.floor+'へ'+action)
 const h=labels.length*51+14
 const points=labels.map((_,i)=>[45,33+i*51])
 const row={sequence:true,stops:names,floor,h,start:names.length>1?names[0]:labels[0],end:names.length>1?names.at(-1):labels.at(-1),points,marks:[],labels:[],areas:[],
  title:next?names.at(-1)+'から'+next.floor+'へ'+action:names.length>1?names.join(' → '):names[0]+'へ'}
 for(const [i,label] of labels.entries()){
  const y=points[i][1],transition=i===0&&prev||i===labels.length-1&&next
  const size=Math.min(16,Math.floor(246/label.length))
  row.areas.push([12,y-21,316,42,transition?'paid':/口|改札/.test(label)?'hall':'platform'])
  row.marks.push([45,y,transition?'walk':sign(label)])
  row.labels.push([184,y,label,size])
 }
 if(next)row.link=next.floor+'へ'+action
 return row
}
export function sequence(via,note){
 const groups=[]
 for(const [floor,label] of via){
  if(floor!==groups.at(-1)?.floor)groups.push({floor,names:[]})
  if(label!==groups.at(-1).names.at(-1))groups.at(-1).names.push(label)
 }
 if(groups.length===1&&groups[0].names.length===1)return []
 const cards=groups.map((g,i)=>floorCard(g,groups[i-1],groups[i+1]))
 if(note)cards[0].hint=note
 return cards
}

const short=name=>name?.split('・')[0]
export function railRoutes(ride,info,rail){
 const entries=rail.indoor?.[ride.op]?.[ride.to.name]?.routes||[]
 const label=info.origin?.name||info.label||info.way?.gate
 const raw=ride.name||ride.line
 const line=ride.op==='JR'?raw?.replace(/^(中央|東海道|関西)線$/,'$1本線'):raw
 const platforms=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)
 const matches=entries.filter(r=>
  (!label||!r.exits||r.exits.some(e=>e===label||short(e)===short(label)))&&
  (!r.line||!line||r.line===line)&&(!r.from||!ride.previous||r.from.includes(ride.previous))&&
  (!platforms||!r.platforms||r.platforms.some(p=>platforms.includes(Number(p)))))
 const found=new Map()
 for(const r of matches){
  const via=r.via.map(x=>[...x])
  const exit=label||short(r.exits?.[0])
  if(exit&&/^(地上)?(出口|出入口)$/.test(via.at(-1)[1])&&!/改札/.test(exit)){
   via.at(-1)[1]=short(exit)
  }
  const key=JSON.stringify([via,r.note])
  const prefix=r.when||r.platforms?.length&&r.platforms.join('・')+'番ホーム'||
   r.from?.length&&r.from.join('・')+'方面から'||r.line
  const suffix=!label&&r.exits?.map(short).join('・')
  const title=[prefix,suffix].filter(Boolean).join(' ／ ')||via[0][1]
  if(!found.has(key))found.set(key,{via,note:r.note,title})
  else if(!found.get(key).title.includes(title))found.get(key).title+=' ／ '+title
 }
 return [...found.values()]
}

function metroSteps(ride,info,guide,lift){
 const code=ride.to.code
 const spec=guide.indoor?.[code]
 const gate=info.way?.gate
 const gateFloor=spec?.gates?.[gate]
 if(!gateFloor||spec.station!==ride.to.name)return
 const {platform}=spec
 const ev=lift&&info.board?.liftNote
 const name=(info.board?.door&&!info.board.approximate?info.board.door+'番ドア':'ホーム')
 const via=[[platform,name]]
 // 相対式で改札が片側ずつある駅。反対側へはホーム下の連絡通路を通る。
 const reverse=ride.dir==='up'
 const opposite=({H05:'北改札口',H11:'北改札口',H19:'北改札口',T04:'東改札口'})[code]
 if(opposite&&(gate===opposite)===reverse){
  via.push([code==='H05'?'B3':'B2','連絡通路'],[platform,'向かいのホーム'])
 }
 if(code==='H09'&&(gate==='北改札口'&&reverse||gate==='中改札口'&&!reverse))
  via.push(['連絡階','連絡通路'],[platform,'向かいのホーム'])
 // 途中の踊り場を通るのは階段だけ。直通のエスカレーターは停まらない。
 const by=guide.platforms[code]?.[ride.dir]?.find(x=>x.door===info.board?.door)?.by||[]
 const es=by.includes('es')&&!ev
 const direct=es&&['M17','M18','T03','S03','S15','S19','S09'].includes(code)||
  code==='S09'&&gate==='北改札口'||code==='S05'&&gate==='西改札口'
 if(spec.via&&!direct&&(!ev||code==='S05'))via.push([spec.via,/S09|S19/.test(code)?'踊り場':'連絡通路'])
 if(code==='T09'&&gate==='南改札口')via.push(['B2','名城線側の通路'])
 if(code==='K02'&&gate==='南改札口'&&!ev)via.push(['B3','名城線方面の階段'],['B2','名城線側の通路'])
 if(code==='S10'&&!ev)via.push([es?'B2':'B3','連絡通路'])
 via.push([gateFloor,gate])
 if(info.number){
  if(code==='S17')via.push(['B1','出口への通路'])
  via.push([via.at(-1)[0],exitLabel(info.number)])
 }
 return via
}

// 専用図・地下街の案内とは改札でつなぐ。
export function metroSequence(ride,info,guide,lift,endAtGate=false){
 const steps=metroSteps(ride,info,guide,lift)
 if(!steps)return []
 if(endAtGate&&info.number)steps.splice(steps.findIndex(v=>v[1]===info.way.gate)+1)
 return sequence(steps)
}
export function firstPlatform(ride,info,guide,cards){
 const p=ride.symbol&&guide.platforms[ride.to.code]
 const approach=gateApproach(p,ride.dir,info.way?.gate,info.board,ride.door)
 const map=platformExit(ride,info,p,approach)
 if(!map||cards.length<2||!cards[0].sequence||!map.step||map.step==='flat')return
 const action=change(cards[0].floor,cards[1].floor)
 if(action!==(map.step==='down'?'下りる':'上がる'))return
 map.floor=cards[0].floor
 map.hint=cards[0].hint
 cards[0]=map
}

// 階と経由設備が分かる区間をひと続きにする。図上の上下は順番。平面の位置を推測しない。
function orderCard(order,extra={}){
 const points=order.map((_,i)=>[32,29+i*63])
 const title=order.map(([floor,name])=>floor+' '+name).join(' → ')
 return {floor:'順路',start:order[0][1],end:order.at(-1)[1],order,points,h:points.at(-1)[1]+29,title,
  orientation:true,marks:order.map((row,i)=>[...points[i],row[2]]),...extra}
}
const platformName=ride=>/^\d+(?:・\d+)*番(?:ホーム|線|のりば)$/.test(String(ride.arrivalPlatform||'').normalize('NFKC'))?ride.arrivalPlatform:'ホーム'
export function railOrder(cards,ride,lift){
 const maps=[]
 for(let i=0;i<cards.length;){
  const first=cards[i++]
  if(!first.sequence){maps.push(first);continue}
  const part=[first]
  while(cards[i]?.sequence&&!cards[i].alternative)part.push(cards[i++])
  const order=[]
  for(const p of part)for(const label of p.stops){
   const name=label==='ホーム'&&!order.length?platformName(ride):label
   const prev=order.at(-1)?.[0]
   const action=prev&&prev!==p.floor?change(prev,p.floor):''
   order.push([p.floor,name,/駅の[東西南北]側/.test(name)?'exit':sign(label),action])
  }
  // 確認済みの平面図との接続。単独の設備にも直前または直後の接続先を添える。
  if(order.length===1){
   if(first.link)order.push(['次の階',first.link,'walk'])
   else order.unshift(['直前',maps.at(-1)?.end||first.labels[0][2],'walk'])
  }
  const note=lift&&!order.some(row=>row[2]==='lift')?'段差を避ける経路は駅で確認してください。':''
  maps.push(orderCard(order,{alternative:first.alternative,link:part.at(-1).link,
   hint:[first.hint,note].filter(Boolean).join(' ')}))
 }
 return maps
}

export function transferOrder(ride,info,next,same){
 const name=next.line||next.name||(next.op?next.op+'線':'次のホーム')
 const order=[['降車',platformName(ride),'train']]
 if(!same&&info.way?.gate)order.push(['改札',info.way.gate,'gate'])
 if(next.from.name!==ride.to.name)order.push(['移動',next.from.name+'駅','walk'])
 order.push(['乗換',name,next.boardingPlatform?'walk':'train'])
 if(next.boardingPlatform)order.push(['乗車',next.boardingPlatform,'train'])
 return orderCard(order,{hint:'「'+name+'」ののりばを駅の案内板で確認してください。'})
}
