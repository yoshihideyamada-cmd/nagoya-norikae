import {railRoutes,sequence} from './indoor.js'
import {jrCrossings} from './plan-jr.js'

// tools/plan-survey.py で集めた OSM 形状を線路軸で回転。左右の隣駅と各ホームの
// [左端,階段の足元,右端]、出入口の投影位置（m）。画面の上側が駅舎なら -1。
// 段数や改札機の正確な位置は不明なので、駅舎の手前で経路を止める。
// 跨線橋と階段は plan-jr.js の passages に記録した OSM way と同じ。
const layouts={
 乙川:['半田','亀崎',-1,[-73,-65,88],[-74,-64,84],-64],
 永和:['弥富','蟹江',1,[-39,14,134],[-17,14,125],-4],
 弥富:['長島','永和',1,[-82,32,57],[-28,32,85],-16],
 関:['加太','亀山',-1,[-46,23,130],[-133,1,50],-14],
 加太:['柘植','関',1,[-85,12,96],[-66,12,112],-18],
 島ヶ原:['加茂','伊賀上野',1,[-87,7,82],[-77,6,116],5],
 小坂井:['下地','牛久保',1,[-68,10,58],[-39,9,87],24],
 牛久保:['小坂井','豊川',-1,[-36,79,83],[-27,80,83],68],
 三河一宮:['豊川','長山',1,[-145,-11,-1],[-33,3,72],8],
 小泉:['根本','多治見',1,[-86,-55,-10],[-54,-35,16],-13],
 長森:['岐阜','那加',1,[-60,-2,29],[-62,-24,26],-31],
 滝原:['阿曽','三瀬谷',1,[-51,22,54],[-44,22,62],12]
}
const credit=[242,221,'© OpenStreetMap contributors',10,'#45596b']

// 一つのホームの上だけを案内。乗った車両が不明なためホームに沿う向きを
// 決めつけず、階段に入る向きか、線路とは反対の駅舎への分岐を描く。
function deck(layout,span,side,start,end,mode,action){
 const [left,right]=layout
 const [lo,foot,hi]=span
 const stair=mode==='stairs',after=mode==='after'
 const along=x=>Math.round(32+276*(x-lo)/(hi-lo))
 const limit=x=>Math.max(45,Math.min(295,x))
 const sx=limit(along(foot)),gx=limit(along(layout[5]))
 const offset=side*52
 const points=[]
 const marks=[]
 const labels=[[62,13,left+'方面',12],[278,13,right+'方面',12],[170,33,start,13],credit]
 const areas=[[13,70,314,56,'platform']]
 const tracks=[[[13,100-side*45],[327,100-side*45]]]
 const at=Math.abs(foot-lo)<Math.abs(hi-foot)?left:right
 if(stair){
  const direction=action
  // 階段に入る手前だけを示す。足元が中央寄りなら方角を端と断定しない。
  const goal=limit(sx+direction*44)
  const begin=goal-direction*55
  points.push([begin,102],[goal,102])
  marks.push([goal,102,'stairs'])
  labels.push([Math.max(75,Math.min(265,goal)),175,'跨線橋へ上がる'])
  const position=Math.min(foot-lo,hi-foot)<(hi-lo)*.32?at+'寄り':'ホーム中央付近'
  return {floor:'地上',h:234,start,end,title:position+'の階段を探す',
   hint:'矢印は'+(direction>0?right:left)+'方面に向かって階段に入る向きです。',link:'跨線橋へ上がる',
   points,marks,areas,tracks,labels}
 }
 const y=105-side*5
 if(after){
  if(Math.abs(sx-gx)>=23)points.push([sx,y])
  marks.push([points.length?sx:gx,y,'stairs','down'])
 }
 points.push([gx,y],[gx,y+offset])
 const labelY=y+offset+side*23
 areas.push([gx-20,Math.min(y,y+offset)-5,40,62,'hall'])
 marks.push([gx,y+offset,'exit'])
 labels[2]=[170,side>0?33:175,start,13]
 labels.push([Math.max(112,Math.min(228,gx)),labelY,end,13,'#0058aa'])
 return {floor:'地上',h:234,start,end,title:action,hint:'青線は出入口のある側まで。改札や駅舎内では出口表示を確認してください。',
  points,marks,areas,tracks,labels}
}

