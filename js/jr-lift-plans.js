// JR東海の各駅構内図。図の上からの番線、左／右の方面、ホームの左端から
// 見たEV位置（図上の百分率）、改札側（負=左）と通路内の位置、出入口。
// 出入口は上側、下側の順。数字は自由通路に対する地上EVの左右。
// 「共」は改札内外兼用、「平」は同じ階、「途」は出口方面への通路まで。
// 最後は改札階、ホーム階、各EVの連絡通路に対する位置。docs/jr-lift-plans.md
const halls={
 菊川:['32/1','浜松/静岡',[52,68],130,'北口1/南口共'],
 枇杷島:['43','岐阜/名古屋',[48],-151,'東口1/西口1'],
 藤枝:['1/23','浜松/静岡',[null,75],-120,'北口1/南口-1'],
 袋井:['1/23/4','浜松/静岡',[null,51,null],-78,'秋葉口0/駿遠口0'],
 安城:['4/32/1','名古屋/豊橋',[null,61,47],182,'北口-1/南口1','3F','1F',[0,0,1]],
 富士宮:['1/23','甲府/富士',[null,44],-120,'北口途/南口0'],
 大垣:['5/43/21','米原/名古屋',[null,46,46],123,'北口途/南口途','橋上','1F',[0,-1,-1]],
 富士:['12/34/56','静岡/沼津',[38,63,63],-102,'北口途/南口1','橋上','1F',[-1,1,1]],
 西岐阜:['21','大垣/岐阜',[59],-162,'北口-1/南口1'],
 多治見:['1/23/45','中津川/名古屋',[66,57,65],-104,'南口1/北口-1','橋上','1F',[0,-1,0]],
 神領:['1/23','多治見/名古屋',[66,63],-130,'南口-1/北口平'],
 春日井:['1/2','名古屋/多治見',[27,35],145,'北口-1/南口1'],
 大府:['1/23/4','名古屋/岡崎',[63,62,64],-49,'東口1/西口0','2F'],
 片浜:['1/2','静岡/沼津',[53,55],122,'北口共/南口共'],
 吉原:['21','沼津/静岡',[26],164,'南口0/北口1'],
 清水:['12','静岡/沼津',[39],80,'西口-1/東口-1'],
 草薙:['1/2','沼津/静岡',[26,26],-145,'南口-1/北口-2'],
 東静岡:['12','静岡/沼津',[81],151,'北口-1/南口0'],
 安倍川:['1/2','浜松/静岡',[50,52],119,'西口-1/東口-1'],
 焼津:['21','浜松/静岡',[47],168,'北口-1/南口1'],
 西焼津:['1/2','浜松/静岡',[63,65],130,'北口共/南口共'],
 六合:['1/2','浜松/静岡',[55,49],109,'北口共/南口共'],
 島田:['12/3','浜松/静岡',[64,62],128,'北口-1/南口-1'],
 愛野:['12','浜松/静岡',[47],-86,'北口1/南口1'],
 御厨:['1/2','浜松/静岡',[61,61],130,'北口1/南口0'],
 磐田:['1/23','浜松/静岡',[49,49],131,'北口-1/南口-1'],
 豊田町:['1/2','浜松/静岡',[54,60],-126,'北口共/南口共'],
 天竜川:['43/21','静岡/浜松',[43,48],-113,'南口-1/北口1'],
 高塚:['1/23','浜松/豊橋',[60,60],128,'南口1/北口1'],
 舞阪:['32/1','豊橋/浜松',[78,78],-112,'北口1/南口0'],
 新所原:['3/12','浜松/豊橋',[48,36],-119,'南口1/北口1'],
 二川:['1/23','豊橋/浜松',[29,30],104,'北口1/南口-2'],
 相見:['3/21','岡崎/豊橋',[35,37],130,'東口1/西口-1'],
 岡崎:['12/34','名古屋/豊橋',[78,78],-56,'東口-1/西口1','橋上','1F',[1,1]],
 西岡崎:['2/1','名古屋/岡崎',[29,28],-130,'北口共/南口共'],
 東刈谷:['1/2','名古屋/豊橋',[68,67],119,'北口1/南口1'],
 野田新町:['2/1','名古屋/岡崎',[37,35],130,'北口0/南口-1'],
 刈谷:['12/34','名古屋/豊橋',[79,79],-77,'北口1/南口-1','2F','1F',[1,1]],
 逢妻:['2/1','名古屋/岡崎',[63,56],103,'北口0/南口1'],
 共和:['1/23','名古屋/豊橋',[80,53],112,'東口-1/西口-1','橋上','1F',[0,-1]],
 南大高:['3/21','名古屋/岡崎',[60,58],-128,'東口-1/西口-1'],
 笠寺:['1/23/4','名古屋/豊橋',[37,31,49],-102,'東口-1/西口途','橋上','1F',[0,-1,1]],
 稲沢:['21','岐阜/名古屋',[48],142,'東口0/西口-1'],
 木曽川:['21','岐阜/名古屋',[58],-155,'東口0/西口-1'],
 垂井:['1/23','米原/名古屋',[53,68],-124,'北口共/南口1'],
 蟹江:['2/1','四日市/名古屋',[63,52],-107,'北口0/南口-1','橋上','1F',[1,0]],
 桑名:['32/1','四日市/名古屋',[49,48],-143,'西口1/東口1'],
 美濃太田:['43/21','岐阜/高山・多治見',[40,46],109,'北口1/南口1','2F'],
 鵜沼:['1/23','岐阜/美濃太田',[73,40],-145,'北口-1/-','橋上','1F',[1,0]],
 御殿場:['1/23','沼津/国府津',[55,81],132,'富士山口-2/箱根乙女口1','2F','1F',[-1,0]],
 蒲郡:['12/34','岡崎/豊橋',[64,65],-127,'北口平/南口平','1F','高架'],
 尾張一宮:['12/34','岐阜/名古屋',[39,40],-145,'東口平/西口平','1F','高架'],
 穂積:['21','大垣/岐阜',[38],-156,'北口平/南口平','1F','築堤上'],
 春田:['2/1','四日市/名古屋',[21,20],132,'北口平/南口平','1F','高架']
}

