import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read=path=>readFileSync(path,'utf8')
function browser(userAgent,standalone=false){
 const events={},nodes={},saved=new Map(),session=new Map()
 const storage=map=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)})
 for(const [,id] of read('index.html').matchAll(/ id="([^"]+)"/g))
  nodes[id]={showModal(){this.open=true},close(){this.open=false},focus(){},scrollIntoView(){},setAttribute(){},select(){},setSelectionRange(){}}
 nodes.result.hidden=nodes.segment.hidden=true
 const context={navigator:{userAgent},document:{getElementById:id=>nodes[id]},
  MutationObserver:class{constructor(fn){this.fn=fn}observe(node){node.changed=this.fn}},
  matchMedia:()=>({matches:standalone,addEventListener(){}}),window:{},
  location:{origin:'https://example.invalid',pathname:'/sub/',search:'?q=private'},
  localStorage:storage(saved),sessionStorage:storage(session),addEventListener:(k,f)=>events[k]=f}
 const load=()=>runInNewContext(read('js/install.js'),{...context})
 load()
 return {nodes,events,saved,session,load}
}
test('追加の帯は初期画面だけに出し、フッターのリンクとは重複させない',()=>{
 const {nodes:n}=browser('iPhone Safari')
 for(const view of [n.segment,n.result]){
  assert(!n.installGuide.hidden&&n.showInstall.hidden)
  view.hidden=false;view.changed()
  assert(n.installGuide.hidden&&!n.showInstall.hidden)
  n.showInstall.onclick()
  assert(n.installSheet.open&&n.installGuide.hidden)
  n.installSheet.close();n.installSheet.onclose()
  view.hidden=true;view.changed()
 }
 n.installLater.onclick()
 assert(n.installGuide.hidden&&!n.showInstall.hidden)
})
test('iPhoneの案内、あとで、表示しない、フッターからの再表示、追加済み',()=>{
 const {nodes:n,load,session,saved}=browser('iPhone Safari')
 assert(!n.installGuide.hidden&&n.installSteps.hidden)
 n.installMore.onclick()
 assert(n.installSheet.open)
 assert(!n.iosSteps.hidden&&n.androidSteps.hidden&&!n.installSteps.hidden)
 n.installLater.onclick();load()
 assert(n.installGuide.hidden&&session.size&&!saved.size)
 session.clear();load();assert(!n.installGuide.hidden)
 n.installDone.onclick();load()
 assert(n.installGuide.hidden&&saved.size)
 n.showInstall.onclick()
 assert(!n.installGuide.hidden&&!n.installSteps.hidden)
 const added=browser('iPhone Safari',true).nodes
 assert(added.installGuide.hidden&&added.showInstall.hidden)
})
test('LINE内のコピー失敗時に検索内容を含まないURLを選択できる',async()=>{
 const {nodes:n}=browser('iPhone Line/1')
 n.installMore.onclick()
 assert(!n.browserSteps.hidden&&n.iosSteps.hidden&&!n.openSafari.hidden)
 await n.copyInstallLink.onclick()
 assert.equal(n.installUrl.value,'https://example.invalid/sub/')
 assert(!n.installUrl.hidden)
})
test('Androidのインストール操作は一度だけ。追加したら案内を隠す',async()=>{
 const {nodes:n,events}=browser('Android Chrome')
 let calls=0
 events.beforeinstallprompt({preventDefault(){},prompt(){calls++}})
 assert(!n.installBtn.hidden)
 await n.installBtn.onclick();await n.installBtn.onclick()
 assert.equal(calls,1)
 events.appinstalled()
 assert(n.installGuide.hidden&&n.showInstall.hidden)
})
test('ホーム画面の名前、相対パス、PNGの大きさ、オフライン保存対象',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'))
 assert.equal(manifest.name,'なごや乗りかえ')
 assert.equal(manifest.short_name,'なごや乗換')
 assert.equal(manifest.display,'standalone')
 for(const key of ['start_url','scope','id'])assert.equal(manifest[key],'./')
 assert(manifest.icons.some(x=>x.sizes==='512x512'&&x.purpose.includes('maskable')&&x.type==='image/png'))
 const png=readFileSync('icons/sign-180.png')
 assert.equal(png.readUInt32BE(16),180);assert.equal(png.readUInt32BE(20),180)
 for(const path of ['icons/sign-180.png','js/install.js','js/guide.js','data/station-guide.json'])
  assert(read('sw.js').includes("'./"+path+"'"))
})
