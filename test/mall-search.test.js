import test from 'node:test'
import assert from 'node:assert/strict'
import {places,suggest,busEligible} from '../js/places.js'
import stations from '../data/stations.json' with {type:'json'}
import underground from '../data/underground.json' with {type:'json'}
import transfers from '../data/transfers.json' with {type:'json'}

const groups=places({...stations,underground,terminals:transfers.terminals})
const hits=(q,limit=6)=>suggest(groups,q,limit)
const centers=groups.filter(g=>g.center)
const exits=groups.filter(g=>g.mallExit)

test('地下街は名称・読み・別名で直接選べ、駅や施設だけの検索には出口を混ぜない',()=>{
 const readings={
  サカエチカ:'さかえちか',森の地下街:'もりのちかがい',セントラルパーク:'せんとらるぱーく',
  ユニモール:'ゆにもーる',サンロード:'さんろーど',エスカ:'えすか',ゲートウォーク:'げーとうぉーく',
  メイチカ:'めいちか',ダイナード:'だいなーど',ミヤコ地下街:'みやこちかがい',
  'イートイン・ストリート':'いーといんすとりーと',ルーセントアベニュー:'るーせんとあべにゅー',
  伏見地下街:'ふしみちかがい'
 }
 for(const [name,kana] of Object.entries(readings)){
  const mall=centers.find(g=>g.name===name)
  assert(mall,name)
  assert.equal(hits(name)[0],mall,name)
  assert.equal(hits(kana)[0],mall,kana)
  assert(!hits(name).some(g=>g.mallExit),name)
 }
 for(const q of ['地下街','ちかがい']){
  const all=hits(q,Infinity)
  for(const mall of centers)assert(all.includes(mall),q+'/'+mall.name)
  assert(!all.some(g=>g.mallExit))
 }
 for(const [query,name] of Object.entries({
  栄地下街:'森の地下街',栄チカ:'サカエチカ',センパ:'セントラルパーク',
  名駅地下街:'メイチカ',名古屋地下街:'サンロード',テルミナ:'ゲートウォーク',
  名駅ユニモール:'ユニモール',エスカ地下街:'エスカ',イートインストリート:'イートイン・ストリート',
  'Ｇａｔｅ Ｗａｌｋ':'ゲートウォーク',伏見駅地下街:'伏見地下街'
 }))assert.equal(hits(query)[0]?.name,name,query)
 for(const name of ['伏見','名古屋','栄']){
  assert.equal(hits(name)[0].name,name)
  assert(hits(name)[0].rail)
  assert(!hits(name).some(g=>g.mallExit))
 }
 assert.deepEqual(hits('サカエチカ').map(g=>g.name),['サカエチカ'])
 assert(hits('名古屋駅地下街').some(g=>g.name==='ユニモール'))
 assert.equal(hits('三越')[0].name,'名古屋三越 栄店')
})

test('全出入口の施設名・出口記号・座標・ノードIDが一致し、駅出口や直結施設扱いにならない',()=>{
 const nodes=Object.entries(underground.nodes).filter(([,p])=>p.type==='exit')
 assert.equal(exits.length,nodes.length)
 assert.equal(new Set(exits.map(g=>g.name)).size,nodes.length)
 for(const [id,p] of nodes){
  const g=exits.find(x=>x.mallExit===id)
  assert(g?.mallStation,id)
  assert(g.landmark)
  assert.equal(g.lat,p.lat)
  assert.equal(g.lon,p.lon)
  assert(g.name.startsWith(p.mall+' '+p.ref+(p.internal?'接続口':'出口')),id)
  for(const key of ['stationKeys','center','exitNumber','enter'])assert(!(key in g),id+'/'+key)
  assert.equal(busEligible(g,4000),false)
  assert.equal(hits(g.name)[0],g,g.name)
  for(const q of [p.mall+p.ref,p.ref+'出口',p.mall+' '+p.ref+'番出口']){
   assert(hits(q).includes(g),q+'/'+id)
  }
 }
})

test('伏見の英字出口・栄と名古屋の同じ出口番号・番号の枝番を区別する',()=>{
 for(const ref of ['A','B','C','D','E']){
  for(const prefix of ['伏見地下街','ふしみちかがい','伏見駅']){
   const g=hits(prefix+ref)[0]
   assert.equal(g.name,'伏見地下街 '+ref+'出口')
   assert.equal(g.mallStation,'伏見')
  }
 }
 assert.equal(hits('伏見地下街 Ａ出入口')[0].name,'伏見地下街 A出口')
 assert.equal(hits('サカエチカＳ８')[0].mallStation,'栄')
 assert.equal(hits('栄駅 S-8出口')[0].name,'サカエチカ S8出口')
 assert.equal(hits('さかえちか 出口Ｓ６Ｂ')[0].name,'サカエチカ S6b出口')
 assert.equal(hits('センパ８ｂ')[0].name,'セントラルパーク 8B出口')
 assert.deepEqual(hits('S1').map(g=>g.name).sort(),['サカエチカ S1出口','サンロード S1出口'])
 assert.equal(hits('名古屋駅S1')[0].name,'サンロード S1出口')
 assert.equal(hits('栄S1')[0].name,'サカエチカ S1出口')
 assert.equal(hits('サカエチカS6').length,2)
 assert.equal(hits('サカエチカS6B').length,1)
 assert.equal(hits('サカエチカS99').length,0)
 assert(!hits('U1').some(g=>g.mallExit&&/U1\d/.test(g.name)))
})

test('ユニモールの同じ番号の出口は西・東の順に分け、東西指定でも選べる',()=>{
 const [west,east,...more]=hits('Ｕ２')
 assert.equal(more.length,0)
 assert.equal(west.name,'ユニモール U2出口（西側）')
 assert.equal(east.name,'ユニモール U2出口（東側）')
 assert(west.lon<east.lon)
 assert.notEqual(west.mallExit,east.mallExit)
 assert(!groups.some(g=>g.landmark&&g.keys.includes('u2')))
 assert.equal(hits('ゆにもーるU2西側')[0],west)
 assert.equal(hits('U2出口（東側）')[0],east)
 assert.deepEqual(hits('ＵＮＩＭＡＬＬ U2'),[west,east])
})
