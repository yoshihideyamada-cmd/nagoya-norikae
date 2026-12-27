import test from 'node:test'
import assert from 'node:assert/strict'
import {mapInput} from '../js/map-input.js'

test('通常の入力は前後の空白だけを除く',()=>{
 for(const query of ['','栄','北区','名古屋市東区泉１丁目２−３','Ｃａｆｅ  Ａ＋Ｂ','Billy’s 23:30','出口 S8']){
  assert.deepEqual(mapInput('  '+query+'\n'),{query})
 }
})

test('通常のマップURLは施設名を復号し、地図の中心や追跡情報は付けない',()=>{
 const name='小さな喫茶店 Ａ＋Ｂ'
 const encoded=encodeURIComponent(name).replace(/%20/g,'+')
 for(const url of [
  'https://maps.google.com?q='+encoded+'&entry=123',
  'https://www.google.com/maps/search/?api=1&query='+encoded+'&query_place_id=A',
  'https://www.google.co.jp/maps/place/'+encoded+'/@35.1,136.8,17z/data=!3m1',
  'https://google.com/maps/place/'+name.replace(' ','+')
 ])assert.deepEqual(mapInput(url),{query:name})
 assert.deepEqual(mapInput('https://www.google.com/maps/place/Cafe+Mei%2B/'),{query:'Cafe Mei+'})
 assert.deepEqual(mapInput('https://www.google.com/maps/search/Cafe+Mei(2F)/'),{query:'Cafe Mei(2F)'})
})

test('短縮URLは共有された店名を優先し、単独なら安全なリンクだけを返す',()=>{
 for(const url of ['https://maps.app.goo.gl/sampleABC','https://goo.gl/maps/sample-11']){
  const shared=url+'?g_st=ic&tracking=sample#fragment'
  assert.deepEqual(mapInput(shared),{query:'',link:url})
  assert.deepEqual(mapInput('喫茶A\n'+shared),{query:'喫茶A'})
  assert.deepEqual(mapInput('喫茶A（本店）\n名古屋市中区\n'+shared),{query:'喫茶A（本店）'})
  assert.deepEqual(mapInput(shared+'  喫茶A'),{query:'喫茶A'})
  assert.deepEqual(mapInput('喫茶A · Google マップ\n'+shared),{query:'喫茶A'})
  assert.deepEqual(mapInput('Google Maps\n'+shared),{query:'',link:url})
 }
})

test('別のサイト・リンク入りの引数・経路・座標を検索候補や開くリンクにしない',()=>{
 for(const s of [
  'javascript:alert(1)','data:text/html,123','//maps.app.goo.gl/code','http://maps.app.goo.gl/code',
  'https://example.org?q=CAFE','https://example.org/?url=https://maps.app.goo.gl/code',
  'https://maps.app.goo.gl.example.org/code','https://user@maps.app.goo.gl/code',
  'https://maps.app.goo.gl:8000/code','https://maps.app.goo.gl/a/b','https://goo.gl/sample',
  'https://google.com/search?q=cafe','https://www.google.com/maps/dir/駅/店/?q=駅',
  'https://maps.google.com/?q=駅&saddr=駅&daddr=店','https://www.google.com/maps/@35.1,136.8,17z',
  'https://www.google.com/maps/search/?query=35.1122%2C136.4433','https://maps.google.com?q=loc:35.1+136.9',
  'https://www.google.com/maps/place/35.1122+136.4433','https://www.google.com/maps/place/%E0',
  'https://maps.google.com?q=https%3A%2F%2Fexample.org','https://maps.google.com?q=javascript%3Aalert(1)',
  'https://maps.google.com?q=https%253A%252F%252Fexample.org','https://maps.app.goo.gl/a https://example.org'
 ])assert.deepEqual(mapInput(s),{query:''},s)
})
