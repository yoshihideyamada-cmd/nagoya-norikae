"""Build compact OSM station surroundings offline, independently of npm run build.

python tools/station-areas.py ../rail-osm --subway-pbf ../chubu.osm.pbf

The first folder contains {chubu,kansai}-{ns,ws}.json. Each node is
[id,lat,lon,tags] and each way is [id,[[ref,lat,lon],...],tags]. These extracts
cover railStations only. Read subway data and fill missing Chubu tracks from Geofabrik's PBF
(requires osmium), or use --subway-dir with subway-{ns,ws}.json in that format.
An optional --cache-dir saves the subway extract for future offline builds.

Source: https://download.geofabrik.de/asia/japan.html
© OpenStreetMap contributors, https://www.openstreetmap.org/copyright (ODbL).
"""
import argparse
import json
from collections import defaultdict
from math import floor
from pathlib import Path


DATA = Path(__file__).resolve().parent.parent / 'data'
DX, DY = 91200, 111200


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write(path, data):
    path.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf-8')


def extract_subway(path, cache, stops):
    """Read just the vicinity of the subway network from a local PBF."""
    import osmium as osm

    # Allow long platforms and off-centre exits. A second, precise clip is
    # applied per station. Keep every vertex of ways crossing the coarse grid.
    cells = {(floor(s['lon']*100) + i, floor(s['lat']*100) + j)
             for s in stops for i in range(-1, 2) for j in range(-1, 2)}
    def nearby(pt):
        return pt.valid() and (pt.x//100000, pt.y//100000) in cells

    keys = ('railway', 'highway', 'public_transport', 'building', 'barrier',
            'amenity', 'indoor', 'access', 'name', 'train', 'bus', 'area',
            'level', 'layer', 'ref', 'tunnel', 'operator', 'location')
    def tags(obj):
        return {k: v for k, v in obj.tags if k in keys}

    nodes, ways = [], []
    nf = osm.filter.TagFilter(('railway','subway_entrance'),('railway','train_station_entrance'),
                              ('amenity','ticket_validator'),('barrier','ticket_gate'),
                              ('highway','elevator'),('highway','steps'))
    for n in osm.FileProcessor(str(path), osm.osm.NODE).with_filter(nf):
        if nearby(n.location):
            nodes.append([n.id, n.location.lat, n.location.lon, tags(n)])
    print('Subway nodes', len(nodes), flush=True)
    groups = {'railway': RAIL | {'station','platform'},
              'highway': ROADS | FOOT | {'steps', 'elevator'},
              'public_transport': {'platform','station'}, 'building': STATION_BUILDINGS,
              'indoor': {'corridor'}}
    wf = osm.filter.TagFilter(*[(k,v) for k, values in groups.items() for v in values])
    proc = osm.FileProcessor(str(path), osm.osm.NODE | osm.osm.WAY)
    proc = proc.with_locations('sparse_mem_array').with_filter(osm.filter.EntityFilter(osm.osm.WAY))
    # Include station buildings without keeping all building outlines.
    for w in proc.with_filter(wf):
        if len(w.nodes) < 2:
            continue
        if not (nearby(w.nodes[0].location) or nearby(w.nodes[-1].location)
                or nearby(w.nodes[len(w.nodes)//2].location)
                or (w.tags.get('railway') in RAIL and any(nearby(n.location) for n in w.nodes))):
            continue
        points = [[n.ref, n.location.lat, n.location.lon] for n in w.nodes if n.location.valid()]
        ways.append([w.id, points, tags(w)])
    print('Subway ways', len(ways), flush=True)
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
        write(cache / 'subway-ns.json', nodes)
        write(cache / 'subway-ws.json', ways)
    return nodes, ways


STATION_BUILDINGS = {'train_station', 'train_station_entrance', 'station', 'railway_station', 'transportation'}
RAIL = {'rail','light_rail','subway','tram','narrow_gauge','monorail'}
FOOT = {'path','footway','corridor','pedestrian'}
ROADS = {'primary','secondary','tertiary','trunk','motorway','living_street','residential',
         'unclassified','service','road','busway','primary_link','secondary_link',
         'tertiary_link','trunk_link','motorway_link'}


def feature(t):
    rail, road = t.get('railway'), t.get('highway')
    if rail in RAIL:
        return 'rail'
    if rail == 'platform' or (t.get('public_transport') == 'platform' and t.get('train') == 'yes'):
        return 'platform'
    if rail == 'station' or t.get('building') in STATION_BUILDINGS:
        return 'building'
    if t.get('access') in ('private', 'no'):
        return None
    if road == 'elevator':
        return 'lift'
    if road == 'steps':
        return 'stairs'
    if road in FOOT or t.get('indoor') == 'corridor':
        return 'walk'
    if road in ROADS:
        return 'road'


def marker(t):
    if t.get('barrier') == 'ticket_gate' or (t.get('amenity') == 'ticket_validator'
                                              and t.get('barrier') in ('gate','turnstile')):
        return 'gate'
    if t.get('access') in ('private', 'no'):
        return None
    if t.get('highway') == 'elevator':
        return 'lift'
    if t.get('highway') == 'steps':
        return 'stairs'
    if t.get('railway') in ('subway_entrance', 'train_station_entrance'):
        return 'entrance'


def intersect(a, b, axis, edge):
    t = (edge - a[axis]) / (b[axis] - a[axis])
    return a[0] + t*(b[0]-a[0]), a[1] + t*(b[1]-a[1])


def edges(bounds):
    left, top, right, bottom = bounds
    return ((0, left, 1), (1, top, 1), (0, right, -1), (1, bottom, -1))


def polygon(points, bounds):
    """Clip closed outlines to the frame, preserving their fill."""
    ring = points[:-1]
    for axis, edge, sign in edges(bounds):
        if not ring:
            return
        new = []
        a = ring[-1]
        for b in ring:
            ia = (a[axis] - edge)*sign >= 0
            ib = (b[axis] - edge)*sign >= 0
            if ia != ib:
                new.append(intersect(a, b, axis, edge))
            if ib:
                new.append(b)
            a = b
        ring = new
    if len(ring) >= 3:
        yield ring + [ring[0]]


def lines(points, bounds):
    """Clip each span separately. Never join across an off-screen section."""
    part = []
    limits = edges(bounds)
    for a, b in zip(points, points[1:]):
        for axis, edge, sign in limits:
            ia = (a[axis] - edge)*sign >= 0
            ib = (b[axis] - edge)*sign >= 0
            if not ia and not ib:
                break
            if not ia:
                a = intersect(a, b, axis, edge)
            elif not ib:
                b = intersect(a, b, axis, edge)
        else:
            if part and part[-1] != a:
                yield part
                part = []
            if not part:
                part.append(a)
            part.append(b)
    if part:
        yield part


def simplify(points):
    """Remove intermediate vertices within 0.7 metres of the straight span."""
    if len(points) <= 2:
        return points
    x, y = points[0]
    dx, dy = points[-1][0]-x, points[-1][1]-y
    length2 = dx*dx + dy*dy
    farthest = 0.7**2
    split = None
    for i, (px, py) in enumerate(points[1:-1], 1):
        u, v = px-x, py-y
        t = min(1, max(0, (u*dx+v*dy) / length2)) if length2 else 0
        d2 = (u-t*dx)**2 + (v-t*dy)**2
        if d2 > farthest:
            farthest, split = d2, i
    if split is None:
        return [points[0], points[-1]]
    return simplify(points[:split+1])[:-1] + simplify(points[split:])


def station(stop, exits):
    lat, lon = stop['lat'], stop['lon']
    b = [-100,-100,100,100]
    for e in exits:
        if e.get('lat') is None or e.get('lon') is None:
            continue
        x, y = round((e['lon']-lon)*DX), round((lat-e['lat'])*DY)
        b = [min(b[0], x-25), min(b[1], y-25), max(b[2], x+25), max(b[3], y+25)]
    return {'lat':lat, 'lon':lon, 'b':b}


def grid_cells(x0, y0, x1, y1):
    for i in range(floor(x0*400), floor(x1*400)+1):
        for j in range(floor(y0*400), floor(y1*400)+1):
            yield i, j


def index_stations(stations):
    grid = defaultdict(list)
    for key, s in stations.items():
        x0, y0, x1, y1 = s['b']
        lat, lon = s['lat'], s['lon']
        for cell in grid_cells(lon+x0/DX, lat-y1/DY, lon+x1/DX, lat-y0/DY):
            grid[cell].append(key)
    return grid


def add_mark(s, x, y, kind):
    x, y = round(x), round(y)
    l, t, r, b = s['b']
    if l <= x <= r and t <= y <= b:
        s.setdefault('marks', set()).add((x, y, kind))


def add_shape(s, coords, kind, bounds):
    lat, lon = s['lat'], s['lon']
    x0, y0, x1, y1 = bounds
    l, t, r, b = s['b']
    if ((x1-lon)*DX < l or (x0-lon)*DX > r or
            (lat-y0)*DY < t or (lat-y1)*DY > b):
        return
    points = [((x-lon)*DX, (lat-y)*DY) for x, y in coords]
    closed = len(points) > 3 and points[0] == points[-1]
    if kind == 'lift':
        add_mark(s, ((x0+x1)/2-lon)*DX, (lat-(y0+y1)/2)*DY, kind)
        return
    if kind == 'building' and not closed:
        return
    area = closed and kind in ('platform','building')
    for part in (polygon if area else lines)(points, s['b']):
        rounded = []
        for x, y in simplify(part):
            point = round(x), round(y)
            if not rounded or rounded[-1] != point:
                rounded.append(point)
        if len(rounded) < (4 if area else 2):
            continue
        if area and len(set(rounded)) < 3:
            continue
        encoded = tuple(v for pt in rounded for v in pt)
        s.setdefault(kind, set()).add(encoded)


def add_extract(stations, grid, nodes, ways):
    for _, lat, lon, tags in nodes:
        kind = marker(tags)
        if kind:
            for key in grid.get((floor(lon*400), floor(lat*400)), ()):
                s = stations[key]
                add_mark(s, (lon-s['lon'])*DX, (s['lat']-lat)*DY, kind)
    for _, path, tags in ways:
        kind = feature(tags)
        if not kind or len(path) < 2:
            continue
        coords = [(lon, lat) for _, lat, lon in path]
        xs, ys = zip(*coords)
        bounds = min(xs), min(ys), max(xs), max(ys)
        keys = {k for cell in grid_cells(*bounds) for k in grid.get(cell, ())}
        for key in keys:
            add_shape(stations[key], coords, kind, bounds)


def files(folder, name):
    return read(folder / (name+'-ns.json')), read(folder / (name+'-ws.json'))


# OSM node sequences checked against the station guides. A path is an overview
# of the public passages, not a step-free route or a drawing of each landing.
# https://www.kotsu.city.nagoya.jp/rp/reader/trp0001109.htm
# https://www.kotsu.city.nagoya.jp/rp/reader/trp0001081.htm
# Do not interpolate disconnected entrances, unclear turns or switchbacks.
ROUTES = {
    '久屋大通': {
        '西改札口': {
            '1': [11881114084,11881114085,11881114087,11881114107,11881114104,9337801483],
            '2': [11881114084,11881114085,11881114087,11881114106,11881114103,9337801482],
            '3': [11881114084,11881114085,11881114086,11881114091,11881114092,9337801481],
            '4': [11881114084,11881114085,11881114086,11881114090,11881114089,9337801480],
        },
        '北改札口': {
            '1A': [11881114158,11881114140,11881114141,11881114176],
            '1B': [11881114158,11881114140,11881114141,11881114168],
            '2A': [11881114158,11881114140,11881091568,11881114193],
        },
        '南改札口': {
            '3A': [11881114118,11881114119,11881114120,11881114129,11881114150],
            '3B': [11881114118,11881114119,11881114120,11881114129,11881114144],
            '4A': [11881114118,11881114119,11881114120,11881114121,11881114133],
            '4B': [11881114118,11881114119,11881114120,11881114121,11881114124],
        },
    },
    '上前津': {
        '南改札口': {
            '2': [11881590703,11881571361,11881571360,11881571359,1966014923],
            '3': [11881590703,11881571361,11881571360,11881571359,3237518544],
            '4': [11881590703,11881571361,11881571358,11881571338,1943771386],
        },
        '西改札口': {
            '5': [11881571362,11881571363,11881571364,11881590678,1943771835],
            '6': [11881571362,11881571363,11881571364,11881590679,1943772160],
            '7': [11881571362,11881571363,11881571339,11881571340,11881571342,1990941349],
            '8': [11881571362,11881571363,11881571339,11881571340,11881571341,1977695123],
        },
    },
}


def add_routes(stations, entrances, nodes, ways):
    tags = {i:t for i, _, _, t in nodes}
    points = {}
    edges = set()
    for _, path, t in ways:
        if feature(t) not in ('walk','stairs') or not (
                t.get('tunnel') == 'yes' or t.get('level') == '-1' or t.get('layer') == '-1'):
            continue
        for i, lat, lon in path:
            points[i] = lat, lon
        for a,b in zip(path,path[1:]):
            edges.add((a[0], b[0]))
            edges.add((b[0], a[0]))
    for name, gates in ROUTES.items():
        s = stations['地下鉄:'+name]
        for gate, routes in gates.items():
            for number, path in routes.items():
                g, e = tags.get(path[0], {}), tags.get(path[-1], {})
                if (g.get('name') != gate or marker(g) != 'gate' or marker(e) != 'entrance'
                        or not (e.get('ref') == number or e.get('name') == name+number+'番出入口')
                        or not all(edge in edges for edge in zip(path,path[1:]))):
                    raise ValueError(f'Recheck changed OSM passage: {name} {gate} {number}')
                exit_info = entrances[name][number]
                lat, lon = points[path[-1]]
                if ((lat-exit_info['lat'])*DY)**2 + ((lon-exit_info['lon'])*DX)**2 > 3**2:
                    raise ValueError(f'Exit position mismatch: {name} {number}')
                xy = []
                for node in path:
                    lat, lon = points[node]
                    x, y = round((lon-s['lon'])*DX), round((s['lat']-lat)*DY)
                    if not (s['b'][0] <= x <= s['b'][2] and s['b'][1] <= y <= s['b'][3]):
                        raise ValueError(f'Passage outside map: {name} {gate} {number}')
                    xy.extend([x,y])
                s.setdefault('routes', {}).setdefault(gate, {})[number] = xy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rail_dir', type=Path)
    subway = parser.add_mutually_exclusive_group(required=True)
    subway.add_argument('--subway-pbf', type=Path)
    subway.add_argument('--subway-dir', type=Path)
    parser.add_argument('--cache-dir', type=Path)
    parser.add_argument('--output', type=Path, default=DATA/'station-areas.json')
    args = parser.parse_args()
    stops = read(DATA/'stations.json')
    exits = {s['operator']+':'+s['name']:s['gates']+s['exits']
             for s in read(DATA/'rail-exits.json')['stations']}
    rail = {}
    for s in stops['railStations']:
        key = s['op']+':'+s['name']
        rail[key] = station(s, exits[key])
    grid = index_stations(rail)
    for region in ('chubu','kansai'):
        add_extract(rail, grid, *files(args.rail_dir, region))
    entrances = read(DATA/'station-guide.json')['exits']
    metro = {'地下鉄:'+s['name']:station(s, entrances[s['name']].values()) for s in stops['stops']}
    # The original rail extracts can miss long ways whose end nodes fall outside
    # the extraction window. Fetch only absent tracks, never replace earlier ones.
    missing = {k:s for k,s in rail.items() if 'rail' not in s}
    if args.subway_pbf:
        raw = extract_subway(args.subway_pbf, args.cache_dir, stops['stops']+list(missing.values()))
    else:
        raw = files(args.subway_dir, 'subway')
    add_extract(metro, index_stations(metro), *raw)
    add_routes(metro, entrances, *raw)
    if missing:
        add_extract(missing, index_stations(missing), (),
                    (w for w in raw[1] if feature(w[2]) == 'rail'))

    # Maps use integer metres from each station centre, with x east / y south.
    # An absent layer is empty. Marks are [x,y,type], paths are [x,y,...].
    stations = {**rail, **metro}
    for key, s in stations.items():
        if len(s) == 3:
            raise ValueError('No mapped features: '+key)
        for layer in s:
            if isinstance(s[layer], set):
                s[layer] = sorted(s[layer])
    write(args.output, {'source':'© OpenStreetMap contributors (ODbL)', 'stations':stations})
    print(len(stations), 'stations,', args.output.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
