// 駅の同一性は places でまとめた地点で判定する。同名でも離れた駅は別のまま。
export function network(data,groups){
 const stations=groups.filter(g=>g.stationKeys)
 const routes=[]
 const metro='地下鉄'
 const byCode=new Map(data.stops.map((s,i)=>[s.code,stations.find(g=>g.ids?.includes(i)&&g.name===s.name)]))
 function add(symbol,dir,codes,through=false){
  const ring=symbol==='M'&&!through
  const stops=codes.map(c=>byCode.get(c))
  const name=data.lines[symbol].name
  routes.push({op:metro,name,symbol,dir,codes,stops,ring,through})
 }
 for(const [symbol,line] of Object.entries(data.lines))for(const dir of ['up','down']){
  const codes=line[dir]
  add(symbol,dir,symbol==='M'?codes.slice(0,-1):codes)
 }
 for(const dir of ['up','down']){
  const {M,E}=data.lines
  const port=E[dir],loop=M[dir].slice(0,-1)
  const codes=dir==='up'?[...port.slice(0,-1),...loop]:[...loop.slice(1),...port]
  const i=codes.indexOf('M01')
  if(data.through.includes(codes.slice(i-1,i+2).join('-')))add(dir==='up'?'E':'M',dir,codes,true)
 }
 for(const [op,lines] of Object.entries(data.positions.lines)){
  const index=new Map(stations.filter(g=>g.trains.includes(op)).map(g=>[g.name,g]))
  for(const [name,names] of Object.entries(lines)){
   const stops=names.map(n=>{
    if(!index.has(n)){
     // 路線にだけ載る駅には座標を作らない。
     const g={name:n,operators:[op],trains:[op],stationKeys:[n],keys:[n]}
     stations.push(g)
     index.set(n,g)
    }
    return index.get(n)
   })
   routes.push({op,name,stops,dir:'down',names},{op,name,stops:stops.toReversed(),dir:'up',names:names.toReversed()})
  }
 }
 // 改札を出て名称の違う駅へ移る乗りかえにも、実際の乗車駅名を表示する。
 const hubs=[['名古屋','名鉄名古屋','近鉄名古屋'],['八田','近鉄八田'],['栄','栄町']]
 function sameHub(g){
  const hub=hubs.find(h=>h[0]===g.name)
  return hub?stations.filter(s=>hub.includes(s.name)&&Math.abs(s.lat-g.lat)<.01&&Math.abs(s.lon-g.lon)<.01):[g]
 }
 function direct(a,b){
  if(!a||!b||a===b)return []
  return sameHub(a).flatMap(x=>sameHub(b).flatMap(y=>between(x,y)))
 }
 function between(a,b){
  if(!a||!b||a===b)return []
  const out=[]
  for(const r of routes){
   const i=r.stops.indexOf(a),j=r.stops.indexOf(b),n=r.stops.length
   if(i<0||j<0||!r.ring&&i>=j)continue
   const steps=(j-i+n)%n
   if(r.through&&!(i<r.codes.indexOf('M01')&&j>r.codes.indexOf('M01')))continue
   const up=r.dir==='up',circle=up?'右回り':'左回り'
   const head=r.name==='東海道新幹線'?(up?'東京':'新大阪'):r.ring||r.through&&up?circle+'・'+r.stops[(i+1)%n].name:r.names?.at(-1)||r.stops.at(-1).name
   const line=r.name+(r.through?' → '+data.lines[up?'M':'E'].name:'')
   const label=(r.symbol?'':r.op+' ')+line+'（'+head+'方面）'
   out.push({...r,line,label,steps,from:{...a,code:r.codes?.[i],up},to:{...b,code:r.codes?.[j],up},
    previous:r.names?.[j-1],id:[r.op,r.name,r.dir,r.through].join('/')})
  }
  return out.sort((x,y)=>x.steps-y.steps)
 }
 function changes(a,b){
  const candidates=[]
  for(const g of stations){
   if(g===a||g===b)continue
   const before=direct(a,g)
   if(!before.length)continue
   const after=direct(g,b)
   const cost=Math.min(...before.flatMap(x=>after.filter(y=>x.op===y.op).map(y=>x.steps+y.steps)))
   if(Number.isFinite(cost))candidates.push({g,cost})
  }
  return candidates.sort((a,b)=>a.cost-b.cost).slice(0,5).map(x=>x.g)
 }
 return {stations,routes,direct,changes,byCode,sameHub}
}
export function choices(net,a,b,hint={}){
 let options=net.direct(a,b)
 if(hint.op)options=options.filter(x=>x.op===hint.op)
 if(hint.line){
  const matched=options.filter(x=>x.name===hint.line||x.through&&x.line.includes(hint.line))
  if(matched.length||!hint.navitime||!hint.op)options=matched
 }
 if(hint.navitime&&hint.op&&options.length>1&&options.every(x=>x.previous&&x.previous===options[0].previous))options=options.slice(0,1)
 if(hint.dir)options=options.filter(x=>x.dir===hint.dir)
 if(!hint.dir&&options.some(x=>x.ring&&x.steps===1))options=options.filter(x=>!x.ring||x.steps===1)
 return options
}
