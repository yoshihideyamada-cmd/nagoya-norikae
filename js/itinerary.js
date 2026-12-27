import {choices} from './lines.js'
import {norm,busKey} from './places.js'

const terminalAt=(net,name)=>name&&net.terminals?.find(t=>[t.name,...t.aliases].some(s=>norm(name).startsWith(norm(s))))

const longest=names=>[...names].sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|')
const clock=/\b(?:[01]?\d|2[0-9]):[0-5]\d\b/g
const platform=/\d+(?:・\d+)*\s*番(?:線|ホーム|のりば|乗り場|乗場)/g
const exit=/(?:([A-Z]?\d+[a-z]?)番?出口|出口\s*([A-Z]?\d+[a-z]?))/i
const last=(s,re)=>[...s.matchAll(re)].at(-1)?.[0]
const unsupported=s=>/バス|新幹線|リニモ|あおなみ線|ゆとりーとライン|[一-龥ぁ-んァ-ヶa-zA-Z]+線/.test(s.replace(platform,''))
const warning='ここが読み取れませんでした'
const otherMode=/徒歩|(?<!東海道)新幹線|フェリー|船舶|船便|船(?=\s|$)|リニモ|あおなみ線/
// 正式表記が存在する場合はそれを優先し、別表記で同名になる駅も候補のまま残す。
function stationNames(stations){
 const names=new Map()
 for(const g of stations){
  const name=g.name.normalize('NFKC')
  if(!names.has(name))names.set(name,[])
  names.get(name).push(g)
 }
 const variants=new Map()
 for(const [name,stations] of names){
  if(!/[ヶケが]/.test(name))continue
  const forms=[...name].reduce((prefixes,c)=>/[ヶケが]/.test(c)
   ?prefixes.flatMap(p=>['ヶ','ケ','が'].map(k=>p+k)):prefixes.map(p=>p+c),[''])
  for(const form of forms)if(!names.has(form)){
   if(!variants.has(form))variants.set(form,[])
   variants.get(form).push(...stations)
  }
 }
 return new Map([...names,...variants])
}
function stationNode(names,label){
 const text=label.normalize('NFKC')
 const pref=text.match(/\(([^()]+県)\)$/)?.[1]
 const place=text.replace(/\([^()]+県\)$/,'')
 const name=place.replace(/駅$/,'')
 const candidates=(names.get(name)||[]).filter(g=>!pref||!g.pref||g.pref===pref)
 return {name:candidates.length?name:place,label,candidates}
}
function trainHint(body,lines){
 const op=body.match(/名鉄(?!バス)|近鉄|JR|地下鉄/)?.[0]
 const line=[...lines.keys()].sort((a,b)=>b.length-a.length).find(k=>body.includes(k))
 return {op,line:lines.get(line),dir:/右[回ま]わ?り/.test(body)?'up':/左[回ま]わ?り/.test(body)?'down':undefined}
}
function busSegment(node,body,net){
 if(node.hint?.line||otherMode.test(body)||/鉄道|電車|番ホーム|番線/.test(body)||/ホーム|番線/.test(node.platform))return
 const from=node.label||node.name
 const stand=/\d+\s*番(?:のりば|乗り場|乗場)/
 const rules=/[前中後]乗り|[先後]払い/g
 const platform=body.match(stand)?.[0]||node.platform?.match(stand)?.[0]
 const boarding=body.match(rules)
 if(!platform&&!boarding&&!/バス|名古屋市営\s+\S/.test(body)){
  const key=busKey(from)
  if(node.candidates.length||!net.busStops?.some(s=>busKey(s.name)===key))return
 }
 delete node.hint
 node.busRide=body.trim().replace(/\s+/g,' ')
 node.busFrom=from
 node.platform=platform
 const detail=node.busRide.replace(stand,' ').replace(rules,' ').replace(/\s*\/\s*/g,' ').trim()
 const bound=detail.match(/(?:^|\s)(\S+行き?)(?=\s|$)/)?.[1]
 const code=detail.match(/(?:^|\s)([^\s\d()]+\d+[甲乙]?)(?=\s|$)/)?.[1]
 const service=detail.replace(bound||'','').replace(code||'','').replace(/\s+/g,' ').trim()
 node.bus={bound,code,service,boarding:boarding?.join('・')}
 return true
}

