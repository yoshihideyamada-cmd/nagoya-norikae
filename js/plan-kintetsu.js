// 近鉄公式の構内図を上から見た向きに展開。図の右は名古屋線が名古屋方、
// 大阪線が伊勢中川方など。北固定ではない。座標と向きの根拠は docs/plan-kintetsu.md。
// 始点は降車したホーム上の目安。列車の停止位置や車両のドア位置は表さない。
const nameOf=ns=>ns.join('・')+'番ホーム'
const pair=[[2],[1]],islands=[[3,4],[1,2]],osaka=[[1],[2]]
const track=(y,x=9,end=331)=>[[x,y],[end,y]]
function hall(points,type='paid',width=28){
 const parts=[]
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],[a,b]=points[i],delta=width/2
  const n=Math.max(1,Math.ceil(Math.min(Math.abs(a-x),Math.abs(b-y))/4))
  const dx=(a-x)/n,dy=(b-y)/n
  for(let j=0;j<n;j++)parts.push([
   Math.min(x+dx*j,x+dx*(j+1))-delta,Math.min(y+dy*j,y+dy*(j+1))-delta,
   Math.abs(dx)+width,Math.abs(dy)+width,type])
 }
 return parts
}
function sideFor(ride,platforms,previous){
 const nums=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)
 if(nums)return platforms.findIndex(row=>nums.every(n=>row.includes(n)))
 return previous.findIndex(names=>Array.isArray(names)?names.includes(ride.previous):names===ride.previous)
}
const matsu='伊勢中川',nagoya='名古屋',osakaEnd='大阪'
// 地平の駅。上下のホームからのスロープと改札までを、公式図にある折れ点で指定する。
// [線路の左右, ホーム番号, 各ホームの到着元, 踏切から先がどちらのホーム側か,
//  上下のホームからの道, 改札（最終2点は改札、屋外）, 出口名, 施設, その他の線路]
const flat={
 米野:[[matsu,nagoya],pair,['黄金','近鉄名古屋'],0,
  [[[138,100],[259,100]],[[138,195],[259,195],[259,100]]],
  [[259,100],[259,48],[259,21],[178,21]],'北西側の駅舎',[[305,68,'wc']]],
 近鉄蟹江:[[matsu,nagoya],islands,['富吉','戸田'],0,
  [[[233,100],[112,100],[112,62]],[[233,195],[112,195],[112,62]]],
  [[112,62],[71,62],[24,62]],'北側の駅舎',[[112,25,'wc']],[68,231]],
 近鉄長島:[[matsu,nagoya],pair,['桑名','近鉄弥富'],1,
  [[[118,100],[233,100],[233,195]],[[118,195],[233,195]]],
  [[233,195],[276,195],[319,195]],'駅前広場側',[[210,250,'wc']]],
 霞ヶ浦:[[matsu,nagoya],pair,['阿倉川','近鉄富田'],1,
  [[[236,100],[153,100],[153,58],[75,58],[75,232]],[[236,195],[153,195],[153,232],[75,232]]],
  [[75,232],[75,263],[75,291]],'東側の駅舎',[[177,265,'wc']]],
 北楠:[[matsu,nagoya],pair,['楠','塩浜'],1,
  [[[216,100],[104,100],[104,195]],[[216,195],[104,195]]],
  [[104,195],[104,242],[104,275],[33,275]],'東側の駅舎',[[223,245,'wc']]],
 長太ノ浦:[[matsu,nagoya],pair,['箕田','楠'],0,
  [[[122,100],[262,100]],[[122,195],[262,195],[262,100]]],
  [[262,100],[262,53],[262,19]],'西側の駅舎',[[127,47,'wc']]],
 箕田:[[matsu,nagoya],pair,['伊勢若松','長太ノ浦'],0,
  [[[119,100],[221,100]],[[119,195],[221,195],[221,100]]],
  [[221,100],[221,51],[265,51],[312,51]],'西側の駅舎',[[105,50,'wc']]],
 千代崎:[[matsu,nagoya],pair,['白子','伊勢若松'],0,
  [[[245,100],[166,100]],[[245,195],[166,195],[166,100]]],
  [[166,100],[140,76],[84,76],[84,49],[84,20],[27,20]],'西側の駅舎',[[170,46,'wc']]],
 磯山:[['津',nagoya],pair,['千里','鼓ヶ浦'],0,
  [[[234,100],[116,100]],[[234,195],[116,195],[116,100]]],
  [[116,100],[116,52],[116,21],[42,21]],'西側の駅舎',[[116,240,'wc']]],
 千里:[['津',nagoya],pair,['豊津上野','磯山'],1,
  [[[119,100],[206,100],[206,195]],[[119,195],[206,195]]],
  [[206,195],[261,195],[261,241],[261,274],[316,274]],'東側の駅舎',[[162,249,'wc']]],
 豊津上野:[[matsu,nagoya],islands,['白塚','千里'],1,
  [[[118,100],[257,100],[257,195]],[[118,195],[257,195]]],
  [[257,195],[257,249],[257,286]],'東側の駅舎',[[100,256,'wc']],[67,228]],
 白塚:[['津',nagoya],islands,['高田本山','豊津上野'],1,
  [[[213,100],[77,100],[77,195]],[[213,195],[77,195]]],
  [[77,195],[77,258],[77,291]],'東側の駅舎',[[224,258,'wc']],[67,228]],
 江戸橋:[['津',nagoya],islands,['津','高田本山'],1,
  [[[231,100],[57,100],[57,120],[103,120],[103,195]],[[231,195],[103,195]]],
  [[103,195],[103,257],[69,257],[27,257]],'東側の駅舎',[[151,286,'wc']],[67,228]],
 明星:[[matsu,'賢島'],[[1,2],[3,4]],['斎宮','明野'],1,
  [[[112,100],[230,100],[230,195]],[[112,195],[230,195]]],
  [[230,195],[230,247],[230,287]],'南側の駅舎',[[145,259,'wc']],[67,228]],
 伊賀神戸:[[osakaEnd,matsu],osaka,['美旗','青山町'],0,
  [[[82,100],[134,100],[134,66],[250,66]],[[82,195],[134,195],[134,237],[209,237],[227,219],[250,219],[250,66]]],
  [[250,66],[250,47],[250,18]],'駅前広場側',[[293,41,'wc']],[43]],
 伊賀上津:[[osakaEnd,matsu],osaka,['青山町','西青山'],1,
  [[[108,100],[203,100],[203,195]],[[108,195],[203,195]]],
  [[203,195],[264,195],[264,236],[264,278]],'南側の駅舎'],
 大三:[[osakaEnd,matsu],osaka,['榊原温泉口','伊勢石橋'],1,
  [[[229,100],[95,100],[95,195]],[[229,195],[95,195]]],
  [[95,195],[95,250],[95,285]],'南側の駅舎',[[46,259,'wc']]],
 川合高岡:[[osakaEnd,matsu],osaka,['伊勢石橋','伊勢中川'],1,
  [[[207,100],[85,100],[85,195]],[[207,195],[85,195]]],
  [[85,195],[85,242],[85,289]],'南側の駅舎',[[34,234,'wc']]],
 鈴鹿市:[['平田町','伊勢若松'],osaka,['三日市','柳'],1,
  [[[234,100],[93,100],[93,195]],[[234,195],[93,195]]],
  [[93,195],[93,237],[93,281]],'駅前広場側']
}

