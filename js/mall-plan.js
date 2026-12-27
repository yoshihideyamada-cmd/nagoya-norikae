// 伏見地下街の案内図に合わせて、改札を出た人の正面（東）を上にする。
// 通路と階段の位置関係は OSM way/231343335 と各出口の接続路に基づく。
// 店の並びは https://fushimi-underground-mall.nagoya/floor/ を参照。
// 階段と分岐を見分けられるように幅を広げた略図。駅の数字出口とは別。
const aisle=220
const gate=[aisle,385]
const branches={
 A:{y:322,landing:345,title:'左手の最初の階段がA出口',hint:'伊神切手社を過ぎたら左へ。'},
 B:{y:277,landing:254,title:'A出口を過ぎて、次のB出口を左へ',hint:'ハンサムバーガーの先、伏見珈琲館の手前です。'},
 C:{y:175,landing:175,title:'丸八ドラッグの先で、C出口を左へ',hint:'セビアンの手前です。店の先はD出口です。'},
 D:{y:123,landing:123,title:'C出口を通り過ぎ、D出口を左へ',hint:'セビアンを過ぎたところです。'},
 E:{y:53,landing:30,title:'地下街の突き当たりがE出口',hint:'D出口を過ぎて、GORDO CAFEの先まで直進します。'}
}

export function fushimiMallPlan(way,nodes){
 if(way?.gate!=='東改札口')return
 const mall=way.exit?.mall
 if(mall&&mall!=='伏見地下街')return
 const center=way.center===true
 const ref=mall==='伏見地下街'&&way.exit.ref
 if(!center&&!(typeof ref==='string'&&Object.hasOwn(branches,ref)))return
 const areas=[
  [190,364,60,41,'paid'],[198,42,44,343,'hall'],
  [54,70,141,36,'room'],[54,137,141,24,'room'],
  [54,190,141,31,'room'],[127,224,68,38,'room'],
  [54,291,141,18,'room'],[127,337,68,32,'room']
 ]
 const marks=[[...gate,'gate']]
 const labels=[
  [291,22,'↑ 東・栄方面',12],[165,22,'← 北',12],
  [125,88,'GORDO CAFE',13],[125,149,'セビアン',13],
  [125,206,'丸八ドラッグ',13],[161,243,'伏見珈琲館',12],
  [125,300,'ハンサムバーガー',13],[161,353,'伊神切手社',12],
  [143,386,'東改札口',15],[290,386,'伏見駅',13]
 ]
 const points=[gate]
 for(const [letter,{y,landing}] of Object.entries(branches)){
  const selected=!center&&letter===ref
  areas.push([101,y-11,105,22,'hall'],[101,Math.min(y,landing)-11,24,Math.abs(landing-y)+22,'hall'],
   [13,landing-14,73,28,selected?'#ffd324':'#fff'])
  marks.push([113,landing,'stairs'])
  labels.push([49,landing,letter+'出口',selected?16:14,selected?'#101e29':'#42566b'])
  if(selected){
   points.push([aisle,y],[113,y])
   if(y!==landing)points.push([113,landing])
   labels.push([288,y,letter==='E'?'突き当たり':'ここを左',14,'#005fbf'])
  }
 }
 if(center){
  points.push([aisle,210])
  labels.push([289,210,'地下街中央',14,'#005fbf'])
 }
 return {floor:'B1',start:'東改札口',end:center?'伏見地下街中央':'伏見地下街 '+ref+'出口',
  title:center?'東改札口を出てまっすぐ、C出口の手前へ':branches[ref].title,
  hint:center?'左に店が並びます。丸八ドラッグの付近が地下街の中央です。':branches[ref].hint,
  h:410,points,areas,marks,labels}
}

// 北を上にして、通る横通路だけを表示。階段と文字が重ならないよう通路幅を拡大。
// 名古屋市「セントラルパーク地下街屋内地図」の階段、歩行ネットワークを加工。
// https://data.bodik.jp/dataset/231002_1515010000_toshin01
// https://www.centralpark.co.jp/access/ ・ https://www.centralpark.co.jp/floormap/
// 名古屋市交通局の栄駅・久屋大通駅「改札口から出入り口へ」trp0000713・trp0001109
const parkCrossings=[
 {id:'CP北',east:5,names:[
  [-75,27,'成城石井'],[68,27,'カネキ書店'],[92,-28,'わしたショップ']]},
 {id:'CP中',east:7,names:[
  [-75,-27,'スターバックス'],[-98,-75,'コメダ珈琲店']]},
 {id:'CP南',east:9,names:[
  [-99,-27,'丸亀製麺'],[78,-27,'OSLO COFFEE'],[-72,27,'メディアヒロバ'],[88,27,'名鉄 栄町駅']]}
]
const park='セントラルパーク',blue='#0059ac'
const branch=n=>'CP'+n+'分岐'
const exitId=key=>'出口'+park+key

