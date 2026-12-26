import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {railGuide} from '../js/positions.js'
import {floorChange} from '../js/concourse.js'
import {kintetsuFloors} from '../js/plan-kintetsu.js'

function verify(p,key){
 assert.ok(!p.sequence&&p.start&&p.end&&p.title,key)
 const keys=[...p.marks.map(([x,y,t])=>[x,y,11,11,t]),...p.labels.map(([x,y,s,z=13])=>[
  x,y,z*[...s].reduce((n,c)=>n+(c.charCodeAt(0)<128?.55:1),0)/2,z/2,s])]
 for(const [i,[x,y,w,h,name]]of keys.entries()){
  assert.ok(x>=w&&x+w<=340&&y>=h&&y+h<=p.h,key+name)
  for(const [a,b,c,d,t]of keys.slice(i+1))
   assert.ok(Math.abs(a-x)>=c+w-1||Math.abs(b-y)>=d+h-1,key+name+t)
 }
 for(const path of [p.points,...p.branches||[]]){
  assert.ok(path.length>1,key)
  for(const [i,[x,y]]of path.entries()){
   if(!i)continue
   const [a,b]=path[i-1],[u,v]=path[i+1]||[x,y]
   assert.ok(x!==a||y!==b,key)
   assert.ok((x-a)*(u-x)+(y-b)*(v-y)>=0,key+' 折り返し')
   for(let j=0;j<=50;j++){
    const ax=x+j*(a-x)/50,ay=y+j*(b-y)/50
    assert.ok(p.areas.some(([l,t,w,h,k])=>k!=='room'&&ax>=l&&ay>=t&&ax<=l+w&&ay<=t+h),key+' 通路外')
    for(const [mx,my,w,h,s]of keys.slice(p.marks.length))
     assert.ok(Math.abs(mx-ax)>w+2||Math.abs(my-ay)>h+2,key+' 文字 '+s)
   }
  }
 }
}

test('近鉄の構内図や駅資料をもとに追加した85駅で、全方向と出入口ごとの矢印、分岐、階のつながりを検査',t=>{
 const stations=new Set(),pairs=new Set()
 let count=0,ev=0
 for(const [line,list]of Object.entries(data.positions.lines.近鉄)){
  for(const [i,name] of list.entries()){
   for(const previous of [list[i-1],list[i+1]].filter(Boolean)){
    const ride={op:'近鉄',line,previous,to:{name}}
    for(const lift of [false,true]){
     const choices=railGuide(data.positions,rail,ride,lift,null,{lat:35,lon:137},null,720)
     for(const x of choices.exits){
      const info=choices.select(x)
      const plans=kintetsuFloors(ride,info,lift,null,rail)
      if(!plans)continue
      if(lift)ev++
      else count++
      stations.add(name)
      pairs.add(name+'/'+info.label)
      const key=[previous,name,info.label,lift].join(' / ')
      for(const [j,p]of plans.entries()){
       verify(p,key)
       if(j&&!p.alternative){
        const before=plans[j-1]
        assert.equal(before.end,p.start,key)
        assert.doesNotMatch(floorChange(before,p),/undefined|NaN/,key)
       }
      }
     }
    }
   }
  }
 }
 assert.equal(stations.size,85)
 assert.equal(count,211)
 t.diagnostic(stations.size+'駅、'+pairs.size+'出入口、'+count+'通り、EV優先時 '+ev+'通り')
})
function plans(name,previous,label,arrivalPlatform,lift=false){
 return kintetsuFloors({op:'近鉄',to:{name},previous,arrivalPlatform},{label},lift)
}
test('戸田、津新町、海山道。降車側・改札側により通路と踏切を切替',()=>{
 assert.deepEqual(plans('戸田','伏屋','北側の出入口').map(p=>p.floor),['1F','B1','1F'])
 assert.deepEqual(plans('戸田','伏屋','南側の出入口').map(p=>p.floor),['1F'])
 assert.equal(plans('戸田','伏屋','北側の出入口',undefined,true),undefined)
 assert.equal(plans('津新町','津','西側の駅前広場','３番ホーム').length,1)
 assert.equal(plans('津新町','津','西側の駅前広場','1番ホーム').length,3)
 assert.match(plans('海山道','新正','西口')[0].title,/構内踏切を渡って/)
 assert.match(plans('海山道','新正','東口')[0].title,/踏切を渡らず/)
 assert.equal(plans('海山道','新正','北口'),undefined)
})
test('複数のホームがある駅は実際の到着番線が特定できたときに矢印を絞る',()=>{
 for(const [station,label,max]of [['宇治山田','駅前広場側',4],['伊勢中川','西口',6],['鳥羽','海側の出入口',6]]){
  for(let n=station==='鳥羽'?3:1;n<=max;n++){
   const cards=plans(station,undefined,label,n+'番ホーム')
   const unknown=station==='伊勢中川'&&[2,3,4].includes(n)
   for(const p of cards.slice(0,2)){
    assert.equal(!!p.branches.length,unknown)
    verify(p,station+' '+n)
   }
  }
 }
})
test('構内図がない駅でもホーム別の出入口と構内踏切を区別する',()=>{
 assert.ok(plans('志摩横山','穴川','東側の出入口')[0].title.startsWith('鵜方寄り'))
 assert.ok(plans('志摩横山','鵜方','西側の出入口')[0].title.startsWith('穴川寄り'))
 assert.equal(plans('志摩横山','鵜方','東側の出入口'),undefined)
 assert.match(plans('宮町','小俣','東口')[0].title,/踏切を渡らず/)
 assert.match(plans('宮町','小俣','西口')[0].title,/構内踏切を渡って/)
 assert.deepEqual(plans('朝熊','池の浦','鳥羽寄りの階段').map(p=>p.floor),['2F','1F'])
 assert.equal(plans('朝熊','五十鈴川','鳥羽寄りの階段'),undefined)
})