// 海山道の東西両改札。スロープの先で方向が分かれる。
const miyamado=[[[232,100],[119,100]],[[232,195],[117,195]]]
const cross=[[119,100],[67,130],[67,156],[117,195]]
const west=[[119,100],[119,53],[119,19]],east=[[117,195],[117,244],[117,284]]
function ground(ride,exit){
 const double=ride.to.name==='海山道'
 const spec=double?[[matsu,nagoya],pair,['塩浜','新正'],exit==='西口'?0:1,miyamado,exit==='西口'?west:east,exit,[[211,62,'wc']]]:flat[ride.to.name]
 if(!spec)return
 const [dirs,platforms,from,near,roads,tail,end,fixtures=[],outer=[]]=spec
 const side=sideFor(ride,platforms,from)
 if(side<0||exit!==end||double&&!['東口','西口'].includes(exit))return
 const left=roads[0][0][0]>roads[0][1][0]
 const gateIndex=['米野','磯山','北楠','千代崎','千里'].includes(ride.to.name)?-3:-2
 const [gx,gy]=tail.at(gateIndex)
 const crossing=near!==side||outer.length&&ride.to.name!=='伊賀神戸'
 const custom=double&&near!==side?(side?[...cross].reverse():cross).slice(1):[]
 const points=[...roads[side],...custom,...tail.slice(1)]
 const masks=[...roads,...(double?[cross,east,west]:[tail])]
 const areas=masks.flatMap(path=>hall(path))
 const marks=[[gx,gy,'gate'],...fixtures]
 if(double)marks.push([...(near?west:east).at(-2),'gate'])
 const labels=[[33,148,dirs[0]+'側',11],[293,148,dirs[1]+'側']]
 const tracks=[track(133),track(162),...outer.map(y=>track(y,9,ride.to.name==='伊賀神戸'?202:331))]
 for(const [i,road] of roads.entries()){
  const [x,y]=road[0]
  const far=left?330:10
  const edge=(x+road[1][0])/2
  areas.push([Math.min(edge,far),y-21,Math.abs(edge-far),42,'platform'])
  labels.push([(x+far)/2,y,nameOf(platforms[i]),12])
 }
 areas.push(...hall(tail.slice(gateIndex),'outside',31))
 const offset=gx>=160?-1:1
 labels.push(tail.at(gateIndex-1)[1]===gy?[gx,gy+(gy<130?-26:26),'改札口']:[gx+offset*46,gy,'改札口'])
 const start=nameOf(platforms[side])
 const title=dirs[left?0:1]+'寄りへ。'+(crossing?'構内踏切を渡って':'踏切を渡らず')+(double?exit+'の':'')+'改札へ'
 return [{floor:'1F',start,end,title,tracks,points,marks,labels,areas,h:314}]
}
// 簡易改札やホームごとに出入口が分かれる駅。
function single(ride,exit,nums,from,control,areas,tracks,points,marks,labels,title,h){
 const side=sideFor(ride,nums,from)
 if(side<0||exit!==control[side])return
 const start=nums[side].length?nameOf(nums[side]):'ホーム'
 return [{floor:'1F',start,end:exit,title:title[side],h,areas,tracks,points:points[side],marks,labels}]
}
function direct(ride,exit,lift){
 const args=[ride,exit]
 switch(ride.to.name){
 case '伊勢石橋':{
  if(lift)return
  const roads=[[[262,89],[172,89],[102,89],[61,89],[61,23]],[[262,195],[172,195],[102,195],[61,195],[61,232],[61,268]]]
  return single(...args,osaka,['大三','川合高岡'],['北側の出入口','南側の出入口'],
   [[102,67,224,44,'platform'],[102,173,224,44,'platform'],...roads.flatMap(r=>hall(r.slice(1),'hall'))],
   [track(124),track(151)],roads,[[172,89,'gate'],[172,195,'gate'],[102,89,'stairs'],[102,195,'stairs'],[61,232,'stairs']],
   [[145,23,'北側の出入口'],[145,268,'南側の出入口'],[171,59,'簡易改札'],[171,228,'簡易改札'],
    [44,138,'大阪側',12],[276,138,'伊勢中川側',12]],
   ['大阪寄りの階段を下り、右へ','大阪寄りの階段を下り、左の階段でもう一段下へ'],292)
 }
 case '三本松':{
  if(lift)return
  const path=[[251,102],[84,102],[84,116],[84,149],[84,169],[194,169]]
  return single(...args,[[2]],['赤目口'],['南側の出入口'],
   [[169,82,155,45,'platform'],[67,85,111,34,'paid'],[67,107,63,66,'paid'],[67,151,144,41,'outside']],
   [track(56)], [path],[[84,149,'gate'],[84,116,'stairs']],
   [[70,23,'大阪側'],[266,23,'名張側'],[45,149,'改札口'],[243,169,'駅前']],
   ['大阪寄りのスロープから駅舎へ。階段を下り、改札を出る'],208)
 }
 case '伊勢朝日':return single(...args,pair,['川越富洲原','益生'],['西側の出入口','東側の出入口'],
  [[8,33,168,49,'platform'],[8,141,168,58,'platform'],[163,42,122,32,'paid'],[163,141,75,58,'paid'],
   [221,141,53,32,'paid'],[271,39,60,38,'outside'],[271,138,60,38,'outside']],
  [track(99),track(120)],[[[97,58],[271,58],[314,58]],[[97,184],[220,184],[220,157],[271,157],[314,157]]],
  [[271,58,'gate'],[271,157,'gate'],[53,17,'wc']],
  [[43,58,'2番'],[43,184,'1番'],[226,18,'名古屋側'],[296,96,'西側'],[296,197,'東側']],
  ['名古屋寄りのスロープを下って、西側の改札へ','名古屋寄りのスロープを下り、左へ折れて東側の改札へ'],218)
 case '柳':return single(...args,[[]],[['鈴鹿市','伊勢若松']],['踏切付近の出入口'],
  [[13,89,116,49,'hall'],[123,83,206,59,'platform']],[track(157)],[[[240,115],[134,115],[31,115]]],
  [[134,115,'gate']],[[70,61,'平田町側'],[254,61,'伊勢若松側'],[135,85,'簡易改札'],[68,86,'スロープ',12]],
  ['平田町寄りの簡易改札からスロープを下る'],179)
 case '三日市':return single(...args,[[]],[['平田町','鈴鹿市']],['駅前の道'],
  [[18,54,111,38,'hall'],[109,54,221,56,'platform'],[18,83,39,88,'hall']],[track(37)],
  [[[249,73],[131,73],[38,73],[38,153]]],[[131,73,'gate']],
  [[48,14,'平田町側'],[270,14,'伊勢若松側'],[137,123,'簡易改札'],[100,152,'スロープ']],
  ['平田町寄りからスロープへ。左に曲がって駅前へ'],185)
 case '平田町':{
  const road=lift?[[244,48],[152,48],[152,98],[72,98],[72,155],[72,203]]:[[244,48],[72,48],[72,155],[72,203]]
  return single(...args,[[]],['三日市'],['南側の駅舎'],
   [[54,28,95,47,'paid'],[109,18,222,59,'platform'],[54,52,36,113,'paid'],
    [70,84,96,29,'paid'],[138,64,28,39,'paid'],[27,154,152,69,'outside']],
   [track(92,180)], [road],[[72,155,'gate'],[25,52,'wc']],
   [[253,124,'伊勢若松側'],[121,155,'改札口'],[131,202,'駅前'],[156,127,'スロープ',12]],
   [lift?'車止め側からスロープを下り、改札へ':'車止め側の通路を左へ。改札を出て駅前へ'],235)
 }
 }
}


