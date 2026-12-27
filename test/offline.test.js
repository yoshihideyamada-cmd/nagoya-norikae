import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buildSite} from '../tools/site.mjs'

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
 const self={location:{href:scope+'sw.js'},registration:{scope},clients:{claim(){},matchAll:async()=>[]},skipWaiting(){},
  addEventListener:(name,fn)=>events[name]=fn}
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,caches,URL,Request,setTimeout,clearTimeout})
 for(const name of ['install','activate'])await new Promise(resolve=>events[name]({waitUntil:resolve}))
 assert(!entries.has(old))
 assert(entries.has('other'))
 const assets=[...entries.values()].flatMap(set=>[...set])
 assert(!assets.some(s=>/trips|meta.json|checked|special-days|google.json/.test(s)))
 for(const file of ['','about.html','setup.html','data/stations.json','data/station-guide.json','data/underground.json','data/plans/kanayama-1f.svg','data/plans/sakae-east-b1.svg','data/rail-landmarks.json',...fs.readdirSync('js').map(f=>'js/'+f)]){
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

test('公開版からの更新は版付きのHTMLとコードを同時に保存し、オフラインでも揃う',async t=>{
 const scope='https://example.org/nagoya/',entries=new Map()
 const built=fs.mkdtempSync(join(tmpdir(),'norikae-release-'))
 t.after(()=>fs.rmSync(built,{recursive:true,force:true}))
 buildSite(built)
 const [version]=fs.readdirSync(join(built,'releases'))
 const folder='releases/'+version+'/'
 let release='公開版'
 const caches={
  keys:async()=>[...entries.keys()],delete:async key=>entries.delete(key),
  async open(key){
   if(!entries.has(key))entries.set(key,new Map())
   const files=entries.get(key)
   return {
    async addAll(requests){
     for(const req of requests){
      assert.equal(req.cache,'reload')
      const file=req.url.slice(scope.length)||'index.html'
      files.set(req.url,release==='公開版'?release:fs.readFileSync(join(built,file),'utf8'))
     }
    },
    match:async req=>files.get(new URL(req.url||req,scope).href)
   }
  }
 }
 const navigated=[],page=newPage()
 let claimed=false
 const clients={
  claim(){claimed=true},
  async matchAll({type}){
   assert(claimed)
   assert.equal(type,'window')
   return ['index.html','about.html','../other/'].map(path=>({
    url:new URL(path,scope).href,
    postMessage(data,ports){
     if(path==='about.html')page.events.message({data,ports})
     else navigated.push('確認 '+path)
    },
    async navigate(url){navigated.push(url);throw Error('closed')}
   }))
  }
 }
 function worker(file){
  const events={}
  const self={location:{href:scope+'sw.js'},registration:{scope},clients,skipWaiting(){},
   addEventListener:(name,fn)=>events[name]=fn}
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{self,caches,URL,Request,MessageChannel,setTimeout,clearTimeout})
  return {
   run:name=>new Promise(resolve=>events[name]({waitUntil:resolve})),
   request:path=>new Promise(resolve=>events.fetch({request:{url:scope+path,method:'GET',
    mode:path.endsWith('.html')?'navigate':'cors'},respondWith:resolve}))
  }
 }
 const old=worker('test/fixtures/published-sw.txt')
 await old.run('install')
 await old.run('activate')
 claimed=false
 release='新版'
 const next=worker(join(built,'sw.js'))
 await next.run('install')
 assert.equal(entries.size,2)
 const paths=['index.html','about.html','css/style.css','js/boot.js','js/app.js','js/install.js','js/google.js']
 for(const path of paths)assert.equal(await old.request(path),'公開版')
 await next.run('activate')
 assert.deepEqual(navigated,['確認 index.html',scope+'index.html'])
 assert.equal(entries.size,1)
 const html=await next.request('index.html')
 assert(html.includes('data-assets="./'+folder+'"'))
 for(const path of ['css/style.css','js/boot.js','js/update.js'])assert(html.includes('./'+folder+path))
 for(const path of ['js/app.js','js/google.js','js/install.js','js/setup.js','data/stations.json','css/style.css']){
  assert.equal(await next.request(folder+path),fs.readFileSync(path,'utf8'))
 }
 assert.equal(await next.request('setup.html?offline'),fs.readFileSync(join(built,'setup.html'),'utf8'))
 assert(!fs.existsSync(join(built,folder,'data/google.json')))
})

