import {railRoutes} from './indoor.js'

// 出口側を図の下にそろえたときの両隣の駅、目印、位置が確認できたホーム端。
// 反対側からの接続方法は駅ごとの indoor-jr の記録と照合する。
const layouts={
 跨線橋:{
  上呂:'飛騨萩原 飛騨宮田 木造駅舎',下麻生:'上麻生 中川辺 待合室',
  中川辺:'古井 下麻生 東側の出入口',古井:'美濃太田 中川辺 南東側の駅舎',
  坂下:'田立 落合川 駅舎',宮川:'山田上口 田丸 北側の出入口',
  川添:'栃原 三瀬谷 待合所',栃原:'川添 佐奈 簡易駅舎',
  杉原:'猪谷 打保 木造駅舎',焼石:'下呂 飛騨金山 西側の出入口',
  飛騨国府:'上枝 飛騨古川 木造駅舎',飛騨萩原:'上呂 禅昌寺 木造駅舎',
  飛騨金山:'焼石 下油井 木造駅舎',飛騨一ノ宮:'久々野 高山 木造駅舎',
  徳和:'松阪 多気 駅鈴の形の駅名看板',可児:'下切 美濃川合 改札口',
  三野瀬:'紀伊長島 船津 簡易駅舎',上麻生:'白川口 下麻生 駅舎',
  伊賀上野:'島ヶ原 佐那具 JR改札口',佐奈:'相可 栃原 待合所のある駅舎',
  六軒:'松阪 高茶屋 駅舎',加佐登:'河曲 井田川 改札口',
  古虎渓:'多治見 定光寺 改札機',各務ヶ原:'蘇原 鵜沼 改札機',
  坂上:'打保 角川 駅舎',宇佐美:'伊東 網代 東口改札機',
  富田:'朝日 富田浜 改札機',愛知御津:'西小坂井 三河大塚 改札機',
  打保:'杉原 坂上 簡易駅舎',東田子の浦:'吉原 原 改札機',
  柘植:'新堂 加太 改札口',渚:'飛騨小坂 久々野 簡易駅舎 飛騨小坂',
  田丸:'宮川 外城田 朱色の柱の駅舎',石浜:'緒川 東浦 改札機',
  神志山:'紀伊市木 有井 駅舎',船津:'三野瀬 相賀 駅舎',
  蒲原:'新蒲原 由比 改札機',蘇原:'各務ヶ原 那加 改札機',
  那加:'長森 蘇原 改札機',釜戸:'瑞浪 武並 改札機',
  飛騨古川:'杉崎 飛騨国府 改札口',高茶屋:'阿漕 六軒 木造駅舎',
  武並:'恵那 釜戸 北口改札機',三瀬谷:'川添 滝原 木造駅舎',
  上枝:'高山 飛騨国府 木造駅舎',下油井:'白川口 飛騨金山 木造駅舎',
  久々野:'飛騨一ノ宮 渚 待合室',井田川:'加佐登 亀山 駅舎',
  伊勢柏崎:'大内山 阿曽 出入口',坂祝:'鵜沼 美濃太田 駅舎',
  大内山:'梅ヶ谷 伊勢柏崎 待合所',相賀:'船津 尾鷲 木造駅舎',
  白川口:'上麻生 下油井 木造駅舎',阿漕:'高茶屋 津 駅舎',
  飛騨細江:'角川 杉崎 木造駅舎',佐那具:'伊賀上野 新堂 駅舎 新堂'
 },
 構内踏切:{
  大海:'鳥居 三河東郷 駅舎',家城:'伊勢竹原 関ノ宮 駅舎',
  富田浜:'四日市 富田 駅舎',東上:'江島 野田城 駅舎',
  野田城:'新城 東上 駅舎',長山:'三河一宮 江島 駅舎 三河一宮',
  姫:'根本 下切 スロープのある駅舎',河曲:'加佐登 河原田 出入口'
 },
 地下通路:{
  一身田:'津 下庄 駅舎',伊豆多賀:'網代 来宮 改札機',伊東:'南伊東 宇佐美 改札口'
 }
}