const stops=spec=>spec.split('/').map((id,i,all)=>({
 id,i,name:[...id].sort().join('・')+'番',y:all.length===1?110:all.length===2?78+104*i:75+55*i
}))
function selected(ride,rows){
 const text=String(ride.arrivalPlatform??'').normalize('NFKC').trim()
 if(!text)return rows
 const m=/^(\d(?:・\d)*)(?:番(?:ホーム|のりば|線)?)?$/.exec(text)
 if(!m)return []
 const nos=m[1].split('・')
 if(!nos.every(n=>rows.some(r=>r.id.includes(n))))return []
 return rows.filter(r=>nos.some(n=>r.id.includes(n)))
}
// 下車したドアやEV扉の向きは判定しない。ホーム上では設備を指す黒い矢印。
function platform(rows,chosen,ends,ev,base,floor,down){
 const [left,right]=ends.split('/')
 const areas=[],marks=[],tracks=[],labels=[[70,16,'← '+left,12],[264,16,right+' →',12]]
 for(const row of rows){
  const y=69+78*row.i,x=Math.round(26+2.88*ev[row.i])
  areas.push([10,y-26,320,52,'platform'])
  labels.push([ev[row.i]===null?170:x<171?243:89,y,row.name+'ホーム',13])
  if(row.i||row.id.length===2)tracks.push([[11,y-34],[329,y-34]])
  if(row.i===rows.length-1&&row.id.length===2)tracks.push([[11,y+34],[329,y+34]])
  if(chosen.includes(row))marks.push([x,y,'lift'])
 }
 const h=rows.length*78+72
 labels.push([170,h-17,'ホームのEV位置',12])
 const [x,y]=marks[0]
 const points=marks.length===1?[[x+(x<81||x>=170&&x<257?48:-48),y],[x,y]]:[[35,h-17],[110,h-17]]
 const link=floor+'へ'+(down?'下りる':'上がる')
 return {floor:base,h,areas,marks,tracks,labels,orientation:true,equipmentPointers:true,points,link,
  start:chosen.length===1?chosen[0].name+'ホーム':'降車ホーム',end:'EV',
  title:'ホームのエレベーターで'+link,hint:'黒い矢印は位置の目安です。'+
    (marks.length>1?'降りた番線のEVを使います。':'')}
}
const path=points=>points.filter(([x,y],i)=>!i||x!==points[i-1][0]||y!==points[i-1][1])
const simple=s=>s?.split('・')[0].replace(/^駅の/,'').replace(/側$/,'口').replace(/出口$/,'口')
function hallPlan(ride,label,entry){
 const [spec,ends,ev,gate,exits,floor='橋上',base='1F',shifts=[]]=entry
 const rows=stops(spec),matched=selected(ride,rows)
 const chosen=matched.filter(r=>ev[r.i]!==null)
 if(ride.arrivalPlatform&&chosen.length!==matched.length)return
 const out=exits.split('/').map(s=>s.match(/^(.+口)(平|共|途|-?\d)$/))
 const side=out.findIndex(m=>m&&m[1]===simple(label))
 if(side<0||!chosen.length)return
 const [,exit,mode]=out[side],partial=mode==='途',level=mode==='平'||partial
 const first=platform(rows,chosen,ends,ev,base,floor,base!=='1F')
 if(matched.length!==chosen.length){
  first.title=chosen.map(r=>r.name).join('・')+'ホームのEVで'+first.link
  first.hint='この図は'+matched.filter(r=>ev[r.i]===null).map(r=>r.name).join('・')+'ホームには対応していません。'
 }
 const left=gate<0,gx=left?134:206,gy=Math.abs(gate),hall=left?76:264,lane=left?201:139
 const marks=[[gx,gy,'gate']],labels=[[gx,gy+(gy<150&&shifts[1]!==-1?26:-26),'改札口',12]]
 const endY=side?231:32
 const endX=mode==='共'?gx:level?hall:hall+Number(mode)*32
 const corridors=[[[lane,gy],[hall,gy]],[[hall,32],[hall,231]]]
 const ys=[gy,...rows.filter(r=>ev[r.i]!==null).map(row=>row.y)]
 const areas=[[lane-18,Math.min(...ys)-16,36,Math.max(...ys)-Math.min(...ys)+32,'paid']]
 const routes=[]
 for(const row of rows){
  if(ev[row.i]===null)continue
  const y=row.y
  const between=y>Math.min(...ys)&&y<Math.max(...ys)
  const x=lane+(shifts[row.i]||(between?(left?1:-1):0))*42
  const arm=path([[x,y],[lane,y],[lane,gy]])
  if(x!==lane)corridors.push(arm.slice(0,2))
  marks.push([x,y,'lift'])
  labels.push([left?290:50,y,row.name+' EV',12])
  if(chosen.includes(row))routes.push(path([...arm,[gx,gy],[hall,gy],[hall,endY],[endX,endY]]))
 }
 if(endX!==hall)corridors.push([[hall,endY],[endX,endY]])
 if(!partial)marks.push([endX,endY,level?'exit':'lift'])
 labels.push([Math.max(56,Math.min(284,endX)),side?255:11,exit+(partial?'方面':level?'':' EV'),12])
 if(out[1-side])labels.push([hall,side?10:255,out[1-side][1]+'方面',11])
 const turn=left!==!!side?'右':'左'
 const goal=partial?exit+'方面の通路':level?exit:exit+'の地上行きEV'
 const second={floor,h:269,start:'ホームからのEV',end:goal,
  title:'改札を出て'+turn+'へ。'+goal+(level?'へ進む':'で下りる'),
  points:routes[0],branches:routes.slice(1),labels,marks,corridors,areas}
 if(mode==='共')second.hint='改札内外兼用のEVです。改札を通ってから、改札外の扉で乗り直します。'
 if(partial)second.hint='案内線は'+goal+'まで。'+({
  富士:'北口のEVは撤去済みです。地上までEVを使う場合は南口を選択してください。',
  富士宮:'北口デッキからタクシー乗り場へ下りるEVの表示を探します。',
  大垣:'地上へ下りるEVの位置は駅の案内板で確認してください。',
  笠寺:'西口へはスロープの表示を確認してください。'
 })[ride.to.name]
 if(ride.to.name==='刈谷')second.hint='名鉄の改札には入らず、自由通路を進みます。'
 if(ride.to.name==='御厨'&&side)second.hint='西口のEVを過ぎて、南口のEVまで進みます。'
 return [first,second]
}