function newPage(controlled=true,storage=new Map()){
 const events={},elements={checkUpdate:{},updateStatus:{},version:{}},bars=[]
 const listen=(name,fn)=>events[name]=fn
 const worker=version=>({state:'activated',postMessage(data,[port]){
  assert.equal(data.type,'version')
  port.postMessage(version)
 }})
 const sw={controller:controlled?worker('abcdef12'):null,addEventListener:listen,
  async register(url,options){
   assert.equal(url,'./sw.js')
   assert.equal(options.updateViaCache,'none')
   return reg
  }}
 const reg={active:sw.controller,async update(){page.checks++;throw Error('offline')}}
 const document={visibilityState:'visible',addEventListener:listen,getElementById:id=>elements[id],
  querySelector:()=>null,body:{prepend:bar=>bars.push(bar)},
  createElement:()=>({setAttribute(){},append(...items){this.items=items}})}
 const page={events,elements,document,bars,reg,checks:0,reloads:0,
  change(version='12345678'){
   sw.controller=reg.active=worker(version)
   events.controllerchange()
   return new Promise(resolve=>setTimeout(resolve,10))
  }}
 const context={navigator:{serviceWorker:sw},window:{addEventListener:listen},document,MessageChannel,
  location:{hash:'',reload:()=>page.reloads++},
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}}
 vm.runInNewContext(fs.readFileSync('js/update.js','utf8').replace('export function','function'),context)
 page.hold=context.holdUpdate
 return page
}

test('初回は再読込せず、新版ごとに一度だけ自動で再読込',async()=>{
 const first=newPage(false)
 await first.change()
 assert.equal(first.reloads,0)
 assert.equal(first.elements.version.textContent,'版 123456')
 const storage=new Map(),page=newPage(true,storage)
 await page.change()
 assert.equal(page.reloads,1)
 const again=newPage(true,storage)
 await again.change()
 assert.equal(again.reloads,0)
 await again.change('98765432')
 assert.equal(again.reloads,1)
})

test('入力中は帯から更新、共有の解析中は復帰しても待つ',async()=>{
 const page=newPage()
 page.document.activeElement={matches:()=>true}
 await page.change()
 assert.equal(page.reloads,0)
 const [text,button]=page.bars[0].items
 assert.equal(text,'新しくなりました')
 assert.equal(button.textContent,'更新')
 button.onclick()
 assert.equal(page.reloads,1)
 const share=newPage(),finish=share.hold(()=>true)
 await share.change()
 share.events.visibilitychange()
 assert.equal(share.reloads,0)
 finish()
 assert.equal(share.bars.length,1)
 share.events.pageshow({persisted:true})
 assert.equal(share.reloads,1)
})

test('復帰時の確認をまとめ、オフラインでも操作でき、手動更新で最新版を確認',async()=>{
 const page=newPage(),{checkUpdate,updateStatus}=page.elements
 page.events.visibilitychange()
 page.events.pageshow({persisted:true})
 await checkUpdate.onclick()
 assert.equal(page.checks,2)
 assert.match(updateStatus.textContent,/確認できません/)
 assert.equal(page.reloads,0)
 page.reg.update=async()=>{}
 await checkUpdate.onclick()
 assert.equal(updateStatus.textContent,'最新です')
 const finish=page.hold(()=>true)
 page.reg.update=()=>page.change()
 await checkUpdate.onclick()
 assert.equal(page.reloads,0)
 finish()
 assert.equal(page.reloads,1)
})

test('ダイアログ内で更新を案内し、閉じた後も復帰まで待つ',async()=>{
 const page=newPage()
 let close,bar
 page.document.querySelector=()=>({prepend:b=>bar=b,addEventListener:(_,fn)=>close=fn})
 await page.change()
 assert.equal(bar.items[0],'新しくなりました')
 close()
 assert.equal(page.bars[0],bar)
 assert.equal(page.reloads,0)
 page.events.visibilitychange()
 assert.equal(page.reloads,1)
})
