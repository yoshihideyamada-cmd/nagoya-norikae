// JR東海の駅別構内図（docs/plan-jr.md）。各図の左右は元図と同じ向き。
// 階段付近の矢印は出入りの向き。降車ドアの位置を仮定していない。
// 番線を図の上から順に、同じホームを続けて記載。次に左右の方面、上下の出口。
// 階段の位置はホーム図のX。負は左から右へ、正は右から左へ階段に入る。
// 続いてホームを結ぶ通路X、改札X・Y、改札外の通路X。長さは表示用に調整。
const decks={
 多治見:['1/23/45','中津川/名古屋','南口/北口',[237,-153,-149],202,139,101,78],
 神領:['1/23','多治見/名古屋','南口/北口',[240,253],199,136,117,74],
 春日井:['1/2','名古屋/多治見','北口/南口',[-117,-104],151,204,123,267],
 大府:['1/23/4','名古屋/岡崎','東口/西口',[-118,-123,-117],186,135,59,72,'2F'],
 片浜:['1/2','静岡/沼津','北口/南口',[-135,-129],160,206,125,254],
 吉原:['21','静岡/沼津','南口/北口',[-79],115,174,163,232],
 富士:['12/34/56','静岡/沼津','北口/南口',[-107,-106,-110],182,129,79,69],
 清水:['12','静岡/沼津','西口/東口',[201],145,198,86,260],
 草薙:['1/2','沼津/静岡','南口/北口',[211,208],165,119,130,61],
 東静岡:['12','静岡/沼津','北口/南口',[-153],156,203,83,257],
 安倍川:['1/2','浜松/静岡','西口/東口',[-122,-112],151,201,123,254],
 焼津:['21','浜松/静岡','北口/南口',[238],145,203,169,252],
 西焼津:['1/2','浜松/静岡','北口/南口',[-156,-152],157,207,157,257],
 藤枝:['1/23','浜松/静岡','北口/南口',[242,-201],210,157,123,90],
 六合:['1/2','浜松/静岡','北口/南口',[-107,-102],127,179,78,242],
 島田:['12/3','浜松/静岡','北口/南口',[-150,-152],151,202,128,255],
 菊川:['32/1','浜松/静岡','北口/南口',[-140,-170],155,203,124,255],
 愛野:['12','浜松/静岡','北口/南口',[235],196,142,84,80],
 袋井:['1/23/4','浜松/静岡','秋葉口/駿遠口',[187,-124,183],170,119,80,59],
 御厨:['1/2','浜松/静岡','北口/南口',[-115,249],174,226,118,285],
 磐田:['1/23','浜松/静岡','北口/南口',[-136,-131],164,216,130,273],
 豊田町:['1/2','浜松/静岡','北口/南口',[213,220],191,139,106,81],
 天竜川:['43/21','静岡/浜松','南口/北口',[216,222],187,134,97,77],
 高塚:['1/23','浜松/豊橋','南口/北口',[-149,-145],161,210,131,266],
 舞阪:['32/1','豊橋/浜松','北口/南口',[-184,-182],206,157,83,102],
 新所原:['32/1','浜松/豊橋','南口/北口',[215,218],195,144,101,88],
 二川:['1/23','豊橋/浜松','北口/南口',[173,185],116,168,108,222],
 相見:['3/21','岡崎/豊橋','東口/西口',[-94,-86],137,191,135,260],
 岡崎:['12/34','名古屋/豊橋','東口/西口',[269,274],201,143,74,83],
 西岡崎:['2/1','名古屋/岡崎','北口/南口',[205,208],155,107,119,56],
 安城:['4/32/1','名古屋/豊橋','北口/南口',[-138,-165,-130],163,215,201,280,'3F'],
 三河安城:['4/3','名古屋/豊橋','北口（在来線）/南側（在来線）',[183,182],166,117,131,66],
 東刈谷:['1/2','名古屋/豊橋','北口/南口',[-148,-154],168,222,116,282],
 野田新町:['2/1','名古屋/岡崎','北口/南口',[139,141],106,173,130,253],
 刈谷:['12/34','名古屋/豊橋','北出口/南出口',[251,-120],185,131,95,73,'2F'],
 逢妻:['2/1','名古屋/岡崎','北口/南口',[-135,-130],153,203,113,261],
 共和:['1/23','名古屋/豊橋','東口/西口',[-152,-150],170,220,114,278],
 南大高:['3/21','名古屋/岡崎','東口/西口',[-122,-124],180,127,132,74],
 笠寺:['1/23/4','名古屋/豊橋','東口/西口',[216,215,242],187,139,95,70],
 枇杷島:['43','岐阜/名古屋','東口/西口',[225],191,137,130,77],
 稲沢:['21','岐阜/名古屋','東口/西口',[-114],149,197,102,255],
 木曽川:['21','岐阜/名古屋','東口/西口',[217],192,137,133,80],
 大垣:['5/43/21','米原/名古屋','北口/南口',[-155,209,215],177,225,142,285],
 垂井:['1/23','米原/名古屋','北口/南口',[242,-175],197,149,126,92],
 蟹江:['2/1','四日市/名古屋','北口/南口',[-168,229],191,143,100,84],
 桑名:['32/1','四日市/名古屋','西口/東口',[-141,227],191,139,140,81],
 豊川:['1/23','豊橋/飯田','西口/東口',[161,173],113,172,118,237],
 美濃太田:['43/21','岐阜/高山・多治見','北口/南口',[-101,-94],133,182,111,243,'2F'],
 鵜沼:['1/23','岐阜/美濃太田','北口/名鉄連絡通路',[207,215],184,131,112,77],
 高山:['32/1','美濃太田/飛騨古川','西口/東口',[-103,-126],147,197,139,264,'2F'],
 御殿場:['1/23','沼津/国府津','富士山口/箱根乙女口',[-108,-110],138,192,135,265,'2F'],
 富士宮:['1/23','甲府/富士','北口/南口',[220,218],191,139,110,84]
}

function bankRows(spec){
 return spec.split('/').map((s,i,all)=>({
  id:s,name:[...s].sort().join('・')+'番',y:132+(i-(all.length-1)/2)*(all.length===2?92:64)
 }))
}
function selectedRows(ride,banks){
 const nos=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)||[]
 if(!nos.length)return banks
 if(nos.some(n=>n.length!==1||!banks.some(b=>b.id.includes(n))))return []
 return banks.filter(b=>nos.some(n=>b.id.includes(n)))
}
const flat=path=>path.filter(([x,y],i)=>i===0||x!==path[i-1][0]||y!==path[i-1][1])
function trace(paths){
 const [points,...branches]=paths.map(flat)
 return {points,branches}
}
function strip(x,y,a,b,kind='paid',w=36){
 return [Math.min(x,a)-w/2,Math.min(y,b)-w/2,Math.abs(x-a)+w,Math.abs(y-b)+w,kind]
}
function exitOf(info,choices){
 const wanted=info.origin?.name||info.label||info.way?.gate
 if(!wanted)return
 const simple=s=>s.replace(/^駅の/,'').replace(/口改札口$/,'口').replace(/出口$/,'口')
 return choices.find(n=>simple(n)===simple(wanted))||choices.find(n=>
  /^[東西南北](口|側)$/.test(simple(wanted))&&simple(n).startsWith(simple(wanted)[0]))
}

