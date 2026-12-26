import {metroLink} from './metro-link.js'
import {metroLoop} from './metro-loop.js'
import {metroEast} from './metro-east.js'
import {metroSakura} from './metro-sakura.js'
import {metroTsuruma} from './metro-tsuruma.js'
import {kintetsuPlans} from './kintetsu-exits.js'
import {meitetsuPlans} from './meitetsu-exits.js'
import {fushimiPlans} from './fushimi-plans.js'
import {fushimiMallPlan} from './mall-plan.js'
import {areaPlan} from './exit-area.js'
import {kanayamaExitPlans} from './kanayama-exits.js'
import {subwayExitPlans} from './subway-exit-plans.js'
import {kozojiPlans} from './kozoji.js'
import {firstPlatform,metroSequence,railRoutes,sequence} from './indoor.js'

// 乗り換え専用の案内は駅外に誘導しない。地下街の図とは改札で接続する。
export function exitPlans(ride,info,lift,areas,guide,railExits,next){
 if(info.way?.start?.startsWith('伏見東')){
  const hall=fushimiMallPlan(info.way)
  if(hall)return [...(fushimiPlans(ride,info,lift)||[]),hall]
 }
 const mall=!!info.way?.path?.length
 const plan=mall?null:areaPlan(ride,info,areas,guide,railExits,next,lift)
 const fallback=plan?[plan]:[]
 if(next||info.estimated)return fallback
 const custom=kanayamaExitPlans(ride,info,lift)||kozojiPlans(ride,info,lift)||meitetsuPlans(ride,info,lift)||kintetsuPlans(ride,info,lift)||
  (ride.symbol&&subwayExitPlans(ride,info,lift))
 if(custom?.length){
  if(ride.symbol&&custom[0].start.includes('改札')){
   const before=metroSequence(ride,info,guide,lift,true)
   firstPlatform(ride,info,guide,before)
   return [...before,...custom]
  }
  return custom
 }
 if(ride.symbol){
  const passage=!mall&&!plan?.route&&(metroLink(ride,info,lift)||metroLoop(ride,info,lift)||metroEast(ride,info,lift)||
   metroSakura(ride,info,lift)||metroTsuruma(ride,info,lift))
  const cards=metroSequence(ride,info,guide,lift,mall||!!plan?.route||!!passage)
  firstPlatform(ride,info,guide,cards)
  const after=passage||(plan?.route&&plan)
  // 平面図が始まる改札を、同じ階の単独カードでもう一度表示しない。
  const last=cards.at(-1)
  if(after&&cards.length>1&&last?.sequence&&last.labels.length===2&&
    last.end===after.start&&last.floor===after.floor){
   cards.pop()
   const previous=cards.at(-1)
   previous.link=(previous.link||after.floor+'へ進む')+' ・ '+after.start+'を出る'
  }
  if(after)return [...cards,after]
  if(cards.length)return cards
 }else if(mall&&ride.op==='JR'&&ride.to.name==='名古屋'){
  // 地下街の案内は改札から始まる。出口（桜通口）と桜通の改札口を区別する。
  const gate={JR桜通:'桜通口改札',JR中央:'中央口改札',JR広小路:'広小路口改札',JR太閤南:'太閤通南口改札'}[info.way.start]
  if(gate&&(ride.name||ride.line)!=='東海道新幹線')
   return sequence([['高架','ホーム'],['1F',gate]])
 }else if(!mall){
  const routes=railRoutes(ride,info,railExits)
  const cards=[]
  for(const route of routes){
   const part=sequence(route.via,route.note)
   if(!part.length)continue
   if(routes.length>1||route.title.includes('とき'))part[0].alternative=route.title
   if(routes.length===1)firstPlatform(ride,info,guide,part)
   cards.push(...part)
  }
  if(cards.length)return cards
 }
 return fallback
}
