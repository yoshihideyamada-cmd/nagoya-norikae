# 地下鉄の出口と改札内の乗り換え

2026年12月の照合記録。対象は `data-src/station-guide.json` の地下鉄87駅。出口の座標を計295件から388件に増やし、改札と出口の関連を両方向から確認した。件数はアプリに収録した地上への経路を表し、施設内の連絡口や専用エレベーターの全数を表すものではない。

## 地上の出発点

- 名古屋市交通局の各駅の案内で、番号、利用する改札、地上で面する道路や交差点、階段の向きなどを確認。駅探の出口案内も照合に使用した。
- 地図の [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL）の出口、道路、駅舎と、[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)（国土地理院「全国最新写真（シームレス）」）の歩道、階段や上屋を照合した。座標は地上に出た付近から徒歩検索を始めるための概略位置で、現地測量値ではない。航空写真は収録していない。
- 下表で「更新」は、既存地点の位置、出入りできる時間、階段・エレベーターの区別などの変更。各地理院地図はその駅の追加地点の一つを中心に開く。

| 駅 | 追加した出口 | 更新した出口 | 確認用 |
| --- | --- | --- | --- |
| 名古屋 | 5、6、8、9 | 1、4、11、13 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004209.htm)・[駅探](https://ekitan.com/sta-info/station/4455/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17113/136.88472/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 国際センター | 4 | 1、3 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001173.htm)・[駅探](https://ekitan.com/sta-info/station/4146/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17199/136.88909/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 丸の内 | 2、7、8 | 1、4、6 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003942.htm)・[駅探](https://ekitan.com/sta-info/station/4649/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17423/136.8971/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 高岳 | 3、4 | 1、2 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001179.htm)・[駅探](https://ekitan.com/sta-info/station/4316/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17402/136.91671/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 今池 | 2、6、7、10、11 | 1、3、4 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003180.htm)・[駅探](https://ekitan.com/sta-info/station/3879/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17021/136.9374/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 吹上 | 2、3、4、5、6、7 | 1 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001184.htm)・[駅探](https://ekitan.com/sta-info/station/4584/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.15911/136.9355/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 御器所 | 1、2、3、4、6、7、8 | 5 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003175.htm)・[駅探](https://ekitan.com/sta-info/station/4167/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.14973/136.93509/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 桜山 | 3、4、5、6 | 2、8 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0002078.htm)・[駅探](https://ekitan.com/sta-info/station/4187/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.13998/136.93351/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 瑞穂区役所 | 2、3、4 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001190.htm)・[駅探](https://ekitan.com/sta-info/station/4685/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.13151/136.93469/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 新瑞橋 | 4、6 | 1 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001266.htm)・[駅探](https://ekitan.com/sta-info/station/3823/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.11796/136.93679/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 上小田井 | 北口（西側）、北口（南側）、南口（西側）、南口（東側） | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005491.htm)・[駅探](https://ekitan.com/sta-info/station/4020/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.2238/136.8766/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 庄内緑地公園 | 3 | 2 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001076.htm)・[駅探](https://ekitan.com/sta-info/station/4233/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.21581/136.88618/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 大須観音 | エレベーター出口 | 2、3、4 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001098.htm)・[駅探](https://ekitan.com/sta-info/station/3935/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.16054/136.89848/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 上前津 | 12 | 1、3、4、7、8 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001081.htm)・[駅探](https://ekitan.com/sta-info/station/4027/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.15825/136.90667/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 八事 | 1、2、3、4、6 | 5 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001128.htm)・[駅探](https://ekitan.com/sta-info/station/4752/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.1376/136.96344/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 植田 | 3 | 1 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001143.htm)・[駅探](https://ekitan.com/sta-info/station/3893/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.12845/136.98807/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 平針 | 2 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001154.htm)・[駅探](https://ekitan.com/sta-info/station/4578/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.12287/137.00634/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 赤池 | 1、2、3 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001159.htm)・[駅探](https://ekitan.com/sta-info/station/3792/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.12106/137.01837/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 高畑 | 1 | 2、3、5 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000531.htm)・[駅探](https://ekitan.com/sta-info/station/4324/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.14013/136.85315/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 本陣 | 1 | 3 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000609.htm)・[駅探](https://ekitan.com/sta-info/station/4634/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17748/136.86706/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 東山公園 | 1、2、3、4 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000885.htm)・[駅探](https://ekitan.com/sta-info/station/4553/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.16088/136.9722/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 星ヶ丘 | 1、2、3、4、5 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000901.htm)・[駅探](https://ekitan.com/sta-info/station/4621/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.16251/136.98435/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 上社 | 1、2、3、4 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000917.htm)・[駅探](https://ekitan.com/sta-info/station/4030/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17357/137.0065/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 本郷 | 1、2 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000915.htm)・[駅探](https://ekitan.com/sta-info/station/4632/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.17526/137.01253/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 藤が丘 | 1、2、3 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000931.htm)・[駅探](https://ekitan.com/sta-info/station/4593/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.18206/137.021/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 東別院 | 1 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001069.htm)・[駅探](https://ekitan.com/sta-info/station/4552/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.15012/136.90508/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 矢場町 | 2、4、5、6 | 1 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001096.htm)・[駅探](https://ekitan.com/sta-info/station/4759/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.16347/136.90908/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 名古屋城 | 3、5 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001130.htm)・[駅探](https://ekitan.com/sta-info/station/4229/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.18092/136.90568/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 名城公園 | 3 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0002090.htm)・[駅探](https://ekitan.com/sta-info/station/4732/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.18952/136.9043/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 黒川 | 2、3、4 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001135.htm)・[駅探](https://ekitan.com/sta-info/station/4122/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.19758/136.90954/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 大曽根 | 1、2 | 3、6 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001176.htm)・[駅探](https://ekitan.com/sta-info/station/3937/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.19187/136.93839/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| ナゴヤドーム前矢田 | 1、3 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001306.htm)・[駅探](https://ekitan.com/sta-info/station/4459/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.18986/136.94699/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 堀田 | 2 | 3 | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001279.htm)・[駅探](https://ekitan.com/sta-info/station/4629/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.11703/136.92185/&base=seamlessphoto&ls=seamlessphoto&disp=1) |
| 熱田神宮西 | 2、3、4 | — | [交通局](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001287.htm)・[駅探](https://ekitan.com/sta-info/station/4279/exit)・[地理院地図](https://maps.gsi.go.jp/#18/35.12799/136.90692/&base=seamlessphoto&ls=seamlessphoto&disp=1) |

### 誤対応を防ぐための扱い

- 上小田井は北改札・南改札から地上への分岐を区別した。北口は[駅舎](https://www.openstreetmap.org/way/463777000)と国道302号、南口は[西側](https://www.openstreetmap.org/node/13310471713)・[東側](https://www.openstreetmap.org/node/13310471765)を参照。括弧内は同じ改札から向かう先を示す補足。
- 丸の内は [2番](https://www.openstreetmap.org/node/1487268968)・[7番](https://www.openstreetmap.org/node/1487268979)・[8番](https://www.openstreetmap.org/node/1487268962)を交通局の案内と照合。高岳は桜通の北側が西から1・2番、南側が西から4・3番。
- 本郷は西改札の1番と東改札の2番を区別。大須観音は廃止された旧1番への案内をやめ、地上行きエレベーターを独立した出口にした。
- [伏見](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004204.htm)は既に座標のあった7番を改札に接続した。

### 工事による閉鎖

閉鎖期間が分かる場合は `closedDates` の最初と最後の日付をともに含む。延長や早期終了は交通局の発表を確認して更新する。

- [名古屋2番](https://www.kotsu.city.nagoya.jp/rp/subway/TRP0003976.htm)はリニア工事で閉鎖中のため候補から除外。
- [名古屋4番・6番](https://www.kotsu.city.nagoya.jp/rp/subway/TRP0005657.htm)は順に2027年1月11日〜15日、1月18日〜22日。
- [吹上6番・7番](https://www.kotsu.city.nagoya.jp/rp/subway/TRP0005656.htm)は順に2027年1月11日〜15日、1月18日〜22日。
- [名古屋13番](https://www.kotsu.city.nagoya.jp/rp/subway/TRP0005372.htm)は2025年11月5日〜2027年3月15日。
- [本陣3番](https://www.kotsu.city.nagoya.jp/rp/subway/TRP0005413.htm)は2025年12月18日〜2030年3月18日。

## 改札内の乗り換え

`js/subway-layouts.js` で使うホーム階と途中の階の根拠。名古屋市交通局のホーム案内と乗り換え案内を併用した。通常経路とエレベーター経路で通る階が異なる場合がある。伏見は同じ地下1階の中で東山線ホームの方が改札階より高い。丸の内は鶴舞線南端と桜通線西端を結ぶ途中で地下1階と地下2階を通る。

| 駅 | ホームと改札の階 | 経路 |
| --- | --- | --- |
| 栄 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000625.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000717.htm) |
| 丸の内 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003940.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003944.htm) |
| 久屋大通 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001101.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001105.htm) |
| 御器所 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003172.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003174.htm) |
| 今池 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003177.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0003179.htm) |
| 上前津 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001072.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001324.htm) |
| 新瑞橋 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001256.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001262.htm) |
| 八事 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001124.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001127.htm) |
| 伏見 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004201.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004203.htm) |
| 平安通 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001158.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001162.htm) |
| 本山 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000855.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000856.htm) |
| 名古屋 | [ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004207.htm) | [乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004210.htm) |