// 駅ごとに表示の上下が異なるため、ホームの図では両端の方面を明示する。
// 番線不明のときだけ、階段のある全ホームを同時に示す。
function approach(banks,chosen,ends,signs,floor,to,action='上がる'){
 const [left,right]=ends.split('/')
 const areas=[],marks=[],tracks=[],paths=[]
 const labels=[[61,16,'← '+left,12],[271,16,right+' →',12]]
 const count=banks.length
 for(const [i,row] of banks.entries()){
  const y=67+79*i,x=Math.abs(signs[i])
  areas.push([11,y-27,318,54,'platform'])
  labels.push([170,y-14,row.name+'ホーム',12])
  if(i||row.id.length>1)tracks.push([[12,y-34],[328,y-34]])
  if(i<count-1||row.id.length>1)tracks.push([[12,y+34],[328,y+34]])
  if(!chosen.includes(row))continue
  paths.push([[signs[i]<0?Math.max(x-67,26):Math.min(x+67,314),y+9],[x,y+9]])
  marks.push([x,y+9,'stairs'])
 }
 const hint=chosen.length>1?'降りた番線の矢印を確認。矢印は階段に入る向きです。':'矢印は階段に入る向きです。'
 return {floor,h:116+(count-1)*79,title:to+'へ'+action,start:chosen.length===1?chosen[0].name+'ホーム':'ホーム',
  end:'階段',step:action==='上がる'?'up':'down',link:to+'へ'+action,areas,marks,labels,tracks,hint,...trace(paths)}
}

function bridgeStation(ride,info,layout,down=false){
 const [spec,ends,exits,signs,x,gx,gy,hx,floor=down?'1F':'橋上',base=down?'高架':'1F']=layout
 const banks=bankRows(spec),chosen=selectedRows(ride,banks)
 const names=exits.split('/'),exit=exitOf(info,names)
 if(!chosen.length||!exit)return
 const top=exit===names[0],left=hx<gx,endY=top?38:226
 const areas=[strip(x,Math.min(gy,banks[0].y),x,Math.max(gy,banks.at(-1).y),'paid',50),
  strip(x,gy,gx,gy),strip(gx,gy,hx,gy,'hall'),strip(hx,38,hx,226,'hall',45)]
 const marks=[[gx,gy,'gate'],[hx,endY,down&&floor==='1F'?'exit':'stairs']]
 const labels=[[gx,gy+(gy>170?-31:31),'改札口',12],[hx,13,names[0],12],[hx,251,names[1],12]]
 const paths=[]
 for(const b of banks){
  labels.push([left?275:61,b.y,b.name+'から',12])
  if(!chosen.includes(b))continue
  marks.push([x,b.y,'stairs'])
  paths.push([[x,b.y],[x,gy],[gx,gy],[hx,gy],[hx,endY]])
 }
 const turn=top===left?'右':'左'
 const final=down&&floor==='1F'
 const after={floor,h:266,start:down?'階段の下':'階段の上',end:exit,step:final?undefined:'down',
  title:'改札を出て'+turn+'へ。'+exit+(final?'へ':'の表示に沿って地上へ下りる'),
  areas,marks,labels,...trace(paths)}
 return [approach(banks,chosen,ends,signs,base,floor==='橋上'?'橋上の改札階':floor,down?'下りる':'上がる'),after]
}

// 地上改札。出入口・図の上側(-1)か下側(+1)、改札直結のホーム（無ければ空欄）。
// その先はホーム側階段のX、橋のX、改札側階段の足元X、改札X。複数橋は経路上の1本を使用。
const spans={
 中津川:['1/23','木曽福島/多治見','駅の東側',-1,'1',[0,149],122,151,215],
 恵那:['32/1','多治見/中津川','駅の南側',1,'1',[129,0],97,121,181],
 瑞浪:['32/1','多治見/中津川','駅の南側',1,'1',[-201,0],239,204,148],
 土岐市:['1/23','中津川/多治見','駅の南側',-1,'1',[0,274],239,266,169],
 東浦:['2/1','大府/武豊','駅の西側',1,'1',[-232,0],280,238,150],
 亀崎:['21','武豊/大府','駅の東側',1,'',[-227],263,236,113],
 半田:['32','武豊/大府','西側の通路',1,'',[-223],252,219,219],
 函南:['21','静岡/東京','駅の南側',1,'',[-148],186,232,283],
 原:['1/23','静岡/沼津','駅の北側',-1,'1',[0,123],92,125,194],
 由比:['1/23/4','静岡/沼津','駅の西側',-1,'1',[0,128,127],89,132,195],
 興津:['1/23','沼津/静岡','駅の南側',-1,'1',[0,-147],179,148,103],
 用宗:['32/1','浜松/静岡','駅の南東側',1,'1',[-229,0],265,238,171],
 金谷:['3/2','静岡/浜松','駅の西側',1,'2',[173,0],132,172,225,'地下'],
 新居町:['1/23','浜松/豊橋','南口改札口',-1,'1',[0,181],146,175,221],
 鷲津:['1/23','浜松/豊橋','駅の南側',-1,'1',[0,109],82,113,187],
 三河三谷:['1/2','豊橋/大垣','駅の南側',-1,'1',[0,214],167,128,80,'橋上','横'],
 幸田:['12','岡崎/豊橋','駅の東側',-1,'',[117],76,122,246],
 清洲:['12','岐阜/名古屋','駅の東側',-1,'',[-268],299,246,194],
 四日市:['21','亀山・松阪/桑名','駅の西側',-1,'',[-235],264,226,151],
 亀山:['1/23/45','加茂/名古屋・新宮','駅の北側',-1,'1',[0,145,144],110,141,201],
 新城:['32/1','豊橋/中部天竜','南側の駅前広場',1,'1',[143,0],114,143,214],
 可児:['1/2','美濃太田/多治見','東側の駅前広場',-1,'1',[0,-225],263,222,164],
 下呂:['32/1','高山/岐阜','駅の西側',1,'1',[132,0],110,131,222],
 多気:['12/34','新宮・鳥羽/亀山','駅の西側',-1,'',[-102,167],136,174,227,'橋上','横'],
 伊勢市:['1/23','鳥羽/松阪','JR側（南口）',-1,'1',[0,101],71,107,158],
 松阪:['54/3/1','亀山/伊勢市','JR側（南口）',1,'1',[-206,-219,0],246,219,129],
 津:['43/2','伊勢市/亀山','東改札',1,'2',[206,0],176,149,111],
 紀伊長島:['1/23','新宮/亀山','駅の北側',-1,'1',[0,141],110,135,188],
 尾鷲:['2/1','新宮/亀山','駅の東側',1,'1',[-194,0],228,194,114],
 熊野市:['32/1','紀伊勝浦/尾鷲','駅の東側',1,'1',[122,0],91,122,187],
 岩波:['1/2','御殿場/沼津','駅の西側',1,'2',[57,0],44,75,145],
 裾野:['12','沼津/御殿場','西口',-1,'',[-203],234,196,134],
 下土狩:['21','沼津/国府津','駅の東側',1,'',[-160],201,251,297],
 西富士宮:['21','富士/身延','駅の東側',1,'',[-122],149,121,70]
}

