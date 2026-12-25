export const position=p=>p<.18?'いちばん前のほう':p<.40?'前より':p<=.60?'まん中あたり':p<=.82?'後ろより':'いちばん後ろのほう'
export const unknown='この駅の乗る位置はまだ分かりません。まん中に乗ると、どちらの階段にも遠すぎません'
export function railPosition(data,ride,lift,next){
 const entry=data.stations.find(s=>s.operator===ride.op&&s.name===ride.to.name&&s.from===ride.previous)
 if(!entry||'hidden' in entry)return
 const prefix=['osm','figure'].includes(entry.src)?'おおよそ・':''
 const describe=values=>[...new Set(values.map(position))].join(' か ')
 const elevators=lift&&entry.elevators?.filter(Number.isFinite)
 if(elevators?.length)return {text:prefix+describe(elevators),reason:'エレベーターの近く'}
 const groups=new Map()
 for(const {gate='',pos} of entry.spots){
  if(!Number.isFinite(pos))continue
  if(!groups.has(gate))groups.set(gate,[])
  groups.get(gate).push(pos)
 }
 if(!groups.size)return
 const gates=[...groups.keys()]
 const matches=gates.filter(g=>next?.op&&g.includes(next.op))
 const shown=matches.length===1?matches:gates
 const text=shown.map(g=>(g?g+'へ出るなら ':'')+describe(groups.get(g))).join('\n')
 return {text:prefix+text,reason:gates.some(Boolean)?'階段・改札の近く':'階段の近く'}
}
