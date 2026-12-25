import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'

test('Worker でローカルデータを読み、年末・期間外・終電後を案内する',async t=>{
 const messages=[]
 const original={fetch:globalThis.fetch,self:globalThis.self,postMessage:globalThis.postMessage}
 t.after(()=>Object.assign(globalThis,original))
 globalThis.self={}
 globalThis.postMessage=x=>messages.push(structuredClone(x))
 globalThis.fetch=async url=>{
  assert.equal(url.protocol,'file:')
  return new Response(fs.readFileSync(fileURLToPath(url)))
 }
 await import('../js/worker.js')
 const {groups}=messages.shift()
 assert(groups.length>1000)
 const query={kind:'plan',serviceDate:'2026-12-31',from:'名古屋',to:'栄',departAt:600}
 function request(o){
  self.onmessage({data:{...query,...o}})
  const m=messages.shift()
  assert(!m.error)
  return m
 }
 for(const kind of ['plan','first','last','arrive']){
  const stops=['plan','last'].includes(kind)?{from:'蟹町'}:{to:'蟹町'}
  const m=request({...stops,kind,serviceDate:'2027-01-01',arriveAt:720})
  assert.equal(m.reason,'このバスの時刻表は12月31日で終わっています')
  assert(!m.routes.length)
 }
 const x=request({})
 assert(x.special&&!x.expired&&x.routes.length&&x.last)
 const y=request({departAt:x.last.depart+1})
 assert(y.reason&&y.nextMorning.serviceDate==='2027-01-01')
 const z=request({serviceDate:'2028-01-11',kind:'last'})
 assert(z.expired&&!z.special&&z.routes.length)
 assert(request({kind:'arrive',arriveAt:720}).routes[0].arrive<=720)
 assert(request({kind:'first'}).routes[0].depart<600)
 await t.test('鉄道への接続と帰りの方向、終電・到着指定',()=>{
  const place=name=>groups.find(g=>g.name===name)
  const run=(a,b,extra={})=>request({from:place(a),to:place(b),serviceDate:'2026-12-25',...extra})
  const jr=run('栄','刈谷').connections[0]
  assert.equal(jr.op,'JR')
  assert.equal(jr.point.name,'金山')
  assert.deepEqual(jr.segments,[{line:'東海道線',toward:'刈谷'}])
  assert.equal(jr.position.from,'逢妻')
  assert.equal(jr.route.arrive,jr.route.legs.at(-2).arrive+3)
  const k=run('栄','桑名').connections.find(x=>x.op==='近鉄')
  assert.equal(k.point.name,'名古屋')
  assert.equal(k.station.name,'近鉄名古屋')
  assert.equal(k.segments[0].line,'名古屋線')
  assert(['千種','大曽根'].includes(run('藤が丘','多治見').connections[0].point.name))
  const back=run('刈谷','栄').connections[0]
  assert.equal(back.point.name,'金山')
  assert.deepEqual(back.directions,['地下鉄 名城線 右回り（栄方面）'])
  assert(!back.route)
  for(const kind of ['last','arrive']){
   const m=run('栄','刈谷',{kind,arriveAt:700})
   assert(!m.routes.length&&!m.last&&!m.connections[0].route)
  }
  assert(!run('金山','刈谷').connections)
  const bus=run('上野中学校前','中部国際空港',{departAt:660}).connections[0]
  assert.equal(bus.op,'名鉄')
  assert.equal(bus.station.name,'太田川')
  assert.match(bus.route.legs.find(x=>x.kind==='bus').nickname,/らんらんバス/)
 })
})
test('HTML と配布スクリプトが相対参照で、外部の実行コードを含まない',()=>{
 const html=fs.readFileSync('index.html','utf8')
 for(const [,attr,url] of html.matchAll(/(href|src)="([^"]+)"/g)){
  if(attr==='href'&&(url.startsWith('https://www.kotsu.city.nagoya.jp/')||url==='https://express.heartrails.com/'))continue
  assert(url.startsWith('./')&&fs.existsSync(url))
 }
 for(const file of fs.readdirSync('js'))assert(!fs.readFileSync('js/'+file,'utf8').includes('innerHTML'))
 assert(html.includes("default-src 'self'"))
})
