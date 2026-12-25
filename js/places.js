export function distance(a,b){
 return Math.hypot((a.lat-b.lat)*111195,(a.lon-b.lon)*111195*Math.cos((a.lat+b.lat)*Math.PI/360))
}
const minutes=meters=>meters*1.3/67
export const busKey=name=>norm(name).replace(/(?:\([^()]*\)|〔[^〕]*〕|\[[^\]]*\])+$/,'').replace(/[ゖけ]/g,'が')
export function busEligible(goal,nearest){
 return !!goal&&!goal.stationKeys&&!goal.center&&!goal.ways&&!goal.exitNumber&&
  Number.isFinite(goal.lat)&&Number.isFinite(goal.lon)&&minutes(nearest??Infinity)>=12
}
export function busCandidates(goal,nearest,stops,extra=[]){
 if(!busEligible(goal,nearest))return []
 const train=minutes(nearest??Infinity)
 // 本数による除外より先に照合し、同じ停留所は手元のデータだけで判定する。
 const added=extra.filter(g=>{
  const key=busKey(g.name)
  return !stops.some(s=>distance(s,g)<=300&&busKey(s.name)===key)
 })
 const rows=[]
 for(const station of added.length?stops.concat(added):stops){
  const count=station.count??30
  if(count<5)continue
  const meters=distance(goal,station),walk=minutes(meters)
  if(walk<=10&&train-walk>=8)rows.push({station,meters,auto:count>=20||train>=30,score:walk+Math.min(20,500/count)})
 }
 rows.sort((a,b)=>b.auto-a.auto||a.score-b.score)
 const seen=new Set()
 return rows.filter(({station})=>{
  const key=busKey(station.name)
  if(seen.has(key))return false
  seen.add(key)
  return true
 }).slice(0,3)
}
export function busArrival(name,selected,goal,stops){
 const key=busKey(name)
 if(selected?.bus&&key===busKey(selected.name)&&Number.isFinite(selected.lat))return selected
 return stops.filter(s=>busKey(s.name)===key&&goal&&minutes(distance(s,goal))<=10)
  .sort((a,b)=>distance(a,goal)-distance(b,goal))[0]||{name,bus:true}
}
const facilities={
 大須観音:'大須商店街 おおすしょうてんがい',
 東山公園:'東山動植物園 ひがしやまどうしょくぶつえん',名古屋港:'名古屋港水族館 なごやこうすいぞくかん',
 熱田神宮伝馬町:'熱田神宮 あつたじんぐう',ナゴヤドーム前矢田:'バンテリンドーム ばんてりんどーむ',
 栄:'オアシス21 おあしす21',名古屋城:'市役所 しやくしょ'
}
const aliases={名古屋:'名駅 めいえき 名古屋駅 なごやえき',...facilities}
export const norm=s=>s.normalize('NFKC').replace(/[\s\u{e0100}-\u{e01ef}]/gu,'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).toLowerCase()
export const prefectures={21:'岐阜県',22:'静岡県',23:'愛知県',24:'三重県'}
export function places({stops,railStations=[],links=[],terminals=[],underground}){
 const groups=[],byName=new Map()
 function group(s){
  if(!byName.has(s.name))byName.set(s.name,[])
  const list=byName.get(s.name)
  let g=list.find(x=>distance(x,s)<=500)
  if(!g){
   g={name:s.name,lat:s.lat,lon:s.lon,kana:s.kana,operators:[],trains:[],keys:[]}
   list.push(g);groups.push(g)
  }
  return g
 }
 stops.forEach((s,i)=>{
  const g=group(s)
  ;(g.ids??=[]).push(i)
  g.rail=true
  g.pref='愛知県'
  g.operators.push('地下鉄')
  ;(g.stationKeys??=[]).push(s.name,s.kana,'地下鉄'+s.name)
  g.keys.push(s.name,s.kana)
 })
 for(const s of railStations){
  const g=group(s)
  if(!g.rail&&!g.trains.length)Object.assign(g,{lat:s.lat,lon:s.lon,kana:s.kana,pref:s.pref})
  const badge={名鉄:'meitetsu',JR:'jr',近鉄:'kintetsu'}[s.op]
  if(badge)g[badge]=true
  g.trains.push(s.op);g.operators.push(s.op)
  ;(g.stationKeys??=[]).push(s.name,s.kana,s.op+s.name)
  if(s.op==='近鉄'&&s.name.startsWith('近鉄')){
   const metro=byName.get(s.name.slice(2))?.find(x=>x.rail&&distance(x,s)<500)
   if(metro&&links.some(l=>l.operators.includes('近鉄')&&metro.ids.some(i=>stops[i].code===l.platform))){
    metro.kintetsu=true
    metro.operators.push('近鉄')
    g.ids=[...new Set([...(g.ids||[]),...metro.ids.filter(i=>stops[i].code)])]
   }
  }
 }
 for(const g of groups){
  g.operators=[...new Set(g.operators)]
  const same=byName.get(g.name)
  if(same.length>1){
   const duplicate=same.some(x=>x!==g&&x.pref===g.pref&&x.operators.join()===g.operators.join())
   g.area='（'+g.pref+(duplicate?'・'+g.lat.toFixed(3)+', '+g.lon.toFixed(3):'')+'）'
  }
  if(g.stationKeys)g.stationKeys=[...new Set(g.stationKeys.filter(Boolean).map(norm))]
  g.keys=[...new Set([g.name,g.kana,...g.keys,...(g.stationKeys||[]),...(g.rail&&!(underground&&g.name==='栄')&&aliases[g.name]||'').split(' ')].filter(Boolean).map(norm))]
 }
 if(underground){
  const malls=[['サカエチカ','Phenix'],['ユニモール','UM8862'],['セントラルパーク','CP中'],['サンロード','SR中'],['森の地下街','錦大津']]
  for(const [area,info] of Object.entries(underground.areas||{})){
   if(area==='中央コンコース'||area==='桜通線の連絡通路'||malls.some(([name])=>name===area||name===info.name))continue
   const ids=underground.edges.filter(e=>e.area===area).flatMap(e=>[e.a,e.b])
    .filter(id=>!['gate','exit'].includes(underground.nodes[id].type))
   const center=ids.find(id=>id.endsWith('中'))||ids[Math.floor(ids.length/2)]
   if(center)malls.push([info.name||area,center])
  }
  const centers=malls.map(([name,center])=>({name,center,kana:name==='森の地下街'?'もりのちかがい':name,...underground.nodes[center]}))
  // 東海市「庁舎の概要・アクセス」「地域強靱化計画」第2章（世界測地系）
  const hall={name:'東海市役所',kana:'とうかいしやくしょ',address:'愛知県東海市中央町一丁目1番地',lat:35+1/60+23/3600,lon:136+54/60+9/3600}
  for(const p of [...underground.landmarks,...centers,hall]){
   const keys=[p.name,p.kana]
   if(p.name==='セントラルパーク')keys.push('セントラルパーク地下街')
   groups.push({...p,landmark:true,operators:['施設'],trains:[],keys:keys.map(norm)})
  }
 }
 for(const t of terminals)groups.push({...t,landmark:true,operators:['バス'],trains:[],keys:[t.name,t.kana,...t.aliases].map(norm)})
 return groups
}
export function suggest(groups,input,limit=10){
 const q=norm(input)
 if(!q)return []
 const hits=[]
 const base=q.replace(/(?:駅|えき)$/,'')
 for(const g of groups){
  const station=base!==q&&!!g.stationKeys?.includes(base)
  let match=station?0:3
  for(const s of g.keys)if(s.includes(q))match=Math.min(match,s===q?0:s.startsWith(q)?1:2)
  if(match<3)hits.push({g,station,rank:g.ways&&q.includes('ばす')?-1:match*3+(g.rail?0:g.stationKeys?1:2)})
 }
 return hits.sort((a,b)=>b.station-a.station||a.rank-b.rank).slice(0,limit).map(({g})=>{
  const names=g.rail&&facilities[g.name]?.split(' ')
  return names&&names.some(s=>norm(s)===q)?{...g,facility:names[0]}:g
 })
}
