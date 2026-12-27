export function distance(a,b){
 return Math.hypot((a.lat-b.lat)*111195,(a.lon-b.lon)*111195*Math.cos((a.lat+b.lat)*Math.PI/360))
}
const minutes=meters=>meters*1.3/67
export const busKey=name=>norm(name).replace(/(?:\([^()]*\)|〔[^〕]*〕|\[[^\]]*\])+$/,'').replace(/[ゖけ]/g,'が')
export function busEligible(goal,nearest){
 return !!goal&&!goal.stationKeys&&!goal.center&&!goal.mallExit&&!goal.ways&&!goal.exitNumber&&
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

// 施設名と地域名は区別する。名古屋地下街はサンロード、名駅地下街はメイチカ。
// https://www.city.nagoya.jp/jigyou/toshikeikaku/1025979/1034633.html
const mallNames={
 サカエチカ:['栄','さかえちか','栄チカ','sakaechika'],
 森の地下街:['栄','もりのちかがい','栄森の地下街','さかえもりのちかがい','栄地下街','さかえちかがい'],
 セントラルパーク:['栄','せんとらるぱーく','センパ','central park'],
 ユニモール:['名古屋','ゆにもーる','unimall'],
 サンロード:['名古屋','さんろーど','名古屋地下街','なごやちかがい','sunroad'],
 エスカ:['名古屋','えすか','新幹線地下街エスカ','しんかんせんちかがいえすか','esca'],
 ゲートウォーク:['名古屋','げーとうぉーく','げーとうおーく','テルミナ','gate walk'],
 メイチカ:['名古屋','めいちか','名駅地下街','めいえきちかがい','meichika'],
 ダイナード:['名古屋','だいなーど','大名古屋ビル地下街'],
 ミヤコ地下街:['名古屋','みやこちかがい','ミヤコ'],
 'イートイン・ストリート':['名古屋','いーといんすとりーと','イートインストリート'],
 ルーセントアベニュー:['名古屋','るーせんとあべにゅー','lucent avenue'],
 伏見地下街:['伏見','ふしみちかがい','伏見駅地下街','ふしみえきちかがい'],
 金山地下街:['金山','かなやまちかがい'],
 キタチカ:['名古屋','きたちか','新名フード地下街']
}
const mallPrefixes={
 名古屋:['名鉄名古屋駅','近鉄名古屋駅','名鉄名古屋','近鉄名古屋','名古屋駅','なごやえき','名古屋','なごや','名駅','めいえき'],
 栄:['栄駅','さかええき','栄','さかえ'],
 久屋大通:['栄町駅','栄町','久屋大通駅','久屋大通','ひさやおおどおり','栄駅','栄'],
 伏見:['伏見駅','ふしみえき','伏見','ふしみ'],
 金山:['金山駅','かなやまえき','金山','かなやま']
}
function mallKeys(name){
 const [,kana,...other]=mallNames[name]||[]
 const names=[name,kana,...other].filter(Boolean)
 if(!name.endsWith('地下街'))names.push(name+'地下街',(kana||name)+'ちかがい')
 return [...new Set(names.map(norm))]
}

// 地下街出口の位置は駅の番号出口とは別。同番号が2か所あれば、地下経路案内と同じ東西表記にする。
function mallExits(nodes){
 const pairs=new Map(),result=[]
 for(const [id,p] of Object.entries(nodes)){
  if(p.type!=='exit'||!p.mall||!p.ref||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))continue
  const key=p.mall+'/'+p.ref
  if(!pairs.has(key))pairs.set(key,[])
  pairs.get(key).push({id,p})
 }
 for(const rows of pairs.values())for(const [i,{id,p}] of rows.sort((a,b)=>a.p.lon-b.p.lon).entries()){
  const side=rows.length===2?i?'東側':'西側':''
  const name=p.mall+' '+p.ref+(p.internal?'接続口':'出口')+(side?'（'+side+'）':'')
  const mallStation=p.station||mallNames[p.mall]?.[0]
  const code=norm(String(p.ref))
  // 省略形の「U2」などは候補を選ぶ検索専用。徒歩の終点照合は東西を含む正式名だけにする。
  const exitKeys=[code,...mallKeys(p.mall).map(k=>k+code)]
  if(side)exitKeys.push(...exitKeys.map(k=>k+side))
  result.push({name,mallStation,mallExit:id,lat:p.lat,lon:p.lon,
   landmark:true,operators:['施設'],trains:[],keys:[norm(name)],exitKeys})
 }
 return result
}

