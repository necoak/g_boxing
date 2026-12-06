# dev:T1a-5a（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-abd17484474080bee
- フェーズ: Implement
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T05:27:42.995Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "status": "blocked",
  "blockedReason": "止まったのは、許されたパスの外にある既存のテスト 1 件の期待だけです。⓪ の和を仕様の字面どおり（同じ位置で同じ文言は 1 件）にすると、T1a-4 の SEC-02 のテスト test/tools/check_nets.test.js:254〜259 が落ちます。テスト名は「T1a-3 までの読み方より隠す所を増やさない（\"<!--!>\" は字句の規則ではコメントの続きだが、今までどおり当てる）」です。\n\n- 入力: `<a title=\"<!--\"><!--!><a href=\"https://evil.example\">x</a><i title=\"-->\">`\n- 落ちる理由: T1a-3 までの読み方では、`<!--\"><!--!>` が空白になります。そのため入口の行 `<a href=\"http` が 1 つ目の `<a` の位置で当たります。今の読み方では 2 つ目の `<a` の位置で当たります。位置が違うので和では 2 件になり、外の URL を合わせて 3 件です。\n- 期待と結果: 期待は 2 件（入口・URL）で、結果は 3 件（入口・入口・URL）です。\n- 範囲: npm run check の ②（631 件中 630 件が合格）が、この 1 件で不合格になります。ほかの段と、ほかのテスト 630 件は合格です。\n\ncheck_nets.test.js は allowedPaths の外なので直していません。重複の鍵を行単位に変えるのも仕様の字面に反するので、していません。確認のため、作業用の写し tree_fix で、この期待だけを 3 件に変えて流しました（git init・E2E_PORT=5300）。npm run check は全段合格でした（631/631、51.8 秒）。テックリードの判断は questions の (a)・(b) です。\n\nS-019: 作ったジャンクション（どれもリポジトリの node_modules を指し、消していません）は deviations の最後に並べました。",
  "checkGreen": false,
  "checkTable": "本物の作業ツリー（C:\\dev\\g_boxing。最終の状態。出力の全文は WORK\\check_final.txt）:\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 2.6 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 13.4 秒 | 不合格 | TEST_TIER: quick（試合のファイルの変更なし）。テストが失敗（終了コード 1）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 32.3 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定） |\n| 合計 | 48.5 秒 | 不合格 | 目標 5 分・上限 7 分の内 |\n- ② の内訳: tests 631・pass 630・fail 1。落ちたのは check_nets.test.js の「T1a-3 までの読み方より隠す所を増やさない…」の 1 件だけ（blockedReason）。\n\n補助の証拠（作業用の写し WORK\\tree_fix。変えたのは check_nets.test.js:257 の後に 1 行足しただけで、期待を 3 件にした。git init でコミット 1 つ・E2E_PORT=5300。出力は WORK\\check_tree_fix_final.txt）:\n| ① lint | 2.8 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 15.7 秒 | 合格 | tests 631・pass 631・fail 0 |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 32.9 秒 | 合格 | 4 プロジェクト。ポート 5300 |\n| 合計 | 51.8 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\nWORK = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a",
  "filesChanged": [
    "tools/check.mjs",
    "tools/check_external.mjs",
    "test/tools/check_t1a5a.test.js",
    "test/tools/check_tsc.test.js",
    "test/tools/check_dist_nets.test.js",
    "test/tools/fixtures/check/tsc_reference_lib.js",
    "test/tools/fixtures/check/tsc_reference_types.d.ts",
    "test/tools/fixtures/check/tsc_plain.js",
    "test/tools/fixtures/check/tsc_plain.d.ts",
    "test/tools/fixtures/check/README.md"
  ],
  "acEvidence": [
    {
      "id": "AC-T1a-18 ⓪ DEF-005 を閉じる確かめ（リードQA の道具）",
      "pass": true,
      "evidence": "4833723 の写しは、git show 4833723:tools/<名前> で 12 個の .mjs を WORK\\old4833723\\tools\\ に書き出して作った（budget・build・check・check_dist・check_graph・check_lex・coverage・entry・gate・golden・icon・serve）。写しの中の import は書き換えていない。写しの根 WORK\\old4833723\\node_modules は、リポジトリの node_modules を指すジャンクション。\n\nコマンド: node docs/qa/tools/def005_html_forms.mjs WORK/old4833723 /c/dev/g_boxing > WORK/def005_after.txt; echo \"exit=$?\"\n- 終了コードはパイプを通さずに取った。結果は exit=0。\n- 比べるため、変える前（HEAD の道具）に同じ道具を流すと exit=1・「後退した入力 16」だった（WORK\\def005_before.txt）。\n\nWORK\\def005_after.txt の全文:\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <!-- x --!><a onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <!--><a onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <!---><a onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 0→0 | LINT-01 0→0 | <!-- 閉じない <a onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 0→0 | LINT-01 0→0 | <a title=\"<!--\" onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <!-- <a onclick=\"x()\"> --><a target=\"_blank\" href=\"#\">b</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a href=\"javascript:x()\">j</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y-->\" onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y-->\" target=\"_blank\" href=\"#\">b</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y-->\" href=\"javascript:x()\">j</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"<!-- y -->\" onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title='x<!--y-->' onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y--!>\" onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!---->\" onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--\" class=\"y-->\" onclick=\"x()\">a</a>\nTL20 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <div title=\"a<!--b-->c\" onmouseover=\"x()\"></div>\nTL20 | 増えた | LINT-09 0→1 | LINT-01 0→0 | <style>/* <!-- */</style><a onclick=\"x()\">a</a>\nTL20 | 増えた | LINT-09 0→1 | LINT-01 0→0 | <script type=\"text/plain\"><!--</script><a onclick=\"x()\">a</a>\nTL20 | 増えた | LINT-09 0→1 | LINT-01 0→0 | <textarea><!--</textarea><a onclick=\"x()\">a</a>\nTL20 | 増えた | LINT-09 0→1 | LINT-01 0→0 | <title><!--</title><a onclick=\"x()\">a</a>\nTL20 の計 20 形: LINT-09 が後退 0、LINT-01 が後退 0、増えた 4\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a onclick=\"x()\">a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a href=\"javascript:void 0\">x</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a href=\"#a\" target=\"_blank\">x</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y-->\" onclick=\"x()\">a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <div title=\"a<!--b-->c\" onmouseover=\"x()\"></div>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y--!>\" onclick=\"x()\">a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!---->\" onclick=\"x()\">a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title='x<!--y-->' onclick='x()'>a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y\" data-a=\"z-->\" onclick=\"x()\">a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y-->\" href=\"javascript:void 0\">a</a>\nQA16 | 同じ | LINT-09 1→1 | LINT-01 0→0 | <a title=\"x<!--y-->\" target=\"_blank\" href=\"#a\">a</a>\nQA16 | 同じ | LINT-09 0→0 | LINT-01 0→0 | <a title=\"<!--\" onclick=\"x()\">a</a>\nQA16 | 同じ | LINT-09 0→0 | LINT-01 1→1 | <meta http-equiv=\"refresh\" content=\"0\">\nQA16 | 同じ | LINT-09 0→0 | LINT-01 1→1 | <meta title=\"x<!--y-->\" http-equiv=\"refresh\" content=\"0\">\nQA16 | 同じ | LINT-09 0→0 | LINT-01 1→1 | <link title=\"x<!--y-->\" rel=\"preconnect\" href=\"#a\">\nQA16 | 同じ | LINT-09 0→0 | LINT-01 2→2 | <a title=\"x<!--y-->\" href=\"http://evil.example/\">a</a>\nQA16 の計 16 形: LINT-09 が後退 0、LINT-01 が後退 0、増えた 0\n後退した入力 0（合格は 0）"
    },
    {
      "id": "AC-T1a-18 ⓪ src の .html の落ちる入力と通る入力（lintFile。件数・文言まで完全に一致）",
      "pass": true,
      "evidence": "テストは test/tools/check_t1a5a.test.js（12 件とも合格）。\n\n同じ入力を 3 つの道具で比べた（WORK\\compare_forms.txt。比べる台本は WORK\\compare_forms.mjs）。左から 4833723 → HEAD 4416755 → 作業ツリー。\n\n落ちる入力:\n- LINT-09（インラインのイベント属性 1 件）の 7 形はどれも、LINT-09:2 → 誤り 0 件 → LINT-09:2:インラインのイベント属性。\n  - `<a title=\"x<!--y-->\" onclick=\"x()\">a</a>`\n  - `<div title=\"a<!--b-->c\" onmouseover=\"x()\"></div>`\n  - `<a title=\"x<!--y--!>\" onclick=\"x()\">a</a>`\n  - `<a title='x<!--y-->' onclick=\"x()\">a</a>`\n  - `<a title=\"<!-- y -->\" onclick=\"x()\">a</a>`\n  - `<a title=\"x<!---->\" onclick=\"x()\">a</a>`\n  - `<a title=\"x<!--y\" data-a=\"z-->\" onclick=\"x()\">a</a>`\n- `<link title=\"x<!--y-->\" rel=\"preconnect\" href=\"#a\">`: LINT-01 1 件 → 0 件 → `LINT-01:2:外部へ出る API・入口がある: <link rel=preconnect 等`\n- `<meta title=\"x<!--y-->\" http-equiv=\"refresh\" content=\"0\">` と `<meta title=\"x<!--y-->\" http-equiv=\"REFRESH\" content=\"3600;url=./x\">`: どちらも 1 件 → 0 件 → `LINT-01:2:外部へ出る API・入口がある: <meta http-equiv=\"refresh\"`\n- `<a title=\"x<!--y-->\" href=\"http://evil.example/\">a</a>`: 2 件 → URL の 1 件だけ → 2 件（`外部へ出る API・入口がある: <a href=\"http` と `外部 URL がある: http://evil.example/`）\n- タグの読みで落ちる形 `<meta title=\">\" http-equiv=\"refresh\" content=\"0\">`: 0 件 → 0 件 → `LINT-01:2:…<meta http-equiv=\"refresh\"` の 1 件\n\n通る入力（3 つとも誤り 0 件）:\n- `<a title=\"x<!--y-->\" href=\"#top\">a</a>`\n- `<p title=\"a<!--b-->c\">x</p>`\n- `<!-- <a onclick=\"x()\"> --><p>x</p>`\n- `<meta name=\"description\" title=\"x<!--y-->\" content=\"z\">`\n- `<!-- <meta http-equiv=\"refresh\" content=\"0\"> --><p>x</p>`\n\nほかに確かめた形: `<style title=\"x<!--y-->\">a:hover {…}</style>` の LINT-05 は、1 件 → 0 件 → 1 件。"
    },
    {
      "id": "AC-T1a-18 ⓪ dist の HTML の部分（<body> の直後）の meta の 3 形",
      "pass": true,
      "evidence": "テストは test/tools/check_dist_nets.test.js の「T1a-5a ⓪（AC-T1a-18）: <body> の直後の、属性値にコメント・\">\" がある meta refresh は、タグの読みで 1 件」（合格）。\n\n次の 3 形を <body> の直後に入れた。どれも LINT-01 の誤りがちょうど `['外部へ出る API・入口がある: <meta http-equiv=\"refresh\"']` の 1 件になる（完全に一致で見た）。\n- `<meta title=\"x<!--y-->\" http-equiv=\"refresh\" content=\"0\">`\n- `<meta title=\"x<!--y-->\" http-equiv=\"REFRESH\" content=\"3600;url=./x\">`\n- `<meta title=\">\" http-equiv=\"refresh\" content=\"0\">`\n\n壊し試験 M2（タグの読みを外す）で、このテストが落ちることを確かめた。"
    },
    {
      "id": "AC-T1a-18 ⓪ 通しの形 c2・c5（作業ツリーの写しで npm run lint）",
      "pass": true,
      "evidence": "写しは WORK\\tree_c2 と WORK\\tree_c5（作業ツリーを写し、node_modules はジャンクション）。\n\n写しに .git が無いので、どれも SOURCE_DATE_EPOCH=86400 で流した。付けないと、ビルドで「buildTime を決められない」と出て exit 1 になる（WORK\\lint_tree1_control.txt）。\n\n対照: 何も変えない写し WORK\\tree1 では、SOURCE_DATE_EPOCH=86400 npm run lint が exit=0。\n\n- c2: src/index.html の `<div id=\"app\"></div>` の直後に `<a title=\"x<!--y-->\" onclick=\"x()\">` を入れた。SOURCE_DATE_EPOCH=86400 npm run lint は exit=1。\n  - 出力: `LINT-09  不合格` / `- 誤り: src/index.html:9: インラインのイベント属性`（WORK\\c2_lint_final.txt）\n- c5: `</head>` の直前に `<meta title=\"x<!--y-->\" http-equiv=\"refresh\" content=\"3600;url=./x\">` を入れた。exit=1。\n  - 出力: `LINT-01  不合格` / `- 誤り: src/index.html:6: 外部へ出る API・入口がある: <meta http-equiv=\"refresh\"`（WORK\\c5_lint_final.txt）\n- 対照: 同じ 2 つの写しの tools/*.mjs を HEAD（T1a-4）のものに替えると、c2・c5 とも exit=0（WORK\\c2h_lint.txt・c5h_lint.txt。穴があることの再現）。\n- 終了コードはパイプを通さずに取った。\n- 本物の src/index.html は書き換えていない（git status に出ない）。"
    },
    {
      "id": "AC-T1a-18 ① LINT-14 の reference の指示（src の .js）",
      "pass": true,
      "evidence": "テストは test/tools/check_t1a5a.test.js の「T1a-5a ①」の 4 件（合格）。\n\n落ちる入力: `src/core/x.js` と `src/platform/x.calc.js` の 2 行目に次の 3 つを書くと、どれも `LINT-14:2:/// <reference の指示がある（tsc に lib・types・ファイルを足して、型の網を外す。T1a-5a の SEC-01）` の 1 件になる（完全に一致）。4833723 と HEAD では、どれも誤り 0 件だった（compare_forms.txt）。\n- `/// <reference lib=\"dom\" />`\n- `/// <reference types=\"node\" />`\n- `/// <reference path=\"./g.d.ts\" />`\n\n通る入力: `const s = '/// <reference lib=\"dom\" />';` は誤り 0 件。\n\nほかに確かめた形:\n- 4 行目に書いても 1 件。no-default-lib・`///<reference`・`<REFERENCE` も 1 件。src/ui も 1 件。\n- テンプレート・ブロックのコメントの中と、ふつうの `///` のコメントは 0 件。\n- tools/x.mjs と test/unit/x.test.js は対象の外。"
    },
    {
      "id": "AC-T1a-18 ① tsc の網（core の --listFilesOnly と逆の例）",
      "pass": true,
      "evidence": "テストは test/tools/check_tsc.test.js の ⑤〜⑧（合格）。\n\n- ⑤ 本物の tsconfig.core.json の --listFilesOnly は、許す一覧の外が 0 件。lib.es5.d.ts・lib.decorators.d.ts と src の下のファイルがあることも確かめた。\n- ⑥ 判定を、手で書いた 14 のパスで確かめた（根を /w/src/repo にした）。外になるのは次の 9 つ。\n  - lib.dom・lib.webworker・lib.scripthost\n  - lib のフォルダの下のフォルダの中\n  - @types/node\n  - test/\n  - srcx/\n  - lib のフォルダの外の lib.es2015\n  - lib.es5.d.ts が無い一覧は AssertionError で落とす。\n- ⑦ 逆の例: 一時の設定（extends で本物を継ぎ、include: []、files は fixture だけ）で確かめた。\n  - `/// <reference lib=\"dom\" />` の .js: 一覧に、lib.es5.d.ts と同じフォルダの lib.dom.d.ts がある。fixture を除いた一覧の外は ['lib.dom.d.ts'] だけ。\n  - `/// <reference types=\"node\" />` の .d.ts: 一覧に /node_modules/@types/node/ の下がある。判定も外と読む。\n- ⑧ 対照: reference の無い .js と .d.ts は、fixture を除くと外が 0 件で、@types/node も無い。\n\n手で流した一覧は WORK\\tsc\\list.*.txt にある。lib のフォルダは C:/dev/g_boxing/node_modules/@typescript/typescript-win32-x64/lib/ だった。\n\nsrc の .d.ts の reference を ⑤ が落とすかを写しで確かめた（WORK\\tree_dts。core の include に src/types/**/*.d.ts を足して src/types/g.d.ts を置いた。WORK\\dts_probe.txt）。\n- lib=\"dom\": ⑤ が落ちた\n- types=\"node\": ⑤ が落ちた\n- src の外への path: ⑤ が落ちた\n- reference 無し: ⑤ は合格"
    },
    {
      "id": "AC-T1a-18 §6・AC-T1a-04（npm run lint が 60 秒以内に緑、今の src・test・dist は合格のまま）",
      "pass": true,
      "evidence": "npm run check の ① lint は 2.6 秒で合格（WORK\\check_final.txt）。\n- 出力: ソースの静的検査（対象 73 ファイル）は LINT-01・05〜14 がどれも合格。dist の検査は LINT-01・02・03・04・15 がどれも合格。\n- 規則ごとの落ちる入力と通る入力は、test/tools/check_t1a5a.test.js（⓪・① の LINT-01・05・09・14）と check_dist_nets.test.js（dist の LINT-01）に足した。"
    },
    {
      "id": "AC-T1a-14 ①（どのファイルも 600 行以下、LINT-11 の警告 0 件）",
      "pass": true,
      "evidence": "最終の行数（wc -l）:\n- tools: check.mjs 575・check_dist.mjs 415・check_external.mjs 431・check_graph.mjs 443・check_html.mjs 382・check_lex.mjs 529\n- test/tools: check.test.js 424・check_dist_nets.test.js 192・check_eol.test.js 125・check_graph.test.js 337・check_lex.test.js 346・check_nets.test.js 553・check_t1a5a.test.js 163・check_tsc.test.js 211・build.check.test.js 589\n\nnpm run check の lint の出力は「LINT-11  合格」（警告の行なし）。\n\ncheck.mjs は 600 行を超えないので、check_html.mjs には移していない（AC-T1a-14 ② の移しは無い）。\n\nテストの名前の一覧の前後（WORK\\before_tap.txt と after_tap.txt を WORK\\tap_names.mjs で比べた）: 614 件 → 631 件。足したのは 17 件で、消えたものは 0 件。"
    },
    {
      "id": "AC-T1a-14 ③（dist の SHA-256 が T1a-5a の前後で同じ）",
      "pass": true,
      "evidence": "SOURCE_DATE_EPOCH=86400 node tools/build.mjs で前後を比べた。\n- 前（変える前に作業ツリーで作り直した）: index.html 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50、build-report.json a71bab6314a791ecf767e59b8c089c2a00ff42f9abd103e8636f18f93c6c464f\n- 後（最終）: 同じ 2 つの値\n\nどちらも仕様の値と一致した。"
    },
    {
      "id": "T1a の受け入れ基準 AC-T1a-01〜17 を T1a-5a の後も満たす（npm run check が緑）",
      "pass": false,
      "evidence": "本物の作業ツリーの npm run check は exit=1。② が tests 631・pass 630・fail 1 だった。\n\n落ちたテスト:\n- describe: 「T1a-4 のレビュー SEC-02: src の .html のコメント・script・style の範囲は、HTML の字句の規則どおりに読む」\n- test: 「T1a-3 までの読み方より隠す所を増やさない（\"<!--!>\" は字句の規則ではコメントの続きだが、今までどおり当てる）」\n- 場所: test/tools/check_nets.test.js:256\n- actual: ['外部へ出る API・入口がある: <a href=\"http', '外部へ出る API・入口がある: <a href=\"http', '外部 URL がある: https://evil.example']\n- expected: ['外部へ出る API・入口がある: <a href=\"http', '外部 URL がある: https://evil.example']\n\n原因は blockedReason のとおり。仕様の「同じ位置で同じ文言は 1 件」の和では、2 つの読み方で入口の行の位置が違う。\n\n写しで直した差分（WORK\\tree_fix_check_nets.diff）:\n`257a258 >       '外部へ出る API・入口がある: <a href=\"http',`\nこの 1 行を足した写しでは、npm run check が 631/631 で全段合格だった。\n\nほかの AC-T1a-01〜17 のテスト 630 件は合格。"
    }
  ],
  "viewpoints": "| 観点 | 対応するテスト（describe ＞ test。ファイル） |\n|---|---|\n| U1 境界値 | check_t1a5a.test.js の ⓪「タグの読み: http-equiv の値は文字参照を戻し、前後の ASCII の空白を除き…」（前後の TAB・空白は除き、&nbsp; は除かない。refreshx・値の無い http-equiv・name=refresh は通る）。「LINT-09: 属性値の中に閉じたコメントがある…どの閉じ方・引用符でも 1 件」（空のコメント `<!---->`・`--!>` で閉じる形・2 つの属性値にまたがる形）。「1 つのタグで 1 件…タグが 2 つなら 2 件」。① の「何行目でも、no-default-lib でも…空白の無い・大文字の形でも 1 件」。check_tsc.test.js の ⑥（根の道の /src/、lib のフォルダの直下と下のフォルダ、lib のフォルダの外の lib.es） |\n| U2 不変条件 | 「1 つのタグで 1 件: 行の正規表現・タグの読み・2 つの読み方のどれで当たっても同じ位置なので 1 件」。「通る: …本当のコメントの中は誤り 0 件」（src の本当のコメントの中は当てない）。和は、どちらの読み方の当たりも隠さない（DEF-005 の道具で後退 0。acEvidence）。check_tsc ⑤（core の tsc が読むのは src の下と lib.es・lib.decorators だけ） |\n| U3 決定性 | なし。道具の検査は乱数・時刻を使わない。dist の SHA-256（SOURCE_DATE_EPOCH=86400）が前後で同じことは acEvidence の AC-T1a-14 ③ で確かめた |\n| U4 異常系 | check_tsc ⑥ の「lib.es5.d.ts が無い一覧は判定できないので落とす」（assert.throws。空振りで合格にしない）。⑦・⑧ の listWith は、fixture がちょうど 1 つ一覧にあることと status 0 を assert する。check_t1a5a の「通る:…」の閉じのタグ `</meta title=\">\" http-equiv=\"refresh\">`（ブラウザが捨てる属性）。値の無い `http-equiv` |\n| U5 移行 | なし。セーブのスキーマ・版に関わる変更が無い |\n| U6 式の手計算 | どの期待も手で書いた（規則・行・文言・件数を完全に一致。定数から作らない）。check_tsc ⑥ は、手で書いた 14 のパスに対して、外になる 9 つを手で書いた |\n| U7 検証と無害化 | 拒否するケース: check_t1a5a ⓪ の LINT-09 の 7 形・LINT-01 の link・meta 2 形・a（2 件）・`<meta title=\">\"…>`・LINT-05 の style、① の LINT-14 の 3×2 形と no-default-lib など。check_dist_nets の dist の meta の 3 形。check_tsc ⑦ の逆の例（lib.dom・@types/node が一覧に入る）。通す側: check_t1a5a の「通る:」の 2 件と、check_tsc ⑧ の対照 |\n| U8 往復 | なし。往復のある変換を作っていない（文字参照を戻すのは 1 回だけで、既存の check_nets・check_dist_nets のテストが見る） |\n壊し試験: WORK\\mutate_final.txt。WORK\\tree1 の写しの中だけで 15 か所を 1 つずつ変え、どれもテストが落ちた。変えた所:\n- legacy の読み方を外す\n- タグの読みを外す\n- trim をしない／JS の trim にする\n- 文字参照を戻さない\n- 閉じのタグも数える\n- reference を見ない／空白 1 つ・小文字だけにする／文字列の中も見る\n- src の判定を /src/ の部分一致にする\n- lib.dom を許す\n- 直下に限らない\n- 和で同じ位置の当たりを 1 つにしない\n- @types を @type の部分一致にする\n- lib のフォルダを決め打ちにする",
  "deviations": [
    "LINT-14 の reference の指示は src の `.mjs` にも当てた（仕様は「src の .js」）。src の .mjs はそれだけで LINT-14 の誤りなので、件数が 1 つ増えるだけ（誤検知の側）。",
    "meta refresh のタグの読み（isRefreshEquiv）は、http-equiv の属性が 2 つ以上あると、どれか 1 つが refresh なら当てる。ブラウザが使うのは最初の 1 つだけなので、誤検知の側。",
    "src の .html の LINT-05・LINT-09 は、2 つの読み方の和を uniqueHits に通すので、並びが「表の行の順」から「位置の順」に変わった（LINT-01 は前から位置の順）。既存のテストで並びが変わって落ちたものは無い。uniqueHits は check.mjs から使うので、check_external.mjs から export した。",
    "AC-T1a-18 の入力のほかにも、テストを足した。\n- LINT-05 の和（`<style title=\"x<!--y-->\">a:hover…`。4833723 で落ち、HEAD で通っていた形）\n- タグの読みの細部（文字参照・ASCII の空白・&nbsp;・閉じのタグ・2 つのタグ）\n- check_tsc ⑥（判定を手で書いた一覧で確かめる）\n- ① の範囲（src/ui・tools・test）",
    "test/tools/fixtures/check/README.md に、新しい tsc の fixture の説明を 1 行足した（許されたパス fixtures/check/** の中）。",
    "c2・c5 の写しには .git が無いので、npm run lint は SOURCE_DATE_EPOCH=86400 を付けて流した。付けないと、何も変えない写しでもビルドが「buildTime を決められない」で exit 1 になる（確認役が取り直すときの注意）。tree_fix だけは、写しの中で git init してコミットした。",
    "⑦ の types の逆の例は、この機械では C:/Users/necoak/node_modules/@types/node/ に解決された。一時の設定は os.tmpdir() に置くので、そこから上へたどると、ユーザーのフォルダの node_modules が先に見つかるため。リポジトリの node_modules/@types/node に解決される道は、この機械では通っていない。判定は部分一致の `/node_modules/@types/node/` なので、どちらに解決されても当たる。",
    "作業用の写しと記録（WORK の下。消していない）: old4833723・head4416755（道具の写し）、tree1・tree_c2・tree_c5・tree_c2h・tree_c5h・tree_dts・tree_fix（作業ツリーの写し）、tsc\\（一時の設定と一覧）、各 .txt の記録、compare_forms.mjs・mutate.mjs・mutate2.mjs・dts_probe.mjs・tap_names.mjs。mutate.mjs は最初の版で、heredoc で \\ が崩れて一部の置き換えが空振りした。使わずに mutate2.mjs で取り直した。WORK = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a",
    "S-019 の申告。作ったジャンクションは 9 つで、どれも C:\\dev\\g_boxing\\node_modules を指す。消していない。片付けはサブPM に任せる。\n- WORK\\old4833723\\node_modules\n- WORK\\head4416755\\node_modules\n- WORK\\tree1\\node_modules\n- WORK\\tree_c2\\node_modules\n- WORK\\tree_c5\\node_modules\n- WORK\\tree_c2h\\node_modules\n- WORK\\tree_c5h\\node_modules\n- WORK\\tree_dts\\node_modules\n- WORK\\tree_fix\\node_modules\n\nWORK = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a"
  ],
  "questions": [
    "（テックリードへ。止まった所の決め方。仕様の課題）⓪ の和を仕様の字面どおり「同じ位置で同じ文言は 1 件」にすると、既存のテスト check_nets.test.js:254〜259 の期待（2 件）と食い違う。入力は `<a title=\"<!--\"><!--!><a href=\"https://evil.example\">x</a><i title=\"-->\">` で、結果は 3 件になる。次のどちらにするかを決めてほしい。\n(a) check_nets.test.js を allowedPaths に足し、257 行の後に `'外部へ出る API・入口がある: <a href=\"http',` を 1 行足して期待を 3 件にする。写しでは、これで npm run check が全段合格だった（631/631）。仕様の字面と DEF-005 の「増えるのは許す」に合う。開発者の推奨はこちら。\n(b) src の .html の和の重複の決まりを変える。たとえば、2 つ目の読み方の当たりは、同じ行に同じ文言が無いときだけ足す。npm run lint の表示は runSourceCheck が「規則・ファイル・行・文言」で 1 つにまとめるので、どちらでも同じになる。差が出るのは lintFile の件数だけ。ただし T1_spec ⓪ の文を変えることになる。",
    "（参考。新しい指摘ではない）入口の行のうち、`<a href=\"http` と `<link rel=preconnect 等` は、前の属性値に `>` がある形（`<link title=\">\" rel=\"preconnect\" href=\"#a\">`）では、4833723 でも今でも src・dist とも当たらない。⓪ で決めたタグの読みは meta だけ。外の URL は URL の行（スキーム付き・スキームの無い //ホスト・文字参照・TAB の形）が属性値の中でも落とすので、外へ出る形の後ろ盾はある。同じオリジンの preconnect・a は遷移も通信もしない。そのため類に足すか・塞ぐかの判断は要らないと考えたが、念のため書いておく。T1c-1 のコードに直に効くものではない。"
  ]
}
```

## 最後のテキスト

Small edits after the measured run, so I'll re-take all evidence on the final state.
