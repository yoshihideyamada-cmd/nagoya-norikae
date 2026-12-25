import {compact,subwayService} from './date.js'

export function specialDay(date,rules){
 const d=compact(date),md=d.slice(4)
 return {
  timetable:!!subwayService(date)&&rules.confirmed,
  confirmed:rules.confirmed&&Number(d.slice(0,4))-(md<'0201'?1:0)===rules.season,
  east:rules.higashiyama.includes(md),overnight:md===rules.overnight,
  buses:rules.busDays.includes(md),rules
 }
}
export const overnightNotice='この日は終夜運転。地下鉄は朝まで約30分おき（上飯田線を除く）'
export const annual='例年は特別ダイヤです。公式で確認してください。'
export function annotate(route,day){
 if(!route)return
 for(const leg of route.legs){
  const east=day.east&&leg.symbol==='H'
  if(east&&day.timetable)continue
  const bus=day.buses&&leg.feed==null&&leg.kind==='bus'
  const newYear=bus&&!leg.newYear&&day.rules.busLines.includes(leg.line.normalize('NFKC'))
  const shrine=bus&&[leg.from.name,...leg.intermediate,leg.to.name].some(n=>n==='神宮東門'||n.startsWith('熱田神宮')||leg.newYear&&['熱田伝馬町','熱田区役所','熱田駅'].includes(n))
  if(!east&&!newYear&&!shrine)continue
  const notice=east?'この日は東山線が特別ダイヤです。':newYear?'この日は'+leg.line+'が正月ダイヤです。':''
  leg.notice=day.confirmed?notice+(shrine?'熱田神宮付近ではのりばが変わります（臨時のりば）。':''):annual
  if(east||newYear)leg.url=east?day.rules.subwayUrl:day.rules.holidayUrl
  if(east||newYear)leg.approx=route.approx=true
 }
}
export const usesEast=r=>r.legs.some(x=>x.symbol==='H')
// 通常ダイヤで消えてしまう候補も、東山線を外して再探索する。
export function prioritize(routes,alternative){
 const first=routes[0]
 if(!first||!usesEast(first))return routes
 const similar=r=>r&&!usesEast(r)&&r.arrive<=first.arrive+5&&r.changes<=first.changes+1&&r.walking<=first.walking+5
 const other=routes.find(similar)||(similar(alternative)?alternative:null)
 return other?[other,...routes.filter(r=>r!==other)].slice(0,4):routes
}