function sides(left,right){
 return [[74,17,left+'方面',12],[266,17,right+'方面',12]]
}
function hall({name,label,left,right,landmark,near,south},from){
 const end=south?'南口への階段':label
 const hint=south?'改札機の先は階段またはエレベーターで南口へ下ります。':
  '出入口付近の拡大図。ホーム上の位置は出口表示で確認してください。'
 const approach=name==='神志山'?'紀伊市木寄りの':''
 const p={floor:'地上',h:182,start:from||near,end,
  title:(from?'階段を出たら、':near+'から')+approach+landmark+'へ',hint,
  areas:[[6,32,328,55,'platform'],[67,87,206,54,'hall'],[6,141,328,36,'outside']],
  points:[[170,57],[170,156]],marks:[[170,57,from?'stairs':'walk'],[170,156,south?'stairs':'exit','down']],
  labels:[...sides(left,right),[83,57,near],[81,157,end,12],[249,112,landmark,12]]}
 if(/改札/.test(landmark))p.marks.push([170,112,'gate'])
 if(south)p.link='階段で南口へ下りる'
 return p
}

function crossing({name,left,right,landmark,near,far,label,tip}){
 // 長山は双方のホーム端に階段があり、渡ってから1番ホーム上を駅舎まで戻る。
 // OSM 舗装・階段 448162252 / 448162254、駅舎 445125619。
 if(name==='長山')return {
  floor:'地上',h:254,start:far,end:label,title:'三河一宮寄りの構内踏切を渡り、1番ホームを駅舎まで進む',
  hint:'構内踏切では警報や遮断機に従ってください。',
  areas:[[36,33,298,51,'platform'],[17,59,40,109,'hall'],[36,140,298,58,'platform'],[95,198,112,49,'hall']],
  tracks:[[[7,104],[332,104]],[[7,121],[332,121]]],
  points:[[187,58],[37,58],[37,169],[151,169],[151,225]],
  marks:[[37,58,'stairs','down'],[37,169,'stairs','up'],[151,225,'exit']],
  labels:[...sides(left,right),[263,58,far],[112,112,'構内踏切'],[263,169,near],[230,225,landmark]]}
 return {floor:'地上',h:228,start:far,end:label,
  title:far+'から'+(tip?tip+'寄りの':'')+'構内踏切を渡り、'+landmark+'へ',
  hint:'構内踏切では警報や遮断機に従ってください。',
  areas:[[5,31,330,52,'platform'],[146,83,48,59,'hall'],[5,142,330,44,'platform'],[74,186,192,36,'hall']],
  tracks:[[[9,106],[331,106]],[[9,120],[331,120]]],
  points:[[170,57],[170,204]],marks:[[170,57,'walk'],[170,204,'exit']],
  labels:[...sides(left,right),[83,57,far],[246,113,'構内踏切'],[83,164,near],[249,204,landmark,12]]}
}

function platformAccess({left,right,far,tip,kind}){
 const tunnel=kind==='地下通路',move=tunnel?'下りる':'上がる'
 const end=(tip?tip+'寄りの':'')+kind+'の階段'
 const card={floor:'地上',h:152,start:far,end,title:far+'から'+end+'へ',
  link:'階段で'+kind+'へ'+move,
  areas:[[6,36,328,108,'platform']],points:[[170,56],[170,118]],
  labels:[...sides(left,right),[81,56,far],[252,118,kind+'へ']],
  marks:[[170,56,'walk'],[170,118,'stairs',tunnel?'down':'up']]}
 if(!tip){
  card.hint='階段付近の拡大図。ホームでは「出口」の表示を探してください。'
 }else{
  const x=tip===left?42:298
  card.points=[[170,73],[x,73]]
  card.labels=[...sides(left,right),[170,121,far]]
  card.marks=[[170,73,'walk'],[x,73,'stairs',tunnel?'down':'up']]
 }
 return card
}

function passage({left,right,near,far,kind}){
 const tunnel=kind==='地下通路',floor=tunnel?'地下':'橋上',move=tunnel?'下りる':'上がる',back=tunnel?'上がる':'下りる'
 const end=near+'の階段'
 return {floor,h:203,start:far+'の階段',end,link:'階段で'+near+'へ'+back,
  title:kind+'を'+near+'の方へ進み、階段を'+back,
  areas:[[5,34,330,45,'room'],[5,151,330,45,'room'],[138,34,64,162,'hall']],
  points:[[170,56],[170,174]],marks:[[170,56,'stairs',tunnel?'down':'up'],[170,174,'stairs',tunnel?'up':'down']],
  labels:[...sides(left,right),[77,56,far],[253,56,move],[77,174,near],[253,174,back],[84,114,kind,15]]}
}