// 乗換NAVITIME のコピーでは時刻付きの【駅名】だけが区間の境界。
function navitime(text,net,names,lines){
 const raw=text.split(/\r?\n/),nodes=[],errors=[]
 const rows=raw.map(s=>s.normalize('NFKC'))
 const count=rows.join('\n').match(/【乗換】\s*(なし|\d+回)/)?.[1]
 let start
 for(const [i,row] of rows.entries()){
  if(/^\s*(?:■料金内訳|【乗換NAVITIME】|https?:)/.test(row))break
  const station=row.match(/【([^】]+)】/)?.[1]
  if(/^\s*[|│┃]/.test(row))continue
  const events=[...row.matchAll(/((?:[01]?\d|2\d):[0-5]\d)\s*([発着])/g)]
  if(!events.length)continue
  const arrival=events.find(e=>e[2]==='着')?.[1],departure=events.find(e=>e[2]==='発')?.[1]
  const prior=nodes.at(-1)
  if(!station){
   if(departure&&prior?.kind==='着'){
    prior.arrival=prior.time
    prior.time=departure
    prior.kind='発'
   }
   continue
  }
  const node=stationNode(names,station)
  const same=prior&&(prior.name===node.name||node.candidates.length===1&&prior.candidates.length===1&&node.candidates[0]===prior.candidates[0])
  if(same&&departure&&prior.kind==='着'&&!rows.slice(start+1,i).some(s=>s.includes('徒歩'))){
   prior.label=station
   prior.arrival=prior.time
   prior.time=departure
   prior.kind='発'
   start=i
   continue
  }
  if(prior){
   const body=rows.slice(start+1,i).filter(s=>!/^\s*▽?\s*\d+:\d\d発\s*$/.test(s)).map(s=>s.replace(/^\s*[|│┃]\s*/,'').trim()).join('\n')
   prior.hint={...trainHint(body,lines),navitime:true}
   const {op,line}=prior.hint
   prior.service=body.match(/快速特急|快速急行|特別快速|新快速|区間快速|特急|急行|準急|普通|快速|各駅停車/)?.[0]
   prior.door=body.match(/ドア\s*:\s*([左右])が開く/)?.[1]||body.match(/([左右])側?のドアが開きます/)?.[1]
   prior.arrivalPlatform=body.match(/(\d+(?:・\d+)*番ホーム)に到着/)?.[1]||(!departure&&row.match(platform)?.[0])
   prior.platform=rows[start].match(platform)?.[0]||body.replace(/\d+(?:・\d+)*番ホームに到着/,'').match(platform)?.[0]
   prior.bound=body.split(/\s+/).find(s=>/行き?$/.test(s)&&!/急行$/.test(s))
   prior.original=raw.slice(start,i+1).join(text.includes('\r\n')?'\r\n':'\n')
   if(busSegment(prior,body,net)||terminalAt(net,prior.name)||otherMode.test(body)||!op&&!line&&unsupported(body))prior.raw=prior.original
  }
  nodes.push({...node,time:departure||arrival,arrival:departure?arrival:undefined,kind:departure?'発':'着'})
  start=i
 }
 if(!nodes.length)return
 const changes=Math.max(0,nodes.slice(0,-1).filter(n=>!n.raw?.includes('徒歩')).length-1)
 if(count&&changes!==(count==='なし'?0:parseInt(count,10)))errors.push('読み取りが合っているか確かめてください')
 return resolve(nodes,errors,net)
}

// 旧版の自動取り込みでは、駅名に隣接する注記が一緒に届く。
export function webStationLabel(label){
 return label.replace(/同じホーム乗換$/,'')
}

