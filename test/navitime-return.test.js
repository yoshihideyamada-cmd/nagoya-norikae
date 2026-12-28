import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {bridgeVersion,readingRules} from '../js/navitime-bridge.js'
import {navitimeURL} from '../js/search.js'

const source=fs.readFileSync('js/navitime.user.js','utf8')
const key='nagoya-navitime-return'
const id='12345678-1234-1234-1234-123456789012'
const app='https://yoshihideyamada-cmd.github.io/nagoya-norikae/'
const navitime='https://www.navitime.co.jp/transfer/searchlist'
const flush=()=>new Promise(resolve=>setImmediate(resolve))

const otherId='87654321-1234-1234-1234-123456789012'

// 1つのSafariタブ上でのページ遷移を再現。GMとsessionStorageは遷移後も共有する。
function safari(background=false){
 let now=100000
 const values=new Map(),opened=[]
 const timers=[],session=new Map()
 const env={tab:{keep:'他の設定'},session,failSave:false,values,opened,tabId:42,closeAttempts:[]}
 async function tick(ms=0){
  const end=now+ms
  await flush()
  for(;;){
   timers.sort((a,b)=>a.at-b.at)
   if(!timers.length||timers[0].at>end)break
   const {at,fn}=timers.shift()
   now=at
   fn()
   await flush()
  }
  now=end
 }
 function load(url,storage=session,owner=env){
  const location=new URL(url),events=new Map(),window=new EventTarget(),replaced=[]
  const page={location,window,replaced}
  location.assign=href=>{location.href=href}
  location.replace=href=>{
   if(page.block==='throw')throw Error('navigation blocked')
   if(page.block==='ignore')return
   location.href=new URL(href,location).href
   replaced.push(location.href)
  }
  const summaries=['09','10'].map(hour=>({
   hour,dataset:{routeId:hour},matches:()=>false,
   times:{textContent:hour+':03→'+hour+':12'},
   querySelector(selector){return selector==='.departure-arrival-time'?this.times:null}
  }))
  const tabs=summaries.map(()=>{
   const parentElement={querySelectorAll:()=>items}
   const items=summaries.map(()=>({matches:s=>s==='.js-route-tab',parentElement}))
   return items
  })
  const stop=(time,place)=>({
   matches:selector=>selector.includes('.stop'),
   querySelector:selector=>({innerText:selector==='.place'?place:time})
  })
  const details=summaries.map(({hour})=>({children:[
   stop(hour+':03 発','名古屋'),
   {innerText:'名古屋市営東山線',matches:selector=>selector.includes('.vehicle')},
   stop(hour+':12 着','栄')
  ]}))
  const elements=new Map()
  const document={documentElement:{dataset:{}},
   addEventListener:(name,listener)=>events.set(name,listener),
   querySelectorAll:selector=>selector.includes('route-detail')?details:
    selector==='.js-route-tab'?tabs.flat():summaries,
   querySelector:()=>null,
   body:{append:element=>elements.set(element.id,element),prepend:element=>elements.set(element.id,element)},
   getElementById:id=>elements.get(id),
   createElement:tag=>({
    tag,style:{},children:[],setAttribute(k,v){this[k]=v},
    remove(){elements.delete(this.id)},
    append(element){this.children.push(element)},
    set textContent(value){this.text=value;this.children=[]},
    get textContent(){return this.text}
   })}
  vm.runInNewContext(source,{location,window,document,URL,URLSearchParams,AbortSignal,
   fetch:async()=>({ok:true,json:async()=>env.lookup||[]}),crypto:{randomUUID:()=>env.nextId||id},
   sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   GM:{...(background?{
    listValues:async()=>[...values.keys()],
    getValue:async k=>structuredClone(values.get(k)),
    setValue:async(k,v)=>{
     if(env.failResult&&v.state==='result')throw Error('write failed')
     values.set(k,structuredClone(v))
    },
    deleteValue:async k=>{values.delete(k)},
    openInTab:async (url,hidden)=>{
     if(env.failOpen)throw Error('tab blocked')
     opened.push({url,hidden})
     await env.opening
     return {id:env.tabId}
    },
    closeTab:async(...args)=>{
     env.closeAttempts.push({page,args})
     if(env.closeError==='reject')throw Error('tab unavailable')
     if(env.closeError==='ignore')return
     if(env.closeError==='hang')return new Promise(()=>{})
     if(args.length&&args[0]!==env.tabId)throw Error('unexpected target')
     page.closed=(page.closed||0)+1
     window.dispatchEvent(new Event('pagehide'))
     owner.tab={}
    }
   }:{}),
   getTab:async()=>structuredClone(owner.tab),saveTab:async value=>{
    if(env.failSave===true||env.failSave==='route'&&value[key]?.text)throw Error('storage unavailable')
    owner.tab=structuredClone(value)
   }},
   Event,Date:class extends Date{static now(){return now}},setTimeout:(fn,delay)=>timers.push({fn,at:now+delay})})
  function click(item,extra={}){
   let prevented=false
   events.get('click')({isTrusted:true,button:0,target:{closest:()=>item},preventDefault(){prevented=true},...extra})
   return prevented
  }
  return Object.assign(page,{summaries,tabs,details,click,dataset:document.documentElement.dataset,
   show:()=>window.dispatchEvent(new Event('pageshow')),notice:()=>elements.get('nagoya-route-status')})
 }
 return Object.assign(env,{load,tick,start:(ttl=60000)=>{
  session.set(key,id)
  env.tab[key]={id,expires:now+ttl}
  return load(navitime+'?returnTo=https%3A%2F%2Fexample.org%2F')
 }})
}

test('一覧から選んだ経路は公開先へ同じタブで自動復帰し、pageshowや再読込で二重受信しない',async()=>{
 const browser=safari(),original=browser.load(app)
 assert.equal(original.dataset.nagoyaAutoReturn,'ready')
 assert.equal(original.click({href:'https://example.org/transfer/searchlist'}),false)
 assert.equal(original.click({href:navitime}),true)
 await browser.tick()
 assert.equal(original.location.href,navitime)
 assert.equal(browser.session.get(key),id)
 assert.equal(browser.tab[key].id,id)
 const page=browser.load(navitime+'?returnTo=https%3A%2F%2Fexample.org%2F')
 page.click(page.summaries[0])
 await browser.tick(499)
 assert.deepEqual(page.replaced,[])
 assert.match(page.notice().textContent,/反映中/)
 assert.equal(page.notice().style.pointerEvents,'none')
 await browser.tick(1)
 assert.deepEqual(page.replaced,[app])
 const returned=browser.load(page.location.href)
 returned.show()
 returned.show()
 await browser.tick()
 assert.equal(returned.replaced.length,1)
 assert.equal(decodeURIComponent(returned.location.hash),'#t=09:03 発\n名古屋\n名古屋市営東山線\n09:12 着\n栄')
 assert.equal(returned.dataset.nagoyaNavitimeImport,'pending')
 assert.equal(browser.session.has(key),false)
 assert.deepEqual(browser.tab,{keep:'他の設定'})
 returned.location.hash=''
 returned.show()
 const reload=browser.load(app)
 await browser.tick(1000)
 assert.equal(returned.replaced.length,1)
 assert.deepEqual(reload.replaced,[])
})