// ホームから直接、改札階へ。EVの着床位置から改札外までを駅ごとに記録。
// [出口、番線、左右の方面、EV位置、ホーム階、EVからの折れ点、改札、改札の先、目印]
const direct={
 新蒲原:['駅の南側','1/2','沼津/静岡',[7,10],'築堤上',[[140,102],[140,195]],[79,80],[79,28],[192,42,'トイレ']],
 緒川:['改札口','2/1','大府/武豊',[78,78],'高架',[[99,42],[99,150]],[213,96],[280,96],[213,47,'地上階']],
 勝川:['改札口','2/1','中津川/名古屋',[53,58],'高架',[[99,42],[99,150]],[199,96],[294,96],[275,53,'地上行きEV']],
 大曽根:['北改札','12','名古屋/多治見',[92],'高架',[[97,148],[97,89]],[187,89],[287,89],[159,43,'地下鉄・市バス方面']],
 千種:['改札口','12','多治見/名古屋',[88],'ホーム階',[[218,168],[143,168]],[143,90],[143,32],[71,59,'精算所']],
 鶴舞:['公園口','1/2','名古屋/多治見',[6,5],'高架',[[246,47],[246,165]],[113,106],[35,106],[98,55,'精算所']],
 新守山:['駅の東側','12/34','名古屋/多治見',[96,96],'築堤上',[[215,36],[215,92]],[163,152],[163,205],[76,124,'精算所']],
 大高:['駅の西側','21','名古屋/岡崎',[52],'2F',[[108,43],[182,43]],[182,116],[182,193],[250,113,'精算所']],
 尾頭橋:['駅の南西側','12','名古屋/豊橋',[49],'高架',[[145,38],[180,38]],[180,118],[180,197],[252,117,'精算所']],
 八田:['駅の南側','1/23','名古屋/四日市',[60,60],'高架',[[246,42],[246,150]],[108,96],[39,96],[109,46,'精算所']]
}
function gatePlan(ride,label,[exit,spec,ends,ev,base,spots,gate,out,landmark]){
 const name=ride.to.name
 const common={緒川:['東口','西口'],勝川:['北口','南口'],八田:['北口']}[name]?.includes(simple(label))
 if(!common&&simple(label)!==simple(exit))return
 if(common)exit='改札口'
 const rows=stops(spec),chosen=selected(ride,rows)
 if(!chosen.length)return
 const floor=name==='勝川'?'中2階':base==='ホーム階'?'地上':'1F',cards=[platform(rows,chosen,ends,ev,base,floor,floor!=='地上')]
 const [gx,gy]=gate
 const paths=rows.map(r=>{
  const p=spots[r.i]
  if(name==='新蒲原')return path([p,[79,p[1]],gate,out])
  if(rows.length===1)return [...spots,gate,out]
  return path([p,gx===out[0]?[gx,p[1]]:[p[0],gy],gate,out])
 })
 const [points,...branches]=chosen.map(r=>paths[r.i])
 const marks=rows.map(r=>[...spots[r.i],'lift'])
 const labels=rows.map(r=>[spots[r.i][0]>=210?spots[r.i][0]+49:spots[r.i][0]-49,
   spots[r.i][1],r.name+' EV',12])
 marks.push([...gate,'gate'],[...out,'exit'])
 if(name==='新蒲原'){
  labels.splice(0,2,[198,102,'1番 EV',12],[198,195,'2番 EV',12])
  labels.push(landmark,[42,80,'改札',12])
 }else labels.push(landmark,[gx===out[0]?gx-68:gx,gy+(gx===out[0]?0:32),exit,12])
 cards.push({floor,h:236,start:'ホームからのEV',end:exit,title:exit+'の表示に沿って改札を出る',
  corridors:paths,marks,labels,points,branches})
 if(common){
  const card=cards[1]
  marks.pop()
  card.hint='案内線は改札付近まで。地上で'+simple(label)+'方面の表示を確認します。'
  if(name==='勝川'){
   marks.push([...out,'lift'])
   card.title='改札を出て、地上行きのEVで下りる'
   card.end='地上行きEV'
   card.hint='案内線は地上行きEVまで。降りてから'+simple(label)+'方面の表示を確認します。'
  }
 }
 return cards
}

