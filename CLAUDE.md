# CLAUDE.md — 国際・経済ニュース一覧ツール 開発ルール

GitHub Pages（https://hayabusa55555.github.io/news-widget/）で公開する、
国際・経済ニュースの見出し一覧ツール。スマホ（iPhone ウィジェット・PWA）と PC から閲覧する。

## 必ず守るルール

1. **役割ごとにファイルを小さく分割する**
   - 1 ファイルに HTML / CSS / JS や複数の処理を詰め込まない。
   - HTML は `index.html`、見た目は `style.css`、画面ロジックは `app.js`（入口）＋ `js/` 配下のモジュール。
   - 取得スクリプトは `scripts/fetch_news.py`（入口）＋ 役割別モジュール（設定・取得・解析・フィルタ・出力）。
   - 1 ファイルがおおむね 200 行を超えそうなら分割を検討する。
2. **すべての関数・メソッドおよび主要ブロックに日本語コメントを書く**
   - Python は docstring（日本語）、JS は JSDoc 形式の日本語コメント。
   - CSS もセクションごとに日本語コメントで区切る。
3. **秘密情報・個人情報を埋め込まない**
   - API キー・トークン・パスワード・メールアドレス等をコードやデータに含めない。
   - GitHub Actions は組み込みの `GITHUB_TOKEN` のみを使用する。
4. **著作権への配慮**
   - 扱うのは「見出し・媒体名・公開日時・元記事 URL」と、RSS に概要がある場合の**短い抜粋（最大 80 文字）**のみ。
   - 本文の転載・画像の保存・全文スクレイピングはしない。必ず元記事へリンクする。
5. **媒体の制限**
   - 許可媒体リスト方式（`scripts/sources.py`）。スポーツ紙・ゴシップ系は除外フィルタ（`scripts/filters.py`）で弾く。

## ディレクトリ構成

```
index.html               一覧画面（HTML 構造のみ）
style.css                基本スタイル（配色変数・ヘッダー・検索・ボタン・フッター）
css/
  tabs.css               ビュー切り替えタブ（狭い画面は下部固定、広い画面はヘッダー内）
  cards.css              記事カード・媒体バッジ・タグ・保存ボタン
  panels.css             Myニュースのキーワード管理・媒体設定ダイアログ
app.js                   画面ロジックの入口（状態管理と各モジュールの組み立てのみ）
js/
  data.js                news.json の読み込み
  storage.js             localStorage の読み書き・キー名・媒体設定
  text.js                文字列の正規化（全角半角・大小文字の統一）
  dom.js                 DOM 要素作成ヘルパー
  filter.js              媒体・検索キーワード（AND）による絞り込み
  format.js              日時などの表示整形
  views.js               4 ビュー（すべて/注目10本/Myニュース/保存済み）の内容組み立て
  featured.js            注目10本の選定ロジック（複数媒体が報じた話題を優先）
  keywords.js            Myニュースの登録キーワード管理・照合
  bookmarks.js           記事の保存（ブックマーク）管理
  card.js                記事カードの生成
  render.js              一覧・更新日時・件数の描画
  tabs.js                ビュー切り替えタブ
  mynews-panel.js        Myニュースのキーワード管理パネル
  settings.js            媒体設定パネルの描画とイベント
manifest.json            PWA 設定（ホーム画面に追加）
icons/                   アプリアイコン
news.json / feed.xml     生成データ（GitHub Actions が毎朝更新）
scripts/
  fetch_news.py          取得処理の入口（python scripts/fetch_news.py）
  sources.py             媒体 ID・名称・RSS URL・許可ドメインの定義
  rss_fetcher.py         HTTP 取得（リトライ付き）
  rss_parser.py          RSS 2.0 / RSS 1.0(RDF) / Atom の解析
  filters.py             除外フィルタ・重複排除・並べ替え
  writers.py             news.json / feed.xml の書き出し
.github/workflows/update-news.yml   毎日 7:00 JST に自動更新
```

## 実装方針

- Python は**標準ライブラリのみ**（`requirements.txt` は空。追加する場合は最小限かつ明記）。
- 一部媒体の取得に失敗した場合は、前回の `news.json` にあるその媒体の記事で補う。
  全媒体が失敗した場合は既存ファイルを上書きしない（フォールバック）。
- フロントエンドはビルド不要の素の ES Modules。外部 CDN・トラッキングは使わない。
- DOM への挿入は `textContent` を使い、`innerHTML` に外部データを入れない（XSS 対策）。
- 媒体設定は「無効にした媒体 ID の一覧」を保存する（新しい媒体が増えても初期値 ON になる）。
- localStorage のキー名は `js/storage.js` の `STORAGE_KEYS` に集約する。
  保存済み記事は news.json から消えても表示できるよう、表示に必要な項目だけを控える。
- 検索はすべてのビューに、媒体 ON/OFF は「保存済み」以外のビューに適用する。
- URL パラメータ：`?view=all|featured|mynews|saved`（初期ビュー）、`?q=キーワード`（初期検索語）。
- ヘッダーに `backdrop-filter` / `transform` を付けない（下部固定タブバーの位置が崩れるため）。

## データ形式（news.json）

```json
{
  "updated_at": "2026-11-29T07:00:00+09:00",
  "sources": [{ "id": "nikkei", "name": "日本経済新聞" }],
  "items": [{
    "id": "ハッシュ", "source": "nikkei", "source_name": "日本経済新聞",
    "title": "見出し", "url": "https://...", "published": "ISO8601", "summary": "短い抜粋"
  }]
}
```

## よく使うコマンド

```bash
python scripts/fetch_news.py          # ニュースを取得して news.json / feed.xml を生成
python -m http.server 8000            # ローカル確認（http://localhost:8000/）
```
