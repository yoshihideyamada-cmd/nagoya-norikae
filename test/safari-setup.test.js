import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const html=readFileSync('safari.html','utf8')
const script=readFileSync('js/safari-setup.js','utf8')
const app='https://yoshihideyamada-cmd.github.io/nagoya-norikae/'
const old={nagoyaNavitime:'ready',nagoyaAutoReturn:'ready',nagoyaBackground:'ready'}
const v192={...old,nagoyaTabCleanup:'ready'}
const updated={nagoyaTabCleanup:'ready',nagoyaBridgeVersion:'1.11.0'}
const event=(node,type)=>node.dispatchEvent(new Event(type))

function page({history={state:{other:true}},referrer=app,flags={},hash='',store=new Map(),ua='iPhone Safari'}={}){
 const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,new EventTarget()]))
 const element=id=>elements.get(id)
 element('safariScriptStatus').textContent='初めての設定'
 const document=Object.assign(new EventTarget(),{hidden:false,referrer,getElementById:element,
  documentElement:{dataset:{...flags}}})
 const window=new EventTarget(),location=new URL('safari.html'+hash,app)
 const actions=[]
 window.navigator={userAgent:ua}
 window.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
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
 return {element,history,actions,click,notify,hide,store,show:()=>event(window,'pageshow'),leave:()=>event(window,'pagehide')}
}

test('設定ページから開くスクリプトの版は配布するファイルと一致する',()=>{
 const version=readFileSync('js/navitime.user.js','utf8').match(/@version\s+([\d.]+)/)[1]
 assert.equal(version,updated.nagoyaBridgeVersion)
 assert(html.includes('href="./js/navitime.user.js?v='+version+'" target="_blank" rel="noopener"'))
 assert(html.includes('Ver.'+version))
 assert(html.includes('連携用ファイルを開く'))
})

test('設定画面に初回・更新の手順があり、単に開いたときは移動しない',()=>{
 assert.match(html,/NAVITIMEのWeb版で経路を確認/)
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
 const pending=page({history:checked.history,flags:{nagoyaBridgeVersion:'1.11.0'}})
 pending.show()
 assert.deepEqual(pending.actions,[])
 pending.notify()
 assert.deepEqual(pending.actions,[app])
 assert.match(pending.element('safariScriptStatus').textContent,/Ver\.1\.11\.0.*終電・終バス.*自動反映が有効/)
})

test('Ver.1.10.0では通常検索を妨げず終電・終バスの一括検索用に更新を案内する',()=>{
 const p=page({flags:{...v192,nagoyaBridgeVersion:'1.10.0'}})
 assert.match(p.element('safariScriptStatus').textContent,/Ver\.1\.10\.0でも引き続き検索できます。.*終電・終バス/)
 assert.equal(p.element('safariReady').hidden,true)
 assert.equal(p.element('safariInstall').hidden,false)
 assert.match(p.element('safariAction').textContent,/Update/)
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

test('App StoreとNAVITIMEから戻ると続きへ。画面を閉じても手順を復元し、導入の可否は拡張からの応答で判定',()=>{
 const p=page()
 const {store}=p
 const stage=(tab,n)=>{
  const ids=['getApp','enableExtension','allowNavitime','safariLast']
  assert.equal(tab.element('setupProgress').value,n)
  assert.equal(tab.element('safariReady').hidden,true)
  assert.deepEqual(ids.filter(id=>!tab.element(id).hidden),[ids[n-1]])
 }
 stage(p,1)
 p.hide(true)
 p.hide(false)
 stage(p,1)
 p.click('openStore')
 stage(p,1)
 p.hide(true)
 p.hide(false)
 p.show()
 stage(p,2)
 p.element('enabledHere').onclick()
 stage(p,3)
 const next=page({store})
 stage(next,3)
 next.click('openNavitime')
 next.leave()
 next.show()
 stage(next,4)
 next.element('prevSetup').onclick()
 stage(next,3)
 next.element('allowedThere').onclick()
 stage(next,4)
 assert.deepEqual(next.actions,[])
 next.click()
 next.hide(true)
 next.hide(false)
 assert.deepEqual(next.actions,['reload'])
 const check=page({store,history:next.history})
 stage(check,4)
 assert.match(check.element('safariScriptStatus').textContent,/まだ連携を確認できません/)
 check.notify()
 assert.equal(check.element('safariReady').hidden,false)
 assert.deepEqual(check.actions,[app])
 assert.equal(store.has('nagoya-setup-step'),false)
})

test('LINE内ではSafariへの案内だけを表示し、案内中のリンクに検索内容を含めない',async()=>{
 const p=page({ua:'iPhone Line/15.0.0',hash:'#script'})
 assert.equal(p.element('safariInstall').hidden,true)
 assert.equal(p.element('safariOutside').hidden,false)
 assert.match(p.element('safariBrowserHint').textContent,/LINE.*Safari/)
 const field=p.element('setupAddress')
 field.select=()=>{field.selected=true}
 await p.element('copySetup').onclick()
 assert.equal(field.value,app+'safari.html')
 assert.ok(field.selected)
 assert.deepEqual(p.actions,[])
})

test('既存のスクリプトでは更新画面に直行。検索用中継タブでは保存済みの手順を変えない',()=>{
 const store=new Map([['nagoya-setup-step','2']])
 const p=page({flags:v192,store})
 assert.equal(p.element('safariFirst').hidden,true)
 assert.equal(p.element('safariLast').hidden,false)
 assert.equal(p.element('prevSetup').hidden,true)
 const q=page({flags:updated,hash:'#nagoya-search=12345678-1234-1234-1234-123456789012',store})
 q.hide(true)
 q.hide(false)
 assert.equal(store.get('nagoya-setup-step'),'2')
 assert.deepEqual(q.actions,[])
})
