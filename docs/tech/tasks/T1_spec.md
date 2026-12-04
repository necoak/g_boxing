# T1 基盤（T1a・T1b・T1c）のタスク仕様（DoR 用）

- 版: **v0.9.4（案）**／作成: 2026-12-04 06:55・更新: 2026-12-04 17:14（変更履歴）／作成者: テックリード（`tech-lead`）
- 状態: **リードQA の DoR 判定あり**（`docs/qa/reviews/task_T1_2026-12-04.md`、17:08。T1a-1 は条件付き通過〔M-1〕、T1a-2・T1b は通過、T1c は条件付き通過〔M-2〜M-4〕）。v0.9.4 で §1（T1a）の指摘〔M-1・m-1〜m-4 の T1a の分〕を反映し、§1 はこれで固める。§2〜§4 の指摘は v0.9.5 で反映する（T1b・T1c の起動の前）。分割の全体は `docs/tech/tasks/P1-A_tasks.md`。
- 正の文書: 03 v1.2（§1.3 ディレクトリ・§3.1〜§3.2・§5.1・§5.6・§7.7・§10・§11・§12〜§14）、`docs/tech/guidelines.md`（§1・§2・§4・§5・§6.2・§7・§8・§10）、ADR-0001〜0015、06（§5.3・§7.1・§9・§13.3）。本書は「T1 で何を作り、何で完了とするか」だけを書き、数値はそれらを参照する。
- 書き方: 各サブタスクを qa/README §6.1 の 8 項目の順に書く。受け入れ基準の ID は `AC-T1x-nn`。

## 0. 3 つに共通すること
- **作業の決まり**: CLAUDE.md の絶対ルール（push しない、コミットしない＝コミットはサブPM〔D-064〕、ゲーム内テキスト・コメントは日本語・識別子は英語）。03 §13 のコーディング規約、guidelines §5（依存方向・命名・型・設定値・エラー処理・ログ）。
- **完了の申告**（guidelines §7.5）: ①`npm run check` の出力（緑）②`coverage/summary.md` ③観点 U1〜U8 とテスト名の対応表 ④受け入れ基準ごとの証拠（コマンドと出力の抜粋）⑤変えたファイルの一覧。テックリードがコードレビュー（guidelines §9）と充足の判定（抜き取りの壊し試験を含む）をして `docs/tech/reviews/code_T1x_<日付>.md` に書く。
- **ユーザーの手が要るもの**は機械の受け入れ基準から分け、§4 にまとめる（完了の判定は待たない）。
- **`dist/` は追跡しない**（`.gitignore`。P1-A_tasks §8 ①）。`dist/build-report.json`・`coverage/`・`test-results/`・`playwright-report/`・`.devcert/`・`out/`（道具の出力）も追跡しない（D-064 の「証明書と鍵、ビルドの報告、見本帳の出力は .gitignore」）。

---

## 1. T1a 開発の道具（ビルド・検査・テストの基盤）

### 1.1 範囲
- 作るもの: `package.json`・`package-lock.json`、`tsconfig.core.json`・`tsconfig.web.json`・`tsconfig.node.json`、`.editorconfig`、`.gitignore`（追記）、**`.gitattributes`**（新規。`src/**`・`test/**`・`tools/*.mjs`・`tools/sim/**`・`package*.json`・`tsconfig*.json`・`playwright.config.mjs` を `text eol=lf`、`*.png` を `binary`）、`playwright.config.mjs`、`tools/build.mjs`・`check.mjs`・`coverage.mjs`・`gate.mjs`・`budget.mjs`・`icon.mjs`・`serve.mjs`（http だけ。https は T1c）、`src/index.html`・`src/main.js`・`src/app/boot.js`（最小）・`src/styles/main.css`・`base.css`、`src/config/version.js`、`src/data/strings_ja.js`（タイトル画面の文言だけ。アプリ名は正式のタイトル『リングライン —拳で描く人生曲線—』〔D-063〕と、短い名前「リングライン」〔03 §5.6 の `apple-mobile-web-app-title`・マニフェストの `short_name`〕）、`test/e2e/fixtures.mjs`（共通フィクスチャ）・`test/e2e/smoke.spec.mjs`、`test/tools/*.test.js`（道具のテスト）。
- **作らないもの**: `app/boot.js` の meta・bootFail・playFail・セーフモード（P1-A_tasks §4 ①。r3 DATA-01 の後）、`tools/replay.mjs`（T3b）、`tools/portraitSheet.mjs`（T6）、`tools/sim.mjs`（T2d）。
- `package.json`: 03 §10.1 の形。`"version": "0.1.0"`、`"type": "module"`、`"engines": {"node": ">=22"}`、**dependencies なし**、devDependencies は exact で `esbuild` 0.28.2・`typescript` 7.0.2・`@playwright/test` 1.58.2・`@types/node` 22.20.7（guidelines §8、P1-A_tasks §8 ②）。scripts は 03 §10.1 のとおり（`lint`・`check`・`verify`・`soak` の中身は guidelines §10、段の実行は `tools/gate.mjs`）。
- **実装の単位**（1 回のワークフローに大きすぎるので 2 回に分ける。受け入れ基準は変えない）:
  - **T1a-1 ビルドと E2E の土台**: package.json・lock・tsconfig×3・`.editorconfig`・`.gitignore`・`.gitattributes`・`playwright.config.mjs`、`tools/build.mjs`（`--check-dist` の LINT-01〔dist の分〕〜04・15 を含む）・`icon.mjs`・`budget.mjs`・`serve.mjs`・`coverage.mjs`・`gate.mjs`、最小の `src/`、共通フィクスチャとスモーク、道具のテスト。`lint` はこの時点では tsc×3＋`--check-dist`。AC-T1a-01〜03・05〜13（11 の本番の検査は `--check-dist` の LINT-15）。
  - **T1a-2 静的検査**: `tools/check.mjs`（§1.4 のソースの規則: LINT-01〔ソースの分〕・05〜14）と `test/tools/check.test.js`・`test/tools/fixtures/check/**`、`package.json` の `lint` に `check.mjs` を足す。AC-T1a-04（と、T1a-1 の分を含めた `lint` 全体が緑のまま）。
  - 順序: T1a-1 → T1a-2 → T1b（LINT-08 の決定性の検査を、コアを書く前にそろえる）。