test('複数ある詳細タブ列から連打や選び直しをしても最後に選んだ1件だけで戻る',async()=>{
 const browser=safari(),page=browser.start()
 for(const extra of [{isTrusted:false},{button:1},{metaKey:true},{ctrlKey:true},{shiftKey:true},{altKey:true}])
  page.click(page.summaries[0],extra)
 await browser.tick(1000)
 assert.equal(browser.tab[key].text,undefined)
 assert.deepEqual(page.replaced,[])
 page.click(page.tabs[0][0])
 await browser.tick(400)
 assert.match(browser.tab[key].text,/^09:03/)
 page.click(page.tabs[1][0])
 page.click(page.tabs[1][1])
 await browser.tick(100)
 assert.deepEqual(page.replaced,[])
 assert.match(browser.tab[key].text,/^10:03/)
 await browser.tick(400)
 assert.deepEqual(page.replaced,[app])
})

test('詳細の時刻や一覧件数が異なると保存済みの旧経路を取り消し、勝手に戻らない',async()=>{
 for(const mismatch of [
  page=>{page.summaries[1].times.textContent='10:03→10:13'},
  page=>{page.summaries[1].times.textContent='10:04→10:12'},
  page=>{page.summaries[1].times.textContent='0:03→0:12'},
  page=>{page.details.pop()},
  page=>{page.details[1].children[1].innerText='あ'.repeat(20001)}
 ]){
  const browser=safari(),page=browser.start()
  page.click(page.summaries[0])
  await browser.tick(100)
  mismatch(page)
  page.click(page.summaries[1])
  await browser.tick(1000)
  assert.deepEqual(page.replaced,[])
  assert.equal(browser.tab[key].text,undefined)
  assert.match(page.notice().textContent,/経路を確認できません/)
 }
})

test('詳細欄が遅れて表示されても照合してから復帰する',async()=>{
 const browser=safari(),page=browser.start()
 const detail=page.details.pop()
 page.click(page.tabs[1][1])
 await browser.tick(200)
 assert.equal(browser.tab[key].text,undefined)
 page.details.push(detail)
 await browser.tick(600)
 assert.match(browser.tab[key].text,/^10:03/)
 assert.deepEqual(page.replaced,[app])
})