// 久屋大通の1A〜4Bは西改札側の地下鉄1〜4番と別。桜通をくぐる連絡通路には段差がある。
function northernAisle({areas,labels,marks,stands,coords},hisaya,start,ref,y){
 const west=/^[24]/.test(ref),underpass=/^[12]/.test(ref)
 const side=west?-1:1,x=170+side*96,n=west?4:3
 const link=west?'CP西':'CP東'
 coords['CP久屋左']=[108,y]
 coords['CP久屋右']=[170,y]
 coords[branch(n)]=[x,y]
 areas.push([10,y-13,320,26,'hall'],[x-13,y-45,26,123,'hall'])
 const stair=(num,a,b,labelX,labelY)=>{
  coords[exitId(num)]=[a,b]
  marks.push([a,b,'stairs'])
  stands.push([labelX,labelY,num,ref===num])
 }
 stair(n+'A',x+side*50,y,x+side*50,y+30)
 stair(n+'B',x,y+65,x-side*37,y+65)
 labels.push([170-side*110,y,(west?'3A・3B':'4A・4B')+' 方面',12,'#455b6a'])
 if(hisaya){
  areas.push([201,y-87,24,35,'paid'],[95,y-82,106,26,'hall'],[95,y-69,26,69,'hall'])
  coords[start]=[201,y-69]
  coords['久屋南角']=[108,y-69]
  labels.push([158,y-96,'久屋大通駅 南改札口',13],[152,y-45,'左へ 約11m',12,blue])
 }else labels.push([170,y-32,'久屋大通駅',13],[170,y-53,'南改札口方面',12])
 if(!underpass){
  labels.push([x,y-65,(n-2)+'A・'+(n-2)+'Bへ',12])
  return
 }
 const top=y-160
 areas.push([x-13,top-62,26,222,'hall'],[Math.min(x,x+side*50)-13,top-13,76,26,'hall'])
 coords[link+'下り']=[x,y-40]
 coords[link+'上り']=[x,top+40]
 coords[branch(n-2)]=[x,top]
 marks.push([...coords[link+'下り'],'stairs','down'],[...coords[link+'上り'],'stairs','up'])
 labels.push([x+side*34,y-40,'下り',12],[x+side*34,top+40,'上り',12],
  [170,top,'桜通の下を通る',13],[170,top+21,'連絡通路',13])
 stair((n-2)+'A',x,top-48,x-side*38,top-48)
 stair((n-2)+'B',x+side*50,top,x+side*50,top-29)
}

