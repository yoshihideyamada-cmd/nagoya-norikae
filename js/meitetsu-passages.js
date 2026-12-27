// 地上駅の改札位置と線路を渡る経路。出典は data-src/indoor-meitetsu.json の同名駅。
// ホーム上の始点は代表位置。x は隣駅に対する「寄り」を表し、距離・号車ではない。
// [1番へ来る隣駅, 2番へ来る隣駅, 同じホーム側の出口, 改札の位置]
const local={
 '御油':['国府','名電赤坂',['駅西側の道','駅東側の道'],[45,45]],
 '名電赤坂':['御油','名電長沢',['駅西側の道','駅東側の道'],[45,45]],
 '名電長沢':['名電赤坂','本宿',['駅南側の道','駅北側の道'],[295,295]],
 '西枇杷島':['東枇杷島','二ツ杁',['南側の出入口','北側の出入口'],[45,45]],
 '南桜井':['米津','桜井',['駅前広場','駅前広場'],[45,45]],
 '上ゲ':['青山','知多武豊',['駅東側の道','駅西側の道'],[45,45]],
 '榎戸':['蒲池','多屋',['東口','西口'],[45,45]],
 '新舞子':['日長','大野町',['東口','西口'],[170,218]],
 '犬山遊園':['犬山','新鵜沼',['西側の改札口','東側の改札口'],[295,295]],
 '大森・金城学院前':['喜多山','印場',['北側の出入口','南側の出入口'],[170,170]],
 '呼続':['桜','堀田',['駅の出入口'],[45]],
 '今伊勢':['名鉄一宮','石刀',['駅の出入口'],[45]],
 '本星崎':['鳴海','本笠寺',['西側の出入口'],[45]]
}
const track=y=>[[8,y],[332,y]]
function sideOf(previous,nums,a,b){
 const side=[a,b].indexOf(previous)
 if(!nums.length)return side
 if(nums.length!==1||![1,2].includes(nums[0])||side>=0&&side!==nums[0]-1)return -1
 return nums[0]-1
}
function ground(name,previous,nums,label,from){
 const [a,b,exits,xs]=local[name]
 const i=sideOf(previous,nums,a,b)
 if(i<0||!exits[i]||label!==exits[i]||from&&!from.includes(i?b:a))return
 const x=xs[i],middle=x>=115&&x<=225
 const y=i?185:77,z=i?221:41
 const where=middle?'ホーム中央付近':(x<170?a:b)+'寄り'
 const path=middle?[[x,y],[x,z]]:[[170,y],[x,y],[x,z]]
 // 西枇杷島は上りホームの背後にあるデルタ線だけを渡る。
 if(name==='西枇杷島'&&i===1)return [{
  floor:'1F',h:274,start:'2番ホーム',end:label,title:'東枇杷島寄りの構内踏切を渡って北側の改札へ',
  areas:[[12,23,316,60,'platform'],[12,130,316,60,'platform'],[27,165,36,95,'paid']],
  points:[[176,172],[45,172],[45,249]],tracks:[95,116,212].map(track),
  marks:[[45,249,'gate']],labels:[[84,13,'← 東枇杷島側',12],[257,13,'二ツ杁側 →',12],
   [170,50,'1番　二ツ杁方面',12],[170,145,'2番　東枇杷島方面',12],[118,211,'構内踏切'],[118,249,'北側の改札']]
 }]
 const target=name==='南桜井'&&i===0?'ホーム側の出口':label
 const title=where+'の改札から'+(/改札口$/.test(label)?'外':target)+'へ'
 return [{floor:'1F',h:260,start:(i+1)+'番ホーム',end:target,title,
  areas:[[12,26,316,80,'platform'],[12,156,316,80,'platform']],
  tracks:[119,143].map(track),points:path,marks:[[x,z,'gate']],
  labels:[[75,13,'← '+a+'側',12],[265,13,b+'側 →',12],
   [170,96,'1番　'+b+'方面',12],[170,166,'2番　'+a+'方面',12],
   [x>170?x-79:x+79,z,label.includes('改札口')?target:'改札 → '+target,12]],
  branches:middle?[[[45,y],[x,y]],[[295,y],[x,y]]]:undefined,
  hint:name==='榎戸'?'スロープを通って改札へ。':undefined}]
}

