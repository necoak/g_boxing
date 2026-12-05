# T1 基盤（T1a・T1b・T1c）のタスク仕様（DoR 用）

- 版: **v0.9.13（案）**／作成: 2026-12-04 06:55・更新: 2026-12-05 16:41（変更履歴）／作成者: テックリード（`tech-lead`）
- 状態: **リードQA の DoR 判定あり**（`docs/qa/reviews/task_T1_2026-12-04.md`、17:08。T1a-1 は条件付き通過〔M-1〕、T1a-2・T1b は通過、T1c は条件付き通過〔M-2〜M-4〕）。v0.9.4 で §1（T1a）の指摘〔M-1・m-1〜m-4 の T1a の分〕を反映し、§1 を固めた。v0.9.5 で §2〜§4 の指摘〔M-2〜M-4・m-4 の §3.3・m-5〜m-9・Q-1・Q-2〕を反映した（リードQA の解消の確認待ち）。**v0.9.6 で T1a-1 のコードレビュー（`docs/tech/reviews/code_T1a-1_2026-12-05.md` §3・§4）の決定を反映した**（T1a-2 の範囲の追加、AC-T1a-02・03・07・11 の注、§1.4、T1c-1・T1c-2 の追加〔AC-T1c-16〜18〕。受け入れ基準の読み方の変更と T1c への追加はリードQA の確認待ち）。分割の全体は `docs/tech/tasks/P1-A_tasks.md`。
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
  - **T1a-2 静的検査**: `tools/check.mjs`（§1.4 のソースの規則: LINT-01〔ソースの分〕・05〜14）と `test/tools/check.test.js`・`test/tools/fixtures/check/**`、`package.json` の `lint` に `check.mjs` を足す。AC-T1a-04（と、T1a-1 の分を含めた `lint` 全体が緑のまま）。**v0.9.6 で足したもの**（T1a-1 のレビュー §3・§4）: ① `tools/build.mjs` を分ける（dist の検査と禁止の一覧の定数を `tools/check_dist.mjs` に、4 本の道具の入口の判定〔`canonicalPath`・`entryState`〕を `tools/entry.mjs` に。どちらも `tools/*.mjs` の直下。build.mjs は 600 行以下を目標。gate.mjs は分けない）② `<!--` は置換せず、JS に残っていればビルドを止める（AC-T1a-03）③ dist の検査で script の本文の U+0000・`<!--` を誤りにする（LINT-02）④ LINT-01 の一覧を guidelines §4.1 N2（v1.5）にし、dist とソースで 1 つの定数を共有する ⑤ `--dev` の既定の出力先を `out/dev/` にする（AC-T1a-11）⑥ `playwright.config.mjs` を lint の対象の範囲に足し、default export の例外はこの 1 ファイルだけ（LINT-11）⑦ TL-01: `gate.mjs` の `collectChangedPaths` は、プロジェクトの根が git の作業ツリーの外なら `ok: false`（AC-T1a-07）。
  - **T1a-3 道具の直し**（v0.9.9。T1a-2 のレビュー `docs/tech/reviews/code_T1a-2_2026-12-05.md` §3〜§5、S-016）: 道具とそのテストだけを直し、製品のコード（`src/**`）は書かない。2 段で進め、① を終えて緑を確かめてから ② に移る。AC-T1a-04・14・15。
    - ① **分ける（振る舞いを変えない。TL-03）**: `tools/check.mjs` を 3 つに分ける。
      - 字句（`scanJs`・`scanCss`・`stripHtmlComments` など）は `tools/check_lex.mjs` に移す。
      - 依存のグラフ（`layerOf`・`ALLOWED_IMPORTS`・`lintImportGraph`・`findCycles`）は `tools/check_graph.mjs` に移す。
      - どちらも `tools/*.mjs` の直下なので、§1.4 の範囲・`.gitattributes`・tsconfig は変えずに済む。
      - `test/tools/check.test.js` も同じ単位で分ける（例 `check_lex.test.js`・`check_graph.test.js`）。`check.test.js` が自分の LINT-11 の警告を期待値にしている所は `[]` にする。
      - 分けた直後に、テストの件数と名前の一覧が分ける前と同じこと（移しただけ）を確かめ、返り値に付ける。
    - ② **網を直す**（guidelines v1.6 の §4.1 N2・§4.3 D1・§5.2）:
      - AC-05（LINT-01）: JS の本文では、バックスラッシュを実行時の文字で数える（N2 ③ の注）。JS の本文とは、src の .js・.mjs と dist のインラインの script を指す。HTML と CSS の本文は、書いたとおりの文字で数える。dist の検査は、script の本文とそれ以外を分けて当てる。
      - AC-05 の続き（v0.9.10 で直した。リードQA m-12 ③）: 普通の文字列（`'…'`・`"…"`）とタグの無いテンプレートの文字の部分は、**エスケープを JS の規則どおりに実行時の文字に戻してから**一覧を当てる。戻すのは `\n`・`\t` などの 1 文字のエスケープ、`\xHH`・`\uHHHH`・`\u{…}`、行の継続で、知らない 1 文字のエスケープ（`\e`）は `e` にする。そのため `'\x5c\x5cevil.example'`（実行時の `\\evil.example`）や `'https\x3a//evil.example'` も拾う。
      - `String.raw` などのタグ付きのテンプレートは、書いたとおりの文字で数える（`String.raw` は実行時も書いたとおりになるため。ほかのタグは確かめられないので安全の側に倒す）。
      - 正規表現のリテラルと、文字列の連結で作る形（`'\\' + '\\evil.example'`）は見ない。これは既知の見逃しで、guidelines N2 ③ の注に書いた。
      - SEC-05（LINT-01）: JS の本文の `httpEquiv` の語と、引用符で囲んだ `http-equiv`（N2 ②。引用符の中は大文字・小文字を区別しない。属性の名前は区別されないため）。dist とソースで同じ定数（`EXTERNAL_FORBIDDEN`）に入れる。
      - AC-06（LINT-08）: 括弧の無い `new Date`、`Math[`・`Math?.[` の添字、`Date[` の添字。
      - BREAK-09（LINT-08。v0.9.11。T1b のレビュー。guidelines v1.7 の追補 §5.2・03 §1.2・§3.2 にも同じ文を入れた）: 純粋な層では、識別子 `Date` をどの形でも使わない。`Math` は、直後が `.` か `?.` と許された名前のときだけ使える（分割代入・別名・引数など、`Math` を値として使う形は誤り）。`?.` は `.` と同じに扱う（`Math?.random` は `Math.random` と同じ）。**v0.9.13（リードQA の DoR m-14・m-15）**: 許された名前は次の 18 個だけ（許すものを並べる方式）: 03 §3.2 の演算 10 個（`sqrt`・`floor`・`ceil`・`round`・`trunc`・`abs`・`min`・`max`・`sign`・`imul`）と、Math の定数 8 個（`E`・`LN2`・`LN10`・`LOG2E`・`LOG10E`・`PI`・`SQRT1_2`・`SQRT2`。値が IEEE 754 で一つに決まる）。一覧の外（`Math.fround`・`Math.clz32` なども）は落とす。要るときは 03 §3.2 を直してから足す。識別子 `globalThis`・`self`・`global` も使わない（`globalThis['Math'].random()` のように、文字列のキーでグローバルを引く形を塞ぐ。`window` はもとから禁止）。`Intl` は `core/text.js` の `Intl.Segmenter` だけ。`.normalize` は、呼ばない参照と `?.` を含めて `core/text.js` だけ。**正規表現の案をそのまま写さない**（`=\s*Math\b` は T1b の `t = Math.imul(…)` にも当たる）。落ちる入力と通る入力は AC-T1a-15。
      - SEC-08（LINT-09）: `setHTMLUnsafe`・`parseHTMLUnsafe`・`setHTML`（D1）。
      - SPEC-08（LINT-07）: test/unit で、文字列のリテラルでない引数の動的 `import(` を誤りにする。例外は `test/unit/app.boot.test.js` の 1 本だけで、定数 1 か所に置く。test/unit から `node:` の組み込みは許す。
      - TL-04（LINT-07）: `src/**/*.calc.js` を純粋な層にする。許すのは、そのファイルの層の行と純粋な層の行の両方が許すものだけ（guidelines §5.2）。`src/portrait/render.js` の行（core・config・data・portrait）は今のまま。依存方向の手書きの表のテストも直す。
      - AC-09（対象の範囲）: `LINT_SCOPE` を、`src/**` と `tsconfig.node.json` の include（`tools/**/*.mjs`・`tools/**/*.js`・`test/**/*.mjs`・`test/**/*.js`・`playwright.config.mjs`）にそろえる。exclude は今と同じ。テストは include と exclude の両方の一致を見る。
      - `tools/` の下に新しいフォルダの道具を足すときは、`.gitattributes` にも `eol=lf` の行を足す（今は `tools/sim/**` だけ。AC-T1a-02）。
    - 許されたパスの目安（args はサブPM）: `tools/check*.mjs`（`check_dist.mjs` を含む）、`test/tools/check*.test.js`・`test/tools/build.check.test.js`・`test/tools/fixtures/check/**`。
    - src・tools/build.mjs・gate.mjs は触らない。T1b などのファイルが新しい規則に当たったら、直さずに申告する（直すかどうかはテックリードが決める）。
  - 順序: T1a-1 → T1a-2 → T1b → T1a-3 → T1c-1（LINT-08 の決定性の検査はコアを書く前に、DOM と platform の網は T1c-1 の前にそろえる。S-016）。
- `app/boot.js`（最小）: `performance.mark('boot:start')` → `#app` にタイトルの仮画面（アプリ名と版。文言は `data/strings_ja.js`。画面の作りは仮で、T4 で作り直す）→ `performance.mark('app:ready')`。T1c が env・viewport・kv・ImageStore のプローブ・`__game` をこの間に差し込む。

