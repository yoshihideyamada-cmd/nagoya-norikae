# 降車ホームから出口までの図

## 読み方

青い矢印をたどり、階段やEVの先では次の階の図を読みます。黒い矢印は降車ドアを確定できないホームで階段・EVの位置を指します。番線が不明な場合は降りた番線の図を使います。駅の標識や工事中の通行案内を優先してください。

「模式図」は、通る設備と階の接続を示す図です。名鉄・JRのうち専用図を補うのは[駅別の監査表](indoor-coverage.md)の最終列に出入口がある名鉄の駅です。駅構内図の実測や現地での歩行確認は行っていません。資料で示された範囲までを描いた専用図でも、矢印の角度や距離は縮尺どおりではありません。エレベーター優先の表示には一般経路と注記した図も含みます。

## 照合と再検査

1. Ver.1.42で順路を使った373駅（JR221駅・名鉄152駅）の路線、到着方向、出口、EV優先の組み合わせを[検査リスト](../test/fixtures/rail-gaps-142.json)に保存しました。各行は路線、直前の駅、出入口、検査区分（1は通常、2はEV優先、3は両方）。出入口の誤記を直した駅は現在の名前を記載しています。
2. [JRの駅資料](../data-src/indoor-jr.json)・[名鉄の駅資料](../data-src/indoor-meitetsu.json)の駅別の参照先、配線、階、設備、出口を照合しました。日本語版Wikipediaは各項目の参照版に記録された駅構造・番線の情報を使用。[駅の配線・線路方向](../js/rail-profiles.js)は行き先が複数ある駅などで一意に読めない値を空欄にしています。方向は [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL）の線路の向きと隣駅の位置を照合。出入口の代表点を改札・階段の位置に流用しません。通常の番線は実際の到着番線がないときに区別して表示します。
3. `node --test test/indoor-audit.test.js test/rail-order.test.js` で全駅を再検査できます。以前の1,656条件に欠落がないか、ホームから矢印が描かれるか、通常・EV優先で出入口の表示があるか、記号や文字が標準文字幅で重ならないかを検査します。駅構内から屋外に出る経路が対象です。乗換専用の経路、工事や臨時閉鎖、全時間帯に対応するものではありません。

## 追加した資料

- [JRの地上駅・橋上駅](jr-local-plans.md)、[JRのEV](jr-lift-plans.md)、[新幹線](jr-express-plans.md)、[豊橋](toyohashi-plans.md)、[名鉄の駅別図](meitetsu-local-plans.md)。
- [朝日](https://ameblo.jp/s-limited-express/entry-12875494643.html) は桑名側から来ると1番線の東側、富田側から来ると2番線の西側。両ホーム間に改札内通路はありません。[新居町の構内図](https://railway.jr-central.co.jp/station-guide/shizuoka/araimachi/map.html)で、臨時北口への跨線橋の階段とEVの分岐を確認しました。
- 上飯田は名古屋市交通局の音声案内の[ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005202.htm)、[改札まで](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005203.htm)、[出口の分岐](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005204.htm)で誘導ブロックの曲がり方、踊り場、地上用EVへの乗り継ぎを確認しました。
- 名鉄のEV経路は[神宮前](https://www.meitetsu.co.jp/train/station_info/line07/station/1161.html)、[西春](https://www.meitetsu.co.jp/train/station_info/line12/station/3114.html)、[豊田市](https://www.meitetsu.co.jp/train/station_info/line06/station/1651.html)、[知多半田](https://www.meitetsu.co.jp/train/station_info/line09/station/2322.html)、[東岡崎](https://www.meitetsu.co.jp/train/station_info/line01/station/1123.html)、[津島](https://www.meitetsu.co.jp/train/station_info/line10/station/2517.html)の駅別資料を参照。東岡崎では[工事による通路の変更](https://www.meitetsu.co.jp/info/__icsFiles/afieldfile/2026/03/06/26-03-06higashiokazakidousenhenkou.pdf)に注意してください。
- 屋外の徒歩開始位置は国土地理院の全国最新写真（[井関](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/17/115202/52075.jpg)、[飛騨一ノ宮](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/17/115506/51430.jpg)、[徳和](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/17/115253/52114.jpg)、[落合川](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/17/115608/51683.jpg)）および[佐那具のOSMデータ](https://www.openstreetmap.org/way/799529491)を照合し、駅舎・ホームの出入口側に訂正しました。座標はおおよその位置です。