// 単独ホームの階段へ向かう図。線路は上・下・両側を区別。
// sx,dx はホーム上で案内を始める点と階段口の位置。階段の向きを示す座標ではない。
function along(floor,start,end,title,dirs,sx,dx,rails,kind='stairs'){
 const tracks=[]
 if(rails!=='下')tracks.push(track(36))
 if(rails!=='上')tracks.push(track(135))
 return {floor,h:153,start,end,title,tracks,areas:[[9,50,322,71,'platform']],
  labels:[[55,15,dirs[0]+'側'],[285,15,dirs[1]+'側'],[170,104,start]],
  points:[[sx,75],[dx,75]],marks:[[dx,75,kind]]}
}
// 連絡階の中心線を通過順に指定。最初と最後の階段名を隣の図とそろえる。
function crossFloor(floor,start,end,title,path,labels,marks=[]){
 return {floor,start,end,title,h:Math.max(...path.map(p=>p[1]),...labels.map(p=>p[1]))+28,
  areas:hall(path,'paid',45),points:path,marks:[[...path[0],'stairs'],[...path.at(-1),'stairs'],...marks],labels}
}
function room(start,end,title,points,labels,extra=[],tracks=[],areas=[],floor='1F',h,gate=-2){
 const marks=[...extra]
 const roomHeight=h||Math.max(...labels.map(l=>l[1]+19),...points.map(p=>p[1]+30),
  ...areas.map(a=>a[1]+a[3]+5),...marks.map(m=>m[1]+19),...tracks.map(t=>t[0][1]+14))
 const g=gate<0?points.length+gate:gate
 if(g>0)marks.push([...points[g],'gate'])
 const route=g>0?[...hall(points.slice(0,g+1),'paid',34),...hall(points.slice(g),'hall',34)]:hall(points,'hall',34)
 return {floor,start,end,title,areas:[...route,...areas],tracks,points,labels,marks,h:roomHeight}
}
const lines=[matsu,nagoya],kansai=[osakaEnd,matsu]
const nearGate='改札側の階段'
const connection={
 // 改札側のホームを経由する駅。通路の座標はホーム階と別に記録する。
 黄金:[lines,pair,['烏森','米野'],0,'駅の出入口',
  [80,227,'上',[[177,163],[177,37]],'2番ホームへ'],
  [[268,112],[245,112],[245,48],[72,48],[29,48]],[[70,75,'改札口'],[130,22,'スロープ'],[143,112,'2番ホーム']],
  [212,48],[[285,64,'wc']],[[11,92,311,44,'platform']],[151]],
 阿倉川:[lines,pair,['川原町','霞ヶ浦'],0,'西側の駅舎',
  [251,68,'上',[[170,166],[170,31]],'地下道を駅舎側へ'],
  [[275,134],[239,134],[239,95],[152,95],[132,75],[85,75],[85,43],[85,18]],
  [[35,44,'改札口'],[163,134,'2番ホーム'],[186,65,'スロープ',12]],
  [122,75],[[143,27,'wc']],[[212,114,119,40,'platform']],[171]],
 楠:[lines,[[4],[1]],['長太ノ浦','北楠'],1,'東側の駅舎',
  [249,97,'下',[[172,36],[172,169]],'1番ホームの先の改札側へ'],
  [[175,53],[254,53],[254,110],[160,110],[139,89],[72,89],[72,138],[72,184]],
  [[130,138,'改札口'],[89,53,'1番ホーム'],[234,144,'スロープ',12]],
  [139,89],[[163,151,'wc']],[[21,33,291,43,'platform']],[18]],
 鼓ヶ浦:[[matsu,nagoya],pair,['磯山','白子'],1,'東側の駅舎',
  [257,84,'下',[[143,33],[143,158]],'跨線橋を1番ホームへ渡る','2F'],
  [[270,62],[174,62],[174,115],[174,143],[94,143],[94,201]],
  [[219,112,'改札口'],[58,91,'1番ホーム'],[147,204,'駅前']],
  [61,62],[[277,121,'wc']],[[15,41,310,42,'platform']],[25],2],
 赤目口:[kansai,osaka,['三本松','名張'],1,'南東側の駅舎',
  [98,246,'下',[[93,30],[93,64],[172,64],[172,168],[241,168]],'通路を右へ進み、駅舎へ'],
  [[75,57],[131,57],[131,105],[248,105],[248,152],[248,193],[308,193]],
  [[208,151,'改札口'],[212,58,'2番ホーム'],[169,131,'スロープ',12]],
  [200,105],[[115,156,'wc']],[[11,35,289,45,'platform']],[17],4],
 美旗:[kansai,osaka,['桔梗が丘','伊賀神戸'],1,'駅前通路側',
  [92,260,'下',[[144,29],[144,176]],'改札に通じる構内地下道へ'],
  [[75,57],[115,57],[115,102],[190,126],[212,126],[212,171],[212,210]],
  [[158,171,'改札口'],[219,57,'2番ホーム'],[283,183,'駅舎前']],
  [267,126],[[307,123,'wc']],[[15,35,309,42,'platform']],[17]],
 白木:[['鳥羽','賢島'],[[1],[4]],['松尾','五知'],1,'駅前の道路側',
  [83,184,'下',[[160,30],[160,158]],'跨線橋を4番ホーム側へ渡る','2F'],
  [[88,71],[183,71],[288,71],[288,141]],
  [[190,106,'簡易改札'],[62,107,'4番ホーム'],[235,141,'駅前へ']],
  [129,71],[],[[8,50,97,42,'platform']],[28],1]
}
function connecting(ride,exit,lift){
 const spec=connection[ride.to.name]
 if(!spec)return
 const [dirs,platforms,from,near,end,steps,road,labels,landing,marks,base,tracks,gate]=spec
 const side=sideFor(ride,platforms,from)
 if(exit!==end||side<0||lift&&side!==near)return
 const start=nameOf(platforms[side]),far=side!==near
 const [sx,dx,rails,via,title,floor='B1']=steps
 const over=floor==='2F',kind=over?'跨線橋':'地下道'
 const path=road.map(p=>[...p])
 if(far){
  // 階段の着地点は、ホームから向かう通路と同じとは限らない。
  const joins={黄金:3,阿倉川:5,楠:5,鼓ヶ浦:1,赤目口:3,美旗:4,白木:1}
  path.splice(0,joins[ride.to.name],landing)
 }
 const gateIndex=gate?gate+path.length-road.length:-2
 const arrival=room(far?nearGate:start,end,far?'階段を'+(over?'下り':'上がり')+'、改札を出て'+end+'へ':'ホームから駅舎に向かい、改札を出る',
  path,labels,[...marks,...far?[[...landing,'stairs']]:[]],tracks.map(y=>track(y)),base,'1F',undefined,gateIndex)
 if(!far)return [arrival]
 return [along('1F',start,kind,title,dirs,sx,dx,rails),
  crossFloor(floor,kind,nearGate,title,via,[[75,93,kind],[258,92,'改札方面']]),arrival]
}

