// 経路の比較に必要な項目だけを返す。原文・広告・運賃・連絡先はカードに載せない。
function shortName(value){
 if(typeof value!=='string'||value.length>64)return ''
 const name=value.normalize('NFKC').trim()
 if(!/^[\p{L}\p{M}\d・() -]{1,30}$/u.test(name)||!/[\p{L}]/u.test(name))return ''
 if(/(?:\d[ ()-]*){6}|https?|www|電話|連絡先|問い合わせ|メール|TEL|FAX|運賃|料金|\d円|時刻表|NAVITIME/i.test(name))return ''
 return name
}

function stop(node){
 const bus=typeof node?.name==='string'?node.name.replace(/〔(?:名古屋市営(?:バス(?:ターミナル)?)?|名鉄バス|らんらんバス|東海市循環バス)〕$/,''):node?.name
 const name=shortName(node?.station?.name)||shortName(bus)
 return /行き?$/.test(name)?'':name
}

function clock(value){
 if(typeof value!=='string'||!/^(?:[01]?\d|2\d):[0-5]\d$/.test(value))return ''
 return value.padStart(5,'0')
}

function elapsed(departure,arrival){
 if(!departure||!arrival)return ''
 const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
 let span=min(arrival)-min(departure)
 // 翌日を「00:10」「24:10」のどちらで受け取っても比較できるようにする。
 if(span<0)span+=24*60
 if(span<0)return ''
 const h=Math.floor(span/60),m=span%60
 return (h?h+'時間':'')+(m||!h?m+'分':'')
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
