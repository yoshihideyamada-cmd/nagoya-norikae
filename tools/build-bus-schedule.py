"""名古屋市交通局「市バスGTFS-JPデータ」の配布 ZIP から検索用時刻表を作る。
出典 https://data.bodik.jp/dataset/231002_7109030000_bus-gtfs-jp
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
python tools/build-bus-schedule.py 20260328_bus-gtfs-jp.zip
"""
import csv
import io
import json
import sys
from datetime import date, timedelta
from pathlib import Path
from unicodedata import normalize
from zipfile import ZipFile


def iso(value):
    return date(int(value[:4]), int(value[4:6]), int(value[6:]))


def minutes(value):
    h, m, s = map(int, value.split(':'))
    if not (0 <= h < 30 and 0 <= m < 60 and s == 0):
        raise ValueError(value)
    return 60 * h + m


def schedule(archive):
    def rows(name):
        with archive.open(name + '.txt') as entry:
            yield from csv.DictReader(io.TextIOWrapper(entry, encoding='utf-8-sig'))

    info, = rows('feed_info')
    start, end = iso(info['feed_start_date']), iso(info['feed_end_date'])
    days = [0] * ((end - start).days + 1)
    weekdays = 'monday tuesday wednesday thursday friday saturday sunday'.split()
    services = {}
    for row in rows('calendar'):
        mask = 1 << len(services)
        services[row['service_id']] = mask
        a, b = iso(row['start_date']), iso(row['end_date'])
        for i in range(len(days)):
            day = start + timedelta(days=i)
            if a <= day <= b and row[weekdays[day.weekday()]] == '1':
                days[i] |= mask
    if len(services) > 30:
        raise ValueError('運行日のビット数が範囲外です')
    for row in rows('calendar_dates'):
        mask = services[row['service_id']]
        i = (iso(row['date']) - start).days
        if 0 <= i < len(days):
            if row['exception_type'] == '1':
                days[i] |= mask
            elif row['exception_type'] == '2':
                days[i] &= ~mask
            else:
                raise ValueError(row)

    stops, ids = [], {}
    for row in rows('stops'):
        platform = row['platform_code']
        stops.append([row['stop_name'], float(row['stop_lat']), float(row['stop_lon']),
                      platform if platform.isdecimal() and int(platform) else ''])
        ids[row['stop_id']] = len(stops)  # 1始まり。乗車不可なら負数で記録。
    routes = {r['route_id']: normalize('NFKC', r['route_short_name']) for r in rows('routes')}
    trips = {r['trip_id']: (routes[r['route_id']], r['trip_headsign'], services[r['service_id']], [])
             for r in rows('trips')}
    for row in rows('stop_times'):
        stops_on_trip = trips[row['trip_id']][3]
        code = ids[row['stop_id']]
        if (row['arrival_time'] != row['departure_time'] or row['pickup_type'] not in ('0', '1')
                or row['drop_off_type'] != ('0' if stops_on_trip else '1')
                or int(row['stop_sequence']) != len(stops_on_trip) + 1 or row['stop_headsign']):
            raise ValueError('未対応の停車条件 ' + str(row))
        stops_on_trip.append((code if row['pickup_type'] == '0' else -code, minutes(row['arrival_time'])))

    # 停留所の並びを共用し、便ごとに各区間の所要分を1文字で保持する。
    alphabet = '0123456789abcdefghijklmnopqrstuvwxyz'
    patterns = {}
    for line, headsign, mask, times in trips.values():
        codes, values = zip(*times)
        spans = [b - a for a, b in zip(values, values[1:])]
        if not spans or min(spans) < 0 or max(spans) >= len(alphabet):
            raise ValueError(times)
        profile = ''.join(alphabet[n] for n in spans)
        patterns.setdefault((line, headsign, codes), []).append([mask, values[0], profile])
    return {
        'source': info['feed_publisher_name'] + ' 市バスGTFS-JPデータ（運行日・時刻・停留所を抽出、加工）',
        'url': 'https://data.bodik.jp/dataset/231002_7109030000_bus-gtfs-jp',
        'license': 'CC BY 4.0 https://creativecommons.org/licenses/by/4.0/',
        'version': info['feed_version'], 'start': start.isoformat(), 'end': end.isoformat(),
        'days': days, 'stops': stops,
        'patterns': [[*key, sorted(services)] for key, services in patterns.items()]
    }


if __name__ == '__main__':
    with ZipFile(sys.argv[1]) as archive:
        result = schedule(archive)
    target = Path(__file__).resolve().parents[1] / 'data' / 'bus-schedule.json'
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(result['start'], result['end'], len(result['stops']), len(result['patterns']),
          sum(len(row[3]) for row in result['patterns']))