// 単式・島式などで、駅舎や出入口につながる通路が共通の駅。
// 左右方向の位置まで分かった階段だけをホーム上の矢印で示す。
const directLayouts={
 単式:{
  伊勢川口:'関ノ宮 伊勢大井 出入口 待合所',禅昌寺:'飛騨萩原 下呂 簡易駅舎',
  井関:'伊勢大井 一志 南側の出入口 駅舎なし',
  下川合:'中部天竜 早瀬 駅前広場 待合室',伊勢八太:'権現前 一志 出入口 待合所なし',
  伊勢竹原:'伊勢鎌倉 家城 貨物側線跡 時刻表の掲示板',伊勢鎌倉:'伊勢竹原 伊勢八知 西側の通路 待合所',
  出馬:'上市場 東栄 南側の道路 駅舎なし',南御殿場:'御殿場 富士岡 出入口 待合所',
  外城田:'多気 田丸 出入口 駅舎なし',有井:'神志山 熊野市 台形の簡易駅舎',
  杉崎:'飛騨細江 飛騨古川 木造駅舎',権現前:'上ノ庄 伊勢八太 出入口 待合所',
  比津:'伊勢八知 伊勢奥津 駅前の通路 待合所',池場:'東栄 三河川合 国道151号側 駅舎なし',
  湯谷温泉:'三河大野 三河槙原 出入口',相可:'多気 佐奈 簡易駅舎',
  紀伊井田:'鵜殿 阿田和 簡易駅舎',紀伊市木:'阿田和 神志山 簡易駅舎',
  茶臼山:'三河東郷 東新町 駅舎',長篠城:'本長篠 鳥居 出入口',
  阿曽:'滝原 伊勢柏崎 出入口 待合所',飛騨宮田:'上呂 飛騨小坂 出入口'
 },
 階段:{
  柚木:'竪堀 富士 高架下の駅舎 竪堀',梅ヶ谷:'紀伊長島 大内山 線路下の道路 中央',
  沼久保:'芝川 西富士宮 階段下 芝川',松下:'鳥羽 二見浦 北側の通路'
 },
 跨線橋:{
  関ヶ原:'柏原 垂井 南側の改札機',
  入山瀬:'富士根 竪堀 木造駅舎 竪堀',富士岡:'岩波 南御殿場 東側の駅舎 南御殿場',
  美乃坂本:'恵那 中津川 南側の改札機',西小坂井:'豊橋 愛知御津 北側の改札機 愛知御津'
 },
 地下通路:{
  長島:'桑名 弥富 簡易改札機 弥富',
  二見浦:'松下 五十鈴ヶ丘 ガラス張りの駅舎 五十鈴ヶ丘',飛騨小坂:'飛騨宮田 渚 丸太造りの駅舎'
 },
 構内踏切:{
  三河東郷:'茶臼山 大海 馬防柵のある駅舎',大曽根浦:'九鬼 尾鷲 出入口 尾鷲',富士根:'源道寺 入山瀬 木造駅舎'
 }
}
function directPlans(name,label,kind,route,nums){
 const [left,right,landmark,tip]=directLayouts[kind][name].split(' ')
 const single=kind==='単式',foot=kind==='構内踏切',stairs=kind==='階段'
 const bridge=kind==='跨線橋',via=route.via
 const one=single||name==='松下'||name==='沼久保'
 if(nums.some(n=>name==='西小坂井'?![2,3,4].includes(n):n<1||n>(one?1:2)))return
 if(!single&&!stairs&&!via.some(([,step])=>kind==='地下通路'?/地下道|地下通路/.test(step):step.includes(kind)))return
 if(single){
  const card=hall({name,left,right,label,landmark,near:'ホーム'})
  card.tracks=[[[5,33],[335,33]]]
  if(tip)card.labels.push([251,57,tip,12])
  card.title='線路と反対側にある'+landmark+'へ'
  if(name==='伊勢竹原')card.title='ホームから貨物側線跡の空き地を通って出入口へ'
  return [card]
 }
 const cards=[]
 const far=['西小坂井','関ヶ原','柚木'].includes(name)?'降車ホーム':one?'ホーム':'島式ホーム'
 if(tip){
  const mid=tip==='中央',x=mid?170:tip===left?43:297,start=mid?53:170
  const end=(mid?'ホーム中央':tip+'寄り')+'の階段'
  const approach={floor:via[0][0],h:143,start:far,end,title:end+'へ',
   areas:[[7,42,326,61,'platform']],points:[[start,73],[x,73]],
   labels:[...sides(left,right),[170,126,far]],marks:[[x,73,'stairs',bridge?'up':'down']],
   tracks:[[[8,33],[332,33]]]}
  if(mid)approach.branches=[[[287,73],[x,73]]]
  if(!one&&name!=='柚木')approach.tracks.push([[8,111],[332,111]])
  if(name==='沼久保')approach.labels.push([260,73,'木造待合所あり',12])
  if(name==='柚木')approach.tracks=[]
  approach.link=bridge?'階段で跨線橋へ上がる':foot?'階段を下りて構内踏切へ':stairs?'階段で下りる':'階段で地下道へ下りる'
  cards.push(approach)
 }
 if(foot){
  const p=crossing({left,right,landmark,near:'駅舎側',far,label})
  p.tracks=[[[9,114],[331,114]]]
  p.areas[2][4]='outside'
  p.labels[4][2]=name==='大曽根浦'?'道路側':'駅舎側'
  if(tip){p.start='階段下';p.labels[2][2]=p.start;p.title='警報機のある構内踏切を渡って出口へ'}
  cards.push(p)
  return cards
 }
 if(stairs&&!tip){
  cards.push({floor:via[0][0],h:143,start:far,end:'出口階段',title:'待合室のあるホームから出口の階段へ',
   areas:[[6,43,328,85,'platform']],points:[[170,63],[170,112]],
   marks:[[170,112,'stairs','down']],labels:[...sides(left,right),[77,70,'ホーム'],[244,111,'出口階段']],
   tracks:[[[7,33],[333,33]]],link:'階段で道路へ下りる'})
 }
 if(!stairs){
  if(!tip)cards.push(platformAccess({left,right,far,kind}))
  cards.push(passage({left,right,near:name==='長島'?'南側出口':'駅舎',far,kind}))
 }
 const gate=/改札/.test(landmark)
 cards.push({floor:via.at(-1)[0],h:161,start:bridge||stairs?'階段下':'階段上',end:label,
  title:landmark==='階段下'?'階段を下りたら駅の外です':landmark+'へ',
  areas:[[57,8,226,99,'hall'],[6,107,328,48,'outside']],points:[[170,31],[170,131]],
  marks:[[170,31,'stairs',bridge||stairs?'down':'up'],[170,131,'exit'],...gate?[[170,80,'gate']]:[]],
  labels:[[82,31,bridge||stairs?'階段下':'階段上'],[249,79,landmark,12],[83,131,label,12]]})
 return cards
}

