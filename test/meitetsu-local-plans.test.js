import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {meitetsuLocalPlans as plan} from '../js/meitetsu-local-plans.js'

function check(plans,station){
 for(const [i,p] of plans.entries()){
  const msg=station+' '+p.floor+' '+p.start
  if(i&&!p.alternative)assert.equal(plans[i-1].end,p.start,msg)
  const texts=p.labels.map(([x,y,s,z=13])=>[x,y,[...s].reduce((w,c)=>w+z*(c.charCodeAt(0)<128?.55:1),0)/2,z/2,s])
  const all=[...texts,...p.marks.map(([x,y,k])=>[x,y,11,11,k])]
  for(const [j,[x,y,w,h,s]] of all.entries()){
   assert(x-w>=0&&x+w<=340&&y-h>=0&&y+h<=p.h,msg+' 枠外 '+s)
   for(const [u,v,a,b,t] of all.slice(j+1))
    assert(Math.abs(x-u)>=a+w||Math.abs(y-v)>=b+h,msg+' 重複 '+s+' '+t)
  }
  for(const pts of [p.points,...(p.branches||[])]){
   for(let j=1;j<pts.length;j++){
    const [x,y]=pts[j-1],[a,b]=pts[j]
    for(let k=0;k<=40;k++){
     const u=x+(a-x)*k/40,v=y+(b-y)*k/40
     assert((p.corridors||[]).includes(pts)||p.areas?.some(([l,t,w,h,s])=>s!=='room'&&u>=l&&u<=l+w&&v>=t&&v<=t+h),msg+' 通路外')
     for(const [cx,cy,dx,dy,s] of texts)assert(Math.abs(u-cx)>=dx+4||Math.abs(v-cy)>=dy+4,msg+' 線重複 '+s)
    }
   }
  }
 }
}

const get=(name,previous,exit,platform,lift=false)=>{
 const st=rail.stations.find(v=>v.operator==='名鉄'&&v.name===name)
 const origin=[...st.exits,...st.gates].find(e=>e.name===exit)
 assert(origin,name+' '+exit)
 return plan({op:'名鉄',to:st,previous,arrivalPlatform:platform},{origin},lift,undefined,rail)
}

test('名鉄の地上駅と乗換通路を実際の前駅・出口・到着番線で検査',()=>{
 const covered=new Set()
 for(const order of Object.values(data.positions.lines.名鉄)){
  for(const [j,name] of order.entries()){
   const to=rail.stations.find(v=>v.operator==='名鉄'&&v.name===name)
   for(const previous of [order[j-1],order[j+1]].filter(Boolean)){
    for(const origin of to.exits.length?to.exits:to.gates){
     for(const arrivalPlatform of [undefined,'1番ホーム','2番線','3番のりば','1・2番ホーム','2・3番線']){
      const plans=plan({op:'名鉄',to,previous,arrivalPlatform},{origin},false,undefined,rail)
      if(!plans)continue
      covered.add(name)
      check(plans,name)
     }
    }
   }
  }
 }
 assert(covered.size>=59,[...covered].join('、'))
})


test('同じ駅でも方面・乗り場で別の改札へ。逆側や未収録番線なら適用しない',()=>{
 assert.equal(get('笠松','岐南','駅の出入口')[0].end,'東改札口')
 assert.equal(get('笠松','西笠松','駅の出入口')[0].end,'中央改札口')
 assert.equal(get('笠松','岐南','駅の出入口','１番線'),undefined)
 assert.equal(get('甚目寺','七宝','南側の出入口'),undefined)
 assert.equal(get('木津用水','犬山口','駅北側の道'),undefined)
 assert.equal(get('岩倉','石仏','西出口','5番線'),undefined)
 assert.equal(get('新安城','北安城','駅北側の道').filter(p=>p.alternative).length,2)
 assert.equal(get('新鵜沼','犬山遊園','駅前広場').filter(p=>p.alternative).length,3)
})

test('階段・構内踏切・地下通路の分岐を確認',()=>{
 const walk=get('加木屋中ノ池','南加木屋','駅前の道')
 assert.deepEqual(walk.map(p=>p.floor),['ホーム階','上階'])
 assert.match(get('加木屋中ノ池','南加木屋','駅前の道',undefined,true)[0].title,/エレベーター/)
 assert.equal(get('加木屋中ノ池','南加木屋','駅前の道',undefined,true).length,1)
 assert.equal(get('岩倉','石仏','東出口',undefined,true),undefined)
 assert.match(get('丸渕','上丸渕','駅前の道',undefined,true)[0].hint,/スロープ/)
 assert.match(get('萩原','二子','駅の出入口')[0].title,/踏切/)
 assert.doesNotMatch(get('萩原','玉野','駅の出入口')[0].title,/踏切/)
 assert.match(get('竹村','土橋','駅前の道')[0].hint,/右/)
 assert.equal(get('顔戸','明智','駅前の道')[0].marks.length,2)
 for(const exit of ['北出口','西出口','中出口','東出口']){
  const [deck,p]=get('岩倉','石仏',exit)
  assert.equal(deck.end,p.start)
  assert.equal(deck.floor,'1F')
  assert.equal(p.end,exit)
  assert.equal(p.corridors.length,4)
  assert(!p.afterGate)
  assert.equal(p.floor,'B1')
 }
 assert.deepEqual(get('赤池','日進','2番出口').map(p=>p.floor),['B2','B1','B1','地下通路'])
 assert.equal(get('上飯田','味鋺','1番出口')[0].floor,'B1')
})

