import {all} from './subway-parse.mjs'
import fs from 'node:fs'
export const stations=JSON.parse(fs.readFileSync('data-src/subway-stations.json'))
const letters={sakur:'S',kamii:'K',tsuru:'T',higas:'H',meijo:'M',meiko:'E'}
const end={H:22,T:20,S:21,K:2,E:7,M:28}
const code=(l,n)=>l+String(n).padStart(2,'0')
const special={星:'H18',岩:'H03',今:'S08',野:'S17',浄:'T04',八:'T15',大:'M12',ド:'M13',名:'M18',金:'M01',瑞:'M22',新:'M23',港:'E07'}
const {stations:tables,years}=JSON.parse(fs.readFileSync('data-src/newyear-timetable.json'))
if(!years.includes('2026-12-31'))throw Error('年末年始ダイヤの対象年を確認してください')
const names={H:'東山線',T:'鶴舞線',S:'桜通線',M:'名城線・名港線',E:'名城線・名港線'}
function departures(T,name,l,up){
 const dir=tables[name]?.[names[l]]?.find(x=>x.dir===(up?'up':'down'))
 const base=l==='H'?dir.newyear.times:T.hd
 const night=l==='K'?[]:dir.allnight.times
 return {wd:T.wd,hd:T.hd,newyear:base,
  '1231':l==='K'?base:base.filter(([t])=>t<1320).concat(night),
  '0101':l==='K'?base:night.filter(([t])=>t>=1680).map(([t,n])=>[t-1440,n]).concat(base.filter(([t])=>t>=360))}
}
export function events(){
 const out=[]
 for(const r of all()){
  const l=letters[r.line.slice(0,5)],up=r.sheet==='上り'
  const station=stations.find(x=>r.title.startsWith(x.name+'駅'))
  const c=station.codes.find(x=>x[0]===l)
  if(c==='E01')continue
  const num=+c.slice(1), step=(l==='M'?up:!up)?1:-1
  for(const [day,list] of Object.entries(departures(r.T,station.name,l,up)))for(const [t,n] of list){
   let next=code(l,num+step),dest=(l==='T'&&n.includes('岩')?null:special[n])||code(l,step>0?end[l]:1)
   if(l==='M'||l==='E'&&up)dest=special[n]||null
   if(next==='E01'||next==='M29')next='M01'
   if(next==='M00')next=n==='港'?'E02':'M28'
   const external=num+step<1&&l!=='M'||num+step>end[l]&&l!=='M'
   out.push({day,c,up,t,n,next,dest,external})
  }
 }
 return out
}
export function reconstruct(){
 const rows=events().sort((a,b)=>a.t-b.t),stats={},errors=[]
 const index=Object.groupBy(rows,x=>x.day+x.c+x.up)
 for(const a of rows){
  if(a.external||a.next===a.dest)continue
  const b=index[a.day+a.next+a.up]?.find(b=>!b.prev&&b.t>a.t&&(
   a.c==='M01'&&a.n==='港'||a.n===b.n||
   !a.n&&a.c[0]==='M'&&!(a.c==='M02'&&b.n==='港')))
  // 30時で表が切れる列車は、最後に確認できる発車までを保存する。
  if(!b&&a.day==='1231'&&a.t>=1797){a.cut=true;continue}
  const edge=a.c+a.next
  const night=a.day==='1231'&&a.t>=1320||a.day==='0101'&&a.t<360
  const longWait=edge==='M14M13'&&(a.day==='1231'&&a.t===1772||a.day==='0101'&&a.t===332)
  const max=longWait?8:
   night&&['H09H10','H11H10','M21M22','M12M13','M14M13'].includes(edge)||
   a.t>=1440&&['H11H10','M21M20'].includes(edge)?7:6
  if(!b||b.t-a.t<1||b.t-a.t>max){errors.push([a.day,a.c,a.up,a.t,a.n,b?.t,b?.n]);continue}
  a.link=b;b.prev=true
  // 通常日の終点到着推定に特別ダイヤの本数や待ち時間を混ぜない。
  if(a.day==='wd'||a.day==='hd')(stats[a.c+b.c]??=[]).push(b.t-a.t)
 }
 if(errors.length){console.log(errors.slice(0,25));throw Error('未対応 '+errors.length)}
 // 上飯田線は直通便の境界駅発車から標準時分を採る。
 const sample=[]
 for(const x of rows)if(x.c==='K02'&&x.n&&(x.day==='wd'||x.day==='hd')){
  const y=index[x.day+'K01true'].find(y=>y.t>x.t&&y.n===x.n)
  if(y&&y.t-x.t<=4)sample.push(y.t-x.t)
 }
 if(!sample.length)throw Error('上飯田線の時分が不明')
 stats.K02K01=sample
 const trips=[]
 for(let a of rows.filter(x=>!x.prev)){
  const nodes=[a]
  while(a.link){a=a.link;nodes.push(a)}
  if(!a.external&&!a.cut){
   if(a.dest!==a.next)throw Error('終点前で中断')
   const samples=stats[a.c+a.next]||stats[a.next+a.c]||[]
   if(!samples.length)throw Error('区間時分が不明 '+a.c+a.next)
   const dt=samples.sort((a,b)=>a-b)[samples.length>>1]
   nodes.push({c:a.next,t:a.t+dt})
  }
  trips.push(nodes)
 }
 const intervals={}
 for(const nodes of trips)for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i]
  ;(intervals[a.c+b.c]??=[]).push(b.t-a.t)
 }
 return {trips,stats:intervals,rows}
}