// 三ヶ根・三河塩津はホームが橋上の改札を挟んでいない。
// 地理院写真・ホーム形状で確認した豊橋寄りを図の右に統一する。
function bridgeStation(name,label,nums){
 const root=name==='三ヶ根',left=root?'幸田':'三ヶ根',right=root?'三河塩津':'蒲郡'
 const north=label==='駅の北東側',a=root?'北東側':'北口',b=root?'南西側':'南口'
 const y=north?30:196
 const access={floor:'1F',h:195,start:'降車ホーム',end:'改札への階段',
  title:right+'寄りの階段から橋上の改札へ',link:'階段で橋上へ上がる',
  hint:'乗ってきたホームの青い線に沿ってください。',
  areas:[[6,31,328,52,'platform'],[6,130,328,52,'platform']],
  tracks:[[[8,98],[332,98]],[[8,114],[332,114]]],labels:sides(left,right),marks:[],branches:[]}
 for(const [number,row] of [[2,57],[1,156]]){
  access.labels.push([68,row,number+'番ホーム'])
  if(nums.length&&!nums.includes(number))continue
  const line=[[142,row],[297,row]]
  if(!access.points)access.points=line
  else access.branches.push(line)
  access.marks.push([297,row,'stairs','up'])
 }
 const hall={floor:'橋上',h:226,start:'改札口',end:label+'の階段',
  title:'改札を出て、'+(north?a:b)+'の階段へ',link:'階段で地上へ下りる',
  areas:[[125,9,90,208,'hall'],[43,84,121,59,'paid']],
  points:[[76,113],[170,113],[170,y]],marks:[[122,113,'gate'],[170,y,'stairs','down']],
  labels:[[75,65,'改札口'],[249,30,a],[249,196,b]]}
 if(!root)hall.hint='名鉄の蒲郡競艇場前駅へは別の改札があります。'
 return [access,hall,landing(label,'1F')]
}

