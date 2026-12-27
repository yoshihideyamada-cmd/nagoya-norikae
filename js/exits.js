const minutes=s=>s.split(':').reduce((h,m)=>60*Number(h)+Number(m))
export const exitLabel=ref=>/^\d/.test(ref)?ref+'番出口':ref
export function isOpen({open,close,closedDates},arrival,now=Date.now(),serviceDate){
 if(closedDates){
  // 始発前は前の運行日。24時以降の到着は翌日の暦で判定する。
  const jst=new Date(now+9*3600000)
  const shift=(arrival>=1440||arrival<240?1:0)-(jst.getUTCHours()<4?1:0)
  const date=new Date(serviceDate?Date.parse(serviceDate+'T00:00:00Z')+(arrival>=1440?86400000:0):+jst+shift*86400000).toISOString().slice(0,10)
  if(date>=closedDates[0]&&date<=closedDates[1])return false
 }
 // 片側しか記載がない場合は運行日の端までとする。
 const start=open?minutes(open):240
 let end=close?minutes(close):1680
 if(end<=start)end+=1440
 if(!open&&!close)return true
 const t=arrival%1440
 return [t,t+1440].some(x=>x>=start&&x<end)
}