// 高架駅のホームと改札階。上から見て右を通る列車がどちらへ向かうかは dirs に示す。
// 選択した階段の下り口→通路の合流点と、合流点→出口側の各分岐を個別に記録。
const elevated={
 烏森:[lines,pair,['近鉄八田','黄金'],[174,72],
  [[[211,45],[211,133]],[[211,223],[211,133]]],
  {西口:[[211,133],[69,133],[25,133]],東口:[[211,133],[266,133],[308,133]]},
  [[68,102,'西改札口'],[272,102,'東改札口']],[[271,53,'wc']],[[58,24,218,218,'paid']],
  [[[121,45],[142,45],[142,133]],[[121,223],[142,223],[142,133]]]],
 伏屋:[lines,pair,['戸田','近鉄八田'],[173,253],
  [[[199,47],[199,126]],[[199,180],[199,126]]],
  {高架下の出入口:[[199,126],[92,126],[29,126]]},[[95,155,'改札口'],[53,85,'高架下']],
  [[285,94,'wc']],[[91,24,169,180,'paid']],
  [[[247,47],[212,47],[212,126]],[[247,180],[212,180],[212,126]]]],
 川原町:[lines,pair,['近鉄四日市','阿倉川'],[208,99],
  [[[241,41],[241,140]],[[241,201],[241,140]]],
  {東口:[[241,140],[128,140],[57,140],[57,205]],西口:[[241,140],[128,140],[57,140],[57,39]]},
  [[127,110,'改札口'],[57,13,'西口'],[57,231,'東口']],[[289,93,'wc']],[[20,29,108,188,'hall'],[128,22,144,202,'paid']],
  [[[167,41],[203,41],[203,140]],[[167,201],[203,201],[203,140]]]],
 新正:[lines,pair,['海山道','近鉄四日市'],[35],
  [[[267,104],[90,104]],[[267,217],[90,217],[90,140],[90,104]]],
  {西側の出入口:[[90,104],[90,59],[90,20]]},[[155,56,'改札口'],[165,21,'西側出口'],[205,160,'1番からの通路',12]],
  [[37,105,'wc']],[]],
 名張:[kansai,[[1,2],[3,4]],['赤目口','桔梗が丘'],[209,167],
  [[[217,88],[170,88],[170,144]],[[217,201],[170,201],[170,144]]],
  {西口:[[170,144],[170,55],[170,19]],東口:[[170,144],[170,237],[170,272]]},
  [[100,55,'西改札口'],[100,237,'東改札口'],[274,88,'1・2番'],[274,201,'3・4番']],
  [[254,241,'wc']],[[140,55,60,182,'paid']],
  [[[125,88],[170,88],[170,144]],[[208,201],[170,201],[170,144]]]],
 西青山:[kansai,osaka,['伊賀上津','東青山'],[169],
  [[[86,45],[86,94],[184,94]],[[86,213],[184,213],[184,94]]],
  {国道165号側:[[184,94],[184,50],[184,19]]},
  [[243,51,'改札口'],[258,18,'国道165号側'],[81,131,'1番から'],[81,183,'2番から']],[],
  [[187,95,45,114,'room']]],
 東青山:[kansai,[[1,2],[3,4]],['西青山','榊原温泉口'],[211],
  [[[213,112],[163,112]],[[213,195],[163,195],[163,112]]],
  {北側の駅前広場:[[163,112],[163,62],[163,20]]},
  [[112,62,'改札口'],[80,24,'駅前広場'],[272,111,'1・2番'],[272,195,'3・4番']],[[222,68,'wc']],[[134,62,58,150,'paid']]],
 榊原温泉口:[kansai,osaka,['東青山','大三'],[180],
  [[[153,26],[130,26],[130,156]],[[185,156],[130,156]]],
  {南側の駅前広場:[[130,156],[130,210],[130,253]]},
  [[189,212,'改札口'],[202,254,'駅前広場'],[209,27,'1番から'],[242,155,'2番から']],[[61,205,'wc']],[[70,151,117,57,'paid']]],
 五十鈴川:[['宇治山田','鳥羽'],[[1,2],[3,4]],['宇治山田','朝熊'],[226,168],
  [[[219,109],[164,109]],[[219,195],[164,195],[164,109]]],
  {バスのりば側:[[164,109],[164,56],[164,20]]},
  [[106,56,'改札口'],[254,21,'バスのりば'],[279,109,'1・2番'],[279,195,'3・4番']],[[56,57,'wc']],[[141,49,46,164,'paid']],
  [[[133,109],[164,109]],[[133,195],[164,195],[164,109]]]]
}
function elevatedPlans(ride,exit,lift){
 const spec=elevated[ride.to.name]
 if(!spec)return
 const [dirs,ns,from,positions,stairs,ends,labels,marks,areas,ev]=spec
 const i=sideFor(ride,ns,from)
 if(i<0||!Object.hasOwn(ends,exit)||lift&&!ev)return
 const paths=lift?ev:stairs
 const kind=lift?'lift':'stairs',start=nameOf(ns[i]),link=lift?'改札階へのEV':'改札階への階段'
 const dx=positions[+lift],sx=dx<150?257:75
 const first=along('2F',start,link,(dx<110?dirs[0]+'寄りの':dx>220?dirs[1]+'寄りの':'ホーム中ほどの')+(lift?'EV':'階段')+'で1階へ',
  dirs,sx,dx,ns[i].length>1?'両':i?'上':'下',kind)
 const [here,other]=[paths[i],paths[1-i]],tail=ends[exit]
 const both=Object.keys(ends).length===2
 const reverse=Object.values(ends).find(r=>r!==tail)
 const separate=ride.to.name!=='川原町'
 const signs=[...marks,...paths.map(p=>[...p[0],kind])]
 if(reverse&&separate)signs.push([...reverse.at(-2),'gate'])
 const join=ride.to.name==='名張'?[here[0],here[1]]:here
 const p=room(link,exit,both?(separate?exit+'側の改札を出る':'改札を出て'+exit+'の表示へ'):'改札を出て'+exit+'へ',
  [...join,...tail.slice(1)],labels,signs,[],
  [...areas,...hall(other),...reverse&&separate?hall(reverse):[]],
  '1F',undefined,separate?-2:-3)
 return [first,p]
}


// 橋上改札・地下改札。改札前の合流、改札外で各出口へ分かれる位置、
// 駅前への階段の向きを各駅の図から採録。階段とEVの位置を取り違えない。
const we=['西口','東口'],northSouth=['北口','南口']
const bridges={
 富吉:[lines,islands,['佐古木','近鉄蟹江'],northSouth,44,
  [[[233,83],[181,83],[181,151]],[[233,221],[181,221],[181,151]]],
  [126,151],[[[82,151],[82,43]],[[82,151],[82,265]]],
  [[127,121,'改札口'],[242,54,'3・4番'],[242,249,'1・2番']],[[138,214,'wc']],['上','下']],
 佐古木:[lines,pair,['近鉄弥富','富吉'],northSouth,116,
  [[[92,76],[140,76]],[[92,201],[140,201],[140,76]]],
  [185,76],[[[222,76],[276,76]],[[222,76],[222,201],[276,201]]],
  [[181,45,'地下改札'],[74,42,'2番'],[74,168,'1番']],[],['右','下'],'B1'],
 近鉄弥富:[lines,islands,['近鉄長島','佐古木'],northSouth,129,
  [[[163,87],[217,87],[217,149]],[[163,215],[217,215],[217,149]]],
  [135,149],[[[91,149],[91,43],[29,43]],[[91,149],[91,257],[29,257]]],
  [[132,179,'改札口'],[259,86,'3・4番'],[259,215,'1・2番']],[[129,38,'wc']],['左','左']],
 川越富洲原:[lines,islands,['伊勢朝日','近鉄富田'],we,248,
  [[[74,92],[131,92],[131,144]],[[74,207],[131,207],[131,144]]],
  [180,144],[[[232,144],[232,40],[288,40]],[[232,144],[232,250],[288,250]]],
  [[181,113,'改札口'],[77,57,'3・4番'],[77,237,'1・2番']],[[141,45,'wc']],['右','右']],
 塩浜:[lines,islands,['北楠','海山道'],we,72,
  [[[257,104],[181,104],[181,192]],[[257,192],[181,192]]],
  [136,192],[[[92,192],[92,37],[39,37]],[[92,192],[92,259],[135,259]]],
  [[142,222,'改札口'],[256,75,'3・4番'],[256,221,'1・2番']],[[211,148,'wc']],['左','左']],
 白子:[lines,islands,['鼓ヶ浦','千代崎'],we,128,
  [[[51,88],[113,88],[113,145]],[[51,202],[113,202],[113,145]]],
  [177,145],[[[228,145],[228,42],[282,42]],[[228,145],[228,245]]],
  [[178,176,'改札口'],[50,58,'3・4番'],[50,235,'1・2番']],[[121,39,'wc']],['右','下']],
 南が丘:[lines,pair,['久居','津新町'],we,244,
  [[[59,87],[102,87],[102,138]],[[59,215],[102,215],[102,138]]],
  [163,138],[[[218,138],[218,40],[142,40]],[[218,138],[218,248]]],
  [[163,168,'改札口'],[47,54,'2番'],[47,243,'1番']],[[147,212,'wc']],['左','下']],
 久居:[lines,pair,['桃園','南が丘'],we,159,
  [[[69,82],[126,82],[126,152]],[[69,216],[126,216],[126,152]]],
  [190,152],[[[238,152],[238,54],[287,54]],[[238,152],[238,247]]],
  [[192,122,'改札口'],[58,54,'2番'],[58,247,'1番'],[180,19,'ポルタひさい',12]],[[127,39,'wc']],['右','下']],
 桔梗が丘:[kansai,osaka,['名張','美旗'],['北出口（バス停は西口）','南出口（バス停は東口）'],163,
  [[[50,98],[106,98],[106,151]],[[50,203],[106,203],[106,151]]],
  [173,151],[[[232,151],[232,60],[258,39]],[[232,151],[232,230],[254,257]]],
  [[174,181,'改札口'],[52,66,'1番'],[52,230,'2番']],[[98,39,'wc']],['右','下']],
 近鉄八田:[lines,islands,['伏屋','烏森'],['高架下の出入口'],200,
  [[[293,54],[227,54],[227,176]],[[293,176],[227,176]]],
  [147,176],[[[85,176],[85,229],[27,229]]],
  [[143,147,'改札口'],[280,25,'3・4番'],[280,208,'1・2番']],[[216,231,'wc']],['左'],'M2F']
}
function landing(start,end,axis,kind='stairs'){
 // 最後の階段口を拡大。地上側の歩道・道路は徒歩案内に任せる。
 const coords={左:[[260,71],[80,71]],右:[[80,71],[260,71]],上:[[165,126],[165,34]],下:[[165,34],[165,126]]}
 const points=coords[axis],vert=points[0][0]===points[1][0]
 return {floor:'1F',start,end,title:end.split('（')[0]+'から外へ',h:160,
  points,areas:[...hall(points,'outside',60),...hall([points[0],[170,78]],'hall',53)],
  marks:[[...points[0],kind]],labels:[vert?[225,points[1][1],end.split('（')[0]]:[points[1][0],106,end.split('（')[0]]]}
}
function bridge(ride,exit,lift){
 const spec=bridges[ride.to.name]
 if(!spec||lift)return
 const [d,platforms,from,exits,x,legs,g,outs,notes,devices,axis,floor='2F']=spec
 const index=exits.indexOf(exit),side=sideFor(ride,platforms,from)
 if(side<0||index<0)return
 const start=nameOf(platforms[side]),up=floor==='2F',h=exit.split('（')[0]
 const a='改札への階段',b=h+'の階段'
 const first=along(floor==='M2F'?'2F':'1F',start,a,
  (x<101?d[0]+'寄り':x>215?d[1]+'寄り':'ホーム中ほど')+'の階段を'+(up?'上がる':'下りる'),
  d,x<150?249:69,x,platforms[side].length===2?'両':side?'上':'下')
 const signs=[...devices,...[...legs.map(l=>l[0]),...outs.map(o=>o.at(-1))].map(p=>[...p,'stairs'])]
 const other=outs[1-index]
 const mapLabels=notes.slice()
 for(const [i,r] of outs.entries()){
  const [x,y]=r.at(-1)
  const text=exits[i].split('（')[0]
  mapLabels.push([Math.max(48,Math.min(291,x)),y+(i||floor==='M2F'?25:-22),text,13,i===index?'#005ebc':'#536677'])
 }
 const middle=room(a,b,'改札を出て'+h+'の階段を'+(floor==='B1'?'上がる':'下りる'),
  [...legs[side],g,...outs[index]],mapLabels,signs,[],
  [...hall(legs[1-side]),...other?hall([g,...other],'hall',34):[]],floor,undefined,legs[side].length)
 return [first,middle,landing(b,exit,axis[index])]
}


