import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const html=readFileSync('safari.html','utf8')
const script=readFileSync('js/safari-setup.js','utf8')
const app='https://yoshihideyamada-cmd.github.io/nagoya-norikae/'
const old={nagoyaNavitime:'ready',nagoyaAutoReturn:'ready',nagoyaBackground:'ready'}
const v192={...old,nagoyaTabCleanup:'ready'}
const updated={nagoyaTabCleanup:'ready',nagoyaBridgeVersion:'1.10.0'}
const event=(node,type)=>node.dispatchEvent(new Event(type))

function page({history={state:{other:true}},referrer=app,flags={},hash=''}={}){
 const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,new EventTarget()]))
 const element=id=>elements.get(id)
 element('safariScriptStatus').textContent='初めての設定'
 const document=Object.assign(new EventTarget(),{hidden:false,referrer,getElementById:element,
  documentElement:{dataset:{...flags}}})
 const window=new EventTarget(),location=new URL('safari.html'+hash,app)
 const actions=[]
 location.replace=url=>actions.push(new URL(url,location).href)
 location.reload=()=>actions.push('reload')
 history.replaceState=state=>{history.state=structuredClone(state)}
 vm.runInNewContext(script,{window,document,location,history,URL})
 const click=(id='safariOpen')=>event(element(id),'click')
 const notify=(flags=updated)=>{
  Object.assign(document.documentElement.dataset,flags)
  event(window,'nagoya-navitime-extension')
 }
 const hide=hidden=>{
  document.hidden=hidden
  event(document,'visibilitychange')
 }
 return {element,history,actions,click,notify,hide,show:()=>event(window,'pageshow'),leave:()=>event(window,'pagehide')}
}

test('設定ページから開くスクリプトの版は配布するファイルと一致する',()=>{
 const version=readFileSync('js/navitime.user.js','utf8').match(/@version\s+([\d.]+)/)[1]
 assert.equal(version,updated.nagoyaBridgeVersion)
 assert(html.includes('href="./js/navitime.user.js?v='+version+'" target="_blank" rel="noopener"'))
 assert(html.includes('スクリプト Ver.'+version+' を開く'))
})

test('設定画面に初回・更新の手順があり、単に開いたときは移動しない',()=>{
 assert.match(html,/アプリ内検索だけなら/)
 assert.match(html,/https:\/\/www\.navitime\.co\.jp\/transfer\//)
 assert.match(html,/外部コードは自動実行しません/)
 assert.match(html,/スクリプト本体の更新にはiPhoneでの許可が必要/)
 for(const flags of [{},old,v192,updated]){
  const p=page({flags})
  const previous=flags===old||flags===v192||flags===updated
  assert.equal(p.element('safariFirst').hidden,previous)
  assert.equal(p.element('safariReady').hidden,flags!==updated)
  assert.equal(p.element('safariInstall').hidden,flags===updated)
  assert.match(p.element('safariAction').textContent,previous?/Update/:/Install/)
  p.hide(true)
  p.hide(false)
  p.show()
  p.notify()
  assert.deepEqual(p.actions,[])
 }
})

test('Ver.1.9.2のまま、または新版の準備中なら再確認してもアプリに自動で戻らない',()=>{
 const p=page({flags:v192})
 assert.match(p.element('safariScriptStatus').textContent,/Ver\.1\.9\.2でも引き続き検索できます。.*一度だけ更新/)
 p.click()
 p.hide(true)
 p.notify(v192)
 p.hide(false)
 assert.deepEqual(p.actions,['reload'])
 const checked=page({history:p.history,flags:v192})
 checked.show()
 checked.notify(v192)
 assert.deepEqual(checked.actions,[])
 assert.equal(checked.element('safariInstall').hidden,false)
 checked.click('safariCheck')
 const pending=page({history:checked.history,flags:{nagoyaBridgeVersion:'1.10.0'}})
 pending.show()
 assert.deepEqual(pending.actions,[])
 pending.notify()
 assert.deepEqual(pending.actions,[app])
 assert.match(pending.element('safariScriptStatus').textContent,/Ver\.1\.10\.0.*自動反映が有効/)
})

test('スクリプトのタブから戻ったときだけ一度再読み込みし、検出後に元のアプリへ戻る',()=>{
 for(const referrer of [app,app+'index.html?test=1#trip']){
  const p=page({referrer,flags:old,hash:'#script'})
  p.click()
  p.show()
  assert.deepEqual(p.actions,[])
  p.hide(true)
  p.hide(false)
  p.show()
  p.hide(true)
  p.hide(false)
  assert.deepEqual(p.actions,['reload'])
  const checked=page({history:p.history,referrer:app+'safari.html'})
  checked.show()
  assert.deepEqual(checked.actions,[])
  checked.notify()
  checked.notify()
  checked.show()
  assert.deepEqual(checked.actions,[app])
  assert.deepEqual(p.history.state,{other:true})
  const reopened=page({history:p.history,flags:updated})
  assert.deepEqual(reopened.actions,[])
 }
})

test('戻る前にスクリプトが有効になった場合、再読み込みせず表示時にだけ復帰する',()=>{
 const p=page()
 p.click()
 p.hide(true)
 p.notify()
 assert.deepEqual(p.actions,[])
 p.hide(false)
 p.show()
 assert.deepEqual(p.actions,[app])
 assert.deepEqual(p.history.state,{other:true})
})

test('設定を直接開いた場合や外部から来た場合は検出成功後も設定画面に留まる',()=>{
 for(const referrer of ['',app+'about.html',app.replace('github.io','example.com')]){
  const p=page({referrer})
  p.click()
  p.leave()
  p.show()
  assert.deepEqual(p.actions,['reload'])
  const after=page({history:p.history,referrer,flags:updated})
  after.show()
  assert.equal(after.element('safariReady').hidden,false)
  assert.deepEqual(after.actions,[])
 }
})

test('許可が未完了なら勝手に再試行せず、手動確認を経て成功時に戻れる',()=>{
 const p=page()
 p.click()
 p.hide(true)
 p.hide(false)
 const checked=page({history:p.history,referrer:app+'safari.html',flags:old})
 checked.show()
 checked.hide(true)
 checked.hide(false)
 assert.deepEqual(checked.actions,[])
 checked.click('safariCheck')
 assert.deepEqual(checked.actions,['reload'])
 const ready=page({history:p.history,referrer:app+'safari.html',flags:updated})
 assert.deepEqual(ready.actions,[app])
})

test('NAVITIME検索の中継タブは設定画面の自動復帰対象にならない',()=>{
 const p=page({hash:'#nagoya-search=12345678-1234-1234-1234-123456789012',flags:updated})
 p.click()
 p.hide(true)
 p.hide(false)
 p.show()
 p.notify()
 assert.deepEqual(p.actions,[])
})
