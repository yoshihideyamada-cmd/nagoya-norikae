import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {shortcutURL,takeShare} from '../js/shortcut.js'

test('ショートカットのリンクは iCloud の指定パスに限定',()=>{
 const valid='https://www.icloud.com/shortcuts/abc'
 assert.equal(shortcutURL(valid),valid)
 for(const url of ['',null,{},valid.replace('https','http'),valid.replace('.com','.com.example'),
  valid.replace('.com','.com@evil.example'),valid.replace('shortcuts/','shortcuts2/'),valid+'/../../other']){
  assert.equal(shortcutURL(url),undefined)
 }
})

test('日時・出発地・目的地の質問と進行表示を同じ順で並べる',()=>{
 const html=fs.readFileSync('index.html','utf8')
 assert.doesNotMatch(html,/railOnly|連携なしで検索|このアプリで検索/)
 const when=html.match(/<select id="searchWhen">([\s\S]*?)<\/select>/)[1]
 assert.deepEqual([...when.matchAll(/<option value="(\w+)">([^<]+)<\/option>/g)].map(m=>m.slice(1)),[
  ['now','今すぐ出発'],['departure','日時指定で出発'],['arrival','日時指定で到着'],['last','終電・終バス'],['first','始発']
 ])
 const labels=[...html.matchAll(/<h2 class="question"><span>(\d)<\/span><label id="\w+" for="(\w+)">([^<]+)<\/label>/g)]
 assert.deepEqual(labels.map(m=>m.slice(1)),[
  ['1','searchWhen','いつ出発？'],['2','from','どこから乗る？'],['3','goal','どこへ行く？']
 ])
 const bar=html.match(/<div id="steps"[^>]*>([\s\S]*?)<\/div>/)[1]
 assert.deepEqual([...bar.matchAll(/<span id="(\w+)">([^<]+)<\/span>/g)].map(m=>m.slice(1)),[
  ['stepTime','日時'],['stepFrom','出発地'],['stepGoal','目的地'],['stepRoutes','経路'],['stepGuide','案内']
 ])
})

test('貼り付けの通知と案内の下にある行き先欄',()=>{
 const html=fs.readFileSync('index.html','utf8')
 assert.match(html,/id="goal"[^>]*enterkeyhint="search"/)
 assert.match(html,/id="status" role="status"[\s\S]*id="result"[\s\S]*id="afterTrip"/)
})

