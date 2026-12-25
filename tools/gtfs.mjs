import fs from 'node:fs'
import assert from 'node:assert/strict'
import {unzip} from './xlsx.mjs'

// 改行は引用の外だけでレコードを区切る。欠けた末尾列は空欄。
export function* csv(text){
 text=text.replace(/^\uFEFF/,'').replace(/[\u{E0100}-\u{E01EF}]/gu,'')
 let header,row=[],field='',quoted=false
 for(let i=0;i<=text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){field+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n'||c==='\r'||c===undefined)){
   row.push(field);field=''
   if(c===',')continue
   if(row.length>1||row[0]){
    if(!header)header=row.map(k=>k.trim())
    else{
     const record=Object.create(null)
     header.forEach((k,j)=>record[k]=row[j]??'')
     yield record
    }
   }
   row=[]
  }else field+=c
 }
 assert(!quoted,'CSVの引用が閉じていません')
}
const booking=/予約|デマンド|要電話|申し出|申告/
const reserved=row=>Object.keys(row).some(k=>/(desc|name|headsign|note)/.test(k)&&booking.test(row[k]))
function minute(s){
 const m=/^(\d{1,2}):([0-5]\d):00$/.exec(s)
 assert(m,'分単位でない時刻 '+s)
 return +m[1]*60 + +m[2]
}
export function load(file,stops,add,index){
 assert(/^[\w.-]+\.zip$/i.test(file))
 const root='data-src/'+(index==null?'':'gtfs/')
 assert(fs.lstatSync(root+file).isFile())
 const tables=new Map()
 for(const [path,bytes] of Object.entries(unzip(fs.readFileSync(root+file)))){
  const name=path.split(/[\\/]/).pop().toLowerCase()
  if(!name.endsWith('.txt'))continue
  assert(!tables.has(name),'重複 '+name)
  tables.set(name,bytes)
 }
 const rows=k=>csv(tables.get(k+'.txt')?.toString()||'')
 const service=s=>(index??'city')+':'+s
 const calendar=Array.from(rows('calendar'),r=>[service(r.service_id),...['monday','tuesday','wednesday','thursday','friday','saturday','sunday','start_date','end_date'].map(k=>r[k])])
 const exceptions=Array.from(rows('calendar_dates'),r=>[service(r.service_id),r.date,r.exception_type])
 assert(rows('frequencies').next().done,'frequencies 未対応 '+file)
 const info=rows('feed_info').next().value
 const reads=new Map(),byId=new Map(),ids=new Map(),parents=new Set()
 for(const r of rows('translations'))if(r.table_name==='stops'&&r.field_name==='stop_name'&&/^ja-(Hrkt|Hira|Kana)$/i.test(r.language)){
  if(r.record_id)byId.set(r.record_id,r.translation)
  if(r.field_value)reads.set(r.field_value,r.translation)
 }
 const routes=new Map(Array.from(rows('routes'),r=>[r.route_id,r]))
 const ship=[...routes.values()].some(r=>r.route_type==='4')
 const rail=[...routes.values()].some(r=>r.route_type==='2')
 for(const s of rows('stops')){
  if(+s.location_type===1){if(reserved(s))parents.add(s.stop_id);continue}
  if(+s.location_type>1)continue
  const name=s.stop_name,lat=+s.stop_lat,lon=+s.stop_lon
  assert(name&&lat>20&&lat<50&&lon>120&&lon<155&&!ids.has(s.stop_id),file+' '+name)
  ids.set(s.stop_id,stops.length)
  stops.push({name,lat,lon,platform:s.platform_code||s.stop_desc?.match(/^(.{1,6}?)番(?:のりば|乗り場)/)?.[1]||undefined,
   kana:byId.get(s.stop_id)||reads.get(name),feed:index,ship:ship||undefined,train:rail||undefined,reserve:reserved(s)||undefined,parent:s.parent_station})
 }
 for(const id of ids.values()){
  if(parents.has(stops[id].parent))stops[id].reserve=true
  delete stops[id].parent
 }
 const buses=new Map()
 for(const t of rows('trips')){
  const r=routes.get(t.route_id)
  assert(r&&t.trip_id&&t.service_id&&!buses.has(t.trip_id),file)
  assert(['2','3','4'].includes(r.route_type),file+' '+r.route_type)
  const line=[r.route_short_name,r.route_long_name].filter(Boolean).join(' ')||r.route_id
  buses.set(t.trip_id,{service:service(t.service_id),line,head:t.trip_headsign,points:[],
   kind:({'2':'train','4':'ship'})[r.route_type],reserve:reserved(r)||reserved(t)||undefined})
 }
 let count=0,skipped=0
 for(const r of rows('stop_times')){
  const b=buses.get(r.trip_id),id=ids.get(r.stop_id)
  assert(b&&id!=null&&r.stop_sequence,file+' '+r.stop_id)
  const pick=+(r.pickup_type||0),drop=+(r.drop_off_type||0)
  assert([0,1,2,3].includes(pick)&&[0,1,2,3].includes(drop)&&Number.isFinite(+r.stop_sequence),file)
  const flags=(pick===1?1:pick>=2?4:0)|(drop===1?2:drop>=2?8:0)
  b.points.push([+r.stop_sequence,id,minute(r.departure_time),flags,minute(r.arrival_time)])
  b.head||=r.stop_headsign
  count++
 }
 for(const [tripId,{service,line,head,points,kind,reserve}] of buses){
  points.sort((a,b)=>a[0]-b[0])
  if(points.length<2){console.log('停車数不足',file,tripId,line,points.length);skipped++;continue}
  assert(points.every((p,i)=>p[4]<=p[2]&&(!i||p[4]>=points[i-1][2])),file+' '+line)
  const dwell=points.map(p=>p[2]-p[4])
  add(service,{line,head,ids:points.map(x=>x[1]),flags:points.map(x=>x[3]),feed:index,kind,reserve,
   dwell:dwell.some(Boolean)?dwell:undefined},points.map(x=>x[2]))
 }
 return {buses,skipped,count,ids,calendar,exceptions,range:[info?.feed_start_date,info?.feed_end_date]}
}