// 地下道で反対側の改札へ行く場合と、降りたホームの改札を使う場合を区別。
function subways(ride,exit,lift){
 const name=ride.to.name
 if(name==='戸田'){
  const side=sideFor(ride,pair,['近鉄蟹江','伏屋'])
  const north=exit==='北側の出入口',near=north?0:1
  if(side<0||!north&&exit!=='南側の出入口'||lift&&near!==side)return
  const other=near!==side
  const start=nameOf(pair[side]),gate=north?'北側の改札':'南側の改札'
  const points=north?[[67,102],[197,102],[227,75],[270,39],[309,39]]:[[70,59],[134,59],[134,119],[240,119],[240,90],[274,90],[313,90]]
  const last=room(other?nearGate:start,exit,'名古屋寄りへ。スロープから'+gate+'を出る',
   points,north?[[262,90,gate],[70,64,'2番ホーム']]:[[273,144,gate],[98,22,'1番ホーム']],
   [...other?[[...points[0],'stairs']]:[],...north?[[122,39,'wc']]:[]],
   [track(north?145:22)],north?[[13,81,168,41,'platform']]:[[13,39,159,43,'platform']])
  if(!other)return [last]
  const via=side?[[149,166],[149,84],[193,84],[193,32]]:[[193,32],[193,84],[149,84],[149,166]]
  return [along('1F',start,'地下道','改札を出る前に地下道へ。反対側のホームへ移る',lines,76,196,side?'上':'下'),
   crossFloor('B1','地下道',nearGate,nameOf(pair[near])+'へ上がる',via,[[119,31,'2番側'],[223,168,'1番側']]),last]
 }
 if(name==='近鉄富田'){
  const side=sideFor(ride,pair,['霞ヶ浦','川越富洲原']),west=exit==='西口'
  if(side<0||!we.includes(exit)||lift)return
  const start=nameOf(pair[side])
  if(!west&&side)return [room(start,exit,'名古屋寄りの東改札口から東口へ',
   [[76,59],[201,59],[227,83],[227,126],[227,168]],[[106,98,'1番ホーム'],[162,127,'東改札口'],[287,168,'東口']],
   [[80,153,'wc']],[track(20)],[[10,39,217,41,'platform']])]
  const first=along('1F',start,'地下道','名古屋寄りの階段で地下道へ',lines,69,257,side?'上':'両')
  const via=west?side?[[206,192],[147,192],[147,37],[181,37]]:[[93,117],[147,117],[147,37],[181,37]]:
   [[93,117],[147,117],[147,192],[206,192]]
  const middle=crossFloor('B1','地下道',nearGate,exit+'側の改札に向かう',via,
   [[247,37,'西改札口'],[54,90,'2番側'],[268,192,'東改札口']])
  middle.h=222
  middle.areas.push(...hall([[93,117],[147,117]],'paid',38),...hall([[181,37],[147,37],[147,192],[206,192]],'paid',38))
  const last=west?room(nearGate,exit,'階段を上がり、西改札口を出る',[[243,84],[143,84],[74,84],[74,28]],
   [[142,114,'西改札口'],[126,25,'西口']],[[243,84,'stairs'],[298,48,'wc']]):
   room(nearGate,exit,'1番ホーム側の東改札口を出る',[[278,54],[158,54],[158,106],[158,154]],
    [[228,104,'東改札口'],[203,155,'東口']],[[278,54,'stairs']])
  return [first,middle,last]
 }
 if(name==='津新町'){
  if(exit!=='西側の駅前広場'||lift)return
  const nums=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)
  if(nums?.some(n=>n<1||n>3))return
  const route=[]
  if(!nums||nums.some(n=>n!==3)){
   const first=along('1F','1・2番ホーム','地下道','ホーム中央の階段から改札階への地下道へ',lines,242,142,'両')
   if(!nums&&ride.previous==='津')first.alternative='1・2番ホームに着いたとき'
   route.push(first,crossFloor('B1','地下道',nearGate,'3番ホーム側の階段を上がる',
    [[168,152],[168,36]],[[93,35,'改札へ'],[248,148,'1・2番側']]),
    room(nearGate,exit,'3番ホーム側の改札を出て、駅前広場へ',[[136,126],[136,86],[136,39]],
     [[77,85,'改札口'],[206,36,'駅前広場']],[[136,126,'stairs'],[49,117,'wc']]))
  }
  if(nums?nums.includes(3):ride.previous==='津'){
   const same=room('3番ホーム',exit,'ホームから直接、改札口へ',[[248,136],[177,136],[177,85],[177,36]],
    [[100,136,'3番ホーム'],[237,86,'改札口'],[104,36,'駅前広場']],[[71,79,'wc']],[track(178)],[[14,115,311,42,'platform']])
   if(route.length)same.alternative='3番ホームに着いたとき'
   route.push(same)
  }
  return route
 }
 if(name==='益生'&&exit==='西側の駅舎'&&!lift){
  return [along('1F','2・3番ホーム','地下道','名古屋寄りの端にある階段を下りる',lines,81,281,'両'),
   crossFloor('B1','地下道','上り坂','地下道から駅舎へ上がる坂へ',[[94,147],[94,101],[211,101]],[[157,147,'階段'],[233,58,'駅舎へ']]),
   room('上り坂',exit,'坂を上がって改札口へ',[[49,94],[176,94],[237,94],[304,94]],[[97,55,'スロープ'],[237,54,'改札口']],[[146,33,'wc']])]
 }
 if(name==='青山町'&&exit==='南側の駅舎'&&!lift){
  const ns=[[1,2],[3,4]],side=sideFor(ride,ns,['伊賀神戸','伊賀上津'])
  if(side<0)return
  const v=side?[[263,138],[168,138],[168,208]]:[[263,52],[168,52],[168,208]]
  return [along('1F',nameOf(ns[side]),'地下道','ホームの伊勢中川寄りの階段で地下へ',kansai,101,220,'両'),
   crossFloor('B1','地下道',nearGate,'連絡通路を改札の階段まで進む',v,[[79,68,'改札方面'],[222,208,'地上へ']]),
   room(nearGate,exit,'階段の先で改札口を出る',[[232,96],[232,45],[146,45],[146,91],[146,144]],
    [[85,90,'改札口'],[207,143,'駅前']],[[232,96,'stairs'],[304,45,'wc']])]
 }
}


