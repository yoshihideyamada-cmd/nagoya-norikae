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
