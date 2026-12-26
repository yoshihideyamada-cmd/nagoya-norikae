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
