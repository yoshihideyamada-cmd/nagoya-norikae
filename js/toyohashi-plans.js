// JR東海 豊橋駅構内図 toyohashi_260127.gif に合わせ、東口を上、名古屋を左。
// https://railway.jr-central.co.jp/station-guide/shinkansen/toyohashi/map.html
// https://railway.jr-central.co.jp/station-guide/shinkansen/toyohashi/barrier-free.html
// https://www.rbs-tokai.co.jp/jiyutsuro/ （東西自由連絡通路・東口デッキ）
// 飯田線の一部は東海道線と同じ4番を使用。2・3番は同じ島だが路線が異なる。
function platforms(mei,nums,lift){
 const n=nums.length===1?nums[0]:null
 const start=n?n+'番ホーム':'飯田線ホーム'
 const device=lift?'EV':'階段',mark=lift?'lift':'stairs'
 const p={floor:'1F',h:253,start,end:'改札への'+device,
  title:start+'から「JR線・名鉄線 改札口」の'+device+'へ',
  link:device+'で2Fへ上がる',
  areas:[[13,29,269,46,'platform'],[13,110,269,46,'platform'],[13,193,315,46,'platform']],
  tracks:[[[7,84],[239,84]],[[7,100],[239,100]],[[7,166],[239,166]],[[7,182],[332,182]]],
  marks:[],labels:[[74,15,'名古屋・豊川側',12],[273,15,'浜松側',12],
   [74,52,'1番 飯田線'],[74,123,'2番 飯田線'],[74,143,'3番 名鉄線'],[74,216,'4番 JR線']],
  branches:[]}
 for(const i of nums){
  const y=i===1?52:i===4?216:133
  const path=[[144,y],[i===4&&lift?293:253,y]]
  if(!p.points)p.points=path
  else p.branches.push(path)
  p.marks.push([...path.at(-1),mark,'up'])
 }
 if(!n)p.hint='到着した番線の青い線だけをたどります。'
 else if(mei)p.hint='2番・3番は同じホームです。JR線と共通の改札を使います。'
 else if(n!==4)p.hint='線路が終わる側へ進みます。'
 return p
}

function concourse(east,lift){
 const device=lift?'EV':'階段',end=east?'東口':('西口の'+device)
 // 改札の正面から自由通路を見て、右が東口・左が西口。
 return {floor:'2F',h:297,start:'JR線・名鉄線改札口',end,
  title:'JR線・名鉄線の改札を出て'+(east?'右へ。カルミア側の東口へ':'左へ。新幹線改札の前を通って西口へ'),
  hint:east?'東口は2階の歩行者デッキに出ます。地上へはデッキの'+device+'を利用してください。':'新幹線の改札には入らず、自由通路をそのまま進みます。',
  areas:[[77,7,72,283,'hall'],[149,68,184,76,'paid'],[149,185,184,53,'paid'],[152,9,106,44,'room']],
  points:[[292,108],[113,108],[113,east?25:267]],
  marks:[[160,108,'gate'],[160,211,'gate'],[113,east?25:267,east?'exit':lift?'lift':'stairs','down']],
  labels:[[43,25,'東口'],[205,31,'カルミア'],[239,84,'JR線・名鉄線',12],[239,131,'改札口',12],
   [46,164,'自由通路'],[249,211,'新幹線改札口'],[43,267,'西口'],...east?[]:[[190,267,device]]],
  ...(east?{}:{link:device+'で西口の地上へ下りる'})}
}

export function toyohashiPlans(ride,info,lift){
 if(ride?.to?.name!=='豊橋'||info?.way?.path?.length||info?.estimated)return
 const label=info?.origin?.name||info?.label
 if(!['東口','西口'].includes(label))return
 const raw=ride.name||ride.line||''
 const mei=ride.op==='名鉄'&&/^(名鉄)?名古屋本線$/.test(raw)
 if(!mei&&!(ride.op==='JR'&&/^(JR)?飯田線$/.test(raw)))return
 const allowed=mei?[3]:[1,2,4]
 const value=String(ride.arrivalPlatform??'').normalize('NFKC').trim()
 const nums=value?[...new Set(value.match(/\d+/g)?.map(Number)||[])]:allowed
 if(!nums.length||nums.some(n=>!allowed.includes(n)))return
 const east=label==='東口'
 const cards=[platforms(mei,nums,lift),concourse(east,lift)]
 if(!east){
  cards.push({floor:'1F',h:132,start:lift?'EV前':'階段下',end:'西口',
   title:'西口の駅前広場へ',areas:[[116,6,108,59,'hall'],[7,65,326,60,'outside']],
   points:[[170,31],[170,94]],marks:[[170,31,lift?'lift':'stairs','down'],[170,94,'exit']],
   labels:[[73,31,lift?'EV前':'階段下'],[249,94,'西口広場']]})
 }
 return cards
}
