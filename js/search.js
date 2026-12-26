import {distance} from './places.js'

// NAVITIME Web版では到着は0。日時なしの場合はWeb版を開いた時点での出発。
export const transportOptions={mtrplbus:'路線バス',intercitybus:'高速バス',sprexprs:'新幹線',
 utrexprs:'特急',othexprs:'その他有料路線',airplane:'飛行機',ferry:'フェリー'}
export function japanNow(now=Date.now()){
 const iso=new Date(now+9*3600000).toISOString()
 return {date:iso.slice(0,10),time:iso.slice(11,16)}
}
const basis={departure:'1',arrival:'0',nowArrival:'0',last:'3',first:'4'}
function applyConditions(params,options){
 for(const key of Object.keys(transportOptions))
  params.set(key,options.off?.includes(key)?'0':'1')
 if(['4','0','1','2'].includes(options.order))params.set('sort',options.order)
 if(['156','125','100','83','66'].includes(options.speed))params.set('wspeed',options.speed)
 const {mode}=options
 if(!Object.hasOwn(basis,mode))return
 const {date,time}=mode==='nowArrival'?japanNow():options
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date)throw new RangeError('日付を選んでください')
 const hhmm=mode==='last'||mode==='first'?'00:00':time
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm))throw new RangeError('時刻を選んでください')
 params.set('basis',basis[mode])
 params.set('month',date.slice(0,7).replace('-','/'))
 params.set('day',date.slice(-2))
 params.set('hour',hhmm.slice(0,2))
 params.set('minute',hhmm.slice(-2))
}

export function navitimeURL(from,to,fromName,toName,options={}){
 const valid=code=>typeof code==='string'&&/^\d{8}$/.test(code)
 const direct=valid(from)&&valid(to)
 const url=new URL('https://www.navitime.co.jp/transfer/'+(direct?'searchlist':''))
 if(valid(from))url.searchParams.set('orvStationCode',from)
 if(valid(to))url.searchParams.set('dnvStationCode',to)
 if(!direct&&valid(from)&&fromName)url.searchParams.set('orvStationName',fromName)
 if(!direct&&valid(to)&&toName)url.searchParams.set('dnvStationName',toName)
 applyConditions(url.searchParams,options)
 return url.href
}

export function nearby(net,point,limit=4,radius=3000){
 if(!point)return []
 if(point.stationKeys&&!point.facility){
  const station=net.stations.find(g=>g.name===point.name&&g.lat===point.lat&&g.lon===point.lon)
  return station?[{station,meters:0,operators:station.operators}]:[]
 }
 const rows=[],seen=new Set()
 for(const station of net.stations){
  if(seen.has(station))continue
  const hub=net.sameHub(station)
  for(const member of hub)seen.add(member)
  const meters=distance(station,point)
  if(!Number.isFinite(meters)||meters>radius)continue
  rows.push({station,meters,operators:[...new Set(hub.flatMap(s=>s.operators))]})
 }
 return rows.sort((a,b)=>a.meters-b.meters).slice(0,limit)
}
