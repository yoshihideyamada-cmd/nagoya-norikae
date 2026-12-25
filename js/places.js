export function distance(a,b){
 return Math.hypot((a.lat-b.lat)*111195,(a.lon-b.lon)*111195*Math.cos((a.lat+b.lat)*Math.PI/360))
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
export function places({stops,railStations=[],links=[],feeds=[],meta,underground}){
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
  const base=s.name.replace(/^地下鉄/,'').replace(/駅$/,'')
  const g=byName.get(base)?.find(x=>x.rail&&distance(x,s)<=500)||group(s)
  const f=(meta?.feeds||feeds)[s.feed]
  ;(g.ids??=[]).push(i)
  if(s.code)g.rail=true
  else if(s.train)g.timedRail=true
  else if(s.ship)g.ship=true
  else g.bus=true
  g.pref||=prefectures[f?.pref]||'愛知県'
  const op=s.code?'地下鉄':f?.org||'市バス'
  g.operators.push(op)
  if(s.code||s.train)(g.stationKeys??=[]).push(s.name,s.kana,op+s.name)
  g.keys.push(s.name,s.kana)
 })
 for(const s of railStations){
  const g=group(s)
  if(!g.rail&&!g.trains.length)Object.assign(g,{lat:s.lat,lon:s.lon,kana:s.kana,pref:s.pref})
  const badge={名鉄:'meitetsu',JR:'jr',近鉄:'kintetsu'}[s.op]
  if(badge)g[badge]=true
  ;(g.railLines??={})[s.op]=s.lines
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
  // バス停の読み「さかえ（おあしす21）」も施設名だけの検索に重なる。
  for(const g of byName.get('栄')||[])g.keys=g.keys.filter(k=>k!=='さかえ(おあしす21)')
  const malls=[['サカエチカ','Phenix'],['ユニモール','UM8862'],['セントラルパーク','CP中'],['サンロード','SR中'],['森の地下街','錦大津']]
  const centers=malls.map(([name,center])=>({name,center,kana:name==='森の地下街'?'もりのちかがい':name,...underground.nodes[center]}))
  for(const p of [...underground.landmarks,...centers]){
   const keys=[p.name,p.kana]
   if(p.name==='セントラルパーク')keys.push('セントラルパーク地下街')
   groups.push({...p,landmark:true,operators:['施設'],trains:[],keys:keys.map(norm)})
  }
 }
 return groups
}
export function suggest(groups,input,current,limit=10){
 const q=norm(input)
 if(!q)return []
 const hits=[]
 const base=q.replace(/(?:駅|えき)$/,'')
 for(const g of groups){
  const station=base!==q&&!!g.stationKeys?.includes(base)
  let match=station?0:3
  for(const s of g.keys)if(s.includes(q))match=Math.min(match,s===q?0:s.startsWith(q)?1:2)
  if(match<3)hits.push({g,station,rank:match*3+(g.rail?0:g.stationKeys?1:2),d:current?distance(g,current):0})
 }
 return hits.sort((a,b)=>b.station-a.station||a.d-b.d||a.rank-b.rank).slice(0,limit).map(({g})=>{
  const names=g.rail&&facilities[g.name]?.split(' ')
  return names&&names.some(s=>norm(s)===q)?{...g,facility:names[0]}:g
 })
}
