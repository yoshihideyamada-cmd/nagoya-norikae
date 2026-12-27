import test from 'node:test'
import assert from 'node:assert/strict'
import rail from '../data/rail-exits.json' with {type:'json'}
import {jrLocalPlans} from '../js/jr-local-plans.js'

const stations=rail.stations.filter(s=>s.operator==='JR')
function plan(name,arrivalPlatform,label=stations.find(s=>s.name===name).exits[0].name,lift=false){
 return jrLocalPlans({op:'JR',to:{name},arrivalPlatform},{label},lift,null,rail)
}

test('ホーム番号と出入口を照合して渡り方を切り替える',()=>{
 assert.deepEqual(plan('武並',1,'北口').map(c=>c.floor),['地上'])
 assert.deepEqual(plan('武並','１番','南口').map(c=>c.floor),['地上','橋上','地上','出口階'])
 assert.deepEqual(plan('武並',2,'南口').map(c=>c.floor),['地上','出口階'])
 assert.deepEqual(plan('一身田',2).map(c=>c.floor),['地上','地下','地上'])
 assert.equal(plan('大海').filter(c=>c.alternative).length,2)
 assert.match(plan('長山',2)[0].title,/三河一宮寄りの構内踏切/)
 assert.match(plan('三河東郷')[0].labels[3][2],/構内踏切/)
 assert.equal(plan('久々野',3)[1].floor,'橋上')
 assert.equal(plan('坂祝',1)[0].floor,'地上')
 assert.equal(plan('坂祝',3),undefined)
 assert.equal(plan('井関')[0].end,'駅の南側')
 assert.match(plan('伊賀上野',4)[1].title,/2番ホームの方へ/)
 assert.equal(plan('武並',1,'西口'),undefined)
 assert.equal(plan('武並',1,'北口',true),undefined)
 assert.equal(plan('西小坂井',1),undefined)
 assert.equal(plan('大海',99),undefined)
})

test('単式・島式ホームの出入口や階段の位置を区別',()=>{
 assert.match(plan('伊勢竹原')[0].title,/貨物側線跡/)
 assert.match(plan('柚木')[0].title,/竪堀/)
 assert.match(plan('飛騨小坂')[2].title,/丸太造り/)
 assert.match(plan('二見浦')[0].title,/五十鈴ヶ丘/)
 assert.equal(plan('梅ヶ谷')[0].branches.length,1)
 for(const [station,sign] of [['沼久保',-1],['西小坂井',1],['入山瀬',1]]){
  const [[x],[y]]=plan(station)[0].points
  assert.equal(Math.sign(y-x),sign)
 }
})

test('橋上改札、改札外の連絡通路、線路下の通路を区別',()=>{
 const ne=plan('三ヶ根',1,'駅の北東側'),sw=plan('三ヶ根',2,'駅の南西側')
 assert.deepEqual(ne.map(p=>p.floor),['1F','橋上','1F'])
 assert.ok(ne[0].points[0][1]>sw[0].points[0][1])
 assert.ok(ne[1].points.at(-1)[1]<sw[1].points.at(-1)[1])
 assert.match(plan('三河塩津')[0].title,/蒲郡寄り/)
 assert.match(plan('三河大野')[0].title,/豊橋寄り/)
 assert.deepEqual(plan('長島')[1].floor,'地下')
 assert.deepEqual(plan('可児',2,'東西自由通路の西側').map(p=>p.floor),['地上','橋上','地上','橋上','地上'])
 assert.equal(plan('三ヶ根',3),undefined)
})

test('下庄、河原田、落合川で跨線橋を渡る方向と出口を照合',()=>{
 assert.match(plan('下庄',1)[0].title,/亀山寄りの待合室/)
 const shimo=plan('下庄',2),kawa=plan('河原田',2)
 assert.ok(shimo[0].points.at(-1)[0]>shimo[0].points[0][0])
 assert.ok(kawa[0].points.at(-1)[0]<kawa[0].points[0][0])
 assert.match(shimo[2].title,/トイレ/)
 assert.equal(plan('下庄',3),undefined)
 assert.equal(plan('河原田',1).length,1)
 assert.deepEqual(plan('河原田','３・４番').map(c=>c.floor),['築堤上','通路階','橋上','地上'])
 assert.match(plan('河原田',3)[1].title,/伊勢線の下/)
 assert.equal(plan('河原田').filter(c=>c.alternative).length,3)
 const ochiai=plan('落合川')
 assert.match(ochiai[0].title,/中津川寄り/)
 assert.equal(ochiai.at(-1).end,'西側の道路')
 assert.equal(plan('落合川',2,'東側の道路'),undefined)
})

test('収録駅のすべての出口と到着番線を走査し図の範囲と文字の重なりを点検',t=>{
 const used=new Set()
 for(const {name,exits} of stations)for(const {name:label} of exits){
  for(const number of [undefined,1,2,3,4]){
   const cards=plan(name,number,label)
   if(!cards)continue
   used.add(name)
   assert.ok(!['橋上','地下'].includes(cards[0].floor),name)
   assert.equal(cards.at(-1).end,label,name)
   for(const p of cards){
    assert.ok(p.floor&&p.start&&p.end&&p.title,name)
    for(const path of [p.points,...p.branches||[]]){
     assert.ok(path.some(([x,y],i)=>i&&Math.hypot(x-path[i-1][0],y-path[i-1][1])>36),name)
     for(const [x,y] of path)assert.ok(x>=0&&y>=0&&x<=340&&y<=p.h,name)
    }
    for(const [x,y,txt,size=13] of p.labels){
     const half=txt.length*size/2,id=name+' '+txt
     assert.ok(x>=half&&x+half<=340&&y>=size/2&&y+size/2<=p.h,id)
     for(const [a,b] of p.marks)assert.ok(Math.abs(x-a)>half+13||Math.abs(y-b)>size/2+13,id)
     for(const [a,b,u,s=13] of p.labels)if(txt!==u)
      assert.ok(Math.abs(x-a)>half+u.length*s/2+2||Math.abs(y-b)>size+2,id+' '+u)
    }
   }
  }
 }
 assert.ok(used.size>=124)
 t.diagnostic(used.size+'駅')
})