### 1.2 受け入れ基準
| ID | 基準（機械で判定） |
|---|---|
| AC-T1a-01 | 新しい clone で `npm ci` が通る。`package.json` に dependencies が無く、devDependencies の 4 つが exact（`^`・`~` なし）で上の版 |
| AC-T1a-02 | `npm run build` で `dist/index.html` が 1 枚だけできる（dist の中にほかのファイルは `build-report.json` だけ）。**同じコミットで 2 回ビルドすると SHA-256 が一致する**（`buildTime` は `SOURCE_DATE_EPOCH`、無ければ最後のコミットの時刻。03 §10.2）。**`core.autocrlf=true` で新しく clone したコピー（CRLF で checkout されうる）から作っても同じ SHA-256**（`.gitattributes` と、`build.mjs` が読み込んだ文字列の CRLF を LF に直すことの両方で守る）。注（v0.9.6）: T1a の間は buildTime を dist に埋めないので、buildTime の決定性は `build-report.json` で見る（dist に効くのは T1c-1 から。AC-T1c-16）。git も `SOURCE_DATE_EPOCH` も無いとき、T1a-1 は `BuildError` で止める（T1c-1 で決まった値への退避に変える） |
| AC-T1a-03 | dist の head: `<meta charset>` が最初、CSP メタが 2 番目で、どの `script`・`style`・`link` よりも前。CSP の文字列が guidelines §4.2 の本番の文字列と完全に一致し、`script-src` のハッシュがインラインの `<script>` 1 本の SHA-256 と一致（`</script` の置換の後の本文。**`<!--` は置換せず、esbuild の出力の JS に残っていればビルドを `BuildError` で止める**〔v0.9.6。置換は u・v フラグの正規表現を壊すため。03 §10.2 の 3〕。T1a-2）。viewport（`viewport-fit=cover`）・`apple-mobile-web-app-*`・`theme-color`・data URI のマニフェスト・アイコン（SVG と PNG の 180・192・512）がある（03 §5.6(1)、LINT-02・03） |
| AC-T1a-04 | `npm run lint` が 60 秒以内に緑。中身は guidelines §10 の ①〜③（静的検査・tsc 3 設定・dist の検査）。**検査の規則ごとに、違反を含む小さな入力で落ち、違反の無い入力で通るテスト**が `test/tools/check.test.js` にある（規則の一覧は §1.4） |
| AC-T1a-05 | サイズ予算（guidelines §1.1 の Phase1: 生 警告 0.8MB・失敗 1.0MB、gzip -9 失敗 300KB。値は `tools/budget.mjs` の 1 か所）を超える入力で `--check-dist` が落ち、警告の値で警告を出す（テストで確かめる）。`dist/build-report.json` にモジュール別の大きさの上位 20 件と import グラフ、**Node と esbuild の版、dist の SHA-256 と大きさ**がある（PNG の圧縮は Node の zlib の版で変わりうるので、ゲートの記録で同じ dist を作り直せるように版を残す） |
| AC-T1a-06 | `npm test` が `node:test` で `test/unit/**/*.test.js` と `test/tools/**/*.test.js`（道具のテスト。`test/tools/fixtures/**` には `*.test.js` の名前のファイルを置かない）を回す（`check` の ② も同じ。03 §10.1 の `test` の script と guidelines §10 の `npm test` の行も同じに直した。v0.9.5 で抜けを埋めた。基準は変えない）。モジュール別のカバレッジの判定の対象は `src/` だけ。`tools/coverage.mjs` が lcov から guidelines §7.1 の表のモジュール別の判定をして `coverage/summary.md` を出す。**表の対象のファイルをテストが import しないとき、0% として不合格にする**（テストで確かめる）。行・分岐・関数の 3 つを見る。lcov の `\` を `/` に直して照合する |
| AC-T1a-07 | `npm run check` が ①`lint` ②ユニット quick＋カバレッジ ③`sim smoke`（T2d までは「省略（T2d で有効）」と表示）④E2E スモークの順に回り、**各段の所要時間と合否の表**を出す。②は試合のファイル（guidelines §7.3 の一覧）が変わったとき `TEST_TIER=full` にする。**変わったかは、リポジトリの根（`git rev-parse --show-toplevel`）で実行した `git diff --name-only HEAD`（ステージ済み・未ステージ）と `git ls-files --others --exclude-standard`（追跡していない新しいファイル。S-009 ではタスクの間、新しいファイルは未コミットのまま残る）を合わせて見る**。git が使えない・リポジトリの中でない・HEAD が無いときは **full に倒し**、段の表に理由を出す。判定の関数（パスの一覧 → full か）と、一覧を集める関数（git の実行を差し替えられる形）をテストで確かめる。ケースに「追跡していない `src/core/fight/x.js` だけで full」「git が失敗して full」「試合の外のファイルだけで quick」を含める（リードQA M-1）。全体で 7 分以内（目標 5 分）。注（v0.9.6）: ① **プロジェクトの根が git の作業ツリーの外**（外の `GIT_DIR`・`GIT_WORK_TREE` が残っているときなど）も「分からない」として full に倒す（TL-01。T1a-2 で直し、ケースを足す）② git の無いコピーで check 全体が緑になるのは、T1c-1 までは `SOURCE_DATE_EPOCH` を付けたときだけ（buildTime。AC-T1a-02 の注）。T1a-1 はその形で合格とした |
| AC-T1a-08 | E2E スモーク（guidelines §10 の「T1〜T7 の間」）が **iphone13-webkit 390×664・pixel7-chromium 412×915・desktop-chromium 1366×768・file-chromium 1366×768** で緑: 起動 → タイトルが見える、`document.documentElement.scrollWidth ≤ clientWidth`、コンソールの error 0・`pageerror` 0・外部への要求 0・CSP 違反 0・`performance.getEntriesByType('resource')` に外部の URL なし |
| AC-T1a-09 | **共通フィクスチャの壊し試験**: テストの中でわざと外部への要求（例 `https://example.invalid/x.png` の `<img>`）と CSP 違反（インラインのイベント属性）を起こすと、フィクスチャが要求を止めて記録し、そのテストを落とす（`test.fail()` で期待どおりに落ちることを確かめる）。`playwright.config.mjs` に 03 §11.4 の全プロジェクトを定義する（スモークで回すのは上の 4 つ） |
| AC-T1a-10 | `tools/serve.mjs`: `dist/` だけを配信。`GET /` と `/index.html` は 200、`HEAD` は同じヘッダーで 200（本文なし）、ほかのメソッド（`POST`・`PUT`・`DELETE` など）は 405。**dist の外を指すパス**（`/../package.json`・`/%2e%2e/package.json`・`/%2e%2e%5cpackage.json`〔`%5c` は ``〕・二重エンコードの `/%252e%252e/package.json`・NUL を含む `/index.html%00.txt`）と `/docs/`・`/.git/` は 400・403・404 のどれか（200 にならず、dist の外のファイルを読まない。リードQA m-1）。ディレクトリの一覧を出さない、`Cache-Control: no-store`。起動時に LAN の IPv4 を全部出す（03 §10.4、guidelines §4.8）。パスの正規化はテストで確かめる |
| AC-T1a-11 | `--dev` のビルドにはライブリロードのスクリプトと `connect-src 'self'` が入り、本番のビルドには `__reload`・`EventSource`・`connect-src 'self'` が無い（`lint` が検査）。注（v0.9.6。T1a-2）: `--dev` の既定の出力先は `out/dev/`（`dist/` に書かない。開発用のビルドが dist に残って配置されないように。SEC-07）。`--out <dir>` で変えられる |
| AC-T1a-12 | `.gitignore` に `node_modules/`・`dist/`・`coverage/`・`test-results/`・`playwright-report/`・`.devcert/`・`out/`（見本帳など道具の出力の置き場。D-064）がある。`.gitattributes` が上の内容。`git status` に生成物が出ない |
| AC-T1a-13 | **並行の実行に耐える**（実装のワークフローでレビュアーが作業用のコピーで同時に回すため）: E2E のサーバーのポートは環境変数 `E2E_PORT` で変えられ、Playwright の `webServer.reuseExistingServer` は false（そのポートに別のサーバーがいたら、古いビルドを試さずに失敗して知らせる）。`npm run check -- --skip=e2e`（または環境変数 `CHECK_SKIP=e2e`）で E2E の段を飛ばし、段の表に「省略」と出る。`coverage/`・`test-results/` はリポジトリの中の決まった場所に出す（コピーごとに分かれる） |
| AC-T1a-14 | **T1a-3 ① 分ける**（v0.9.9。v0.9.10 でリードQA m-11・m-13 を反映）: 次の 3 つを満たす。① `tools/check.mjs`・`check_lex.mjs`・`check_graph.mjs` と、分けたテストのファイルがどれも 600 行以下で、`npm run lint` の LINT-11 の警告が 0 件。**① の直後と、② の後（T1a-3 の終わり）の両方で満たす** ② 分けた直後（② の前）の `npm test` の件数と名前の一覧が、分ける前と同じ。名前は describe と test の題をつないだもので、並べ替えて比べ、ファイル名は除く。違ってよいのは、自分の LINT-11 の警告を期待値にしていた所の期待値が `[]` に変わることだけ（名前は変わらない）。返り値に、前後の一覧の差（空）と、期待値を変えた所の一覧を付ける ③ dist の SHA-256（`SOURCE_DATE_EPOCH` を固定）が T1a-3 の前後で同じ |
| AC-T1a-15 | **T1a-3 ② 網**（v0.9.9）: 次の入力が、それぞれの規則で落ちるか通るかをテストで確かめる。期待は手で書く（定数から作らない）。**落ちる**: JS の文字列の `'\\\\evil.example'`・`'/\\evil.example'`（実行時の `\\`・`/\`）、エスケープで書いた `'\x5c\x5cevil.example'`・`'/\x5cevil.example'`・`'https\x3a//evil.example'`（v0.9.10。m-12 ③）、`String.raw` のテンプレートの `\\evil.example`（実行時も 2 文字）、`m.httpEquiv = 'refresh'`、`el.setAttribute('http-equiv', x)`・`el.setAttribute('HTTP-EQUIV', x)`、`new Date;`、`Math['random']()`・`Math?.['random']()`・`Date['now']()`（v0.9.10。m-12 ②）、`el.setHTMLUnsafe(s)`、`Document.parseHTMLUnsafe(s)`、`el.setHTML(s)`（v0.9.10。m-12 ①）、test/unit の `await import(url)`（例外のファイル以外）、`src/platform/x.calc.js` から `src/platform/kv.js` の import、`src/ui/x.calc.js` から `src/platform/` の import。**通る**: `new RegExp('\\d+')`・`'\\p{L}'`・`'C:\\temp'`、`'/\evil.example'`（実行時は `/evil.example`。`\e` は `e` になり、バックスラッシュは残らない）、`test/unit/app.boot.test.js` の計算した URL の import、test/unit からの `node:fs`、`src/platform/x.calc.js` から `src/core/types.js`、`src/ui/x.calc.js` から `src/core/` の import。**dist の側**: AC-05 と SEC-05 の形を dist の script に入れたものがソースと同じ結論になり、script の外（HTML の部分）の `\\evil.example`（書いたとおりの 2 文字）は落ちる。**範囲**: `isLintTarget` が `tools/lib/a.mjs`・`tools/x.js` で true、`tools/model_check/x.mjs` で false。**LINT-08 の網（v0.9.11。T1b のレビュー BREAK-09）**: 純粋な層（`src/core/x.js` として）で**落ちる**: `const { random } = Math;`・`const M = Math; M.random();`・`f(Math)`・`Math?.random()`・`const { now } = Date;`・`Date.UTC(2026, 0, 1)`・`Intl?.Segmenter`・`s.normalize?.('NFC')`・`const n = s.normalize;`・`Math.fround(x)`（一覧の外。v0.9.13 m-14）・`globalThis['Math'].random()`・`self['Math']['random']()`・`globalThis.Math.random()`（v0.9.13 m-15）。**通る**（T1b のコードから）: `t = Math.imul(t ^ (t >>> 15), t | 1);`・`return lo + Math.floor(next() * (hi - lo + 1));`・`return Math.min(Math.max(x, lo), hi);`・`const k = Math.round(x * INV_LN2);`・`if (m > Math.SQRT2) {`・`const c = 2 * Math.PI;`（定数。v0.9.13 m-14）。`src/core/text.js` としてだけ通る: `new Intl.Segmenter(SEGMENTER_LOCALE, { granularity: 'grapheme' })`・`s.normalize('NFC')`。`src/core/text.js` としても**落ちる**（例外がファイル全体に広がっていないこと。v0.9.13 m-16）: `new Intl.Collator('ja')`・`Math.random()`。T1b の src/core の 7 ファイルが、直した LINT-08 で合格のままであること |

### 1.3 トレース（REQ・GDD の受け入れ基準）
REQ-008（単一 HTML。SC-01）・REQ-009（外部通信ゼロ。SC-01・02、共通フィクスチャ）・REQ-010（Node・esbuild）・REQ-031（下限。tsc の lib・SC-06）・REQ-042（ホーム画面の meta。SC-03）・REQ-044（LAN サーバー）・REQ-045（file://。file-chromium のスモーク）・REQ-025・050（音声・画像ファイルを使わない。LINT-04）・REQ-038（ホバーに頼らない。LINT-05）。06 §5.3（`check` の構成）・§9（外部通信の多層）・§13.3（SC-01〜06）。dor_backlog §1 **DATA-12**（§1.4 の LINT-01 の追加と LINT-13）。

### 1.4 `tools/check.mjs` の規則（AC-T1a-04 の一覧。各規則にテスト）
- 番号は 03 §11 の静的検査の番号 **LINT-nn** にそろえる（LINT-01〜06 は旧 SC-01〜06。LINT-07 以降はテックリードが空いている次の番号を振る。lead-qa と合意した規則。03 §11.1）。
| LINT | 規則 | 出典 |
|---|---|---|
| LINT-01 | 外部通信: ソースの外部通信の API と URL（guidelines §4.1 N2 の一覧）＋ **DATA-12 の追加**（`RTCPeerConnection`・`RTCDataChannel`・`navigator.mediaDevices`・`'stun:'`・`'turn:'`・`'mailto:'`・`'sms:'`・`'tel:'`）、dist が 1 ファイルで外部 URL が無い。**v0.9.6**: 一覧は guidelines §4.1 N2（v1.5）を正とし、dist の検査とソースの検査で 1 つの定数を共有する（`tools/check_dist.mjs`）。v1.5 で足したもの: 接頭辞つきの WebRTC（`webkitRTCPeerConnection` など）、`'stuns:'`・`'turns:'`、`location` への直接の代入、`open(`、`<meta http-equiv="refresh"`、`//` の無い URL・`\` を使う URL、ドットの無い `//ホスト`（T1a-1 のレビュー SEC-01・SEC-03） | 旧 SC-01、§4.1、dor_backlog DATA-12 |
| LINT-02 | dist の CSP の位置・文字列・ハッシュ（AC-T1a-03）。**v0.9.6**: インラインの script の本文に U+0000 か `<!--` があれば誤り（CR と同じ扱い。HTML のパーサーが NUL を置き換えてハッシュが合わなくなる。SEC-05） | 旧 SC-02、§4.2 |
| LINT-03 | dist のホーム画面用の meta・アイコン・マニフェスト（AC-T1a-03） | 旧 SC-03 |
| LINT-04 | dist に音声・画像ファイルが無い（アイコンの PNG を除く） | 旧 SC-04 |
| LINT-05 | `:hover` だけで表示が変わる CSS の規則（`@media (hover:hover)` の外の `:hover`）、`dblclick` の購読、`contextmenu` を使う処理（`preventDefault` だけは許す） | 旧 SC-05、03 §11.4 |
| LINT-06 | 下限で使えない API（guidelines §2.2 の表） | 旧 SC-06、§2.2 |
| LINT-07 | 依存方向と循環（esbuild の metafile の import グラフ。guidelines §5.2 の表）。**v0.9.9（T1a-3）**: `src/**/*.calc.js` は層の行と純粋な層の行の両方が許すものだけ、test/unit の非リテラルの動的 `import(` は誤り（例外は `app.boot.test.js` だけ） | §5.2 |
| LINT-08 | core・match・portrait（`render.js` 以外）・`*.calc.js` の禁止 API（`window`・`document`・`navigator`・`localStorage`・`indexedDB`・`performance`・`Date.now`・`new Date(`・`Math.random`・超越関数・`**`・`localeCompare`・`Intl.`・`toLocaleString`）。**例外は `core/text.js` の `Intl.Segmenter` と `normalize` だけ**（P1-A_tasks §8 ③）。**v0.9.9（T1a-3）**: 括弧の無い `new Date`、`Math[`・`Date[` の添字も | §5.2、03 §3.2 |
| LINT-09 | `innerHTML`・`outerHTML`・`insertAdjacentHTML`・`document.write`・`createContextualFragment`・`DOMParser`・**`setHTMLUnsafe`・`parseHTMLUnsafe`・`setHTML`**（D1。v0.9.9、T1a-3）、インラインのイベント属性・`javascript:`・`target=_blank`（D4）、`postMessage`・`message` の購読（D5） | §4.3 |
| LINT-10 | `eval`・`new Function`・文字列の `setTimeout`/`setInterval` | §4.2 |
| LINT-11 | default export の禁止（**例外は `playwright.config.mjs` だけ**。Playwright が default export を読むため。例外の一覧は `check.mjs` の定数 1 か所。v0.9.6）、`console.*` の直接呼び出しの禁止（`tools/`・`test/` を除く）、ファイルの行数（600 行で警告） | §5.1・§5.7、03 §13 規約 2 |
| LINT-12 | `ui/`・`audio/` から `match/runner.js` の import の禁止（T-13）、`src/app/`・`src/ui/` での `choices:'off'` の禁止（03 §3.3） | §6.5、03 §3.3 |
| LINT-13 | 名前の入力欄（`h('input'` で `type` が text のもの）に `spellcheck="false"`・`autocomplete="off"`・`autocapitalize="off"` がある（**DATA-12**。入力欄は T8a で作るので、T1a は規則とテストだけ） | dor_backlog DATA-12、guidelines §4.3 |
| LINT-14 | `// @ts-check` が全 `.js` の先頭にある、`@ts-ignore` が無い | §5.4 |
| LINT-15 | dist のサイズ予算（AC-T1a-05）と、本番のビルドに開発用の物（`__reload`・`EventSource`・`connect-src 'self'`）が無い（AC-T1a-11） | §1.1、§10 ③ |
- **対象の範囲**（lint の規則と `tsconfig.node.json` の共通）: `src/**`・`test/**`・`tools/*.mjs`・`tools/sim/**`（T2d）。`tools/model_check/`・`tools/workflows/`・`tools/pmo/`・`tools/handover/`（既存の道具。試作・ワークフローの台本・PMO の補助で、規約の対象外）と、lint の規則のテスト用のわざと違反した入力（`test/tools/fixtures/check/**`）を除く。対象外を指定するのは 1 か所（`tools/budget.mjs` の隣の設定か `check.mjs` の先頭の定数）にし、tsconfig の `exclude` と同じ一覧にする。**v0.9.6**: 範囲に根の `playwright.config.mjs` を足す（`tsconfig.node.json` の include と同じにする）。**v0.9.9（T1a-3、AC-09）**: 範囲は `src/**` と `tsconfig.node.json` の include（`tools/**/*.mjs`・`tools/**/*.js` を含む）にそろえ、テストで include と exclude の両方の一致を見る。
- **規則ごとの対象**（v0.9.6）: 製品のコードの規則（LINT-01〔ソースの分〕・05・06・08・09・10・12・13）は `src/**` の外に当てない（範囲の上限。LINT-08・12・13 などは各行に書いた、より狭い範囲のまま）。道具とテストは Node で動き、`http://127.0.0.1` などを正当に使うため。規約の規則（LINT-11・14）は対象の範囲の全部。T1a-1 のファイルが新しい規則に当たったら、ファイルを直す（規則を緩めるときは申告する）。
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
- ユニット（`test/tools/`。`tsconfig.node.json`）: check の各規則（違反あり・なし）、budget の判定、coverage の集計（import されないファイル・`\` の区切り）、gate の「試合のファイルが変わったか」の判定（追跡していない新しいファイル・git が使えないときの full を含む。AC-T1a-07）、serve のパスの正規化とメソッド（AC-T1a-10 の各パス・HEAD・405）、build の CSP のハッシュの計算と置換（`</script`）、`<!--` が残ったときの `BuildError`（u フラグの正規表現・文字列の両方）、script の本文の U+0000・`<!--` の LINT-02、`--dev` の出力先、プロジェクトの根が git の作業ツリーの外のときの full（v0.9.6）。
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
- 作るもの: `src/core/types.js`（**F1 分＝03 §2.1〜§2.3 の typedef を写す**。モジュールの中だけで使う型〔例 MatchState の中で使う補助の型〕は各モジュールに置く。03 §2.3 に載っている `MatchState`・`FighterRuntime` そのものは写して F1 に入れる（v0.9.11。T1b のレビュー SPEC-05〕）、`src/core/errors.js`（`GameError`〔`code` を持つ〕とその派生 `InvariantError`・`InvalidDataError`・`ReplayMismatchError`。guidelines §5.6 の「プログラムの誤り」の型の置き場。03 §1.3 に足す）、`src/core/rng.js`・`hash.js`・`seeds.js`・`math.js`・`text.js`（03 §3.1・§3.2・guidelines §4.3 D3）、`src/config/` の雛形（03 §1.3 のファイル分け。中身は空の `Object.freeze({})` と持ち主のコメント。`version.js` は T1a）、`test/fixtures/golden_rng.json`・`tools/golden.mjs`、`test/helpers/builders.js` の骨格、`test/unit/{rng,hash,seeds,math,text}.test.js`。
- `math.js` は `clamp`・`lerp`・`detExp`・`detLog`・`logistic` だけ。GDD の正規分布の近似（§3.1 の「U₁+…+U₆−3」、§3.8 の「(U₁+…+U₄−2)·√3·3」）は、使う場所（T2a）で乱数を引く順に書く（引き順はエンジンの仕様。03 §3.1）。
- `text.js`: `normalizeName(s) → string`（D3 の手順。空になったら `''` を返し、おまかせ名に置き換えるのは呼ぶ側〔T8a〕）、`isStoredNameValid(s) → boolean`（V3 用。**UTF-16 の長さ 64 以下と、制御文字・双方向の制御文字・U+FEFF が無いことだけを見る。書記素の数は見ない**。P1-A_tasks §8 ③）。
- **細目（v0.9.7・v0.9.8。F1 で凍結される形。T1b の起動の args〔`tools/workflows/args/impl_T1b.json` の notes、19093c5〕と同じ）**:
  - **16 進の形**: `hex32` と `checksum32` は小文字で、0 埋めの 8 桁。`hex32(u8)` は `hashBytes(u8)` の 16 進の版（03 §3.1 の「16進8桁で返す版」）。浮動小数のゴールデン値は、`DataView` で float64 をビッグエンディアンの 16 桁の 16 進にする（`toString(16)` や 10 進の丸めは使わない）。
  - **不正な引数**: `weighted` の負・NaN・Infinity の重みと空の配列、`int` の lo>hi・安全な整数でない境界・幅（hi−lo+1）が 2^32 を超えるときは `InvariantError`（合計 0 と同じ。guidelines §5.6 のプログラムの誤り。幅の上限は、`next()` が 2^32 通りの値しか返さないため。v0.9.8、リードQA m-10）。`codeToSeed` は、文字列以外を含むどんな入力でも投げずに `null` を返す。
  - **`normalizeName`**（guidelines §4.3 D3 の読み方）:
    - ⓪ **順序は「除く → NFC → 空白 → 切る」**（v0.9.8。リードQA の DoR M-5。guidelines v1.5 の追補 2 で D3 も直した）。NFC の後に除くと、除いた文字の前後の基底の文字と結合文字が合成されないまま残る。2 回目に合成されるので、冪等が崩れる（例 'か'＋U+0001＋U+3099）。
    - ① 空白は `String.prototype.trim` が除くのと同じ文字とする（U+3000 を含む）。連続する空白は最初の 1 文字だけを残す（全角の空白を半角にしない）。U+2028・U+2029 は、その前に U+0020 に置き換えておく。
    - ② 孤立したサロゲートは、制御文字と同じく除く。
    - ③ 切るのは書記素の境界だけにする。切った後に、末尾の空白をもう一度除く（冪等のため）。1 つの書記素が UTF-16 で 64 を超えるときは、その書記素の前で止める。
    - ④ `Intl.Segmenter` のロケールは `'ja'` に固定する。書記素を数えるのは 16 個で止める（巨大な入力で遅くならないように）。
    - ⑤ **入力の先頭の 1,024 単位（UTF-16）だけを見る**（v0.9.11。T1b のレビュー SEC-02。guidelines v1.7 D3）。最初に切ってから ⓪ の手順に通す。切った所で分かれたサロゲートは「除く」で除かれる。1,024 単位より後ろの文字は使わない（例: 空白 2,000 個の後ろの名前は空になる）。1,024 単位以下の入力では、前の手順と出力が同じ。
    - ⑥ 双方向の制御文字に U+061C を足す（v0.9.11。T1b のレビュー SEC-03。Bidi_Control の全部。除く文字と `isStoredNameValid` の両方）。
    - ⑦ この関数の正規表現は `u` フラグを使わない（T1b のレビュー SEC-01。guidelines v1.7 D3）。
    - `isStoredNameValid` は上のまま（サロゲートも書記素も見ない）。
  - **引数の検査**（v0.9.11。T1b のレビュー SEC-05・SPEC-03・SPEC-07。03 §3.1・guidelines v1.7 §5.6）: **v0.9.12 で直した**: `deriveSeed` の世界シードと `createRng` の種は、uint32 の整数（0〜0xFFFFFFFF）でなければ `InvariantError`（`seed-range`・`rng-seed`）。−1・2^32 以上も受けない。`hash32` の鍵の誤り（`hash-key`）と、`checksum32`・`hashBytes`・`hex32` の型の誤り（`hash-input`）も `InvariantError`。T1b の core は `InvalidDataError` を投げない（guidelines v1.7 の追補 §5.6: 投げるのは検証の関数だけ）。ゴールデン値の `deriveSeed` の 2 行は、世界シードを −1 → 4294967295、4294967301 → 5 に書き換える（16 進の値は変わらない）。
  - **`config/` の雛形**: 03 §1.3 の 9 つ（`fight`・`career`・`timing`・`ui`・`audio`・`storage`・`budget`・`backup`・`portrait`）。export の名前はファイル名を大文字にしたもの（`FIGHT` など）、持ち主のコメントは guidelines §5.5（v1.5 の追補）。
  - **`tools/golden.mjs`**: 引数なしで乱数のゴールデン値を書く。T2a が `--fight` を足すので、引数で出すものを選べる形にしておく。出力はキーの順を固定し、改行は LF にして末尾に改行を付ける（2 回回して同じバイト列になる）。書く先は `test/fixtures/` の中だけ。
  - **テストの段階とカバレッジ**: quick と full は環境変数 `TEST_TIER` で切り替える（gate が渡す。無いときは quick）。`core/types.js` は typedef だけなので、`test/unit/types.test.js` で実行時に import する。import しないと、`tools/coverage.mjs` の core/** 全体の判定が「テストが import していないファイルがある」で不合格になる。`tools/coverage.mjs` は `CORE_BASE` に `errors.js` を足すだけ（AC-T1b-09）。

### 2.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T1b-01 | `tsc -p tsconfig.core.json` が緑。`core/types.js` の typedef が 03 §2.1〜§2.3 と一致する（項目名・型・コメントの節番号。違いがあればテックリードに出して 03 か実装を直す） |
| AC-T1b-02 | **v0.9.12**: `deriveSeed` の 2 行の世界シードを uint32 に書き換える（−1 → 4294967295、4294967301 → 5。16 進の値は変わらない）。**v0.9.11**: `detLog` の入力に x＝1.4320434861583635 を足す（級数の項を 12 から 11 に減らすとビットが変わる点。T1b の確認役の観察）。既存の値は変えず、足すだけ。`test/fixtures/golden_rng.json` に次を固定し、テストが一致を確かめる: `hash32(1,'fight',1)` ほか 10 組以上（0・`Number.MAX_SAFE_INTEGER`・負の整数・空文字・STREAMS の全種を含む）、`createRng(s)` の最初の 5 値（s＝0・1・0xFFFFFFFF・`hash32(1,'fight',1)`）を**16 進のビット列**で、`int`・`weighted` の固定の出力、`checksum32` の既知ベクトル（空・ASCII・**日本語**・サロゲートペア〔絵文字〕・1 万字）、`hashBytes`・`hex32`、`detExp`・`detLog` の固定の出力（16 進のビット列）、`seedToCode` の例 |
| AC-T1b-03 | **外の基準との突き合わせ**: `hashBytes` の FNV-1a の部分が、標準の FNV-1a 32bit の公開されている値と一致する（例: バイト列 "a" の FNV-1a は 0xe40c292c なので `hashBytes` は `fmix32(0xe40c292c)`）。ゴールデン値が自分の実装の写しだけにならないようにする |
| AC-T1b-04 | **v0.9.12**: 例外はすべて `InvariantError`（下の `hash32` の鍵〔`hash-key`〕も、v0.9.11 までの `InvalidDataError` から変えた。guidelines v1.7 の追補 §5.6）。`deriveSeed` の世界シードが uint32 の整数でない（−1・4294967296・4294967301・NaN・undefined・文字列・小数・Infinity）ときは `seed-range`。`checksum32`・`hashBytes`・`hex32` に型の違う値を渡すと `hash-input`。`hash32` は ASCII 以外の文字・0x20〜0x7E の外の文字（区切りの U+001F を含む）・安全でない整数・小数・NaN・オブジェクトで `InvariantError`（`hash-key`）を投げる。`checksum32` は任意の文字列で投げない |
| AC-T1b-05 | **v0.9.12**: `createRng` の種が uint32 の整数でない（−1・4294967296・NaN・undefined・文字列・小数・Infinity）ときは `InvariantError`（`rng-seed`）。0 と 0xFFFFFFFF は受ける。`createRng`: `int(lo, hi)` が範囲内（quick 10 万回／full 100 万回）、`weighted` は重み 0 を選ばず、合計 0 で `InvariantError`。§2.1 の細目の不正な引数（`weighted` の負・NaN・Infinity の重みと空の配列、`int` の lo>hi・安全な整数でない境界・幅が 2^32 を超える境界。境界の例: 幅がちょうど 2^32 は通り、2^32＋1 は投げる）で `InvariantError`（v0.9.8、リードQA m-10）。**分布の χ² 検定**: `int(0, 9)` の 10 区分（自由度 9）と `weighted([1, 2, 3, 4])` の 4 区分（自由度 3）で、χ² 統計量が有意水準 0.001 の臨界値（自由度 9 は 27.877、自由度 3 は 16.266）未満（quick 10 万回／full 100 万回。シードは固定してテストに書くので結果は揺れない。リードQA m-6）。`getState`→`rngFromState` で続きの列が一致する |
| AC-T1b-06 | `seedToCode`⇔`codeToSeed` の往復（ランダムな 1 万個の uint32 と 0・0xFFFFFFFF）。不正な長さ・文字・検査文字は `null`。小文字と Crockford の読み替え（O→0、I・L→1）を受ける。35bit のうち uint32 を超える値は `null`。**v0.9.11**: 検査文字は 1 文字の打ち間違いを見つけるが、文字の入れ替えは見つけない（03 §3.1）。テストの名前と中身をそれに合わせる（T1b のレビュー AC-03） |
| AC-T1b-07 | `detExp`・`detLog` の精度: [−700, 700]（exp）・(0, 1e300]（log）の一様と境界の点で `Math.exp`・`Math.log` との相対誤差 1e−13 以下（テストの中では `Math.exp` を使ってよい）。範囲外・NaN・0 以下の log は `InvariantError` |
| AC-T1b-08 | **v0.9.11**（SEC-02・SEC-03）: 結合文字の長い列（ccc の違う 2 つの結合文字を交互に 100 万字、と、同じ 2 つを 50 万字ずつ並べたもの）で、`normalizeName` が 1 秒以内に終わる（Node。quick でも回す）。1,024 単位の前後にまたがる入力（先頭の空白・結合文字・除く文字の詰め物の長さが 984〜1,064）でも、下の性質が成り立つ。1,024 単位以下の入力では、先頭で切らない場合と出力が同じ。U+061C は除かれ、`isStoredNameValid` は U+061C を含む文字列で false。`normalizeName`: guidelines §4.3 D3 の手順。性質テスト（quick 2,000／full 20,000 のランダムな Unicode 列）で、出力が書記素 16・UTF-16 64 以下、制御文字・双方向の制御文字・U+FEFF・孤立したサロゲートが無い、NFC である（`s === s.normalize('NFC')`）、**2 回かけても同じ**（冪等）。`isStoredNameValid` は `normalizeName` の出力に必ず true。**手で書いたケース**（v0.9.8、リードQA M-5）: 'か'＋U+0001＋U+3099 → U+304C、'e'＋（U+0001・U+200E・U+FEFF・孤立した U+D800 のどれか 1 つ）＋U+0301 → U+00E9、U+1100＋U+0001＋U+1161 → U+AC00 の 6 例で、出力が NFC で冪等。性質テストの入力は、ランダムな Unicode 列に加えて、除く文字・結合文字・空白・サロゲートペアを多めに混ぜたものも使う（ランダムな列だけでは M-5 の形にまず当たらない。テックリードの確かめでは、混ぜた 20 万件のうち 18,794 件が D3 の前の順で崩れた） |
| AC-T1b-09 | カバレッジ: `core/rng.js`・`hash.js`・`seeds.js`・`math.js`・`text.js` で行 100・分岐 95・関数 100（guidelines §7.1）。`core/errors.js` も同じ表に足す |
| AC-T1b-10 | `npm run lint` が緑（LINT-08 の禁止 API。`text.js` の例外以外は 0 件） |

### 2.3 トレース
REQ-039（名前。QU-06 の土台）、GDD §3.10（乱数・ハッシュの定義は 03 に委任）、03 §3.1（`rngFromState` による再開・`seedToCode` を含む）、03 §11.2 の `rng.test.js`・`hash.test.js`・`math.test.js`・`text.test.js`。シードの共有・再開に当たる REQ は無い（v0.9.4 までの「REQ-016・017」は誤り。リードQA Q-1）。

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
  - 自己診断 `?selftest=1`（`src/app/selftest.js`。DOM だけの 1 画面。§3.4）と、音の確かめ `src/audio/probe.js`（AudioContext を最初のタップで作って resume し、0.3 秒の試験音を鳴らす・`audioSession` の切り替え・`statechange` の記録。AC-T1c-15。音の本体は T7）。
  - `tools/dev.mjs`（esbuild の watch＋serve＋`/__reload` の SSE）、`tools/serve.mjs` の `--https`・`--cert-dir <dir>`（既定 `.devcert/`。`node:https`。AC-T1c-09）と `--ca <file>`（iPhone に入れる CA の証明書〔公開部分〕を 1 つのパスでだけ配信）、**`tools/devcert.mjs`**（Node 標準の `node:crypto` だけで開発用の CA とサーバー証明書を作る。**PC の証明書ストアにも OS の設定にも触れず、CA の秘密鍵はファイルに書かない**。AC-T1c-13。v0.9.4 までの `devcert.ps1` を置き換えた。リードQA M-4）、`package.json` の scripts に `devcert`。
  - `docs/test_reports/spike_P1-A.md`（03 §14 の S-1〜S-8 のうち PC で確かめられる分の結果。実機の分は「DR-0 で確かめる」と書く）と、**実機の手順書 `docs/tech/device_setup.md`**（LAN の URL の開き方・Windows のファイアウォール・ローカル https の証明書の作り方と iPhone での信頼のさせ方と後片付け・自己診断のスクリーンショットの送り方）。リードQA の `docs/qa/device_checklist.md`（06 §7.3）はこれを参照する。
- 作らないもの: レイアウトモード・tier（T4a）、ImageStore の読み書き（T6）、音のエンジン（T7）、セーフモード（P1-A_tasks §4 ①）、`persist()` を自動で呼ぶこと（guidelines §4.7 T2。自己診断はボタンを押したときだけ）。
- **実装の単位**（T1a と同じく 2 回に分ける。受け入れ基準は変えない）:
  - **T1c-1 ブラウザの基盤と自己診断**: `src/platform/**`（env・viewport・kv・lifecycle・images のプローブ）、`src/app/errors.js`・`log.js`・`debug.js`・`selftest.js`、`src/audio/probe.js`、`src/config/storage.js` の雛形、それぞれのユニットと E2E。**v0.9.6 で足したもの**: buildTime の決め方と dist への埋め込み・define の型の宣言（`tools/build.mjs`・`src/types/globals.d.ts`・`src/config/build_info.js`・tsconfig.core・web）、共通フィクスチャの WebRTC の網（`test/e2e/fixtures.mjs`）。AC-T1c-01〜08・11・14〜17・19（19 は v0.9.11）。
  - **T1c-2 実機の準備**: `tools/devcert.mjs`、`tools/serve.mjs` の `--https`・`--cert-dir`・`--ca`、`tools/dev.mjs`、`test/tools/devcert.test.js`・`serve` の https のテスト、`docs/tech/device_setup.md`、`docs/test_reports/spike_P1-A.md`（T1c-1 の自己診断を PC で回した結果）。**v0.9.6 で足したもの**: `serve.mjs` の `--root` の制限（AC-T1c-18）。AC-T1c-09・10・12・13・18。
  - 順序: T1b → T1a-3 → T1c-1 → T1c-2（S-016）。
  - **自己診断の「決定性」の期待値の置き場**（v0.9.9。T1a-2 のレビュー §5.3）: src から `.json` を束ねると LINT-07 の誤りになる（T1a-1 のレビュー SEC-04）。そのため、自己診断に要るゴールデン値は src の .js の定数に置く（例 `src/data/selftestGolden.js`。T1c-1。test/unit が import してよい層に置く。`app/` は test/unit から import できない〔guidelines §5.2〕）。unit test で `test/fixtures/golden_rng.json` の同じ項目と一致することを確かめ、JSON は束ねない。

### 3.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T1c-01 | E2E スモーク（T1a の 4 プロジェクト）に足して緑: `__game.apiVersion === 1`、`__game.version` に app・engine・schema・phase・build、`await __game.ready` が解決、`__game.scene() === 'title'`、`__game.errors()` が空。CSP 違反の検査を `__game.errors()` に切り替える |
| AC-T1c-02 | `?selftest=1` が 4 プロジェクトで例外 0 で表示され、§3.4 の全項目（保存領域の印・音・ライフサイクルを含む）に値か「未対応」「未実装（T○）」が出る |
| AC-T1c-03 | `?debug=1` を付けて `page.addInitScript` で `window.__GAME_ENV__ = {ios:true, standalone:true}` を置くと、`<html>` の `data-*` と `__game.debug.env()` の値に重なる。`?debug=1` が無いと重ならない（本番で偽装できない。guidelines §6.2） |
| AC-T1c-04 | `env.calc.js` のユニット: iPhone・iPadOS（Macintosh かつ `maxTouchPoints>1`）・macOS の Safari・Android の Chrome・Windows の Chrome/Edge・代表的なアプリ内ブラウザ（LINE・Instagram など）の UA で、ios・webkitItp・android・inApp が期待どおり（G0 r2 DATA-09） |
| AC-T1c-05 | `kv.calc.js` のユニット: 容量不足の 3 種（name・code 22・code 1014）が `'quota'`、それ以外が `'unavailable'`・`'unknown'` に分かれる。E2E: localStorage を使えなくした状態（`addInitScript` で `setItem` が投げる）で起動しても例外 0 で `__game.debug.storage.mode()` が kv のメモリ縮退を返す。**kv のプローブの試験用のキーは `ringline.probe`（名前は `config/storage.js`）で、プローブの後に必ず消す**（リードQA m-9） |
| AC-T1c-06 | ImageStore のプローブ: Chromium の http で `idb`、IndexedDB を使えなくした状態で `ls`、両方だめで `mem` になる（E2E で `addInitScript` による障害の注入）。プローブは起動を待たせない（`app:ready` の後に完了してよい。guidelines §1.2）。**プローブの試験用の記録は `ringline` DB の `images` の id `__probe__` で、プローブの後に必ず消す**。E2E（Chromium）で、プローブの完了の後に localStorage に `ringline.probe`・`ringline.spike.*` が無く、`images` が 0 件であることを確かめる（リードQA m-9。保存領域の印〔AC-T1c-14。`ringline.mark`・DB `ringline-mark`〕はボタンを押したときだけ書くので対象外） |
| AC-T1c-07 | `debug.hashFights({seeds, R})` の口がある（T1 の時点では T1b のゴールデン値の計算を返す。T2a が試合の計算に差し替える）。Chromium と WebKit の中の値が Node の `golden_rng.json` と一致する（E2E。E2E-18 の土台） |
| AC-T1c-08 | QE-16 の「起動だけの版」: 読み込んだ後に `context.setOffline(true)` にしても、`__game.debug.hashFights` とタイトルが動き、外部への要求 0 |
| AC-T1c-09 | `tools/serve.mjs --https --cert-dir <dir>`: `<dir>` の `server.crt`・`server.key` で `node:https` から配信する。**テストで機械で確かめる**: AC-T1c-13 の道具で `out/test/` の下に作った証明書を使い、`127.0.0.1` のポート 0（空いているポート）で起動して、`ca.crt` を `ca` に渡した**検証を省かない** https の要求（`rejectUnauthorized:false` を使わない）で、`servername` を `localhost` にした要求と、`127.0.0.1` に `servername` なしの要求（IP の SAN で照合される。iPhone は LAN の IP で開くので、DR-0 で効くのはこちら）の両方で `GET /` が 200。逆に、`servername` を SAN に無い名前（例 `example.com`）にすると `ERR_TLS_CERT_ALTNAME_INVALID`、`ca` を渡さないと検証の失敗になる（Node 22 で IP の SAN の照合と両方の失敗を手元で確かめた）。証明書が無いときは `docs/tech/device_setup.md` の場所を出して終了コード 1 で終わる。`--ca <file>` は http・https のどちらでも、その 1 ファイルだけを `/ringline-dev-ca.crt` で `Content-Type: application/x-x509-ca-cert` で配信し、ほかのパスは AC-T1a-10 と同じ制限（リードQA M-4 ③） |
| AC-T1c-10 | `tools/dev.mjs`: `src/` を保存すると 2 秒以内に開いているページが読み直される（手で確かめて記録。`dist` の本番のビルドには影響しない＝AC-T1a-11）。**記録は完了の申告の AC ごとの証拠に書き、テックリードが `docs/tech/reviews/code_T1c-2_<日付>.md` に写す**（リードQA Q-2。`spike_P1-A.md` はスパイクの結果だけ） |
| AC-T1c-11 | カバレッジ: `src/platform/*.calc.js` が guidelines §7.1 の `*.calc.js` の行（行 80・分岐 70・関数 85）を満たす |
| AC-T1c-12 | `docs/test_reports/spike_P1-A.md` に PC の結果（S-1: Chrome・Edge の https〔証明書は `npm run devcert -- --out out/devcert-pc` で作ったもの。PC では信頼させず、Playwright の `ignoreHTTPSErrors` か警告を越えて開く〕と file:// の IndexedDB の可否・100 枚〔約 5MB〕の保存、S-2: localStorage の実効の上限と例外、S-7: PC の fps の基準）と、実機の項目の一覧（DR-0 で確かめる）がある。`docs/tech/device_setup.md` に、LAN の URL の開き方・Windows のファイアウォール・`npm run devcert` と作られるもの（指紋の見比べ方）・iPhone での CA の入れ方と信頼のさせ方・**消し方（古いプロファイルを先に消す）**・LAN の IP が変わったときの作り直し・自己診断のスクリーンショットの送り方・保存領域の印と音の手順（§4）がある |
| AC-T1c-13 | **`tools/devcert.mjs`**（Node 標準の `node:crypto`・`node:os`・`node:fs` だけ。ASN.1 DER の組み立てを自前で書く。依存を足さない〔ADR-0008〕。リードQA M-4）: ①`--out <dir>`（既定 `.devcert/`）に `ca.crt`（CA の公開部分。PEM）・`server.crt`・`server.key`（PEM）・`info.json`（作成日時・期限・SAN の一覧・鍵の種類・CA とサーバーの証明書の SHA-256 の指紋）の 4 つだけを書く。**CA の秘密鍵はメモリの中だけに置き、サーバー証明書に署名したら捨てる（ファイルにもストアにも書かない）**。`--out` に既にファイルがあれば `--force` が無い限り何も書かずに終了コード 1 ②CA: 自己署名、basicConstraints CA:TRUE・pathLen 0（critical）、keyUsage keyCertSign・cRLSign（critical）、subjectKeyIdentifier、有効 90 日、subject の CN は `Ringline Dev CA <作成日>`。名前の制約（nameConstraints）は付けない（CA の鍵を残さないので守る相手がなく、iOS での扱いが DR-0 まで確かめられない失敗の原因を増やすだけ）③サーバー: subject の CN は `localhost`（空にしない）、subjectAltName に `localhost`・`127.0.0.1`・`<PC名>.local`（PC 名が DNS の名前に使えない文字を含むときは入れずに表示で知らせる）・`os.networkInterfaces()` の IPv4（非内部）の全部（`--ip a,b` で置き換え）、extKeyUsage serverAuth、keyUsage digitalSignature（critical）、basicConstraints CA:FALSE、authorityKeyIdentifier、有効 90 日（iOS の上限 825 日の内）、署名は SHA-256 ④鍵は既定で ECDSA P-256、`--key rsa` で RSA 2048（iOS が ECDSA を受けなかったときの控え）⑤`--dry-run` は作る中身（SAN・期間・鍵の種類・出力先）を JSON で出し、何も書かない ⑥**テスト**（`test/tools/devcert.test.js`。出力は `fs.mkdtempSync('out/test/devcert-')` の下で実行ごとに一意。`test-results/` は Playwright が実行のたびに消すので使わない。`out/` は消さずに残る〔`.gitignore`〕）: ec と rsa の両方で、`X509Certificate` で読めて `ca.ca === true`・`server.ca === false`・`server.checkIssued(ca)`・`server.verify(ca.publicKey)`・`ca.verify(ca.publicKey)`、SAN に `--ip` で渡した IP と `localhost` がある、`server.keyUsage` に serverAuth（1.3.6.1.5.5.7.3.1）、期間が 90 日、`server.key` の公開鍵がサーバー証明書の公開鍵と一致し CA の公開鍵と違う、出力先に秘密鍵（`PRIVATE KEY` を含むファイル）が `server.key` の 1 つだけ、`--dry-run` で何も書かない、`--force` が無いと上書きしない。AC-T1c-09 の https の要求がこの証明書で通る ⑦**ワークフローの中では本物の `.devcert/` を作らない**（テストは `out/` の下だけ）。本物は §4 の手順 |
| AC-T1c-14 | **自己診断の「保存領域の印」**（リードQA M-2。DEV-13・QR-049）: 「印を書く」で、kv の `ringline.mark`（`ringline.spike.*` の外。S-2 の後片付けに巻き込まれないため）と、IndexedDB の DB `ringline-mark` の store `mark`（**製品の `ringline` DB には書かない**。起動の掃除〔03 §5.1 手順 6〕と usage に巻き込まないため）の両方に `{at: ISO 8601 の時刻, where: 'tab'・'standalone'・'file'・'other', browser: UA の短い名}` を書く。ページを開いたときと「印を読む」で、kv・IDB それぞれの有無・時刻・書いた場所を表示する（読むだけで書かない）。「印を消す」で両方を消す（IDB は `deleteDatabase('ringline-mark')`）。S-1 のスパイクは別の DB `ringline-spike` を使い、S-2 は自分が書いたキーだけを消す（接頭辞で消さない）ので、どちらも印を消さない。E2E（Chromium）: 書く → 読み直した後に表示される → 消す → 無いと表示される。印は押したときだけ書く（AC-T1c-05・06 の「残らない」の対象外） |
| AC-T1c-15 | **自己診断の「音」**（リードQA M-3。S-6・QR-010）: ①「鳴らす」: 最初のタップで AudioContext を作って resume し、0.3 秒の試験音（OscillatorNode の正弦波 440Hz、GainNode で 0.01 秒のフェードイン・アウト、音量 0.2）を鳴らす ②「playback にしてから鳴らす」: `navigator.audioSession` があれば `type = 'playback'` にしてから ① と同じ音（無ければ「未対応」）。`audioSession.type` の今の値を表示する ③AudioContext の `statechange` を、時刻（`performance.now()` の秒）と `state`（`interrupted` を含む）つきで最新 20 件記録して表示し、書き出しの JSON に含める ④一度 playback にするとそのページでは戻らないので、画面に「既定と比べるときはページを読み直してから」と出す。E2E（Chromium）: ① を押して例外 0、`state` が `running`、statechange の記録が 1 件以上、`audioSession` は「未対応」と表示される（WebKit のエミュレーションでは例外 0 だけを見る）。音声ファイルを使わない（LINT-04） |
| AC-T1c-16 | **buildTime**（v0.9.6。T1c-1。T1a-1 のレビュー AC-10・SPEC-05・DET-04・DET-06）: `tools/build.mjs` の buildTime は ①`SOURCE_DATE_EPOCH` ②無ければ、根で実行した `git log -1 --format=%ct -- .`（根の下を変えた最後のコミット。外側のリポジトリの時刻を拾わない）③どちらも無ければ 0（`1970-01-01T00:00:00Z`）で、`build-report.json` の `buildTimeSource` を `'none'` にし、ビルドの表示に警告を出す（今の時刻は使わない）。buildTime を `__game.version.build` に埋める（AC-T1c-01）。テスト: (a) `SOURCE_DATE_EPOCH` を変えると dist の SHA-256 が変わる（define が効いている）(b) `SOURCE_DATE_EPOCH` 無しで、コミットのある一時の git のリポジトリで 2 回ビルドして SHA-256 と buildTime（`'git'`）が一致 (c) 外側のリポジトリの中に置いた `.git` の無いコピーで `'none'`。あわせて、define の値の型の宣言は `src/types/globals.d.ts`（`__DEV__`・`__APP_VERSION__`・`__BUILD_TIME__` の `declare const` の 3 行だけ。tsconfig.core・web の include に足す）、値を読むのは `src/config/build_info.js` の 1 か所だけにし、`typeof` で確かめてから使う（Node のユニットでは置き換わらないので決まった値にする） |
| AC-T1c-17 | **E2E の WebRTC の網**（v0.9.6。T1c-1。SEC-01。guidelines §4.1 N3 ⑥）: 共通フィクスチャが `addInitScript` で `RTCPeerConnection`・`webkitRTCPeerConnection`・`RTCDataChannel` を「呼ばれたら記録して投げる」関数に差し替え、記録が 1 件でもあればそのテストを落とす。壊し試験（`test.fail()`）で、ページの中で `new RTCPeerConnection()` を呼ぶと網に掛かることを確かめる（CSP の `connect-src` は WebRTC を止めないため） |
| AC-T1c-18 | **serve の配信するフォルダの制限**（v0.9.6。T1c-2。SEC-06 の残り）: `tools/serve.mjs` の `--root` は、根の下の `dist/` と `out/` の下（`out/dev/` を含む）だけを受け付け、ほかは終了コード 1（実体のパスで比べる。テストで確かめる）。Host のヘッダーは見ない（配信するのは公開するビルドの成果だけで、iPhone は LAN の IP で開くため）。`tools/dev.mjs` は `out/dev/` にビルドして配信する（`dist/` に書かない。AC-T1a-11 の注） |
| AC-T1c-19 | **名前の正規化と決定性の、エンジンでの固定の例**（v0.9.11。T1b のレビュー SEC-01・AC-02・DET-01。QR-025）: 次の 3 つが、Node と同じ結果になることを、WebKit と Chromium の E2E で確かめる。自己診断（§3.4 の「決定性」の行）でも、同じ 3 つを代表の点で見る。① `normalizeName('a'＋U+D800＋U+FEFF＋'b')` が `'ab'` で、`isStoredNameValid('a'＋U+FEFF)` が false。これは JavaScriptCore の `u` フラグの誤りの形（guidelines v1.7 D3）。② U+D800 の後ろに U+FC00〜U+FFFF の 1 文字を続けた入力のどれでも、孤立したサロゲートと U+FEFF が残らない。E2E は 1,024 通りの全部を、自己診断は数点を見る。③ `golden_rng.json` の digest の 4 つ（ed230909・b5f05b1f・29186315・0e3babde）が一致する。期待値は `src/data/selftestGolden.js`（§3.1）に置き、unit test で `golden_rng.json` と一致することを確かめる。iOS の実機は DR-0（§3.4 のスクリーンショット）で見る |

### 3.3 トレース
REQ-009（外部通信ゼロ・オフライン。QE-16 の起動版）、REQ-031（WebKit・Chromium）、REQ-033（`--app-h`・安全領域の土台）、REQ-041・042（https・ホーム画面。DR-0／DR-5 の前倒し）、REQ-044（LAN の手順書。DEV-01）、REQ-045（file:// の保存の縮退）、REQ-046（保存の縮退の表示の土台）、REQ-071（実機は iPhone。DR-0 の準備。リードQA m-4）、REQ-024（音の可否の確かめ。本体は T7）。06 §7.3 DR-0・§13.4 DEV-01・DEV-06・DEV-13（https の環境）。ADR-0012（QE-04 の T1 の口、QE-16 の T1 の版）。

### 3.4 自己診断 `?selftest=1` の項目（guidelines §1.7、03 §11.5）
| 項目 | 中身 |
|---|---|
| 版 | `__game.version` |
| 環境 | `env` の判定（ios・webkitItp・android・standalone・inApp・touch・file・secureContext）と UA |
| 画面 | `innerWidth×innerHeight`、`visualViewport` の大きさ、`--app-h`、安全領域の 4 値、DPR |
| 保存 | kv のプローブの結果、ImageStore のプローブの結果と所要時間、`navigator.storage.persisted()`・`estimate()`（使えれば）。**`persist()` は「persist() を試す」ボタンを押したときだけ**呼び、meta には書かない |
| 保存領域の印 | AC-T1c-14（印を書く・読む・消す。タブとホーム画面のアプリで保存領域が分かれるかを見る。手順は §4 の DR-0） |
| 決定性 | T1b のゴールデン値をこの端末で計算した結果と期待値の一致（OK／NG と 16 進の値）。名前の正規化の固定の例（AC-T1c-19。v0.9.11）。T2a の後は試合のハッシュも |
| 音 | AC-T1c-15（試験音・playback にしてから鳴らす・`statechange` の記録・`audioSession` の有無と今の値） |
| 性能 | 起動（`boot:start`→`app:ready`）の時間。Canvas の簡単なアニメを 3 秒回した fps を、**DPR の倍率（`width` = CSS の幅 × `devicePixelRatio`）と倍率 1 の 2 通り**で出し、倍率と実寸も出す（S-7。リードQA m-5）。予報 200 本の時間は「未実装（T2c）」 |
| ライフサイクル | `visibilitychange`・`pagehide`・`pageshow`（`persisted`）・`freeze`・`resume` を時刻つきで最新 20 件記録して表示し、`pageshow` の `persisted` が true だった回数を出す（S-8 の bfcache の戻り・QR-013。リードQA m-5） |
| スパイク（`&spike=1` のときだけ） | S-1 IndexedDB（DB `ringline-spike`。製品の DB と保存領域の印の DB には触れない）に 100 枚（約 5MB）書いて読んで消す、S-2 localStorage の実効の上限を測って消す（キーは `ringline.spike.*` だけで、消すのは自分が書いたキーだけ。file:// では保存領域がほかの HTML と共通なので、最後に必ず消す）、S-4 JSON のファイルの選択・`navigator.share({files})`・`<a download>`、S-5 画像を 1 枚選んでデコードの時間・寸法・向きと、中央を 256×256 に縮めて `toBlob('image/jpeg', 0.85)` にしたときのバイト数と `blob.type`（03 §7.6 手順 7。リードQA m-5）、S-8 名前の入力欄（キーボードの表示中の `--app-h`） |
| 書き出し | 結果を JSON の文字列でテキスト欄に出す（スクリーンショットか手で写して報告できるように） |

### 3.5 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-008（iOS 固有の挙動を確かめる手段が無い。high） | 自己診断（スクリーンショットで報告）、ローカル https（PI-010 案A）、手順書、スパイク。DR-0 で実機 |
| QR-012（file:// の制約） | kv・ImageStore の縮退と表示、file-chromium の E2E、S-1 の file:// の結果 |
| QR-025（エンジン差） | 自己診断と E2E（WebKit）でゴールデン値を突き合わせる（AC-T1c-07） |
| QR-038（外部通信） | `?debug=1` の偽装の口は本番で効かない（AC-T1c-03）、`serve --ca` は 1 ファイルだけ（AC-T1c-09） |
| QR-048（Android の実機なし） | env の判定は UA のユニットで確かめる（AC-T1c-04）。Android の実機の項目は残存リスクのまま |
| QR-010（音が鳴らない・止まらない） | 自己診断の音（試験音・playback の有無・`statechange` の記録。AC-T1c-15）で、消音スイッチ・`audioSession`・着信の後を DR-0 で実機で見る。本体の対処は T7 |
| QR-011（IndexedDB が開けない・返らない） | ImageStore のプローブ（2 秒のタイムアウト・1 回の再試行・`ls`・`mem` への縮退。AC-T1c-06）、起動を待たせない |
| QR-013（非表示・bfcache の戻り） | `lifecycle.js` の購読の口と、自己診断のライフサイクルの記録（`pageshow` の `persisted`。S-8）。処理の中身は T4・T5 |
| QR-049（タブとホーム画面のアプリで保存領域が分かれる） | 自己診断の保存領域の印（AC-T1c-14）で DR-0 に確かめる（DEV-13）。結果は I-035 の移し方の設計（P1-C）の前提 |

### 3.6 テスト観点
- ユニット: `env.calc.js`（UA の表）、`kv.calc.js`（エラーの分類）、`devcert.mjs`（AC-T1c-13 の ⑥）、`serve` の https と `--ca`（AC-T1c-09）、buildTime の 3 つの道と dist への効き（AC-T1c-16）、`serve` の `--root` の制限（AC-T1c-18）。
- E2E: スモークの拡張（`__game`）、自己診断の表示、`__GAME_ENV__` の偽装、kv・ImageStore の縮退（障害の注入）、ゴールデン値の突き合わせ（Chromium・WebKit）、オフラインの起動版、プローブの後片付け（AC-T1c-06）、保存領域の印（AC-T1c-14）、音（AC-T1c-15）、WebRTC の網の壊し試験（AC-T1c-17）。
- 手動（記録を残す）: `dev.mjs` のライブリロード、スパイクの PC の分。
- テックリードの充足の判定（AC にしない。openssl はどの環境にもあるとは限らないため）: 手元の openssl で、`devcert.mjs` の出力を `openssl asn1parse` で読み、同じ内容を openssl で作った参照の証明書と構造を比べ、`openssl verify -x509_strict -CAfile ca.crt server.crt` が通ることを確かめて、`code_T1c-2_<日付>.md` に書く（Node の `X509Certificate` と TLS は中身が OpenSSL なので、外の基準にならないため）。

### 3.7 テスト用のフック（`window.__game` v1 の T1 の分。guidelines §6.2）
`apiVersion`・`version`・`ready`・`scene()`・`errors()`、`debug`（`?debug=1` か dev のときだけ）の `hashFights`（口）・`env()`（環境の偽装と再判定）・`storage.mode()`・`storage.estimate()`・`perf()`（T1 の時点では `bootMs`・`readyMarkMs`）。ほかの項目は後のタスクが足す（骨格の形の凍結は F4＝P1-B の初日）。

### 3.8 依存する凍結点・未解決の疑問
- 依存: T1a（ビルド・E2E の基盤）。T1b の関数（ゴールデン値・hash）は最後に結線する（それまではスタブ）。
- T2a と並行してよい（ファイルが重ならない。`app/debug.js` の `hashFights` の差し替えだけ T2a が触る）。
- 決めたこと（v0.9.6。T1a-1 のレビューの質問 1・5 の答え）: buildTime の退避は AC-T1c-16、define の型の宣言の置き場所も AC-T1c-16。共通フィクスチャの 03 §11.4 との違い（`route.abort('failed')`・`routeWebSocket`・T1a の CSP 違反の拾い方・webServer の `--host 127.0.0.1` と `E2E_PORT`・`appUrl` は `'/'`）は 03 §11.4 に反映した。T1c-1 で CSP 違反の検査を `__game.errors()` に切り替えても、`routeWebSocket` と `'failed'` の中止は残す。
- 未解決: なし。注意: `tools/devcert.mjs` は `.devcert/`（リポジトリの中、`.gitignore`）に書くだけで、PC の証明書ストアにも OS の設定にも触れない。**ワークフローの中では本物の `.devcert/` を作らない**（テストは `out/` の下だけ）。本物を作るのは DR-0 の前の準備（§4）。

---

## 4. ユーザーの手が要るもの（機械の受け入れ基準と分ける。完了の判定は待たない）
| 項目 | 中身 | 時機 | 依頼の経路 |
|---|---|---|---|
| ローカル https の証明書を作る | `npm run devcert` を PC で実行する（Node だけ。**PC の証明書ストアや設定は変えない**。`.devcert/` に 4 つのファイルができる。消し方は `.devcert/` を消す）。リポジトリの中に書くだけなので、実行はテックリードかサブPM でよい（ユーザーの手は要らない）。作った CA の SHA-256 の指紋（`info.json`）を、iPhone で信頼する前にユーザーに見せる | T1c-2 の完了後、DR-0 の前 | サブPM |
| iPhone に CA を入れて信頼する | `device_setup.md` の手順（LAN の http で `/ringline-dev-ca.crt` を開いてプロファイルを入れ、「設定 > 一般 > 情報 > 証明書信頼設定」で信頼）。**何が変わるか**: iPhone に構成プロファイルが 1 つ入り、その CA を信頼する（CA の鍵は作った直後に捨てたので、この CA でほかの証明書は作れない。有効 90 日）。**消し方**: 「設定 > 一般 > VPN とデバイス管理」でプロファイルを削除。LAN の IP が変わったら作り直して入れ直す（古いプロファイルを先に消す）。`<PC名>.local` で開ければ作り直しは要らない（開けるかは DR-0 で確かめる） | DR-0 | サブPM → メイン PM → ユーザー |
| DR-0（実機確認の回） | 06 §7.3: スパイクの実機の分（S-1・**S-2**・S-3・S-4・S-5・S-6・S-7・S-8。リードQA m-8）、LAN の接続、自己診断のスクリーンショット。**保存領域の印**（スパイクと分けて、スパイクの前に行う）: Safari のタブで印を書く → ホーム画面のアプリで読む → アプリで書き直す → タブで読む → 両方で消す（AC-T1c-14）。**音**: 既定で鳴らす（消音スイッチの入・切）→ ページを読み直す → playback にしてから鳴らす（入・切）→ 着信か別のアプリの音の後に `statechange` の記録を見る（AC-T1c-15）。https が要る項目（DEV-06・DEV-13 の一部、`.local` の名前）もこの環境で前倒しできる（06 §7.3 DR-5 の注）。**https が通らなくても残りを LAN の http で進められる順にする**（https の項目は最後。チェックリストはリードQA） | T1c-2 の完了後（P1-A の間。T2 と並行） | リードQA のチェックリスト → サブPM → メイン PM → ユーザー |

## 5. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-12-04 06:55 | v0.9 | 初版（リードQA の机上レビュー待ち）。§3 の節の順を §1・§2 にそろえた（3.4 は自己診断の項目の表） |
| 2026-12-04 | v0.9.1 | §1.4 の規則の番号を R-nn から LINT-nn に（lead-qa と合意した番号の規則。LINT-07〜15 を新しく振った。03 §15 の R-n との重なりも解消）。§1.3 の DATA-12 の参照の誤り（R-11・R-12 → LINT-01・LINT-13）を直した |
| 2026-12-04 | v0.9.2 | サブPM の実装のワークフローの台本（`tools/workflows/impl_task.js`）の確認から: T1a を T1a-1・T1a-2 の 2 回に分ける（§1.1。基準は変えない）、`.gitattributes` と CRLF の clone でのビルドの一致（AC-T1a-02・12）、並行の実行に耐えること（AC-T1a-13 を新設）、lint と `tsconfig.node.json` の対象から既存の道具（`tools/model_check/` など）とわざと違反した入力を除く（§1.4） |
| 2026-12-04 | v0.9.3 | AC-T1a-05: build-report に Node・esbuild の版と dist の SHA-256・大きさを書く（アイコンの PNG の圧縮が Node の zlib の版に依存しうるため） |
| 2026-12-04 17:14 | v0.9.4 | リードQA の DoR 判定（task_T1_2026-12-04、17:08）の §1 の分。**M-1**: AC-T1a-07 の full への切り替えの判定に、追跡していない新しいファイル（`git ls-files --others --exclude-standard`）を足す。リポジトリの根で実行し、git が使えないときは full に倒す。テストのケースも足した（guidelines §7.3 も同じに直した）。**m-1**: AC-T1a-10 に `%5c`・二重エンコード・NUL・`/.git/`・HEAD 200・ほかのメソッド 405 を書き写した。**m-2**: スモークは 4 プロジェクトにそろえる（guidelines §10 に file-chromium を足した。AC-T1a-08 は変えない）。**m-3**: `strings_ja.js` は正式のタイトル。**m-4**: §1.3 に REQ-025・038・050。§1 はこれで固める（T1b・T1c の分は v0.9.5） |
| 2026-12-04 17:23 | v0.9.5 | リードQA の DoR 判定の §2〜§4 の分。**M-2**: 自己診断に保存領域の印（AC-T1c-14。製品の DB と分けた DB に書く。m-9 の「残らない」の対象外）。**M-3**: 音（AC-T1c-15。試験音・playback・`statechange` の記録）。**M-4**: `devcert.ps1` を `tools/devcert.mjs`（Node 標準の crypto だけ。PC のストアに触れず、CA の秘密鍵はファイルに書かない）に置き換え、AC-T1c-13 を新設。AC-T1c-09 をテストで作った証明書で機械で確かめる形に。§4 に何が変わるかと消し方。**m-4**: §3.3 に REQ-071（と REQ-024）。**m-5**: S-5 の JPEG のバイト数、S-7 の DPR の倍率、ライフサイクルの記録（S-8 の bfcache）。**m-6**: AC-T1b-05 の χ² の閾値（臨界値は計算で確かめた）。**m-7**: §3.5 に QR-010・011・013・049。**m-8**: DR-0 に S-2。**m-9**: プローブの試験用の記録の名前と後片付け。**Q-1**: §2.3 の REQ-016・017 を消した。**Q-2**: dev.mjs の記録の置き場所。T1c を T1c-1・T1c-2 の 2 回に分けた（§3.1）。AC-T1a-06 に道具のテスト（`test/tools/**`）も回すことを書いた（抜けを埋めただけで基準は変えない。03 §10.1・guidelines §10 も同じに）。保存領域の印のキーは `ringline.mark`・DB `ringline-mark`（S-2 の後片付けに巻き込まない）。AC-T1c-09 に IP の SAN の照合と失敗の 2 例 |
| 2026-12-05 04:54 | v0.9.6 | T1a-1 のコードレビュー（`docs/tech/reviews/code_T1a-1_2026-12-05.md`。承認・条件付き充足）の決定を反映。§1.1: T1a-2 の範囲に ①〜⑦（build.mjs を `tools/check_dist.mjs`・`tools/entry.mjs` に分ける、`<!--` で止める、script の本文の NUL・`<!--`、LINT-01 の一覧〔guidelines §4.1 N2 v1.5〕の共有、`--dev` の出力先 `out/dev/`、`playwright.config.mjs` の例外、TL-01）。§1.2: AC-T1a-02（buildTime の決定性は T1a の間は build-report で見る）・AC-T1a-03（`<!--` は置換せずビルドで止める）・AC-T1a-07（根が git の作業ツリーの外なら full、git の無いコピーは T1c-1 まで `SOURCE_DATE_EPOCH` が要る）・AC-T1a-11（`--dev` の出力先）の注。§1.4: LINT-01・02・11 の追加、範囲に `playwright.config.mjs`、規則ごとの対象。§1.6 のテスト観点。§3: AC-T1c-16（buildTime の退避と dist への埋め込み、define の型の宣言）・17（E2E の WebRTC の網）を T1c-1 に、AC-T1c-18（serve の `--root` の制限）を T1c-2 に。§3.8 に質問の答え。**受け入れ基準の読み方の変更と T1c への追加はリードQA の確認待ち**（DoD の確認のときに） |
| 2026-12-05 07:20 | v0.9.7 | サブPM の提案で、T1b の起動の args（19093c5）の notes に書いた細目を §2.1 にも写した。どれも F1 で凍結される形なので、T1b の DoD と T2a 以降が読む仕様から抜けないようにした。写したのは、16 進の形、不正な引数、`normalizeName` の読み方（空白・孤立したサロゲート・書記素の境界で切る・ロケール）、`config/` の雛形 9 つと export の名前、`golden.mjs` の出力、`TEST_TIER` と `types.test.js`。受け入れ基準は変えていない |
| 2026-12-05 07:26 | v0.9.8 | リードQA の T1b の DoR の読み直し（0778b97、条件付き通過）を反映した。**M-5**: `normalizeName` の順序を「除く → NFC → 空白 → 切る」にした（§2.1 の細目 ⓪。guidelines v1.5 の追補 2 で D3 も直し、ADR-0009 の要約も合わせた）。AC-T1b-08 に、手で書いた 6 例（出力が NFC で冪等）、出力が NFC であること、孤立したサロゲートが無いことを足した。性質テストの入力に、除く文字・結合文字・空白を多めに混ぜた列を足した。**m-10**: `int` の境界が安全な整数でないときと、幅が 2^32 を超えるときも `InvariantError` にし（§2.1 の細目）、AC-T1b-05 に不正な引数と幅の境界（2^32 は通る、2^32＋1 は投げる）を足した |
| 2026-12-05 09:57 | v0.9.9 | T1a-2 のコードレビュー（`docs/tech/reviews/code_T1a-2_2026-12-05.md` §3〜§5）と S-016 から直した。§1.1 に T1a-3（道具の直し: ① check.mjs と check.test.js を振る舞いを変えずに分ける〔TL-03〕② AC-05・06・09、SEC-05・08、SPEC-08、TL-04 の網）と AC-T1a-14・15 を足し、順序を T1b → T1a-3 → T1c-1 にした。§1.4 の LINT-07・08・09 と対象の範囲に v0.9.9 の注を付けた。§3 に順序と、自己診断の決定性の期待値の置き場（src/data の .js の定数。JSON は束ねない）を足した。10:03 に追いの直し: AC-05 のタグ付きのテンプレートの扱い、SEC-05 の大文字・小文字、AC-T1a-15 の 2 つの入力、期待値の置き場を app から data に（test/unit から app は import できないため） |
| 2026-12-05 10:07 | v0.9.10 | リードQA の T1a-3 の DoR（b12fd22、通過・Minor 3）を反映した。m-11: AC-T1a-14 ① の 600 行以下と警告 0 件は、② の後にも満たす。m-13: 名前の一覧は describe と test の題をつないで並べ替えて比べ、ファイル名は除く。期待値を `[]` に変えた所は別の一覧にする。m-12: 落ちる入力に `setHTML`・`Math?.[`・`Date[`・エスケープで書いたバックスラッシュを足した。AC-05 は、文字列のエスケープを実行時の文字に戻してから当てることにした（`\x5c` なども拾う）。正規表現のリテラルと文字列の連結は既知の見逃しとして guidelines N2 ③ に書いた。リードQA の例の `'/\evil.example'` は、実行時は `/evil.example` なので、通る入力に置いた |
| 2026-12-05 13:45 | v0.9.11 | T1b のコードレビュー（`docs/tech/reviews/code_T1b_2026-12-05.md`）から直した。§2.1: MatchState の読み方（SPEC-05）、normalizeName は入力の先頭 1,024 単位だけを見る（SEC-02）・U+061C（SEC-03）・u フラグを使わない（SEC-01）、引数の検査（SEC-05・SPEC-03・SPEC-07）。AC-T1b-02（detLog の点）・04・05・06・08 に v0.9.11 の分を足した（T1b のコミットの前の直しで入れる）。T1a-3 に LINT-08 の網（BREAK-09）と AC-T1a-15 の入力を足した。§3 に AC-T1c-19（SEC-01 の固定の例と digest を、WebKit と Chromium の E2E・自己診断で）を足した |
| 2026-12-05 13:55 | v0.9.12 | T1b のレビューの見直し（記録の §4.5）。§2.1 の「引数の検査」・AC-T1b-02・04・05 を直した: 世界シードと createRng の種は uint32 の整数だけ（v0.9.11 の「安全な整数は >>> 0」をやめた。ゴールデン値の deriveSeed の 2 行は、同じ値の uint32 に書き換える）。T1b の core の例外はすべて InvariantError（hash32 の鍵も。guidelines v1.7 の追補 §5.6）。BREAK-09 の網を guidelines と 03 にもそろえた |
| 2026-12-05 16:41 | v0.9.13 | リードQA の T1a-3 の差分の DoR の Minor（m-14〜16。docs/qa/reviews/task_T1_2026-12-04.md）を入れた。m-14: Math の許された名前を、許すものを並べる方式で 18 個に決めた（03 §3.2 の演算 10 個と定数 8 個）。m-15: 純粋な層で識別子 globalThis・self・global を禁止。m-16: text.js として落ちる入力を足した。AC-T1a-15 の入力と §1.1 の T1a-3 ② の文。T1a-3 の範囲は LINT-08 の網の中で、少し広がるだけ |