function landing(label,floor='地上',landmark=label){
 return {floor,h:128,start:'階段下',end:label,title:'階段を下りて'+landmark+'へ',
  areas:[[113,8,114,62,'hall'],[6,70,328,52,'outside']],points:[[170,32],[170,96]],
  marks:[[170,32,'stairs','down'],[170,96,'exit']],labels:[[77,32,'階段下'],[253,96,landmark,12]]}
}

function walkway(title,from,to,label){
 return [{floor:'橋上',h:142,start:from,end:to,title,link:'階段で地上へ下りる',
  areas:[[9,43,322,56,'hall']],points:[[54,71],[286,71]],
  marks:[[54,71,'stairs','up'],[286,71,'stairs','down']],
  labels:[[76,22,from,12],[265,22,to,12],[170,121,'自由通路']]},landing(label,'地上',to)]
}

const linkStations={
 三河大塚:'三河三谷 愛知御津 海側の改札口',三河大野:'本長篠 湯谷温泉 1番線側の駅舎',
 来宮:'伊豆多賀 熱海 南側の改札口',網代:'宇佐美 伊豆多賀 東側の改札口',
 竪堀:'柚木 入山瀬 東側の改札口',定光寺:'高蔵寺 古虎渓 簡易改札機'
}
function underpass(name,label,route){
 const [left,right,gate]=linkStations[name].split(' ')
 const [floor,start]=route.via[0],direct=route.via[1][0]===floor
 const middle=name==='来宮',device=direct?'簡易改札機':'出口階段'
 const p={floor,h:156,start,end:device,
  title:middle?'ホーム中央の階段で線路下へ':start+'から'+device+'へ',
  link:'階段で'+(direct?'地上':name==='竪堀'?'1階':'線路下')+'へ下りる',
  areas:[[6,36,328,109,'platform']],labels:[...sides(left,right),[77,56,start,12],[260,116,device]],
  marks:[[170,116,direct?'gate':'stairs','down']],points:[[170,56],[170,116]]}
 if(name==='三河大野'){
  p.title='豊橋寄りの階段を下り、駅舎へ'
  p.labels=[...sides(left,right),[89,120,'豊橋寄りの階段']]
  p.points=[[205,84],[43,84]]
  p.marks=[[43,84,'stairs','down']]
 }else if(middle){
  p.points=[[38,84],[170,84]]
  p.branches=[[[302,84],[170,84]]]
  p.labels=[...sides(left,right),[170,123,'中央の階段']]
  p.marks=[[170,84,'stairs','down']]
 }else p.hint='出入口付近の拡大図。ホームの出口表示を確認してください。'
 if(direct)return [p,landing(label)]
 const q={floor:route.via[1][0],h:184,start:'階段下',end:label,
  title:(name==='竪堀'?'高架下':'線路下')+'の通路を'+gate+'へ',
  areas:[[131,6,78,79,'hall'],[50,85,240,55,'paid'],[5,140,330,40,'outside']],
  points:[[170,28],[170,160]],marks:[[170,28,'stairs','down'],[170,160,'exit']],
  labels:[[75,28,'階段下'],[250,112,gate,12],[80,160,label,12]]}
 if(gate.includes('改札'))q.marks.push([170,112,'gate'])
 return [p,q]
}