test('時刻の先頭ゼロの有無は許容し、Safariの戻る操作が先なら自動遷移を重ねない',async()=>{
 const browser=safari(),original=browser.load(app)
 original.click({href:navitime})
 await browser.tick()
 const page=browser.load(navitime)
 page.summaries[0].times.textContent='9:03 → 9:12'
 page.click(page.summaries[0])
 await browser.tick(100)
 original.location.href=app
 original.show()
 await browser.tick(500)
 assert.match(decodeURIComponent(original.location.hash),/^#t=09:03/)
 assert.deepEqual(page.replaced,[])
 assert.equal(browser.tab[key],undefined)
})

test('有効期限・検索ID・保存した本文を再確認し、古い選択では戻らない',async()=>{
 for(const ttl of [-1,0,200]){
  const browser=safari(),page=browser.start(ttl)
  page.click(page.summaries[0])
  await browser.tick(1000)
  assert.deepEqual(page.replaced,[])
  const returned=browser.load(app)
  await browser.tick(1000)
  assert.deepEqual(returned.replaced,[])
 }
 for(const change of [{id:otherId},{text:'別の経路'}]){
  const browser=safari(),page=browser.start()
  page.click(page.summaries[0])
  await browser.tick(100)
  Object.assign(browser.tab[key],change)
  await browser.tick(1000)
  assert.deepEqual(page.replaced,[])
 }
})

test('保存失敗では自動復帰せず、選び直した後で正常に戻れる',async()=>{
 const browser=safari(),page=browser.start()
 browser.failSave=true
 page.click(page.summaries[0])
 await browser.tick(1000)
 assert.equal(browser.tab[key].text,undefined)
 assert.match(page.notice().textContent,/保存できません/)
 assert.deepEqual(page.replaced,[])
 browser.failSave=false
 page.click(page.summaries[1])
 await browser.tick(500)
 assert.deepEqual(page.replaced,[app])
 assert.match(browser.tab[key].text,/^10:03/)
})

test('選び直し後の本文が書き込めないとき、手動で戻っても旧経路を取り込まない',async()=>{
 const browser=safari(),page=browser.start()
 page.click(page.summaries[0])
 await browser.tick(100)
 assert.match(browser.tab[key].text,/^09:03/)
 browser.failSave='route'
 page.click(page.summaries[1])
 await browser.tick(1000)
 assert.match(page.notice().textContent,/保存できません/)
 assert.deepEqual(page.replaced,[])
 assert.equal(browser.tab[key].text,undefined)
 const returned=browser.load(app)
 await browser.tick(1000)
 assert.deepEqual(returned.replaced,[])
})

test('自動復帰が止まった場合は固定のリンクから復帰でき、別タブ・他の共有内容を上書きしない',async()=>{
 for(const block of ['throw','ignore']){
  const browser=safari(),page=browser.start()
  page.block=block
  page.click(page.summaries[0])
  await browser.tick(3000)
  const [link]=page.notice().children
  assert.equal(page.notice().style.pointerEvents,'auto')
  assert.equal(link.tag,'a')
  assert.equal(link.href,app)
  assert.deepEqual(page.replaced,[])
  const unrelated=browser.load(app,new Map([[key,otherId]]))
  const shared=browser.load(app+'#t=manual')
  await browser.tick(1000)
  assert.deepEqual(unrelated.replaced,[])
  assert.equal(shared.location.hash,'#t=manual')
  assert.equal(browser.tab[key].id,id)
  const resumed=browser.load(link.href)
  await browser.tick()
  assert.match(decodeURIComponent(resumed.location.hash),/^#t=09:03/)
  assert.equal(browser.tab[key],undefined)
 }
})

test('未照合のバス停は同名の鉄道駅・遠方・別事業者を避け、候補が競合したら検索を確定しない',async()=>{
 const home={lat:35.1925,lon:137.00883}
 const bus={name:'三軒家',...home,operators:['名鉄バス']}
 const row=(id,name,coord,types=['busstop'])=>({id,name,coord,types})
 const rows=[
  row('00122440','三軒家(板橋区)',{lat:35.787621,lon:139.685027}),
  row('00190995','三軒家〔名古屋市営バス〕',home),
  row('00525021','三軒家〔名鉄バス〕',{lat:35.19252,lon:137.00894}),
  row('00008576','三軒家',home,['station'])
 ]
 async function resolve(candidates,stop=bus){
  const location=new URL('https://www.navitime.co.jp/transfer/?orvStationCode=00008576&mtrplbus=1&basis=0&day=27&minute=23')
  location.replace=href=>{location.href=href}
  let tab={[key]:{id,expires:Date.now()+60000,stops:[{side:'dnv',bus:stop}]}}
  const status={}
  const fetches=[]
  vm.runInNewContext(source,{location,URL,URLSearchParams,AbortSignal,window:new EventTarget(),
   document:{addEventListener(){},getElementById:()=>status},
   GM:{getTab:async()=>tab,saveTab:async value=>{tab=value}},
   fetch:async url=>{
    fetches.push(new URL(url,'https://www.navitime.co.jp'))
    return {ok:true,json:async()=>candidates}
   }})
  await flush()
  return {location,tab,status,fetches}
 }
 const matched=await resolve(rows)
 assert.equal(matched.fetches.length,1)
 assert.equal(matched.fetches[0].searchParams.get('address'),'23')
 assert.equal(matched.location.pathname,'/transfer/searchlist')
 assert.equal(matched.location.searchParams.get('basis'),'0')
 assert.equal(matched.location.searchParams.get('day'),'27')
 assert.equal(matched.location.searchParams.get('minute'),'23')
 assert.equal(matched.location.searchParams.get('dnvStationCode'),'00525021')
 assert.equal(matched.location.searchParams.get('mtrplbus'),'1')
 assert.equal(matched.tab[key].id,id)
 const undecided=await resolve(rows,{...bus,operators:['名鉄バス','名古屋市営']})
 assert.equal(undecided.location.pathname,'/transfer/')
 assert.equal(undecided.location.searchParams.has('dnvStationCode'),false)
 assert.match(undecided.status.textContent,/三軒家.*一致を確認できません/)
})

const search=navitime+'?orvStationCode=00001879&dnvStationCode=00005479&basis=0'
async function startAuto(url=search){
 const browser=safari(),original=browser.load(app)
 assert.equal(original.dataset.nagoyaRouteChoices,'ready')
 assert(original.click({href:search,dataset:{navitimeChoices:'ready'}}))
 await browser.tick()
 assert.equal(original.location.href,search)
 return {browser,page:browser.load(url)}
}
test('同じ検索の全候補をタップなしでアプリに一度だけ渡す。URLに経路を残さない',async()=>{
 const {browser,page}=await startAuto()
 page.details[0].children[1].innerText+=' 時刻表'
 await browser.tick(370)
 assert.deepEqual(page.replaced,[])
 await browser.tick(20)
 assert.deepEqual(page.replaced,[app])
 const returned=browser.load(app)
 returned.show()
 await browser.tick()
 const {request,choices}=JSON.parse(returned.dataset.nagoyaCandidates)
 assert.equal(request,search)
 assert.equal(choices.length,2)
 assert.deepEqual(choices[1].places,['名古屋','栄'])
 assert.match(choices[0].text,/名古屋市営東山線/)
 assert.doesNotMatch(choices[0].text,/時刻表/)
 assert.deepEqual(returned.replaced,[])
 assert.equal(browser.session.has(key),false)
 assert.deepEqual(browser.tab,{keep:'他の設定'})
 const reload=browser.load(app)
 await browser.tick(1000)
 assert.equal(reload.dataset.nagoyaCandidates,undefined)
})
test('翌日以降の注記が先頭でも路線名・行先・駅数を保持する',async()=>{
 const {browser,page}=await startAuto()
 page.details[0].children[1].innerText='※経路結果は翌日以降の便となります\n名鉄常滑・空港線急行\n名鉄岐阜行\n３駅'
 page.details[1].children[1].innerText='※ 経路結果は翌日以降の便となります。 | ＪＲ中央本線快速 | 高蔵寺行 | ４駅'
 await browser.tick(600)
 const [meitetsu,jr]=browser.tab[key].choices
 assert.equal(meitetsu.text.split('\n')[2],'名鉄常滑・空港線急行 名鉄岐阜行 3駅')
 assert.equal(jr.text.split('\n')[2],'JR中央本線快速 高蔵寺行 4駅')
})
test('検索条件の不一致、欠けた詳細、同時刻で照合不能な別便、期限切れは自動で戻らない',async()=>{
 for(const change of ['date','detail','time','route','same','expired']){
  const {browser,page}=await startAuto(change==='date'?search+'&minute=10':search)
  if(change==='detail')page.details.pop()
  if(change==='time')page.summaries[1].times.textContent='10:03→10:15'
  if(change==='route')page.details[0].parentElement={dataset:{routeId:'other'}}
  if(change==='same')page.summaries[0].times.textContent=page.summaries[1].times.textContent
  if(change==='expired')browser.tab[key].expires=0
  await browser.tick(5000)
  assert.equal(browser.tab[key].choices,undefined,change)
  assert.deepEqual(page.replaced,[],change)
 }
})
test('一覧と詳細の並びが異なる場合は親要素のIDで照合。自動復帰直前の手選択を優先する',async()=>{
 const {browser,page}=await startAuto()
 for(const [i,d] of page.details.entries())d.parentElement={dataset:{routeId:page.summaries[i].hour}}
 page.details.reverse()
 await browser.tick(220)
 assert.match(browser.tab[key].choices[0].text,/^09:03/)
 page.click(page.summaries[1])
 await browser.tick(1000)
 assert.equal(browser.tab[key].choices,undefined)
 assert.match(browser.tab[key].text,/^10:03/)
 assert.deepEqual(page.replaced,[app])
})

test('改札と出口が徒歩の前にある場合も、徒歩区間とその先のバス乗り場を区別する',async()=>{
 const {browser,page}=await startAuto()
 const rows=page.details[0].children
 const vehicle=innerText=>({innerText,matches:s=>s.includes('.vehicle')})
 rows.splice(2,0,{matches:s=>s.includes('.stop'),
  querySelector:s=>({innerText:s==='.place'?'名鉄名古屋':'09:05 着 09:05 発'})},
  vehicle('北改札\n１０番口を出て直進\n徒歩\n570m\n10番のりば\nに向かう'),
  {matches:s=>s.includes('.stop'),querySelector:s=>({innerText:s==='.place'?'名古屋駅〔名古屋市営バスターミナル〕':'09:07 着 09:08 発'})},
  vehicle('名古屋市営 基幹２\n猪高車庫行\n運賃後払い'))
 await browser.tick(600)
 const text=browser.tab[key].choices[0].text
 assert.match(text,/名鉄名古屋\n徒歩\n09:07 着/)
 assert.match(text,/名古屋市営 基幹2 猪高車庫行 運賃後払い 10番のりば/)
})

const bgLink={href:search,dataset:{navitimeChoices:'ready',navitimeBackground:'ready'}}
const lastOpts={mode:'last',date:'2027-02-01',order:'4',speed:'100'}
const lastRail=navitimeURL('00001879','00005479','名古屋','栄',{...lastOpts,off:['mtrplbus','intercitybus']})+'&thrStationCode1=00004372'
const lastBus=navitimeURL('00191614','00001879','光ケ丘','名古屋駅',lastOpts)
const lastJobs=[{url:lastRail,buses:[null,null]},{url:lastBus}]
const batchId='22222222-3333-4444-8888-999999999999'
function lastFixture(requests=lastJobs){
 const browser=safari(true),home=browser.load(app)
 const button={id:'lastService',dataset:{navitimeLast:JSON.stringify({id:batchId,requests}),navitimeRules:readingRules}}
 const received=[],ordinary=[]
 home.window.addEventListener('nagoya-last-result',()=>{
  received.push(JSON.parse(home.dataset.nagoyaLastResult))
  delete home.dataset.nagoyaLastResult
 })
 for(const evt of ['start','candidates','no-result'])
  home.window.addEventListener('nagoya-navitime-'+evt,()=>ordinary.push(evt))
 return {browser,home,button,received,ordinary}
}
test('終便を調べるには背面機能と実タップが必要。全件が同じ有効な日付・指定先・終電条件なら起動',async()=>{
 assert.equal(safari().load(app).dataset.nagoyaLastService,undefined)
 const {browser,home,button,ordinary}=lastFixture()
 assert.equal(home.dataset.nagoyaLastService,'ready')
 for(const extra of [{isTrusted:false},{defaultPrevented:true},{button:1},{metaKey:true},{altKey:true},{ctrlKey:true},{shiftKey:true}])
  assert.equal(home.click(button,extra),false)
 const invalid=[
  [],[...lastJobs,lastJobs[0]],[lastJobs[0],{url:lastRail}],
  Array.from({length:9},(_,i)=>({url:lastRail.replace('00005479','0000547'+i)})),
  [{url:lastBus,buses:[{name:'栄',lat:35,lon:137,operators:[]},null]}],
  [{url:navitimeURL(undefined,undefined,'','',lastOpts)}],
  ...['https://example.org/',lastBus.replace('searchlist','foo'),lastBus+'#foo',lastBus+'&foo=1',
   lastBus+'&thrStationCode4=00004372',lastBus+'&thrStationCode1=abc',
   lastBus.replace('basis=3','basis=1'),lastBus+'&basis=0',lastBus.replace('00191614','123'),
   lastBus.replace('day=01','day=31'),lastBus.replace('day=01','day=02'),lastBus.replace('hour=00','hour=15')]
   .map(url=>[lastJobs[0],{url}])
 ]
 for(const raw of ['{',JSON.stringify({id:'not-a-uuid',requests:lastJobs}),...invalid.map(requests=>JSON.stringify({id,requests}))]){
  button.dataset.navitimeLast=raw
  home.click(button)
  await browser.tick()
  assert.equal(browser.opened.length,0,raw)
 }
 assert.deepEqual(ordinary,[])
})
test('終電と未照合の終バスを順番に一度ずつ検索。通常の経路を上書きせず区間番号と元のURLを返す',async()=>{
 const bus={name:'栄',lat:35.168,lon:136.908,operators:['名古屋市営']}
 const href=navitimeURL('00001879',undefined,'名古屋','栄',lastOpts)
 const {browser,home,button,received,ordinary}=lastFixture([lastJobs[0],{url:href,buses:[null,bus]}])
 browser.lookup=[{name:'栄〔名古屋市営バス〕',types:['shuttle_busstop'],id:'00999999',coord:bus}]
 assert(home.click(button))
 await browser.tick()
 assert.equal(browser.opened.length,1)
 home.click(button)
 await browser.tick()
 assert.equal(browser.opened.length,1)
 browser.nextId=otherId
 for(const [i,url] of [lastRail,href].entries()){
  const owner={tab:{}},session=new Map()
  const load=url=>browser.load(url,session,owner)
  assert.equal(browser.opened.length,i+1)
  assert.equal(browser.opened[i].hidden,true)
  assert.equal(browser.opened[i].url,app+'safari.html#nagoya-search='+(i?otherId:id))
  const relay=load(browser.opened[i].url)
  await browser.tick()
  assert.deepEqual(relay.replaced,[url])
  assert.deepEqual(owner.tab[key].rules,JSON.parse(readingRules))
  let page=load(url)
  if(i){
   await browser.tick()
   assert.equal(new URL(page.replaced[0]).searchParams.get('dnvStationCode'),'00999999')
   page=load(page.replaced[0])
  }
  await browser.tick(250)
  assert.equal(page.closed,1)
  assert.equal(received.length,i+1)
  const {choices,...meta}=received[i]
  assert.equal(choices.length,2)
  assert.deepEqual(meta,{id:batchId,index:i,request:url})
 }
 await browser.tick(26000)
 assert.equal(browser.values.size,0)
 assert.equal(browser.session.has(key),false)
 assert.equal(home.location.href,app)
 assert.equal(home.dataset.nagoyaCandidates,undefined)
 assert.deepEqual(ordinary,[])
 assert.equal(received.length,2)
 assert(home.click(bgLink))
 await browser.tick()
 assert.deepEqual(ordinary,['start'])
})
test('両端が未照合でURLが同じでも別のバス停は区別。1件の失敗・期限切れでほかの区間を失わない',async()=>{
 const url=navitimeURL(undefined,undefined,'','',lastOpts)
 const stop=name=>({name,lat:35,lon:137,operators:['名古屋市営']})
 const a=stop('栄'),b=stop('光ケ丘'),c=stop('名古屋駅')
 const {browser,home,button,received,ordinary}=lastFixture([{url,buses:[a,b]},{url,buses:[a,c]}])
 browser.failOpen=true
 home.click(button)
 await browser.tick()
 assert.deepEqual(received,[0,1].map(index=>({id:batchId,index,request:url,choices:[]})))
 browser.failOpen=false
 home.click(button)
 await browser.tick(24999)
 assert.equal(browser.opened.length,1)
 browser.nextId=otherId
 await browser.tick(1)
 assert.equal(browser.opened.length,2)
 assert.deepEqual(received[2],received[0])
 assert.deepEqual([...browser.values.values()][0].stops.map(s=>s.bus),[a,c])
 await browser.tick(25000)
 assert.deepEqual(received[3],received[1])
 assert.deepEqual(ordinary,[])
 assert.equal(browser.values.size,0)
})
test('終便照会の途中で閉じる・ページを離れると追加検索をやめる。現在の通常検索の中止とは分離',async()=>{
 for(const mode of ['cancel','pagehide','pending','removed']){
  const {browser,home,button,received,ordinary}=lastFixture()
  let release
  if(mode==='pending')browser.opening=new Promise(resolve=>{release=resolve})
  home.click(button)
  await browser.tick()
  assert.equal(browser.opened.length,1)
  if(mode==='pagehide')home.window.dispatchEvent(new Event('pagehide'))
  else{
   delete button.dataset.navitimeLast
   if(mode!=='removed')home.window.dispatchEvent(new Event('nagoya-last-cancel'))
  }
  release?.()
  await browser.tick(26000)
  assert.equal(browser.opened.length,1)
  assert.equal(browser.values.size,0)
  assert.equal(browser.session.has(key),false)
  assert.deepEqual(received,[])
  assert.deepEqual(ordinary,[])
  if(mode==='pagehide')continue
  browser.nextId=otherId
  home.click(bgLink)
  home.window.dispatchEvent(new Event('nagoya-last-cancel'))
  await browser.tick()
  assert.deepEqual(ordinary,['start'])
  assert.equal(browser.opened.length,2)
  assert.equal(browser.session.get(key),otherId)
 }
})
async function backgroundSearch(change,link=bgLink){
 const browser=safari(true),home=browser.load(app)
 const results=[]
 assert.equal(home.dataset.nagoyaBackground,'ready')
 assert.equal(home.dataset.nagoyaTabCleanup,'ready')
 for(const evt of ['start','candidates','no-result'])
  home.window.addEventListener('nagoya-navitime-'+evt,()=>results.push(evt))
 change?.(browser)
 assert(home.click(link))
 await browser.tick()
 const child={tab:{},storage:new Map()}
 const loadChild=url=>browser.load(url,child.storage,child)
 return {browser,home,results,child,loadChild}
}
test('背面の専用タブで検索し、呼び出し元の画面・URL・他のタブを変えずに候補を一度受信',async()=>{
 const {browser,home,results,child,loadChild}=await backgroundSearch()
 assert.deepEqual(results,['start'])
 assert.equal(browser.opened.length,1)
 const [{url,hidden}]=browser.opened
 assert.equal(hidden,true)
 assert.equal(url,app+'safari.html#nagoya-search='+id)
 assert.equal(browser.values.size,1)
 // 検索中の元タブに同じ中継URLが読み込まれても、専用タブにはならない。
 const sourceTab=browser.load(url)
 await browser.tick()
 assert.deepEqual(sourceTab.replaced,[])
 assert.equal(sourceTab.closed,undefined)
 const relay=loadChild(url)
 await browser.tick()
 assert.deepEqual(relay.replaced,[search])
 assert.equal(child.tab[key].background,true)
 assert.deepEqual(browser.tab,{keep:'他の設定'})
 // 既に引き受けた検索の中継URLは、別のタブで再利用できない。
 const replay=browser.load(url,new Map(),{tab:{}})
 const unrelated=browser.load(search,new Map(),{tab:{}})
 const page=loadChild(search)
 await browser.tick(310)
 assert.deepEqual(results,['start','candidates'])
 assert.equal(page.closed,1)
 assert.deepEqual(browser.closeAttempts,[{page,args:[42]}])
 assert.equal(child.tab[key],undefined)
 assert.deepEqual(page.replaced,[])
 assert.equal(home.location.href,app)
 assert.deepEqual(home.replaced,[])
 assert.deepEqual(replay.replaced,[])
 assert.equal(replay.closed,undefined)
 assert.equal(unrelated.closed,undefined)
 assert.deepEqual(unrelated.replaced,[])
 const payload=JSON.parse(home.dataset.nagoyaCandidates)
 assert.equal(payload.request,search)
 assert.equal(payload.choices.length,2)
 assert.deepEqual(payload.choices[0].places,['名古屋','栄'])
 assert.equal(browser.session.has(key),false)
 assert.equal(browser.values.size,0)
 home.show()
 await browser.tick(30000)
 assert.deepEqual(results,['start','candidates'])
})
test('専用タブが最初の終了操作後も残ったら、自分自身だけを閉じ直す',async()=>{
 for(const error of ['reject','ignore','hang']){
  const {browser,home,results,loadChild}=await backgroundSearch(b=>{b.closeError=error})
  loadChild(browser.opened[0].url)
  await browser.tick()
  const page=loadChild(search)
  await browser.tick(400)
  assert.deepEqual(results,['start','candidates'])
  assert.equal(page.closed,undefined)
  browser.closeError=undefined
  await browser.tick(30000)
  assert.equal(home.closed,undefined)
  assert.equal(page.closed,1)
  assert.deepEqual(browser.closeAttempts,[{page,args:[42]},{page,args:[]}])
  assert.equal(browser.values.size,0)
 }
})
test('専用タブの再試行中でも移動・ページ離脱・別の検索があれば自動終了を止める',async()=>{
 for(const change of ['move','leave','replace']){
  const {browser,loadChild,child}=await backgroundSearch(b=>{b.closeError='ignore'})
  loadChild(browser.opened[0].url)
  await browser.tick()
  const page=loadChild(search)
  await browser.tick(400)
  if(change==='move')page.location.href=search+'&minute=40'
  if(change==='leave')page.window.dispatchEvent(new Event('pagehide'))
  if(change==='replace')child.tab[key].id=otherId
  browser.closeError=undefined
  await browser.tick(30000)
  assert.equal(page.closed,undefined)
  assert.deepEqual(browser.closeAttempts,[{page,args:[42]}])
 }
})
test('拡張が両方の終了要求を拒否しても、元のアプリを残して専用ページから終了を試す',async()=>{
 const {browser,home,loadChild,results}=await backgroundSearch(b=>{b.closeError='reject'})
 loadChild(browser.opened[0].url)
 await browser.tick()
 const page=loadChild(search)
 page.window.close=()=>{page.closed=true}
 home.window.close=()=>{home.closed=true}
 await browser.tick(30000)
 assert.deepEqual(results,['start','candidates'])
 assert.deepEqual(browser.closeAttempts,[{page,args:[42]},{page,args:[]}])
 assert.equal(home.closed,undefined)
 assert.equal(page.closed,true)
})
test('終了前に同じタブを他の用途に使ったら、元の検索URLを手動で再表示しても閉じない',async()=>{
 const {browser,loadChild}=await backgroundSearch()
 loadChild(browser.opened[0].url)
 await browser.tick()
 const page=loadChild(search)
 await browser.tick(50)
 page.location.hash='#other'
 await browser.tick(1000)
 page.window.dispatchEvent(new Event('pagehide'))
 loadChild(search)
 await browser.tick(30000)
 assert.deepEqual(browser.closeAttempts,[])
})
test('候補が揃う前の中止、候補の保存失敗でも該当する専用タブだけを閉じる',async()=>{
 for(const cancel of [true,false]){
  const {browser,home,loadChild,results}=await backgroundSearch(b=>{b.failResult=!cancel})
  loadChild(browser.opened[0].url)
  await browser.tick()
  const page=loadChild(search)
  if(cancel){
   page.details.length=0
   await browser.tick(100)
   browser.session.delete(key)
  }
  await browser.tick(900)
  assert.deepEqual(browser.closeAttempts,[{page,args:[42]}])
  assert.equal(home.closed,undefined)
  await browser.tick(30000)
  assert.deepEqual(results,cancel?['start']:['start','no-result'])
  assert.equal(browser.values.size,0)
 }
})
test('openInTabの応答より中継の読み込みが早くても、タブ情報を照合後に起動する',async()=>{
 let release
 const {browser,results,loadChild}=await backgroundSearch(b=>{b.opening=new Promise(resolve=>{release=resolve})})
 const relay=loadChild(browser.opened[0].url)
 await browser.tick(200)
 assert.deepEqual(relay.replaced,[])
 release()
 await browser.tick(150)
 assert.deepEqual(relay.replaced,[search])
 const page=loadChild(search)
 await browser.tick(1000)
 assert.deepEqual(results,['start','candidates'])
 assert.deepEqual(browser.closeAttempts,[{page,args:[42]}])
})
test('中継の読み込み中に検索を中止したら、中継タブだけを閉じてNAVITIMEは開かない',async()=>{
 let release
 const {browser,results,loadChild}=await backgroundSearch(b=>{b.opening=new Promise(resolve=>{release=resolve})})
 const relay=loadChild(browser.opened[0].url)
 await browser.tick(100)
 browser.session.delete(key)
 release()
 await browser.tick(30000)
 assert.deepEqual(relay.replaced,[])
 assert.deepEqual(results,['start'])
 assert.equal(browser.values.size,0)
 assert.deepEqual(browser.closeAttempts,[{page:relay,args:[]}])
})
test('タブIDが不明なときは別タブを指定せず専用ページからのみ終了する',async()=>{
 for(const tabId of [0,-1,undefined,'42']){
  const {browser,loadChild}=await backgroundSearch(b=>{b.tabId=tabId})
  loadChild(browser.opened[0].url)
  await browser.tick()
  const page=loadChild(search)
  await browser.tick(30000)
  assert.deepEqual(browser.closeAttempts,[{page,args:[]}])
 }
})
test('検索の期限が来た後に読み込まれた専用タブも閉じる。通常のNAVITIMEには触らない',async()=>{
 const {browser,loadChild,home,results}=await backgroundSearch()
 loadChild(browser.opened[0].url)
 await browser.tick(26000)
 const page=loadChild(search)
 const existing=browser.load(search,new Map(),{tab:{}})
 await browser.tick(1000)
 assert.deepEqual(results,['start','no-result'])
 assert.equal(home.closed,undefined)
 assert.equal(existing.closed,undefined)
 assert.deepEqual(browser.closeAttempts,[{page,args:[42]}])
})
test('背面検索中に条件変更・中止・別タブへの遷移が起きても前の条件の結果は反映しない',async()=>{
 for(const change of ['cancel','leave','request','other','expired','route','unmatched']){
  const {browser,home,results,child,loadChild}=await backgroundSearch()
  const [{url}]=browser.opened
  loadChild(url)
  await browser.tick()
  const page=loadChild(change==='other'?search+'&minute=10':search)
  await browser.tick(50)
  const job=[...browser.values.values()][0]
  if(change==='cancel')browser.session.delete(key)
  if(change==='leave')home.window.dispatchEvent(new Event('pagehide'))
  if(change==='request')job.request=search+'&minute=30'
  if(change==='expired')job.expires=0
  if(change==='route')page.details.pop()
  if(change==='unmatched')child.tab[key].id=otherId
  await browser.tick(30000)
  assert.deepEqual(results,['cancel','leave'].includes(change)?['start']:['start','no-result'],change)
  assert.equal(home.location.href,app)
  assert.equal(home.dataset.nagoyaCandidates,undefined)
  assert.equal(browser.values.size,0)
  assert.equal(browser.opened.length,1)
  if(['other','unmatched'].includes(change))assert.equal(page.closed,undefined)
  if(['route','cancel','leave'].includes(change))assert.equal(page.closed,1)
 }
})
test('背面タブを開けない・許可がない場合は自動再検索せず、同じ画面で検索をやり直せる',async()=>{
 for(const failed of [true,false]){
  const {browser,home,results}=await backgroundSearch(b=>{b.failOpen=failed})
  await browser.tick(30000)
  assert.deepEqual(results,['start','no-result'])
  assert.equal(browser.values.size,0)
  assert.equal(browser.opened.length,failed?0:1)
  assert.equal(home.location.href,app)
  assert.equal(browser.session.has(key),false)
  browser.failOpen=false
  assert(home.click(bgLink))
  await browser.tick()
  assert.equal(browser.opened.length,failed?1:2)
  assert.deepEqual(results,['start','no-result','start'])
 }
})
test('拡張が旧版またはWeb版を指定した場合は既存の同一タブで検索する',async()=>{
 for(const [enabled,choices] of [[false,true],[true,false]]){
  const browser=safari(enabled),home=browser.load(app)
  assert(home.click({href:search,dataset:{...bgLink.dataset,navitimeChoices:choices?'ready':'off'}}))
  await browser.tick()
  assert.equal(home.location.href,search)
  assert.equal(browser.opened.length,0)
  assert.equal(browser.values.size,0)
 }
})
test('Web版の手選択と背景検索失敗後の同一タブ再検索は、自動終了せずに元の画面に復帰する',async()=>{
 for(const manual of [true,false]){
  const browser=safari(true),home=browser.load(app)
  home.click({href:search,dataset:{navitimeChoices:manual?'off':'ready',navitimeBackground:'off'}})
  await browser.tick()
  const page=browser.load(home.location.href)
  if(manual)page.click(page.summaries[0])
  await browser.tick(1000)
  assert.deepEqual(page.replaced,[app])
  const returned=browser.load(page.location.href)
  await browser.tick(30000)
  if(manual)assert.equal(returned.dataset.nagoyaNavitimeImport,'pending')
  else assert.equal(JSON.parse(returned.dataset.nagoyaCandidates).choices.length,2)
  assert.deepEqual(browser.closeAttempts,[])
  assert.equal(browser.opened.length,0)
 }
})

test('中止後に遅れて表示された専用タブは破棄し、無関係なタブの照合情報には触れない',async()=>{
 const {browser,home,results,loadChild}=await backgroundSearch()
 const [{url}]=browser.opened
 loadChild(url)
 await browser.tick()
 browser.session.delete(key)
 await browser.tick(500)
 const child=loadChild(search)
 const state={tab:{[key]:{id:otherId,expires:900000}}}
 const ordinary=browser.load(search,new Map(),state)
 await browser.tick(500)
 assert.equal(child.closed,1)
 assert.equal(ordinary.closed,undefined)
 assert.equal(state.tab[key].id,otherId)
 assert.equal(home.dataset.nagoyaCandidates,undefined)
 assert.equal(browser.values.size,0)
 assert.deepEqual(results,['start'])
})

test('背面で路線バスの照合先に移った場合も最初の検索条件と同じリクエストとして一度だけ受け取る',async()=>{
 const bus={name:'栄',lat:35.168,lon:136.908,operators:['名古屋市営']}
 const href='https://www.navitime.co.jp/transfer/?orvStationCode=00001879&dnvStationName='+encodeURIComponent(bus.name)+'&basis=1&hour=12'
 const link={href,dataset:{...bgLink.dataset,navitimeBusStops:JSON.stringify([null,bus])}}
 const {browser,home,results,loadChild}=await backgroundSearch(b=>{
  b.lookup=[{name:'栄〔名古屋市営バス〕',types:['shuttle_busstop'],id:'00999999',coord:bus}]
 },link)
 loadChild(browser.opened[0].url)
 await browser.tick()
 const form=loadChild(href)
 await browser.tick(1000)
 assert.equal(form.replaced.length,1)
 assert.equal(form.closed,undefined)
 const searchURL=new URL(form.replaced[0])
 assert.equal(searchURL.pathname,'/transfer/searchlist')
 assert.equal(searchURL.searchParams.get('dnvStationCode'),'00999999')
 assert.equal(searchURL.searchParams.get('basis'),'1')
 assert.equal(searchURL.searchParams.get('hour'),'12')
 const page=loadChild(form.replaced[0])
 await browser.tick(1000)
 assert.deepEqual(results,['start','candidates'])
 assert.equal(JSON.parse(home.dataset.nagoyaCandidates).request,href)
 assert.equal(home.location.href,app)
 assert.equal(page.closed,1)
 assert.equal(browser.values.size,0)
})

test('Safariの途中終了で残った期限切れの連携だけを片付ける',async()=>{
 const browser=safari(true)
 const old=key+':background:'+id,active=key+':background:'+otherId
 browser.values.set(old,{id,expires:0})
 browser.values.set(active,{id:otherId,expires:Date.now()+99999})
 browser.values.set('other',{expires:0})
 browser.load(app)
 await browser.tick()
 assert.equal(browser.values.has(old),false)
 assert.equal(browser.values.has(active),true)
 assert.equal(browser.values.has('other'),true)
})

// スマホの検索一覧にはIDがあり、各詳細はIDなしの見出しと本文が同じliに入る。
// 聚楽園→栄で実際に同じ08:52発・09:21着の候補が2件並ぶ構成を再現する。
function mobileResults(page,options={}){
 const label=textContent=>({textContent,innerText:textContent})
 const train='名鉄常滑・空港線準急\n新鵜沼行'
 const kanayama=['金山','09:05着 09:14発','名古屋市営名城線\n４番ホーム']
 const routes=[
  [610,'09:21',train,kanayama],
  [options.sameFare?610:670,'09:21',train,
   ['名鉄名古屋','09:10着 09:10発','北改札・中改札（南口）\n徒歩223m'],
   ['名古屋','09:16着 09:17発','名古屋市営東山線\n藤が丘行']]
 ]
 if(options.twin)routes[1]=[610,'09:21','別の列車\n新鵜沼行',kanayama]
 if(options.bus)routes.push([670,'09:39',train,
  ['名鉄名古屋','09:10着 09:10発','南改札\n北野エース連絡口を出て直進\n徒歩250m\n3F/4番のりばに向かう'],
  ['名鉄バスセンター','09:16着 09:20発','名鉄バス [32]\nトヨタ博物館前行\n運賃後払い'],
  ['栄〔基幹バス・大津通〕','09:35着 09:35発','徒歩309m\n1番口に向かう']])
 const stop=(name,at)=>({
  matches:s=>s.includes('.stop'),
  querySelector:s=>s==='.place'?label(name):s==='.time-list'?label(at):null
 })
 const vehicle=innerText=>({innerText,matches:s=>s.includes('.vehicle')})
 const summary=(cost,end)=>({
  matches:()=>false,
  querySelector:s=>s==='.departure-arrival-time'?label('08:52→'+end):
   s==='.price'?label(cost+'円 |'):null
 })
 page.summaries.length=page.details.length=0
 for(const [i,[price,end,first,...mid]] of routes.entries()){
  const via=mid.map(([name])=>label(name))
  page.summaries.push({...summary(price,end),dataset:{routeId:'plan-'+i},
   querySelectorAll:s=>s==='.via-station-name'?via:[]})
  const head=summary(i===0&&options.wrongPrice?620:price,end)
  const children=[stop('聚楽園','08:52発'),vehicle(first),
   ...mid.flatMap(([name,at,line])=>[stop(name,at),vehicle(line)]),stop('栄',end+'着')]
  if(options.missing&&i===1)children[1].innerText=''
  page.details.unshift({children,
   parentElement:{querySelector:s=>s===':scope > .summary-area > .route-summary'?head:null},
   querySelectorAll:s=>s===':scope > .stop .place'?[label('聚楽園'),...via,label('栄')]:[]})
 }
}

test('同時刻の金山経由610円と名古屋経由670円は、詳細の並びが逆でも正しい運賃・乗換順で受け取る',async()=>{
 const {browser,loadChild,home,results}=await backgroundSearch()
 loadChild(browser.opened[0].url)
 await browser.tick()
 const page=loadChild(search)
 mobileResults(page,{bus:true})
 await browser.tick(500)
 assert.deepEqual(results,['start','candidates'])
 const {choices}=JSON.parse(home.dataset.nagoyaCandidates)
 assert.deepEqual(choices.map(c=>[c.price,...c.places]),[
  ['610円','聚楽園','金山','栄'],
  ['670円','聚楽園','名鉄名古屋','名古屋','栄'],
  ['670円','聚楽園','名鉄名古屋','名鉄バスセンター','栄〔基幹バス・大津通〕','栄']
 ])
 assert.match(choices[0].text,/金山\n名古屋市営名城線/)
 assert.match(choices[1].text,/名鉄名古屋\n徒歩\n09:16 着\n09:17 発\n名古屋\n名古屋市営東山線/)
 assert.match(choices[2].text,/名鉄バスセンター\n名鉄バス \[32\][^\n]*4番のりば\n09:35 着/)
 assert.match(choices[2].text,/栄〔基幹バス・大津通〕\n徒歩\n09:39 着\n栄$/)
 assert.equal(page.closed,1)
})

test('乗換駅に隣接した同じホーム乗換の注記は経由駅照合にも案内にも含めない',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page,{sameFare:true})
 const detail=page.details[1],stop=detail.children[2]
 const label={textContent:'金山同じホーム乗換',innerText:'金山同じホーム乗換',
  querySelector:s=>s==='.section-name'?{textContent:'金山'}:null}
 const query=stop.querySelector,all=detail.querySelectorAll
 stop.querySelector=s=>s==='.place'?label:query(s)
 detail.querySelectorAll=s=>all(s).map(n=>n.textContent==='金山'?label:n)
 await browser.tick(500)
 const {choices}=browser.tab[key]
 assert.deepEqual(Array.from(choices[0].places),['聚楽園','金山','栄'])
 assert.doesNotMatch(choices[0].text,/同じホーム乗換/)
})