// 線路に沿ったホーム端の出入口。構外や別ホームには矢印を延ばさない。
function endOfPlatform(name,label,ride){
 if(name==='源道寺'){
  const m=/^([12])番ホーム([東西])端$/.exec(label)
  if(!m)return
  const no=String(ride.arrivalPlatform||'').normalize('NFKC').match(/\d+/g)
  if(no&&(no.length!==1||no[0]!==m[1]))return
  const right=m[2]==='東',start=m[1]+'番ホーム',y=m[1]==='1'?156:55
  return [{floor:'地上',h:234,start,end:label,title:(right?'富士根':'富士宮')+'寄りの端の出入口へ',
   hint:'降りた番線と、ホームの端にある出入口を確認してください。',
   areas:[[18,33,304,44,'platform'],[18,134,304,44,'platform']],
   tracks:[[[18,92],[322,92]],[[18,117],[322,117]]],
   points:[[170,y],[right?294:46,y]],marks:[[right?294:46,y,'exit']],
   labels:[[58,15,'富士宮方面'],[282,15,'富士根方面'],[170,15,'2番ホーム'],[170,195,'1番ホーム'],credit]}]
 }
 if(name==='船町'&&label==='高架下'){
  return [{floor:'築堤上',h:214,start:'ホーム',end:'豊橋寄りの階段',title:'ホームの豊橋寄りへ進み、線路の間の階段を下りる',
   areas:[[11,75,318,59,'platform']],tracks:[[[11,59],[329,59]],[[11,151],[329,151]]],
   points:[[157,105],[302,105]],marks:[[302,105,'stairs','down']],
   labels:[[63,28,'下地方面'],[277,28,'豊橋方面'],[72,105,'ホーム'],[242,193,...credit.slice(2)]]},
   {floor:'地上',h:189,start:'階段下',end:'高架下',title:'階段下の通路を左へ。駅舎の出口表示を確認',
    points:[[92,132],[193,132],[193,42]],areas:[[59,110,157,45,'hall'],[171,22,45,120,'hall']],
    marks:[[92,132,'stairs','down'],[193,42,'exit']],labels:[[92,88,'階段下'],[255,42,'駅舎へ'],[242,177,...credit.slice(2)]]}]
 }
}

export function jrPassages(ride,info,lift,areas,railExits){
 if(ride?.op!=='JR'||lift||info?.estimated||info?.board?.liftNote||info?.way?.path?.length)return
 const name=ride.to?.name,label=info?.origin?.name||info?.label
 if(!name||!label||!railExits?.stations?.some(s=>s.operator==='JR'&&s.name===name&&s.exits?.some(x=>x.name===label)))return
 if(!Object.hasOwn(layouts,name))return endOfPlatform(name,label,ride)
 const back=name==='長森'&&label==='北口'
 const layout=back?['岐阜','那加',-1,[-62,-24,26],[-60,-2,29],6]:layouts[name]
 const [, ,side,far,near]=layout
 const routes=railRoutes(ride,info,railExits)
 if(!routes.length)return
 const cards=[]
 for(const route of routes){
  const section=route.via.some(([f])=>f==='橋上')
  const start=route.via[0][1]
  const landmark=route.via.find(([,name])=>/改札|駅舎/.test(name))?.[1]||'出口'
  const index=cards.length
  if(section){
   const bridge=jrCrossings(sequence(route.via),ride,info,false).find(c=>c.floor==='橋上')
   if(!bridge||bridge.sequence)return
   const direction=Math.sign(bridge.points[1][0]-bridge.points[0][0])
   cards.push(deck(layout,far,-side,start,'跨線橋の階段','stairs',direction),bridge,
    deck(layout,near,side,bridge.end,label,'after','階段を下りて'+landmark+'の表示へ。'+label+'に出る'))
  }else cards.push(deck(layout,near,side,start,label,'direct','跨線橋は渡らず、'+landmark+'の表示へ'))
  if(routes.length>1||route.title!==start)cards[index].alternative=route.title
  const note=route.note||(name==='弥富'?'工事中の仮設案内を優先してください。':'')
  if(note)cards[index].hint=note+' '+cards[index].hint
 }
 return cards
}
