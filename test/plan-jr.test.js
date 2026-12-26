import test from 'node:test'
import assert from 'node:assert/strict'
import rail from '../data/rail-exits.json' with {type:'json'}
import {railRoutes,sequence} from '../js/indoor.js'
import {jrCrossings,jrPlans} from '../js/plan-jr.js'

function plan(name,label,arrivalPlatform,line,lift=false){
 return jrPlans({op:'JR',to:{name},arrivalPlatform,name:line},{label},lift)
}

test('ホームが改札口に直接つながる場合、跨線橋を渡る場合、地下通路を通る場合',()=>{
 assert.deepEqual(plan('中津川','駅の東側','１番ホーム').map(p=>p.floor),['地上'])
 assert.deepEqual(plan('中津川','駅の東側','2番').map(p=>p.floor),['地上','橋上','地上'])
 assert.deepEqual(plan('金谷','駅の西側','3番').map(p=>p.floor),['地上','地下','地上'])
 assert.deepEqual(plan('裾野','東口').map(p=>p.floor),['地上'])
 assert.deepEqual(plan('裾野','西口').map(p=>p.floor),['地上','橋上','地上'])
 assert.deepEqual(plan('三島','北口',2,'東海道本線').map(p=>p.floor),['地上','地下','地上'])
 assert.deepEqual(plan('掛川','南口',1,'東海道本線').map(p=>p.floor),['地上','地下','地上'])
})

test('出口と番線で地図の枝を切り替える。推定できない列車や階段を避ける設定は他の案内へ',()=>{
 for(const [exit,turn] of [['桜通口','右'],['太閤通口','左']]){
  const [home,hall]=plan('名古屋',exit,'１１番ホーム','中央本線')
  assert.equal(home.branches.length,0)
  assert.deepEqual(hall.points[0],[235,231])
  assert.equal(hall.title.includes(turn),true)
  assert.equal(hall.end,exit)
 }
 assert.equal(plan('名古屋','太閤通口',14,'東海道新幹線'),undefined)
 assert.equal(plan('大府','西口',undefined,'東海道本線',true),undefined)
 assert.equal(plan('三河安城','北口（在来線）',undefined,'東海道新幹線'),undefined)
 assert.equal(plan('岡崎','東口',88),undefined)
 assert.equal(plan('岡崎','存在しない出口'),undefined)
 assert.equal(plan('大垣','北口')[0].branches.length,2)
 assert.equal(plan('大垣','北口','1・2番ホーム')[0].branches.length,0)
 assert.equal(plan('千種','地下改札口・地下鉄')[0].step,'down')
 assert.equal(plan('千種','改札口')[0].step,'up')
})

test('構内踏切と駅前踏切を区別し、出入口のあるホーム端を確認',()=>{
 const [a]=plan('東成岩','駅の西側'),[b]=plan('尾張森岡','北側の踏切付近')
 assert.match(a.title,/武豊寄り.*構内踏切/)
 assert.doesNotMatch(b.title,/構内踏切/)
 assert.equal(a.tracks.length,3)
 assert.match(plan('波田須','駅の北側')[0].title,/新鹿寄り/)
 assert.match(plan('芝川','駅の東側')[0].title,/稲子寄り.*構内踏切/)
 assert.match(plan('佐久間','駅の北側')[0].title,/図書館/)
})