test('時刻も金額も同じときは経由駅を照合し、GMの保存でキー順が変わっても自動復帰する',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page,{sameFare:true})
 let tab=browser.tab
 Object.defineProperty(browser,'tab',{get(){return tab},set(value){
  tab=value
  const current=tab[key]
  if(current?.choices)current.choices=current.choices.map(({text,places,price})=>({price,places,text}))
 }})
 await browser.tick(500)
 assert.deepEqual(page.replaced,[app])
 const returned=browser.load(app)
 await browser.tick()
 const {choices}=JSON.parse(returned.dataset.nagoyaCandidates)
 assert.deepEqual(choices.map(c=>[c.price,c.places[1]]),[['610円','金山'],['610円','名鉄名古屋']])
})

test('詳細IDなしで時刻・運賃・経由駅がすべて同じでも各詳細を独立して読む',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page,{twin:true})
 await browser.tick(500)
 assert.deepEqual(page.replaced,[app])
 const choices=browser.tab[key].choices
 assert.equal(choices.length,2)
 assert.deepEqual(choices.map(c=>c.text.split('\n')[2]).sort(),['別の列車 新鵜沼行','名鉄常滑・空港線準急 新鵜沼行'].sort())
 for(const c of choices)assert.deepEqual([c.price,...c.places],['610円','聚楽園','金山','栄'])
})

