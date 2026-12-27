# 名鉄の駅別追加図

[駅別の参照記録](../data-src/indoor-meitetsu.json) の公式情報、配線・番線・駅構造の資料と、[OpenStreetMap](https://www.openstreetmap.org/copyright) に記録された駅舎・線路・通路・出入口の位置関係を照合。地上駅の一部は[国土地理院の空中写真](https://maps.gsi.go.jp/)も確認した。矢印の始点はホーム上の例で、号車や降りるドアの位置は表さない。改札機や階段の幅・距離は実測していない。ホームのどちらの端か特定できないときは、降りた側から出る向きだけを示す。

- [竹村](https://ameblo.jp/s-limited-express/entry-12662332837.html)は猿投寄り。[丸渕](https://ameblo.jp/s-limited-express/entry-12666132750.html)は弥富寄り。[西幡豆](https://ameblo.jp/s-limited-express/entry-12467440063.html)・[東幡豆](https://hmdtetutabi.com/gamagori6/)・[西浦](https://ameblo.jp/s-limited-express/entry-12467429139.html)は吉良吉田寄りの構内踏切を通る。これらの現地記録は通路の接続関係を参照し、撤去された駅舎は目印に使わない。
- 笠松は1・2番側から中央改札口、3番側から東改札口。新可児では御嵩側の乗換改札を区別する。新安城と新鵜沼は番線未確定の場合に、既存の駅別図をホームごとに分けて示す。
- 高架駅は次の現地記録から階段・エレベーター・改札の位置と階のつながりを確認した。[栄生](https://ameblo.jp/s-limited-express/entry-12661635668.html)、[山王](https://ameblo.jp/s-limited-express/entry-12665488041.html)、[高横須賀](https://ameblo.jp/s-limited-express/entry-12665705105.html)、[梅坪](https://ameblo.jp/s-limited-express/entry-12658100659.html)、[桜井](https://ameblo.jp/s-limited-express/entry-12631919363.html)、[豊田本町](https://ameblo.jp/s-limited-express/entry-12656160502.html)、[りんくう常滑](https://ameblo.jp/s-limited-express/entry-12467434547.html)、[新羽島](https://ameblo.jp/s-limited-express/entry-12467462551.html)、[中小田井](https://ameblo.jp/s-limited-express/entry-12662532154.html)。階段の手前までしか確認できない場合は、その先を文で補う。
- 新清洲、印場、岩倉、小幡は改札を出た後の駅接続部からの通路を表示する。OSM way は順に 687031269、371088897、238282810・238282812・238282815・238282818、1567996046・1567996048・1567996049。駅への接続点と改札機自体の位置は別。地下鉄と共用する赤池と上飯田では名古屋市交通局の音声案内をもとにした既存の図を使用する。
- EV優先時は対応するEVの位置や方向を確認できた区間と、公式に車いす対応スロープのある駅の同一階の経路を対象とする。スロープまでの個別経路、勾配、当日の運行状況、駅の外の段差は保証できない。

[検査](../test/meitetsu-local-plans.test.js) では番線と出口の組み合わせ、設備の一致、図の範囲、ラベルの重なり、指定方向の違いを調べる。現地での通行確認は行っていない。

## ホーム・改札の追加照合

- [東大手](https://ameblo.jp/s-limited-express/entry-12661113086.html)では2番ホーム側に改札があり、1番からは線路下の通路を経由する。地下の階段昇降機と地上へのEVは別設備。
- [岩倉](https://ameblo.jp/s-limited-express/entry-12657504899.html)の犬山寄りの通常階段と、新清洲の名古屋寄りの階段を改札外の通路図に接続。国府宮は橋上改札口に上がる側のみ表示。新清洲と国府宮の位置関係は駅別参照記録の駅構造と配線を使用。[新那加](https://ameblo.jp/s-limited-express/entry-12467482302.html)・[新瀬戸](https://ameblo.jp/s-limited-express/entry-12467479752.html)・[道徳](https://ameblo.jp/s-limited-express/entry-12631311810.html)・[味岡](https://ameblo.jp/s-limited-express/entry-12624297427.html)はホーム上の設備の寄りを確認した。
- [朝倉](https://ameblo.jp/s-limited-express/entry-12660937715.html)、[尼ケ坂](https://ameblo.jp/s-limited-express/entry-12656440798.html)、[柴田](https://ameblo.jp/s-limited-express/entry-12648446254.html)は踊り場経由の階段・ホーム別EVから1階の改札と左右の出口を示す。[清水](https://ameblo.jp/s-limited-express/entry-12658909989.html)、[森下](https://ameblo.jp/s-limited-express/entry-12653983820.html)、[尾張横須賀](https://ameblo.jp/s-limited-express/entry-12635068331.html)は改札の正面から地上へ向かう階段を示す。
- [矢作橋](https://ameblo.jp/s-limited-express/entry-12624659942.html)と[大森・金城学院前](https://ameblo.jp/s-limited-express/entry-12622850201.html)は跨線橋の位置、改札の分岐と階段のある区間を区別した。図は位置関係が分かる区間に限り、立体的な階段の形は示さない。

## 改札内外の設備と分岐

- [三郷](https://ameblo.jp/s-limited-express/entry-12604178102.html)は栄町寄りの階段から北改札口へ。1番直結の東改札口と2番直結の南改札口を併記する。登録された徒歩起点は北側の概略位置のため、南改札からそのまま同じ位置へ出られるようには表示しない。
- [寺本](https://ameblo.jp/s-limited-express/entry-12653783723.html)は北口の階段とEV、南口のEV、陸橋へ続く西口を区別する。[鳴海](https://ameblo.jp/s-limited-express/entry-12654144966.html)は西改札口の階段側・南のデッキ側・改札外EVを区別する。東改札から地上へ直結するEVは描かない。
- [前後](https://ameblo.jp/s-limited-express/entry-12467427215.html)は南側の駅舎を出た地点から、デッキの分岐と下り階段またはEVまで。OpenStreetMap way 1211565492・1211565496・1211565497・1211565498・1211565493・1211967721 を参照。パルネスとつながる北口に南口の図を転用しない。
- [印場](https://ameblo.jp/s-limited-express/entry-12617665621.html)の現地記録はホーム階段の位置と南北通路の向きのみ参照。記録時点以後に改札内EVが整備された。[北側整備計画](https://www.city.owariasahi.lg.jp/uploaded/attachment/37067.pdf#page=50)を供用済みとは扱わない。

## 路線間通路・出口の追加資料

[名鉄岐阜の公式構内図](https://www.meitetsu.co.jp/train/station_info/line15/station/1253.html) と [現地の記録](https://ameblo.jp/s-limited-express/entry-12665106111.html) で改札内連絡階段・EVを確認。[大江](https://ameblo.jp/s-limited-express/entry-12614001826.html)は築港線の中間改札位置、[吉良吉田](https://ameblo.jp/s-limited-express/entry-12467453049.html)は乗換改札と構内踏切を参照。線路のカーブは省略。[小牧](https://ameblo.jp/s-limited-express/entry-12615917591.html)は西口側、[青山](https://ameblo.jp/s-limited-express/entry-12668528217.html)は南側階段から改札まで、[黒笹](https://ameblo.jp/kekenjii/entry-12674980878.html)は確認できた各ホームの階段までを示す。