- `app/boot.js`（最小）: `performance.mark('boot:start')` → `#app` にタイトルの仮画面（アプリ名と版。文言は `data/strings_ja.js`。画面の作りは仮で、T4 で作り直す）→ `performance.mark('app:ready')`。T1c が env・viewport・kv・ImageStore のプローブ・`__game` をこの間に差し込む。

### 1.2 受け入れ基準
| ID | 基準（機械で判定） |
|---|---|
| AC-T1a-01 | 新しい clone で `npm ci` が通る。`package.json` に dependencies が無く、devDependencies の 4 つが exact（`^`・`~` なし）で上の版 |
| AC-T1a-02 | `npm run build` で `dist/index.html` が 1 枚だけできる（dist の中にほかのファイルは `build-report.json` だけ）。**同じコミットで 2 回ビルドすると SHA-256 が一致する**（`buildTime` は `SOURCE_DATE_EPOCH`、無ければ最後のコミットの時刻。03 §10.2）。**`core.autocrlf=true` で新しく clone したコピー（CRLF で checkout されうる）から作っても同じ SHA-256**（`.gitattributes` と、`build.mjs` が読み込んだ文字列の CRLF を LF に直すことの両方で守る） |
| AC-T1a-03 | dist の head: `<meta charset>` が最初、CSP メタが 2 番目で、どの `script`・`style`・`link` よりも前。CSP の文字列が guidelines §4.2 の本番の文字列と完全に一致し、`script-src` のハッシュがインラインの `<script>` 1 本の SHA-256 と一致（`</script`・`<!--` の置換の後の本文）。viewport（`viewport-fit=cover`）・`apple-mobile-web-app-*`・`theme-color`・data URI のマニフェスト・アイコン（SVG と PNG の 180・192・512）がある（03 §5.6(1)、LINT-02・03） |
| AC-T1a-04 | `npm run lint` が 60 秒以内に緑。中身は guidelines §10 の ①〜③（静的検査・tsc 3 設定・dist の検査）。**検査の規則ごとに、違反を含む小さな入力で落ち、違反の無い入力で通るテスト**が `test/tools/check.test.js` にある（規則の一覧は §1.4） |
| AC-T1a-05 | サイズ予算（guidelines §1.1 の Phase1: 生 警告 0.8MB・失敗 1.0MB、gzip -9 失敗 300KB。値は `tools/budget.mjs` の 1 か所）を超える入力で `--check-dist` が落ち、警告の値で警告を出す（テストで確かめる）。`dist/build-report.json` にモジュール別の大きさの上位 20 件と import グラフ、**Node と esbuild の版、dist の SHA-256 と大きさ**がある（PNG の圧縮は Node の zlib の版で変わりうるので、ゲートの記録で同じ dist を作り直せるように版を残す） |
| AC-T1a-06 | `npm test` が `node:test` で `test/unit/**/*.test.js` を回す。`tools/coverage.mjs` が lcov から guidelines §7.1 の表のモジュール別の判定をして `coverage/summary.md` を出す。**表の対象のファイルをテストが import しないとき、0% として不合格にする**（テストで確かめる）。行・分岐・関数の 3 つを見る。lcov の `\` を `/` に直して照合する |
| AC-T1a-07 | `npm run check` が ①`lint` ②ユニット quick＋カバレッジ ③`sim smoke`（T2d までは「省略（T2d で有効）」と表示）④E2E スモークの順に回り、**各段の所要時間と合否の表**を出す。②は試合のファイル（guidelines §7.3 の一覧）が変わったとき `TEST_TIER=full` にする。**変わったかは、リポジトリの根（`git rev-parse --show-toplevel`）で実行した `git diff --name-only HEAD`（ステージ済み・未ステージ）と `git ls-files --others --exclude-standard`（追跡していない新しいファイル。S-009 ではタスクの間、新しいファイルは未コミットのまま残る）を合わせて見る**。git が使えない・リポジトリの中でない・HEAD が無いときは **full に倒し**、段の表に理由を出す。判定の関数（パスの一覧 → full か）と、一覧を集める関数（git の実行を差し替えられる形）をテストで確かめる。ケースに「追跡していない `src/core/fight/x.js` だけで full」「git が失敗して full」「試合の外のファイルだけで quick」を含める（リードQA M-1）。全体で 7 分以内（目標 5 分） |
| AC-T1a-08 | E2E スモーク（guidelines §10 の「T1〜T7 の間」）が **iphone13-webkit 390×664・pixel7-chromium 412×915・desktop-chromium 1366×768・file-chromium 1366×768** で緑: 起動 → タイトルが見える、`document.documentElement.scrollWidth ≤ clientWidth`、コンソールの error 0・`pageerror` 0・外部への要求 0・CSP 違反 0・`performance.getEntriesByType('resource')` に外部の URL なし |
| AC-T1a-09 | **共通フィクスチャの壊し試験**: テストの中でわざと外部への要求（例 `https://example.invalid/x.png` の `<img>`）と CSP 違反（インラインのイベント属性）を起こすと、フィクスチャが要求を止めて記録し、そのテストを落とす（`test.fail()` で期待どおりに落ちることを確かめる）。`playwright.config.mjs` に 03 §11.4 の全プロジェクトを定義する（スモークで回すのは上の 4 つ） |
| AC-T1a-10 | `tools/serve.mjs`: `dist/` だけを配信。`GET /` と `/index.html` は 200、`HEAD` は同じヘッダーで 200（本文なし）、ほかのメソッド（`POST`・`PUT`・`DELETE` など）は 405。**dist の外を指すパス**（`/../package.json`・`/%2e%2e/package.json`・`/%2e%2e%5cpackage.json`〔`%5c` は ``〕・二重エンコードの `/%252e%252e/package.json`・NUL を含む `/index.html%00.txt`）と `/docs/`・`/.git/` は 400・403・404 のどれか（200 にならず、dist の外のファイルを読まない。リードQA m-1）。ディレクトリの一覧を出さない、`Cache-Control: no-store`。起動時に LAN の IPv4 を全部出す（03 §10.4、guidelines §4.8）。パスの正規化はテストで確かめる |
| AC-T1a-11 | `--dev` のビルドにはライブリロードのスクリプトと `connect-src 'self'` が入り、本番のビルドには `__reload`・`EventSource`・`connect-src 'self'` が無い（`lint` が検査） |
| AC-T1a-12 | `.gitignore` に `node_modules/`・`dist/`・`coverage/`・`test-results/`・`playwright-report/`・`.devcert/`・`out/`（見本帳など道具の出力の置き場。D-064）がある。`.gitattributes` が上の内容。`git status` に生成物が出ない |
| AC-T1a-13 | **並行の実行に耐える**（実装のワークフローでレビュアーが作業用のコピーで同時に回すため）: E2E のサーバーのポートは環境変数 `E2E_PORT` で変えられ、Playwright の `webServer.reuseExistingServer` は false（そのポートに別のサーバーがいたら、古いビルドを試さずに失敗して知らせる）。`npm run check -- --skip=e2e`（または環境変数 `CHECK_SKIP=e2e`）で E2E の段を飛ばし、段の表に「省略」と出る。`coverage/`・`test-results/` はリポジトリの中の決まった場所に出す（コピーごとに分かれる） |

