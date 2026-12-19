## v0.5.54 池上7丁目の外周と接続道路

2026年12月20日確認。PR #36の乗り物機能を維持し、PR #35の東・北側から西側外周と接続道路へ既存の舗装処理を拡張。対象は同梱のOpenStreetMap（© OpenStreetMap contributors、ODbL、data/full）の既存道路6本。新設道路0本。各距離は地図の中心線による概算。前版で一部を改良済みの道路を含む。

- [207693604](https://www.openstreetmap.org/way/207693604) と [207693645](https://www.openstreetmap.org/way/207693645) の西側約646m
- [207693274](https://www.openstreetmap.org/way/207693274) の未適用部分（点34〜43）約282m
- [207693370](https://www.openstreetmap.org/way/207693370)、[207693430](https://www.openstreetmap.org/way/207693430)、[1008985823](https://www.openstreetmap.org/way/1008985823) の接続部約757m

index.html でアスファルトの色調・轍を揃え、建物の際の舗装幅を細かく判定。西側の曲がり角に細いコンクリートの縁を追加。207693604と207693430では階段と大通りへの影響を避けて地形を維持し、残りの対象区間では同梱標高の横傾斜補正を延長。西端で補正が切れないよう参照範囲も更新。

実景比較は[西側の曲がり角](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.2712239,139.6403503&heading=140&pitch=-15)の1地点のみ追加。2025年8月撮影の舗装とコンクリートの縁を確認。既存の比較記録は [北側・東側](ikegami7-outer-052.md) と [接続部](ikegami7-upper-extension-051.md) を参照。全線での目視比較・幅員の実測は未実施。画角外は既存ゲームの質感補正で、実景確認済みの扱いにはしない。白線・信号・柵は新設なし。
### 検証と制約

tests/browser-smoke.cjs に接続道路の対象ID、既存区間との重複、描画データ、西端の補正格子、通行検査を追加。以前の外周851mの横傾斜が悪化しないよう、先に補正済みの標高を確定し、テストの上限を0.26mに変更。

ChromiumのソフトウェアWebGLで、対象の中心線約1,686mを約0.5mごとに3,418地点調べ、通行障害0件。旧外周の最大横断高低差は約0.245mを維持。車・自転車は既存の試作マップで発進、停止、徒歩への切り替えを検証。全区間の車両走行とiPhone実機の負荷は未確認。単独の自己検証で判定はPARTIAL。

変更ファイルは index.html、tests/browser-smoke.cjs、docs/ikegami7-west-054.md。統合前はPRを閉じ、統合後は当該PRをRevertして戻す。