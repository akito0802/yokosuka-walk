# JARVIS 実景調査デスク

制作専用ページ: tools/field-survey.html。静的Webサーバーでリポジトリを開き、同ページへ移動する。ゲーム本体には組み込まない。

1. 対象地点（既存7地点、または任意座標）を指定する。
2. 航空写真を取得する。地理院タイル9枚の読込成功・失敗を確認し、画像を目視する。
3. Google Mapsで直接ストリートビューを開く（APIキー不要）。ページ内表示が必要なら、Google CloudでMaps Embed APIのみを有効にして利用サイトを制限したキーを入力し、パノラマを表示する。Embed API利用料金は無料だが請求先アカウント設定が必要。キーをGitHubやチャットへ記載しない。
4. 実際に表示された写真を目視し、確認状態・撮影年月（不明なら空欄）・独立資料URL・未確認理由を記録し、JSONを書き出す。表示失敗なら未確認にする。画像は保存しない。
5. AIが直接目視するには許可された画像対応のブラウザ実行環境が必要。通常チャットのURL取得やCodex CLIのネットワークだけではパノラマを目視できるとは限らない。

公式仕様: https://developers.google.com/maps/documentation/embed/embedding-map ・ https://developers.google.com/maps/documentation/embed/usage-and-billing ・ https://maps.gsi.go.jp/development/ichiran.html

検証: HTML内JS構文、池上十字路のタイル座標 z18/x232759/y103597、Google Maps・Embed URLの生成を模擬検証。現環境の直接通信はGoogle/GSIとも未取得、GSIはDNS解決失敗。APIキー未設定、実ブラウザ表示・画像目視は未検証。課金サービスは設定していない。