function audit(p,id){
 const paths=[p.points,...p.branches||[]]
 assert.ok(p.floor&&p.start&&p.end&&p.title,id)
 for(const pts of paths){
  assert.ok(pts.some(([x,y],i)=>i&&Math.hypot(pts[i-1][0]-x,pts[i-1][1]-y)>=36),id+' 矢印')
  for(const [x,y] of pts)assert.ok(x>=0&&x<=340&&y>=0&&y<=p.h,id+' 範囲')
 }
 for(const [x,y,w,h] of p.areas)assert.ok(x>=0&&y>=0&&x+w<=340&&y+h<=p.h,id+' 床')
 for(const [x,y,m] of p.marks){
  assert.ok(!p.marks.some(([a,b,n])=>n!==m&&Math.abs(a-x)<23&&Math.abs(b-y)<23),id+' '+m)
 }
 for(const [x,y,t,b=13] of p.labels){
  const half=t.length*b/2,tag=id+' '+t
  assert.ok(x>=half-2&&x+half<=342&&y>=b/2&&y+b/2<=p.h,tag)
  for(const [a,f] of p.marks)assert.ok(Math.abs(a-x)>=half+13||Math.abs(f-y)>=b/2+13,tag)
  for(const [a,f,q] of p.labels)
   if(q!==t)assert.ok(Math.abs(a-x)>=half+q.length*6.5+3||Math.abs(f-y)>=b+3,tag+' '+q)
  for(const pts of paths)for(let i=1;i<pts.length;i++){
   const [a,c]=pts[i-1],[d,e]=pts[i]
   for(let j=0;j<=100;j++)
    assert.ok(Math.abs(a+(d-a)*j/100-x)>=half+6||Math.abs(c+(e-c)*j/100-y)>=b/2+6,tag+' 経路線')
  }
 }
}

test('JR全駅の改札・出入口・番線ごとに、線・凡例・アイコンの重なりを検査',t=>{
 const stations=new Set(),routes=new Set()
 for(const {operator,name,gates,exits} of rail.stations){
  if(operator!=='JR')continue
  for(const origin of [...exits,...gates])for(const arrivalPlatform of [undefined,1,2,3,4,5,6,7,8,10,11,12,13]){
   const cards=plan(name,origin.name,arrivalPlatform)
   if(!cards)continue
   stations.add(name)
   routes.add(name+'/'+origin.name)
   for(const p of cards)audit(p,[name,origin.name,arrivalPlatform,p.floor].join('/'))
  }
 }
 assert.ok(stations.size>=164)
 assert.ok(routes.size>=238)
 t.diagnostic(stations.size+'駅、'+routes.size+'改札・出入口の全カードを検査')
})

test('JRの18駅で跨線橋・地下道を通る場合だけ該当階を置換する',()=>{
 const names='乙川 西小坂井 永和 弥富 関 加太 新堂 佐那具 島ヶ原 小坂井 牛久保 三河一宮 小泉 長森 二見浦 下庄 滝原 宇佐美'.split(' ')
 let count=0
 for(const name of names){
  const st=rail.stations.find(s=>s.name===name&&s.operator==='JR')
  const ride={op:'JR',to:{name}}
  for(const origin of st.exits){
   const info={origin,label:origin.name}
   const before=railRoutes(ride,info,rail).flatMap(r=>sequence(r.via,r.note))
   const after=jrCrossings(before,ride,info,false)
   assert.equal(after.length,before.length)
   assert.equal(jrCrossings(before,ride,info,true),before)
   assert.equal(jrCrossings(before,{...ride,op:'名鉄'},info,false),before)
   const drawn=after.filter((p,i)=>p!==before[i])
   assert.equal(drawn.length,1,name)
   const [p]=drawn
   assert.equal(p.floor,name==='二見浦'?'地下':'橋上')
   assert.equal(p.step,name==='二見浦'?'up':'down')
   assert.equal(p.sequence,undefined)
   audit(p,name)
   if(name==='長森'||name==='新堂'){
    const toTop=p.points.at(-1)[1]<p.points[0][1]
    assert.equal(toTop,origin.name.includes('北'),name)
   }
   if(name==='西小坂井'){
    assert.equal(p.branches.length,1)
    const platform2=jrCrossings(before,{...ride,arrivalPlatform:'2番'},info,false)
    assert.equal(platform2.find(q=>q.floor==='橋上').branches.length,0)
   }
   count++
  }
 }
 assert.equal(count,20)
 const [bridge]=sequence([['地上','ホーム'],['橋上','跨線橋'],['地上','駅舎']]).slice(1)
 assert.equal(jrCrossings([bridge],{op:'JR',to:{name:'飛騨古川'}},{},false)[0],bridge)
})