function spanningStation(ride,info,layout){
 const [spec,ends,exit,side,home,signs,bx,foot,gx,floor='橋上',orientation]=layout
 const banks=bankRows(spec),chosen=selectedRows(ride,banks)
 if(!chosen.length||!exitOf(info,[exit]))return
 const direct=chosen.some(b=>b.id===home)
 const remote=chosen.filter(b=>b.id!==home)
 const other=home?home+'番ホーム':'駅舎'
 const gate=exit.includes('改札')?exit:'改札口'
 const across=floor==='地下'?'地下通路':'跨線橋'
 const cards=[]
 if(remote.length){
  const lower=approach(banks,remote,ends,signs,'地上',across,floor==='地下'?'下りる':'上がる')
  if(direct){
   lower.alternative=remote.map(b=>b.name).join('、')+'ホームから'
   lower.hint=home+'番で降りたら'+across+'は使わず、下の改札口の図へ。'
  }
  const target=side<0?34:213
  const paths=[],marks=[[bx,target,'stairs']],labels=[]
  const near=bx>176?bx-76:bx+76
  labels.push([near,target,other+'へ',12])
  for(const b of remote){
   const y=home?side<0?b.y+12:b.y-12:b.y-side*33
   paths.push([[bx,y],[bx,target]])
   marks.push([bx,y,'stairs'])
   labels.push([near,y,b.name+'から',12])
  }
  // 別ホームへの途中降り口を通るときも、改札のある側まで渡り切る。
  const dest=floor==='地下'?'上がる':'下りる'
  const ys=paths.flat().map(pt=>pt[1])
  cards.push(lower,{floor,h:260,start:across,end:other+'側の階段',title:across+'を渡り、'+other+'側へ'+dest,
   link:'地上へ'+dest,marks,labels,areas:[strip(bx,Math.min(...ys),bx,Math.max(...ys),'paid',53)],...trace(paths)})
 }
 const from=remote.length?'階段':other
 const lateral=!!orientation,walkY=side<0?136:49
 const enterX=remote.length||orientation?foot:gx
 const points=[[enterX,walkY]],marks=remote.length?[[foot,walkY,'stairs']]:[]
 const areas=[[Math.max(8,Math.min(foot,gx)-62),walkY-26,Math.min(332,Math.max(foot,gx)+62)-Math.max(8,Math.min(foot,gx)-62),52,home?'platform':'paid']]
 const labels=[]
 let gateY=walkY
 if(lateral){
  const endX=gx+Math.sign(gx-foot)*40
  areas.push(strip(gx,walkY,endX,walkY,'hall',36))
  points.push([gx,walkY],[endX,walkY])
 }else{
  gateY+=side*46
  areas.push(strip(gx,walkY+side*18,gx,gateY),strip(gx,gateY,gx,gateY+side*36,'hall',44))
  points.push([gx,walkY],[gx,gateY],[gx,gateY+side*40])
 }
 if(!lateral&&home&&direct&&!remote.length){
  areas[0]=[12,walkY-26,316,52,'platform']
 }
 if(remote.length)labels.push([Math.max(53,Math.min(287,foot)),walkY-side*40,home?other:'階段',12])
 const tx=gx>170?gx-70:gx+70
 labels.push([lateral?gx:tx,lateral?walkY+side*32:gateY,gate,12])
 if(!lateral)labels.push([tx,gateY+side*40,exit===gate?'出口':exit,12])
 marks.push([gx,gateY,'gate'],[...points.at(-1),'exit'])
 const last={floor:'地上',h:190,start:from,end:exit,areas,marks,labels,points:flat(points),
  title:other+'の'+gate+'から'+(exit===gate?'外へ':exit+'へ')}
 if(direct&&remote.length)last.alternative=home+'番ホームで合流'
 cards.push(last)
 return cards
}

// 高架下・地下通路。改札へ向かう途中で合流する各階段の位置を記載。
// 図の左や右に改札のある駅は、自由通路を横切ってから上下の出口へ分かれる。
const elevated={
 勝川:['2/1','中津川/名古屋','駅の南側/駅の北側',[243,239],150,196,117,259,'中2階'],
 岐阜:['12/34/56','大垣/名古屋・美濃太田','北口/南口',[-90,-86,-76],133,195,206,259,'2F','3F'],
 蒲郡:['12/34','岡崎/豊橋','北口/南口',[247,258],211,139,118,73],
 尾張一宮:['12/34','岐阜/名古屋','東口/西口',[-118,-108],181,131,113,73],
 穂積:['21','大垣/岐阜','北口/南口',[194],195,144,156,91,'1F','築堤上'],
 春田:['2/1','四日市/名古屋','北口/南口',[186,188],155,212,134,270],
 新富士:['1/2','新大阪/東京','駅の北側/駅の南側',[217,213],177,128,157,65],
 岐阜羽島:['01/23','新大阪/東京','北口/南口',[234,238],196,144,166,89]
}

// 階段から改札へは、横通路から直角に曲がる駅と、そのまま駅舎に抜ける駅を区別。
const transverse={
 新守山:['12/34','名古屋/多治見','駅の東側',[-170,-173],'築堤上','1F',[[177,34],[177,105]],[[177,164],[177,217]],
   [[110,162,'改札口'],[99,217,'駅の東側'],[259,155,'トイレ']]],
 新蒲原:['1/2','沼津/静岡','駅の南側',[126,117],'築堤上','1F',[[97,130],[97,200]],[[97,83],[97,34]],
   [[166,82,'改札口'],[166,34,'駅の南側'],[39,32,'トイレ']]],
 大高:['21','名古屋/岡崎','駅の西側',[231],'2F','1F',[[233,72]],[[171,72],[171,131],[171,201]],
   [[105,132,'改札口'],[105,201,'駅の西側'],[119,70,'トイレ']]],
 尾頭橋:['12','名古屋/豊橋','駅の南西側',[236],'高架','1F',[[227,75]],[[169,75],[169,130],[169,191]],
   [[106,130,'改札口'],[104,191,'駅の南西側'],[271,117,'精算機']]],
 熱田:['43/21','名古屋/岡崎','駅の西側',[199,201],'1F','2F',[[121,33],[121,94]],
   [[121,147],[168,176],[263,176]],[[234,145,'改札口'],[258,205,'駅の西側へ'],[64,147,'EV']]],
 富士川:['32/1','沼津/静岡','駅の西側',[-217,-224],'1F','橋上',[[259,43],[259,94]],
   [[259,154],[177,154],[86,154],[86,205]],[[177,183,'改札口'],[86,231,'駅の西側へ'],[129,201,'トイレ']]]
}
function crossHall(ride,info,layout){
 const [spec,ends,exit,signs,floor,target,landings,hall,labels]=layout
 if(!exitOf(info,[exit]))return
 const banks=bankRows(spec),chosen=selectedRows(ride,banks)
 if(!chosen.length)return
 const up=floor==='1F',areas=[],marks=[],paths=[]
 const [gx,gy]=hall.length===2?hall[0]:hall[1]
 const text=labels.map(x=>[...x])
 for(const [i,arr] of landings.entries()){
  const [x,y]=arr
  const next=landings[i+1]||hall[0]
  areas.push(strip(x,y,...next))
  if(!chosen.includes(banks[i]))continue
  marks.push([x,y,'stairs'])
  text.push(landings.length===1?[x,y-30,banks[i].name+'から',12]:[x>173?x-67:x+67,y,banks[i].name+'から',12])
  paths.push([arr,...hall])
 }
 for(let i=1;i<hall.length;i++)areas.push(strip(...hall[i-1],...hall[i],i===1&&hall.length>2?'paid':'hall',42))
 marks.push([gx,gy,'gate'],[...hall.at(-1),up?'stairs':'exit'])
 return [approach(banks,chosen,ends,signs,floor,target,up?'上がる':'下りる'),
  {floor:target,h:245,start:'ホームの階段',end:exit,title:'改札を出て'+exit+'へ'+(up?'下りる':'進む'),
   areas,marks,labels:text,...trace(paths)}]
}

