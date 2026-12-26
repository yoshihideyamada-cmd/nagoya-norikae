import test from 'node:test'
import assert from 'node:assert/strict'
import areas from '../data/station-areas.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {railContext} from '../js/rail-context.js'
import {sequence} from '../js/indoor.js'
import {floorMap} from '../js/floor-map.js'

test('配置の目安は実図と混ぜず、条件と階移動を残す。位置不明の改札へ線を結ばない',()=>{
 const route=sequence([['1F','ホーム'],['2F','跨線橋'],['1F','改札口'],['1F','出口']],'構内の表示を確認')
 const ride={op:'JR',to:{name:'坂下'},arrivalPlatform:'2番ホーム'}
 route[0].alternative='駅舎の反対側に着いたとき'
 const custom={floor:'1F',title:'実図'}
 const cards=railContext([...route,custom],ride,{estimated:true,origin:{lat:34,lon:135}},false,areas,rail)
 assert.equal(cards.at(-1),custom)
 assert.ok(route[0].sequence)
 for(const [j,p]of cards.slice(0,-1).entries()){
  for(const key of ['alternative','hint','floor','link'])assert.equal(p[key],route[j][key])
  assert.equal(p.orientation,true)
  assert.equal(p.sequence,undefined)
  assert.ok(p.tracks.length)
  assert.equal(p.points.length,2)
  assert.ok(p.points.every(([x,y])=>y>Math.max(...p.tracks.flat().map(pt=>pt[1]))))
 }
 assert.ok(cards[0].labels.some(r=>r[2]==='2番ホーム'))
 assert.equal(railContext(cards,ride,{},false,areas,rail),cards)
})

test('実際の駅の線路と、選択した出入口・改札の側を反映。画面からはみ出す経路や文字がない',t=>{
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
 let count=0
 const layouts=new Set()
 for(const {operator:op,name,exits,gates}of rail.stations){
  const ride={op,to:{name}}
  for(const origin of [...exits,...gates]){
   const info={origin,label:origin.name}
   const [p]=railContext(sequence([['1F','ホーム'],['1F',origin.name]]),ride,info,false,areas,rail)
   const key=op+' '+name+' '+origin.name
   assert.ok(p.tracks.length,key)
   layouts.add(JSON.stringify(p.tracks))
   const svg=floorMap(p)
   assert.ok(svg.children.some(e=>e.textContent?.includes('OpenStreetMap')),key)
   assert.ok(svg.children.some(e=>e['data-pointer']==='location'),key)
   assert.ok(!svg.children.some(e=>e['data-route']==='walk'),key)
   assert.ok(p.labels.some(row=>row[2]===origin.name),key)
   assert.equal(p.points.length,2,key)
   const [[x,y],[a,b]]=p.points
   assert.ok(Math.hypot(a-x,b-y)<=45,key)
   for(const [u,v] of [...p.points,...p.tracks.flat()])assert.ok(u>=0&&u<=340&&v>=0&&v<=p.h,key)
   const items=[...p.labels.map(([u,v,s,f])=>[u,v,f*[...s].reduce((n,c)=>n+(c.charCodeAt(0)<128?.55:1),0)/2,f/2]),
    ...p.marks.map(([u,v])=>[u,v,11,11])]
   for(const [j,[u,v,w,h]] of items.entries()){
    assert.ok(u>=w&&340-u>=w&&v>=h&&p.h-v>=h,key)
    for(const [m,n,r,s]of items.slice(j+1))assert.ok(Math.abs(m-u)>=w+r-1||Math.abs(n-v)>=h+s-1,key)
   }
   count++
  }
 }
 assert.ok(layouts.size>500)
 t.diagnostic(count+'地点、線路配置'+layouts.size+'通り')
})
