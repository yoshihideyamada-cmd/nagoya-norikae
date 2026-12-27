import {jrPassages} from './jr-passages.js'
import {meitetsuPassages} from './meitetsu-passages.js'
import {railContext} from './rail-context.js'
import {metroLandings} from './metro-landings.js'
import {metroGatePlans} from './metro-gates.js'
import {subwayHalls} from './metro-halls.js'
import {meitetsuFloors,meitetsuInterchange} from './plan-meitetsu.js'
import {jrPlans,jrCrossings,jrInterchange} from './plan-jr.js'
import {kintetsuFloors} from './plan-kintetsu.js'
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
import {firstPlatform,metroSequence,railOrder,railRoutes,sequence,transferOrder} from './indoor.js'

// 乗り換え専用の案内は駅外に誘導しない。地下街の図とは改札で接続する。
export function exitPlans(ride,info,lift,areas,guide,railExits,next){
 const cards=rawPlans(ride,info,lift,areas,guide,railExits,next)
 if(ride.symbol&&cards.some(p=>p.sequence))return metroLandings(cards,ride,info,guide)
 if(!ride.symbol&&cards.some(p=>p.sequence)){
  const joined=ride.op==='JR'?jrCrossings(cards,ride,info,lift):cards
  if(ride.op==='JR'||ride.op==='名鉄')return railOrder(joined,ride,lift)
  return railContext(joined,ride,info,lift,areas,railExits)
 }
 return cards
}

function rawPlans(ride,info,lift,areas,guide,railExits,next){
 if(info.way?.start?.startsWith('伏見東')){
  const hall=fushimiMallPlan(info.way)
  const before=fushimiPlans(ride,info,lift)
  if(hall)return [...(before||[]),hall]
  if(before)return before
 }
 const mall=!!info.way?.path?.length
 // EVで改札に着いた後も、同じ出口の一般通路を表示可能。専用のEV経路がある場合は混ぜない。
 const stepFree=lift&&!!(info.origin?.liftApproach||info.origin?.elevator)
 const plan=mall?null:areaPlan(ride,info,areas,guide,railExits,next,ride.symbol?stepFree:lift)
 const fallback=plan?[plan]:[]
 if(next&&(ride.op==='JR'||ride.op==='名鉄')&&next.from){
  const same=next.op===ride.op&&next.from.name===ride.to.name
  const interchange=same&&(ride.op==='JR'?jrInterchange:meitetsuInterchange)(ride,next,lift)
  if(interchange?.length)return interchange
  const order=transferOrder(ride,info,next,same)
  return same?[order]:[order,...fallback]
 }
 if(next||info.estimated)return fallback
 // 久屋大通の北改札は桜通の北側。駅と地下街が共用する4出口は、改札から両側の階段まで描く。
 if(ride.symbol&&ride.to.code==='M06'&&info.way?.gate==='北改札口'&&!mall&&!stepFree){
  const out=subwayHalls(ride,info,'B1',false)
  const before=out&&metroGatePlans(ride,info,lift)
  if(before){
   if(lift)out[0].hint='ここから地上までは階段です。段差を避ける場合は1A・1B方面の地上行きEVへ。'
   return [...before,...out]
  }
 }
 const railway=({JR:jrPlans,名鉄:meitetsuFloors,近鉄:kintetsuFloors})[ride.op]
 const passage=({JR:jrPassages,名鉄:meitetsuPassages})[ride.op]
 const railPlan=preferLift=>railway?.(ride,info,preferLift,areas,railExits)||passage?.(ride,info,preferLift,areas,railExits)
 if(mall&&ride.to.name==='栄町'){
  const cards=meitetsuFloors(ride,info,lift,areas,railExits)
  if(cards?.length)cards.at(-1).end=info.way.gate
  return cards||fallback
 }
 if(mall&&ride.to.name==='名鉄名古屋'&&info.way?.gate==='北改札'&&lift){
  const stairs=meitetsuPlans(ride,info,false)
  if(stairs){
   stairs[0].hint='北改札には階段があります。段差を避ける場合は中央改札のEVへ。'
   return stairs
  }
 }
 const custom=kanayamaExitPlans(ride,info,lift)||kozojiPlans(ride,info,lift)||meitetsuPlans(ride,info,lift)||kintetsuPlans(ride,info,lift)||
  (ride.symbol?subwayExitPlans(ride,info,lift):
   !mall&&railPlan(lift))
 // 優先できるEVも別の改札も指定されていない場合、通常経路を明記して併記。
 if(!custom&&railway&&!mall&&lift&&!stepFree&&!info.board?.liftNote&&!info.origin?.liftGate){
  const ordinary=railPlan(false)
  if(ordinary?.length){
   ordinary[0].hint=['一般経路の図です。段差を避ける経路は駅で確認してください。',ordinary[0].hint].filter(Boolean).join(' ')
   return ordinary
  }
 }
 if(custom?.length){
  if(ride.symbol&&custom[0].start.includes('改札')){
   const before=metroSequence(ride,info,guide,lift,true)
   firstPlatform(ride,info,guide,before)
   return [...before,...custom]
  }
  return custom
 }
 if(ride.symbol){
  const code=ride.to.code,gate=info.way?.gate
  const alias=c=>({...ride,to:{...ride.to,code:c}})
  const passage=!mall&&!plan?.route&&(metroLink(ride,info,stepFree)||metroLoop(ride,info,stepFree)||metroEast(ride,info,stepFree)||
   metroSakura(ride,info,stepFree)||metroTsuruma(ride,info,stepFree)||
   code==='K02'&&metroLink(alias('M11'),info,stepFree)||
   code==='H09'&&metroTsuruma(alias('T07'),info,stepFree))
  const extra=!mall&&!plan?.route&&!passage&&(!stepFree||code==='S01')&&subwayHalls(ride,info,guide.indoor?.[code]?.gates?.[gate],stepFree)
  const gateOnly=mall||!!plan?.route||!!passage||!!extra||!info.number
  const cards=gateOnly&&metroGatePlans(ride,info,lift)||metroSequence(ride,info,guide,lift,gateOnly)
  firstPlatform(ride,info,guide,cards)
  const after=passage||extra?.[0]||(plan?.route&&plan)
  if(after){
   if(lift&&!stepFree)after.hint=[after.hint,'ここからは一般通路の図です。段差を避ける場合は地上行きEVの表示へ。'].filter(Boolean).join(' ')
   return [...cards,after,...(extra?extra.slice(1):[])]
  }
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