test('詳細見出しの運賃が一覧と一致しないときは自動で戻らず、別の運賃を流用しない',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page,{wrongPrice:true})
 await browser.tick(5000)
 assert.deepEqual(page.replaced,[])
 assert.equal(browser.tab[key].choices,undefined)
})

test('詳細が一部欠けたときは読み込みを待ち、最後まで揃わなければ照合できた経路だけを戻す',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page,{missing:true})
 await browser.tick(3000)
 assert.deepEqual(page.replaced,[])
 assert.equal(browser.tab[key].choices,undefined)
 await browser.tick(2000)
 assert.deepEqual(page.replaced,[app])
 const choices=browser.tab[key].choices
 assert.equal(choices.length,1)
 assert.deepEqual([choices[0].price,...choices[0].places],['610円','聚楽園','金山','栄'])
})

test('ID一致でも詳細見出しの時刻・運賃が一致しなければ自動受信と手選択の両方を止める',async()=>{
 for(const kind of ['valid','time','fare','reversed-ids']){
  const {browser,page}=await startAuto()
  mobileResults(page,{wrongPrice:kind==='fare'})
  // 金山は詳細の親、名古屋は詳細自身にIDが付くケースを混在させる。
  page.details[1].parentElement.dataset=page.summaries[kind==='reversed-ids'?1:0].dataset
  page.details[0].dataset=page.summaries[kind==='reversed-ids'?0:1].dataset
  if(kind==='time'){
   const head=page.details[1].parentElement.querySelector(':scope > .summary-area > .route-summary')
   const original=head.querySelector
   head.querySelector=s=>s==='.departure-arrival-time'?{textContent:'08:52→09:25'}:original(s)
  }
  await browser.tick(5000)
  if(kind==='valid'){
   assert.deepEqual(page.replaced,[app])
   assert.deepEqual(browser.tab[key].choices.map(c=>c.places[1]),['金山','名鉄名古屋'])
   continue
  }
  page.click(page.summaries[0])
  await browser.tick(1000)
  assert.deepEqual(page.replaced,[],kind)
  assert.equal(browser.tab[key].choices,undefined,kind)
  assert.equal(browser.tab[key].text,undefined,kind)
 }
})