### 1.3 トレース（REQ・GDD の受け入れ基準）
REQ-008（単一 HTML。SC-01）・REQ-009（外部通信ゼロ。SC-01・02、共通フィクスチャ）・REQ-010（Node・esbuild）・REQ-031（下限。tsc の lib・SC-06）・REQ-042（ホーム画面の meta。SC-03）・REQ-044（LAN サーバー）・REQ-045（file://。file-chromium のスモーク）・REQ-025・050（音声・画像ファイルを使わない。LINT-04）・REQ-038（ホバーに頼らない。LINT-05）。06 §5.3（`check` の構成）・§9（外部通信の多層）・§13.3（SC-01〜06）。dor_backlog §1 **DATA-12**（§1.4 の LINT-01 の追加と LINT-13）。

### 1.4 `tools/check.mjs` の規則（AC-T1a-04 の一覧。各規則にテスト）
- 番号は 03 §11 の静的検査の番号 **LINT-nn** にそろえる（LINT-01〜06 は旧 SC-01〜06。LINT-07 以降はテックリードが空いている次の番号を振る。lead-qa と合意した規則。03 §11.1）。
| LINT | 規則 | 出典 |
|---|---|---|
| LINT-01 | 外部通信: ソースの外部通信の API と URL（guidelines §4.1 N2 の一覧）＋ **DATA-12 の追加**（`RTCPeerConnection`・`RTCDataChannel`・`navigator.mediaDevices`・`'stun:'`・`'turn:'`・`'mailto:'`・`'sms:'`・`'tel:'`）、dist が 1 ファイルで外部 URL が無い | 旧 SC-01、§4.1、dor_backlog DATA-12 |
| LINT-02 | dist の CSP の位置・文字列・ハッシュ（AC-T1a-03） | 旧 SC-02、§4.2 |
| LINT-03 | dist のホーム画面用の meta・アイコン・マニフェスト（AC-T1a-03） | 旧 SC-03 |
| LINT-04 | dist に音声・画像ファイルが無い（アイコンの PNG を除く） | 旧 SC-04 |
| LINT-05 | `:hover` だけで表示が変わる CSS の規則（`@media (hover:hover)` の外の `:hover`）、`dblclick` の購読、`contextmenu` を使う処理（`preventDefault` だけは許す） | 旧 SC-05、03 §11.4 |
| LINT-06 | 下限で使えない API（guidelines §2.2 の表） | 旧 SC-06、§2.2 |
| LINT-07 | 依存方向と循環（esbuild の metafile の import グラフ。guidelines §5.2 の表） | §5.2 |
| LINT-08 | core・match・portrait（`render.js` 以外）・`*.calc.js` の禁止 API（`window`・`document`・`navigator`・`localStorage`・`indexedDB`・`performance`・`Date.now`・`new Date(`・`Math.random`・超越関数・`**`・`localeCompare`・`Intl.`・`toLocaleString`）。**例外は `core/text.js` の `Intl.Segmenter` と `normalize` だけ**（P1-A_tasks §8 ③） | §5.2、03 §3.2 |
| LINT-09 | `innerHTML`・`outerHTML`・`insertAdjacentHTML`・`document.write`・`createContextualFragment`・`DOMParser`（D1）、インラインのイベント属性・`javascript:`・`target=_blank`（D4）、`postMessage`・`message` の購読（D5） | §4.3 |
| LINT-10 | `eval`・`new Function`・文字列の `setTimeout`/`setInterval` | §4.2 |
| LINT-11 | default export の禁止、`console.*` の直接呼び出しの禁止（`tools/`・`test/` を除く）、ファイルの行数（600 行で警告） | §5.1・§5.7、03 §13 |
| LINT-12 | `ui/`・`audio/` から `match/runner.js` の import の禁止（T-13）、`src/app/`・`src/ui/` での `choices:'off'` の禁止（03 §3.3） | §6.5、03 §3.3 |
| LINT-13 | 名前の入力欄（`h('input'` で `type` が text のもの）に `spellcheck="false"`・`autocomplete="off"`・`autocapitalize="off"` がある（**DATA-12**。入力欄は T8a で作るので、T1a は規則とテストだけ） | dor_backlog DATA-12、guidelines §4.3 |
| LINT-14 | `// @ts-check` が全 `.js` の先頭にある、`@ts-ignore` が無い | §5.4 |
| LINT-15 | dist のサイズ予算（AC-T1a-05）と、本番のビルドに開発用の物（`__reload`・`EventSource`・`connect-src 'self'`）が無い（AC-T1a-11） | §1.1、§10 ③ |
- **対象の範囲**（lint の規則と `tsconfig.node.json` の共通）: `src/**`・`test/**`・`tools/*.mjs`・`tools/sim/**`（T2d）。`tools/model_check/`・`tools/workflows/`・`tools/pmo/`・`tools/handover/`（既存の道具。試作・ワークフローの台本・PMO の補助で、規約の対象外）と、lint の規則のテスト用のわざと違反した入力（`test/tools/fixtures/check/**`）を除く。対象外を指定するのは 1 か所（`tools/budget.mjs` の隣の設定か `check.mjs` の先頭の定数）にし、tsconfig の `exclude` と同じ一覧にする。
- 検査は正規表現か esbuild の構文の情報で行い、依存を足さない（ADR-0008）。誤検知を避けるため、コメントと文字列の中を除いてから見る規則（LINT-08・LINT-10 など）と、文字列の中も見る規則（LINT-01 の URL）を分ける。