function sharedAccess(name,label,nums,routes){
 if(['三ヶ根','三河塩津'].includes(name))return bridgeStation(name,label,nums)
 if(name==='本長篠'){
  const p=hall({name,label,left:'三河大野',right:'長篠城',near:'ホーム',landmark:'新駅舎'})
  p.hint='駅の移設に伴い工事中は現地の誘導に従ってください。'
  return [p]
 }
 if(name==='駿河小山'){
  const p=platformAccess({left:'足柄',right:'谷峨',far:'島式ホーム',kind:'跨線橋'})
  p.labels=p.labels.slice(2)
  p.labels.push([170,17,'1・2番ホーム'])
  return [p,{floor:'橋上',h:174,start:'跨線橋',end:'駅舎前の階段',
   title:'1番線の上を渡り、南側の駅舎へ',link:'駅舎前の階段を下りる',
   areas:[[133,6,74,76,'hall'],[42,82,256,82,'paid']],
   labels:[[74,32,'跨線橋'],[252,60,'下は1番線'],[249,116,'駅舎']],
   points:[[170,28],[170,142]],marks:[[170,28,'stairs','up'],[170,142,'stairs','down']]},landing(label)]
 }
 if(Object.hasOwn(linkStations,name)){
  const choices=routes.filter((r,i)=>name!=='定光寺'||!nums.length||nums.includes(i+1))
  return choices.flatMap(route=>{
   const cards=underpass(name,label,route)
   if(choices.length>1)cards[0].alternative=route.title
   return cards
  })
 }
 if(name==='長泉なめり'){
  const east=label==='駅の東側',end=east?'西口側':label
  const out=hall({name,left:'裾野',right:'下土狩',label:end,near:'ホーム',landmark:'西口'})
  out.tracks=[[[7,32],[333,32]]]
  if(!east)return [out]
  out.link='西口側から自由通路へ上がる'
  return [out,...walkway('納米里自由通路で線路を越えて東口へ','西口側','東口',label)]
 }
 if(name==='下地'||name==='新堂'||name==='弁天島'){
  const shimo=name==='下地',shindo=name==='新堂'
  const landmark=shimo?'駅舎':shindo?'簡易駅舎':'改札口'
  const p={floor:routes[0].via[0][0],h:166,start:'ホーム',end:landmark,
   title:shimo?'ホームの間にあるイチョウ模様の駅舎へ':shindo?'ホーム上の簡易駅舎から自由通路へ':'ホーム上で改札を出て、国道301号側へ',
   areas:[[6,26,328,114,'platform'],[129,57,82,55,'hall']],
   tracks:[[[8,15],[332,15]],[[8,151],[332,151]]],
   points:[[73,84],[170,84]],marks:[[170,84,shimo||shindo?'exit':'gate']],
   labels:[[77,50,'ホーム'],[266,84,landmark]],
   link:shindo?'自由通路へ上がる':'階段で地上へ下りる'}
  if(shindo)return [p,...walkway('自由通路で'+label+'へ','駅舎側',label,label)]
  return [p,landing(label,shimo?'地上':'1F',shimo?'高架下':'国道301号側')]
 }
}

function northAccess(name,label){
 const far='JRホーム',near='近鉄改札口',kind='跨線橋'
 const a=platformAccess({left:'JR線',right:'近鉄線',far,kind})
 a.labels=[[170,17,'北口・近鉄線の表示'],...a.labels.slice(2)]
 a.title='北口・近鉄線の案内を目印に、跨線橋へ'
 const b=passage({left:'JR線',right:'近鉄線',near,far,kind})
 b.labels=[[170,17,'北口・近鉄線'],...b.labels.slice(2),[252,114,name==='伊勢市'?'4・5番線':'6～8番線']]
 b.title='近鉄のりばを越え、北口側の階段を下りる'
 const c=landing(label,'地上','北口')
 c.marks.push([170,65,'gate'])
 c.labels.push([251,65,near])
 c.title='近鉄改札口を出て北口へ'
 return [a,b,c]
}

