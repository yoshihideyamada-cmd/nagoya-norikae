# 名古屋駅の東西と国際センター駅の地下経路

2026年12月27日に公開資料と経路データを照合。各施設の地上階段を対象にした。ビル内や駐車場への階段は地上出口の件数に含めていない。

## ユニモール

名古屋市住宅都市局の[ユニモール地下街 屋内地図](https://data.bodik.jp/dataset/231002_1515070000_terminal01)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)）を加工。B1の歩行空間ネットワークから、地上階の出入口を示す点（Node の in_out が 2、ordinal が 0.0）の座標を小数点以下6桁に丸め、通路と階段の接続を簡略化した。番号と沿道の目印を[運営会社のフロアマップ](https://www.unimall.co.jp/unimallmap)と[名古屋市の地下全体案内](https://www.city.nagoya.jp/_res/projects/default_project/_page_/001/034/633/meiekimap202406-2.pdf)で照合した。

- U1・U8・U9 は各1地点。U2〜U7・U10〜U15 は各2地点で、計15番号・27地点。東西に分かれる階段には同じ番号の西側・東側を付ける。
- 西の名古屋駅側から東の国際センター駅側に向かうと、U1を過ぎた先で偶数の階段が左側、奇数が右側に並ぶ。店舗の列を挟む北通路と南通路を分け、横断できる所でのみ接続した。
- [施設情報](https://www.unimall.co.jp/information)の飲食店の時間を参考に、経路選択は従来どおり7時30分〜22時の範囲に限定。[U10の利用案内](https://www.royalparkhotels.co.jp/canvas/nagoya/about/access/)にある時刻は他の出入口には適用していない。

## エスカ

[運営会社のフロアマップ](https://www.esca-sc.com/floormap/)と上記の名古屋市の地下全体案内で、地上に出るE1〜E11、駐車場に向かうE12〜E17を区別。E3・E6はそれぞれの横通路から階段へ向かう。E4・E5は光の広場を通る。通路の分岐位置は案内図と従来の地上口座標から求めた概算。

[営業時間案内](https://www.esca-sc.com/information/)の一部店舗の早朝営業や[駐車場の利用時間](https://www.esca-sc.com/access/)は全階段の開放を保証しないため、従来どおり10時〜22時30分の範囲で経路を選択する。両地下街とも経路検索では閉鎖前に15分の余裕を取る。臨時の閉鎖や現地の通行状況は未確認。

## JR名古屋駅

[JR東海の駅構内図](https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/map.html)で、改札の外の1階通路を確認。広小路口からは金の時計を経て桜通口へ、太閤通南口からはあおなみ線の改札前を経て銀の時計へ接続した。桜通口からは[サンロードのアクセス案内](https://www.sunroad.org/access)にある8番入口からゲートウォークへ下りる。JR用の接続に jrOnly を付け、地下鉄利用者をJR経由の近道に誘導しない。

検証は `node --test test/um-esca.test.js` で実行できる。出口数、各駅・路線から到達する階段、経路の重複、閉鎖後の除外、横通路と階段の対応を調べる。