### 1.5 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-016（インライン化の破損・未対応の構文で古い iOS が起動しない） | 設計: esbuild の target（guidelines §2.2）、`</script` の置換。テスト: LINT-06・tsc の lib、WebKit の E2E スモーク |
| QR-038（外部通信の混入。発生したら S1） | 多層（CSP・LINT-01・共通フィクスチャ・resource の検査）。AC-T1a-09 で網そのものを壊し試験する |
| QR-044（`check` の中身の食い違い） | `gate.mjs` 1 か所に段をまとめ、guidelines §10 と同じ中身にする |
| QR-015（ファイルの肥大） | サイズ予算と build-report（AC-T1a-05） |
| QR-012（file:// の制約） | file-chromium のスモーク（AC-T1a-08） |

### 1.6 テスト観点
- ユニット（`test/tools/`。`tsconfig.node.json`）: check の各規則（違反あり・なし）、budget の判定、coverage の集計（import されないファイル・`\` の区切り）、gate の「試合のファイルが変わったか」の判定（追跡していない新しいファイル・git が使えないときの full を含む。AC-T1a-07）、serve のパスの正規化とメソッド（AC-T1a-10 の各パス・HEAD・405）、build の CSP のハッシュの計算と置換（`</script`）。
- E2E: スモーク 4 プロジェクト＋フィクスチャの壊し試験。
- 静的: `lint` そのもの。
- 決定性: ビルドの 2 回一致（AC-T1a-02）。

### 1.7 テスト用のフック
- 共通フィクスチャ（`test/e2e/fixtures.mjs`）: 外部要求の中止と記録、`console`・`pageerror`・`request`・`websocket` の購読、CSP 違反の記録（T1a では `page.addInitScript` で `securitypolicyviolation` を拾う。T1c で `__game.errors()` に切り替える）、終了時の resource の検査。全 E2E がこれを使う。
- `npm run check` の段の表（所要時間と合否）。

### 1.8 依存する凍結点・未解決の疑問
- 依存: なし（最初のタスク）。
- 未解決: なし。暫定の扱い: TypeScript 7.0.2 で JSDoc の書き方の差が出たら 6.0.3 に戻す（テックリードの判断。P1-A_tasks §8 ②）。Firefox は手元に無いので T1 では回さない（guidelines §2.1 のとおりゲート前の手動のスモーク）。

---

## 2. T1b 決定性の土台（純粋なコア）

### 2.1 範囲
- 作るもの: `src/core/types.js`（**F1 分＝03 §2.1〜§2.3 の typedef を写す**。モジュールの中だけで使う型〔例 MatchState の内部〕は各モジュールに置く）、`src/core/errors.js`（`GameError`〔`code` を持つ〕とその派生 `InvariantError`・`InvalidDataError`・`ReplayMismatchError`。guidelines §5.6 の「プログラムの誤り」の型の置き場。03 §1.3 に足す）、`src/core/rng.js`・`hash.js`・`seeds.js`・`math.js`・`text.js`（03 §3.1・§3.2・guidelines §4.3 D3）、`src/config/` の雛形（03 §1.3 のファイル分け。中身は空の `Object.freeze({})` と持ち主のコメント。`version.js` は T1a）、`test/fixtures/golden_rng.json`・`tools/golden.mjs`、`test/helpers/builders.js` の骨格、`test/unit/{rng,hash,seeds,math,text}.test.js`。
- `math.js` は `clamp`・`lerp`・`detExp`・`detLog`・`logistic` だけ。GDD の正規分布の近似（§3.1 の「U₁+…+U₆−3」、§3.8 の「(U₁+…+U₄−2)·√3·3」）は、使う場所（T2a）で乱数を引く順に書く（引き順はエンジンの仕様。03 §3.1）。
- `text.js`: `normalizeName(s) → string`（D3 の手順。空になったら `''` を返し、おまかせ名に置き換えるのは呼ぶ側〔T8a〕）、`isStoredNameValid(s) → boolean`（V3 用。**UTF-16 の長さ 64 以下と、制御文字・双方向の制御文字・U+FEFF が無いことだけを見る。書記素の数は見ない**。P1-A_tasks §8 ③）。

### 2.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T1b-01 | `tsc -p tsconfig.core.json` が緑。`core/types.js` の typedef が 03 §2.1〜§2.3 と一致する（項目名・型・コメントの節番号。違いがあればテックリードに出して 03 か実装を直す） |
| AC-T1b-02 | `test/fixtures/golden_rng.json` に次を固定し、テストが一致を確かめる: `hash32(1,'fight',1)` ほか 10 組以上（0・`Number.MAX_SAFE_INTEGER`・負の整数・空文字・STREAMS の全種を含む）、`createRng(s)` の最初の 5 値（s＝0・1・0xFFFFFFFF・`hash32(1,'fight',1)`）を**16 進のビット列**で、`int`・`weighted` の固定の出力、`checksum32` の既知ベクトル（空・ASCII・**日本語**・サロゲートペア〔絵文字〕・1 万字）、`hashBytes`・`hex32`、`detExp`・`detLog` の固定の出力（16 進のビット列）、`seedToCode` の例 |
| AC-T1b-03 | **外の基準との突き合わせ**: `hashBytes` の FNV-1a の部分が、標準の FNV-1a 32bit の公開されている値と一致する（例: バイト列 "a" の FNV-1a は 0xe40c292c なので `hashBytes` は `fmix32(0xe40c292c)`）。ゴールデン値が自分の実装の写しだけにならないようにする |
| AC-T1b-04 | `hash32` は ASCII 以外の文字・0x20〜0x7E の外の文字（区切りの U+001F を含む）・安全でない整数・小数・NaN・オブジェクトで `InvalidDataError`（`code` つき）を投げる。`checksum32` は任意の文字列で投げない |
| AC-T1b-05 | `createRng`: `int(lo, hi)` が範囲内（quick 10 万回／full 100 万回）、`weighted` は重み 0 を選ばず、合計 0 で `InvariantError`、分布が χ² の目安に入る。`getState`→`rngFromState` で続きの列が一致する |
| AC-T1b-06 | `seedToCode`⇔`codeToSeed` の往復（ランダムな 1 万個の uint32 と 0・0xFFFFFFFF）。不正な長さ・文字・検査文字は `null`。小文字と Crockford の読み替え（O→0、I・L→1）を受ける。35bit のうち uint32 を超える値は `null` |
| AC-T1b-07 | `detExp`・`detLog` の精度: [−700, 700]（exp）・(0, 1e300]（log）の一様と境界の点で `Math.exp`・`Math.log` との相対誤差 1e−13 以下（テストの中では `Math.exp` を使ってよい）。範囲外・NaN・0 以下の log は `InvariantError` |
| AC-T1b-08 | `normalizeName`: guidelines §4.3 D3 の手順。性質テスト（quick 2,000／full 20,000 のランダムな Unicode 列）で、出力が書記素 16・UTF-16 64 以下、制御文字・双方向の制御文字・U+FEFF が無い、**2 回かけても同じ**（冪等）。`isStoredNameValid` は `normalizeName` の出力に必ず true |
| AC-T1b-09 | カバレッジ: `core/rng.js`・`hash.js`・`seeds.js`・`math.js`・`text.js` で行 100・分岐 95・関数 100（guidelines §7.1）。`core/errors.js` も同じ表に足す |
| AC-T1b-10 | `npm run lint` が緑（LINT-08 の禁止 API。`text.js` の例外以外は 0 件） |

### 2.3 トレース
REQ-016・017（シード共有・再開の土台）、REQ-039（名前。QU-06 の土台）、GDD §3.10（乱数・ハッシュの定義は 03 に委任）、03 §11.2 の `rng.test.js`・`hash.test.js`・`math.test.js`・`text.test.js`。

### 2.4 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-025（V8 と JavaScriptCore の差で結果がずれる） | 設計: 03 §3.2 の演算規則（LINT-08 で機械検査）、`detExp`・`detLog`。テスト: ゴールデン値を 16 進のビット列で固定し、T1c の自己診断と E2E（WebKit）で同じ値を出す |
| QR-039（名前の境界） | `normalizeName` の性質テスト。保存の検証は書記素を見ない（端末の Unicode の版の差で読めなくならない） |

### 2.5 テスト観点（guidelines §7.2）
U1 境界値（0・0xFFFFFFFF・`MAX_SAFE_INTEGER`・空文字・64/65 文字・16/17 書記素）、U3 決定性（ゴールデン値・状態の復元）、U4 異常系（AC-T1b-04・05・07）、U7 検証と無害化（名前）、U8 往復（seed のコード）。U2・U5・U6 は該当なし（理由を対応表に書く）。

### 2.6 テスト用のフック
`tools/golden.mjs`（ゴールデン値を作り直す。**F1 の後は意図した変更のときだけ**。guidelines §6.4）。`test/helpers/builders.js` の骨格（T2a が `makeBoxer`・`makeMatchInput` を足す）。

### 2.7 依存する凍結点・未解決の疑問
- 依存: T1a（package.json・tsconfig・`npm test`・`lint`）。T1a の途中から並行してよい（道具がそろったら結線する）。
- **F1 の凍結（T1b の完了時）**: `core/types.js` の §2.1〜§2.3、rng・hash（`checksum32` を含む）・seeds の定義と API、`core/errors.js`、`config/` のファイル分け、03 §1.3 のディレクトリ、03 §13 の規約。以後 `core/types.js` は**テックリードの承認制**（変更はテックリードが差分を指示し、依頼したタスクの開発者が入れる。型を変えてよいのは一度に 1 タスク。P1-A_tasks §1）。
- 未解決: なし（P1-A_tasks §8 ③ の名前の扱いは決定済み）。

---

## 3. T1c ブラウザの基盤と実機の準備

### 3.1 範囲
- 作るもの:
  - `src/platform/env.js`（03 §5.1 手順 1 の判定と guidelines §2.3 の機能検出。`?debug=1` のときだけ `window.__GAME_ENV__` を重ねる）と、**UA などの判定の純粋な部分 `src/platform/env.calc.js`**（ユニットの対象）。`<html>` に `data-*` を付ける。
  - `src/platform/viewport.js`（`--app-h`〔`visualViewport.height`、無ければ `innerHeight`〕、安全領域の値の読み取り、リサイズ・回転の購読を 100ms で間引く。**レイアウトモードと tier の計算は T4a の `ui/match/layout.calc.js`**）。
  - `src/platform/kv.js`（localStorage の包み: プローブ・try/catch・メモリへの縮退・`Result`。guidelines §4.6 S1・S2・S4）と、**エラーの分類の純粋な部分 `src/platform/kv.calc.js`**（`QuotaExceededError`・code 22・1014 → `'quota'` など）。キーの名前は `src/config/storage.js`（雛形を T1c が作る。持ち主は T4）。
  - `src/platform/lifecycle.js`（visibilitychange・pagehide・freeze・pageshow・storage の購読の口。処理の中身は T4・T5）。
  - `src/platform/images/store.js`（**プローブだけ**: IndexedDB の open に 2 秒のタイムアウト→1 回だけ再試行→テスト用の記録の put/get/delete→`idb`、だめなら localStorage の書き込みテスト→`ls`、だめなら `mem`。03 §7.7）。読み書きの本体（put・get・usage など）は T6。
  - `src/app/errors.js`（`window.onerror`・`unhandledrejection`・`securitypolicyviolation` を最新 100 件のリングバッファに。guidelines §5.6）・`src/app/log.js`（guidelines §5.7）。
  - `src/app/debug.js`（`window.__game` v1 の骨格。§3.7）。
  - 自己診断 `?selftest=1`（`src/app/selftest.js`。DOM だけの 1 画面。§3.4）と、音の確かめ `src/audio/probe.js`（AudioContext を最初のタップで作って resume するだけ。音の本体は T7）。
  - `tools/dev.mjs`（esbuild の watch＋serve＋`/__reload` の SSE）、`tools/serve.mjs` の `--https`（`node:https`。証明書と鍵は `.devcert/` から読む）と `--ca <path>`（iPhone に入れる CA の証明書〔公開部分〕を 1 つのパスでだけ配信）、`tools/devcert.ps1`（03 §10.4。Windows 標準の `New-SelfSignedCertificate` だけ）。
  - `docs/test_reports/spike_P1-A.md`（03 §14 の S-1〜S-8 のうち PC で確かめられる分の結果。実機の分は「DR-0 で確かめる」と書く）と、**実機の手順書 `docs/tech/device_setup.md`**（LAN の URL の開き方・Windows のファイアウォール・ローカル https の証明書の作り方と iPhone での信頼のさせ方と後片付け・自己診断のスクリーンショットの送り方）。リードQA の `docs/qa/device_checklist.md`（06 §7.3）はこれを参照する。
- 作らないもの: レイアウトモード・tier（T4a）、ImageStore の読み書き（T6）、音のエンジン（T7）、セーフモード（P1-A_tasks §4 ①）、`persist()` を自動で呼ぶこと（guidelines §4.7 T2。自己診断はボタンを押したときだけ）。

### 3.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T1c-01 | E2E スモーク（T1a の 4 プロジェクト）に足して緑: `__game.apiVersion === 1`、`__game.version` に app・engine・schema・phase・build、`await __game.ready` が解決、`__game.scene() === 'title'`、`__game.errors()` が空。CSP 違反の検査を `__game.errors()` に切り替える |
| AC-T1c-02 | `?selftest=1` が 4 プロジェクトで例外 0 で表示され、§3.4 の全項目に値か「未対応」「未実装（T○）」が出る |
| AC-T1c-03 | `?debug=1` を付けて `page.addInitScript` で `window.__GAME_ENV__ = {ios:true, standalone:true}` を置くと、`<html>` の `data-*` と `__game.debug.env()` の値に重なる。`?debug=1` が無いと重ならない（本番で偽装できない。guidelines §6.2） |
| AC-T1c-04 | `env.calc.js` のユニット: iPhone・iPadOS（Macintosh かつ `maxTouchPoints>1`）・macOS の Safari・Android の Chrome・Windows の Chrome/Edge・代表的なアプリ内ブラウザ（LINE・Instagram など）の UA で、ios・webkitItp・android・inApp が期待どおり（G0 r2 DATA-09） |
| AC-T1c-05 | `kv.calc.js` のユニット: 容量不足の 3 種（name・code 22・code 1014）が `'quota'`、それ以外が `'unavailable'`・`'unknown'` に分かれる。E2E: localStorage を使えなくした状態（`addInitScript` で `setItem` が投げる）で起動しても例外 0 で `__game.debug.storage.mode()` が kv のメモリ縮退を返す |
| AC-T1c-06 | ImageStore のプローブ: Chromium の http で `idb`、IndexedDB を使えなくした状態で `ls`、両方だめで `mem` になる（E2E で `addInitScript` による障害の注入）。プローブは起動を待たせない（`app:ready` の後に完了してよい。guidelines §1.2） |
| AC-T1c-07 | `debug.hashFights({seeds, R})` の口がある（T1 の時点では T1b のゴールデン値の計算を返す。T2a が試合の計算に差し替える）。Chromium と WebKit の中の値が Node の `golden_rng.json` と一致する（E2E。E2E-18 の土台） |
| AC-T1c-08 | QE-16 の「起動だけの版」: 読み込んだ後に `context.setOffline(true)` にしても、`__game.debug.hashFights` とタイトルが動き、外部への要求 0 |
| AC-T1c-09 | `npm run serve -- --https`（証明書がある場合）で PC の Chrome から `https://localhost:<port>/` が開ける（証明書を PC で信頼していない警告は可）。証明書が無いときは手順書の場所を出して終わる。`--ca` は指定した 1 ファイルだけを配信し、ほかのパスは http と同じ制限 |
| AC-T1c-10 | `tools/dev.mjs`: `src/` を保存すると 2 秒以内に開いているページが読み直される（手で確かめて記録。`dist` の本番のビルドには影響しない＝AC-T1a-11） |
| AC-T1c-11 | カバレッジ: `src/platform/*.calc.js` が guidelines §7.1 の `*.calc.js` の行（行 80・分岐 70・関数 85）を満たす |
| AC-T1c-12 | `docs/test_reports/spike_P1-A.md` に PC の結果（S-1: Chrome・Edge の https と file:// の IndexedDB の可否・100 枚〔約 5MB〕の保存、S-2: localStorage の実効の上限と例外、S-7: PC の fps の基準）と、実機の項目の一覧（DR-0 で確かめる）がある。`docs/tech/device_setup.md` がある |

