import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {places} from '../js/places.js'
import stations from '../data/stations.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}
import {unknown} from '../js/positions.js'
import {createRouter} from '../js/router.js'
import guide from '../data/station-guide.json' with {type:'json'}
import trips from '../data/trips.json' with {type:'json'}

test('日時は日付を全幅で先に配置し、交通手段だけを折りたたむ',()=>{
 const html=readFileSync('index.html','utf8')
 const css=readFileSync('css/style.css','utf8')
 assert.match(html,/id="picker" hidden>\s*<input id="date"[^>]*>\s*<input id="time"[^>]*>\s*<select id="type"/)
 assert.match(css,/#picker:not\(\[hidden\]\)\{[^}]*display:grid;grid-template-columns:3fr 2fr/)
 assert.match(css,/#date[^{}]*\{grid-column:1\/-1\}/)
 assert.match(html,/<details id="conditions">\s*<summary>こまかい条件[^]*?id="mode"[^]*?<\/details>\s*<label class="check">/)
 assert.match(html,/value="last">終電でかえる/)
})

// ネットワークやブラウザーなしで、時刻案が空のときの結果画面を操作する。
test('乗る位置の切替、階段がにがて、地図ボタンと折りたたみ',async t=>{
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.value=''}
  classList={toggle(){}}
  removeAttribute(k){delete this[k]}
  setAttribute(k,v){this[k]=v}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  focus(){}
  all(){return [this,...this.children.flatMap(n=>typeof n==='string'?[]:n.all())]}
 }
 const elements={},get=id=>elements[id]??=new Element(id)
 let worker,opened
 const groups=places(stations)
 const mie=groups.find(g=>g.name==='吹上'&&g.pref==='三重県')
 const oldPlace=({name,lat,lon})=>({name,lat,lon})
 const history=[{from:oldPlace(mie),to:oldPlace(groups.find(g=>g.name==='藤が丘'))}]
 const mocks={
  localStorage:{getItem:key=>key==='nagoya-recent'?JSON.stringify(history):null,setItem(){}},
  document:{getElementById:get,createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)},
  window:{open:url=>{opened=url}},navigator:{userAgent:'Windows',onLine:true},
  Worker:class{constructor(){worker=this}},matchMedia:()=>({matches:false}),
  setInterval(){},addEventListener(){}
 }
 for(const [key,value] of Object.entries(mocks)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  Object.defineProperty(globalThis,key,{value,configurable:true})
 }
 await import('../js/app.js?test')
 const mode=get('mode')
 mode.value='subway';mode.selectedOptions=[{textContent:'地下鉄'}];mode.onchange()
 assert.equal(get('modeSummary').textContent.trim(),'地下鉄')
 mode.value='';mode.onchange()
 assert.equal(get('modeSummary').textContent,'')
 worker.onmessage({data:{groups,meta,guide:{positions:stations.positions,links:[],platforms:{},exits:{}}}})
 const recent=get('recent').children[0]
 assert.equal(recent.textContent,'吹上 → 藤が丘')
 get('search').requestSubmit=()=>{}
 recent.onclick()
 assert.equal(get('from').value,'吹上')
 assert.equal(get('to').value,'藤が丘')
 get('from').oninput()
 const option=get('fromlist').children.find(n=>n.textContent==='吹上（三重県）')
 assert(option&&option.children[0].children.length)
 assert(!elements.feeds&&!elements.source)
 get('to').value='駅'
 get('to').oninput()
 assert.equal(get('tolist').children.length,11)
 get('tolist').children.at(-1).onclick()
 assert.equal(get('tolist').children.length,21)
 const report=(a,b,badge='jr')=>{
  const from=groups.find(x=>x.name===a&&x[badge]),to=groups.find(x=>x.name===b&&x[badge])
  const o={from,to,serial:0,serviceDate:'2027-01-04'}
  worker.onmessage({data:{o,routes:[],reason:'市バス・地下鉄だけでは行けません'}})
  return o
 }
 const all=()=>get('result').all()
 const find=text=>all().find(n=>n.textContent===text)
 get('from').value='藤が丘';get('from').oninput()
 get('fromlist').children[0].onclick()
 assert.equal(get('from').value,'藤が丘')
 const expired={from:groups.find(g=>g.name==='蟹町'),to:groups.find(g=>g.name==='藤が丘'),serial:0,serviceDate:'2027-01-01'}
 const reason='このバスの時刻表は12月31日で終わっています'
 worker.onmessage({data:{o:expired,routes:[],reason}})
 assert(find(reason)&&find('蟹町 → 藤が丘'))
 assert(get('recent').children.some(n=>n.textContent==='蟹町 → 藤が丘'))
 assert(all().some(n=>n.className==='maps'&&n.href.startsWith('https://www.google.com/maps/')))
 const {from,to}=report('刈谷','金山')
 assert(find('JRに乗るなら')&&find('いちばん前のほう'))
 get('lift').checked=true
 get('lift').onchange()
 assert(find('前より'))
 find('名鉄').onclick()
 assert(find('名鉄に乗るなら')&&!find('JRに乗るなら'))
 const maps=all().find(n=>n.className==='maps large')
 const params=new URL(maps.href).searchParams
 assert.equal(params.get('origin'),[from.lat,from.lon].join())
 assert.equal(params.get('destination'),[to.lat,to.lon].join())
 assert.equal(params.get('travelmode'),'transit')
 const details=all().find(n=>n.tag==='details')
 assert(!details.open&&details.all().filter(n=>n.tag==='a').length===4)
 assert.equal(all().filter(n=>n.tag==='a'&&!details.all().includes(n)).length,1)
 report('刈谷','坂下')
 assert(find(unknown)&&!all().some(n=>n.className==='train range'))
 report('千種','名古屋')
 assert(all().some(n=>n.className==='maps'))
 assert(find('桜通口・地下鉄へ → まん中あたり'))

 const station=groups.find(x=>x.name==='栄'&&x.rail)
 const ride={kind:'subway',from,to:{name:'栄',code:'H10'},intermediate:[],count:1,depart:600,arrive:605}
 function showRoute(legs,destination){
  const o={from,to:destination,serial:0,serviceDate:'2027-01-04'}
  worker.onmessage({data:{o,routes:[{legs,depart:600,arrive:608,walking:3,changes:0}]}})
 }
 showRoute([ride,{kind:'walk',from:ride.to,to:station,duration:3}],station)
 assert(find('次の 栄 で降りる'))
 assert(find('この駅から行きたい場所は？'))
 assert(!find('出口を出た'))
 const input=all().find(n=>n.tag==='input'),main=find('地図で道案内')
 assert(main.disabled)
 input.value='  栄 A&B  ';input.oninput()
 assert(!main.disabled&&main['aria-label'].includes('栄 A&B'))
 main.onclick()
 assert.equal(new URL(opened).searchParams.get('destination'),'栄 A&B')
 await t.test('地下直結は番号つき手順と小さな地図、屋外は出口ボタン',()=>{
  get('lift').checked=false
  const destination={name:'名古屋三越 栄店',lat:35.16832,lon:136.90766}
  const outbound={minutes:2,steps:['南改札口を出る','外に出ずに地下から入れます'],direct:true,fallback:'16'}
  const foot={kind:'walk',from:ride.to,to:destination,duration:3,outbound}
  showRoute([ride,foot],destination)
  assert(find('地下を2分ほど歩きます'))
  showRoute([{...ride,count:14},{...foot,outbound:{...outbound,minutes:0}}],destination)
  assert(find('14駅目の 栄 で降りる')&&find('改札を出てすぐです'))
  assert(find('地図で見る')&&!find('出口を出た'))
  assert(find('従来の駅出口から出る場合')&&find('駅の16番出口を使います。'))
  assert(all().some(n=>n.tag==='ol'&&n.children.length===2))
  find('地図で見る').onclick()
  assert.equal(new URL(opened).searchParams.get('destination'),'35.16832,136.90766')
  showRoute([ride,{...foot,outbound:{...outbound,direct:false,steps:['西改札口を出る','サカエチカのS6b出口から外へ出る']}}],destination)
  assert(all().indexOf(find('出口を出た'))>all().indexOf(find('サカエチカのS6b出口から外へ出る')))
  assert(find('出発地と目的地をGoogleに送ります'))
 })
 const stop=groups.find(x=>x.name==='高辻'&&x.bus)
 showRoute([{...ride,kind:'bus',to:stop}],stop)
 showRoute([{...ride,kind:'bus',to:stop,reserve:true,holidayWarning:true,operator:'東海市',nickname:'らんらんバス'}],stop)
 assert(find('予約・申し出が必要')&&find('年末年始は運休や変更の場合があります'))
 assert(find('東海市')&&find('らんらんバス'))
 assert(find('この先の行きたい場所は？')&&!find('バスを降りた'))
 assert(find('地図で道案内').disabled)
 assert(!find('のりば番号は現地で確認してください'))
 const bus={...ride,kind:'bus',to:stop,platform:'20',b:stop.ids[0]}
 const other={...stop,name:'別の目的地',lat:stop.lat+0.001,ids:[]}
 showRoute([bus,{kind:'walk',from:stop,to:other,duration:3}],other)
 assert(find('20 のりば'))
 const nav=find('バスを降りた')
 assert(nav['aria-label'].includes(other.name)&&nav.all().some(n=>n.tag==='svg'))
 nav.onclick()
 assert.equal(new URL(opened).searchParams.get('destination'),[other.lat,other.lon].join())
 await t.test('最終便の見出しと外部地図リンクを交通手段に合わせる',()=>{
  for(const [legs,name] of [[[bus],'終バス'],[[ride,bus],'終電・終バス'],[[ride],'終電']]){
   const o={from,to:stop,kind:'last',serial:0,serviceDate:'2027-01-04'}
   const last={legs,depart:600,arrive:608,walking:0,changes:legs.length-1}
   worker.onmessage({data:{o,last,routes:[last]}})
   assert(all().some(n=>n.className==='muted'&&n.textContent.endsWith(name)))
   assert(get('last').children[0].textContent.endsWith('の'+name))
   assert(find('Googleマップでルート・'+name+'を見る ↗'))
  }
 })
 await t.test('乗りかえの表示順・地図の起点・会社切替・帰りと終電',()=>{
  const router=createRouter({...stations,...trips,meta})
  worker.onmessage({data:{groups,meta,guide:{...guide,positions:stations.positions,links:stations.links}}})
  function connect(from,to,kind='plan'){
   const o={from,to,kind,serviceDate:'2026-12-25',departAt:600,serial:0}
   worker.onmessage({data:{o,connections:router.railConnections(o),routes:[]}})
  }
  const kariya=groups.find(g=>g.name==='刈谷'&&g.jr)
  connect(station,kariya)
  const nodes=all(),board=find('おすすめ乗り口'),change=find('金山でJRに乗りかえ')
  const map=nodes.find(n=>n.className==='maps large')
  assert(board&&change&&nodes.indexOf(board)<nodes.indexOf(change)&&nodes.indexOf(change)<nodes.indexOf(map))
  assert(nodes.some(n=>n.textContent?.includes('JR・名鉄への乗りかえが近い（南改札口）')))
  assert(find('東海道線（刈谷方面）')&&find('JRの時刻は下のボタンで'))
  assert(nodes.some(n=>n.className==='train range'))
  assert.equal(new URL(map.href).searchParams.get('origin'),[station.lat,station.lon].join())
  assert(!nodes.some(n=>n.textContent?.includes('合計')||n.textContent?.includes('だけでは行けません')))
  connect(station,groups.find(g=>g.name==='桑名'&&g.kintetsu))
  find('近鉄').onclick()
  assert(find('名古屋で近鉄に乗りかえ')&&all().some(n=>n.textContent?.includes('近鉄への乗りかえが近い')))
  connect(kariya,station)
  assert(find('金山から先は地下鉄 名城線 右回り（栄方面）'))
  assert(!all().some(n=>/\d+:\d+/.test(n.textContent)))
  connect(station,kariya,'last')
  assert(all().some(n=>n.textContent?.includes('終電は分かりません')))
  assert(all().some(n=>n.className==='maps large')&&!find('おすすめ乗り口'))
 })
})