function terminal(ride,info){
 const name=ride.to.name
 if(name==='武豊'&&exitOf(info,['駅の東側'])){
  // ホーム端の車止め寄りから改札前の短い階段を下りる。トイレの階段とは別。
  return [{floor:'地上',start:'武豊線ホーム',end:'駅の東側',h:201,step:'down',
   title:'大府方面と反対の端に近い階段を下り、改札を出る',
   points:[[192,62],[107,62],[107,104],[107,139],[107,178]],
   marks:[[107,104,'stairs'],[107,139,'gate'],[107,178,'exit']],
   tracks:[[[25,29],[319,29]]],areas:[[19,39,304,44,'platform'],[65,83,76,56,'paid'],[70,139,71,55,'hall'],[230,93,70,44,'room']],
   labels:[[268,12,'大府方面 →'],[182,104,'階段'],[179,141,'改札口'],[182,177,'駅の東側'],[265,116,'トイレ']]}]
 }
 if(name==='中部天竜'&&exitOf(info,['駅の西側'])){
  return [{floor:'地上',start:'1・2番ホーム',end:'駅の西側',h:222,
   title:'ホーム中央の構内踏切を渡り、正面の改札口へ',hint:'構内踏切では現地の信号・係員の指示に従ってください。',
   points:[[169,177],[169,122],[169,70],[169,25]],
   areas:[[21,148,298,47,'platform'],[149,71,40,77,'paid'],[85,50,169,45,'paid'],[135,8,70,62,'hall']],
   tracks:[[[18,128],[149,128]],[[189,128],[321,128]],[[18,208],[321,208]]],
   labels:[[249,25,'駅の西側'],[107,71,'改札口'],[244,118,'構内踏切'],[72,170,'← 豊橋'],[265,170,'飯田 →']],
   marks:[[169,70,'gate'],[169,25,'exit']]}]
 }
 if(name==='裾野'&&exitOf(info,['東口'])){
  return [{floor:'地上',start:'1・2番ホーム',end:'東口',h:241,
   title:'構内踏切を渡り、右に曲がって東口改札口へ',hint:'構内踏切では現地の信号・係員の指示に従ってください。',
   points:[[196,49],[196,109],[196,146],[98,146],[98,182],[98,220]],
   areas:[[18,22,303,49,'platform'],[176,69,40,90,'paid'],[77,127,139,58,'paid'],[70,182,56,53,'hall']],
   tracks:[[[18,10],[321,10]],[[18,85],[176,85]],[[216,85],[321,85]]],
   labels:[[68,46,'← 沼津'],[268,46,'御殿場 →'],[260,106,'構内踏切'],[172,182,'東口改札口'],[159,220,'東口']],
   marks:[[98,182,'gate'],[98,220,'exit']]}]
 }
}

// 中央本線の3駅はホームのどちらの端へ向かうかで改札が変わる。
function central(ride,info){
 const name=ride.to.name
 const end=(info.origin?.name||info.label||info.way?.gate)?.split('・')[0]
 const main=name==='千種'
 const south=name==='大曽根'&&end==='南改札'
 const west=name==='鶴舞'&&end==='公園口'
 const lower=main&&end==='地下改札口'
 const side={千種:['地下改札口','改札口'],大曽根:['南改札','北改札'],鶴舞:['公園口','名大病院口']}[name]
 if(!side?.includes(end))return
 const left=end===side[0],floor=main?lower?'地下':'地上':'1F'
 const banks=bankRows(name==='鶴舞'?'1/2':'12'),chosen=selectedRows(ride,banks)
 if(!chosen.length)return
 const step=main&&!lower?'上がる':'下りる'
 const signs=main?[left?108:-222]:name==='大曽根'?[left?52:-247]:west?[127,146]:[-253,-262]
 const top=approach(banks,chosen,main?'多治見/名古屋':'名古屋/多治見',signs,main?'ホーム階':'高架',floor,step)
 top.title=(main===left?'多治見':'名古屋')+'寄りの「'+end+'」の階段を'+step
 if(name==='鶴舞'){
  const x=west?148:238,gx=west?79:165,gy=120
  const marks=[[gx,gy,'gate']]
  const paths=[]
  const labels=[[gx,86,end,12],[x+53,55,'1番から'],[x+53,185,'2番から']]
  for(const b of chosen){
   const y=b.id==='1'?55:185
   paths.push([[x,y],[x,gy],[gx,gy],[gx-48,gy]])
   marks.push([x,y,'stairs'])
  }
  return [top,{floor,h:231,start:'階段',end,title:west?'公園口改札を出る。地下鉄もこちら':'名大病院口の改札を出る',
   areas:[strip(x,55,x,185,'paid',49),strip(x,gy,gx,gy),strip(gx,gy,gx-48,gy,'hall')],
   marks,labels,...trace(paths)}]
 }
 let points,labels,title
 if(main&&lower){
  points=[[61,76],[180,76],[238,76],[238,161]]
  labels=[[170,40,'地下改札口'],[142,157,'地下鉄 東山線へ']]
  title='地下改札口を出て、東山線の連絡通路へ'
 }else if(main){
  points=[[130,156],[196,156],[196,94],[196,37]]
  labels=[[116,94,'改札口'],[255,37,'駅前へ']]
  title='階段を上がり、地上の改札口へ'
 }else if(south){
  points=[[115,159],[115,89],[182,89],[247,89]]
  labels=[[182,44,'南改札'],[247,133,'出口']]
  title='通路の先を右へ。南改札から外へ'
 }else{
  points=[[82,146],[136,146],[136,92],[227,92],[288,92]]
  labels=[[225,52,'北改札'],[248,150,'地下鉄・市バスへ']]
  title='北改札の表示へ。地下鉄とバス乗り場は改札の先'
 }
 const areas=points.slice(1).map(([x,y],i)=>strip(...points[i],x,y,i>=points.length-2?'hall':'paid',48))
 return [top,{floor,h:204,start:'階段',end,title,areas,points,labels,
  marks:[[...points[0],'stairs'],[...points.at(-2),'gate'],[...points.at(-1),'exit']]}]
}

// 他社・新幹線ホームに同じ階段を割り当てない。
function lineSpecific(ride){
 const line=ride.name||ride.line||''
 const rapid=/新幹線/.test(line)
 switch(ride.to.name){
  case '静岡': return rapid?['5/6','新大阪/東京','北口/南口',[218,219],183,128,186,63]
    :['12/34','浜松/沼津','北口/南口',[213,220],176,120,193,64]
  case '浜松': return rapid?['5/6','新大阪/東京','北口/南口',[226,233],185,126,189,66]
    :['12/34','豊橋/静岡','北口/南口',[230,197],190,129,178,70]
  case '豊橋':
   if(rapid||/飯田/.test(line))return
   return ['4/56/78','名古屋/浜松','東口/西口',[-174,211,-171],191,139,107,79,'2F']
 }
}