export function centralParkPlan(way){
 const hisaya=['久屋南M','久屋南S'].includes(way?.start)
 if(!hisaya&&!['栄北','栄中','栄町名鉄'].includes(way?.start))return
 const ids=way.path?.map(p=>p.id)
 const center=way.center&&ids?.at(-1)==='CP中'
 const ref=way.exit?.ref
 if(!center&&(!ref||way.exit.mall!==park||ids?.at(-1)!==exitId(ref)))return
 const north=/^[1-4][AB]$/.test(ref)
 const rows=parkCrossings.filter(c=>ids.includes(c.id))
 if(!rows.length&&!(hisaya&&north))return
 const crossY=north?(/^[12]/.test(ref)?234:133):104
 const top=north?crossY+184:hisaya?218:91,bottom=top+155*(rows.length-1)
 const h=north&&hisaya?crossY+90:bottom+(hisaya?86:173)
 const hallTop=north||hisaya?crossY-13:0
 const areas=[[151,hallTop,38,h-hallTop,'hall']],marks=[],labels=[],stands=[]
 const coords={}
 if(!north)labels.push([310,14,'↑ 北',12])
 else labels.push([170,16,'↑ 北',12])
 for(const [i,{id,east,names}] of rows.entries()){
  const y=top+155*i
  coords[id]=[170,y]
  areas.push([10,y-14,320,28,'hall'])
  for(const side of [-1,1]){
   const number=side===1?east:east+1
   if(!ids.includes(branch(number))){
    labels.push([170+side*99,y,number+'A・'+number+'B 方面',12,'#495c6f'])
    continue
   }
   const x=170+side*146
   coords[branch(number)]=[x,y]
   areas.push([x-12,y-67,24,134,'hall'])
   for(const sign of [-1,1]){
    const key=number+(sign<0?'A':'B')
    const landing=y+sign*(id==='CP中'?50:55)
    coords[exitId(key)]=[x,landing]
    marks.push([x,landing,'stairs'])
    stands.push([x-side*38,landing,key,key===ref])
   }
  }
  for(const [dx,dy,name] of names){
   if(way.start==='栄町名鉄'&&name==='名鉄 栄町駅')continue
   const w=Math.sign(dx)
   const length=Math.min(110,name.length*13+16)
   const left=Math.max(w<0?38:191,Math.min(170+dx-length/2,(w<0?149:302)-length))
   const height=23
   areas.push([left,y+dy-height/2,length,height,id==='CP南'&&dy>0?'hall':'room'])
   labels.push([left+length/2,y+dy,name,name.length>10?12:13])
  }
  if(center&&id==='CP中')labels.push([235,y+32,'地下街中央',14,blue])
 }
 if(north)northernAisle({areas,labels,marks,stands,coords},hisaya,way.start,ref,crossY)
 if(hisaya&&!north){
  areas.push([174,20,116,32,'paid'],[77,0,33,104,'hall'],[80,21,96,30,'hall'],[12,89,316,30,'hall'])
  coords[way.start]=[176,36]
  coords['久屋南角']=[94,36]
  coords['CP久屋左']=[94,104]
  coords['CP久屋右']=[170,104]
  labels.push([235,36,'南改札口',14],[235,11,'久屋大通駅',12],
   [43,36,'左へ',14,blue],[45,104,'4A・4B',12],[257,104,'3A・3B 方面',12],
   [134,73,'約11m',12],[132,128,'約12m',12],[245,137,'地下街へ右折',13,blue])
 }else if(!hisaya){
  const y=bottom+100
  if(way.start==='栄北'){
   areas.push([79,y+40,37,26,'paid'],[82,y-15,102,30,'hall'],[82,y,30,48,'hall'])
   coords['栄北']=[97,y+42]
   coords['CP栄右']=[97,y]
   coords['CP栄左']=[170,y]
   labels.push([42,y+42,'北改札口',14],[97,y+63,'栄駅',12],
    [50,y,'右へ',14,blue],[242,y,'通路で左へ',14,blue])
  }else if(way.start==='栄町名鉄'){
   coords['栄町名鉄']=[234,y+27]
   coords['CP栄町前']=[170,y+27]
   areas.push([234,y+11,100,33,'paid'],[159,y+12,75,30,'hall'])
   labels.push([284,y+27,'改札口',13],[285,y+2,'名鉄 栄町駅',13],
    [85,y+27,'すぐ右へ',14,blue],[85,y-10,'久屋大通駅方面',12,blue])
  }else{
   coords['栄中']=[111,y+27]
   coords['CP中改札前']=[170,y+27]
   areas.push([8,y+11,103,33,'paid'],[111,y+12,70,30,'hall'])
   labels.push([56,y+27,'栄駅 中改札口',13],[242,y+27,'T字路を左へ',13,blue],
    [262,y-10,'セントラルパークへ',12,blue])
  }
 }
 const points=[way.start,...ids].map(id=>coords[id])
 if(points.some(p=>!p))return
 marks.push([...points[0],'gate'])
 const end=center?park+'中央':park+' '+ref+'出口'
 const finalTurn=Object.values(way.turns||{}).find(c=>c.to===ids.at(-1))
 const title=center?'中央の通路を、スターバックスのある交差点まで進む':
  finalTurn?.text||ref+'出口の階段を上がる'
 const hint=/^[12][AB]$/.test(ref)?'桜通の下で一度階段を下り、反対側で上がります。':undefined
 return {floor:'B1',start:way.gate,end,title,hint,h,points,areas,marks,labels,stands}
}
