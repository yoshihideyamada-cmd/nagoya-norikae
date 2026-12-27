// 近鉄の駅構内図を参照し、階と設備の位置関係を平面で示す。
// https://www.kintetsu.co.jp/soukatsu/kounai/nagoya.html
// https://www.kintetsu.co.jp/soukatsu/kounai/kuwana.html
// https://www.kintetsu.co.jp/soukatsu/kounai/yokkaichi.html
// 降車口と車両の停止位置は一定しない。出発点はホーム上の目安。
function platform(floor,start,end,title,at,device,a,b){
 const x=at?250:90
 return {floor,start,end,title,h:155,
  areas:[[10,32,320,89,'platform']],tracks:[[[10,18],[330,18]],[[10,136],[330,136]]],
  points:[[at?85:255,79],[x,79]],marks:[[x,79,device]],
  labels:[[69,48,a,12],[271,48,b,12],[170,108,start]]}
}
function nagoya(exit,nums,lift){
 const main=exit==='正面改札口'
 if(nums.some(n=>n<1||n>5)||!main&&exit!=='地下改札口'||main&&lift)return
 const start=nums.length?nums.join('・')+'番に到着':'近鉄ホーム'
 // 3・4番線は降車専用ホームもあり、番線から開扉側を決めつけない。
 if(!main)return [{floor:'B1',start,end:exit,title:'電車の先頭側へ。JRと名鉄の連絡改札の間にある「地下改札口」を出る',
  h:245,areas:[[90,200,160,42,'platform'],[17,92,306,108,'paid'],
   [100,8,140,84,'hall'],[17,8,78,84,'room'],[245,8,78,84,'room']],
  points:[[170,218],[170,92],[170,52]],marks:[[170,92,'gate'],[45,92,'gate'],[295,92,'gate']],
  labels:[[55,41,'JR'],[55,62,'連絡改札',12],[285,41,'名鉄'],[285,62,'連絡改札',12],
   [170,26,'地下通路'],[234,119,'地下改札口',14],[78,181,'車止め側'],[257,180,'車止め側']]}]
 const stairs='正面改札への階段'
 return [platform('B1',start,stairs,'ホーム中ほどの「正面改札口」への階段を上がる',true,'stairs','大阪側','先頭側'),
  {floor:'M1F',start:stairs,end:'地上への階段',h:214,
   title:'線路の上の通路を正面改札口まで進み、改札を出て地上へ',
   areas:[[14,27,268,58,'paid'],[210,82,72,40,'paid'],[90,121,238,81,'hall'],
    [16,121,74,81,'room']],points:[[46,54],[246,54],[246,121],[246,171]],
   marks:[[46,54,'stairs'],[246,121,'gate'],[246,171,'stairs']],
   labels:[[138,14,'ホーム上の通路'],[52,153,'駅営業所',12],[159,111,'正面改札口'],[161,174,'地上へ']]},
  {floor:'1F',start:'地上への階段',end:'駅前',title:'地上に出たら、駅前から徒歩案内へ',h:150,
   areas:[[8,8,324,66,'outside'],[102,74,136,70,'hall']],
   points:[[170,119],[170,36]],marks:[[170,119,'stairs']],
   labels:[[74,39,'駅前'],[255,40,'市バス方面']]}]
}

// 桑名では改札が自由通路の北側。線路の西側が近鉄、東側がJR。
// 養老鉄道ののりかえ改札は通らない。
function kuwana(exit,nums,previous,lift){
 if(!['西口','東口'].includes(exit))return
 const side=nums.length?nums.every(n=>n===6)?6:nums.every(n=>n===7||n===8)?7:0:
  previous==='近鉄長島'?6:previous==='益生'?7:0
 if(!side)return
 const west=exit==='西口'
 const target=west?34:306
 const mark=lift?'lift':'stairs',kind=lift?'EV':'階段'
 const start=side===6?'6番ホーム':'7・8番ホーム'
 const first='改札への'+kind,second=exit+'への'+kind
 const x=side===6?194:103
 return [platform('1F',start,first,'「近鉄 改札口」の表示の'+kind+'で2階へ',lift,mark,'伊勢志摩側','名古屋側'),
  {floor:'2F',start:first,end:second,h:238,
   title:'近鉄改札口を出て'+(west?'右':'左')+'へ。自由通路を'+exit+'まで進む',
   areas:[[58,10,174,126,'paid'],[7,136,326,87,'hall'],[233,75,98,61,'room']],
   points:[[x,55],[x,95],[144,95],[144,136],[144,172],[target,172]],
   marks:[[103,55,mark],[194,55,mark],[144,136,'gate'],[target,172,mark]],
   labels:[[103,27,'7・8番'],[194,27,'6番'],[82,117,'近鉄改札口',12],[282,107,'JR側'],
    [34,204,'西口'],[170,204,'自由通路'],[306,204,'東口']]},
  {floor:'1F',start:second,end:exit,h:140,title:exit+'から駅前へ',
   areas:[[9,11,322,119,'outside']],points:west?[[235,71],[77,71]]:[[105,71],[263,71]],
   marks:[[west?235:105,71,mark]],labels:[[west?77:263,40,exit],[170,108,'駅前']]}]
}

function yokkaichi(exit,nums,previous,lift){
 if(!['北改札口','南改札口'].includes(exit))return
 const side=nums.length?[1,3,5].find(n=>nums.every(m=>m===n||m===n+1)):
  ({川原町:1,新正:3,中川原:5})[previous]
 if(!side)return
 const north=exit==='北改札口'
 const device=lift?'lift':'stairs'
 const start=side+'・'+(side+1)+'番ホーム'
 const end=lift?'ホームのEV':'改札階への階段'
 const x=({1:233,3:150,5:68})[side]
 const y=side===5?76:lift?128:north?76:174
 const goal=north?36:219
 const title=side===5?'湯の山線の車止め側から2階へ':lift?'ホームのEVで2階へ':
  (north?'名古屋':'伊勢中川')+'寄りの階段を下りる'
 const path=[[x,y]]
 if(x!==233)path.push([233,y])
 path.push([233,goal])
 return [platform('3F',start,end,title,side===5||north,device,side===5?'湯の山温泉側':'伊勢中川側',side===5?'車止め側':'名古屋側'),
  {floor:'2F',start:end,end:exit,h:260,title:'「'+exit+'」の表示へ。'+(north?'名古屋側':'あすなろう鉄道側')+'の改札を出る',
   areas:[[29,42,84,80,'paid'],[110,42,168,177,'paid'],[178,7,140,35,'hall'],
    [178,218,140,35,'hall'],[29,150,81,68,'room']],
   points:path,marks:[[x,y,device],[233,36,'gate'],[233,219,'gate']],
   labels:[[67,26,'湯の山線'],[136,24,'名古屋線'],[290,26,'北改札口'],[290,235,'南改札口'],[69,181,'駅営業所',12]]}]
}

export function kintetsuPlans(ride,info,lift){
 if(ride.op!=='近鉄')return
 const exit=(info.way?.path?.length?info.way.gate:info.label||info.way?.gate||info.origin?.name||'').split('・')[0]
 const nums=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)||[]
 if(ride.to.name==='近鉄名古屋')return nagoya(exit,nums,lift)
 if(ride.to.name==='桑名')return kuwana(exit,nums,ride.previous,lift)
 if(ride.to.name==='近鉄四日市')return yokkaichi(exit,nums,ride.previous,lift)
}