function mallQuery(q){
 const compact=q.replace(/・/g,'').replace(/\(([東西]側)\)$/,'$1')
 const code=compact.replace(/([a-z])[-‐](?=\d)/,'$1')
  .replace(/(?:出入り口|出入口|出口|入口)(?=[a-z]\d*[a-z]?$|\d+[a-z]?$)/,'')
  .replace(/(?:番)?(?:出入り口|出入口|出口|入口|接続口|でぐち|いりぐち|でいりぐち|番)(?=[東西]側$|$)/,'')
 return {compact,code}
}
function mallMatch(g,query){
 const station=g.mallStation||mallNames[g.name]?.[0]
 const q=g.mallExit?query.code:query.compact
 const values=[q]
 if(g.mallExit?.startsWith('出口ユニモール'))for(const prefix of ['国際せんたー駅','国際せんたー','こくさいせんたー'])if(q.startsWith(prefix))values.push(q.slice(prefix.length))
 if(g.mallExit?.startsWith('出口セントラルパーク'))for(const prefix of mallPrefixes.久屋大通)if(q.startsWith(prefix))values.push(q.slice(prefix.length))
 for(const prefix of mallPrefixes[station]||[])if(q.startsWith(prefix)&&q!==prefix)values.push(q.slice(prefix.length))
 if(!g.mallExit){
  if(values.some(v=>g.keys.includes(v)))return 0
  if(values.some(v=>v==='地下街'||v==='ちかがい'))return 2
  return 3
 }
 // S1、S10a、S10b などを部分一致させない。出口記号のない施設名では出口を並べない。
 for(const v of values){
  if(g.exitKeys.includes(v))return 0
  if(/\d$/.test(v)&&g.exitKeys.some(k=>k.slice(0,-1)===v&&/[a-z]$/.test(k)))return 1
 }
 return 3
}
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
  const malls=[['サカエチカ','Phenix'],['ユニモール','UM887'],['セントラルパーク','CP中'],['サンロード','SR中'],['森の地下街','錦大津']]
  for(const [area,info] of Object.entries(underground.areas||{})){
   if(area==='中央コンコース'||area==='桜通線の連絡通路'||malls.some(([name])=>name===area||name===info.name))continue
   const ids=underground.edges.filter(e=>e.area===area).flatMap(e=>[e.a,e.b])
    .filter(id=>!['gate','exit'].includes(underground.nodes[id].type))
   const center=info.center||ids.find(id=>id.endsWith('中'))||ids[Math.floor(ids.length/2)]
   if(center)malls.push([info.name||area,center])
  }
  const centers=malls.filter(([,center])=>underground.nodes[center])
   .map(([name,center])=>({name,center,mallStation:mallNames[name]?.[0],kana:mallNames[name]?.[1]||name,...underground.nodes[center]}))
  // 東海市「庁舎の概要・アクセス」「地域強靱化計画」第2章（世界測地系）
  const hall={name:'東海市役所',kana:'とうかいしやくしょ',address:'愛知県東海市中央町一丁目1番地',lat:35+1/60+23/3600,lon:136+54/60+9/3600}
  for(const p of [...underground.landmarks,...centers,hall]){
   const keys=p.center?mallKeys(p.name):[p.name,p.kana].map(norm)
   groups.push({...p,landmark:true,operators:['施設'],trains:[],keys})
  }
  groups.push(...mallExits(underground.nodes))
 }
 for(const t of terminals)groups.push({...t,landmark:true,operators:['バス'],trains:[],keys:[t.name,t.kana,...t.aliases].map(norm)})
 return groups
}
export function suggest(groups,input,limit=10){
 const q=norm(input)
 if(!q)return []
 const hits=[]
 const base=q.replace(/(?:駅|えき)$/,'')
 const mall=mallQuery(q)
 for(const g of groups){
  const station=base!==q&&!!g.stationKeys?.includes(base)
  let match=station?0:g.center||g.mallExit?mallMatch(g,mall):3
  // 地域名を含む別名は完全一致だけ。「栄」と打っただけで地下街が駅や施設を押し出さないようにする。
  if(!g.mallExit)for(const s of g.center?[norm(g.name),norm(g.kana||g.name)]:g.keys){
   if(s.includes(q))match=Math.min(match,s===q?0:s.startsWith(q)?1:2)
  }
  if(match<3)hits.push({g,station,rank:g.ways&&q.includes('ばす')?-1:match*3+(g.rail?0:g.stationKeys?1:2)})
 }
 return hits.sort((a,b)=>b.station-a.station||a.rank-b.rank).slice(0,limit).map(({g})=>{
  const names=g.rail&&facilities[g.name]?.split(' ')
  return names&&names.some(s=>norm(s)===q)?{...g,facility:names[0]}:g
 })
}