export function jrPlans(ride,info,lift,areas,rail){
 if(ride?.op!=='JR'||!ride.to?.name||!info||info.way?.path?.length)return
 if(ride.to.name==='朝日')return asahi(ride,info,lift)
 if(ride.to.name==='新居町'&&(info.label||info.way?.gate)==='北口改札口')return araimachiNorth(ride,info,lift)
 if(lift||info.board?.liftNote)return
 const name=ride.to.name
 if(name==='三河安城'&&/新幹線/.test(ride.name||ride.line))return
 if(Object.hasOwn(decks,name))return bridgeStation(ride,info,decks[name])
 if(Object.hasOwn(spans,name))return spanningStation(ride,info,spans[name])||terminal(ride,info)
 if(Object.hasOwn(transverse,name))return crossHall(ride,info,transverse[name])
 if(Object.hasOwn(elevated,name))return bridgeStation(ride,info,elevated[name],true)
 const special=lineSpecific(ride)
 if(special)return bridgeStation(ride,info,special,name!=='豊橋')
 return terminal(ride,info)||central(ride,info)||ground(ride,info)||otherJunction(ride,info)
}

// 地上駅。ホームの両端の方面、開口部の位置（左端0、右端1）、線路を図の
// どちら側へ離れるか。0は出口側の端までの案内で、その先の曲がりは描かない。
// 参考資料は docs/plan-jr.md。地物の位置 © OpenStreetMap contributors, ODbL。
const atGrade={
 柿平:['三河槙原/三河川合',0,0,'駅の北側'],
 九鬼:['三木里/大曽根浦',1,1,'駅の東側','構内踏切','駅舎'],
 三木里:['賀田/九鬼',1,0,'駅の南側','','駅舎'],
 賀田:['三木里/二木島',.14,0,'駅の北側','構内踏切','駅舎'],
 二木島:['新鹿/賀田',1,0,'駅の西側','','駅舎'],
 波田須:['大泊/新鹿',1,0,'駅の北側','','待合所'],
 芝川:['稲子/沼久保',0,-1,'駅の東側','構内踏切','駅舎'],
 伊勢八知:['比津/伊勢鎌倉',0,0,'駅の西側','','駅舎'],
 佐久間:['中部天竜/相月',.41,-1,'駅の北側','','図書館のある駅舎'],
 鳥羽:['松下/終端',1,1,'駅の南側','','JR改札口'],
 山田上口:['宮川/伊勢市',.56,1,'駅の南側','','待合所'],
 東新町:['新城/茶臼山',0,0,'駅の南側','','改札機'],
 伊勢奥津:['終端/比津',0,0,'駅の南側','','駅舎'],
 東成岩:['武豊/半田',0,-1,'駅の西側','構内踏切','改札口'],
 南四日市:['河原田/四日市',0,-1,'駅の西側','構内踏切','駅舎'],
 三河川合:['柿平/池場',1,1,'駅の東側','構内踏切','駅舎'],
 浦川:['上市場/早瀬',1,1,'駅の東側','構内踏切'],
 足柄:['駿河小山/御殿場',0,1,'駅の西側','構内踏切'],
 水窪:['向市場/大嵐',1,-1,'駅の西側','構内踏切'],
 城西:['相月/向市場',1,-1,'駅の北側'],
 相月:['佐久間/城西',.46,-1,'駅の西側'],
 根本:['姫/小泉',.25,1,'駅の西側','','改札機'],
 角川:['坂上/飛騨細江',.61,-1,'駅の東側','','駅舎'],
 一志:['井関/伊勢八太',.79,-1,'駅の北側'],
 稲子:['十島/芝川',.35,1,'駅の西側','','待合所'],
 上市場:['出馬/浦川',1,0,'駅の東側'],
 美濃赤坂:['終端/荒尾',0,0,'駅の西側','','駅舎'],
 江島:['長山/東上',1,0,'東側の道路'],
 阿田和:['紀伊井田/紀伊市木',1,0,'駅の東側','構内踏切'],
 三河槙原:['湯谷温泉/柿平',0,0,'駅の北側','構内踏切'],
 東栄:['池場/出馬',0,0,'駅の北側','構内踏切'],
 大嵐:['小和田/水窪',0,0,'駅の西側','構内踏切'],
 新鹿:['波田須/二木島',0,0,'駅の東側','構内踏切'],
 鵜殿:['新宮/紀伊井田',0,0,'駅の東側','構内踏切'],
 大泊:['熊野市/波田須',1,0,'駅の南側'],
 大岡:['沼津/下土狩',0,0,'駅の西側','','駅舎'],
 荒尾:['美濃赤坂/大垣',0,0,'踏切付近'],
 小和田:['大嵐/中井侍',0,0,'駅の北側','','駅舎'],
 向市場:['城西/水窪',.13,0,'駅の東側'],
 尾張森岡:['大府/緒川',0,0,'北側の踏切付近','','改札機'],
 鳥居:['大海/長篠城',1,0,'踏切付近'],
 早瀬:['浦川/下川合',1,0,'踏切の南側'],
 下切:['可児/姫',1,0,'踏切付近'],
 美濃川合:['美濃太田/可児',0,0,'北側の踏切付近'],
 五十鈴ヶ丘:['伊勢市/二見浦',0,0,'西側の踏切付近'],
 上ノ庄:['権現前/松阪',0,0,'北側の踏切付近'],
 伊勢大井:['伊勢川口/井関',1,0,'踏切付近'],
 関ノ宮:['家城/伊勢川口',1,0,'踏切付近']
}

function ground(ride,info){
 const layout=atGrade[ride.to.name]
 if(!Array.isArray(layout))return
 const [ends,f,side,exit,crossing,via]=layout
 if(!exitOf(info,[exit]))return
 const [left,right]=ends.split('/'),ahead=f>.5
 const toward=ahead?right:left
 const where=f>.4&&f<.6?'ホーム中央':toward==='終端'?'線路の終端側':toward+'寄り'
 const title=where+'から'+(crossing?'構内踏切を渡り、':'')+(via?via+(via==='待合所'?'の脇を通って':'を通って'):'')+exit+'へ'
 const hint=crossing?'構内踏切では信号・係員の指示に従ってください。':''
 const axis=y=>[[62,y,'← '+left,12],[278,y,right+' →',12]]
 const x=Math.round(44+252*f)
 if(side===0){
  // 端から先の通路形状を確定できない駅。構内踏切と駅外の踏切は区別。
  const markerX=ahead?266:74
  return [{floor:'地上',h:150,start:'ホーム',end:where,title,hint,points:[[170,71],[x,71]],
   areas:[[14,46,312,50,'platform']],marks:[],
   labels:[...axis(19),[markerX,123,(crossing||via||exit)+'へ',12]]}]
 }
 const y=side>0?67:184,other=y-side*33,last=y+side*155
 const points=[[x,y]],marks=[[x,last,'exit']],areas=[[22,y-24,296,48,'platform'],
  strip(x,y+side*18,x,last,'hall',34)]
 const labels=axis(y-side*52),tx=x>170?x-83:x+83
 const tracks=[[[14,other],[326,other]]]
 if(f===0||f===1)points.unshift([170,y])
 if(crossing){
  const cy=y+side*49
  areas.push([x-18,cy-14,36,28,'paid'])
  tracks.push([[12,cy],[x-18,cy]],[[x+18,cy],[328,cy]])
  if(ride.to.name==='芝川')tracks.push([[12,cy-14],[x-18,cy-14]],[[x+18,cy-14],[328,cy-14]])
  labels.push([tx,cy+side*24,crossing,12])
  points.push([x,cy])
 }
 if(via){
  const mid=y+side*106
  points.push([x,mid])
  if(via.includes('改札'))marks.push([x,mid,'gate'])
  else areas.push([x-30,mid-20,60,40,'paid'])
  labels.push([tx,mid,via,12])
 }
 labels.push([tx,last,exit,12])
 points.push([x,last])
 return [{floor:'地上',h:251,start:'ホーム',end:exit,title,hint,points,marks,areas,labels,tracks}]
}

