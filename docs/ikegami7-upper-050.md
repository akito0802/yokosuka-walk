## 池上7丁目 セブン寄りの階段上 v0.5.50

2026年12月19日確認。対象は[道路207693514](https://www.openstreetmap.org/way/207693514)の[階段1012604096](https://www.openstreetmap.org/way/1012604096)上端から[橋207693468](https://www.openstreetmap.org/way/207693468)側と反対側約20m。既存道路1本、新規道路0本。中央階段、階段幅、車止め、道路中心線は維持。

- index.html で途切れていた道路端に茶色の波形防護柵、金網、基礎、両側の側溝を追加。アスファルトの色を調整し、丸蓋3枚を描画。階段口は開放し、柵に衝突判定を設定。橋寄りの路肩の落ち込みを地形補間で緩和。
- tests/browser-smoke.cjs に開口部の通行、柵の重複と衝突、描画データの有限性、蓋の数を追加。
- モデルは同梱のOpenStreetMap contributors（ODbL、data/full）と既存5m標高データから作成。比較には2025年8月撮影のストリートビューを使用。[橋方向](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.2686853,139.6435792&heading=172&pitch=-15)・[反対方向](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.2686853,139.6435792&heading=40&pitch=-15)で防護柵の色と形、金網、丸蓋、道路端と入口を目視比較。白線や信号、歩道の追加なし。幅4.8mは既存モデル値。柵の終端・高さ・支柱間隔、蓋の位置と意匠、勾配は推定。現況の実測なし。
- Chromium WebGLで node tests/browser-smoke.cjs 合格。柵20区間の中点は重複なし、全区間で衝突あり。入口35点は通行可。対象階段410サンプルの衝突0件。変更前後を3方向から比較し、変更後のWebGLエラー0。ゲーム内の柵沿い20点と道路中央付近の標高差は最大約65cmから約15cmに縮小。
- 判定はPARTIAL。iPhone実機の操作・負荷と撮影後の現況は未確認。公開前はPRを閉じれば変更なし。統合後はこのPRをRevertして戻す。