test('EV指定時に上下移動の設備と経路が混在しない',()=>{
 for(const [name,from,exit] of [
  ['山王','金山','駅の出入口'],['栄生','名鉄名古屋','駅の出入口'],
  ['梅坪','豊田市','駅前広場'],['中小田井','下小田井','駅の出入口'],
  ['桜井','堀内公園','駅前広場'],['高横須賀','太田川','東側の出入口'],
  ['豊田本町','神宮前','西側の出入口'],['りんくう常滑','常滑','北口']
 ]){
  const plans=get(name,from,exit,undefined,true)
  check(plans,name)
  assert(plans[0].marks.some(m=>m[2]==='lift'))
  for(const p of plans)for(const [x,y,type] of p.marks){
   if(type==='stairs')assert(!p.points.some(([a,b])=>a===x&&b===y))
  }
 }
})

test('東大手は1番だけ線路の下へ。階段昇降機と地上行きEVを混同しない',()=>{
 const a=get('東大手','栄町','北側の出入口','1番線')
 assert.deepEqual(a.map(p=>p.floor),['B1','B2','B1'])
 assert.match(a[0].hint,/階段昇降機/)
 assert.equal(a.at(-1).end,'北口')
 assert.equal(get('東大手','清水','南側の出入口','2番線').length,1)
 assert.equal(get('東大手','清水','南側の出入口','1番線'),undefined)
})

test('高架駅の向き、ホーム別の階段、EVと改札を照合',()=>{
 for(const [n,prev,exit] of [
  ['尼ケ坂','森下','南側の出入口'],['柴田','名和','西口'],['朝倉','寺本','東口'],
  ['味岡','小牧原','駅前広場'],['矢作橋','岡崎公園前','駅北側の道'],
  ['道徳','豊田本町','駅の出入口'],['新瀬戸','水野','駅北側の広場'],['国府宮','奥田','駅の出入口']
 ]){
  const p=get(n,prev,exit,undefined,true)
  check(p,n)
  assert(p[0].marks.some(m=>m[2]==='lift'))
 }
 assert.equal(get('矢作橋','宇頭','駅南側の道',undefined,true),undefined)
 assert.equal(get('尾張横須賀','寺本','西口')[0].floor,'2F')
 assert.equal(get('道徳','大江','駅の出入口')[0].points.at(-1)[0],96)
})

test('改札の内外で設備が異なる駅は、出入口とホームごとに確認',()=>{
 for(const [name,a,b,exits] of [
  ['三郷','尾張旭','水野',['駅前の道']],
  ['寺本','尾張横須賀','朝倉',['北側の出入口','南側の出入口']],
  ['鳴海','左京山','本星崎',['南側の出入口','西口']],
  ['前後','豊明','中京競馬場前',['南側の出入口']]
 ]){
  for(const prev of [a,b])for(const exit of exits)for(const lift of [false,true]){
   const cards=get(name,prev,exit,undefined,lift)
   check(cards,name)
   const p=cards[0],last=p.points.at(-1)
   const target=p.marks.find(([x,y])=>last[0]===x&&last[1]===y)?.[2]
   if(name==='三郷'){
    if(lift)assert.match(p.caution,/北改札口は階段のみ/)
    assert.match(p.hint,prev===a?/東改札口/:/南改札口/)
   }else assert.equal(target,lift||name==='寺本'&&exit.startsWith('南')?'lift':'stairs')
  }
 }
 assert.equal(get('前後','豊明','北側の出入口'),undefined)
 assert.equal(get('鳴海','本星崎','西口','1番線'),undefined)
 const [deck,pass]=get('印場','旭前','北側の出入口')
 assert.equal(deck.end,pass.start)
 assert.match(pass.title,/左の北側出口/)
 assert.match(pass.hint,/EVは南口側/)
})

test('連絡通路・築港線中間改札・構内踏切を取り違えない',()=>{
 assert.deepEqual(get('名鉄岐阜','加納','各務原線側の駅前',undefined,true).map(p=>p.floor),['2F','1F'])
 assert.equal(get('名鉄岐阜','田神','名古屋本線側の駅前').at(-1).end,'中央改札口')
 assert.equal(get('大江','東名古屋港','駅の出入口','1番線'),undefined)
 assert.match(get('吉良吉田','上横須賀','駅前の道','4番線')[0].title,/構内踏切/)
 assert.match(get('黒笹','三好ヶ丘','駅前広場')[0].title,/西側/)
})