test('同時刻同額の手選択では乗換駅を使い、特定できない別便を順番で選ばない',async()=>{
 for(const twin of [false,true]){
  const {browser,page}=await startAuto()
  mobileResults(page,{twin,sameFare:true})
  page.click(page.summaries[0])
  await browser.tick(5000)
  if(twin){
   assert.deepEqual(page.replaced,[])
   assert.equal(browser.tab[key].text,undefined)
  }else{
   assert.deepEqual(page.replaced,[app])
   assert.match(browser.tab[key].text,/\n金山\n/)
   assert.doesNotMatch(browser.tab[key].text,/名鉄名古屋/)
  }
 }
})

test('全角数字と空白のある運賃も照合時・表示時に同じ金額になる',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page)
 const item=page.summaries[0],read=item.querySelector
 item.querySelector=s=>s==='.price'?{innerText:'６１０ 円 |',textContent:'６１０ 円 |'}:read(s)
 await browser.tick(500)
 assert.deepEqual(page.replaced,[app])
 assert.equal(browser.tab[key].choices[0].price,'610円')
})
test('候補を一度読み戻した後に保存内容が変わったら自動で戻らない',async()=>{
 const {browser,page}=await startAuto()
 mobileResults(page)
 await browser.tick(250)
 browser.tab[key].choices[0].text='別の内容'
 await browser.tick(300)
 assert.deepEqual(page.replaced,[])
})

