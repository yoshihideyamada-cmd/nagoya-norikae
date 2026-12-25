import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

test('新規保存、旧版の時刻表キャッシュ削除、オフライン再表示',async()=>{
 const scope='https://example.org/nagoya/',events={}
 const old='nagoya-norikae-bce4dd3b20e216af'
 const entries=new Map([[old,new Set(['data/trips.json','data/meta.json'])],['other',new Set()]])
 const caches={
  keys:async()=>[...entries.keys()],delete:async k=>entries.delete(k),
  async open(k){
   if(!entries.has(k))entries.set(k,new Set())
   const set=entries.get(k)
   return {addAll:async requests=>{
    for(const r of requests){
     const file=r.url.slice(scope.length)
     assert(fs.existsSync(file||'index.html'),file)
     set.add(r.url)
    }
   },match:r=>set.has(new URL(r.url||r,scope).href)}
  }
 }
 const self={location:{href:scope+'sw.js'},registration:{scope},clients:{claim(){}},skipWaiting(){},
  addEventListener:(name,fn)=>events[name]=fn}
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,caches,URL,Request})
 for(const name of ['install','activate'])await new Promise(resolve=>events[name]({waitUntil:resolve}))
 assert(!entries.has(old))
 assert(entries.has('other'))
 const assets=[...entries.values()].flatMap(set=>[...set])
 assert(!assets.some(s=>/trips|meta.json|checked|special-days|google.json/.test(s)))
 for(const file of ['','about.html','data/stations.json','data/station-guide.json','data/underground.json',...fs.readdirSync('js').map(f=>'js/'+f)]){
  const request={url:scope+file,method:'GET',mode:file?'cors':'navigate'}
  assert(await new Promise(resolve=>events.fetch({request,respondWith:resolve})),file)
 }
})
// bb5d0e6 の sw.js をそのまま固定。公開後の浅い checkout でも初版を再現する。
test('初版の SW で新 HTML と旧 CSS・JS が混在しても、再読み込み後はすべて新版',async()=>{
 const scope='https://example.org/nagoya/',events={},entries=new Map()
 const caches={
  keys:async()=>[...entries.keys()],delete:async key=>entries.delete(key),
  async open(key){
   if(!entries.has(key))entries.set(key,new Map())
   const files=entries.get(key)
   const url=r=>new URL(r.url||r,scope).href
   return {
    addAll:async requests=>requests.forEach(r=>files.set(url(r),'旧版')),
    match:async r=>files.get(url(r)),put:async(r,v)=>files.set(url(r),v)
   }
  }
 }
 const self={location:{href:scope+'sw.js'},registration:{scope},clients:{claim(){}},skipWaiting(){},
  addEventListener:(name,fn)=>events[name]=fn}
 const read=file=>fs.readFileSync(file,'utf8')
 const fetch=async r=>({ok:true,clone(){return this},body:read(r.url.slice(scope.length))})
 vm.runInNewContext(read('test/fixtures/initial-sw.txt'),{self,caches,URL,Request,fetch})
 for(const name of ['install','activate'])await new Promise(resolve=>events[name]({waitUntil:resolve}))
 entries.set('other',new Map([[scope+'data/trips.json','別アプリ']]))
 const request=file=>new Promise(resolve=>events.fetch({request:{url:scope+file,method:'GET',
  mode:file==='index.html'?'navigate':'cors'},respondWith:resolve}))
 const html=(await request('index.html')).body
 assert.match(html,/src="\.\/js\/boot.js"/)
 assert.doesNotMatch(html,/src="\.\/js\/(app|install).js"/)
 assert.match(html,/href="\.\/css\/style.css"/)
 for(const file of ['css/style.css','js/app.js','js/install.js'])assert.equal(await request(file),'旧版')
 const boot=(await request('js/boot.js')).body
 const actions=[]
 const reg={scope,unregister:async()=>actions.push('解除')}
 const context={window:{caches},caches,URL,navigator:{serviceWorker:{getRegistration:async()=>reg}},
  history:{replaceState(state,title,url){this.state=state;context.location.href=url}},
  location:{href:scope+'index.html#t=sample',reload:()=>actions.push('再読込')},
  load:async path=>actions.push(path)}
 const run=()=>vm.runInNewContext('(async()=>{'+boot.replaceAll('import(','load(')+'})()',context)
 await run()
 assert.deepEqual(actions,['解除','再読込'])
 assert.equal(context.location.href,scope+'index.html#t=sample')
 assert.deepEqual([...entries.keys()],['other'])
 // 再読み込み直後も旧コントローラーが応答した場合まで確認。
 for(const file of ['css/style.css','js/app.js','js/install.js'])assert.equal((await request(file)).body,read(file))
 await run()
 assert.deepEqual(actions,['解除','再読込','./install.js','./app.js'])
 await new Promise(resolve=>events.install({waitUntil:resolve}))
 reg.scope='https://example.org/'
 caches.delete=async()=>false
 await run()
 context.navigator.onLine=false
 await run()
 context.navigator.onLine=true
 caches.keys=async()=>{throw Error('denied')}
 await run()
 assert.equal(actions.filter(x=>x==='解除').length,1)
 assert.equal(actions.filter(x=>x==='再読込').length,1)
 assert.equal(actions.filter(x=>x==='./app.js').length,4)
})