// JRと構内がつながる3駅。階段を下りるホームと出場する会社を対にする。
// 伊勢市駅のJR公式図は近鉄の図と左右・上下が逆なので、近鉄の図の向きにそろえる。
const iga=['伊勢中川','賢島']
const southJR='JR側（南口）',northKt='近鉄側（北口）'
function joint(ride,exit,lift){
 if(lift)return
 const name=ride.to.name
 const a='跨線橋への階段'
 if(name==='津'&&we.includes(exit)){
  const west=exit==='西口',b=west?'西口への階段':'JR東口への階段'
  const start=along('1F','5・6番ホーム',a,'階段で2階の跨線橋へ',lines,78,176,'両')
  const path=west?[[205,98],[142,98],[142,58],[85,58],[40,58]]:[[205,98],[166,98],[166,235],[124,235]]
  const map=room(a,b,west?'西改札口を出て、西口の階段を下りる':'西改札口を通らずJR線へ。チャム改札の手前でJR東口の階段を下りる',
   path,[[73,25,'西改札口'],[267,99,'5・6番'],[84,168,'JR線側'],[238,268,'チャム改札']],
   [[205,98,'stairs'],[40,58,'stairs'],[124,235,'stairs'],[166,268,'gate'],[264,140,'wc'],...west?[]:[[85,58,'gate']]],
   [],[[87,35,202,108,'paid'],[138,132,54,140,'paid'],[23,39,66,42,'hall'],[107,213,51,44,'paid']],
   '2F',293,west?3:0)
  if(!west)map.areas.push(...hall(path,'paid'))
  return [start,map,west?landing(b,exit,'左'):room(b,exit,'JRのホームを少し進んで左へ。東改札口を出る',
   [[265,61],[124,61],[124,116],[124,161]],[[199,116,'東改札口'],[65,161,'東口'],[250,90,'JR線側']],
   [[265,61,'stairs']],[track(18)],[[12,39,294,45,'platform']])]
 }
 const ise=name==='伊勢市'
 if(!ise&&name!=='松阪'||![northKt,southJR].includes(exit))return
 const north=exit===northKt,ns=ise?[[5],[4]]:[[7,8],[6]]
 const i=sideFor(ride,ns,ise?['宮町','宇治山田']:['松ヶ崎','東松阪'])
 if(i<0)return
 const home=nameOf(ns[i])
 if(ise&&north&&!i)return [room(home,exit,'5番ホームから直接、近鉄改札口を出る',
  [[76,133],[181,133],[181,80],[181,31]],[[263,133,'5番ホーム'],[244,80,'近鉄改札口'],[109,30,'北口']],
  [[298,64,'wc']],[track(176)],[[10,112,316,43,'platform']])]
 const start=along('1F',home,a,ise?'伊勢中川寄りの跨線橋を上がる':'ホーム中ほどの階段で跨線橋へ',
  iga,ise?253:79,ise?61:203,!ise&&i?'上':ise?i?'上':'下':'両')
 const b=north?'北口側の階段':'JR 1番側の階段',y=i?115:63
 const path=ise?[[200,y],[130,y],...north?[[130,27],[200,27]]:[[130,168],[177,168],[177,246],[243,246]]]:
  [[104,y],[183,y],...north?[[183,23],[104,23]]:[[183,266],[104,266]]]
 const bridge=crossFloor('2F',a,b,north?'近鉄側の北口の階段へ':'JRの1番ホーム側まで橋を渡って下りる',
  path,ise?[[56,30,'北口側'],[59,115,'4番側'],[250,178,'JR 2・3番'],[260,209,'JR 1番']]:
   [[257,27,'北口側'],[250,64,'7・8番'],[245,115,'6番'],[252,207,'JR側'],[254,267,'JR 1番']])
 const join=ise?[[130,27],[130,168],[177,168],[177,246],[243,246]]:[[104,23],[183,23],[183,266],[104,266]]
 bridge.areas.push(...hall(join),...hall(ise?[[130,63],[200,63]]:[[104,63],[183,63]]),
  ...hall(ise?[[130,115],[200,115]]:[[104,115],[183,115]]))
 if(!ise)for(const j of [160,211]){
  bridge.areas.push(...hall([[183,j],[104,j]]))
  bridge.marks.push([104,j,'stairs'])
  bridge.labels.push([53,j,j===160?'JR 4・5番':'JR 3番',12])
 }
 bridge.h=289
 const end=north?ise?room(b,exit,'5番ホーム側から近鉄改札口を出る',
  [[60,133],[181,133],[181,80],[181,31]],[[263,133,'5番ホーム'],[244,80,'近鉄改札口'],[109,30,'北口']],
  [[60,133,'stairs'],[298,64,'wc']],[track(176)],[[10,112,316,43,'platform']]):
  room(b,exit,'階段を下りて近鉄改札口を出る',[[277,80],[130,80],[78,80],[78,33]],
   [[180,114,'近鉄改札口'],[125,34,'北口']],[[277,80,'stairs'],[188,36,'wc']],[track(139)]):
  room(b,exit,'JRの1番ホームから改札を出て南口へ',
   ise?[[53,64],[221,64],[221,124],[221,172]]:[[272,64],[111,64],[111,124],[111,172]],
   ise?[[138,125,'JR改札口'],[279,172,'南口'],[274,64,'JR 1番']]:[[185,125,'JR改札口'],[51,172,'南口'],[53,64,'JR 1番']],
   [[ise?53:272,64,'stairs'],[ise?84:261,118,'wc']],[track(22)],[[11,44,315,42,'platform']])
 return [start,bridge,end]
}


