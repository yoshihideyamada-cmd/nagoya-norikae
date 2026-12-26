"""Review actual platform/crossing geometry against the station register.
python tools/plan-survey.py ../rail-osm ../plan-gis/survey129.json
Input and source licensing: see tools/station-areas.py. No network calls.
"""
import json,sys,math
from collections import defaultdict,Counter
from pathlib import Path
from shapely.geometry import LineString,Point
def read(f):return json.loads(Path(f).read_text(encoding='utf8'))
data=Path(__file__).resolve().parents[1]/'data'
root=Path(sys.argv[1])
areas=read(data/'station-areas.json')['stations']
exits=read(data/'rail-exits.json')
cells=defaultdict(list)
markers=defaultdict(list)
for part in ['chubu','kansai']:
 for id,path,t in read(root/(part+'-ws.json')):
  if not path or t.get('access') in ('no','private'):continue
  if t.get('railway') not in ['rail','platform','station'] and t.get('highway') not in ('steps','footway','path','pedestrian','corridor') and t.get('building') not in ['train_station','station','railway_station','transportation'] and not t.get('indoor'):continue
  for ij in {(int(y*500),int(x*400)) for _,y,x in path}:cells[ij].append((id,path,t))
 for id,y,x,t in read(root/(part+'-ns.json')):
  if t.get('railway') in ('station','crossing','train_station_entrance') or t.get('barrier') in ('ticket_gate','turnstile') or t.get('amenity')=='ticket_validator' or t.get('highway')=='elevator':
   markers[int(y*500),int(x*400)].append((id,y,x,t))
result={}
for stop in exits['stations']:
 op,name=stop['operator'],stop['name']
 key=op+':'+name
 a=areas[key]
 lat,lon=a['lat'],a['lon']
 def xy(y,x):return [round(91200*(x-lon),1),round(111200*(lat-y),1)]
 cells9=[(int(lat*500)+i,int(lon*400)+j) for i in (-1,0,1) for j in (-1,0,1)]
 origin=Point(0,0)
 dest=[(e['name'],xy(e['lat'],e['lon'])) for e in (stop['exits'] or stop['gates'])]
 tracks=[]
 ways=[]
 marks=[]
 for cell in cells9:
  for nid,y,x,t in markers[cell]:
   pt=xy(y,x)
   if math.hypot(*pt)<=110:marks.append([nid,pt,t.get('railway') or t.get('highway') or 'gate'])
 paths={i:(p,t) for idx in cells9 for i,p,t in cells[idx]}
 for i,(p,t) in paths.items():
  if len(p)<2:continue
  coords=[xy(y,x) for _,y,x in p]
  line=LineString(coords)
  dist=line.distance(origin)
  if dist>125:continue
  if t.get('railway')=='rail' and t.get('service') not in ['siding','spur','yard']:
   if dist<55:tracks.append((dist,line,t.get('operator')))
   continue
  hw=t.get('highway')
  if hw in ('steps','footway','path','pedestrian','corridor') and t.get('area')!='yes' and p[0][0]!=p[-1][0]:
   typ='stairs' if hw=='steps' else 'bridge' if t.get('bridge') in ['yes','viaduct'] or t.get('level')=='1' else 'tunnel' if t.get('tunnel')=='yes' or t.get('level')=='-1' else 'path'
  elif t.get('railway')=='platform':typ='platform'
  elif t.get('building') or t.get('railway')=='station':typ='building'
  else:continue
  ways.append([i,typ,coords,t.get('ref') or t.get('name') or '',[z[0] for z in p]])
 def scores(rec):
  d,_,company=rec
  return d+(50 if company and (('名古屋鉄道' if op=='名鉄' else '近畿日本鉄道' if op=='近鉄' else '旅客鉄道') not in company) else 0)
 track=min(tracks,key=scores)[1] if tracks else None
 axis=None
 if track:
  c=track.project(origin)
  x,y=track.interpolate(max(0,c-30)).coords[0]
  u,v=track.interpolate(min(track.length,c+30)).coords[0]
  axis=round(math.degrees(math.atan2(v-y,u-x))%180)
 result[key]=dict(dest=dest,axis=axis,marks=marks,ways=ways)
Path(sys.argv[2]).write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(result),'stations')
for op in exits['indoor']:
 print(op,Counter(k for key,s in result.items() if key.startswith(op+':') for k in set(w[1] for w in s['ways'])))
