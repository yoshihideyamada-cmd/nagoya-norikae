import {level} from './indoor.js'
import {plansA} from './station-plans-a.js'
import {plansB} from './station-plans-b.js'
import {kanayama1F} from './station-kanayama.js'
import {cityPlans,northGate} from './station-nagoya.js'
import {subwayKanayama,oasis,meitetsuBus} from './station-links.js'
import {bridges} from './station-bridges.js'

// 乗車方向と、取り込んだのりばを使い、歩く順に同一階の続きも並べる。
export function transferPlans(r,preferLift=false){
 const lift=!!(preferLift&&r.lift)
 if(r.station==='金山'&&r.from==='名鉄'){
  const first=kanayama1F(r,lift)||[]
  return r.to==='M'?[...first,...subwayKanayama(r,lift)]:first
 }
 const base=plansA(r,lift)||plansB(r,lift)||[]
 if(r.station==='名古屋'||r.station==='名鉄名古屋')base.push(...(bridges(r,lift)||[]))
 if(r.terminal==='名古屋駅 市バスターミナル')return [...base,...cityPlans(r,lift)]
 if(r.terminal==='名鉄バスセンター')return [...base,...meitetsuBus(r)]
 if(r.terminal?.includes('オアシス21')){
  const bus=oasis(r,lift)
  if(base.length)base.at(-1).end=bus.shift().end
  return [...base,...bus]
 }
 if(r.from==='名鉄'&&r.to==='H')return [northGate('H'),...base]
 return base
}

export function floorChange(from,to){
 if(from.link)return from.link
 if(to.area)return to.route?'続いて 改札から出口へ':'続いて 出入口の位置を確認'
 if(from.floor===to.floor)return '続いて '+to.floor
 if(level(from.floor)==null||level(to.floor)==null)return to.floor+'へ進む'
 const action=to.floor==='地下通路'||level(from.floor)>level(to.floor)?'下りる':'上がる'
 const device=(from.end+' '+to.start).match(/エスカレーター|エレベーター|EV|階段/)?.[0]||
  ({lift:'EV',escalator:'エスカレーター',stairs:'階段'})[from.marks?.find(([x,y])=>x===from.points.at(-1)[0]&&y===from.points.at(-1)[1])?.[2]]
 return (device?device+'で':'')+to.floor+'へ'+action
}