test('貼り付け許可・手動欄・修正・保存対象・再表示・従来の家・地下街',async t=>{
 const ids={},store=new Map(),requests=[]
 const events={},location=new URL('https://example.org/nagoya/'),base=location.href
 const state={nagoyaMigrated:true}
 let shortcut='',offline=false,noBus=false
 const queries=[]
 const busQueries=[]
 let busDetail
 const fire=(input,type,props={})=>input.dispatchEvent(Object.assign(new Event(type),props))
 class Element extends EventTarget{
  style={}
  prepend(...items){this.children.unshift(...items)}
  children=[]
  value=''
  textContent=''
  set id(v){ids[v]=this}
  get firstChild(){return this.children[0]}
  get text(){return this.textContent+this.children.map(c=>c.text).join('')}
  append(...items){this.children.push(...items)}
  add(item){this.append(item)}
  replaceChildren(...items){this.children=items}
  setAttribute(k,v){if(k==='d')assert(v);this[k]=v}
  querySelector(){return new Element()}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){}
  select(){this.selected=true}
  setSelectionRange(a,b){this.range=[a,b]}
  scrollIntoView(options){this.scrolled=options}
  removeAttribute(k){delete this[k]}
  click(){return this.onclick()}
 }
 const $=id=>ids[id]??=new Element()
 let reads=0,locations=0,scroll,reloads=0
 location.reload=()=>reloads++
 const railExits={stations:[]}
 const guide=JSON.parse(fs.readFileSync('data/station-guide.json'))
 let railTimes
 const directions=[]
 const mall=JSON.parse(fs.readFileSync('data/underground.json'))
 const home=mall.landmarks.find(g=>g.name.includes('三越'))
 const point={name:'テスト地点',...mall.nodes['出口サカエチカS6b']}
 store.set('nagoya-fav',JSON.stringify([{home:true,place:home},{place:home},{place:point}]))
 for(const [name,value] of Object.entries({
  location,window:{scrollTo(...args){scroll=args},addEventListener(name,fn){events[name]=fn}},
  history:{state,replaceState(s,title,url){assert.equal(s,state);location.href=url}},
  navigator:{userAgent:'Windows',geolocation:{getCurrentPosition(ok,fail){
   locations++
   if(locations===1)fail()
   else ok({coords:{latitude:35.17012345,longitude:136.88012345}})
  }},clipboard:{async readText(){reads++;throw Error()}}},
  document:{visibilityState:'visible',addEventListener(name,fn){events[name]=fn},createElementNS:()=>new Element(),createElement:()=>new Element(),getElementById:$},
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
  Option:class extends Element{constructor(text,value){super();this.textContent=text;this.value=value}},
  fetch:async (url,options)=>{
   requests.push(url)
   if(noBus&&url==='./data/bus-stops.json')throw Error()
   if(url.endsWith(':computeRoutes'))return new Promise(resolve=>directions.push({
    body:JSON.parse(options.body),reply:data=>resolve({ok:true,json:async()=>data})
   }))
   if(url.endsWith(':autocomplete')){
    const {input}=JSON.parse(options.body)
    queries.push(input)
    if(input==='秘密の町三丁目1-2')return {ok:true,json:async()=>({suggestions:[]})}
   }
   if(url.endsWith(':autocomplete'))return {ok:true,json:async()=>({suggestions:[{placePrediction:{
    placeId:'mock',structuredFormat:{mainText:{text:'秘密の住所'}}
   }}]})}
   if(offline&&url.startsWith('https://places.'))throw Error()
   if(url.endsWith(':searchNearby'))return new Promise(resolve=>busQueries.push(places=>resolve({ok:true,json:async()=>({places})})))
   if(url.includes('/places/fakeBus?'))return {ok:true,json:async()=>busDetail}
   if(url==='./data/rail-exits.json')return {json:async()=>railExits}
   if(url==='./data/station-guide.json')return {json:async()=>guide}
   if(url==='./data/shortcut.json')return {json:async()=>({url:shortcut})}
   if(url.startsWith('https://places.googleapis.com/v1/places/mock?'))return {
    ok:true,json:async()=>({location:{latitude:point.lat,longitude:point.lon}})
   }
   if(url.startsWith('https://routes.')&&railTimes)return {ok:true,json:async()=>railTimes.map((duration,originIndex)=>({
    originIndex,destinationIndex:0,status:{},condition:'ROUTE_EXISTS',distanceMeters:180,duration
   }))}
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
 const progress=['stepTime','stepFrom','stepGoal','stepRoutes','stepGuide']
 function checkProgress(current){
  assert.deepEqual(progress.filter(id=>$(id)['aria-current']==='step'),[current])
  progress.forEach((id,i)=>assert.equal($(id)['data-stop'],i<progress.indexOf(current)?'✓':String(i+1)))
 }
 checkProgress('stepTime')
 assert.equal($('searchWhen').value,'now')
 for(const mode of ['departure','arrival','first','last','now']){
  $('searchWhen').value=mode
  $('searchWhen').onchange()
  assert.equal($('whenTitle').textContent,mode==='arrival'?'いつ到着？':'いつ出発？')
  assert.equal($('searchClock').hidden,mode==='now')
  assert.equal($('timeBox').hidden,!['departure','arrival'].includes(mode))
 }
 fire($('boarding'),'focusin')
 checkProgress('stepFrom')
 fire($('searchOptions'),'focusin')
 checkProgress('stepTime')
 fire($('boarding'),'click')
 checkProgress('stepFrom')
 assert.equal($('boarding').hidden,false)
 assert.equal($('guideActions').hidden,true)
 assert.equal($('beforeTrip').hidden,true)
 function restart(canUndo){
  scroll=undefined
  $('restart').click()
  assert.deepEqual(scroll,[0,0])
  assert.equal($('goal').value,'')
  assert.equal($('search').hidden,false)
  assert.equal($('editor').hidden,false)
  for(const id of ['segment','summary','result'])assert.equal($(id).hidden,true,id)
  assert.equal($('undo').hidden,!canUndo)
  assert.equal(JSON.parse(store.get('nagoya-last')),null)
 }
 restart(false)
 checkProgress('stepTime')
 $('goal').value='名古'
 fire($('goal'),'input')
 restart(true)
 $('undo').click()
 assert.equal($('goal').value,'名古')
 restart(true)
 $('goal').value='栄'
 fire($('goal'),'input')
 assert.equal($('undo').hidden,true)
 restart(true)
 assert.equal($('shortcut').children.length,0)
 assert.equal($('search').hidden,false)
 for(const id of ['segment','navitime','summary','result'])assert.equal($(id).hidden,true,id)
 $('plus').click()
 assert.equal($('manage').open,true)
 $('manage').close()
 assert.equal(reads,0)
 await $('paste').click()
 assert.equal($('undo').hidden,true)
 assert.equal(reads,1)
 assert.match($('status').text,/許可.*長押し/)
 assert.equal($('manualPaste').hidden,false)
 $('source').value='名古屋 11:00 2番線 →東山線→ 栄 11:05 https://example.com/private'
 $('read').click()
 assert.equal($('source').value,'')
 assert.match($('result').text,/行き先を選ぶと決まります/)
 for(const q of ['5','5番出口','５番出口']){
  $('goal').value=q
  fire($('goal'),'input')
  assert.equal($('suggestions').firstChild.text,'栄駅 5番出口')
  await $('suggestions').firstChild.click()
  assert.match($('result').text,/1番ドア.*栄で降りる.*東改札口を出る.*5番出口から外へ/)
 }
 $('goal').value='99番出口'
 fire($('goal'),'input')
 assert.doesNotMatch($('suggestions').text,/99番出口/)
 $('goal').value='9'
 fire($('goal'),'input')
 assert.equal($('suggestions').firstChild.text,'栄駅 9番出口')
 $('goal').value='0'
 fire($('goal'),'input')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal($('searchStatus').text,'見つかりません。別の言葉で探してください')
 await $('favorites').firstChild.firstChild.click()
 assert.match($('result').text,/外に出ず/)
 assert.match($('result').text,/番ドア/)
 assert(!requests.some(url=>!url.startsWith('./data/')))
 assert.doesNotMatch(store.get('nagoya-last'),/11:|番線|private|東山線/)
 const previousGuide=store.get('nagoya-last')
 restart(true)
 $('undo').click()
 assert.equal(reloads,1)
 assert.equal(store.get('nagoya-last'),previousGuide)
 // 保存した経路には到着時刻がないので、地下街が営業している時刻に復元する。
 const daytime=new Date()
 daytime.setUTCHours(2,0,0,0)
 t.mock.timers.enable({apis:['Date'],now:daytime})
 await import('../js/app.js?second')
 t.mock.timers.reset()
 assert.equal($('result').hidden,false)
 assert.match($('result').text,/東山線.*名古屋駅で乗る.*番ドア.*栄で降りる.*外に出ず/)
 assert.equal(reads,1)
 assert.equal($('station1').value,'栄')
 assert.match($('goal').value,/三越/)
 $('clear').click()
 assert.equal($('goalHistory').hidden,false)
 assert.match($('recentGoals').firstChild.text,/三越/)
 await $('recentGoals').children.find(b=>b.text.includes('5番出口')).click()
 assert.equal($('to').value,'栄')
 assert.equal($('goal').value,'栄駅 5番出口')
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
 assert.match($('result').text,/鶴舞線への階段の近く/)
 $('source').value='栄→東山線→名古屋 7番出口'
 const south=guide.platforms.H08.gates.find(g=>g.name==='南改札口')
 const out=south.out
 delete south.out
 $('read').click()
 assert.match($('result').text,/高畑.*前から6両目18番ドア.*名古屋で降りるホームを、電車の後ろの方向へ進む.*南改札口 → 7番出口.*7番の表示を右へ.*南改札口を出る/)
 south.out=out
 $('source').value='栄→東山線→名古屋 7番出口'
 $('read').click()
 assert.match($('result').text,/名古屋で降りる降りたら右へ電車の後ろのほうへ、ホームの端まで歩く。階段を上がる.*南改札口を出る/)
 assert.doesNotMatch($('result').text,/ホームを、/)
 $('source').value='栄→東山線→名古屋→桜通線→太閤通'
 $('read').click()
 assert.match($('result').text,/桜通線への階段の近く.*名古屋で乗り換え東山線→桜通線.*①階段で中改札口の階へ.*③続けて階段で、桜通線のホームへ④桜通線 太閤通方面に乗る改札は出ません駅の案内板も見てください桜通線/)
 assert.doesNotMatch($('result').firstChild.text,/降りたら|ホームの端まで歩く/)
 $('source').value='栄→東山線→名古屋→名鉄名古屋本線→名鉄岐阜'
 $('read').click()
 assert.match($('result').text,/前から6両目18番ドア.*南改札口の近く.*後ろの方向へ進む名古屋で乗り換え東山線→名鉄線.*①南改札口を出る②南改札南口を出て「名鉄線」の案内へ。出口専用の階段は通り過ぎる③名鉄名古屋駅の中央改札口に入り.*名鉄 名古屋本線/)
 const readRoute=text=>{
  $('source').value=text
  $('read').click()
  return $('result').text
 }
 assert.match(readRoute('栄→名城線左回り→金山 4番出口'),/南改札口を出る.*T字路で左へ.*左折したあとの通路.*4番出口の階段を上がる.*右へ曲がった先の階段.*4番出口から外へ/)
 const closedExit=guide.exits.上前津['8']
 const savedClose={...closedExit}
 Object.assign(closedExit,{open:'01:00',close:'01:01',closedDates:['2000-01-01','2099-01-01']})
 const alternative=readRoute('金山→名城線右回り→上前津 8番出口')
 assert.match(alternative,/8番出口は閉まって/)
 assert.match(alternative,/改札口を出る.*駅の(?!8番)\d+番出口から外へ/)
 guide.exits.上前津['8']=savedClose
 assert.match(readRoute('金山→名城線右回り→矢場町 4番出口'),/南改札口を出る.*「4番出口」の左へ.*左に曲がる手前.*左折したあとの通路.*4番出口から外へ/)
 assert.match(readRoute('伏見→東山線→栄 8番出口'),/西改札口を出る.*「1・2・7・8出口」の表示.*西改札から出口側へ向いた通路/)
 assert.match(readRoute('名古屋→東山線→伏見 8番出口'),/15番ドア.*降りたら左へ電車の後ろのほう。階段で向かいのホームへ渡り、エスカレーターか階段を上がる.*中改札口を出る/)
 assert.match(readRoute('星ヶ丘→東山線→一社 2番出口'),/正面の通路へ階段を下りて線路の下をくぐり、向かい側で南改札口へ上がる/)
 assert.match(readRoute('栄→名城線右回り→久屋大通 3A番出口'),/6番ドア.*名城線2番ホーム → 中央北寄り階段.*約14m先を右へ。約3m先でもう一度右へ.*階段でB1へ上がる.*南改札口を出る/)
 assert.match(readRoute('金山→名城線左回り→自由ヶ丘'),/前から2両目5番ドア.*降りたら左へすぐ近くのエスカレーターか階段を、電車の後ろのほうへ上がる/)
 // 行き先未指定時は南改札に固定せず、実際の到着時刻に開いている地下街出口も選べる。
 const stationOnly=readRoute('17:44 発 金山 名古屋市営名城線右回り 栄,大曽根方面 4番ホーム 4番ホームに到着 左側のドアが開きます 17:51 着 栄')
 assert.match(stationOnly,/行き先を選ぶと決まります.*出口を選んで構内の経路を確認/)
 const picker=$('result').firstChild.children.find(e=>e.className==='mallChoices')
 const cp='セントラルパーク 10A出口'
 assert(picker.children.some(e=>e.value===cp))
 picker.value=cp
 picker.onchange()
 assert.equal($('guideActions').hidden,false)
 $('shareRoute').click()
 assert.equal($('shareSheet').open,true)
 assert.match($('shareDraft').value,/17:44 金山 発[\s\S]*名城線 右回り[\s\S]*17:51 栄 着[\s\S]*セントラルパーク 10A出口/)
 const lineText=()=>new URL($('openLine').href).searchParams.get('text')
 const fromLine=new URL(lineText().split('\n').at(-1))
 assert.ok(lineText().startsWith($('shareDraft').value+'\n\n'))
 assert.match(lineText(),/https:\/\/example.org\/nagoya\/#r=1\./)
 $('includeLink').checked=false
 $('includeLink').onchange()
 assert.equal(lineText(),$('shareDraft').value)
 $('shareSheet').close()
 $('shareSheet').onclose()
 assert.equal($('openLine').href,undefined)
 assert.equal($('shareDraft').value,'')
 assert.match($('result').text,/前から1両目1番ドア.*栄で降りる17:51着.*B34番ホーム 1番ドア → 北端階段.*階段でB1へ上がる.*北端階段 → 北改札口.*北改札口を出るB1北改札口 → セントラルパーク 10A出口.*メディアヒロバ.*10A番出口から外へ/)
 assert.doesNotMatch($('result').text,/改札の案内板にしたがって|すぐ近くの階段|行き先を選ぶと決まります/)
 const stationExits=$('result').firstChild.children.find(e=>e.className==='chips floorChoices')
 stationExits.children.find(e=>e.text==='12番出口').click()
 $('shareRoute').click()
 assert.match($('shareDraft').value,/12番出口/)
 assert.doesNotMatch($('shareDraft').value,/10A出口/)
 $('shareSheet').close()
 $('shareSheet').onclose()
 assert.doesNotMatch($('result').text,/北端階段|10A番出口から外へ/)
 assert.match($('result').text,/前から6両目18番ドア.*南改札口を出る.*12番出口から外へ/)
 assert.match(readRoute('金山→名城線右回り→栄 12番出口'),/前から6両目18番ドア.*栄で降りる降りたら左へすぐ近くのエスカレーターか階段を、電車の後ろのほうへ上がる.*南改札口を出る/)
 const kanayama='20:12 発 聚楽園 名鉄常滑・空港線 2・3番ホーム 1・2番ホームに到着 20:28 着 20:34 発 金山(愛知県) 名古屋市営名城線右回り 栄,大曽根方面 4番ホーム 20:43 着 栄'
 assert.match(readRoute(kanayama),/2・3番のりば聚楽園駅で乗る20:12発.*金山で降りる20:28着 ・ 1・2番ホームに到着.*「中央改札口」.*中央改札を出る.*右へ.*北口.*地下1階.*南改札口.*地下2階.*4番のりばから、20:34発 名城線 栄,大曽根方面に乗る.*栄で降りる20:43着/)
 $('lift').checked=true
 assert.match(readRoute(kanayama),/「西改札口」.*エレベーターで1階へ.*西改札を出る.*地下鉄行きエレベーターで地下1階.*南改札口.*エレベーターで地下2階.*4番のりばから/)
 $('lift').checked=false
 assert.match(readRoute('聚楽園→名鉄常滑線→金山→名城線左回り→新瑞橋'),/地下2階.*1番のりばから、名城線 左回り（新瑞橋方面）に乗る/)
 readRoute('08:10 発 金山 名古屋市営名城線右回り 3番ホーム 右側のドアが開きます 時刻表 4駅 08:19 着 栄')
 $('result').firstChild.children.find(e=>e.className==='chips floorChoices').children.find(e=>e.text==='12番出口').click()
 assert.match($('result').text,/右のドアが開きます降りたら右へ/)
 assert.match(readRoute('高岳→桜通線→車道 1番出口'),/改札口を出る.*1番出口から外へ/)
 for(const [dir,door,ev,where] of [['右',10,11,'中央'],['左',1,1,'いちばん前']]){
  const text='名古屋→東山線→栄→名城線'+dir+'回り→大曽根'
  const result=readRoute(text)
  assert(result.includes(door+'番ドアあたり前123456後ろ名城線への階段の近く。電車の'+where),result)
  assert.match(result,/栄で乗り換え東山線→名城線.*①近くの「名城線」の階段を下りる②下りた所が、名城線/)
  assert.equal(result.split('駅の案内板も見てください').length,2)
  $('lift').checked=true
  assert(readRoute(text).includes(ev+'番ドアあたり前123456後ろ名城線へのエレベーターの近く'))
  $('lift').checked=false
 }
 $('lift').checked=true
 assert.match(readRoute('上小田井→鶴舞線→伏見→東山線→栄'),/通常経路です。エレベーターの位置.*①「東山線 藤が丘方面」のエスカレーター.*改札は出ません/)
 $('lift').checked=false
 assert.match(readRoute('上小田井→鶴舞線→丸の内→桜通線→太閤通'),/ホームの前方（電車の進む方向）/)
 assert.match(readRoute('伏見→鶴舞線→丸の内→桜通線→太閤通'),/ホームの後方（進む方向と逆）/)
 for(const [next,gate] of [['東山線→栄','南'],['桜通線→太閤通','東']]){
  for(const walk of ['→徒歩→名古屋','']){
   const result=readRoute('金山→名鉄名古屋本線→名鉄名古屋'+walk+'→'+next)
   assert(result.includes('①北改札を出る')&&result.includes(gate+'改札口に入り'),result)
   assert(!result.includes('徒歩'))
  }
 }
 for(const [trip,q,gate,reason] of [
  ['金山→名鉄名古屋本線→名鉄名古屋','バスセンター','南改札口','中央改札'],
  ['栄→東山線→名古屋','バスセンター','南改札口'],
  ['太閤通→桜通線→名古屋','バスセンター','東改札口'],
  ['金山→JR中央本線→名古屋','バスセンター','広小路口'],
  ['栄→東山線→名古屋','市バス 名古屋','北改札口'],
  ['名古屋→東山線→栄','オアシス21 バス','東改札口']
 ]){
  readRoute(trip)
  $('goal').value=q
  $('findGoal').click()
  await $('suggestions').firstChild.click()
  const result=$('result').text
  assert(result.includes((reason||gate)+'の近く')&&result.includes('①'+gate+'を出る'),result)
  assert.equal(result.split('駅の案内板も見てください').length,2)
  $('clear').click()
 }
 const bus=readRoute('栄→東山線→名古屋→徒歩→名鉄バスセンター 4番のりば→名鉄バス 長島温泉行→長島温泉')
 assert.match(bus,/バス乗り場へ名鉄バスセンター名鉄バスターミナルビル.*①南改札口を出る.*ナナちゃん.*4番のりば.*長島温泉行.*名鉄バス.*長島温泉で降りる/)
 const viaBus=readRoute('▽10:00発【名古屋】\n｜地下鉄東山線\n△10:05着【栄】\n｜徒歩\n▽10:12発【オアシス21のりば 2番】\n｜市バス 金山行\n△10:35着【金山】10:40発\n｜地下鉄名城線右回り\n▼10:50着【栄】')
 assert.match(viaBus,/バス乗り場へ栄バスターミナル.*①東改札口を出る.*オアシス21のりば 2番.*10:12発 金山行.*市バス.*金山駅で乗る/s)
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
 const chooseExit=name=>all(result).find(e=>e.onclick&&e['aria-label']?.startsWith(name+' ')).click()
 const frame=()=>all(result).find(e=>e.src?.includes('/embed/v1/directions'))
 assert.doesNotMatch(result.text,/歩いて約/)
 assert(!all(result).find(e=>e['aria-label']==='歩く道を地図で見る'))
 assert(all(result).some(e=>e.className==='walkingMapLink'&&new URL(e.href).searchParams.get('travelmode')==='walking'))
 assert.match(result.firstChild.text,/18番ドア/)
 assert.equal(result.hidden,false)
 assert.equal($('editor').hidden,true)
 assert.equal($('summary').hidden,false)
 assert.equal(all(result).filter(e=>e.className==='coach selected').length,1)
 $('summary').click()
 assert.equal(result.hidden,true)
 assert.equal($('segment').hidden,false)
 $('resume').click()
 assert.equal(result.hidden,false)
 store.set('nagoya-places-key','dummy')
 await goal.click()
 $('go').click()
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.firstChild.text,/7番ドア.*中改札口/)
 assert.match(result.text,/歩いて約1分/)
 assert.match(result.text,/サカエチカのS5番出口.*から外へ出る/)
 const preview=all(result).find(e=>e.className==='mapPreview')
 assert.equal(preview.firstChild.role,'img')
 assert.match(preview.firstChild['aria-label'],/中改札口を出る.*サカエチカのS5出口/)
 preview.click()
 assert($('largeMap').open)
 $('largeMap').firstChild.click()
 assert.equal(all(result).find(e=>e.className==='exitSign').firstChild.text,'S5')
 assert(frame())
 assert.match(result.text,/徒歩の道順を取得中/)
 assert(all(result).find(e=>e.className==='walkOverview').open)
 assert.match(result.text,/Google マップの徒歩ルート.*徒歩の道順を取得中/)
 all(result).find(e=>e['aria-label']==='歩く道を地図で見る').click()
 assert.equal(frame().referrerpolicy,'strict-origin-when-cross-origin')
 assert.match(frame().title,/S5出口/)
 const origin=()=>new URL(frame().src).searchParams.get('origin')
 const s5=mall.nodes['出口サカエチカ東西S5']
 assert.equal(origin(),s5.lat+','+s5.lon)
 chooseExit('S6b番出口')
 assert.match(result.firstChild.text,/18番ドア.*西改札口/)
 assert.match(result.text,/サカエチカのS6b番出口.*から外へ出る/)
 assert.doesNotMatch(result.text,/お店は変わる/)
 assert(find('「すき家」'))
 assert.equal(origin(),point.lat+','+point.lon)
 chooseExit('3番出口')
 assert.match(result.firstChild.text,/7番ドア.*中改札口を出る.*3番出口/)
 assert(find('駅の3番出口から外へ出る'))
 assert.doesNotMatch(result.text,/すき家|お店は変わる/)
 assert.equal(origin(),'35.17021,136.90799')
 assert(!all(result).some(e=>e.className==='mapPreview'))
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(requests.filter(u=>u.endsWith(':computeRouteMatrix')).length,1)
 assert.equal(directions.length,3)
 assert.equal(directions[2].body.origin.location.latLng.latitude,35.17021)
 // 直線上に右折を並べず、北→東→南→西と実際に曲がる経路にする。
 const corners=[[0,0],[1,0],[1,1],[-1,1],[-1,-1],[2,-1],[2,2]].map(([n,e])=>
  ({latLng:{latitude:35.17021+n*.001,longitude:136.90799+e*.001}}))
 const response=text=>({routes:[{duration:'129s',distanceMeters:321,warnings:['歩道に注意'],legs:[{
  steps:Array.from({length:6},(_,i)=>({
   distanceMeters:118,
   startLocation:corners[i],
   endLocation:corners[i+1],
   navigationInstruction:{instructions:i===5?'右折して金山線支線第1号に入る\n目的地は前方左側です':text+i+' 道路へ',maneuver:i?'TURN_RIGHT':'DEPART'}
  }))
 }]}]})
 directions[2].reply(response('右に曲がる'))
 await new Promise(resolve=>setImmediate(resolve))
 const turns=all(result).filter(e=>e.className==='step turn')
 assert.equal(turns.length,6)
 assert.equal(turns[0].firstChild.firstChild.text,'1')
 assert.equal(turns[1].firstChild.children[1].firstChild.d,'M5 21V9h16m-6-6 6 6-6 6')
 assert.deepEqual(turns.map(e=>e.firstChild.firstChild.text),['1','2','3','4','5','6'])
 assert.match(turns[0].text,/3番出口から歩き始める約120m.*地図で確認/)
 assert.match(turns[1].text,/右に曲がる約120m.*地図で確認/)
 assert.match(turns[5].text,/右に曲がる約120mで到着金山線支線第1号に入る目的地は左側/)
 assert.equal(turns[5].firstChild.children[1].firstChild.d,turns[1].firstChild.children[1].firstChild.d)
 assert(turns.every(e=>!e.hidden))
 const photos=turns.map(turn=>all(turn).find(e=>e.className==='walkPhotoPreview'))
 const previews=photos.map(photo=>all(photo).find(e=>e.src))
 assert.equal(new Set(previews.map(frame=>frame.src)).size,6)
 for(const [i,photo] of photos.entries()){
  const url=new URL(previews[i].src)
  assert.equal(all(photo).filter(e=>e.class==='streetArrow').length,i?1:0)
  assert.equal(url.pathname,'/maps/embed/v1/streetview')
  assert.equal(url.searchParams.get('source'),'outdoor')
  assert.equal(Number(url.searchParams.get('heading')),[0,20,110,200,290,20][i])
  if(i){
   const a=corners[i-1].latLng,b=corners[i].latLng
   const [lat,lon]=url.searchParams.get('location').split(',').map(Number)
   assert((b.latitude-lat)*(b.latitude-a.latitude)+(b.longitude-lon)*(b.longitude-a.longitude)>0)
   assert(all(photo).find(e=>e.class==='head')?.d.endsWith(' Z'))
  }
  assert.equal(previews[i].loading,'lazy')
  assert.match(photo.text,/地図で確認写真を拡大/)
 }
 assert(!all(result).some(e=>e.class==='walkingDiagram'))
 assert.doesNotMatch(result.text,/次の手順|全手順を見る/)
 const corner=new URL(all(turns[1]).find(e=>e.className==='walkPoint').href)
 assert.equal(corner.pathname,'/maps/search/')
 assert.equal(corner.searchParams.get('query'),(35.17021+.001)+',136.90799')
 assert.equal(frame().loading,'lazy')
 assert.match(frame().title,/3番出口.*徒歩経路/)
 assert.match(result.text,/右に曲がる0.*歩いて約3分・約320mGoogle Maps歩道に注意/)
 directions[0].reply(response('古い道順'))
 directions[1].reply({})
 await new Promise(resolve=>setImmediate(resolve))
 assert.doesNotMatch(result.text,/古い道順/)
 chooseExit('S6b番出口')
 await new Promise(resolve=>setImmediate(resolve))
 assert.doesNotMatch(result.text,/右に曲がる|Google Maps|エラー/)
 await new Promise(resolve=>setImmediate(resolve))
 directions[3].reply({})
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.text,/Google マップで徒歩ルートを開く.*徒歩手順が見つかりませんでした/)
 assert(all(result).find(e=>e.className==='walkOverview').open)
 assert.equal(origin(),point.lat+','+point.lon)
 const fallback=all(result).find(e=>e.className==='walkingMapLink')
 assert.equal(new URL(fallback.href).searchParams.get('origin'),origin())
 assert.equal(new URL(fallback.href).searchParams.get('travelmode'),'walking')
 all(result).find(e=>e.className==='walkRetry'&&!e.hidden).click()
 await new Promise(resolve=>setImmediate(resolve))
 directions[4].reply(response('再取得できた道順'))
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.text,/再取得できた道順0/)
 chooseExit('3番出口')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(directions.length,5)
 assert.match(result.text,/右に曲がる/)
 $('source').value='名古屋→東山線→伏見'
 $('read').click()
 assert.equal($('goal').value,point.name)
 assert.match($('line0').text,/方面/)
 enter(1,'栄')
 assert.equal($('goal').value,point.name)
 enter(1,'藤が丘')
 assert.equal($('goal').value,'')
 assert.match(result.text,/行き先を選ぶと決まります/)
 enter(1,'栄')
 await goal.click()
 $('source').value='名古屋→東山線→架空駅'
 $('read').click()
 assert.match($('status').text,/架空駅.*対応/)
 assert.equal($('goal').value,point.name)
 $('source').value=fs.readFileSync('test/fixtures/navitime.txt','utf8')
 $('read').click()
 assert.equal($('goal').value,point.name)
 assert.match($('status').text,/降りる駅を太田川に変えました/)
 assert.equal(JSON.parse(store.get('nagoya-last')).destination.name,point.name)
 assert.match(result.text,/太田川で降りる/)
 assert.match($('order').text,/河和行/)
 assert.doesNotMatch($('line0').text,/方面/)
 await goal.click()
 assert.match(result.text,/特急 河和行.*3・4番のりば.*特別車は別料金です.*改札の案内板にしたがってください.*この駅は乗る位置の情報がまだありません.*太田川で降りる/)
 assert.doesNotMatch(result.text,/へ出るなら|南改札口|北改札口/)
 assert.doesNotMatch(result.text,/番ドア|番出口|まん中/)
 assert(frame())
 all(result).find(e=>e['aria-label']==='歩く道を地図で見る').click()
 assert.equal(origin(),'35.02022,136.8925')
 railExits.stations.push({operator:'名鉄',name:'太田川',exits:[
  {name:'東口',gate:'南改札口',lat:point.lat,lon:point.lon},
  {name:'北口',gate:'北改札口',lat:point.lat+.001,lon:point.lon},
  {name:'西口',lat:point.lat+.002,lon:point.lon}
 ]})
 await goal.click()
 assert.match(result.firstChild.text,/3・4番のりば.*前より.*太田川で降りる.*南改札口を出る.*東口から外へ/)
 assert.doesNotMatch(result.text,/へ出るなら|後ろより|北改札口/)
 const band=all(result).find(e=>e.className==='body')
 assert.equal(band.children.length,1)
 assert.equal(band.text,'')
 assert(!all(result).some(e=>e.className?.startsWith('coach')))
 assert.match(band.firstChild.className,/front/)
 chooseExit('北口')
 assert.match(all(result).find(e=>e.className==='body').firstChild.className,/back/)
 assert.match(result.firstChild.text,/後ろより.*太田川で降りる.*北改札口を出る.*北口から外へ/)
 assert.doesNotMatch(result.text,/へ出るなら|前より|南改札口/)
 chooseExit('西口')
 assert.match(result.firstChild.text,/太田川駅　西口.*この区間の乗車位置は未確認です.*西口から外へ/)
 assert.doesNotMatch(result.text,/改札口を出る|前より|後ろより/)
 railTimes=['360s','235s','420s']
 await goal.click()
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.firstChild.text,/後ろより.*北改札口を出る.*北口から外へ.*歩いて約4分/)
 chooseExit('東口')
 assert.match(result.firstChild.text,/前より.*南改札口を出る.*東口から外へ.*歩いて約6分/)
 railTimes=undefined

 $('goal').value='5'
 fire($('goal'),'input')
 assert.doesNotMatch($('suggestions').text,/番出口/)
 $('clear').click()
 for(let i=0;i<2;i++){
  $('goal').value='エスカ'
  fire($('goal'),'input')
  assert.match($('suggestions').text,/エスカ/)
  $('clear').click()
 }
 $('source').value='神宮前→名鉄名古屋本線→金山→JR東海道本線→尾頭橋'
 $('read').click()
 assert.match(result.firstChild.text,/前より.*金山で降りる.*西改札を出ずにJRのりかえ口へ/)
 assert.doesNotMatch(result.text,/へ出るなら|中央改札/)
 assert.match(result.children[1].text,/尾頭橋で降りる.*降りたら左へすぐ近くの階段を、電車の前のほうへ下りる/)
 $('clear').click()
 assert.equal(locations,0)
 await $('favorites').firstChild.firstChild.click()
 assert.equal($('to').value,'栄')
 assert.equal($('arrivals').firstChild['aria-pressed'],'true')
 assert.equal($('arrivals').children.length,4)
 assert.equal($('segment').hidden,false)
 assert.equal($('search').hidden,true)
 assert.equal($('navitime').hidden,true)
 const launches=[]
 navigator.clipboard.writeText=name=>{launches.push(name);return Promise.resolve()}
 function start(name,code){
  $('from').value=name
  $('from').oninput()
  assert.equal($('copyDeparture').disabled,true)
  $('departure').firstChild.children[1].firstChild.click()
  store.delete('nagoya-last')
  assert.equal($('actions').className,'dock')
  assert.equal($('result').hidden,true)
  assert.equal($('navitime').className,'primary')
  assert.equal($('paste').className,'')
  assert.match($('hint').text,/NAVITIMEのWeb版/)
  const url=new URL($('navitime').href)
  assert.equal(url.pathname,'/transfer/searchlist')
  assert.equal(url.searchParams.get('orvStationCode'),code)
  assert.equal(url.searchParams.get('dnvStationCode'),'00000651')
  assert.equal($('navitime').text,'乗換NAVITIMEのWeb版で検索')
  $('navitime').onpointerdown()
  const saved=store.get('nagoya-last')
  assert.equal(JSON.parse(saved).stations.length,2)
  store.delete('nagoya-last')
  const before=launches.length
  assert.equal($('navitime').click(),undefined)
  assert.equal(launches.length,before)
  assert.match($('hint').text,/経路の詳細/)
  assert.equal($('paste').className,'')
  assert.equal($('navitime').className,'primary')
  assert.equal(JSON.parse(store.get('nagoya-last')).opened,true)
 }
 const codes=JSON.parse(fs.readFileSync('data/navitime-codes.json')).rail
 function tapPin(link){
  link.dataset={}
  link.isConnected=false
  link.setAttribute=(name,value)=>{if(name==='id')link.bridge=value}
  link.onclick({button:0,isTrusted:true,preventDefault(){assert.fail('検索が中断されました')}})
  assert.equal(link.bridge,'navitime')
  assert.equal(link.href,$('navitime').href)
 }
 // 背面タブから届かない場合も、元の駅の組み合わせでNAVITIMEの再検索を用意する。
 {
  const session=new Map()
  const prev=document.documentElement
  globalThis.sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)}
  document.documentElement={dataset:{nagoyaBackground:'ready',nagoyaRouteChoices:'ready'}}
  $('navitime').dataset={}
  $('from').value='聚楽園'
  $('from').oninput()
  const area=$('arrivalMap'),board=area.children[1]
  assert.equal(area.hidden,false)
  board.clientWidth=288
  board.clientHeight=326
  $('departure').firstChild.children[1].firstChild.click()
  const pin=name=>board.children.at(-1).children.find(b=>b['aria-label']?.startsWith(name+'　'))
  // 降車地の自動提案に出ないバス停でも、連携用の照合データが切り替わる。
  $('arrivals').children.find(b=>b.text.startsWith('矢場町')).click()
  const busPin=pin('栄大津（バス停）')
  tapPin(busPin)
  assert.equal(busPin.dataset.navitimeBusStops,$('navitime').dataset.navitimeBusStops)
  assert.equal($('to').value,'栄大津（バス停）')
  assert.equal(pin('栄大津（バス停）')['aria-current'],'true')
  assert.equal(JSON.parse($('navitime').dataset.navitimeBusStops)[1].name,'栄大津')
  assert.equal(JSON.parse(store.get('nagoya-last')).stations.at(-1).manual,true)
  tapPin(pin('栄町駅'))
  assert.equal(new URL($('navitime').href).searchParams.get('dnvStationCode'),'00000655')
  tapPin(pin('栄駅'))
  assert.equal(new URL($('navitime').href).searchParams.get('dnvStationCode'),'00000651')
  assert.equal($('from').value,'聚楽園')
  const again=pin('栄駅')
  tapPin(again)
  assert.equal(again.dataset.navitimeBackground,'ready')
  assert.equal(JSON.parse(session.get('nagoya-navitime-search')).url,again.href)
  events['nagoya-navitime-start']()
  const double={isTrusted:true,preventDefault(){this.canceled=true}}
  pin('栄町駅').onclick(double)
  assert.equal(double.canceled,true)
  assert.equal($('to').value,'栄')
  board.clientWidth=0
  assert.equal($('cancelSearch').hidden,false)
  const trip=(departure,arrival,price)=>({
   text:departure+' 発 聚楽園 名鉄常滑・空港線 08:26 着 08:29 発 金山 名古屋市営名城線右回り 4番ホーム '+arrival+' 着 栄',
   places:['聚楽園','金山','栄'],price
  })
  document.documentElement.dataset.nagoyaCandidates=JSON.stringify({
   request:JSON.parse(session.get('nagoya-navitime-search')).url,
   choices:[trip('08:01','08:40','450円'),trip('08:10','08:36','500円'),trip('08:08','08:36','480円')]
  })
  events['nagoya-navitime-candidates']()
  const cards=$('routeList').children
  assert.match(cards[0].text,/08:10.*08:36.*最速到着.*500円/)
  assert.match(cards[1].text,/08:08.*08:36.*最速到着.*480円/)
  assert.match(cards[2].text,/08:01.*08:40.*450円/)
  assert.doesNotMatch(cards[2].text,/最速到着/)
  $('routePicker').close()
  $('navitime').click()
  events['nagoya-navitime-start']()
  events['nagoya-navitime-no-result']()
  assert.equal($('routePicker').open,false)
  assert.equal($('routeList').text,'')
  assert.match($('hint').text,/受信できませんでした。NAVITIME/)
  assert.equal($('navitime').text,'同じ条件でNAVITIMEを開く')
  assert.equal($('navitime').className,'primary')
  assert.equal($('navitime').dataset.navitimeBackground,'off')
  assert.equal($('navitime').dataset.navitimeChoices,'ready')
  assert.equal(session.has('nagoya-navitime-search'),false)
  $('routePicker').close()
  $('navitime').click()
  events['nagoya-navitime-start']()
  $('cancelSearch').click()
  events['nagoya-navitime-no-result']()
  assert.equal($('routePicker').open,false)
  document.documentElement=prev
  delete $('navitime').dataset
  delete globalThis.sessionStorage
 }
 for(const name of ['伏見','名古屋','今池','金山'])start(name,Object.entries(codes).find(([id])=>id.startsWith(name+'/'))[1])
 assert.equal($('recent').children.length,3)
 assert.equal($('arrivalName').text,'栄')
 assert.equal($('departureName').text,'金山')
 const writes=[]
 navigator.clipboard.writeText=async name=>{writes.push(name)}
 const arrival=$('copyArrival'),departure=$('copyDeparture')
 await arrival.click()
 assert.equal(arrival.text,'コピーしました')
 await departure.click()
 assert.deepEqual(writes,['栄','金山'])
 assert.equal(arrival.text,'コピー')
 assert.equal(departure.text,'コピーしました')
 $('navitime').click()
 assert.deepEqual(writes,['栄','金山'])
 let reject
 navigator.clipboard.writeText=()=>new Promise((_,fail)=>{reject=fail})
 const pending=arrival.click()
 delete navigator.clipboard.writeText
 await departure.click()
 reject(Error())
 await pending
 assert.equal(departure.text,'コピー')
 assert.equal($('manualCopy').hidden,false)
 assert.equal($('copyName').value,'金山')
 assert.equal($('copyName').selected,true)
 assert.deepEqual($('copyName').range,[0,2])
 navigator.clipboard.writeText=async name=>{writes.push(name)}
 t.mock.timers.enable({apis:['setTimeout']})
 await arrival.click()
 assert.equal($('manualCopy').hidden,true)
 t.mock.timers.tick(3000)
 assert.equal(arrival.text,'コピー')
 t.mock.timers.reset()
 await import('../js/app.js?reopen')
 assert.equal($('from').value,'金山')
 assert.equal($('to').value,'栄')
 assert.match($('goal').value,/三越/)
 assert.equal($('recent').firstChild.text,'金山')
 assert.equal($('paste').className,'')
 assert.equal($('result').hidden,true)
 assert.equal(locations,0)
 $('locate').click()
 assert.match($('locationStatus').text,/取得できません/)
 $('locate').click()
 assert.equal(locations,2)
 assert.equal($('nearby').children.length,3)
 assert(!JSON.stringify([...store]).includes('35.17012345'))
 assert(!requests.join().includes('136.88012345'))
 $('summary').scrolled=null
 $('source').onpaste({clipboardData:{getData:()=> '名古屋→東山線→伏見'},preventDefault(){}})
 assert.equal($('to').value,'伏見')
 assert.match($('goal').value,/三越/)
 assert.equal($('summary').scrolled.block,'start')
 $('clear').click()
 enter(0,'名古屋')
 enter(1,'栄')
 $('go').click()
 assert.match(result.text,/行き先を選ぶと決まります/)
 // 再起動直後、Google の場所を再取得している間の貼り付け。
 const last=JSON.parse(store.get('nagoya-last'))
 last.conditions.mode='nowArrival' // 旧版の選択が残っている場合
 last.destination={placeId:'mock',input:'テスト店舗'}
 store.set('nagoya-last',JSON.stringify(last))
 await import('../js/app.js?googleRestore')
 assert.equal($('searchWhen').value,'now')
 assert.equal($('searchClock').hidden,true)
 $('source').value='名古屋→東山線→伏見'
 await $('read').click()
 assert.equal($('goal').value,'テスト店舗')
 assert.equal($('to').value,'伏見')
 assert.deepEqual(JSON.parse(store.get('nagoya-last')).destination,last.destination)

 shortcut='https://www.icloud.com/shortcuts/abc'
 location.hash='t='+encodeURIComponent('名古屋→東山線→栄')
 await import('../js/app.js?share')
 assert.equal(location.href,base)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal($('goal').value,'テスト店舗')
 assert.equal($('to').value,'栄')
 const link=$('shortcut').firstChild
 assert.equal(link.href,shortcut)
 assert.equal(link.rel,'noopener')
 assert.equal(link.text,'共有ボタンから送れるようにする')
 link.click()
 assert.equal(link.className,'compact')
 $('shortcut').replaceChildren()
 await import('../js/app.js?compact')
 assert.equal($('shortcut').firstChild.className,'compact')
 await new Promise(resolve=>setImmediate(resolve))
 for(const value of ['%E0%A4%A','%','', 'x'.repeat(20001)]){
  location.hash='t='+value
  await events.hashchange()
  assert.equal(location.href,base)
  assert.match($('status').text,/読み取れません/)
  assert.equal($('to').value,'栄')
 }
 location.hash='t=+%2B'+encodeURIComponent('駅'.repeat(19998))
 assert.equal(takeShare(),'++'+'駅'.repeat(19998))
 location.hash='other'
 await events.hashchange()
 assert.equal(location.hash,'#other')
 location.hash='t='+encodeURIComponent('名古屋→東山線→藤が丘')
 await events.hashchange()
 assert.equal(location.href,base)
 assert.equal($('goal').value,'テスト店舗')
 assert.match($('status').text,/降りる駅を藤が丘に変えました/)
 $('summary').click()
 $('destination').click()
 $('goal').value='藤が丘'
 fire($('goal'),'input')
 $('summary').scrolled=null
 await $('suggestions').firstChild.click()
 assert.equal($('to').value,'藤が丘')
 assert.match(result.text,/東山線/)
 assert.equal($('summary').scrolled.block,'start')
 location.hash='t='+encodeURIComponent('名古屋→架空線→金山')
 await events.hashchange()
 assert.match(result.text,/架空線/)
 assert.doesNotMatch(result.text,/ドア|まん中/)

 // 自宅は旧データから引き継ぎ、直近の栄を飛ばして名古屋から出発。
 $('clear').click()
 store.set('nagoya-recent',JSON.stringify(last.stations.map(s=>s.id).reverse()))
 // 再読み込み前のイベントリスナーは引き継がない。
 ids.goal=new Element()
 ids.placeInput=new Element()
 await import('../js/app.js?personal')
 assert.equal($('homeStation').text,'栄駅')
 assert.equal($('workMore').hidden,true)
 await $('home').click()
 assert.equal($('goal').value,'自宅')
 assert.equal($('from').value,'名古屋')
 assert.equal($('to').value,'栄')
 assert.equal($('navitime').className,'primary')
 assert.equal($('resume').hidden,false)
 assert.equal($('segment').hidden,false)
 assert.deepEqual(JSON.parse(store.get('nagoya-last')).destination,{slot:'home'})
 restart(true)
 await $('home').click()
 $('save').click()
 assert.equal($('undo').hidden,true)
 assert.equal($('goal').value,'')
 $('restart').click()
 $('goal').value='藤が丘'
 fire($('goal'),'input')
 await $('suggestions').firstChild.click()
 $('homeDeparture').click()
 assert.equal($('from').value,'栄')
 assert.equal($('to').value,'藤が丘')
 assert.equal($('goal').value,'藤が丘')
 $('workDeparture').click()
 assert.equal($('placeTitle').text,'職場を登録')
 $('personalPlace').oncancel()
 assert.equal($('goal').value,'藤が丘')
 $('clear').click()
 assert.equal($('recentGoals').firstChild.text,'藤が丘')
 assert.ok($('recentGoals').children.some(b=>b.text==='自宅'))
 for(const name of ['名古屋','栄','大曽根','金山','藤が丘']){
  $('goal').value=name
  fire($('goal'),'input')
  assert.equal($('goalHistory').hidden,true)
  await $('suggestions').firstChild.click()
  $('clear').click()
 }
 assert.equal($('recentGoals').children.length,5)
 assert.equal($('recentGoals').firstChild.text,'藤が丘')
 assert.equal($('recentGoals').children.filter(b=>b.text==='藤が丘').length,1)
 $('clearGoalHistory').click()
 assert.equal($('goalHistory').hidden,true)
 assert.deepEqual(JSON.parse(store.get('nagoya-goal-history')),[])
 t.mock.timers.enable({apis:['setTimeout']})
 async function advance(){
  t.mock.timers.tick(350)
  await new Promise(resolve=>setImmediate(resolve))
 }
 async function ime(input,value){
  queries.length=0
  input.value=value
  fire(input,'input',{isComposing:true})
  await advance()
  assert.deepEqual(queries,[])
  fire(input,'compositionend')
  await advance()
  assert.deepEqual(queries,[value])
 }
 await ime($('goal'),'秘密の目的地')
 $('clear').click()
 const choices=$('placeChoices'),savePlace=()=>$('placeSave').click()
 $('work').click()
 assert.equal(locations,2)
 $('placeGPS').click()
 assert.equal(locations,3)
 const nearby=choices.firstChild
 assert.equal(nearby.children.length,6)
 assert.equal($('placeSave').disabled,true)
 const second=nearby.children[1].text.split('駅')[0]
 nearby.children[1].click()
 assert.equal(nearby.children[1]['aria-pressed'],'true')
 assert.equal($('placeSave').disabled,false)
 savePlace()
 assert.match(store.get('nagoya-fav'),/35.17012345/)
 await $('work').click()
 assert.equal($('to').value,second)
 assert.equal($('personalPlace').open,false)
 $('clear').click()
 $('workMore').click()
 choices.children[1].click()
 assert.equal(choices.firstChild.children[1]['aria-pressed'],'true')
 choices.firstChild.firstChild.click()
 savePlace()
 assert.equal(JSON.parse(store.get('nagoya-fav')).find(f=>f.work).stations.length,2)
 $('goal').value='藤が丘'
 fire($('goal'),'input')
 await $('suggestions').firstChild.click()
 $('workDeparture').click()
 assert.equal($('placeTitle').text,'どの駅から乗る？')
 assert.equal(choices.children.length,2)
 choices.firstChild.click()
 assert.equal($('from').value,second)
 assert.equal($('to').value,'藤が丘')
 assert.equal($('goal').value,'藤が丘')
 assert.equal($('personalPlace').open,false)
 $('clear').click()
 $('workMore').click()
 choices.firstChild.click()
 const input=$('placeInput'),findPlace=$('placeFind')
 assert.equal(findPlace.textContent,'この住所・場所を探す')
 await ime(input,'秘密の施設')
 assert.equal(findPlace.textContent,'この住所・場所を探す')
 assert.equal($('placePrompt').hidden,false)
 assert.equal(choices.className,'list cards')
 assert.equal(findPlace.className,'')
 for(const type of ['blur','keydown']){
  input.value='施設'+type
  fire(input,'input',{isComposing:true})
  fire(input,'keydown',{key:'Enter',isComposing:true})
  await advance()
  assert(!queries.includes(input.value))
  fire(input,type,{key:'Enter'})
  await advance()
  assert.equal(queries.at(-1),input.value)
  const candidate=choices.firstChild
  fire(input,'blur')
  assert.equal(choices.firstChild,candidate)
 }
 input.value='別の施設'
 fire(input,'input',{isComposing:true})
 fire(input,'compositionend')
 fire(input,'input',{isComposing:false})
 await advance()
 assert.equal(queries.filter(q=>q===input.value).length,1)
 input.value='秘密の町三丁目1-2'
 findPlace.click()
 assert.equal(findPlace.textContent,'この住所・場所を探す')
 assert.equal($('placeStatus').textContent,'探しています…')
 await advance()
 await advance()
 assert.deepEqual(queries.slice(-2),[input.value,'秘密の町'])
 assert.equal($('placeStatus').textContent,'番地が見つからないので、近い場所を選んでください')
 assert.match(choices.text,/秘密の住所/)
 t.mock.timers.reset()
 await choices.children.at(-1).click()
 choices.firstChild.firstChild.click()
 savePlace()
 const work=JSON.parse(store.get('nagoya-fav')).find(f=>f.work)
 assert.deepEqual(work.place,{placeId:'mock',input:'職場'})
 assert.doesNotMatch(JSON.stringify([...store]),/秘密の|35.17012345/)
 offline=true
 await $('work').click()
 assert.equal($('to').value,'栄')
 assert.equal($('navitime').hidden,false)
 assert.match($('notice').text,/登録した駅/)
 assert.equal(location.href,base)
 $('clear').click()
 $('workMore').click()
 choices.children[2].click()
 assert.match($('placeTitle').text,/消しますか/)
 choices.firstChild.click()
 assert.equal($('workMore').hidden,false)
 $('workMore').click()
 choices.children[2].click()
 choices.children[1].click()
 assert.equal($('workMore').hidden,true)
 assert(!JSON.parse(store.get('nagoya-fav')).some(f=>f.work))
 assert.equal($('homeStation').text,'栄駅')
 // Google の旧「家」は初回に最寄り駅を補い、以後はオフラインでも使える。
 offline=false
 store.set('nagoya-fav',JSON.stringify([{home:true,place:{placeId:'mock',input:'旧登録'}}]))
 await import('../js/app.js?legacyGoogle')
 await $('home').click()
 assert.equal($('homeStation').text,'栄駅')
 assert.equal($('to').value,'栄')
 assert.equal($('goal').value,'自宅')
 assert.deepEqual(JSON.parse(store.get('nagoya-fav'))[0].place,{placeId:'mock',input:'旧登録'})
 const beforeHome=directions.length
 $('source').value='名古屋 11:00 →東山線→ 栄 11:05'
 await $('read').click()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(directions.length,beforeHome+1)
 assert.deepEqual(directions.at(-1).body.destination,{placeId:'mock'})
 directions.at(-1).reply(response('自宅への道順'))
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.text,/右に曲がる約120m進む自宅への道順1/)
 assert.doesNotMatch(JSON.stringify([...store]),/自宅への道順/)
 $('clear').click()
 offline=true
 await $('home').click()
 assert.equal($('to').value,'栄')
 assert.equal($('from').value,'名古屋')
 assert.equal($('navitime').className,'primary')
 $('clear').click()
 ids.goal=new Element()
 railExits.stations=JSON.parse(fs.readFileSync('data/rail-exits.json')).stations
 await import('../js/app.js?beginner')
 const ride=fs.readFileSync('test/fixtures/navitime.txt','utf8')
 const typeGoal=value=>{
  $('goal').value=value
  fire($('goal'),'input')
 }
 typeGoal('東海市役所')
 $('goal').onkeydown({key:'Enter',preventDefault(){}})
 assert.equal($('searchStatus').text,'行き先を選んでください')
 assert.equal($('destination').hidden,true)
 assert.equal($('stepTime')['aria-current'],'step')
 navigator.clipboard.readText=async()=>ride
 await $('paste').click()
 assert.equal(result.hidden,false)
 assert.match(result.text,/3・4番のりば.*行き先を選ぶと決まります.*太田川で降りる/)
 assert.equal($('status').text,'✓ 読み取れました\n金山 12:45 → 太田川 12:58')
 assert.equal($('goalTitle').text,'降りた後の行き先')
 assert.equal($('suggestions').firstChild.text,'東海市役所')
 await $('suggestions').firstChild.click()
 assert.match(result.text,/太田川で降りる.*改札口を出る.*東海市役所.*歩く道/)
 assert.equal($('stepGuide')['aria-current'],'step')
 await import('../js/app.js?guideReload')
 assert.equal(result.hidden,false)
 $('shareRoute').click()
 assert.match($('shareDraft').value,/12:45 金山 発[\s\S]*名鉄[\s\S]*12:58 太田川 着[\s\S]*東海市役所/)
 $('shareSheet').close()
 $('shareSheet').onclose()
 assert.match(result.text,/太田川で降りる.*改札口を出る.*東海市役所/)
 $('clear').click()
 ids.goal=new Element()
 await import('../js/app.js?startAgain')
 typeGoal('東海市役所')
 $('findGoal').click()
 await $('suggestions').firstChild.click()
 assert.equal($('search').hidden,true)
 assert.match($('destination').text,/✓ 東海市役所.*東海市中央町/)
 assert.equal($('to').value,'東海市役所（バス停）')
 $('arrivals').children.find(b=>b.text.startsWith('太田川駅・')).click()
 assert.equal($('to').value,'太田川')
 assert.match($('arrival').text,/✓/)
 await import('../js/app.js?noDeparture')
 assert.equal($('goal').value,'東海市役所')
 assert.equal($('to').value,'太田川')
 checkProgress('stepFrom')
 $('from').value='金山'
 $('from').oninput()
 $('departure').firstChild.children[1].firstChild.click()
 checkProgress('stepRoutes')
 $('fromBrief').click()
 checkProgress('stepFrom')
 $('keepFrom').click()
 checkProgress('stepRoutes')
 navigator.clipboard.readText=async()=>{reads++;return ''}
 const before=reads
 events.visibilitychange()
 assert.equal($('navitime').className,'primary')
 $('navitime').click()
 events.visibilitychange()
 assert.equal(reads,before)
 assert.equal($('paste').className,'')
 await import('../js/app.js?navitimeReload')
 assert.equal($('paste').className,'')
 assert.equal($('from').value,'金山')
 await $('paste').click()
 assert.match($('status').text,/コピーされていません/)
 $('source').value='https://www.navitime.co.jp/transfer/searchlist?orvStationCode=00001879&dnvStationCode=00005479'
 await $('read').click()
 assert.match($('status').text,/リンクがコピーされています.*経路の詳細/)
 $('source').value='こんにちは'
 await $('read').click()
 assert.match($('status').text,/乗換の文章ではありません/)
 const expired=JSON.parse(store.get('nagoya-last'))
 assert(Math.abs(expired.expires-Date.now()-43200000)<5000)
 store.set('nagoya-last',JSON.stringify({...expired,expires:Date.now()-1}))
 ids.goal=new Element()
 await import('../js/app.js?expired')
 assert.equal($('segment').hidden,true)
 assert.equal(JSON.parse(store.get('nagoya-last')),null)
 // 旧 station を読み、遠い駅を検索して追加。選んだ順を維持する。
 const old=JSON.parse(store.get('nagoya-fav')).find(f=>f.home)
 const station=old.stations[0].id
 store.set('nagoya-fav',JSON.stringify([{home:true,station,place:point}]))
 offline=false
 window.innerHeight=667
 window.visualViewport=Object.assign(new EventTarget(),{height:667,offsetTop:0})
 $('personalPlace').style={}
 await import('../js/app.js?multi')
 await $('home').click()
 assert.equal($('to').value,'栄')
 assert.equal($('personalPlace').open,false)
 $('clear').click()
 const edit=()=>{
  $('homeMore').click()
  choices.children[1].click()
  return choices.firstChild
 }
 const list=edit()
 assert.equal(list.children[1].firstChild['aria-pressed'],'true')
 choices.children[1].click()
 const search=choices.children[2]
 window.visualViewport.height=320
 fire(window.visualViewport,'resize')
 assert.equal($('personalPlace').style.maxHeight,'320px')
 assert.equal($('personalPlace').style.bottom,'347px')
 window.visualViewport.offsetTop=40
 fire(window.visualViewport,'scroll')
 assert.equal($('personalPlace').style.bottom,'307px')
 search.value='太田川'
 search.oninput()
 choices.children[3].firstChild.click()
 list.children.at(-1).children[2].click()
 savePlace()
 assert.equal($('homeStation').text,'栄・太田川')
 const savedStops=()=>JSON.parse(store.get('nagoya-fav'))[0].stations
 assert.deepEqual(savedStops().map(x=>x.by),['walking','driving'])
 $('home').click()
 assert.equal($('placeTitle').text,'どの駅で降りる？')
 assert.match(choices.text,/栄　徒歩太田川　車・送迎/)
 await choices.children[1].click()
 assert.equal($('segment').hidden,false)
 assert.equal($('to').value,'太田川')
 const from=$('from').value
 $('arrivals').firstChild.click()
 assert.equal($('from').value,from)
 assert.equal($('to').value,'栄')
 let url
 window.open=href=>{url=new URL(href)}
 const map=()=>result.children.at(-1).children.at(-1).firstChild.click()
 const countRoutes=()=>requests.filter(u=>u.startsWith('https://routes.')).length
 const beforeRoutes=countRoutes()
 $('source').value=ride
 await $('read').click()
 assert.match($('status').text,/降りる駅を太田川に変えました/)
 assert.match(result.text,/改札口を出る.*ここから車・送迎/)
 assert.doesNotMatch(result.text,/歩く道|歩いて約/)
 map()
 assert.equal(url.searchParams.get('travelmode'),'driving')
 assert.match($('order').text,/12:45.*12:58/)
 $('shareRoute').click()
 assert.match($('shareDraft').value,/12:45 金山 発.*12:58 太田川 着.*車・送迎\n自宅$/s)
 $('shareSheet').close()
 $('shareSheet').onclose()
 // 降車駅を栄に変更後、太田川行きの時刻を新しい経路に引き継がない。
 $('arrivals').firstChild.click()
 assert.equal($('from').value,'金山')
 assert.equal($('to').value,'栄')
 assert.doesNotMatch($('order').text,/12:45|12:58/)
 $('clear').click()
 $('home').click()
 assert.match(choices.text,/栄　徒歩前回太田川　車・送迎/)
 await choices.children[1].click()
 $('clear').click()
 for(const [i,by,text] of [[1,'bicycling','自転車'],[2,'driving','車・送迎'],[3,'transit','バス。のりばは駅の案内板で確認']]){
  edit().children[1].children[i].click()
  savePlace()
  $('home').click()
  await choices.firstChild.click()
  $('source').value='名古屋 11:00 →東山線→ 栄 11:05'
  await $('read').click()
  assert(result.text.includes('ここから'+text))
  assert.match(result.text,/栄で降りる11:05着降りたら[左右]へ/)
  if(i===3)assert.match(result.text,/降りたら[左右]へ.*栄バスターミナル/)
  assert.doesNotMatch(result.text,/歩く道|歩いて約/)
  map()
  assert.equal(url.searchParams.get('travelmode'),by)
  $('clear').click()
 }
 assert.equal(countRoutes(),beforeRoutes)
 store.delete('nagoya-places-key')
 const four=edit()
 four.children[1].firstChild.click()
 four.children[2].click()
 four.children[4].click()
 assert.equal(four.children[6].disabled,true)
 savePlace()
 assert.equal(savedStops().length,4)
 $('home').click()
 await choices.firstChild.click()
 $('source').value='名古屋 11:00 →東山線→ 栄 11:05'
 await $('read').click()
 const bar=result.children.at(-1).children.at(-1)
 bar.children.at(-1).click()
 assert.equal(url.searchParams.get('travelmode'),'walking')
 $('source').value='名古屋 11:00 →東山線→ 本山 11:15'
 await $('read').click()
 assert.match(result.text,/本山で降りる/)
 assert.equal(savedStops().length,4)
 $('clear').click()
 $('homeMore').click()
 choices.children[2].click()
 choices.children[1].click()
 assert.equal($('homeMore').hidden,true)
 assert.deepEqual(JSON.parse(store.get('nagoya-fav')),[])
 $('source').value='NAVITIME 09:00 → 09:05 乗換なし'
 await $('read').click()
 assert.match($('status').text,/経路の文字が入っていません/)
 const web='09:00 発 名古屋 名古屋市営東山線 １番ホーム ２番ホームに到着 | 右側のドアが開きます 09:05 着 栄'
 $('source').value=web.replaceAll('09:','10:')+' '+web
 await $('read').click()
 assert.equal($('routePicker').open,true)
 assert.match($('routeList').children[0].text,/最速到着.*09:00.*09:05/)
 assert.equal($('routeList').children[1].text,'10:00 → 10:05 乗換なし')
 await $('routeList').children[1].click()
 assert.match($('status').text,/10:00.*10:05/)
 assert.match(result.text,/1番のりば.*栄で降りる.*2番ホームに到着.*右のドアが開きます/s)
 $('clear').click()
 $('source').value=web
 await $('read').click()
 assert.equal($('routePicker').open,false)
 assert.match($('status').text,/09:00.*09:05/)
 $('clear').click()
 const lastWalk='19:40 発 栄 名古屋市営名城線右回り 2番ホームに到着 | 左側のドアが開きます 20:04 着 20:04 発 自由ヶ丘 徒歩 20:19 着 光ケ丘'
 $('source').value=lastWalk
 await $('read').click()
 function checkLastWalk(){
  assert.match(result.text,/自由ヶ丘で降りる.*改札口を出る.*2番出口.*徒歩の出発地点　2番出口.*光ケ丘.*徒歩ナビを開く/s)
  assert.doesNotMatch(result.text,/徒歩で移動|自由ヶ丘から光ケ丘へ歩く/)
  const url=new URL(all(result).find(e=>e.className==='walkingMapLink').href)
  assert.equal(url.searchParams.get('origin'),'35.17577,136.96689')
  assert.equal(url.searchParams.get('destination'),'35.17917,136.97646')
 }
 checkLastWalk()
 await import('../js/app.js?lastWalkResume')
 checkLastWalk()
 chooseExit('1番出口')
 await import('../js/app.js?manualExitResume')
 assert.match(result.text,/徒歩の出発地点　1番出口/)
 const paths=()=>all(result).filter(e=>e.className==='walkingMapLink').map(e=>{
  const params=new URL(e.href).searchParams
  return [params.get('origin'),params.get('destination')]
 })
 const hikari='35.17917,136.97646',kibo='35.17899,136.97419',exit2='35.17577,136.96689'
 const toHikari='栄→名城線右回り→自由が丘→徒歩→光ケ丘'
 const walks=[
  [toHikari+'→徒歩→希望ケ丘四丁目',[[exit2,hikari],[hikari,kibo]]],
  [toHikari+'→市バス 基幹2 猪高車庫行→猪高車庫',[[exit2,hikari]]],
  ['地下鉄自由ケ丘→市バス 星丘11 星ケ丘行→光ケ丘→徒歩→希望ケ丘四丁目',[[hikari,kibo]]],
  ['名古屋駅→市バス 基幹2→光ケ丘→徒歩→自由ヶ丘→名城線左回り→栄',[[hikari,'35.17526,136.96673']]],
  ['光ケ丘→徒歩→希望ケ丘四丁目',[[hikari,kibo]]],
  ['名古屋→東山線→藤が丘→徒歩→本郷',[['35.18206,137.021','35.17538,137.01348']]]
 ]
 for(const [i,[route,expected]] of walks.entries()){
  readRoute(route)
  assert.deepEqual(paths(),expected,route+' '+result.text)
  assert.doesNotMatch(result.text,/undefined|NaN/)
  if(route.includes('藤が丘'))assert.match(result.text,/藤が丘で降りる.*南改札口を出る.*徒歩の出発地点　1番出口/)
  await import('../js/app.js?walkRestore'+i)
  assert.deepEqual(paths(),expected,route+' 再読込 '+result.text)
 }
 readRoute('栄→東山線→伏見→徒歩→名古屋→桜通線→太閤通')
 assert.doesNotMatch(result.text,/伏見で乗り換え|伏見.*桜通線の案内板/)
 assert.match(result.text,/伏見で降りる.*番出口.*名古屋まで徒歩.*名古屋駅で乗る/s)
 assert.equal(paths()[0][1],'35.17118,136.88391')
 readRoute('名古屋→東山線→栄→徒歩→東新町')
 assert.equal(paths()[0][1],'35.16951,136.91457')
 readRoute('名古屋→東山線→栄→徒歩→未登録の施設')
 assert.equal(paths()[0][1],'未登録の施設')
 readRoute('09:00 発 名古屋 名古屋市営東山線 09:05 着 09:05 発 栄 徒歩 09:10 着 サカエチカ')
 assert.match(result.text,/西改札口を出る.*すき家.*Phenix.*サカエチカに到着/s)
 assert.deepEqual(paths(),[])
 for(const [i,[text,pattern]] of [
  ['08:10 発 金山 名古屋市営名城線右回り 3番ホーム 右側のドアが開きます 時刻表 4駅 08:19 着 栄',/3番のりば.*08:19着.*右のドアが開きます降りたら右へ/],
  ['栄→名城線左回り→金山 4番出口',/南改札口を出る.*T字路で左へ.*4番出口から外へ/],
  ['伏見→東山線→栄 8番出口',/西改札口を出る.*西改札から出口側へ向いた通路.*8番出口から外へ/]
 ].entries()){
  readRoute(text)
  if(i===0)all(result).find(e=>e.className==='chips floorChoices').children.find(e=>e.text==='12番出口').click()
  assert.match(result.text,pattern)
  await import('../js/app.js?trainRestore'+i)
  assert.match(result.text,pattern)
 }
 $('lift').checked=true
 readRoute(toHikari)
 assert.match(result.text,/15番ドア.*ホームのエレベーター.*通路奥のエレベーター/)
 assert.doesNotMatch(result.text,/階段を上がる|エスカレーター/)
 $('lift').checked=false
 document.documentElement={dataset:{nagoyaNavitimeImport:'pending'}}
 location.hash='#t='+encodeURIComponent(lastWalk)
 await events.hashchange()
 assert.match($('status').text,/選んだ経路を反映しました/)
 checkLastWalk()
 document.documentElement.dataset.nagoyaNavitimeImport='pending'
 location.hash='#t='+encodeURIComponent('NAVITIME 09:00 → 09:05 乗換なし')
 await events.hashchange()
 assert.doesNotMatch($('status').text,/反映しました/)
 delete document.documentElement
 $('clear').click()
 const school={name:'愛知中学校',lat:35.17785,lon:136.97646}
 ids.placeInput=new Element()
 ids.goal=new Element()
 const registeredStation=JSON.parse(fs.readFileSync('data/stations.json')).stops.find(s=>s.name==='自由ヶ丘')
 const stationId=[registeredStation.name,registeredStation.lat,registeredStation.lon].join('/')
 store.set('nagoya-fav',JSON.stringify([{place:school},{place:home},{home:true,place:school,stations:[{id:stationId,by:'walking'}]}]))
 await import('../js/app.js?cityBus')
 await $('home').click()
 assert.equal($('to').value,'自由ヶ丘')
 assert.match($('arrivals').text,/自由ヶ丘.*光ケ丘バス停/)
 $('clear').click()
 await $('favorites').firstChild.firstChild.click()
 assert.equal($('to').value,'光ケ丘（バス停）')
 assert.equal($('arrivalTitle').text,'降りる所')
 assert.match($('arrivals').firstChild.text,/光ケ丘バス停・約147m/)
 $('arrivals').children.find(b=>b.text.startsWith('自由ヶ丘駅・')).click()
 assert.equal($('to').value,'自由ヶ丘')
 assert.equal($('busReason').hidden,true)
 await import('../js/app.js?manualRail')
 assert.equal($('to').value,'自由ヶ丘')
 $('arrivals').firstChild.click()
 $('from').value='金山'
 $('from').oninput()
 $('departure').firstChild.children[1].firstChild.click()
 assert.equal(new URL($('navitime').href).searchParams.get('dnvStationCode'),'00191614')
 $('navitime').click()
 assert.match($('hint').text,/経路の詳細/)
 await import('../js/app.js?busRestore')
 assert.equal($('to').value,'光ケ丘（バス停）')
 const train='▽08:00発【金山（愛知県）】\n｜ＪＲ東海道本線\n△08:05着【名古屋】\n｜徒歩\n'
 const cityBus='▽08:15発【名古屋駅（バス停）】\n｜名古屋市営バス 基幹２\n｜３番のりば 猪高車庫行\n▼08:42着【光ヶ丘〔名古屋市営〕】'
 location.hash='#t='+encodeURIComponent(train+cityBus)
 await events.hashchange()
 assert.match(result.text,/金山駅で乗る.*名古屋で降りる.*バス乗り場へ.*桜通口.*基幹2 08:15発 猪高車庫行.*名古屋市営バス・3番のりば.*08:42.*光ケ丘で降りる.*愛知中学校.*徒歩ナビを開く/s)
 const walkingOrigin=()=>new URL(result.children.at(-1).children.at(-1).children.at(-1).href).searchParams.get('origin')
 assert.equal(walkingOrigin(),'35.17917,136.97646')
 await import('../js/app.js?busGuide')
 assert.match(result.text,/桜通口.*光ケ丘で降りる/s)
 assert.equal(walkingOrigin(),'35.17917,136.97646')
 const meitetsu='▽16:52発【聚楽園】\n｜2・3番のりば 名鉄常滑・空港線 準急 新鵜沼行\n△17:11着【名鉄名古屋】\n｜徒歩\n'
 const kihon='▽17:21発【名古屋駅（名古屋市営バスターミナル）】\n｜名古屋市営 基幹２ 猪高車庫行\n▼18:04着【光ケ丘】'
 location.hash='#t='+encodeURIComponent(meitetsu+kihon)
 await events.hashchange()
 assert.match(result.text,/聚楽園駅で乗る.*名鉄名古屋で降りる.*電車の前のほうへ.*北改札を出る.*桜通口.*11番を通り過ぎ.*10番のりばで.*基幹2 猪高車庫行.*光ケ丘で降りる/s)
 assert.doesNotMatch(result.text,/降りたら右へ/)
 assert.doesNotMatch(result.text,/ButuCC|Wpcpey|円周率|CC BY-SA|元の写真/)
 assert(!all(result).some(e=>e.src?.includes('/photos/')))
 const indoor=all(result).find(e=>e.className==='concoursePreview')
 const maps=all(result).filter(e=>e.class==='concourse').map(e=>e['aria-label'])
 assert.equal(maps.length,4)
 assert.match(maps.join(' '),/B1.*北改札.*12番出口.*1F.*桜通口.*南側レーン中央入口.*10番のりば/)
 indoor.click()
 assert($('largeMap').open)
 $('largeMap').firstChild.click()
 assert(!$('largeMap').open)
 $('summary').click()
 assert.equal($('to').value,'光ケ丘（バス停）')
 $('source').value='▽08:00発【金山】\n｜地下鉄名城線左回り\n△08:25着【自由ヶ丘】\n｜徒歩\n▽08:29発【地下鉄自由ケ丘】\n｜名古屋市営バス 星丘11 星ケ丘行\n▼08:33着【光が丘（愛知県）】'
 await $('read').click()
 assert.match(result.text,/名城線.*自由ヶ丘で降りる.*2番出口を出て、バス停「地下鉄自由ケ丘」へ.*星丘11 08:29発 星ケ丘行.*光ケ丘で降りる/s)
 const real=fs.readFileSync('test/fixtures/navitime-bus.txt','utf8').replaceAll('\r\n','\n')
 function checkReal(){
  assert.match(result.text,/金山駅で乗る.*前から2両目5番ドア.*自由ヶ丘で降りる.*階段.*改札.*2番出口を出て、バス停「地下鉄自由ケ丘」1番のりばへ（約70m）.*16:36発 猪高車庫行.*名古屋市営 出入庫\(猪\.名\)・1番のりば.*前乗り・先払い.*16:42 光ケ丘で降りる.*愛知中学校/s)
  assert.match(result.text,/地下鉄自由ケ丘で乗る.*光ケ丘から目的地まで.*愛知中学校/s)
  const floors=all(result).filter(e=>e.class==='concourse')
  assert.equal(floors.length,4)
  assert.match(floors[0]['aria-label'],/B3/)
  assert.match(floors.at(-1)['aria-label'],/改札口.*2番出口/)
  assert(floors.every(svg=>svg.children.some(e=>e['data-route']==='walk')))
  assert.equal(all(result).find(e=>e.className==='exitSign').firstChild.text,'2')
  if(!store.has('nagoya-places-key'))assert.equal(walkingOrigin(),'35.17917,136.97646')
  assert.doesNotMatch(result.text,/案内板で確認|ほかの出口/)
 }
 navigator.clipboard.readText=async()=>real
 await $('paste').click()
 assert.equal($('status').text,'✓ 読み取れました\n金山 16:03 → 光ケ丘 16:42')
 checkReal()
 let openedMap
 window.open=url=>openedMap=new URL(url)
 all(result).find(e=>e.text==='バス停まで → 地図').click()
 assert.equal(openedMap.searchParams.get('destination'),'35.1754,136.9673')
 assert.equal(openedMap.searchParams.get('travelmode'),'walking')
 await import('../js/app.js?realBus')
 checkReal()
 location.hash='#t='+encodeURIComponent(real)
 await events.hashchange()
 assert.equal($('status').text,'✓ 読み取れました\n金山 16:03 → 光ケ丘 16:42')
 checkReal()
 $('source').value=real.replace('地下鉄自由ケ丘','長久手市役所')
 await $('read').click()
 assert.match(result.text,/バス乗り場は駅の案内板で確認/)
 assert.doesNotMatch(result.text,/バス停まで → 地図/)
 const unparsed='▽16:36発【未登録の停留所】\n｜　特殊な表記　ＡＢＣ\n▼16:42着【光ケ丘（愛知県）】'
 $('source').value=real.slice(0,real.indexOf('▼16:35'))+unparsed
 await $('read').click()
 assert.match(result.text,/金山駅で乗る.*自由ヶ丘で降りる/s)
 assert.ok(result.text.includes(unparsed))
 store.set('nagoya-places-key','dummy')
 const beforeBus=directions.length
 $('source').value=real
 await $('read').click()
 checkReal()
 assert.equal(directions.length,beforeBus+1)
 assert.deepEqual(directions.at(-1).body.origin.location.latLng,{latitude:35.17917,longitude:136.97646})
 directions.at(-1).reply(response('バス停からの道順'))
 await new Promise(resolve=>setImmediate(resolve))
 $('source').value=cityBus.replace('名古屋駅（バス停）','名古屋駅')
 await $('read').click()
 assert.match(result.text,/名古屋駅.*基幹2.*光ケ丘で降りる.*歩く道/s)
 assert.deepEqual(directions.at(-1).body.origin.location.latLng,{latitude:35.17917,longitude:136.97646})
 directions.at(-1).reply(response('バス停からの道順'))
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(result.text,/光ケ丘で降りる.*バス停からの道順.*愛知中学校/s)
 store.delete('nagoya-places-key')
 $('source').value=cityBus.replace('光ヶ丘','希望ケ丘四丁目')
 await $('read').click()
 assert.equal(walkingOrigin(),'35.17899,136.97419')
 $('source').value=cityBus.replace('光ヶ丘','不明な停留所')
 await $('read').click()
 assert.match(result.text,/不明な停留所.*で降りる.*バスを降りた → 地図/s)
 assert.doesNotMatch(result.text,/歩く道/)
 $('source').value='▽08:00発【金山】\n｜地下鉄名城線左回り\n▼08:25着【自由ヶ丘】'
 await $('read').click()
 assert.match(result.text,/自由ヶ丘で降りる.*愛知中学校.*徒歩ナビを開く/s)
 $('clear').click()
 await $('favorites').children[1].firstChild.click()
 assert.equal($('to').value,'栄')
 assert.doesNotMatch($('arrivals').text,/バス停/)
 $('clear').click()
 delete window.visualViewport
 const goals=[
  {name:'小学校',lat:35.02006,lon:136.89936},
  {name:'公園',lat:35.08819,lon:137.01365},
  {name:'三軒家付近',lat:35.1925,lon:137.00883},
  {name:'長久手',lat:35.18345,lon:137.04831},
  {name:'しあわせ村付近',lat:35.04203,lon:136.90644}
 ]
 store.set('nagoya-fav',JSON.stringify(goals.map(place=>({place}))))
 await import('../js/app.js?operators')
 async function chooseBusGoal(i){
  $('clear').click()
  await $('favorites').children[i].firstChild.click()
 }
 await chooseBusGoal(0)
 assert.match($('arrivals').text,/駅・.*大田小学校入口バス停・約0m・1日約8本$/)
 assert.doesNotMatch($('to').value,/バス停/)
 $('arrivals').children.at(-1).click()
 const caution='本数が少ないバス停です（1日約8本）。時刻を確かめてください。'
 assert.equal($('busReason').hidden,false)
 assert.equal($('busReason').text,caution)
 await import('../js/app.js?rareBus')
 assert.equal($('busReason').text,caution)
 await chooseBusGoal(1)
 assert.equal($('to').value,'みどりが丘公園（バス停）')
 assert.equal($('busReason').text,caution)
 await chooseBusGoal(2)
 await chooseBusGoal(3)
 assert.equal($('busReason').text,'本数は分からないので、時刻を確かめてください。')
 async function pasteBus(text){
  $('source').value=text
  await $('read').click()
  assert.match($('status').text,/読み取れました/)
 }
 await pasteBus('▽09:00発【藤が丘】\n｜名鉄バス 長久手方面\n▼09:20着【長久手市役所[名鉄バス]】')
 assert.match(result.text,/藤が丘.*名鉄バス 長久手方面.*長久手市役所で降りる/s)
 assert.equal(walkingOrigin(),'35.18345,137.04831')
 await import('../js/app.js?meitetsuBus')
 assert.match(result.text,/藤が丘.*名鉄バス.*長久手市役所で降りる/s)
 assert.equal(walkingOrigin(),'35.18345,137.04831')
 await pasteBus('長久手車庫→名鉄バス→長久手市役所')
 assert.match(result.text,/長久手車庫.*名鉄バス.*長久手市役所で降りる/s)
 await pasteBus('09:00 発 藤が丘 名鉄 2番のりば 長久手市役所行 中乗り/後払い 09:20 着 長久手市役所')
 assert.match(result.text,/藤が丘.*09:00発 長久手市役所行.*名鉄・2番のりば.*中乗り・後払い.*09:20 長久手市役所で降りる/s)
 await pasteBus('しあわせ村→北ルート 後乗り→聚楽園→名鉄常滑線→太田川')
 assert.match(result.text,/しあわせ村.*北ルート.*後乗り.*聚楽園で降りる.*聚楽園駅で乗る.*太田川で降りる/s)
 await pasteBus('栄→東山線→藤が丘→名鉄バス→尾張旭→名鉄瀬戸線→栄町')
 assert.match(result.text,/藤が丘で降りる.*名鉄バス.*尾張旭で降りる.*瀬戸線.*栄町で降りる/s)
 await pasteBus('栄→東山線→藤が丘→名鉄バス→尾張旭駅前→徒歩→尾張旭→名鉄瀬戸線→栄町')
 await import('../js/app.js?busToTrain')
 assert.match(result.text,/名鉄バス.*尾張旭駅前で降りる.*徒歩.*瀬戸線.*栄町で降りる/s)
 await chooseBusGoal(4)
 await pasteBus('▽08:00発【太田川】\n｜名鉄常滑線\n△08:05着【聚楽園】\n｜徒歩\n▽08:10発【聚楽園駅前】\n｜北ルート系統〔荒尾住宅-名和駅〕[東海市循環バス]\n▼08:15着【しあわせ村(東海市)〔らんらんバス〕】')
 assert.match(result.text,/聚楽園で降りる.*聚楽園駅前.*北ルート系統〔荒尾住宅-名和駅〕\[東海市循環バス\].*しあわせ村で降りる/s)
 assert.equal(walkingOrigin(),'35.04203,136.90644')
 await import('../js/app.js?ranran')
 assert.match(result.text,/聚楽園で降りる.*聚楽園駅前.*東海市循環バス.*しあわせ村で降りる/s)
 $('clear').click()
 store.set('nagoya-fav',JSON.stringify([{place:school}]))
 noBus=true
 await import('../js/app.js?withoutBus')
 await $('favorites').firstChild.firstChild.click()
 assert.equal($('to').value,'自由ヶ丘')
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 const googleStop={id:'fakeBus',displayName:{text:'仮の停留所（バス）'},location:{latitude:school.lat,longitude:school.lon}}
 store.set('nagoya-places-key','dummy')
 store.set('nagoya-fav',JSON.stringify([school,home,goals[0]].map(place=>({place}))))
 noBus=false
 await import('../js/app.js?localBusFirst')
 await chooseBusGoal(0)
 await flush()
 assert.equal(busQueries.length,0)
 await chooseBusGoal(2)
 await flush()
 assert.equal(busQueries.length,1)
 busQueries.shift()([{...googleStop,displayName:{text:'大田小学校入口バス停'},location:{latitude:goals[0].lat,longitude:goals[0].lon}}])
 await flush()
 assert.doesNotMatch($('to').value,/バス停/)
 noBus=true
 await import('../js/app.js?lateBus')
 await flush()
 assert.equal(busQueries.length,0)
 await chooseBusGoal(0)
 await flush()
 assert.equal($('busSearch').hidden,false)
 assert.equal($('to').value,'自由ヶ丘')
 $('arrivals').firstChild.click()
 busQueries.shift()([googleStop])
 await flush()
 assert.equal($('to').value,'自由ヶ丘')
 await chooseBusGoal(0)
 await flush()
 assert.equal(busQueries.length,0)
 await chooseBusGoal(2)
 await flush()
 await chooseBusGoal(1)
 busQueries.shift()([{...googleStop,location:{latitude:goals[0].lat,longitude:goals[0].lon}}])
 await flush()
 assert.equal($('to').value,'栄')
 assert.equal(busQueries.length,0)
 await import('../js/app.js?googleBus')
 await chooseBusGoal(0)
 await flush()
 busQueries.shift()([googleStop])
 await flush()
 assert.equal($('busSearch').hidden,true)
 assert.equal($('to').value,'仮の停留所（バス停）')
 assert.equal($('busCredit').hidden,false)
 assert.match($('arrivals').firstChild.text,/Google Maps/)
 assert.equal($('busReason').text,'本数は分からないので、時刻を確かめてください。')
 $('from').value='名古屋'
 $('from').oninput()
 $('departure').firstChild.children[1].firstChild.click()
 const manualBusLink=new URL($('navitime').href)
 assert.equal(manualBusLink.pathname,'/transfer/')
 assert.equal(manualBusLink.searchParams.get('orvStationCode'),'00008576')
 assert.equal(manualBusLink.searchParams.get('orvStationName'),'名古屋')
 assert.equal(manualBusLink.searchParams.has('dnvStationCode'),false)
 assert.equal(manualBusLink.searchParams.has('dnvStationName'),false)
 assert.match($('hint').text,/仮の停留所.*候補から選んで/)
 assert.doesNotMatch(store.get('nagoya-last'),/仮の停留所/)
 assert.deepEqual(JSON.parse(store.get('nagoya-last')).stations.at(-1).googleBus,{placeId:'fakeBus',lat:school.lat,lon:school.lon})
 busDetail={...googleStop,displayName:{text:'新しい停留所(バス)'}}
 await import('../js/app.js?restoreGoogleBus')
 assert.equal($('to').value,'新しい停留所（バス停）')
 await pasteBus('藤が丘→名鉄バス→新しい停留所')
 await flush()
 assert.deepEqual(directions.at(-1).body.origin.location.latLng,googleStop.location)
 const savedGoogleTrip=store.get('nagoya-last')
 busDetail={...googleStop,location:{latitude:35.17526,longitude:136.9668}}
 await import('../js/app.js?boardingGoogleBus')
 await pasteBus(real.replaceAll('地下鉄自由ケ丘','仮の停留所'))
 assert.match(result.text,/バス停「仮の停留所」1番のりばへ.*バス停まで → 地図.*Google Maps/s)
 store.set('nagoya-last',savedGoogleTrip)
 offline=true
 await import('../js/app.js?failedGoogleBus')
 assert.match($('status').text,/降りる所.*選び直/)
 assert.equal($('to').value,'')
 assert.equal(busQueries.length,0)
 await chooseBusGoal(0)
 await flush()
 assert.equal($('to').value,'自由ヶ丘')
 assert.equal($('busSearch').hidden,true)
 assert.equal($('status').text,'')

 // 別の案内を保存している端末でも、LINEのリンクが最優先。リロード用のURLは残す。
 const previousTrip=store.get('nagoya-last')
 location.href=fromLine.href
 await import('../js/app.js?fromLine')
 assert.equal(result.hidden,false)
 assert.match(result.text,/前から1両目1番ドア.*栄で降りる17:51着.*北改札口を出る.*10A番出口から外へ/)
 assert.equal(location.hash,fromLine.hash)
 assert.equal(store.get('nagoya-last'),previousTrip)
 // 共有リンクから終電を照会しても、元の案内と端末の検索履歴は変更しない。
 {
  const original=result.text
  const link=$('lastService')
  assert.equal(link.hidden,false)
  link.dataset={}
  const data={nagoyaLastService:'ready'}
  document.documentElement={dataset:data}
  link.onclick({currentTarget:link,isTrusted:true,button:0})
  const {id,requests}=JSON.parse(link.dataset.navitimeLast)
  assert.equal(requests.length,1)
  const request=requests[0].url
  assert.equal(new URL(request).searchParams.get('basis'),'3')
  const choices=[{text:'23:59 発 金山 名古屋市営名城線右回り 栄,大曽根方面 00:06 着 栄',places:['金山','栄']}]
  for(const key of ['stale',id]){
   data.nagoyaLastResult=JSON.stringify({id:key,index:0,request,choices})
   events['nagoya-last-result']()
   assert.equal($('lastTrips').text.includes('23:59'),key===id)
  }
  assert.match($('lastTrips').text,/終電.*金山.*栄.*23:59.*翌00:06/)
  $('lastBack').click()
  window.dispatchEvent=e=>events[e.type]?.()
  $('lastSheet').onclose()
  delete window.dispatchEvent
  delete document.documentElement
  assert.equal($('lastSheet').open,false)
  assert.equal(location.hash,fromLine.hash)
  assert.equal(result.text,original)
  assert.equal(store.get('nagoya-last'),previousTrip)
 }
 $('restart').click()
 assert.equal(location.hash,'')
 assert.equal(store.get('nagoya-last'),previousTrip)

 // 経路はバス停からもNAVITIMEで検索する。降車後の徒歩はアプリ内で続ける。
 {
  noBus=offline=false
  store.delete('nagoya-last')
  store.set('nagoya-fav',JSON.stringify([{place:{name:'愛知中学校',lat:35.18228,lon:136.97822}}]))
  await import('../js/app.js?tapBus')
  const schoolMap=$('arrivalMap').children[1]
  schoolMap.clientWidth=360
  schoolMap.clientHeight=340
  function origin(name){
   $('from').value=name
   $('from').oninput()
   $('departure').firstChild.children[1].firstChild.click()
  }
  origin('太田川')
  await $('favorites').firstChild.firstChild.click()
  const hikariPin=()=>schoolMap.children.at(-1).children.find(el=>el['aria-label']?.startsWith('光ケ丘（バス停）'))
  const originalPin=hikariPin()
  assert.equal(originalPin['aria-current'],'true')
  assert.match(originalPin.text,/381m/)
  assert.equal(JSON.parse(store.get('nagoya-last')).opened,false)
  const untrusted={isTrusted:false,preventDefault(){this.blocked=true}}
  originalPin.onclick(untrusted)
  assert.equal(untrusted.blocked,true)
  assert.equal(JSON.parse(store.get('nagoya-last')).opened,false)
  $('searchWhen').value='departure'
  $('searchWhen').onchange()
  $('searchTime').value='17:30'
  $('searchTime').onchange()
  const hit=hikariPin()
  tapPin(hit)
  const url=new URL(hit.href)
  assert.equal(url.searchParams.get('orvStationCode'),'00005479')
  assert.equal(url.searchParams.get('dnvStationCode'),'00191614')
  assert.equal(url.searchParams.get('hour'),'17')
  assert.equal(url.searchParams.get('minute'),'30')
  assert.equal(JSON.parse(store.get('nagoya-last')).opened,true)
  assert.equal($('navitime').className,'primary')
  $('clear').click()
  origin('自由ヶ丘')
  await $('favorites').firstChild.firstChild.click()
  const stationPin=schoolMap.children.at(-1).children.find(el=>el['aria-label']?.startsWith('自由ヶ丘駅'))
  assert.equal(stationPin.href,undefined)
  const direct={isTrusted:true,preventDefault(){this.blocked=true}}
  stationPin.onclick(direct)
  assert.equal(direct.blocked,true)
  assert.equal($('result').hidden,false)
  assert.match(result.text,/自由ヶ丘.*愛知中学校/s)
  assert.equal($('lastService').hidden,true)
  assert.equal(JSON.parse(store.get('nagoya-last')).walkOnly,true)
 }
})