### 3.3 トレース
REQ-009（外部通信ゼロ・オフライン。QE-16 の起動版）、REQ-031（WebKit・Chromium）、REQ-033（`--app-h`・安全領域の土台）、REQ-041・042（https・ホーム画面。DR-0／DR-5 の前倒し）、REQ-044（LAN の手順書。DEV-01）、REQ-045（file:// の保存の縮退）、REQ-046（保存の縮退の表示の土台）。06 §7.3 DR-0・§13.4 DEV-01・DEV-06・DEV-13（https の環境）。ADR-0012（QE-04 の T1 の口、QE-16 の T1 の版）。

### 3.4 自己診断 `?selftest=1` の項目（guidelines §1.7、03 §11.5）
| 項目 | 中身 |
|---|---|
| 版 | `__game.version` |
| 環境 | `env` の判定（ios・webkitItp・android・standalone・inApp・touch・file・secureContext）と UA |
| 画面 | `innerWidth×innerHeight`、`visualViewport` の大きさ、`--app-h`、安全領域の 4 値、DPR |
| 保存 | kv のプローブの結果、ImageStore のプローブの結果と所要時間、`navigator.storage.persisted()`・`estimate()`（使えれば）。**`persist()` は「persist() を試す」ボタンを押したときだけ**呼び、meta には書かない |
| 決定性 | T1b のゴールデン値をこの端末で計算した結果と期待値の一致（OK／NG と 16 進の値）。T2a の後は試合のハッシュも |
| 音 | 「音を確かめる」ボタン: AudioContext を作って resume → `state`、`navigator.audioSession` の有無（T7 の前の確かめ） |
| 性能 | 起動（`boot:start`→`app:ready`）の時間、簡単な Canvas のアニメを 3 秒回した fps。予報 200 本の時間は「未実装（T2c）」 |
| スパイク（`&spike=1` のときだけ） | S-1 IndexedDB に 100 枚（約 5MB）書いて読んで消す、S-2 localStorage の実効の上限を測って消す（キーは `ringline.spike.*` だけ。file:// では保存領域がほかの HTML と共通なので、最後に必ず消す）、S-4 JSON のファイルの選択・`navigator.share({files})`・`<a download>`、S-5 画像を 1 枚選んでデコードの時間・寸法・向き、S-8 名前の入力欄（キーボードの表示中の `--app-h`） |
| 書き出し | 結果を JSON の文字列でテキスト欄に出す（スクリーンショットか手で写して報告できるように） |

