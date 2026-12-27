import {japanNow} from './search.js'

// 行先指定のある列車だけ、乗車区間より前で運転を終えるか分岐するものを除く。
// 無印は各路線の通常の行先。名城線と名港線が共有する金山では「港」が分岐する。
function serves(ride,terminal){
 const {from,to,codes,dir,ring}=ride
 if(dir==='down'&&from.code[0]==='M'&&to.code[0]==='E')return terminal==='E07'
 if(!terminal)return true
 if(terminal==='E07')terminal='M01'
 const start=codes.indexOf(from.code),end=codes.indexOf(terminal)
 // 名港線内の上り区間は、金山で降りる場合も含めて名城線直通の全列車が停車。
 if(end<0)return from.code[0]==='E'&&dir==='up'&&!ride.through
 const length=end-start+(ring&&end<start?codes.length:0)
 return length>=ride.steps
}

function serviceDay(data,ride,mode,when){
 let {date,time}=when
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date)return
 let minute=0
 if(mode==='now'||mode==='departure'){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return
  minute=Number(time.slice(0,2))*60+Number(time.slice(3))
  // 終夜運転の時間帯は通常の時刻表を使えない。
  if(date==='2027-01-01'&&minute<300&&ride.symbol!=='K')return
  if(minute<60){
   date=new Date(Date.parse(date)-86400000).toISOString().slice(0,10)
   minute+=1440
  }
 }
 // 市交通局の年末年始運行案内。東山線の特別ダイヤと終夜運転の終電は対象外。
 // https://kotsu.city.nagoya.jp/rp/bussubtic/trp0002665.htm
 if(date<'2026-01-04'||date>'2027-12-28')return
 if(ride.symbol==='H'&&date>='2026-12-31'&&date<='2027-01-03')return
 if(date==='2026-12-31'&&mode==='last'&&ride.symbol!=='K')return
 const weekend=[0,6].includes(new Date(date).getUTCDay())
 const yearEnd=date>='2026-12-29'&&date<='2027-01-03'
 return {minute,index:weekend||yearEnd||data.holidays.includes(date)?1:0}
}

// 駅別ポケット時刻表は駅・方面別の発車時刻。列車の同定、到着・乗継時刻の推定はしない。
export function subwayDepartures(data,ride,options={},now=new Date()){
 const mode=options.mode||'now'
 const table=data?.times?.[ride?.from?.code]?.[ride?.dir]
 if(ride?.op!=='地下鉄'||!table||!['now','departure','first','last'].includes(mode))
  return {times:[],error:'unsupported'}
 const day=serviceDay(data,ride,mode,mode==='now'?japanNow(now.getTime()):options)
 if(!day)return {times:[],error:'date'}
 const minutes=new Set()
 for(const [terminal,list] of Object.entries(table[day.index])){
  if(serves(ride,terminal))for(const m of list)if(m>=day.minute)minutes.add(m)
 }
 if(!minutes.size)return {times:[],error:'none'}
 const sorted=[...minutes].sort((a,b)=>a-b)
 const selected=mode==='last'?sorted.slice(-1):sorted.slice(0,mode==='first'?1:3)
 const pad=n=>String(n).padStart(2,'0')
 return {times:selected.map(m=>pad(Math.floor(m/60))+':'+pad(m%60))}
}
