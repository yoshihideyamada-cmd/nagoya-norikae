import {fushimiPlans} from './fushimi-plans.js'
import {fushimiMallPlan} from './mall-plan.js'
import {areaPlan} from './exit-area.js'
import {kanayamaExitPlans} from './kanayama-exits.js'
import {subwayExitPlans} from './subway-exit-plans.js'

// 路線・改札・選択した出口が一致する通路を優先。地下街は既存の通路図を使う。
export function exitPlans(ride,info,lift,areas,guide,railExits,next){
 if(info.way?.start?.startsWith('伏見東')){
  const hall=fushimiMallPlan(info.way)
  if(hall)return [...(fushimiPlans(ride,info,lift)||[]),hall]
 }
 if(info.way?.path?.length)return []
 if(!next&&!info.estimated){
  const plans=kanayamaExitPlans(ride,info,lift)||(ride.symbol&&subwayExitPlans(ride,info,lift))
  if(plans?.length)return plans
 }
 const plan=areaPlan(ride,info,areas,guide,railExits,next,lift)
 return plan?[plan]:[]
}