// 改札が跨線橋・地下道の両端に分かれる駅。出口選択で通路自体が変わる場合もある。
function otherJunction(ride,info){
 const name=ride.to.name
 const exit=exitOf(info,['北口','南口']),north=exit==='北口'
 const rapid=/新幹線/.test(ride.name||ride.line)
 if(name==='名古屋'&&!rapid)return centralConcourse(ride,info)
 if(name==='熱海'&&!rapid){
  return crossHall(ride,info,['54/32/1','静岡・伊東/東京','駅前広場側',[-126,-122,-103],
   'ホーム階','1F',[[168,27],[168,74],[168,120]],[[168,144],[168,176],[168,219]],
   [[105,176,'改札口'],[91,219,'駅前広場側'],[252,169,'きっぷ売場']]])
 }
 if(name==='西岐阜'){
  const dest=exitOf(info,['駅の北側','南口'])
  const banks=bankRows('21'),chosen=selectedRows(ride,banks)
  if(!dest||!chosen.length)return
  const y=dest==='南口'?219:36
  return [approach(banks,chosen,'大垣/岐阜',[235],'1F','橋上の改札階'),
   {floor:'橋上',h:252,start:'階段の上',end:dest,
    title:'改札を出て右へ。通路の先で'+(y===219?'左の南口':'右の北口')+'へ下りる',
    points:[[246,78],[170,78],[170,119],[170,160],[84,160],[84,y]],
    areas:[[129,53,140,65,'paid'],[62,119,148,63,'hall'],[62,16,44,220,'hall']],
    marks:[[246,78,'stairs'],[170,119,'gate'],[84,y,'stairs']],
    labels:[[84,10,'北口'],[84,240,'南口'],[238,119,'改札口']]}]
 }
 if(name==='八田'||name==='緒川'){
  const hatta=name==='八田'
  const out=exitOf(info,hatta?['駅の南側','駅の北側']:['東口','駅の西側'])
  if(!out)return
  // 跨線方向と違って改札はホームと並行。改札を出た位置までを表示。
  const x=hatta?223:118,gx=hatta?124:223,gy=hatta?156:166,endX=hatta?64:273
  const cards=crossHall(ride,info,[hatta?'1/23':'2/1',hatta?'名古屋/四日市':'大府/武豊',out,
   hatta?[227,232]:[155,154],'高架','1F',[[x,39],[x,94]],[[x,gy],[gx,gy],[endX,gy]],
   [[gx,gy-31,'改札口'],[endX,gy+36,'改札の外'],[x,gy+36,hatta?'トイレ':'精算機']]])
  if(!cards)return
  const card=cards.at(-1)
  card.end='改札の外'
  card.title='改札口を出る。外へは'+out+'へ'
  return cards
 }
 if(!exit)return
 if(name==='沼津'){
  const cards=spanningStation(ride,info,['65/43/21','静岡/熱海',exit,north?-1:1,'',
   [116,111,103],78,north?125:95,north?192:158,'橋上',north?'横':undefined])
  if(cards)cards[0].title='静岡寄りの西側の跨線橋へ上がる'
  return cards
 }
 if(name==='三島'&&!rapid){
  return spanningStation(ride,info,['43/21','静岡/熱海',exit,north?-1:1,'',
   [238,243],201,north?213:184,north?164:271,'地下','横'])
 }
 if(name==='掛川'&&!rapid){
  return spanningStation(ride,info,north?
   ['32/1','静岡/浜松',exit,1,'1',[-114,0],142,115,115]:
   ['32/1','静岡/浜松',exit,-1,'',[211,209],192,167,167,'地下'])
 }
}

// 在来線の連絡通路。改札へ分岐する手前で各ホームの階段が直接つながる駅のみ。
// 名古屋の10番以上は1桁ずつ分けず、中央通路で使う番線の組をそのまま参照。
const nagoyaBanks=[[1,2],[3,4],[5,6],[7,8],[10,11],[12,13]]
function interchangeLayout(name,ride,next){
 if(name==='名古屋')return {
  banks:nagoyaBanks.map((nos,i)=>({name:nos.join('・')+'番',id:nos,y:47+i*46})),
  ends:'岐阜/豊橋',signs:nagoyaBanks.map(()=>204),base:'高架',floor:'1F',x:235,down:true
 }
 const cross=transverse[name]
 if(Array.isArray(cross)){
  const [spec,ends,,signs,base,floor,landings]=cross
  return {banks:bankRows(spec).map((row,i)=>({...row,y:landings[i][1]})),
   ends,signs,base,floor,x:landings[0][0],down:base!=='1F'}
 }
 const high=Object.hasOwn(elevated,name)
 let layout=high?elevated[name]:decks[name]
 if(!layout&&['静岡','浜松','豊橋'].includes(name)){
  layout=lineSpecific(ride)
  if(!lineSpecific({...next,to:next.from}))return
 }
 if(!Array.isArray(layout)||['新富士','岐阜羽島'].includes(name))return
 const [spec,ends,,signs,x,,,,floor=high?'1F':'橋上',base=high?'高架':'1F']=layout
 return {banks:bankRows(spec),ends,signs,base,floor,x,down:high}
}
function matchPlatform(banks,value){
 const text=String(value??'').normalize('NFKC').trim()
 if(!text)return {label:'番線を確認'}
 const m=/^(\d+(?:・\d+)*)(?:番(?:線|ホーム|のりば)?)?$/.exec(text)
 if(!m)return
 const numbers=m[1].split('・').map(Number)
 const rows=numbers.map(n=>banks.find(b=>[...b.id].map(Number).includes(n)))
 if(rows.includes(undefined))return
 return {bank:rows.every(row=>row===rows[0])?rows[0]:undefined,label:m[1]+'番ホーム'}
}