// 地上改札。跨線橋または地下道にEVが2基ある区間。駅舎側ホームの番号が
// あるときはそこから乗り直さない。EVの位置、橋上での左右の折れ、改札の側を別に記録。
// [出口、ホーム、左右の方面、EV位置、直結番線、跨線橋の通路側、改札の側、改札を出る向き]
const bridges={
 由比:['駅の西側','1/23','静岡/沼津',[12,12],'1',1,1,-1],
 岩波:['駅の西側','1/2','御殿場/沼津',[77,52],'2',1,-1,1],
 津:['東改札','43/2','伊勢市/亀山',[48,48],'2',1,-1,1],
 金谷:['駅の西側','3/2','静岡/浜松',[28,28],'2',1,1,1],
 新居町:['南口改札口','1/23','浜松/豊橋',[39,39],'1',1,1,-1],
 伊勢市:['JR側（南口）','1/23','鳥羽/松阪',[93,93],'1',-1,-1,-1],
 可児:['東側の駅前広場','1/2','美濃太田/多治見',[24,20],'1',1,1,-1],
 中津川:['駅の東側','1/23','木曽福島/多治見',[27,26],'1',1,1,-1],
 恵那:['駅の南側','32/1','多治見/中津川',[55,55],'1',1,-1,1],
 瑞浪:['駅の南側','32/1','多治見/中津川',[84,84],'1',-1,-1,1],
 土岐市:['駅の南側','1/23','中津川/多治見',[18,18],'1',1,1,-1],
 亀崎:['駅の東側','21','武豊/大府',[17],'',-1,1,1],
 函南:['駅の南側','21','静岡/東京',[62],'',-1,1,1],
 原:['駅の北側','1/23','静岡/沼津',[16,16],'1',1,1,-1],
 興津:['駅の南側','1/23','沼津/静岡',[64,64],'1',-1,-1,-1],
 用宗:['駅の南東側','32/1','浜松/静岡',[29,29],'1',-1,1,1],
 鷲津:['駅の南側','1/23','浜松/豊橋',[84,84],'1',1,-1,-1],
 三河三谷:['駅の南側','1/2','豊橋/大垣',[36,31],'1',-1,-1,0],
 幸田:['駅の東側','12','岡崎/豊橋',[12],'',1,1,-1],
 清洲:['駅の東側','12','岐阜/名古屋',[21],'',1,1,-1],
 四日市:['駅の西側','21','亀山・松阪/桑名',[91],'',-1,-1,-1],
 新城:['南側の駅前広場','32/1','豊橋/中部天竜',[13,13],'1',1,1,1],
 裾野:['西口','12','沼津/御殿場',[4],'',-1,1,-1],
 下土狩:['駅の東側','21','沼津/国府津',[89],'',-1,1,1],
 西富士宮:['駅の東側','21','富士/甲府',[42],'',-1,-1,1]
}
function bridgePlan(ride,label,[exit,spec,ends,ev,home,side,dir,out]){
 if(simple(label)!==simple(exit))return
 const rows=stops(spec),chosen=selected(ride,rows)
 if(!chosen.length)return
 const remote=chosen.filter(row=>row.id!==home),local=chosen.some(row=>row.id===home)
 const cards=[]
 if(remote.length){
  const below=ride.to.name==='金谷',floor=below?'地下':'橋上',passage=below?'地下道':'跨線橋'
  const first=platform(rows,remote,ends,ev,'地上',floor,below)
  const a=remote[0],y=home?a.i===0?46:169:out<0?169:46
  const z=215-y,x=170+side*29,f=x-side*65
  const points=[[f,y],[x,y],[x,z],[f,z]]
  const dest=home?home+'番側':'駅舎側'
  if(local){
   first.alternative=a.name+'ホームから'
   first.hint=home+'番に降りたら'+passage+'は使わず、下の改札の図へ。'
  }
  if(ride.to.name==='由比')first.hint='1番は直接改札へ。4番からのEVは未確認です。'
  const move=below?'上がる':'下りる'
  cards.push(first,{floor,h:215,start:a.name+'側のEV',end:dest+'のEV',
   title:passage+'を通り、'+dest+'のEVで'+move,link:'地上へ'+move,
   points,corridors:[points],marks:[[f,y,'lift'],[f,z,'lift']],
   labels:[[f-side*63,y,a.name+'側'],[f-side*63,z,dest],[x+side*60,107,passage]]})
 }
 const x=dir>0?72:268,y=out<0?143:63,g=x+dir*149
 const points=[[x,y],[g,y],[g,y+out*57],[g+(out?0:dir*65),y+out*57]]
 const marks=[[g,y+out*57,'gate']]
 if(remote.length)marks.unshift([x,y,'lift'])
 const last={floor:'地上',start:remote.length?'駅舎側のEV':home+'番ホーム',end:exit,
  title:'改札口へ進み、'+exit+'へ',h:206,points:path(points),marks,
  corridors:[path(points)],labels:[[x,y+(out<0?36:-36),remote.length?'EV':'ホーム'],[g-dir*65,y+out*57+(out?0:35),'改札口']]}
 if(local&&remote.length)last.alternative=home+'番ホーム側の改札へ'
 if(ride.to.name==='岩波')last.hint='2番ホームからはスロープで改札口へ。'
 cards.push(last)
 return cards
}

