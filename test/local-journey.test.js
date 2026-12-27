import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import connections from '../data/transfers.json' with {type:'json'}
import schedule from '../data/bus-schedule.json' with {type:'json'}
import stops from '../data/bus-stops.json' with {type:'json'}
import {network,choices} from '../js/lines.js'
import {places} from '../js/places.js'
import {busOptions,journeyNodes} from '../js/local-journey.js'
const net=network(data,places(data))
net.terminals=connections.terminals
const rail=key=>net.stations.find(s=>s.name===key)
const stop=key=>{const [name,lat,lon]=stops.stops.find(s=>s[0]===key);return {bus:true,name,lat,lon}}
const mon={mode:'departure',date:'2026-12-28',time:'08:00'}

test('市バスの直通と乗換で、降車時刻・乗車時刻と乗り場を区別',()=>{
 const dest=stop('光ケ丘')
 for(const name of ['名古屋','金山']){
  const from=rail(name)
  const {routes}=busOptions(net,schedule,from,dest,mon)
  const route=journeyNodes(net,from,dest,{legs:routes[0]})
  assert.equal(route.at(-1).name,'光ケ丘')
  assert.equal(route.at(-1).arrival,routes[0].at(-1).arrival)
  if(name==='名古屋'){
   assert.equal(route[0].platform,'10番のりば')
   assert.equal(route[0].time,'08:01')
   assert.equal(route.at(-1).arrival,'08:45')
  }else{
   assert.equal(route.length,3)
   assert.equal(route[1].time,routes[0][1].departure)
   assert.equal(route[1].arrival,routes[0][0].arrival)
   assert.notEqual(route[1].arrival,route[1].time)
  }
 }
})
test('聚楽園と光ケ丘の往復は、名鉄・徒歩・市バスを接続時刻の推定なしで案内',()=>{
 const a=rail('聚楽園'),b=stop('光ケ丘')
 for(const [from,to] of [[a,b],[b,a]]){
  const {connections}=busOptions(net,schedule,from,to,mon)
  assert(connections.length>1)
  const c=connections.find(x=>x.hub.name==='名古屋')
  assert.equal(c.bus.line,'基幹2')
  for(const connection of connections){
   const nodes=journeyNodes(net,from,to,{...connection,legs:[connection.bus]})
   assert.equal(nodes[0].station.name,from.name)
   assert.equal(nodes.at(-1).station.name,to.name)
   assert.equal(nodes.filter(n=>n.raw==='徒歩').length,1)
   assert(nodes.every(n=>!n.time&&!n.arrival))
   for(const [i,n] of nodes.entries()){
    if(n.lineId)assert(choices(net,n.station,nodes[i+1].station).find(x=>x.id===n.lineId))
    if(n.busFrom)assert(n.bus.reference.length)
   }
   if(from===a&&connection===c){
    assert.equal(nodes[2].terminal.name,'名古屋駅 市バスターミナル')
    assert.equal(nodes[2].platform,'10番のりば')
   }
  }
  for(const opts of [{off:['mtrplbus']},{date:'2030-01-01'}]){
   const empty=busOptions(net,schedule,from,to,{...mon,...opts})
   assert.deepEqual(empty.connections,[])
   assert.deepEqual(empty.routes,[])
  }
 }
})