// 番線だけではどちらのホームに降りるか決まらない駅では、階段ごとの枝を残す。
// 線路沿いの向きは、各ホーム側で実際の改札方向に当たる階段を示す。
function splitPlatforms(floor,end,title,dirs,rows,rails){
 const points=rows.map(([y,sx,ex])=>[[sx,y],[ex,y]])
 return {floor,start:'降りたホーム',end,title,h:Math.max(rows.at(-1)[0]+47,rails.at(-1)+12),
  areas:rows.map(([y])=>[11,y-22,318,44,'platform']),tracks:rails.map(y=>track(y)),
  labels:[[56,15,dirs[0]+'側'],[277,15,dirs[1]+'側'],...rows.map(([y,x,dx,s])=>[x<dx?50:288,y,s,12])],
  marks:rows.map(([y,x,dx])=>[dx,y,'stairs']),points:points[0],branches:points.slice(1)}
}
function special(ride,exit,lift){
 const name=ride.to.name,gate='改札への階段'
 if(name==='伊勢若松'&&exit==='西側の駅舎'){
  const i=sideFor(ride,islands,[['千代崎','柳'],'箕田'])
  if(i<0)return
  const kind=lift?'lift':'stairs',a='跨線橋への'+(lift?'EV':'階段'),b='駅舎側の'+(lift?'EV':'階段')
  const first=along('1F',nameOf(islands[i]),a,lift?'ホーム中ほどのEVで2階へ':'伊勢中川・平田町寄りの端にある階段で2階へ',lines,253,lift?167:41,'両',kind)
  const path=lift?[[261,i?214:111],[203,i?214:111],...i?[[203,111]]:[],[104,38],[53,38]]:
   [[178,i?216:122],[178,37]]
  const second={floor:'2F',start:a,end:b,title:'西側の駅舎まで跨線橋を渡る',h:254,
   points:path,areas:hall(path,'paid',44),labels:[[238,39,'駅舎側'],[87,121,'3・4番側'],[87,211,'1・2番側']],
   marks:[[...path[0],kind],[...path.at(-1),kind]]}
  const last=room(b,exit,'改札を出て駅前へ',lift?[[262,70],[223,70],[223,107],[121,107],[121,63],[121,34],[44,34]]:
   [[174,107],[121,107],[121,63],[121,34],[44,34]],[[68,71,'改札口'],[61,111,'駅前']],
   [[...lift?[262,70]:[174,107],kind],[184,36,'wc']],[],[], '1F',undefined,-3)
  return [first,second,last]
 }
 if(name==='伊勢中川'&&we.includes(exit)&&!lift){
  const west=exit==='西口'
  const end=exit+'の階段'
  const first=splitPlatforms('1F',gate,'改札を通る地下道へ。各ホームの階段で地下1階へ',['名張・津','松阪'],
   [[68,251,110,'1・2番'],[128,251,112,'2・3番'],[188,251,114,'3・4番'],[248,251,116,'4・5番'],[326,248,108,'6番']],
   [38,98,158,218,278,296])
  // 地下の改札内通路は6番側で改札へ接続。改札の外の東西通路と区別。
  const legs=[47,93,139,185,244].map(y=>[[51,y],[112,y]])
  const middle=room(gate,end,'6番ホーム側にある改札口を出て'+(west?'右の西口へ':'左の通路を東口まで進む'),
   [[51,47],[112,47],[112,291],[180,291],[250,291],...west?[[250,343]]:[[250,43],[306,43]]],
   [[303,291,'改札外'],[190,262,'改札口'],[309,77,'東口'],[300,343,'西口'],
    ...legs.map(([p],i)=>[44,p[1]+20,['1・2番','2・3番','3・4番','4・5番','6番'][i],11])],
   [...legs.map(([pt])=>[...pt,'stairs']),[250,343,'stairs'],[306,43,'stairs'],[172,201,'wc']],[],
   [...legs.flatMap(r=>hall(r)),[94,30,36,268,'paid'],[233,27,34,331,'hall'],[241,26,84,35,'hall']],
   'B1',372,3)
  middle.branches=legs.slice(1)
  return [first,middle,landing(end,exit,west?'下':'右')]
 }
 if(name==='宇治山田'&&exit==='駅前広場側'&&!lift){
  const end='駅前への階段'
  const first=splitPlatforms('3F',gate,'伊勢中川寄りの常設改札に向かう階段へ。鳥羽側は臨時改札',iga,
   [[67,243,86,'1番'],[145,248,69,'2・3番'],[221,246,157,'4番']],[98,116,177,197])
  const middle=room(gate,end,'2階の常設改札を通り、1階への階段へ',
   [[66,47],[130,47],[130,182],[202,182],[261,182]],
   [[51,75,'1番'],[53,141,'2・3番'],[56,214,'4番'],[207,154,'改札口'],[269,213,'1階へ']],
   [[66,47,'stairs'],[73,112,'stairs'],[84,182,'stairs'],[261,182,'stairs'],[191,53,'wc']],[],
   [[47,24,150,182,'paid'],[197,131,99,78,'hall']],'2F')
  middle.branches=[[[73,112],[130,112]],[[84,182],[130,182]]]
  const last=room(end,exit,'駅前のバス・タクシーのりば側へ',[[163,28],[163,166]],
   [[242,114,'駅前広場'],[84,167,'バスのりば']],[[163,28,'stairs']],[],
   [[53,22,252,89,'hall'],[7,111,326,78,'outside']],'1F',211,0)
  return [first,middle,last]
 }
 if(name==='鳥羽'&&exit==='海側の出入口'&&!lift){
  const first=splitPlatforms('1F',gate,'2階へ上がり「近鉄改札口」の表示へ',['宇治山田','賢島'],
   [[71,98,214,'3・4番'],[163,98,214,'5・6番']],[38,103,129,195])
  const middle=room(gate,exit,'近鉄改札口を出て左へ。1番は水族館、2番はバスセンター方面',
   [[66,143],[125,143],[125,183],[188,183],[241,183],[241,78]],
   [[53,172,'3・4番'],[53,264,'5・6番'],[186,150,'近鉄改札口'],
    [176,29,'2番出口'],[287,29,'1番出口'],[265,267,'JR方面']],
   [[66,143,'stairs'],[66,231,'stairs'],[303,88,'wc']],[],
   [[42,121,146,132,'paid'],[188,147,89,113,'hall'],[218,45,47,110,'hall'],[157,44,151,35,'hall']],'2F',291,3)
  middle.branches=[[[66,231],[125,231],[125,183]]]
  return [first,middle]
 }
 if(name==='鵜方'&&northSouth.includes(exit)&&!lift){
  const north=exit==='北口',a=exit+'の階段'
  const first=along('1F','1・2番ホーム',gate,'ホームの鳥羽寄りの階段を上がる',['鳥羽','賢島'],257,82,'両')
  const middle=room(gate,a,'改札を出て'+(north?'左、北出口へ':'右、バスのりば方面の南出口へ'),
   [[64,144],[128,144],[174,144],[234,144],[234,north?43:235]],
   [[112,188,'1・2番から'],[161,111,'改札口'],[284,43,'北出口'],[284,235,'南出口']],
   [[64,144,'stairs'],[234,43,'stairs'],[234,235,'stairs'],[83,87,'wc']],[],
   [[36,59,139,114,'paid'],[213,24,45,231,'hall']],'3F',265,2)
  const last=landing(north?a:'南口への階段',exit,north?'上':'下')
  return north?[first,middle,last]:[first,middle,room(a,'南口への階段','観光案内所のある階から地上へ',
   [[149,37],[149,133]],[[228,86,'観光案内所']],[[149,37,'stairs'],[149,133,'stairs']],[],[],'2F',164,0),last]
 }
 if(name==='大羽根園'&&exit==='駅前の通路'){
  const first=room('ホーム','スロープ','近鉄四日市寄りで簡易改札を通り、折り返しのスロープへ',
   [[97,102],[258,102],[258,40],[90,40]],[[62,68,'湯の山側'],[197,72,'簡易改札'],[176,12,'スロープ']],
   [],[track(144)],[[10,80,310,44,'platform']],'2F',167,1)
  first.link='スロープで1階へ下りる'
  return [first,room('スロープ',exit,'折り返したら、四日市方向へ進み駅前へ',[[90,137],[90,81],[243,81],[243,32]],
   [[146,138,'折り返し'],[169,110,'スロープ'],[290,33,'駅前']],[],[],[],'1F',165,0)]
 }
 if(name==='賢島'&&northSouth.includes(exit)){
  const north=exit==='北口'
  if(lift&&!north)return
  // 2・3番の降車ホームを含め、どのホームも車止め側に合流する。
  const stairs='港側の階段',rows=[61,145,204,270]
  const p=room('ホーム',north?exit:stairs,'車止め側の改札を出て'+(north?'右へ。バス・タクシーの表示へ':'左へ。遊覧船のりばへの階段へ'),
   [[266,145],[174,145],[113,145],[68,145],[68,north?32:282]],
   [[119,114,'改札口'],[123,30,'北口'],[117,281,'南口'],[221,33,'5番'],[227,123,'3・4番'],[231,227,'降車ホーム',12],[237,294,'1・2番']],
   [[68,282,'stairs'],[30,195,'wc']],[track(84,214),track(104,214),track(176,214),track(240,214)],
   [[33,15,71,289,'hall'],[114,44,90,244,'paid'],...rows.map(y=>[174,y-17,149,34,'platform'])],
   '1F',317,2)
  const y=({1:270,4:145,5:61})[String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.join(',')]
  if(y){
   if(y!==145)p.points.splice(0,1,[266,y],[174,y])
  }else p.branches=rows.filter(y=>y!==145).map(y=>[[266,y],[174,y],[174,145]])
  if(north)return [p]
  return [p,{...landing(stairs,exit,'下'),floor:'港側',title:'階段を下りて、遊覧船のりば方面へ'}]
 }
}

// 明示された番線がひとつの降車ホームに対応する場合のみ、図の枝を絞る。
// 例：伊勢中川の2～4番は番線だけでは開扉する側が決まらない。
function byPlatform(ride,plans){
 if(!plans?.[0].branches||plans.length<2)return plans
 const name=ride.to.name
 const groups=({伊勢中川:[[1,2],[2,3],[3,4],[4,5],[6]],宇治山田:[[1],[2,3],[4]],鳥羽:[[3,4],[5,6]]})[name]
 if(!groups)return plans
 const nums=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)
 if(!nums)return plans
 const rows=groups.map((ns,i)=>nums.every(n=>ns.includes(n))?i:-1).filter(i=>i>=0)
 if(rows.length!==1)return plans
 const [a,b]=plans,i=rows[0]
 a.start=nameOf(groups[i])
 a.points=[a.points,...a.branches][i]
 a.branches=[]
 if(i){
  const from=b.branches[i-1]
  const joint=name==='伊勢中川'||name==='宇治山田'&&i===1?2:3
  b.points=[...from,...b.points.slice(joint)]
 }
 b.branches=[]
 return plans
}
export function kintetsuFloors(ride,info,lift,areas,rail){
 if(ride.op!=='近鉄'||info.estimated||info.way?.path?.length)return
 const exit=info.origin?.name||info.label||info.way?.gate
 if(!exit)return
 return smallStation(ride,exit,lift)||ground(ride,exit)||direct(ride,exit,lift)||connecting(ride,exit,lift)||elevatedPlans(ride,exit,lift)||bridge(ride,exit,lift)||subways(ride,exit,lift)||joint(ride,exit,lift)||
  byPlatform(ride,special(ride,exit,lift))
}