// 改札から駅外へ出るEVまで。岐阜は2階の中央改札を出て同じ階の通路で分岐。
function concourse(ride,label){
 const gifu=ride.to.name==='岐阜'
 if(!(gifu?['北口','南口']:['西口']).includes(simple(label)))return
 const rows=stops(gifu?'12/34/56':'43/21'),chosen=selected(ride,rows)
 if(!chosen.length)return
 const first=platform(rows,chosen,gifu?'大垣/名古屋':'名古屋/岡崎',gifu?[59,43,67]:[46,40],gifu?'3F':'1F','2F',gifu)
 const north=simple(label)==='北口'
 const y=gifu?230:216
 const spots=gifu?[[141,36],[99,102],[183,168]]:[[98,37],[98,109]]
 const gate=[197,y],end=gifu?[266,north?34:302]:[292,y]
 const routes=chosen.map(r=>path([spots[r.i],[141,spots[r.i][1]],[141,y],gate,[266,y],end]))
 const labels=rows.map(r=>[48,spots[r.i][1],r.name+' EV',12])
 labels.push([198,y+29,gifu?'中央改札口':'改札口',12])
 if(gifu)labels.push([307,35,'長良口',12],[307,303,'加納口',12],[225,200,'精算所',12])
 else labels.push([212,173,'トイレ',12],[78,179,'スロープ',12],[291,185,'地上EV',12])
 const marks=[...spots.map(p=>[...p,'lift']),[...gate,'gate'],[...end,gifu?'exit':'lift']]
 const title=gifu?'中央改札口を出て'+(north?'左へ。長良口（北口）方面へ':'右へ。加納口（南口）方面へ'):'スロープを通り、改札の先のEVで地上へ'
 return [first,{floor:'2F',start:'ホームからのEV',end:gifu?(north?'長良口方面':'加納口方面'):'西口の地上行きEV',
  h:gifu?340:270,title,points:routes[0],branches:routes.slice(1),labels,marks,
  areas:[[81,19,117,y-2,'paid'],[197,y-17,113,34,'hall'],...(gifu?[[244,15,44,304,'hall']]:[])],
  hint:gifu?'案内線は2階の通路まで。地上へは駅のバリアフリー案内を確認してください。':''}]
}
function matsusaka(ride,label){
 const north=label==='近鉄側（北口）'
 if(!north&&label!=='JR側（南口）')return
 const rows=stops('54/3/1'),chosen=selected(ride,rows)
 if(!chosen.length)return
 const remote=chosen.filter(r=>north||r.id!=='1')
 const cards=[]
 if(remote.length){
  const first=platform(rows,remote,'亀山/伊勢市',[92,92,85],'地上','橋上',false)
  if(!north&&chosen.length>remote.length){
   first.alternative='3・4・5番から'
   first.hint='1番で降りたら橋は渡らず、JR側改札へ。'
  }
  const spots=[[209,167],[209,224],[115,282]],end=north?[209,31]:spots[2]
  const routes=remote.map(r=>[spots[r.i],[162,spots[r.i][1]],[162,end[1]],end])
  cards.push(first,{floor:'橋上',h:312,start:'ホームからのEV',end:north?'近鉄側のEV':'1番側のEV',
   title:north?'近鉄の6〜8番を通り過ぎ、北口のEVで下りる':'1番ホーム側のEVで下りる',link:'地上へ下りる',
   points:routes[0],branches:routes.slice(1),marks:[...spots.map(p=>[...p,'lift']),[209,31,'lift']],
   labels:[[267,31,'北口'],[267,88,'近鉄8番',12],[267,123,'近鉄6・7番',12],[267,167,'4・5番'],[267,224,'3番'],[62,282,'1番']],
   areas:[[142,12,40,289,'paid']],corridors:routes})
 }
 const p=north?[[257,139],[129,139],[129,82],[129,36]]:[[257,43],[129,43],[129,105],[129,154]]
 cards.push({floor:'地上',h:186,start:remote.length?'EV':'1番ホーム',end:label,title:north?'近鉄側改札を通って北口へ':'1番ホームからJR側改札を出て南口へ',
  points:p,corridors:[p],marks:[[...p[2],'gate'],[...p[3],'exit'],...(remote.length?[[...p[0],'lift']]:[])],
  labels:[[202,p[2][1],north?'近鉄側改札':'JR側改札'],[65,p[3][1],north?'北口':'南口']]})
 return cards
}