### 3.5 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-008（iOS 固有の挙動を確かめる手段が無い。high） | 自己診断（スクリーンショットで報告）、ローカル https（PI-010 案A）、手順書、スパイク。DR-0 で実機 |
| QR-012（file:// の制約） | kv・ImageStore の縮退と表示、file-chromium の E2E、S-1 の file:// の結果 |
| QR-025（エンジン差） | 自己診断と E2E（WebKit）でゴールデン値を突き合わせる（AC-T1c-07） |
| QR-038（外部通信） | `?debug=1` の偽装の口は本番で効かない（AC-T1c-03）、`serve --ca` は 1 ファイルだけ（AC-T1c-09） |
| QR-048（Android の実機なし） | env の判定は UA のユニットで確かめる（AC-T1c-04）。Android の実機の項目は残存リスクのまま |

### 3.6 テスト観点
- ユニット: `env.calc.js`（UA の表）、`kv.calc.js`（エラーの分類）。
- E2E: スモークの拡張（`__game`）、自己診断の表示、`__GAME_ENV__` の偽装、kv・ImageStore の縮退（障害の注入）、ゴールデン値の突き合わせ（Chromium・WebKit）、オフラインの起動版。
- 手動（記録を残す）: `dev.mjs` のライブリロード、`serve --https`、スパイクの PC の分。