export function jrInterchange(ride,next,lift){
 const name=ride?.to?.name
 if(!name||ride.op!=='JR'||next?.op!=='JR'||next.from?.name!==name||lift)return
 if([ride,next].some(r=>/新幹線/.test((r.name||'')+(r.line||''))))return
 const layout=interchangeLayout(name,ride,next)
 if(!layout)return
 const {banks,ends,signs,base,floor,x,down}=layout
 const a=matchPlatform(banks,ride.arrivalPlatform),b=matchPlatform(banks,next.boardingPlatform)
 if(!a||!b)return
 const start=a.label,end=b.label
 const passage=name==='名古屋'?'中央通路':'改札内の連絡通路'
 const action=down?'下りる':'上がる',back=down?'上がる':'下りる'
 // 同じ島では線路をまたぐ矢印を描かず、対象ホームの見出しを指す。
 if(a.bank&&a.bank===b.bank){
  const p=approach(banks,banks,ends,signs,base,floor,action)
  const y=53+79*banks.indexOf(b.bank)
  return [{floor:base,h:p.h,start,end,areas:p.areas,tracks:p.tracks,labels:p.labels,
   orientation:true,points:[[52,y],[110,y]],marks:[],
   title:'同じホームで乗り換え。階段は使いません',hint:'電光掲示板で次の列車と番線を確認してください。'}]
 }
 if(banks.length<2)return
 const y0=banks[0].y,y1=banks.at(-1).y
 const areas=[strip(x,y0,x,y1,'paid',44)]
 const marks=banks.map(row=>[x,row.y,'stairs',row===a.bank?(down?'down':'up'):(down?'up':'down')])
 const labels=banks.map(row=>[x>170?x-78:x+78,row.y,row.name+'ホーム',12])
 const h=Math.max(196,y1+52)
 if(!a.bank||!b.bank){
  // 未指定の階段は選択しない。黒いポインタは通路名を示すだけ。
  labels.push([170,h-15,passage,13])
  return [{floor,h,start:a.bank?start:'降車ホーム',end:b.bank?end:'乗車ホーム',areas,marks,labels,
   orientation:true,points:[[40,h-15],[94,h-15]],title:'改札内の階段とホームの配置',
   hint:'掲示板で'+(!a.bank&&!b.bank?'降車・乗車の番線':!a.bank?'降りた番線':'次の列車の番線')+
    'を確認。同じホームなら階段は使いません。'}]
 }
 const first=approach(banks,[a.bank],ends,signs,base,passage,action)
 first.start=start
 first.title=passage+'への階段を'+action
 const stair=b.bank.name+'ホームの階段'
 const hall={floor,h,start:passage,end:stair,areas,marks,labels,link:base+'へ'+back,
  title:'改札を出ずに'+stair+'へ進み、'+back,points:[[x,a.bank.y],[x,b.bank.y]]}
 const last=approach(banks,[b.bank],ends,signs,base,passage,action)
 // 目的ホームに着いた階段の位置のみ示す。列車の停車位置は推測しない。
 const [sx,sy]=last.points.at(-1)
 return [first,hall,{floor:base,h:last.h,start:'階段',end,areas:last.areas,tracks:last.tracks,
  labels:last.labels,marks:[[sx,sy,'stairs',down?'up':'down']],orientation:true,points:last.points,
  title:end+'で次の列車を待つ',hint:'階段を出たら頭上の番線表示を確認してください。'}]
}

// JR名古屋駅の在来線。中央北口や桜通口改札を経由せず、中央通路から中央口に出る。
function centralConcourse(ride,info){
 const exit=exitOf(info,['桜通口','太閤通口'])
 if(!exit)return
 const east=exit==='桜通口',y=east?31:314
 const banks=nagoyaBanks
 const numbers=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)||[]
 if(numbers.some(n=>!banks.flat().includes(n)))return
 const paths=[],areas=[strip(85,31,85,314,'hall',53),strip(235,43,235,285,'paid',50),
   strip(235,133,164,133),strip(164,133,85,133,'hall')]
 const marks=[[85,y,'exit'],[164,133,'gate']]
 const labels=[[85,10,'桜通口'],[85,340,'太閤通口'],[164,105,'中央口'],
  [147,197,'中央'],[147,216,'コンコース'],[229,315,'中央通路']]
 const topAreas=[],topMarks=[],topPaths=[],topLabels=[[62,16,'← 岐阜方面',12],[276,16,'豊橋方面 →',12]]
 for(const [i,bank] of banks.entries()){
  const yp=i*51+55,baseY=i*46+47,label=bank.join('・')+'番'
  topLabels.push([76,yp,label])
  topAreas.push([15,yp-20,310,40,'platform'])
  labels.push([293,baseY,label,12])
  if(numbers.length&&!numbers.some(n=>bank.includes(n)))continue
  topMarks.push([204,yp,'stairs'])
  topPaths.push([[275,yp],[204,yp]])
  paths.push([[235,baseY],[235,133],[164,133],[85,133],[85,y]])
  marks.push([235,baseY,'stairs'])
 }
 return [{floor:'高架',h:354,start:'在来線ホーム',end:'中央通路の階段',step:'down',link:'1Fへ下りる',
   title:'中央通路の表示を探して階段を下りる',hint:'中央北口へ向かう北通路とは別です。',
   areas:topAreas,marks:topMarks,labels:topLabels,...trace(topPaths)},
  {floor:'1F',h:356,start:'中央通路',end:exit,title:'中央口改札を出て'+(east?'右':'左')+'へ。'+exit+'へ進む',
   areas,marks,labels,...trace(paths)}]
}

// © OpenStreetMap contributors（ODbL）。駅の線路方向を横にした座標系で測った
// 階段の進行方向と長さ、線路を横断する向きと長さ、反対側の階段（概算m）。
// 正は図の右・下、負は左・上。最後に通路の way ID。駅舎内の移動は含まない。
const passages={
 乙川:[-11.3,-13,11.6,'2番ホーム','1番ホーム',886364843],
 永和:[13.2,17.1,-13,'2番ホーム','1番ホーム',1173981629],
 弥富:[8.5,16.3,-9.2,'2番ホーム','1番ホーム',706061882],
 関:[-9,-17.3,-9,'加茂方面','駅舎側',797575988],
 加太:[8.9,11.3,-8.9,'亀山方面','駅舎側',798392246],
 佐那具:[9.6,15.9,-9.2,'亀山方面','駅舎側',799529495],
 島ヶ原:[11.3,16.4,-11.6,'亀山方面','駅舎側',799529541],
 小坂井:[-10.9,12.3,10.7,'2番ホーム','1番ホーム',208366056],
 牛久保:[12.8,-11.5,-12.8,'2番ホーム','1番ホーム',523754202],
 三河一宮:[6.8,10.3,6.8,'2番ホーム','1番ホーム',479862948],
 小泉:[10.1,12,10.8,'2番ホーム','1番ホーム',885868112],
 長森:[-10.8,11.9,-11.5,'2番ホーム','1番ホーム',1417137783],
 下庄:[10.7,12.7,-10.9,'2番ホーム','1番ホーム',1435653752],
 滝原:[10.9,13.8,-10.4,'反対ホーム','駅舎側',687886707],
 宇佐美:[14.5,-13.5,-14.1,'2番ホーム','東口側',1490028233],
 二見浦:[-7.2,-10.3,-4.2,'ホーム','駅舎側',1375607566]
}
function crossingHall(name,layout,back){
 const [inward,span,outward,from,to]=layout
 const up=name==='二見浦'
 const a=back?-outward:inward,b=back?-span:span,c=back?-inward:outward
 const start=back?to:from,end=back?from:to
 const turn=(p,q)=>p*q>0?'右':'左'
 const y1=b>0?55:195,y2=250-y1
 const x=a*c>0?170:a>0?215:125
 const project=v=>Math.sign(v)*Math.round(Math.max(54,Math.min(104,140*Math.abs(v/b))))
 const sx=x-project(a),ex=x+project(c)
 const action=up?'上がる':'下りる'
 const points=[[sx,y1],[x,y1],[x,y2],[ex,y2]]
 return {floor:up?'地下':'橋上',h:250,start,end,points,
  title:'階段を'+(up?'下りて':'上がって')+turn(a,b)+'へ。突き当たりを'+turn(-b,c)+'へ',
  step:up?'up':'down',link:end+'へ'+action,
  areas:[strip(sx,y1,x,y1),strip(x,y1,x,y2,'paid',44),strip(x,y2,ex,y2)],
  marks:[[sx,y1,'walk'],[ex,y2,'stairs']],
  labels:[[sx,y1+(b>0?-35:35),start+'から',12],[ex,y2+(b>0?35:-35),end+'へ',12],
   [x>=170?x-83:x+83,125,up?'地下道':'跨線橋']]}
}

