import test from 'node:test'
import assert from 'node:assert/strict'
import guide from '../data/station-guide.json' with {type:'json'}
import original from '../data-src/station-guide.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import {boarding,guidance,stationGates,isOpen,nearestExit} from '../js/guide.js'
import {places,suggest} from '../js/places.js'

const p=guide.platforms
const change=(code,dir,symbol,up,elevator=false)=>boarding(p[code],dir,{transfer:{symbol,from:{up},line:symbol},elevator})
test('栄、久屋大通、平安通の乗りかえ方向とエレベーター優先',()=>{
 const sakae=change('H10','up','M',true)
 assert.deepEqual([sakae.door,sakae.car,sakae.second],[10,4,4])
 assert.equal(change('H10','up','M',true,true).door,9)
 assert.equal(change('H10','up','E',false).door,18)
 assert.equal(change('S05','up','M',false).door,18)
 assert.equal(change('S05','down','M',true).door,11)
 assert.equal(change('M06','up','S',false).door,3)
 assert.equal(change('K02','down','M',true).door,13)
 assert.equal(change('M11','down','K',true).door,14)
})
test('出口の開閉時刻、日付またぎ、一部の座標、閉鎖時の次の出口',()=>{
 const exits=guide.exits.栄
 assert(!isOpen(exits[2],359));assert(isOpen(exits[2],360))
 assert(isOpen(exits[2],1409));assert(!isOpen(exits[2],1410))
 assert(isOpen(exits[3],1439));assert(!isOpen(exits[3],1440))
 assert(!isOpen(exits[3],1500))
 assert(isOpen({open:'20:00',close:'01:00'},1499))
 assert(!isOpen({open:'20:00',close:'01:00'},1500))
 const result=nearestExit(exits,[],exits[2],1410)
 assert(result.partial&&result.closed.number==='2'&&result.best.number!=='2')
 assert(!nearestExit(exits,p.H10.gates,exits[2],600).partial)
 assert(nearestExit({1:exits[1]},p.H10.gates,exits[2],600).partial)
 assert(!nearestExit({},[],exits[2],600).best)
 const gates=stationGates(p,stations.stops)
 assert(nearestExit(guide.exits.丸の内,gates.丸の内,guide.exits.丸の内[1],600).partial)
})
test('バス停へ出る改札と駅自体の区別、金山、改札なし、情報なし',()=>{
 const ride={kind:'subway',to:{name:'栄',code:'H10',up:true},arrive:600}
 const walk={kind:'walk',to:{name:'栄',rail:true}}
 assert(!guidance(guide,[ride,walk],0).exit)
 const bus={kind:'bus',from:{name:'バス停',...guide.exits.栄[2]}}
 const {board,exit}=guidance(guide,[ride,walk,bus],0,true)
 assert.equal(exit.best.number,'2');assert.equal(board.door,1)
 assert(!board.reason.includes('エレベーター'))
 const kanayama={...ride,to:{name:'金山',code:'E01',up:true}}
 const n=p.M01.gates[0].exits.find(x=>guide.exits.金山[x])
 assert(n)
 assert.equal(guidance(guide,[kanayama,{...walk,to:guide.exits.金山[n]}],0).board.door,p.M01.gates[0].up[0])
 assert.equal(boarding(p.H11,'up').door,12)
 assert.equal(boarding({...p.H11,up:[{door:1,by:['st']},{door:5,by:['es']}]},'up').door,5)
 assert(!boarding(undefined,'down'))
 assert(!boarding({...p.H11,up:[]},'up'))
 assert(!boarding(p.H10,'up',{exit:'99'}))
})
test('元データと一致し、全ホームの乗り口と次候補は編成内',()=>{
 assert.deepEqual(guide,original)
 for(const platform of Object.values(p))for(const dir of ['up','down'])for(const elevator of [true,false]){
  const choices=[{},...platform.gates.flatMap(g=>g.exits.map(exit=>({exit}))),
   ...platform.transfers.filter(t=>t.dir===dir).map(t=>({transfer:{symbol:t.toLine,from:{up:t.toDir==='up'}}}))]
  for(const option of choices){
   const b=boarding(platform,dir,{...option,elevator})
   if(!b)continue
   for(const n of [b.door,b.second].filter(x=>x!==undefined))assert(n>0&&n<=platform.doorsPerTrain)
   assert.equal(b.car,Math.ceil(b.door/platform.doorsPerCar))
  }
 }
})
test('JRと地下鉄・名鉄を500m以内でまとめ、離れた駅は区別',()=>{
 const groups=places(stations)
 for(const name of ['名古屋','金山','千種','鶴舞','大曽根','八田']){
  const matches=groups.filter(g=>g.name===name&&g.rail)
  assert.equal(matches.length,1,name)
  assert(matches[0].jr&&matches[0].rail)
 }
 assert(suggest(groups,'ＪＲ金山')[0].meitetsu)
 assert(!suggest(groups,'豊橋')[0].rail)
 const point={name:'甲',lat:35,lon:137}
 assert.equal(places({stops:[{...point,code:'H01'}],railStations:[{op:'JR',...point,lat:35.005}]}).length,2)
})