// [踏切のある側, 駅舎直結番線, 踏切経由番線, 到着地点]
const crossings={
 '佐屋':['弥富',[3],[1,2],'駅の出入口'],
 '富貴':['河和・内海',[1],[2,3],'改札口'],
 '三柿野':['六軒',[1],[2,3],'駅前の道'],
 '森上':['津島',[],[2,3],'駅前広場'],
 '可児川':['新可児',[1],[2],'駅前の道'],
 '羽島市役所前':['新羽島',[],[1,2],'駅前の道']
}
function cross(name,previous,nums,label){
 const [toward,direct,other,exit]=crossings[name]
 if(label!==exit)return
 if(name==='可児川'){
  const side=sideOf(previous,nums,'西可児','日本ライン今渡')
  if(side<0)return
  nums=[side+1]
 }
 // 富貴の入線番線は方面別。特定できない場合はホームごとに経路を分ける。
 const known=name==='富貴'?({知多武豊:1,河和口:2,上野間:3})[previous]:
  name==='佐屋'&&previous==='五ノ三'||name==='三柿野'&&previous==='二十軒'?3:0
 if(known){
  if(nums.length&&!nums.includes(known))return
  nums=[known]
 }
 if(!nums.length&&direct.length){
  return [direct,other].map(group=>{
   const [p]=cross(name,undefined,group,label)
   p.alternative=p.start+'に降りた場合'
   return p
  })
 }
 const across=nums.length?nums.every(n=>other.includes(n)):!direct.length
 if(!across&&(!nums.length||!nums.every(n=>direct.includes(n))))return
 const start=(across?other:direct).join('・')+'番ホーム'
 const single=name==='羽島市役所前'
 const tracks=(single?[23,112]:name==='可児川'?[111,138]:[12,111,138]).map(track)
 const labels=[[135,44,other.join('・')+'番ホーム'],[271,28,toward+'側',12],[201,209,'改札口']]
 const areas=[[14,30,272,66,'platform'],[263,66,30,143,'paid'],[250,164,75,62,'paid']]
 if(direct.length){
  areas.push([14,152,272,49,'platform'])
  labels.push([99,185,direct[0]+'番ホーム'])
 }
 if(across)labels.push([206,125,'構内踏切',12])
 const card={floor:'1F',h:240,start,end:'改札口',title:toward+'寄りの'+(across?'構内踏切を渡って':'')+'改札口へ',
  points:across?[[101,71],[278,71],[278,209]]:[[101,164],[278,164],[278,209]],
  marks:[[278,209,'gate']],areas,tracks,labels}
 // 富貴では河和方面に向かって左が駅舎。構内踏切から少し戻って改札へ。
 if(name==='富貴'){
  card.points=across?[[101,71],[278,71],[278,164],[230,164],[230,209]]:[[101,164],[230,164],[230,209]]
  card.marks[0][0]=230
  labels[2][0]=162
  areas.push([213,156,70,73,'paid'])
 }
 // 富貴・可児川は改札側のホームが、踏切へ向かったときの左側にある。
 if(name==='富貴'||name==='可児川'){
  for(const [k,a] of card.areas.entries())card.areas[k]=[340-a[0]-a[2],...a.slice(1)]
  for(const p of [...card.labels,...card.marks,...card.points])p[0]=340-p[0]
 }
 return [card]
}

