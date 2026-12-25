// 日本標準時は通年 UTC+9。日付の演算には UTC のみを使う。
export const holidays=new Set(Object.entries({
  2026:'0101 0112 0211 0223 0320 0429 0503 0504 0505 0506 0720 0811 0921 0922 0923 1012 1103 1123',
  2027:'0101 0111 0211 0223 0321 0322 0429 0503 0504 0505 0719 0811 0920 0923 1011 1103 1123',
  2028:'0101 0110 0211 0223 0320 0429 0503 0504 0505 0717 0811 0918 0922 1009 1103 1123'
}).flatMap(([y,s])=>s.split(' ').map(d=>y+d)))
export const compact=d=>d.replaceAll('-','')
export const iso=d=>compact(d).replace(/(....)(..)(..)/,'$1-$2-$3')
export const shift=(d,n)=>new Date(Date.parse(iso(d))+86400000*n).toISOString().slice(0,10)
export function tokyo(time=Date.now()){
 const local=new Date(+time+32400000),date=local.toISOString().slice(0,10)
 const minute=local.getUTCHours()*60+local.getUTCMinutes()
 return {date,minute,serviceDate:minute<240?shift(date,-1):date,departAt:minute<240?minute+1440:minute}
}
const servicesByDate={'20261231':'1231','20270101':'0101','20270102':'newyear','20270103':'newyear'}
export const subwayService=date=>servicesByDate[compact(date)]
export function serviceLabel(date,today=tokyo().serviceDate){
 if(compact(date)===compact(today))return ''
 const d=new Date(iso(date))
 return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日('+'日月火水木金土'[d.getUTCDay()]+')の運行'
}
export function schedule(date,{calendar=[],exceptions=[],range=[],busSpecial,feeds=[]}={}){
 const d=compact(date),md=d.slice(4),day=new Date(iso(d)).getUTCDay()
 const special=md==='1231'||md<='0103'
 const holiday=!day||day===6||holidays.has(d)||special||md>='1229'||md>='0813'&&md<='0815'
 const services=new Set([subwayService(d)||(holiday?'hd':'wd')])
 function apply(calendar,exceptions){
  for(const row of calendar)if(row[day||7]==1&&d>=row[8]&&d<=row[9])services.add(row[0])
  for(const [s,x,type] of exceptions)if(x===d)type==1?services.add(s):services.delete(s)
 }
 if(!(d<range[0]||d>range[1])){
  if(busSpecial?.dates.includes(iso(d)))services.add('newyearBus')
  apply(calendar,exceptions)
 }
 for(const f of feeds)if(d>=compact(f.from)&&d<=compact(f.to))apply(f.calendar,f.exceptions)
 return {services,special,holiday,expired:d<range[0]||d>range[1]}
}
export function uncertainHoliday(feed,date){
 const d=compact(date),md=d.slice(4)
 if(md>'0103'&&md<'1229')return false
 const year=+d.slice(0,4)+(md>='1229'?1:0)
 const jan=year+'0101',start=(year-1)+'1229',end=year+'0103'
 if(jan<compact(feed.from)||jan>compact(feed.to)||feed.exceptions.some(([,x])=>x>=start&&x<=end))return false
 const day=new Date(iso(jan)).getUTCDay()||7
 return feed.calendar.some(r=>r[day]==1&&r[8]<start&&r[9]>end)&&
  !feed.calendar.some(r=>r[8]<=end&&r[9]>=start&&(r[8]>=start||r[9]<=end))
}
