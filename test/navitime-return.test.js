import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source=fs.readFileSync('js/navitime.user.js','utf8')
const key='nagoya-navitime-return'
const id='12345678-1234-1234-1234-123456789012'
const app='https://yoshihideyamada-cmd.github.io/nagoya-norikae/'
const navitime='https://www.navitime.co.jp/transfer/searchlist'
const flush=()=>new Promise(resolve=>setImmediate(resolve))

const otherId='87654321-1234-1234-1234-123456789012'

// 1つのSafariタブ上でのページ遷移を再現。GMとsessionStorageは遷移後も共有する。
function safari(){
 let now=100000
 const timers=[],session=new Map()
 const env={tab:{keep:'他の設定'},session,failSave:false}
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
 function load(url,storage=session){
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
   body:{append:element=>elements.set(element.id,element)},
   getElementById:id=>elements.get(id),
   createElement:tag=>({
    tag,style:{},children:[],setAttribute(k,v){this[k]=v},
    remove(){elements.delete(this.id)},
    append(element){this.children.push(element)},
    set textContent(value){this.text=value;this.children=[]},
    get textContent(){return this.text}
   })}
  vm.runInNewContext(source,{location,window,document,URL,crypto:{randomUUID:()=>id},
   sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   GM:{getTab:async()=>structuredClone(env.tab),saveTab:async value=>{
    if(env.failSave===true||env.failSave==='route'&&value[key]?.text)throw Error('storage unavailable')
    env.tab=structuredClone(value)
   }},
   Event,Date:{now:()=>now},setTimeout:(fn,delay)=>timers.push({fn,at:now+delay})})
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
