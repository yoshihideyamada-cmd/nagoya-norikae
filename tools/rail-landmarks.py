"""Build station-area landmarks offline. Inputs and license in docs/rail-landmarks.md."""
import argparse
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
import re
import unicodedata

import osmium as osm
from shapely.geometry import LineString, Point, Polygon

DATA = Path(__file__).resolve().parents[1] / 'data'
DX, DY = 91200, 111200  # Same local coordinates as station-areas.py.
RADIUS = 180
ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'trunk', 'unclassified',
         'living_street', 'pedestrian'}
AMENITIES = {'bank', 'post_office', 'library', 'police', 'fire_station', 'hospital',
             'clinic', 'pharmacy', 'townhall', 'community_centre', 'theatre', 'cinema',
             'bus_station', 'school', 'college', 'university', 'fuel', 'place_of_worship',
             'restaurant', 'fast_food', 'cafe', 'toilets', 'kindergarten', 'dentist',
             'nursing_home', 'childcare', 'arts_centre', 'public_bath'}
SHOPS = {'convenience', 'supermarket', 'department_store', 'mall', 'chemist', 'drugstore',
         'bakery', 'books', 'electronics', 'optician', 'variety_store'}
NAMES = osm.filter.KeyFilter('name:ja', 'name')


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def landmark(t, node):
    name = (t.get('name:ja') or t.get('name') or '').strip()
    if (not name or len(name) > 20 or re.fullmatch(r'[0-9０-９\W_]+(?:番のりば)?', name)
            or re.search(r'[\x00-\x1f;]|撤去|駅構内|改札内|廃止|建設中|月極|専用駐車場|仮称|臨時', name)
            or name.startswith('旧') and not t.get('highway')
            # Some surveyed names may no longer match the signs. Omit rather
            # than replacing them with a guessed current brand or tenant.
            or re.search(r'愛知銀行|中京銀行|三重銀行|第三銀行|サークルK|サンクス|名鉄グランドホテル', name)
            or t.get('indoor') not in (None, 'no') or t.get('location') in {'underground', 'indoor'}
            or t.get('level') not in (None, '0') or t.get('layer') not in (None, '0')
            or t.get('access') in {'private', 'no'} or t.get('tunnel') not in (None, 'no')
            or t.get('disused') == 'yes' or t.get('construction')):
        return
    hw, amenity, shop = t.get('highway'), t.get('amenity'), t.get('shop')
    if hw == 'bus_stop' or (t.get('public_transport') == 'platform' and t.get('bus') == 'yes'):
        return name, 'bus', 0
    if node and hw in {'traffic_signals', 'traffic_signals;crossing'}:
        return name if '交差点' in name else name+'交差点', 'street', 7
    if not node and hw in ROADS and t.get('area') != 'yes':
        return name, 'street', 29
    if shop in SHOPS or amenity in {'restaurant', 'fast_food', 'cafe', 'pharmacy'}:
        return name, 'shop', 3 if shop in {'convenience', 'department_store', 'supermarket'} else 16
    if amenity in {'parking', 'bicycle_parking'}:
        if t.get('parking') in {'underground', 'lane'}:
            return
        return name, 'parking', 16 if amenity == 'bicycle_parking' else 33
    if (amenity in AMENITIES or t.get('office') == 'government'
            or t.get('tourism') in {'museum', 'hotel'} or t.get('information') == 'office'
            or t.get('artwork_type') == 'statue'
            or (not node and t.get('leisure') in {'park', 'stadium'})):
        return name, 'facility', 5 if amenity in {'post_office', 'police', 'bus_station'} else 12
    if t.get('railway') == 'level_crossing':
        return name, 'other', 25


