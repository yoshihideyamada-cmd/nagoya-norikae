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

// 北を上にして、通る横通路だけを表示。出口の文字と店舗が重ならないよう通路幅を拡大。
// https://www.centralpark.co.jp/access/ ・ https://www.centralpark.co.jp/floormap/
// 名古屋市交通局の栄駅・久屋大通駅「改札口から出入り口へ」trp0000713・trp0001109
// 矢印の順は、文章の案内と同じ地下街グラフから取る。
const parkCrossings=[
 {id:'CP北',number:'5',side:1,opposite:'6A・6B',names:[
  [-75,30,'成城石井'],[68,30,'カネキ書店'],[92,-28,'わしたショップ']]},
 {id:'CP中',number:'8',side:-1,opposite:'7A・7B',names:[
  [-75,-27,'スターバックス'],[-98,-75,'コメダ珈琲店']]},
 {id:'CP南',number:'10',side:-1,opposite:'9A・9B',names:[
  [-99,-27,'丸亀製麺'],[78,-27,'OSLO COFFEE'],[-72,28,'メディアヒロバ'],[88,31,'名鉄 栄町駅']]}
]

export function centralParkPlan(way){
 const hisaya=['久屋南M','久屋南S'].includes(way?.start)
 if(!hisaya&&!['栄北','栄中'].includes(way?.start))return
 const ids=way.path?.map(p=>p.id)
 const mall='セントラルパーク'
 const center=way.center&&ids?.at(-1)==='CP中'
 const ref=way.exit?.ref
 if(!center&&(!ref||way.exit.mall!==mall||ids?.at(-1)!=='出口'+mall+ref))return
 const rows=parkCrossings.filter(c=>ids.includes(c.id))
 if(!rows.length)return
 const top=hisaya?218:91,bottom=top+155*(rows.length-1)
 const h=bottom+(hisaya?86:167)
 const areas=[[151,hisaya?89:0,38,h-(hisaya?89:0),'hall']],marks=[],labels=[[310,14,'↑ 北',12]],stands=[]
 const coords={}
 const blue='#0059ac'
 for(const [i,{id,number,side,opposite,names}] of rows.entries()){
  const y=top+155*i,x=170+side*146
  coords[id]=[170,y]
  coords['CP'+number+'分岐']=[x,y]
  areas.push([10,y-14,320,28,'hall'],[x-12,y-62,24,124,'hall'])
  // 十字路の向かい側の出口表示も載せ、逆側へ曲がるのを防ぐ。
  labels.push([170-side*99,y,opposite+' 方面',12,'#495c6f'])
  for(const sign of [-1,1]){
   const key=number+(sign<0?'A':'B')
   const landing=y+sign*50
   coords['出口'+mall+key]=[x,landing]
   marks.push([x,landing,'stairs'])
   stands.push([x-side*38,landing,key,key===ref])
  }
  for(const [dx,dy,name] of names){
   const w=Math.sign(dx)
   const length=Math.min(110,name.length*13+16)
   const left=Math.max(w<0?38:191,Math.min(170+dx-length/2,(w<0?149:302)-length))
   const height=23
   // メディアヒロバと栄町駅側は店舗区画でなく、広場・通路。
   areas.push([left,y+dy-height/2,length,height,id==='CP南'&&dy>0?'hall':'room'])
   labels.push([left+length/2,y+dy,name,name.length>10?12:13])
  }
  if(center&&id==='CP中')labels.push([235,y+32,'地下街中央',14,blue])
 }
 if(hisaya){
  areas.push([174,20,116,32,'paid'],[77,0,33,104,'hall'],[80,21,96,30,'hall'],[12,89,316,30,'hall'])
  coords[way.start]=[176,36]
  coords['久屋南角']=[94,36]
  coords['CP久屋左']=[94,104]
  coords['CP久屋右']=[170,104]
  labels.push([235,36,'南改札口',14],[235,11,'久屋大通駅',12],
   [43,36,'左へ',14,blue],[45,104,'4A・4B',12],[257,104,'3A・3B 方面',12],
   [134,73,'約11m',12],[132,128,'約12m',12],[245,150,'地下街へ右折',13,blue])
 }else{
  const y=bottom+100
  if(way.start==='栄北'){
   areas.push([79,y+40,37,26,'paid'],[82,y-15,102,30,'hall'],[82,y,30,48,'hall'])
   coords['栄北']=[97,y+42]
   coords['CP栄右']=[97,y]
   coords['CP栄左']=[170,y]
   labels.push([42,y+42,'北改札口',14],[97,y+60,'栄駅',12],
    [50,y,'右へ',14,blue],[242,y,'通路で左へ',14,blue])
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
 const end=center?mall+'中央':mall+' '+ref+'出口'
 const finalTurn=Object.values(way.turns||{}).find(c=>c.to===ids.at(-1))
 const title=center?'中央の通路を、スターバックスのある交差点まで進む':
  finalTurn?.text||ref+'出口の階段を上がる'
 return {floor:'B1',start:way.gate,end,title,h,points,areas,marks,labels,stands}
}
