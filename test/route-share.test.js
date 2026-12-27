import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import data from '../data/stations.json' with {type:'json'}
import {network,choices} from '../js/lines.js'
import {places} from '../js/places.js'
import {parseItinerary} from '../js/itinerary.js'
import {routeMessage,lineURL} from '../js/route-share.js'

const net=network(data,places(data))
const parse=text=>{
 const {nodes}=parseItinerary(text,net)
 const rides=nodes.slice(0,-1).map((n,i)=>n.raw?undefined:choices(net,n.station,nodes[i+1].station,n.hint)[0])
 return {nodes,rides}
}
const fixture=name=>parse(readFileSync('test/fixtures/'+name+'.txt','utf8'))

test('聚楽園→金山→栄の乗換前後と、出口から目的地までを別々に共有',()=>{
 const trip=parse('20:12 発 聚楽園 名鉄常滑・空港線 2・3番ホーム 1・2番ホームに到着 20:28 着 20:34 発 金山(愛知県) 名古屋市営名城線右回り 栄,大曽根方面 4番ホーム 20:43 着 栄')
 const {text,missingTime}=routeMessage({...trip,goal:{name:'店 A&B'},exit:'1番出口',minutes:3})
 assert.equal(missingTime,false)
 assert.equal(text,'20:12 聚楽園 発\n　↓ 名鉄 常滑線・空港線\n20:28 金山 着\n\n20:34 金山 発\n　↓ 名城線 右回り\n20:43 栄 着\n　↓ 1番出口から徒歩 約3分\n店 A&B')
})

test('バス乗換は徒歩後の着とバスの発を混同せず、貼り付け元の余計な情報を除く',()=>{
 const {text}=routeMessage(fixture('navitime-bus'))
 assert.match(text,/16:03 金山 発.*16:31 自由ヶ丘 着.*徒歩で乗換.*16:36 地下鉄自由ケ丘 発.*バス 猪高車庫行.*16:42 光ケ丘.* 着/s)
 assert.doesNotMatch(text,/16:35|市営|480円|NAVITIME|後払い|https|時刻表/)
})

test('最終駅名や同じゴールを繰り返さず、登録した住所や原文を共有しない',()=>{
 const trip=fixture('navitime')
 const {text}=routeMessage({...trip,goal:{name:'太田川'}})
 assert.equal(text.split('太田川').length,2)
 assert.doesNotMatch(text,/https|2026|460円/)
 const home=routeMessage({...trip,slot:'自宅',goal:{name:'住所1-2-3',address:'秘密',lat:35.1,lon:136.9}})
 assert.match(home.text,/自宅$/)
 assert.doesNotMatch(home.text,/住所|秘密|35\.1|136\.9/)
})

test('GPS座標を含めず徒歩の所要時間と目的地を共有',()=>{
 const nodes=[{onFoot:true,station:{gps:true,name:'現在地',lat:35.17,lon:136.9}},{}]
 assert.equal(routeMessage({nodes,rides:[],minutes:7,goal:{name:'栄',facility:'三越'}}).text,'現在地\n　↓ 徒歩 約7分\n三越')
})

test('乗換駅に発しかない場合、着を作らず、未選択のバス参考便も含めない',()=>{
 const nodes=[{name:'A',busFrom:'A',time:'9:30',kind:'発',bus:{code:'基幹2'}},
  {name:'B',busFrom:'B',kind:'発',time:'9:50',bus:{reference:['9:45','10:00']}},
  {name:'C',kind:'着',time:'10:05'}]
 const {text,missingTime}=routeMessage({nodes,rides:[undefined,undefined]})
 assert.equal(missingTime,true)
 assert.match(text,/09:30 A 発.*基幹2.*B 着.*09:50 B 発.*10:05 C 着/s)
 assert.doesNotMatch(text,/09:50 B 着|9:45|10:00/)
})

test('日をまたぐ時刻と24時台表記を統一',()=>{
 for(const time of ['0:03','24:03']){
  const nodes=[{name:'金山',time:'23:56',busFrom:'金山'},{name:'栄',time,kind:'着'}]
  assert.match(routeMessage({nodes,rides:[undefined]}).text,/翌00:03 栄 着/)
 }
})

test('LINEの共有先は固定し、改行や記号を含めても本文だけが渡る',()=>{
 const body='乗換\n駅前で！ A&B 100% + ? # 🚇'
 const url=new URL(lineURL(body))
 assert.equal(url.origin+url.pathname,'https://line.me/R/share')
 assert.deepEqual([...url.searchParams],[['text',body]])
 assert.equal(url.hash,'')
})