### 3.7 テスト用のフック（`window.__game` v1 の T1 の分。guidelines §6.2）
`apiVersion`・`version`・`ready`・`scene()`・`errors()`、`debug`（`?debug=1` か dev のときだけ）の `hashFights`（口）・`env()`（環境の偽装と再判定）・`storage.mode()`・`storage.estimate()`・`perf()`（T1 の時点では `bootMs`・`readyMarkMs`）。ほかの項目は後のタスクが足す（骨格の形の凍結は F4＝P1-B の初日）。

### 3.8 依存する凍結点・未解決の疑問
- 依存: T1a（ビルド・E2E の基盤）。T1b の関数（ゴールデン値・hash）は最後に結線する（それまではスタブ）。
- T2a と並行してよい（ファイルが重ならない。`app/debug.js` の `hashFights` の差し替えだけ T2a が触る）。
- 未解決: なし。注意: `tools/devcert.ps1` は Windows の証明書ストア（現在のユーザー）に書くので、**実行はユーザー（または、ユーザーの承認を取ってから）**。§4。

---

## 4. ユーザーの手が要るもの（機械の受け入れ基準と分ける。完了の判定は待たない）
| 項目 | 中身 | 時機 | 依頼の経路 |
|---|---|---|---|
| ローカル https の証明書を作る | `tools/devcert.ps1` を PC で実行（現在のユーザーの証明書ストアに開発用の CA とサーバー証明書を作る。有効 90 日） | T1c の完了後、DR-0 の前 | サブPM → メイン PM → ユーザー |
| iPhone に CA を入れて信頼する | `device_setup.md` の手順（LAN の http で CA の証明書を開いてプロファイルを入れ、「証明書信頼設定」で信頼）。終わったら消す手順も書く | DR-0 | 同上 |
| DR-0（実機確認の回） | 06 §7.3: スパイクの実機の分（S-1・S-3・S-4・S-5・S-6・S-7・S-8）、LAN の接続、自己診断のスクリーンショット。https が要る項目（DEV-06・DEV-13 の一部）もこの環境で前倒しできる（06 §7.3 DR-5 の注） | T1c の完了後（P1-A の間。T2 と並行） | リードQA のチェックリスト → サブPM → メイン PM → ユーザー |

