// 経路の比較に必要な項目だけを返す。原文・広告・運賃・連絡先はカードに載せない。
export function shortName(value){
 if(typeof value!=='string'||value.length>64)return ''
 const name=value.normalize('NFKC').trim()
 if(!/^[\p{L}\p{M}\d・() -]{1,30}$/u.test(name)||!/[\p{L}]/u.test(name))return ''
 if(/(?:\d[ ()-]*){6}|https?|www|電話|連絡先|問い合わせ|メール|TEL|FAX|運賃|料金|\d円|時刻表|NAVITIME/i.test(name))return ''
 return name
}

export function stop(node){
 const bus=typeof node?.name==='string'?node.name.replace(/〔(?:名古屋市営(?:バス(?:ターミナル)?)?|名鉄バス|らんらんバス|東海市循環バス)〕$/,''):node?.name
 const name=shortName(node?.station?.name)||shortName(bus)
 return /行き?$/.test(name)?'':name
}

export function clock(value){
 if(typeof value!=='string'||!/^(?:[01]?\d|2\d):[0-5]\d$/.test(value))return ''
 return value.padStart(5,'0')
}

const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
const day=24*60

function travelMinutes(departure,arrival){
 const span=minutes(arrival)-minutes(departure)
 return span<0?span+day:span
}

function elapsed(departure,arrival){
 if(!departure||!arrival)return ''
 const span=travelMinutes(departure,arrival)
 if(span<0)return ''
 const h=Math.floor(span/60),m=span%60
 return (h?h+'時間':'')+(m||!h?m+'分':'')
}

// 到着指定と終電は、出発を遅くできる候補の順序を保つ。
export const arrivalFirst=mode=>!['last','arrival','nowArrival'].includes(mode)

// 同じ検索の候補だけを比較する。受信順は同着時の優先順位として残す。
export function rankArrivals(entries,{mode,order='4'}={}){
 const times=entries.map(({s})=>{
  const dep=clock(s.departure),arr=clock(s.arrival)
  if(!dep||!arr)return
  const span=travelMinutes(dep,arr)
  if(span>=0)return {start:minutes(dep),span}
 })
 // 23時台発と0時台発、24時台発が混ざることがある。発時刻の日付を揃えてから所要時間を足す。
 const late=times.some(t=>t&&t.start>=18*60)
 const ranked=entries.map((entry,i)=>{
  const t=times[i]
  const at=t?t.start+(late&&t.start<6*60?day:0)+t.span:Infinity
  return {...entry,at}
 })
 const arrivals=ranked.filter(x=>Number.isFinite(x.at))
 if(arrivals.length>1){
  const first=Math.min(...arrivals.map(x=>x.at))
  for(const x of arrivals)x.earliest=x.at===first
 }
 if(order==='4'&&arrivalFirst(mode))ranked.sort((a,b)=>a.at-b.at)
 return ranked
}

function mode(node){
 if(node.bus||node.busFrom){
  const code=shortName(node.bus?.code)
  const bound=shortName(node.bus?.bound)
  if(/^[\p{L}]{1,8}\d{1,3}[甲乙]?$/u.test(code))return 'バス '+code
  return bound.length<=15&&/.行き?$/.test(bound)?'バス '+bound:'バス'
 }
 // 未対応区間でも、原文から返すのは既知の交通手段のみ。
 if(typeof node.raw==='string'){
  const kind=['徒歩','新幹線','リニモ','あおなみ線','ゆとりーとライン','フェリー','バス'].find(k=>node.raw.includes(k))
  if(kind)return kind
 }
 const op=['名鉄','近鉄','JR','地下鉄'].includes(node.hint?.op)?node.hint.op:''
 const line=shortName(node.hint?.line)
 if(!line.endsWith('線'))return op
 const prefix=op&&op!=='地下鉄'&&!line.startsWith(op)?op:''
 const dir=line==='名城線'?node.hint.dir:''
 const service=/^(?:快速特急|快速急行|特別快速|新快速|区間快速|特急|準急|急行|普通|快速|各駅停車)$/.test(node.service)?node.service:''
 const extra=dir==='up'?'右回り':dir==='down'?'左回り':service
 return prefix+line+(extra?' '+extra:'')
}

export function routeSummary(route){
 const summary={from:'',to:'',departure:'',arrival:'',duration:'',changes:'',lines:[],via:[]}
 const nodes=route?.nodes
 if(!Array.isArray(nodes)||nodes.length<2||nodes.some(n=>!n||typeof n!=='object'))return summary
 const first=nodes[0],last=nodes.at(-1)
 summary.from=stop(first)
 summary.to=stop(last)
 summary.departure=first.kind==='着'?'':clock(first.time)
 summary.arrival=clock(last.kind==='発'?last.arrival:last.time)
 summary.duration=elapsed(summary.departure,summary.arrival)
 let rides=0,walk=false,known=true,previousStop=''
 for(const [i,node] of nodes.slice(0,-1).entries()){
  const line=mode(node)
  if(line==='徒歩'){
   walk=true
   continue
  }
  if(!line&&(node.raw||!node.station||!nodes[i+1].station)){
   known=false
   previousStop=''
   continue
  }
  // 駅からバス停などへ歩いた場合、降りた駅を乗換地点として一度だけ表示。
  if(rides&&previousStop)summary.via.push(previousStop)
  if(line)summary.lines.push(line)
  previousStop=stop(nodes[i+1])
  rides++
 }
 if(known&&(rides||walk)){
  summary.changes=rides>1?'乗換'+(rides-1)+'回':'乗換なし'
  if(!rides)summary.lines.push('徒歩')
 }
 return summary
}