// 構内跨線橋から1番ホームに下りた場所と、駅舎の位置を分けて表示。
// 下庄は亀山寄りから一身田側、河原田は南四日市寄りから河曲側へ進む。
function sideExit(shimo,fromBridge,label){
 const [left,right]=shimo?['一身田','亀山']:['南四日市','河曲']
 const exitX=shimo?195:217,stepsX=shimo?294:43
 const startX=fromBridge?stepsX:shimo?48:exitX
 const via=shimo?'待合室':'簡易改札機'
 const points=[[startX,79]]
 if(startX!==exitX)points.push([exitX,79])
 points.push([exitX,186])
 const p={floor:'地上',h:218,start:fromBridge?'1番ホームの階段下':'1番ホーム',end:label,
  title:(fromBridge?'1番ホームに下りたら、':'')+(shimo?(fromBridge?'トイレの先の待合室を通って駅の東側へ':'亀山寄りの待合室を通って駅の東側へ'):'ホーム中ほどの駅舎で簡易改札機を通り、西側へ'),
  areas:[[7,52,326,54,'platform'],[exitX-94,106,149,52,'hall'],[7,158,326,53,'outside']],
  tracks:[[[8,37],[332,37]]],points,
  marks:[[stepsX,79,'stairs','down'],[exitX,186,'exit']],
  labels:[...sides(left,right),[exitX-58,131,via,12],[exitX-70,186,label,12]]}
 if(shimo){
  p.labels.push([292,131,'トイレ',12],[61,130,'1番ホーム',12])
 }else{
  p.marks.push([exitX,132,'gate'])
  p.labels.push([61,131,'1番ホーム',12],[289,186,'スロープ',12])
 }
 return p
}

function kawaradaBank(){
 return [
  {floor:'築堤上',h:142,start:'3・4番ホーム',end:'津寄りの階段',
   title:'伊勢線ホームの津寄りの端まで進む',link:'階段で線路下の通路へ下りる',
   areas:[[7,45,326,58,'platform']],tracks:[[[8,34],[332,34]],[[8,114],[332,114]]],
   points:[[111,74],[302,74]],marks:[[302,74,'stairs','down']],
   labels:[[73,16,'四日市方面'],[284,16,'津方面'],[162,130,'3・4番ホーム',12]]},
  {floor:'通路階',h:168,start:'伊勢線の階段下',end:'跨線橋への階段',
   title:'階段を下りて右へ。伊勢線の下をくぐり、関西線の跨線橋へ',
   link:'階段で跨線橋へ上がる',
   areas:[[12,14,190,56,'hall'],[146,60,56,99,'hall']],
   points:[[49,41],[174,41],[174,133]],marks:[[49,41,'stairs','down'],[174,133,'stairs','up']],
   labels:[[68,90,'伊勢線から'],[268,58,'線路下の通路'],[257,132,'跨線橋へ']]}
 ]
}

function localBridges(name,label,nums){
 if(name==='落合川'){
  if(label!=='西側の道路'||nums.some(n=>![1,2].includes(n)))return
  const data={left:'坂下',right:'中津川',far:'島式ホーム',near:'待合室',tip:'中津川',kind:'跨線橋'}
  const out=landing(label)
  out.title='手書きの駅名標がある待合室を目印に、木曽川側の道路へ'
  out.areas.push([22,8,88,54,'room'])
  out.labels[0]=[67,34,'待合室']
  out.labels.push([69,93,'木曽川側'])
  return [platformAccess(data),passage(data),out]
 }
 const shimo=name==='下庄'
 if(label!==(shimo?'駅の東側':'駅の西側')||nums.some(n=>n<1||n>(shimo?2:4)))return
 const groups=(shimo?[[1],[2]]:[[1],[2],[3,4]]).filter(group=>!nums.length||group.some(n=>nums.includes(n)))
 return groups.flatMap(([number])=>{
  const cards=[]
  const data={left:shimo?'一身田':'南四日市',right:shimo?'亀山':'河曲',
   far:'2番ホーム',near:'1番ホーム',tip:shimo?'亀山':'南四日市',kind:'跨線橋'}
  if(number===2)cards.push(platformAccess(data),passage(data))
  if(number===3){
   const bridge=passage({...data,far:'伊勢線側'})
   bridge.title='2番ホームを通り過ぎて、1番ホームへ下りる'
   bridge.labels[2][2]='伊勢線から'
   bridge.labels.push([254,114,'2番ホーム'])
   cards.push(...kawaradaBank(),bridge)
  }
  cards.push(sideExit(shimo,number!==1,label))
  if(groups.length>1)cards[0].alternative=(number===3?'3・4':number)+'番ホームで降りたら'
  return cards
 })
}

