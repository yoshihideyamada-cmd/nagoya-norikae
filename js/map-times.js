import {subwayDepartures} from './subway-schedule.js'
import {japanNow} from './search.js'

const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
const day=1440
const pad=n=>String(n).padStart(2,'0')

// 0時台のポケット時刻表は前日の24時台。検索日の0時を起点にした分に直す。
function next(table,ride,query){
 const time=subwayDepartures(table,ride,query).times[0]
 if(!time)return
 return minute(time)-(query.mode!=='first'&&minute(query.time)<60?day:0)
}
function after(table,ride,date,at){
 if(at>=day+60||at<0)return
 const clock=at%day
 if(at>=day)date=new Date(Date.parse(date)+86400000).toISOString().slice(0,10)
 const time=pad(Math.floor(clock/60))+':'+pad(clock%60)
 const value=next(table,ride,{mode:'departure',date,time})
 if(value!=null)return value+(at>=day?day:0)
}

// 地図の候補比較専用。列車番号・着時刻がないため、同方向の連続した発車時刻を
// 到着の目安とする。終着駅や途中の時刻が欠けている場合は比較から外す。
export function subwayArrival(table,rides,options={},now=new Date()){
 const mode=options.mode||'now'
 if(!Array.isArray(rides)||!rides.length||!['now','departure','first'].includes(mode)||
    !table?.times||!Array.isArray(table.holidays))return
 if(mode==='now'&&!Number.isFinite(Number(now)))return
 const query=mode==='now'?{mode:'departure',...japanNow(Number(now))}:options
 const overnight=query.mode==='departure'&&/^00:/.test(query.time)
 let at
 for(const [i,ride] of rides.entries()){
  if(ride?.op!=='地下鉄'||!Array.isArray(ride.codes)||!Number.isInteger(ride.steps)||
     ride.steps<=0||ride.steps>=ride.codes.length)return
  const start=ride.codes.indexOf(ride.from?.code)
  const codeAt=n=>ride.codes[ride.ring?(start+n)%ride.codes.length:start+n]
  if(start<0||!ride.to?.code||codeAt(ride.steps)!==ride.to.code)return
  if(i&&(rides[i-1].to.name!==ride.from.name||overnight&&at+5>=60))return
  // 同一駅内で別の路線へ乗り換える時間を5分見込む。
  at=i?after(table,ride,query.date,at+5):next(table,ride,query)
  if(at==null)return
  for(let n=1;n<=ride.steps;n++){
   const leg={...ride,from:{code:codeAt(n)},steps:ride.steps-n}
   const departure=after(table,leg,query.date,at+1)
   // 隣駅の発車が大きく離れる場合、後続列車・翌朝の始発とつなげない。
   if(departure==null||departure<=at||departure-at>4)return
   at=departure
  }
 }
 return at
}
