// JR東海 高蔵寺駅の構内図を、ホームは北が上、地下は改札を出る方向が上になるように再配置。
// https://railway.jr-central.co.jp/station-guide/tokai/kozoji/map.html
// 北口には乗り場別の複数の階段がある。バスの行き先を特定できないときは階段を指定しない。
export function kozojiPlans(ride,info,lift){
 if(ride.op!=='JR'||ride.to.name!=='高蔵寺')return
 const exit=info.label||info.origin?.name
 if(exit&&!['南口','北口'].includes(exit))return
 const start=lift?'ホームのEV':'ホームの階段'
 const platform={floor:'ホーム',start:'中央線ホーム',end:start,h:158,link:'地下の改札階へ下りる',
  title:(lift?'多治見寄りのEV':'「改札口」の階段')+'で地下へ下りる',
  areas:[[9,31,322,95,'platform']],tracks:[[[9,17],[331,17]],[[9,141],[331,141]]],
  points:lift?[[137,82],[264,82]]:[[193,82],[91,82]],
  step:'down',marks:[[91,82,'stairs'],[264,82,'lift']],
  labels:[[67,49,'名古屋方面',12],[267,49,'多治見方面',12],[91,109,'階段'],[264,109,'EV']]}
 const tracks=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)||[]
 const banks=[[5,6],[3],[1,2]]
 const selected=banks.map((group,i)=>tracks.length&&tracks.every(t=>group.includes(t))?i:-1).find(i=>i>=0)
 const marks=[],areas=[[39,12,267,43,'hall'],[139,53,52,48,'paid'],[42,97,250,57,'paid']]
 const labels=[[77,32,'← 北口'],[261,32,'南口 →'],[215,69,'改札口'],[98,74,'精算所',12]]
 const starts=[]
 for(const [i,x] of [67,165,263].entries()){
  areas.push([x-25,139,50,91,'paid'])
  if(selected===undefined||selected===i){
   starts.push([[x,200],[x,123],...(i===1?[]:[[165,123]])])
   marks.push([x,200,lift?'lift':'stairs'])
  }
  labels.push([x,247,banks[i].join('・')+'番線',13])
 }
 const gate={floor:'地下',link:'改札を出て南北自由通路へ',start,end:'改札口',title:lift?'EVを降り、改札口の表示へ':'階段を下り、改札口へ',
  hint:selected===undefined?'降りた番線の矢印から進みます。':undefined,
  h:265,areas,points:[...starts[0],[165,68]],branches:starts.slice(1),marks:[...marks,[165,68,'gate']],labels}
 const north=exit==='北口'
 const pass={floor:'地下',start:'改札口',end:exit||'南北自由通路',h:181,
  title:exit?'改札を出て'+(north?'左へ。北口の表示に沿って直進':'右へ。南口の駅前広場へ'):'改札を出て左が北口、右が南口',
  hint:north?'バスに乗る場合は、通路でのりばの番号を確認してから階段を上がります。':undefined,
  areas:[[8,49,324,55,'hall'],[194,98,56,67,'paid'],[42,23,37,33,'hall'],[99,23,37,33,'hall'],
   [42,100,37,33,'hall'],[99,100,37,33,'hall']],
  points:[[222,135],[222,77],...(exit?[[north?25:310,77]]:[])],
  marks:[[222,135,'gate'],[61,40,'stairs'],[118,40,'stairs'],[61,116,'stairs'],[118,116,'stairs']],
  labels:[[24,48,'北口'],[296,48,'南口'],[88,12,'バスのりば',12],[286,135,'改札口'],[279,16,'東 ↑',10]]}
 return [platform,gate,pass]
}
