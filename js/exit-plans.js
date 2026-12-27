import {railFloorPlans} from './rail-floor-guide.js'
import {jrLocalPlans} from './jr-local-plans.js'
import {toyohashiPlans} from './toyohashi-plans.js'
import {jrExpressPlans} from './jr-express-plans.js'
import {jrLiftPlans} from './jr-lift-plans.js'
import {meitetsuLocalPlans} from './meitetsu-local-plans.js'
import {jrPassages} from './jr-passages.js'
import {meitetsuPassages} from './meitetsu-passages.js'
import {railContext} from './rail-context.js'
import {metroLandings} from './metro-landings.js'
import {metroGatePlans} from './metro-gates.js'
import {subwayHalls,paint} from './metro-halls.js'
import {meitetsuFloors,meitetsuInterchange,meitetsuLiftPlans} from './plan-meitetsu.js'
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
import {firstPlatform,metroSequence,railRoutes,sequence,transferOrder} from './indoor.js'

// 乗り換え専用の案内は駅外に誘導しない。地下街の図とは改札で接続する。
export function exitPlans(ride,info,lift,areas,guide,railExits,next){
 const cards=rawPlans(ride,info,lift,areas,guide,railExits,next)
 if(ride.symbol&&cards.some(p=>p.sequence))return metroLandings(cards,ride,info,guide)
 if(!ride.symbol&&cards.some(p=>p.sequence)){
  const joined=ride.op==='JR'?jrCrossings(cards,ride,info,lift):cards
  if(ride.op==='JR'||ride.op==='名鉄')return railFloorPlans(joined,ride,info,lift,areas)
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
 const stationPlan=({JR:jrLocalPlans,名鉄:meitetsuLocalPlans})[ride.op]
 const elevatorPlan=({JR:jrLiftPlans,名鉄:meitetsuLiftPlans})[ride.op]
 const railPlan=preferLift=>toyohashiPlans(ride,info,preferLift)||railway?.(ride,info,preferLift,areas,railExits)||
  passage?.(ride,info,preferLift,areas,railExits)||jrExpressPlans(ride,info,preferLift,areas,railExits)||elevatorPlan?.(ride,info,preferLift,areas,railExits)||
  stationPlan?.(ride,info,preferLift,areas,railExits)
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
 let custom=kamiida(ride,info,lift)||kanayamaExitPlans(ride,info,lift)||kozojiPlans(ride,info,lift)||meitetsuPlans(ride,info,lift)||kintetsuPlans(ride,info,lift)||
  (ride.symbol?subwayExitPlans(ride,info,lift):
   !mall&&railPlan(lift))
 // 優先できるEVも別の改札も指定されていない場合、通常経路を明記して併記。
 if(!custom&&railway&&!mall&&lift&&!stepFree&&!info.board?.liftNote&&!info.origin?.liftGate&&
  !(ride.op==='名鉄'&&['名鉄名古屋','上小田井','東岡崎','聚楽園'].includes(ride.to.name))){
  const ordinary=railPlan(false)
  if(ordinary?.length){
   ordinary[0].hint=['一般経路の図です。段差を避ける経路は駅で確認してください。',ordinary[0].hint].filter(Boolean).join(' ')
   custom=ordinary
  }
 }
 if(!custom&&!mall&&lift&&ride.op==='名鉄'){
  // 選択した改札自体が階段側のときも、別の出入口と混同しない。
  const warning={
   名鉄名古屋:'北改札へは階段です。EVを使う場合は降車ホーム中央のEVから中央改札方面へ。',
   上小田井:'北改札側は階段です。EVを使う場合は南改札へ。',
   東岡崎:'地下の中央改札は階段です。EVを使う場合は3階の東改札口へ。',
   聚楽園:'跨線橋の階段を使う経路です。EVを利用する場合はホームの案内表示を確認してください。'
  }[ride.to.name]
  const normal=warning&&(meitetsuPlans(ride,info,false)||railPlan(false))
  if(normal?.length){
   normal[0].caution=warning
   return normal
  }
 }
 if(custom?.length){
  if(custom[0].afterGate){
   const route=railRoutes(ride,info,railExits)[0]
   const gate=route?.via.findIndex(([,text])=>text.includes('改札'))
   if(gate>0)return [...railFloorPlans(sequence(route.via.slice(0,gate+1),route.note),ride,info,lift,areas),...custom]
  }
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

// 上飯田（名鉄小牧線から）。交通局の音声案内 5202～5204 の分岐・曲がる向きで接続。
// 案内開始点は乗車ドアの指定ではなく、1番線で誘導ブロックをたどるときの目印。
function kamiida(ride,info,lift){
 if(ride.op!=='名鉄'||ride.to.name!=='上飯田'||ride.previous!=='味鋺'||info.way?.path?.length)return
 const number=info.label?.match(/^([123])番出口$/)?.[1]
 if(!number||ride.arrivalPlatform&&!/^1番(ホーム|線|のりば)$/.test(String(ride.arrivalPlatform).normalize('NFKC')))return
 const start=(lift?9:13)+'番乗降口',device=lift?'EV':'中央階段',kind=lift?'lift':'stairs'
 const platform={floor:'B2',h:195,start:'1番ホーム・'+start,end:device,
  title:start+'の前から誘導ブロックをたどり、左の'+device+'へ',
  areas:[[68,11,192,169,'platform']],tracks:[[[48,11],[48,180]],[[280,11],[280,180]]],
  points:[[245,57],[147,57],[147,143]],marks:[[245,57,'walk'],[147,143,kind]],
  labels:[[306,28,'↑北'],[306,90,'1番'],[26,90,'2番'],[198,27,start],[207,143,device]],
  link:device+'でB1へ上がる'}
 const inside=paint('B1',device,'改札口',lift?'EVを出て左へ。突き当たりで右へ曲がり、北へ約16m進む':
  '階段を上がって右、突き当たりをもう一度右へ。約16m進んで改札口へ',
  [...(lift?[229,209,229,154]:[192,98,192,154]),105,154,105,49,201,49,201,4],[],kind,'gate')
 if(lift&&number==='3'){
  const out=paint('B1','改札口','3番出口EV','階段への分岐を過ぎ、突き当たりを左へ。まっすぐ進んでEVに乗る',
   [236,200,236,57,58,57],[[[236,139,91,139],'3番階段']],'gate','lift')
  out.hint='地上でEVを出て直進すると上飯田通の西側歩道です。'
  return [platform,inside,out]
 }
 if(lift&&number==='2'){
  const out=paint('B1','改札口','中間階行きEV','突き当たりを右へ。すぐ左のEVで地下中1階へ',
   [158,186,158,80,205,80,205,19],[],'gate','lift')
  out.link='EVで地下中1階へ上がる'
  const upper=paint('地下中1階','EV','地上行きEV','約17m進んで左へ。階段を過ぎて右、次を左へ',
   [43,19,43,127,234,127,234,183,292,183],[[[96,127,96,78],'B1へ']],'lift','lift')
  upper.hint='地上でEVを出ると市バスターミナルの北西角です。'
  return [platform,inside,out,upper]
 }
 const [out]=subwayHalls({to:{code:'K01'}},{number,way:{gate:'改札口'}},'B1',false)
 if(lift)out.caution='1番出口には階段があります。地上までEVを使う場合は2番または3番出口へ。'
 out.link='階段で踊り場へ上がる'
 const landing=number==='1'?paint('踊り場','3つ目の踊り場','1番出口の階段','約23m直進して右、約12m先を左へ。階段を上がると上飯田通の東側',
  [103,197,103,96,226,96,226,25],[],'stairs'):
  number==='2'?paint('地下中1階','階段','2番出口の階段','約4m先を左折。約29m先を右折し、階段を上がると市バスターミナルの西側',
  [55,20,55,79,268,79,268,145],[],'stairs'):
  paint('踊り場','4つ目の踊り場','3番出口の階段','右に折り返して階段を上がると上飯田通の西側歩道',
   [257,131,107,131,107,39,257,39],[],'stairs')
 return [platform,inside,out,landing]
}
