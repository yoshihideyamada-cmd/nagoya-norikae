"""名古屋市の6路線の配布zipと内閣府の syukujitsu.csv を同じフォルダに保存し、
python tools/build-subway-schedule.py <フォルダ> で通常ダイヤを再生成する。
地下鉄駅別ポケット時刻表 https://data.bodik.jp/dataset/231002_7107070000_subway-timetable
祝日 https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv
"""
import csv
import io
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from unicodedata import normalize
from zipfile import ZipFile

DATA = Path(__file__).resolve().parents[1] / 'data'
FILES = {
    'H': '20250329_subway-timetable-higashiyamaline_.zip',
    'M': '20250929_subway-timetable-meijoline.zip',
    'E': '20250929_subway-timetable-meikoline.zip',
    'S': '20230916_subway-timetable-sakuradoriline.zip',
    'T': '20240316_subway-timetable-tsurumailine.zip',
    'K': '20240316_subway-timetable-kamiidaline.zip',
}
# 地下鉄の区間内で終点・分岐が変わるものだけを区別する。
# 鶴舞線の * は上小田井からの急行で、地下鉄の駅は通過しない。
LOOP = {'金': 'M01', '大': 'M12', 'ド': 'M13', '名': 'M18',
        '瑞': 'M22', '新': 'M23', '港': 'E07'}
TERMINALS = {
    'H': {'星': 'H18', '岩': 'H03'},
    'S': {'今': 'S08', '野': 'S17'},
    'M': LOOP, 'E': LOOP,
    'T': {'浄': 'T04', '八': 'T15', '岩': '', '豊': '', '扶': '', '犬': ''},
    'K': {'犬': '', '小': ''},
}


def sheets(path):
    with ZipFile(path) as archive:
        for name in archive.namelist():
            if name.endswith('.xlsx'):
                with ZipFile(io.BytesIO(archive.read(name))) as book:
                    strings = [''.join(t.text or '' for t in s.findall('.//{*}t'))
                               for s in ET.fromstring(book.read('xl/sharedStrings.xml'))]
                    workbook = ET.fromstring(book.read('xl/workbook.xml'))
                    for i, sheet in enumerate(workbook.findall('.//{*}sheet'), 1):
                        rows = defaultdict(list)
                        xml = ET.fromstring(book.read(f'xl/worksheets/sheet{i}.xml'))
                        for cell in xml.findall('.//{*}c'):
                            value = cell.findtext('{*}v')
                            if not value:
                                continue
                            if cell.get('t') == 's':
                                value = strings[int(value)]
                            if value.strip():
                                col, row = re.fullmatch(r'([A-Z]+)([0-9]+)', cell.get('r')).groups()
                                rows[int(row)].append((col, normalize('NFKC', value).strip()))
                        yield {'上り': 'up', '下り': 'down'}[sheet.get('name')], rows


def column(name):
    idx = 0
    for ch in name:
        idx = idx * 26 + ord(ch) - 64
    return idx


def read_table(rows):
    if rows[3] != [('B', '平日'), ('AX', '土曜・日曜・休日')]:
        raise ValueError(rows[3])
    days = [[], []]
    hour = None
    for line, cells in sorted(rows.items()):
        if line <= 3:
            continue
        row = {column(key): value for key, value in cells}
        if row.get(2) == '備考':
            break
        if 2 in row:
            if row.pop(50) != row[2]:
                raise ValueError(cells)
            hour = int(row.pop(2))
            if hour < 4:
                hour += 24
        # B/AX は時間、E/BA から3列ずつが分。その左隣は行先記号。
        # 本数の多い時間帯は時の見出しが結合されて複数行にまたがる。
        for index, first in enumerate((5, 53)):
            for col in range(first, first + 45, 3):
                if col not in row:
                    continue
                minute = int(row.pop(col))
                if not 0 <= minute < 60:
                    raise ValueError(cells)
                days[index].append((60 * hour + minute, row.pop(col - 1, '')))
        if row:
            raise ValueError(row)
    for service in days:
        if not service or [x[0] for x in service] != sorted(x[0] for x in service):
            raise ValueError(rows[1])
    return days


def schedule(folder):
    stations = json.loads((DATA / 'stations.json').read_text(encoding='utf8'))
    codes = {(s['code'][0], s['name']): s['code'] for s in stations['stops']}
    codes['E', '金山'] = 'M01'
    times = {}
    for symbol, filename in FILES.items():
        for direction, rows in sheets(folder / filename):
            name = dict(rows[1])['L'].split('駅 (')[0]
            code = codes[symbol, name]
            if (code, direction) in {('K01', 'up'), ('T01', 'up'), ('T20', 'down')}:
                continue  # 地下鉄終端から名鉄だけに向かう列車
            day_types = []
            for day in read_table(rows):
                by_terminal = defaultdict(list)
                for minute, marker in day:
                    terminal = TERMINALS[symbol][marker.removeprefix('*')] if marker else ''
                    by_terminal[terminal].append(minute)
                day_types.append(by_terminal)
            directions = times.setdefault(code, {})
            # 金山は名城線と名港線の両方の資料に掲載されている。
            if directions.setdefault(direction, day_types) != day_types:
                raise ValueError(f'{code} {direction} 時刻が資料間で不一致')
    expected = {(code, direction) for line in stations['lines'].values()
                for direction in ('up', 'down') for code in line[direction][:-1]}
    actual = {(code, direction) for code, dirs in times.items() for direction in dirs}
    if expected != actual:
        raise ValueError(f'駅・方面の不一致 {expected ^ actual}')
    with (folder / 'syukujitsu.csv').open(encoding='cp932', newline='') as stream:
        calendar = csv.reader(stream)
        next(calendar)
        holidays = [datetime.strptime(row[0], '%Y/%m/%d').date().isoformat() for row in calendar]
    return {
        'source': '名古屋市「地下鉄駅別ポケット時刻表」を加工（CC BY 4.0）',
        'url': 'https://data.bodik.jp/dataset/231002_7107070000_subway-timetable',
        'license': 'https://creativecommons.org/licenses/by/4.0/',
        'files': FILES,
        'holidaySource': '内閣府「国民の祝日について」から加工',
        'holidayURL': 'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html',
        'holidays': [d for d in holidays if '2026' <= d[:4] <= '2027'],
        'times': times,
    }


if __name__ == '__main__':
    timetable = schedule(Path(sys.argv[1]))
    output = DATA / 'subway-schedule.json'
    output.write_text(json.dumps(timetable, ensure_ascii=False, separators=(',', ':')) + '\n',
                      encoding='utf8')
