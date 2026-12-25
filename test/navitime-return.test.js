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

test('Safariへ戻ったときだけ最後に自分で選んだ経路を一度取り込む',async()=>{
 let tab={}
 const summaries=['09','10'].map(hour=>({
  hour,matches:()=>false,closest(){return this},
  querySelector:()=>({textContent:`${hour}:03→${hour}:12`})
 }))
 const stop=(time,place)=>({
  matches:selector=>selector.includes('.stop'),
  querySelector:selector=>({innerText:selector==='.place'?place:time})
 })
 const details=summaries.map(({hour})=>({children:[
  stop(hour+':03発','名古屋'),
  {innerText:'名古屋市営東山線',matches:selector=>selector.includes('.vehicle')},
  stop(hour+':12着','栄')
 ]}))
 function load(url,session=new Map()){
  const location=new URL(url),events=new Map(),window=new EventTarget()
  location.assign=href=>{location.href=href}
  const document={documentElement:{dataset:{}},
   addEventListener:(name,listener)=>events.set(name,listener),
   querySelectorAll:selector=>selector.includes('route-detail')?details:summaries}
  vm.runInNewContext(source,{location,window,document,URL,crypto:{randomUUID:()=>id},
   sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},
   GM:{getTab:async()=>tab,saveTab:async value=>{tab=value}},Event,setTimeout:setImmediate})
  return {location,events,window,document}
 }
 const pending=new Map()
 const original=load(app,pending)
 let prevented=false
 original.events.get('click')({isTrusted:true,button:0,target:{closest:()=>({href:navitime})},preventDefault(){prevented=true}})
 await flush()
 assert.equal(prevented,true)
 assert.equal(original.location.href,navitime)
 assert.equal(pending.get(key),id)
 const results=load(navitime)
 await flush()
 const click=results.events.get('click')
 click({isTrusted:false,target:summaries[1]})
 await flush()
 assert.equal(tab[key].text,undefined)
 click({isTrusted:true,target:summaries[0]})
 click({isTrusted:true,target:summaries[1]})
 await flush()
 assert.match(tab[key].text,/^10:03発/)
 const unrelated=load(app,new Map([[key,'87654321-1234-1234-1234-123456789012']]))
 await flush()
 assert.equal(unrelated.location.hash,'')
 assert.ok(tab[key])
 original.location.href=app
 original.window.dispatchEvent(new Event('pageshow'))
 await flush()
 assert.match(decodeURIComponent(original.location.hash),/^#t=10:03発\n名古屋[\s\S]+10:12着\n栄$/)
 assert.equal(pending.has(key),false)
 assert.equal(tab[key],undefined)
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
  const location=new URL('https://www.navitime.co.jp/transfer/?orvStationCode=00008576&mtrplbus=1')
  location.replace=href=>{location.href=href}
  let tab={[key]:{id,expires:Date.now()+60000,stops:[{side:'dnv',bus:stop}]}}
  const status={}
  const fetches=[]
  vm.runInNewContext(source,{location,URL,URLSearchParams,AbortSignal,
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
 assert.equal(matched.location.searchParams.get('dnvStationCode'),'00525021')
 assert.equal(matched.location.searchParams.get('mtrplbus'),'1')
 assert.equal(matched.tab[key].id,id)
 const undecided=await resolve(rows,{...bus,operators:['名鉄バス','名古屋市営']})
 assert.equal(undecided.location.pathname,'/transfer/')
 assert.equal(undecided.location.searchParams.has('dnvStationCode'),false)
 assert.match(undecided.status.textContent,/三軒家.*一致を確認できません/)
})