export function jrLocalPlans(ride,info,lift,areas,railExits){
 const name=ride?.to?.name,label=info?.origin?.name||info?.label
 if(ride?.op!=='JR'||lift||!name||!label||info.way?.path?.length||info.estimated||info.board?.liftNote||
    /新幹線/.test(ride.name||ride.line))return
 const kind=Object.keys(layouts).find(k=>Object.hasOwn(layouts[k],name))
 const solo=Object.keys(directLayouts).find(k=>Object.hasOwn(directLayouts[k],name))
 const north=['伊勢市','松阪'].includes(name)&&label==='近鉄側（北口）'
 const other=Object.hasOwn(linkStations,name)||['三ヶ根','三河塩津','下地','新堂','弁天島','長泉なめり','駿河小山','本長篠'].includes(name)
 const bridge=['下庄','河原田','落合川'].includes(name)
 if(!(kind||solo||north||other||bridge)||!railExits?.stations?.some(s=>s.operator==='JR'&&s.name===name&&s.exits.some(x=>x.name===label)))return
 if(name==='飛騨一ノ宮'&&label!=='駅の南側'||name==='徳和'&&label!=='駅の西側')return
 const nums=String(ride.arrivalPlatform??'').normalize('NFKC').match(/\d+/g)?.map(Number)||[]
 if(bridge)return localBridges(name,label,nums)
 if(north){
  if(nums.some(n=>!(name==='松阪'?[1,3,4,5]:[1,2,3]).includes(n)))return
  return northAccess(name,label)
 }
 if(nums.some(n=>n<1||n>(other?name==='長泉なめり'?1:2:4)))return
 if(other){
  const routes=railRoutes(ride,info,railExits)
  if(routes.length)return sharedAccess(name,label,nums,routes)
  return
 }
 if(solo){
  if(name==='井関'&&label!=='駅の南側')return
  const routes=railRoutes(ride,info,railExits)
  if(routes.length===1)return directPlans(name,label,solo,routes[0],nums)
  return
 }
 const south=name==='武並'&&label==='南口'
 const [left,right,landmark,tip]=(south?'釜戸 恵那 南口改札機':layouts[kind][name]).split(' ')
 const routes=railRoutes({...ride,arrivalPlatform:null},info,railExits)
 const direct=routes.find(r=>!r.via.some(([,item])=>item.includes(kind)))
 const across=routes.find(r=>r.via.some(([,item])=>item.includes(kind)))
 if(!direct||!across||routes.length!==2)return
 const numbered=['大内山','久々野','坂祝','徳和'].includes(name)
 const near=numbered?'1番ホーム':direct.via[0][1]==='ホーム'?'出口側ホーム':direct.via[0][1]
 const far=numbered?(['坂祝','徳和'].includes(name)?'2番ホーム':'2・3番ホーム'):across.via[0][1]==='ホーム'?'反対側ホーム':across.via[0][1]
 const data={name,label,kind,left,right,landmark,tip,near,far,south}
 const options=railRoutes(ride,info,railExits).filter(r=>{
  if(!numbered||!nums.length)return true
  const connected=r.via.some(([,item])=>item.includes(kind))
  return nums.some(n=>connected?n===2||n===3&&['大内山','久々野'].includes(name):n===1)
 })
 const cards=options.flatMap(route=>{
  const crossed=route.via.some(([,item])=>item.includes(kind))
  const plans=[]
  if(crossed&&kind==='構内踏切')plans.push(crossing(data))
  else{
   if(crossed)plans.push(platformAccess(data),passage(data))
   const west=name==='可児'&&label==='東西自由通路の西側'
   const out=hall(west?{...data,label:'東側の広場'}:data,plans.at(-1)?.end)
   if(name==='杉原')out.hint='木造駅舎はホームより一段高い位置です。'
   if(name==='上呂')out.hint='木造駅舎はホームより低い位置です。'
   plans.push(out)
   if(west){
    out.link='改札の外で自由通路へ上がる'
    plans.push(...walkway('東西自由通路を西へ渡る','東側の広場','西側の出口',label))
   }
  }
  if(south)plans.push({floor:'出口階',h:123,start:'階段下',end:'南口',title:'階段を下りて南口へ',
   areas:[[88,8,164,65,'hall'],[5,73,330,44,'outside']],points:[[170,31],[170,95]],
   marks:[[170,31,'stairs','down'],[170,95,'exit']],labels:[[86,31,'階段下'],[241,95,'南口']]})
  if(options.length>1)plans[0].alternative=route.title
  return plans
 })
 return cards.length?cards:undefined
}