def landmarks(stations, extracts, pbf):
    grid, options = defaultdict(set), defaultdict(list)
    interiors = defaultdict(list)
    # 0.004° cells cover at least 360 m across in this area.
    def cell(lat, lon):
        return int(lat * 250), int(lon * 250)

    for key, station in stations.items():
        for kind in ('building', 'platform'):
            for path in station.get(kind, []):
                points = list(zip(path[::2], path[1::2]))
                if len(points) >= 4 and points[0] == points[-1]:
                    interiors[key].append(Polygon(points))
        a, b = cell(station['lat'], station['lon'])
        for i in range(a-1, a+2):
            for j in range(b-1, b+2):
                grid[i, j].add(key)

    def add(key, x, y, feature):
        x, y = round(x), round(y)
        dist = math.hypot(x, y)
        if dist > RADIUS:
            return
        name, kind, penalty = feature
        if kind in {'shop', 'facility', 'parking'}:
            # A name without a floor tag can be inside a multi-storey station.
            if dist < 22 or any(p.covers(Point(x, y)) for p in interiors[key]):
                return
        if kind == 'street' and dist < 12:
            return
        options[key].append((dist + penalty, x, y, name, kind))

    def node(lat, lon, tags):
        keys = grid.get(cell(lat, lon))
        if not keys:
            return
        point = landmark(tags, True)
        if point:
            for key in keys:
                s = stations[key]
                add(key, (lon-s['lon'])*DX, (s['lat']-lat)*DY, point)

    def way(latlon, feature):
        if len(latlon) < 2:
            return
        road = feature[1] == 'street'
        if not road and (len(latlon) < 4 or latlon[0] != latlon[-1]):
            return
        keys = set()
        for pt in latlon:
            keys.update(grid.get(cell(*pt), ()))
        for key in keys:
            s = stations[key]
            coords = [((lon-s['lon'])*DX, (s['lat']-lat)*DY) for lat, lon in latlon]
            if road:
                line = LineString(coords)
                # Anchor the road label to the actual road, not its bounding box.
                pt = line.interpolate(line.project(Point(0, 0)))
            else:
                poly = Polygon(coords)
                l, t, r, b = poly.bounds
                if r-l > 145 or b-t > 145 or not poly.is_valid or poly.area < 1:
                    continue
                pt = poly.representative_point()
            add(key, pt.x, pt.y, feature)

    # The same station survey extracts used in tools/station-areas.py.
    for region in ('chubu', 'kansai'):
        for _, lat, lon, tags in read(extracts / (region + '-ns.json')):
            node(lat, lon, tags)
        for _, nodes, tags in read(extracts / (region + '-ws.json')):
            feature = landmark(tags, False)
            if feature:
                way([(lat, lon) for _, lat, lon in nodes], feature)

    # Other named POIs such as stores and civic buildings were excluded from the
    # railway extracts. Only retain node locations for relevant closed ways.
    buildings, refs, coords = [], set(), {}
    for w in osm.FileProcessor(str(pbf), osm.osm.WAY).with_filter(NAMES).with_filter(
            osm.filter.KeyFilter('shop', 'amenity', 'tourism', 'leisure', 'office')):
        if not 4 <= len(w.nodes) <= 250 or not w.is_closed():
            continue
        feature = landmark(w.tags, False)
        if not feature or feature[1] == 'street':
            continue
        ids = [n.ref for n in w.nodes]
        refs.update(ids)
        buildings.append((ids, feature))
    for n in osm.FileProcessor(str(pbf), osm.osm.NODE).with_filter(osm.filter.IdFilter(refs)):
        if n.location.valid() and cell(n.location.lat, n.location.lon) in grid:
            coords[n.id] = (n.location.lat, n.location.lon)
    for ids, feature in buildings:
        if all(i in coords for i in ids):
            way([coords[i] for i in ids], feature)
    for n in osm.FileProcessor(str(pbf), osm.osm.NODE).with_filter(NAMES):
        if n.location.valid():
            node(n.location.lat, n.location.lon, n.tags)
    return options


def choose(candidates):
    # Spread across kinds and avoid superimposing a stop, a sign and a shop.
    chosen, used = [], set()
    seen = Counter()
    for _ in range(10):
        def score(p):
            base, x, y, name, kind = p
            return base + 33*seen[kind], x, y, name, kind
        for _, x, y, name, kind in sorted(candidates, key=score):
            key = re.sub(r'[\s・]', '', unicodedata.normalize('NFKC', name)).lower()
            keys = {key}
            if kind == 'bus':
                keys.add(re.sub(r'総合駅|駅', '', key))
            if (keys & used or seen[kind] >= (2 if kind in {'parking', 'bus'} else 4)
                    or any(math.hypot(x-a, y-b) < 10 for a, b, *_ in chosen)):
                continue
            used.update(keys)
            chosen.append([x, y, name, kind])
            seen[kind] += 1
            break
        else:
            break
    return chosen


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('extracts', type=Path)
    parser.add_argument('chubu_pbf', type=Path)
    args = parser.parse_args()
    stations = read(DATA / 'station-areas.json')['stations']
    data = landmarks(stations, args.extracts, args.chubu_pbf)
    result = {key: choose(data[key]) for key in stations}
    output = {'source': '© OpenStreetMap contributors (ODbL)', 'stations': result}
    (DATA / 'rail-landmarks.json').write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n',
                                              encoding='utf8', newline='\n')
    for op in ('JR', '名鉄', '近鉄', '地下鉄'):
        items = [v for k, v in result.items() if k.startswith(op+':')]
        print(op, sum(map(bool, items)), '/', len(items), Counter(kind for row in items for *_, kind in row))