// Web版は一覧にも時刻が並ぶ。詳細の「時刻 発 駅名」だけを起点にし、
// 「着 時刻 発 駅名」は同じ乗換駅の到着と出発として扱う。
function webRoutes(text,net,names,lines){
 const body=text.replace(/[０-９：]/g,c=>c.normalize('NFKC'))
 const events=[...body.matchAll(/(?:^|\s)((?:[01]?\d|2\d):[0-5]\d)\s*([発着])(?=\s|$)/g)]
 const routes=[]
 const lineNames=[...lines.keys()].sort((a,b)=>b.length-a.length)
 let nodes=[]
 function station(label,time,kind){
  return {...stationNode(names,webStationLabel(label)),time,kind}
 }
 for(const [i,start] of events.entries()){
  const end=events[i+1],next=events[i+2]
  if(start[2]!=='発'||end?.[2]!=='着')continue
  const part=body.slice(start.index+start[0].length,end.index).normalize('NFKC').trim().replace(/\s+/g,' ')
  const [label,...words]=part.split(' ')
  const node=station(label,start[1],'発')
  if(!words.length){
   nodes=[]
   continue
  }
  if(nodes.length)node.arrival=events[i-1][1]
  const segment=words.join(' ')
  const train=words.find(w=>w.includes('線'))||''
  const op=train.includes('市営')?'地下鉄':train.match(/地下鉄|名鉄|近鉄|JR/)?.[0]
  const line=lineNames.find(k=>train.includes(k))
  const dir=/右回り/.test(segment)?'up':/左回り/.test(segment)?'down':undefined
  node.hint={op,line:lines.get(line),dir,navitime:true}
  node.service=train.match(/快速特急|快速急行|特別快速|新快速|区間快速|特急|準急|急行|普通|快速|各駅停車/)?.[0]
  node.bound=words.find(w=>/(?:行き?|方面)$/.test(w)&&w!==train)
  const first=segment.split(/直通\(/)[0]
  node.platform=first.replace(/\d+(?:・\d+)*番ホームに到着/,'').match(/\d+(?:・\d+)*番ホーム/)?.[0]
  node.arrivalPlatform=segment.match(/(\d+(?:・\d+)*番ホーム)に到着/)?.[1]
  node.door=segment.match(/([左右])側?のドアが開きます/)?.[1]
  if(busSegment(node,segment,net)||otherMode.test(segment)||!op&&!line&&unsupported(train))node.raw=part
  if(!nodes.length&&!node.candidates.length&&!node.raw&&!/番ホーム|時刻表|構内図/.test(part))continue
  nodes.push(node)
  const after=body.slice(end.index+end[0].length,next?.index)
  const transfer=next?.[2]==='発'&&!after.trim()
  const target=transfer?body.slice(next.index+next[0].length,events[i+3]?.index):after
  const labelEnd=target.match(/^\s*\S*/)[0]
  const stop=station(labelEnd.trim().normalize('NFKC'),end[1],'着')
  const until=transfer?next.index:end.index+end[0].length+labelEnd.length
  node.original=text.slice(start.index,until).trim()
  if(node.raw)node.raw=node.original
  // 名城線の方向が省略された場合は詳細の駅数で判定する。
  const steps=segment.match(/(?:^| )(\d+)駅(?: |$)/)?.[1]
  if(!dir&&steps&&node.hint?.line==='名城線'&&node.candidates.length===1&&stop.candidates.length===1){
   const rides=net.direct(node.candidates[0],stop.candidates[0]).filter(r=>r.ring&&r.steps===Number(steps))
   if(rides.length===1)node.hint.dir=rides[0].dir
  }
  if(transfer)continue
  if(stop.name&&!/^\d+:\d+/.test(stop.name)){
   nodes.push(stop)
   const changes=nodes.slice(0,-1).filter(n=>!n.raw?.includes('徒歩')).length-1
   routes.push({...resolve(nodes,[],net),label:nodes[0].time+' → '+stop.time+' '+(changes>0?'乗換'+changes+'回':'乗換なし')})
  }
  nodes=[]
 }
 if(routes.length>1)return {routes}
 if(routes.length)return routes[0]
 const flat=body.normalize('NFKC').replace(/\s+/g,' ').trim()
 if(/NAVITIME|この乗換を|途中の停車駅|時刻表.*再検索|→ ?\d{1,2}:\d\d .*乗換(?:なし|\d+回)/i.test(flat)||/\d:\d\d [発着](?: |$)/.test(flat)||names.has(flat.replace(/\([^()]+県\)$/,'')))
  return {nodes:[],errors:[],missingRoute:true}
}

// 行番号と文字位置を残し、駅の間の記述だけをその区間の手掛かりにする。
export function parseItinerary(text,net){
 const names=stationNames(net.stations),lines=new Map()
 for(const r of net.routes)for(const key of r.name.split('・')){
  lines.set(key,r.name)
  // 複合路線名の前半を途中の駅と取り違えない（名鉄常滑・空港線など）。
  if(r.name.includes('線・')){
   lines.set(r.name,r.name)
   lines.set(r.name.replaceAll('線・','・'),r.name)
  }
  if(r.op==='JR')lines.set(key.replace(/線$/,'本線'),r.name)
 }
 if(!/【乗換】|[発着]\s*【|【[^】]+】\s*\d{1,2}:\d{2}[発着]/.test(text)){
  const web=webRoutes(text,net,names,lines)
  if(web)return web
 }
 const copy=navitime(text,net,names,lines)
 if(copy)return copy
 // 系統名に含まれる駅を乗換駅と誤認しないよう、矢印で区切られたバス区間を先に読む。
 const original=text.split(/(→|⇒|->)/)
 const parts=original.filter((_,i)=>i%2===0).map(s=>s.trim())
 if(parts.length>=3&&parts.length%2===1){
  const nodes=[]
  for(let i=0;i<parts.length;i+=2){
   const segment=parts[i+1]
   const node=stationNode(names,parts[i])
   if(segment){
    const body=segment.normalize('NFKC')
    node.hint=trainHint(body,lines)
    node.original=original.slice(i*2,i*2+5).join('').trim()
    if(busSegment(node,body,net)||otherMode.test(body)||!node.hint.line&&unsupported(body))node.raw=node.original
   }
   nodes.push(node)
  }
  if(nodes.some(n=>n.busFrom)||nodes.some(n=>n.raw?.includes('徒歩'))&&
    (nodes.some(n=>n.hint?.line)||nodes.slice(0,-1).every(n=>n.raw?.includes('徒歩'))))return resolve(nodes,[],net)
 }
 const terminals=(net.terminals||[]).flatMap(t=>[t.name,...t.aliases]).map(s=>s.normalize('NFKC'))
 const token=new RegExp('(?:名鉄|近鉄)?('+longest(lines.keys())+')|('+longest([...terminals,...names.keys()])+')(?:駅)?(?:\\(([^)]+県)\\))?|([一-龥ぁ-んァ-ヶA-Za-z]+駅)','g')
 const raw=text.split(/\r?\n/)
 const rows=raw.map(s=>s.normalize('NFKC').replace(/https?:\/\/\S+/gi,'')
  .replace(/(?:途中(?:停車)?駅|停車駅)(?:一覧)?\s*[:(].*?(?:\)|$)/g,' ')
  .replace(/(?:運賃|料金|IC)\s*[:：]?\s*[\d,]+円?.*$/,' ')
  .replace(/^\s*[│┃|]?\s*(?:徒歩|運賃|料金).*$/,''))
 const hasMarkers=rows.some(x=>/[■◆●]/.test(x))
 const marks=[],lineMarks=[],starts=[],skipped=new Set()
 let offset=0,listing=false
 for(const [row,original] of rows.entries()){
  starts.push(offset)
  const s=original.replace(/JR|地下鉄|から|まで|出発|到着|乗換|乗車|下車/gi,x=>' '.repeat(x.length))
  if(/^\s*(?:途中(?:停車)?駅|停車駅)(?:一覧)?\s*$/.test(s))listing=true
  if(listing&&/[■◆●]|[0-9]:\d\d|到着|着$/.test(s))listing=false
  if(listing||/^\s*[│┃|]\s*[^\d]+$/.test(s)&&!/[発着線番]/.test(s)&&hasMarkers)skipped.add(row)
  if(!skipped.has(row))for(const m of s.matchAll(token)){
   const start=offset+m.index,end=start+m[0].length
   if(m[1]){
    if(/(?:鉄道|電鉄)$/.test(s.slice(0,m.index)))continue
    lineMarks.push({start,end,name:lines.get(m[1])});continue}
   const suffix=s.slice(m.index+m[0].length)
   if(/^(?:行[き]?|方面|ゆき|線|本線|市営|市交通局)/.test(suffix))continue
   if(m[4]&&/^(?:乗車駅|下車駅|出発駅|到着駅|途中駅|停車駅|乗換駅|各駅)$/.test(m[4]))continue
   if(m[2]?.length===1&&m[0]===m[2]&&(/[一-龥]/.test(s[m.index-1]||'')||/^[一-龥]/.test(suffix)&&!/^[発着]/.test(suffix)))continue
   const candidates=(names.get(m[2])||[]).filter(g=>!m[3]||g.pref===m[3])
   marks.push({row,start,end,column:m.index,limit:m.index+m[0].length,name:m[2]||m[4],candidates})
  }
  offset+=s.length+1
 }
 const body=rows.join('\n')
 const nodes=[],errors=[]
 // 不明な駅をまたいで前後の路線をつなげない。
 for(const m of body.matchAll(/(?:^|→|⇒|->|\n)\s*([一-龥ぁ-んァ-ヶ]{2,})(?=\s*(?:→|⇒|->|\n|$))/g)){
  const name=m[1],start=m.index+m[0].lastIndexOf(name),end=start+name.length
  if(/線|徒歩|乗換|乗りかえ|運賃|バス|行き?$|方面|停車駅|途中駅|地下鉄|名鉄|近鉄|普通|急行|快速|特急|乗車|下車|到着|出発|リニモ/.test(name))continue
  if([...marks,...lineMarks].some(x=>x.start<end&&x.end>start))continue
  const row=starts.findLastIndex(x=>x<=start)
  if(skipped.has(row))continue
  marks.push({row,start,end,column:start-starts[row],limit:end-starts[row],name,candidates:[]})
 }
 marks.sort((a,b)=>a.start-b.start)
 // バスの行き先や系統名に含まれる駅名は、次の鉄道区間まで原文に残す。
 for(let i=0;i<marks.length;i++){
  const mark=marks[i]
  if(!terminalAt(net,mark.name))continue
  const line=lineMarks.find(l=>l.start>=mark.end)
  const resume=line?marks.findLastIndex(m=>m.end<=line.start&&m.candidates.length):-1
  marks.splice(i+1,resume>i?resume-i-1:marks.length-i-1)
 }
 function originalPart(a,b){
  const first=a?.row??0,end=b?.row??raw.length-1
  const chunk=raw.slice(first,end+1)
  if(b)chunk[chunk.length-1]=chunk.at(-1).slice(0,b.limit)
  if(a)chunk[0]=chunk[0].slice(a.column)
  return chunk.join('\n')
 }
 const leading=marks.length&&body.slice(0,marks[0].start)
 if(leading&&unsupported(leading)&&!lineMarks.some(x=>x.start<marks[0].start))
  nodes.push({raw:originalPart(null,marks[0]),candidates:[]})
 for(const [i,m] of marks.entries()){
  const prev=marks[i-1],next=marks[i+1]
  const left=body.slice(prev?.end||0,m.start),right=body.slice(m.end,next?.start)
  const prefix=left.split('\n').at(-1),suffix=right.split('\n')[0]
  const previousLine=left.split('\n').at(-2)||''
  const nextLine=right.split('\n')[1]||''
  const preceding=/着|到着/.test(previousLine)?previousLine+' '+prefix:prefix
  const following=(/発/.test(nextLine)||nextLine.match(platform))&&!/着/.test(nextLine)?suffix+' '+nextLine:suffix
  // 矢印の左にある出発時刻を次の駅の到着時刻に使わない。
  const boundary=/→|⇒|->/
  const localPrefix=preceding.split(boundary).at(-1)
  const before=last(localPrefix,clock),after=following.split(boundary)[0].match(clock)?.[0]
  const belongsHere=!prev||prev.row!==m.row||boundary.test(prefix)||/着/.test(prefix)||prefix.match(clock)?.length>1
  const time=before&&belongsHere?before:after
  const number=exit.exec(right)
  const track=following.split(boundary)[0].match(platform)?.[0]||(belongsHere?last(localPrefix,platform):undefined)
  const node={name:m.name,candidates:m.candidates,time,platform:track,
   exit:number?.[1]||number?.[2]}
  const begin=i||nodes.length?m.end:0,finish=next?.start??body.length
  const segment=body.slice(begin,finish)
  const line=lineMarks.find(x=>x.start>=begin&&x.end<=finish)?.name
  const op=segment.match(/JR|名鉄|近鉄|地下鉄/i)?.[0]||(!line?/^名鉄|^近鉄/.exec(m.name)?.[0]:undefined)
  const dir=/右回り|右まわり/.test(segment)?'up':/左回り|左まわり/.test(segment)?'down':undefined
  node.hint={op:op?.toUpperCase(),line,dir}
  if(next)node.original=originalPart(m,next)
  const other=terminalAt(net,m.name)||/バス|(?<!東海道)新幹線/.test(segment)||!line&&unsupported(segment)
  if(other||next&&/徒歩/.test(segment)&&!line)node.raw=originalPart(m,next)
  if(!m.candidates.length&&!node.raw&&!nodes.at(-1)?.raw)errors.push(warning+'（'+m.name+'）')
  const prior=nodes.at(-1)
  if(prior?.name===m.name&&!prior.raw){
   node.arrival=prior.arrival||prior.time
   node.time??=prior.time
   node.platform??=prior.platform
   nodes.pop()
  }
  nodes.push(node)
 }
 if(nodes.at(-1)?.raw)nodes.push({candidates:[]})
 if(nodes.length<2&&unsupported(body)&&!lineMarks.length)return {nodes:[{raw:text},{}],errors:[]}
 return resolve(nodes,errors,net)
}
function resolve(nodes,errors,net){
 // 徒歩の記載が省かれた場合も、別名の乗換駅とバス乗り場を区切る。
 for(const [i,n] of nodes.entries()){
  const next=nodes[i+1]
  if(!next)continue
  const terminal=terminalAt(net,n.name)||(n.busFrom&&busKey(n.busFrom)==='名古屋駅'&&terminalAt(net,'名古屋駅 市バスターミナル'))
  if(terminal&&n.raw)n.terminal=terminal
  // 「名鉄名古屋→東山線」のように地下鉄側の駅名が省かれた場合。
  if(!n.raw&&n.candidates.some(a=>!a.rail)&&n.hint?.line&&net.routes.some(r=>r.symbol&&r.name===n.hint.line)){
   const metro=net.stations.find(g=>g.rail&&n.candidates.some(a=>!a.rail&&net.sameHub(g).includes(a)))
   if(metro){
    nodes.splice(i+1,0,{...n,name:metro.name,candidates:[metro]})
    n.raw='徒歩'
    continue
   }
  }
  const hub=n.candidates.some(a=>next.candidates.some(b=>a!==b&&
   (net.sameHub(a).includes(b)||net.sameHub(b).includes(a))))
  if(!n.raw&&(terminalAt(net,next.name)||hub&&!n.hint?.line))n.raw='徒歩'
 }
 // 読める乗車区間があれば、残りは入力のまま表示する。
 const readable=nodes.slice(0,-1).map((n,i)=>n.busFrom||!n.raw&&n.candidates.some(a=>
  nodes[i+1].candidates.some(b=>choices(net,a,b,n.hint).length)))
 const hasRide=readable.some(Boolean)
 for(const [i,n] of nodes.entries()){
  if(hasRide&&n.original&&!n.raw&&!readable[i])n.raw=n.original
  delete n.original
 }
 // 徒歩・バスだけで接続する停留所を、表記の似た別の鉄道駅に置き換えない。
 for(const [i,n] of nodes.entries()){
  const prev=nodes[i-1]
  if(!n.label||prev&&!prev.raw||nodes[i+1]&&!n.raw)continue
  const place=n.label.normalize('NFKC').replace(/\([^()]+県\)$/,'')
  const alias=n.candidates.length&&!n.candidates.some(g=>g.name.normalize('NFKC')===place)
  if(n.busFrom||prev?.busFrom||alias&&net.busStops?.some(s=>s.name===place)){
   n.name=place
   n.candidates=[]
  }
 }
 // 前後どちらかに絞り込みの根拠がある場合だけ候補を減らす。
 for(let pass=0;pass<2;pass++)for(const [i,node] of nodes.entries()){
  for(const j of [i-1,i+1]){
   const neighbor=nodes[j],start=nodes[Math.min(i,j)]
   if(!neighbor||start.raw)continue
   const valid=node.candidates.filter(a=>neighbor.candidates.some(b=>
    (j<i?choices(net,b,a,start.hint):choices(net,a,b,start.hint)).length))
   if(valid.length)node.candidates=valid
  }
  node.station=node.candidates.length===1?node.candidates[0]:undefined
 }
 if(nodes.length<2){
  errors.push(warning)
 }
 for(const [i,node] of nodes.entries()){
  const next=nodes[i+1]
  if(!next||node.raw||!node.station||!next.station)continue
  if(!choices(net,node.station,next.station,node.hint).length)errors.push(warning+'（'+node.name+' → '+next.name+'）')
 }
 return {nodes,errors:[...new Set(errors)],hasRide}
}
export function arrivalMinutes(time,now=new Date()){
 if(time){const [h,m]=time.split(':').map(Number);return h*60+m}
 return (now.getUTCHours()+9)%24*60+now.getUTCMinutes()
}
