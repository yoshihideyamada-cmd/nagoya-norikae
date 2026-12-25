import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {places} from '../js/places.js'
import {network} from '../js/lines.js'
import {navitimeURL,nearby} from '../js/search.js'

const data=JSON.parse(fs.readFileSync('data/stations.json'))
const net=network(data,places(data))
const station=name=>net.stations.find(g=>g.name===name)

test('ナビタイムは全角括弧を含む両駅だけをエンコードする',()=>{
 const url=navitimeURL('金山','名古屋',data.navitimeNames)
 assert.equal(url,'https://www.navitime.co.jp/transfer/searchlist?orvStationName='+
  encodeURIComponent('金山（愛知県）')+'&dnvStationName='+encodeURIComponent('名古屋'))
 assert.equal(new URL(navitimeURL('栄','金山',data.navitimeNames)).searchParams.get('dnvStationName'),'金山（愛知県）')
})

test('乗換NAVITIMEは駅名なしの直接リンク、Web版も同じ操作欄に表示',()=>{
 const html=fs.readFileSync('index.html','utf8')
 assert.match(html,/<a id="navitime"[^>]*href="https:\/\/transferapp\.go\.link\/" rel="noopener noreferrer">乗換NAVITIMEを開く<\/a>/)
 assert.match(html,/id="actions"[\s\S]*id="navitime"[\s\S]*id="navitimeWeb" hidden target="_blank"[^>]*>駅を入れたまま開く[\s\S]*id="paste"/)
 assert.match(html,/<a id="openDeparture"[^>]*href="https:\/\/transferapp\.go\.link\/"/)
})

test('直線距離順で最大4駅、同じ地点の会社と別名の駅をまとめる',()=>{
 const {lat,lon}=station('名古屋')
 const rows=nearby(net,{lat,lon})
 assert.equal(rows.length,4)
 assert.equal(rows[0].station.name,'名古屋')
 assert.deepEqual(new Set(rows[0].operators),new Set(['地下鉄','JR','名鉄','近鉄']))
 assert(!rows.some(r=>['名鉄名古屋','近鉄名古屋'].includes(r.station.name)))
 assert(rows.every((r,i)=>r.meters<=3000&&(!i||rows[i-1].meters<=r.meters)))
 assert.deepEqual(nearby(net,{lat:0,lon:0}),[])
 const kanayama=station('金山')
 const around=nearby(net,{lat:kanayama.lat,lon:kanayama.lon})
 assert.equal(around.filter(r=>r.station.name==='金山').length,1)
 assert(around[0].operators.includes('地下鉄')&&around[0].operators.includes('名鉄'))
})

test('駅そのものは別名の駅も指定どおり、3kmを超える駅は除外',()=>{
 const target=station('名鉄名古屋')
 assert.deepEqual(nearby(net,target).map(r=>r.station),[target])
 const single={stations:[target],sameHub:g=>[g]}
 const offset=m=>({lat:target.lat+m/111195,lon:target.lon})
 assert.equal(nearby(single,offset(2999)).length,1)
 assert.equal(nearby(single,offset(3001)).length,0)
})