// 東西自由通路と跨線橋は別。兼用EVでも、改札の外に出てから乗り直す。
function kaniWest(ride,label){
 const cards=bridgePlan(ride,bridges.可児[0],bridges.可児)
 if(!cards)return
 const east=cards.at(-1)
 east.title='東口の改札を出て、自由通路用のEVに乗り直す'
 east.hint='ホームから直接、西口の改札外へは行けません。改札を出て、左のEVの改札外用の扉へ。'
 east.link='自由通路へ上がる'
 east.points.push([221,35],[104,35])
 east.corridors=[east.points]
 east.marks.push([104,35,'lift'])
 east.labels.push([47,35,'自由通路へ',12])
 east.end='東口のEV'
 cards.push({floor:'橋上',h:249,title:'東西自由通路を渡り、西口のEVで地上へ下りる',
  start:'東口のEV',end:label,link:'地上へ下りる',points:[[181,41],[129,41],[129,202],[181,202]],
  areas:[[103,18,58,207,'hall'],[153,18,53,207,'paid']],marks:[[181,41,'lift'],[181,202,'lift']],
  labels:[[240,41,'東口'],[240,202,'西口'],[62,122,'自由通路'],[260,122,'改札内の橋',12]]})
 return cards
}

function numazu(ride,exit){
 if(!['北口','南口'].includes(exit))return
 const rows=stops('65/43/21'),chosen=selected(ride,rows)
 if(!chosen.length)return
 const first=platform(rows,chosen,'静岡/熱海',[4,4,3],'地上','橋上',false)
 first.title='西側のEVで跨線橋へ上がる'
 const north=exit==='北口',spots=[[97,98],[97,163],[97,230]],last=north?[239,36]:[194,230]
 const routes=chosen.map(r=>path([spots[r.i],[147,spots[r.i][1]],[147,last[1]],last]))
 const bridge={floor:'橋上',h:291,title:exit+'の表示をたどり、改札へ下りる',
  start:'ホームからのEV',end:exit+'のEV',link:'地上へ下りる',
  points:routes[0],branches:routes.slice(1),
  marks:[...spots.map(p=>[...p,'lift']),[239,36,'lift'],[194,230,'lift']],
  labels:[[48,98,'5・6番',12],[48,163,'3・4番',12],[48,230,'1・2番',12],[292,36,'北口'],[243,230,'南口'],
   [218,155,'西側の跨線橋',12],[82,271,'アントレ改札口',11]],
  areas:[[126,15,42,236,'paid'],[137,15,121,42,'paid'],[77,211,142,40,'paid']],corridors:routes,
  hint:north?'跨線橋の北端で北口のEVへ。':'アントレ改札口は通らず、南口のEVへ進みます。'}
 const p=north?[[77,117],[77,69],[196,69],[284,69]]:[[70,36],[70,81],[183,81],[183,130],[183,179]]
 return [first,bridge,{floor:'地上',h:north?168:208,start:exit+'のEV',end:exit,
  title:exit+'改札を出て、駅前へ',points:p,corridors:[p],
  marks:[[...p[0],'lift'],[...p.at(-2),'gate'],[...p.at(-1),'exit']],
  labels:north?[[192,32,'北口改札'],[276,113,'北口'],[126,118,'トイレ',12]]:
   [[115,130,'南口改札'],[244,178,'南口'],[270,81,'トイレ',12]]}]
}
function iseshiNorth(ride,exit){
 const rows=stops('1/23'),chosen=selected(ride,rows)
 if(!chosen.length)return
 const first=platform(rows,chosen,'鳥羽/松阪',[93,94],'地上','橋上',false)
 const starts=[[211,39],[211,112]],end=[124,199]
 const routes=chosen.map(r=>[starts[r.i],[167,starts[r.i][1]],[167,199],end])
 const bridge={floor:'橋上',h:244,start:'JRホームのEV',end:'近鉄4・5番側のEV',
  title:'跨線橋を近鉄側へ渡り、4・5番ホーム側のEVで下りる',link:'地上へ下りる',
  points:routes[0],branches:routes.slice(1),corridors:routes,
  marks:[...starts.map(p=>[...p,'lift']),[...end,'lift']],
  labels:[[268,39,'JR 1番'],[271,112,'JR 2・3番'],[59,198,'近鉄4・5番',12],[90,118,'跨線橋']]}
 const p=[[254,51],[147,51],[147,113],[147,172]]
 return [first,bridge,{floor:'地上',h:205,start:'4・5番ホーム',end:exit,
  title:'4・5番ホームの近鉄改札を出て北口へ',points:p,corridors:[p],
  areas:[[28,22,280,66,'platform']],marks:[[254,51,'lift'],[147,113,'gate'],[147,172,'exit']],
  labels:[[92,51,'4・5番ホーム',12],[219,113,'近鉄改札'],[205,172,'北口']]}]
}

export function jrLiftPlans(ride,info,lift,areas,railExits){
 const name=ride?.to?.name,label=info?.origin?.name||info?.label||info?.way?.gate
 if(!lift||ride?.op!=='JR'||!name||!label||info?.estimated||info?.way?.path?.length)return
 if(/新幹線/.test((ride.name||'')+(ride.line||'')))return
 if(name==='沼津')return numazu(ride,label)
 if(name==='可児'&&label==='東西自由通路の西側')return kaniWest(ride,label)
 if(name==='伊勢市'&&label==='近鉄側（北口）')return iseshiNorth(ride,label)
 if(name==='松阪')return matsusaka(ride,label)
 if(name==='熱田'||name==='岐阜')return concourse(ride,label)
 if(Object.hasOwn(halls,name))return hallPlan(ride,label,halls[name])
 if(Object.hasOwn(direct,name))return gatePlan(ride,label,direct[name])
 if(Object.hasOwn(bridges,name))return bridgePlan(ride,label,bridges[name])
}