test('アプリと設定画面だけに、配布ファイルと同じブリッジ版を通知する',()=>{
 const browser=safari(true)
 const version=source.match(/@version\s+([\d.]+)/)[1]
 assert.equal(version,bridgeVersion)
 for(const path of ['','index.html','safari.html'])
  assert.equal(browser.load(app+path).dataset.nagoyaBridgeVersion,version)
 for(const url of [search,app+'other.html'])assert.equal(browser.load(url).dataset.nagoyaBridgeVersion,undefined)
})

test('配布する読み取り設定を検索ごとに適用し、次の旧アプリからの検索には残さない',async()=>{
 const browser=safari()
 let home=browser.load(app)
 const term=JSON.parse(readingRules).keep[0]
 for(const value of [readingRules,undefined]){
  home.click({href:search,dataset:{navitimeChoices:'ready',navitimeRules:value}})
  await browser.tick()
  const page=browser.load(search)
  page.details[0].children[1].innerText+='\n'+term+'の案内'
  await browser.tick(500)
  assert.deepEqual(page.replaced,[app])
  home=browser.load(app)
  await browser.tick()
  const {choices}=JSON.parse(home.dataset.nagoyaCandidates)
  assert.equal(choices[0].text.includes(term+'の案内'),!!value)
 }
})

