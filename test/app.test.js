import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('貼り付け許可・手動欄・修正・保存対象・再表示・従来の家・地下街',async t=>{
 const ids={},store=new Map(),requests=[]
 class Element{
  children=[]
  value=''
  textContent=''
  set id(v){ids[v]=this}
  get firstChild(){return this.children[0]}
  get text(){return this.textContent+this.children.map(c=>c.text).join('')}
  append(...items){this.children.push(...items)}
  add(item){this.append(item)}
  replaceChildren(...items){this.children=items}
  setAttribute(k,v){this[k]=v}
  focus(){}
  scrollIntoView(){}
  click(){return this.onclick()}
 }
 const $=id=>ids[id]??=new Element()
 let reads=0
 const mall=JSON.parse(fs.readFileSync('data/underground.json'))
 const home=mall.landmarks.find(g=>g.name.includes('三越'))
 const point={name:'テスト地点',...mall.nodes['出口サカエチカS6b']}
 store.set('nagoya-fav',JSON.stringify([{home:true,place:home},{place:point}]))
 for(const [name,value] of Object.entries({
  navigator:{userAgent:'Windows',clipboard:{async readText(){reads++;throw Error()}}},
  document:{createElement:()=>new Element(),getElementById:$},
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
  Option:class extends Element{constructor(text,value){super();this.textContent=text;this.value=value}},
  fetch:async url=>{
   requests.push(url)
   if(url.startsWith('https://routes.'))return {ok:true,json:async()=>[4,2,1,3,0].map(originIndex=>({
    originIndex,destinationIndex:0,status:{},condition:'ROUTE_EXISTS',distanceMeters:55,duration:originIndex===3?'40s':'80s'
   }))}
   return {ok:true,json:async()=>JSON.parse(fs.readFileSync(url))}
  }
 })){
  const old=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{value,configurable:true})
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
 }
 await import('../js/app.js?first')
 assert.equal(reads,0)
 await $('paste').click()
 assert.equal(reads,1)
 assert.equal($('manualPaste').hidden,false)
 $('source').value='名古屋 11:00 2番線 →東山線→ 栄 11:05 https://example.com/private'
 $('read').click()
 assert.equal($('source').value,'')
 assert.match($('result').text,/行きたい場所を入れると/)
 for(const q of ['5','5番出口','５番出口']){
  $('goal').value=q
  $('goal').oninput({})
  assert.equal($('suggestions').firstChild.text,'栄駅 5番出口')
  await $('suggestions').firstChild.click()
  assert.match($('result').text,/1番ドア.*5番出口に通じる東改札口/)
 }
 $('goal').value='99番出口'
 $('goal').oninput({})
 assert.doesNotMatch($('suggestions').text,/99番出口/)
 $('goal').value='9'
 $('goal').oninput({})
 assert.equal($('suggestions').firstChild.text,'栄駅 9番出口')
 $('goal').value='0'
 $('goal').oninput({})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal($('notice').text,'お店やビルの検索はまだ使えません。近くの駅名や出口番号でも調べられます。')
 await $('favorites').firstChild.firstChild.click()
 assert.match($('result').text,/外に出ず/)
 assert.match($('result').text,/番ドア/)
 assert(!requests.some(url=>!url.startsWith('./data/')))
 assert.doesNotMatch(store.get('nagoya-last'),/11:|番線|private|東山線/)
 await import('../js/app.js?second')
 assert.equal(reads,1)
 assert.equal($('station1').value,'栄')
 assert.match($('goal').value,/三越/)
 $('clear').click()
 function enter(i,name){
  const input=$('station'+i)
  input.value=name
  input.oninput()
  $('order').children[i*2].children[2].firstChild.click()
 }
 enter(0,'藤が丘')
 enter(1,'大須観音')
 assert.match($('line0').text,/伏見/)
 $('line0').children.find(b=>b.text.includes('伏見')).click()
 assert.equal($('station1').value,'伏見')
 assert.match($('result').text,/鶴舞線への乗りかえ/)
 $('source').value='名古屋→架空線→金山'
 $('read').click()
 assert.match($('result').text,/架空線/)
 assert.doesNotMatch($('result').text,/ドア|まん中/)
 $('source').value='名古屋 11:00 →東山線→ 栄 11:05'
 $('read').click()
 const goal=$('favorites').children[1].firstChild
 await goal.click()
 const result=$('result')
 const all=e=>[e,...e.children.flatMap(all)]
 const find=text=>all(result).find(e=>e.textContent===text)
 const frame=()=>all(result).find(e=>e.src)
 assert(find('直線で近い出口です'))
 assert(!find('歩く道を地図で見る'))
 assert.match(result.firstChild.text,/18番ドア/)
 store.set('nagoya-places-key','dummy')
 await goal.click()
 $('go').click()
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.firstChild.text,/7番ドア.*中改札口/)
 assert(find('サカエチカ S5出口'))
 assert.match(result.text,/サカエチカのS5出口.*から外へ出る/)
 assert(!frame())
 find('歩く道を地図で見る').click()
 assert.equal(frame().referrerpolicy,'strict-origin-when-cross-origin')
 assert.match(frame().title,/S5出口/)
 const origin=()=>new URL(frame().src).searchParams.get('origin')
 const s5=mall.nodes['出口サカエチカ東西S5']
 assert.equal(origin(),s5.lat+','+s5.lon)
 find('サカエチカ S6b出口').click()
 assert.match(result.firstChild.text,/18番ドア.*西改札口/)
 assert.match(result.text,/サカエチカのS6b出口.*から外へ出る/)
 assert.equal(origin(),point.lat+','+point.lon)
 find('3番出口').click()
 assert.match(result.firstChild.text,/7番ドア.*3番出口に通じる中改札口/)
 assert(find('駅の3番出口から外へ出る'))
 assert.equal(origin(),'35.17021,136.90799')
 assert.equal(requests.filter(u=>u.startsWith('https:')).length,1)
 $('source').value='名古屋→東山線→伏見'
 $('read').click()
 assert.equal($('goal').value,point.name)
 assert.match($('line0').text,/方面/)
 enter(1,'栄')
 assert.equal($('goal').value,point.name)
 enter(1,'藤が丘')
 assert.equal($('goal').value,'')
 assert.match(result.text,/行きたい場所を入れると/)
 enter(1,'栄')
 await goal.click()
 $('source').value='名古屋→東山線→架空駅'
 $('read').click()
 assert.equal($('goal').value,'')
 await goal.click()
 $('source').value=fs.readFileSync('test/fixtures/navitime.txt','utf8')
 $('read').click()
 assert.equal($('goal').value,'')
 assert.equal(JSON.parse(store.get('nagoya-last')).destination,undefined)
 assert.match(result.text,/行きたい場所を入れると/)
 assert.match($('order').text,/河和行/)
 assert.doesNotMatch($('line0').text,/方面/)
 await goal.click()
 assert.match(result.text,/特急 河和行.*特別車は別料金です.*おおよそ・南改札口へ出るなら 前より\n北改札口へ出るなら 後ろより.*太田川で降りる.*この駅の出口はまだ分かりません/)
 assert.doesNotMatch(result.text,/番ドア|番出口|まん中/)
 assert(!frame())
 find('歩く道を地図で見る').click()
 assert.equal(origin(),'35.02022,136.8925')
 $('goal').value='5'
 $('goal').oninput({})
 assert.doesNotMatch($('suggestions').text,/番出口/)
})