// 弥富の跨線橋。OSM 706061885 → 706061882 → 706061881。JRと名鉄で駅舎を共用。
function yatomi(){
 const up='跨線橋の階段',down='駅舎側の階段'
 return [
  {floor:'1F',h:174,start:'名鉄ホーム',end:up,title:'名鉄ホームから跨線橋を上がる',hint:'駅の工事中は、仮設通路の案内を優先してください。',
   points:[[80,78],[230,78]],marks:[[230,78,'stairs']],tracks:[15,143].map(track),
   areas:[[12,30,316,98,'platform']],labels:[[99,49,'名鉄 3番ホーム'],[99,111,'JR 2番ホーム'],[261,49,'跨線橋へ']]},
  {floor:'橋上',h:217,start:up,end:down,title:'線路を越えて、JR 1番ホーム側へ下りる',
   points:[[116,41],[177,41],[177,176],[116,176]],areas:[[97,21,100,40,'paid'],[157,40,40,137,'paid'],[97,156,100,40,'paid']],
   marks:[[116,41,'stairs'],[116,176,'stairs']],labels:[[51,41,'名鉄側'],[53,176,'JR 1番側'],[249,106,'跨線橋']]},
  {floor:'1F',h:188,start:down,end:'改札口',title:'JR 1番ホームから駅舎の改札へ',step:'down',
   points:[[221,59],[100,59],[100,144]],areas:[[12,31,316,61,'platform'],[47,85,125,84,'paid']],
   tracks:[track(15)],marks:[[221,59,'stairs'],[100,144,'gate']],labels:[[282,59,'JR 1番'],[211,141,'改札口']]}
 ]
}

// 大同町。改札正面の階段を下りたときの左右に合わせて南を上に描く。
function daido(label){
 const west=label==='西側の出入口'
 if(!west&&label!=='東側の出入口')return
 const turn=west?'右':'左',x=west?289:51
 return [
  {floor:'3F',h:148,start:'ホーム',end:'改札階への階段',title:'「改札口」の表示を目印に階段で2階へ',
   areas:[[18,39,304,81,'platform']],points:[[170,94],[170,55]],marks:[[170,55,'stairs']],
   labels:[[91,83,'降車ホーム'],[251,56,'改札へ']],tracks:[track(24)]},
  {floor:'2F',h:217,start:'改札階への階段',end:'出口への階段',step:'down',title:'改札を出て正面の階段を下りる',
   points:[[170,181],[170,110],[170,36]],areas:[[70,109,200,96,'paid'],[70,11,200,98,'hall']],
   marks:[[170,181,'stairs'],[170,110,'gate'],[170,36,'stairs']],
   labels:[[95,181,'ホームから'],[236,110,'改札口'],[236,36,'地上へ']]},
  {floor:'1F',h:192,start:'出口への階段',end:label,step:'down',title:'階段を下りて'+turn+'へ。'+(west?'大同大学':'大同高校')+'方面へ',
   points:[[170,150],[170,75],[x,75]],areas:[[23,45,294,61,'hall'],[140,101,60,74,'hall']],
   marks:[[170,150,'stairs'],[x,75,'exit']],labels:[[64,23,'東側・大同高校'],[276,23,'西側・大同大学'],[250,150,'改札から']]}
 ]
}

export function meitetsuPassages(ride,info,lift,areas,railExits){
 const name=ride?.to?.name
 if(!name||ride.op!=='名鉄'||!info||info.estimated||lift)return
 const raw=ride.arrivalPlatform?.normalize('NFKC')
 if(raw&&!/^\d+(?:・\d+)*番(?:線|のりば|ホーム)$/.test(raw))return
 const nums=raw?.match(/\d+/g)?.map(Number)||[]
 const label=info.origin?.name||info.label||info.way?.gate
 if(!label)return
 if(name==='弥富'&&nums.every(n=>n===3)&&label==='駅の出入口')return yatomi()
 if(name==='大同町'&&nums.length<2&&nums.every(n=>[1,2].includes(n)))return daido(label)
 if(Object.hasOwn(local,name))return ground(name,ride.previous,nums,label,info.origin?.from)
 if(Object.hasOwn(crossings,name))return cross(name,ride.previous,nums,label)
}