const bridgeRules={v:1,classes:{time:'new-time',price:'new-cost',section:'new-section',
 node:'new-node',via:'new-interchange',clock:'new-clock'},keep:['指定席']}
const bridgeLink=()=>({href:search,dataset:{...bgLink.dataset,navitimeRules:JSON.stringify(bridgeRules)}})
// 同時刻・同額で詳細の順序が逆。既存の運賃も残り、駅名には注記が隣接している。
function renamedResults(page){
 mobileResults(page,{sameFare:true})
 const label=textContent=>({textContent,innerText:textContent})
 const renameSummary=row=>{
  const query=row.querySelector
  row.querySelector=s=>s==='.new-time'?query('.departure-arrival-time'):
   s==='.new-cost'?label('730円'):s==='.price'?query(s):null
 }
 for(const summary of page.summaries){
  renameSummary(summary)
  const all=summary.querySelectorAll
  summary.querySelectorAll=s=>s==='.new-interchange'?all('.via-station-name'):[]
 }
 for(const detail of page.details){
  renameSummary(detail.parentElement.querySelector(':scope > .summary-area > .route-summary'))
  for(const row of detail.children){
   if(!row.matches('.stop'))continue
   const query=row.querySelector,name=query('.place')
   const station={...label(name.textContent+'注記'),
    querySelector:s=>s===(name.textContent==='金山'?'.new-section':'.new-node')?name:null}
   row.querySelector=s=>s==='.new-clock'?query('.time-list'):s==='.place'?station:null
  }
  detail.children[1].innerText+='\n全車指定席\n指定席のお知らせ\n指定席 https://example.com/\n【指定席】\n非対象'
 }
}
test('同一タブと背面タブの新しいクラスを優先し、追加語句は車両行の案内だけに反映',async()=>{
 for(const mode of ['same','pending','opening']){
  const link=bridgeLink()
  let browser,page,home
  if(mode==='same'){
   browser=safari()
   home=browser.load(app)
   home.click(link)
   delete link.dataset.navitimeRules
   await browser.tick()
   assert.equal(home.location.href,search)
   page=browser.load(search)
  }else{
   let release
   const bg=await backgroundSearch(b=>{
    if(mode==='opening')b.opening=new Promise(resolve=>{release=resolve})
   },link)
   browser=bg.browser
   home=bg.home
   const relay=bg.loadChild(browser.opened[0].url)
   await browser.tick()
   release?.()
   await browser.tick(150)
   assert.deepEqual(relay.replaced,[search])
   page=bg.loadChild(search)
  }
  renamedResults(page)
  await browser.tick(1000)
  if(mode==='same'){
   assert.deepEqual(page.replaced,[app])
   home=browser.load(app)
   await browser.tick()
  }else assert.equal(page.closed,1)
  const {request,choices}=JSON.parse(home.dataset.nagoyaCandidates)
  assert.equal(request,search)
  assert.deepEqual(choices.map(c=>[c.price,...c.places]),[
   ['730円','聚楽園','金山','栄'],['730円','聚楽園','名鉄名古屋','名古屋','栄']
  ])
  assert.match(choices[0].text,/全車指定席/)
  assert.doesNotMatch(choices[0].text,/注記|お知らせ|https:|【|非対象/)
  assert.equal(browser.tab[key],undefined)
  assert.equal(browser.values.size,0)
  assert.equal(browser.session.has(key),false)
 }
})
test('手選択でも検索に対応するクラスを読み、他の検索には使わない',async()=>{
 for(const same of [true,false]){
  const browser=safari(),home=browser.load(app),link=bridgeLink()
  link.dataset.navitimeChoices='off'
  home.click(link)
  await browser.tick()
  const page=browser.load(same?search:search+'&minute=45')
  renamedResults(page)
  await browser.tick(5000)
  assert.equal(browser.tab[key].choices,undefined)
  page.click(page.summaries[0])
  await browser.tick(1000)
  if(same){
   assert.deepEqual(page.replaced,[app])
   assert.match(browser.tab[key].text,/\n金山\n/)
  }else{
   assert.deepEqual(page.replaced,[])
   assert.equal(browser.tab[key].text,undefined)
  }
 }
})
test('不正な形式・未知の版は無視。任意のセレクター、URL、長い語句や不要な項目は保存しない',async()=>{
 const valid=Array.from({length:10},(_,i)=>'車両'+i)
 const unsafe={v:1,classes:{time:'foo,body',clock:'a:b',section:'a b',node:'a[title]',via:'a'.repeat(49),
  price:'unknown-cost',other:'account'},keep:['<script>','URL','.*','座席'.repeat(11),3,{},...valid,'超過'],
  url:'https://example.org/',code:'alert()'}
 for(const raw of ['{','null',JSON.stringify({...bridgeRules,v:2}),' '.repeat(4100)+JSON.stringify(bridgeRules),JSON.stringify(unsafe)]){
  const browser=safari(),home=browser.load(app)
  home.click({href:search,dataset:{navitimeChoices:'ready',navitimeRules:raw}})
  await browser.tick()
  assert.deepEqual(browser.tab[key].rules,
   raw===JSON.stringify(unsafe)?{v:1,classes:{price:'unknown-cost'},keep:valid}:undefined)
  const page=browser.load(search)
  mobileResults(page)
  await browser.tick(500)
  assert.deepEqual(page.replaced,[app])
  assert.equal(browser.tab[key].choices[0].price,'610円')
 }
})