// 367730799。3・4番の階段からは、2番への分岐を通り過ぎる。
function nishiKozakai(ride){
 const banks=bankRows('2/34'),chosen=selectedRows(ride,banks)
 if(!chosen.length)return
 const paths=[],marks=[[70,42,'stairs']]
 for(const row of chosen){
  const y=row.id==='2'?134:232
  paths.push([[255,y],[168,y],[168,42],[70,42]])
  marks.push([255,y,'walk'])
 }
 return {floor:'橋上',h:283,start:chosen.length===1?chosen[0].name+'ホーム':'ホーム',end:'駅舎側',step:'down',
  title:'階段を上がって右へ。橋の端を左へ進み、駅舎へ下りる',
  link:'駅舎側へ下りる',marks,
  areas:[strip(70,42,168,42),strip(168,42,168,232,'paid',44),strip(168,134,255,134),strip(168,232,255,232)],
  labels:[[70,81,'駅舎へ'],[255,99,'2番から'],[257,266,'3・4番から'],[87,171,'跨線橋']],
  ...trace(paths)}
}

// 798995532・798995533。駅舎の階段から南北自由通路の中ほどに出る。
function shindo(south){
 const y=south?226:42,x=south?68:84
 return {floor:'橋上',h:268,start:'駅舎',end:south?'南口':'駅の北側',step:'down',link:'地上へ下りる',
  title:'自由通路に出たら'+(south?'右の南口':'左の北側')+'へ。端の階段を下りる',
  points:[[83,149],[193,149],[193,y],[x,y]],
  areas:[strip(84,42,193,42,'hall'),strip(193,42,193,226,'hall',44),strip(68,226,193,226,'hall'),strip(83,149,193,149,'hall')],
  marks:[[83,149,'walk'],[x,y,'stairs']],
  labels:[[84,79,'北側へ'],[83,114,'駅舎から'],[68,191,'南口へ'],[263,149,'自由通路']]}
}

// 他の階・直結ホーム・階段を避ける設定は既存の図を保持。飛騨古川の
// 38093571は両ホーム外の跨線橋であり、改札内の橋として案内しない。
export function jrCrossings(cards,ride,info,lift){
 if(ride?.op!=='JR'||lift||info?.board?.liftNote||!cards?.length)return cards
 const name=ride.to?.name,layout=passages[name]
 if(!Array.isArray(layout)&&name!=='西小坂井'&&name!=='新堂')return cards
 const kind=name==='新堂'?'自由通路':name==='二見浦'?'地下道':'跨線橋'
 const floor=kind==='地下道'?'地下':'橋上'
 const label=info?.origin?.name||info?.label
 if(name==='新堂'&&!['駅の北側','南口'].includes(label))return cards
 if(name==='長森'&&!['駅の南側','北口'].includes(label))return cards
 return cards.map(p=>{
  if(!p.sequence||p.floor!==floor||!p.labels?.some(l=>l[2]===kind))return p
  if(name==='西小坂井')return nishiKozakai(ride)||p
  if(name==='新堂')return shindo(label==='南口')
  return crossingHall(name,layout,name==='長森'&&label==='北口')
 })
}

// 朝日はホーム同士が改札内でつながっていない。階段下が徒歩経路の起点。
function asahi(ride,info,lift){
 const east=info.label==='東側の階段下'
 if(!east&&info.label!=='西側の階段下')return
 const n=east?1:2,side=east?'東側':'西側',start=n+'番ホーム'
 if(ride.arrivalPlatform&&Number(String(ride.arrivalPlatform).normalize('NFKC').match(/\d+/)?.[0])!==n)return
 const y=east?57:142,outer=east?20:179
 return [{floor:'ホーム階',start,end:'出口階段',h:203,link:'階段で地上へ下りる',
  title:start+'のIC改札機を通って'+side+'の階段へ',
  hint:'反対ホームへは地上の線路下の道を通ります。',
  caution:lift?'出口は階段です。段差を避ける場合は駅に確認してください。':'',
  areas:[[40,35,290,43,'platform'],[10,120,290,43,'platform'],[143,10,52,29,'hall'],[95,161,52,29,'hall']],
  tracks:[[[12,92],[328,92]],[[12,107],[328,107]]],
  labels:[[43,15,'← 桑名'],[281,182,'富田 →'],[254,57,'1番・亀山方面'],[223,142,'2番・名古屋方面'],[east?105:70,y+(east?-31:33),'IC改札',12],[east?224:181,outer,side+'出口',12]],
  points:[[east?60:34,y],[east?169:121,y],[east?169:121,outer]],
  marks:[[east?169:121,y,'gate'],[east?169:121,outer,'stairs','down']]},
  {floor:'地上',h:132,start:'出口階段',end:info.label,title:side+'の道に出る',
   areas:[[10,66,320,57,'outside'],[139,7,62,62,'hall']],
   points:[[170,27],[170,94]],marks:[[170,27,'stairs','down'],[170,94,'exit']],
   labels:[[85,27,start+'から'],[245,94,info.label]]}]
}

// 新居町の臨時北口。JR東海図の浜松側を左、北側を下にそろえる。
function araimachiNorth(ride,info,lift){
 if((info.label||info.way?.gate)!=='北口改札口')return
 const nums=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)?.map(Number)||[]
 if(nums.some(n=>n<1||n>3))return
 const one=!nums.length||nums.includes(1),two=!nums.length||nums.some(n=>n>1)
 const kind=lift?'lift':'stairs',device=lift?'EV':'階段'
 const xs=lift?[193,129]:[193,193],pts=lift?[[[193,44],[162,44],[162,180],[220,180]],[[129,117],[162,117],[162,180],[220,180]]]:
  [[[193,44],[162,44],[162,180],[117,213]],[[193,117],[162,117],[162,180],[117,213]]]
 const marks=[],routes=[]
 for(const i of [0,1])if(i?two:one){
  marks.push([xs[i],i?117:44,kind])
  routes.push(pts[i])
 }
 const x=lift?220:117
 return [{floor:'ホーム階',start:one&&two?'降車ホーム':one?'1番ホーム':'2・3番ホーム',end:'跨線橋の'+device,
  title:'「北口」の表示を確認して跨線橋へ',caution:'北口は臨時改札です。閉鎖時は南口を選んでください。',
  h:179,areas:[[11,24,318,40,'platform'],[11,97,318,40,'platform']],
  tracks:[74,87,148].map(y=>[[8,y],[332,y]]),
  labels:[[52,12,'← 浜松',12],[281,12,'豊橋 →',12],[63,44,'1番'],[63,117,'2・3番'],[258,162,'北口側 ↓',12]],
  equipmentPointers:true,orientation:true,marks,points:[[marks[0][0]+48,marks[0][1]],marks[0].slice(0,2)],link:device+'で跨線橋に上がる'},
  {floor:'橋上',start:device+'の上',end:'北口側の'+device,h:244,
   title:'南口と反対の北口側へ。突き当たりで'+(lift?'左のEVへ':'右の階段へ'),
   areas:[[144,19,36,175,'paid'],[103,164,139,34,'paid']],
   corridors:routes,points:routes[0],branches:routes.slice(1),marks:[...marks,[...routes[0].at(-1),kind,'down']],
   labels:[[72,44,'1番から'],[261,117,'2・3番から'],[70,172,'北口側'],[263,219,device+'で下へ',12]],
   link:device+'で北口へ下りる'},
  {floor:'地上',start:device+'の下',end:'北口',title:'臨時改札を出て北口へ',
   h:167,areas:[[39,9,219,80,'paid'],[39,89,219,67,'hall']],
   points:[[x,37],[85,37],[85,90],[85,134]],marks:[[x,37,kind,'down'],[85,90,'gate'],[85,134,'exit']],
   labels:[[201,90,'北口改札口'],[164,134,'北口']]}]
}