## 5. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-12-04 06:55 | v0.9 | 初版（リードQA の机上レビュー待ち）。§3 の節の順を §1・§2 にそろえた（3.4 は自己診断の項目の表） |
| 2026-12-04 | v0.9.1 | §1.4 の規則の番号を R-nn から LINT-nn に（lead-qa と合意した番号の規則。LINT-07〜15 を新しく振った。03 §15 の R-n との重なりも解消）。§1.3 の DATA-12 の参照の誤り（R-11・R-12 → LINT-01・LINT-13）を直した |
| 2026-12-04 | v0.9.2 | サブPM の実装のワークフローの台本（`tools/workflows/impl_task.js`）の確認から: T1a を T1a-1・T1a-2 の 2 回に分ける（§1.1。基準は変えない）、`.gitattributes` と CRLF の clone でのビルドの一致（AC-T1a-02・12）、並行の実行に耐えること（AC-T1a-13 を新設）、lint と `tsconfig.node.json` の対象から既存の道具（`tools/model_check/` など）とわざと違反した入力を除く（§1.4） |
| 2026-12-04 | v0.9.3 | AC-T1a-05: build-report に Node・esbuild の版と dist の SHA-256・大きさを書く（アイコンの PNG の圧縮が Node の zlib の版に依存しうるため） |
| 2026-12-04 17:14 | v0.9.4 | リードQA の DoR 判定（task_T1_2026-12-04、17:08）の §1 の分。**M-1**: AC-T1a-07 の full への切り替えの判定に、追跡していない新しいファイル（`git ls-files --others --exclude-standard`）を足す。リポジトリの根で実行し、git が使えないときは full に倒す。テストのケースも足した（guidelines §7.3 も同じに直した）。**m-1**: AC-T1a-10 に `%5c`・二重エンコード・NUL・`/.git/`・HEAD 200・ほかのメソッド 405 を書き写した。**m-2**: スモークは 4 プロジェクトにそろえる（guidelines §10 に file-chromium を足した。AC-T1a-08 は変えない）。**m-3**: `strings_ja.js` は正式のタイトル。**m-4**: §1.3 に REQ-025・038・050。§1 はこれで固める（T1b・T1c の分は v0.9.5） |