// 公式の構内図がない駅。駅構造の記述と出入口の位置で確認できたところまでを描く。
// [両端の方面, 到着元, 改札側, 接続する端の座標, 出入口名]
const shimadir=['鳥羽','賢島'],yamada=[matsu,'宇治山田'],yunoyama=['湯の山','四日市']
const nearCrossing={
 高田本山:[['津','四日市'],['江戸橋','白塚'],0,259,'西側の駅舎'],
 桃園:[[matsu,'津'],['伊勢中川','久居'],0,87,'西側の出入口'],
 高角:[yunoyama,['桜','伊勢川島'],0,89,'駅前の道'],
 伊勢中原:[yamada,['伊勢中川','松ヶ崎'],1,78,'駅舎前'],
 斎宮:[yamada,['漕代','明星'],1,255,'南側の駅舎'],
 宮町:[yamada,['小俣','伊勢市'],null,247,'東口','西口'],
 中川原:[yunoyama,['近鉄四日市','伊勢松本'],1,88,'南側の駅舎']
}
const separated={
 東松阪:[yamada,['松阪','櫛田'],['北東側の出入口','南西側の出入口'],[261,249]],
 漕代:[yamada,['櫛田','斎宮'],['北側の出入口','南側の出入口'],[252,266]],
 小俣:[yamada,['明野','宮町'],['北東側の出入口','南西側の出入口'],[255,247]],
 船津:[shimadir,['志摩赤崎','加茂'],['踏切北側の出入口','踏切南側の出入口'],[76,74]],
 松尾:[shimadir,['加茂','白木'],['北東端の出入口','踏切西側の出入口'],[89,69]],
 志摩横山:[['穴川','鵜方'],['穴川','鵜方'],['東側の出入口','西側の出入口'],[256,78]]
}
const stationHint='ホームと出入口の位置関係です。改札の位置は目安です。'
function smallStation(ride,exit,lift){
 const name=ride.to.name
 if(lift)return
 if(nearCrossing[name]){
  const [dirs,from,near,x,a,b]=nearCrossing[name]
  if(exit!==a&&exit!==b)return
  const target=near??Number(exit===b)
  const sides=['高田本山','桃園'].includes(name)?pair:osaka
  const side=sideFor(ride,sides,from)
  if(side<0)return
  const start=nameOf(sides[side]),end=exit
  const control=['高田本山','中川原','高角'].includes(name)?'改札口':'簡易改札'
  const left=x<170
  const title=dirs[left?0:1]+'寄りへ。'+(side===target?'踏切を渡らず':'構内踏切を渡って')+exit+'へ'
  const labels=[[45,134,dirs[0]+'側',12],[291,134,dirs[1]+'側',12]]
  const areas=[],marks=[]
  const roads=[81,187].map((y,i)=>{
   areas.push([left?x:12,y-22,left?328-x:x-12,44,'platform'])
   labels.push([left?276:64,y,nameOf(sides[i]),12])
   if(near===null||near===i){
    const gy=i?229:39
    marks.push([x,gy,'gate'])
    labels.push([x+(left?51:-51),gy,control])
    areas.push(...hall([[x,y],[x,i?252:16]],'hall',26))
   }
   return [[left?204:136,y],[x,y]]
  })
  const points=[...roads[side]]
  if(side!==target)points.push(roads[target][1])
  points.push([x,target?229:39],[x,target?252:16])
  areas.push(...hall([[x,81],[x,187]]))
  return [{floor:'1F',h:269,start,end,title,points,areas,labels,marks,tracks:[track(115),track(153)],hint:stationHint}]
 }
 if(separated[name]){
  const [dirs,from,exits,xs]=separated[name]
  const side=sideFor(ride,osaka,from)
  if(side<0||exit!==exits[side])return
  const points=[],areas=[],labels=[[47,126,dirs[0]+'側'],[291,126,dirs[1]+'側']],marks=[]
  for(const [i,x] of xs.entries()){
   const left=x<170,y=i?181:71,edge=left?25:315
   areas.push([left?x:12,y-22,left?328-x:x-12,44,'platform'],...hall([[x,y],[edge,y]],'hall'))
   labels.push([left?270:70,y,nameOf(osaka[i]),12],[left?83:257,i?217:34,exits[i],12])
   marks.push([x,y,'gate'])
   points.push([[left?204:136,y],[x,y],[edge,y]])
  }
  const title=dirs[xs[side]<170?0:1]+'寄りの'+(name==='船津'?'スロープで':'簡易改札から')+exit+'へ'
  return [{floor:'1F',start:nameOf(osaka[side]),end:exit,h:246,points:points[side],areas,labels,marks,
   tracks:[track(107),track(145)],title,hint:stationHint}]
 }
 if(name==='湯の山温泉'&&exit==='駅前広場側'){
  const side=sideFor(ride,osaka,[])
  const second=[[262,179],[58,179],[58,91],[169,91]],first=[[262,91],[169,91]]
  const points=[...(side===1?second:first),[169,51],[169,19]]
  return [{floor:'1F',start:side<0?'ホーム':nameOf(osaka[side]),end:exit,h:228,
   title:side===0?'北側の駅舎へ':side===1?'車止め側で線路の端を回り、1番ホーム側の改札へ':'1番ホーム側の改札へ。2番からは車止めの先の通路を使う',hint:stationHint,
   areas:[[57,70,268,42,'platform'],[57,158,268,42,'platform'],[32,69,59,132,'paid'],[106,6,108,68,'hall']],
   labels:[[268,57,'1番ホーム'],[172,213,'2番ホーム'],[276,135,'四日市側'],[111,37,'改札口']],
   tracks:[track(121,103),track(149,103)],points,branches:side<0?[second]:[],marks:[[169,51,'gate']]}]
 }
 if(name==='朝熊'&&exit==='鳥羽寄りの階段'&&sideFor(ride,osaka,['五十鈴川','池の浦'])===1){
  const stairs='鳥羽寄りの階段'
  return [
   {floor:'2F',start:'2番ホーム',end:stairs,h:194,step:'down',title:'鳥羽寄りの端で階段を下りる',
    points:[[120,141],[241,141],[282,151]],marks:[[282,151,'stairs']],
    labels:[[63,141,'2番ホーム'],[65,43,'1番ホーム'],[45,91,'伊勢市側'],[278,91,'鳥羽側'],[280,180,'階段']],
    tracks:[track(75),track(109)],areas:[[9,22,305,42,'platform'],[9,120,259,42,'platform'],...hall([[241,141],[282,151]])]},
   {floor:'1F',start:stairs,end:'階段下の出入口',h:122,step:'down',title:'階段を下りたらそのまま駅の外へ',
    points:[[57,69],[192,69],[298,69]],marks:[[57,69,'stairs']],areas:[[22,51,156,36,'hall'],[175,51,146,36,'outside']],
    labels:[[57,28,'階段下'],[262,28,'駅の外']]}
  ]
 }
 const singleIsland={
  中菰野:[yunoyama,'南側の駅舎',[[131,96],[242,96],[242,164],[242,194]],'四日市寄りの構内踏切を渡り、南側の駅舎へ'],
  沓掛:[shimadir,'駅東側の出入口',[[130,116],[240,116],[240,51],[240,19]],'賢島寄りの踏切から駅の東側へ'],
  志摩神明:[shimadir,'賢島寄りのスロープ',[[132,108],[213,108],[272,108]],'賢島寄りのスロープへ']
 }[name]
 if(singleIsland&&singleIsland[1]===exit){
  const [dirs,end,points,title]=singleIsland
  const y=points[0][1]
  const labels=[[65,y,'ホーム'],[50,y-56,dirs[0]+'側'],[287,y-56,dirs[1]+'側']]
  const [x,g]=points.at(-2)
  labels.push([x-53,g===y?y+58:g,'簡易改札'])
  return [{floor:'1F',start:'ホーム',end,title,h:216,points,marks:[[x,g,'gate']],labels,
   tracks:[track(y-35),track(y+35)],areas:[[12,y-22,181,44,'platform'],...hall(points.slice(1)),
    ...hall(points.slice(0,2))],hint:stationHint}]
 }
}
