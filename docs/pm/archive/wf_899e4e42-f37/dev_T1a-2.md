# dev:T1a-2（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-aa52d0b25f8cf1d87
- フェーズ: Implement
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:19:49.187Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "status": "done",
  "checkGreen": true,
  "checkTable": "E2E_PORT=4392 npm run check（最後の版。ログ: scratchpad\\wf\\impl_T1a-2\\check_run2.log）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（tsc×3・dist の検査） | 5.3 秒 | 合格 | — （中身は check.mjs → tsc×3 → --check-dist。表示の名前は変えていない） |\n| ② ユニット quick＋カバレッジ | 20.0 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。307 件 pass・0 fail。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 50.4 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4392。60 passed |\n| 合計 | 76.2 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n（open( の直しの前の 1 回目〔ポート 4391、check_run1.log〕も 84.6 秒で全部合格）",
  "filesChanged": [
    "tools/check.mjs",
    "tools/check_dist.mjs",
    "tools/entry.mjs",
    "tools/build.mjs",
    "tools/gate.mjs",
    "tools/coverage.mjs",
    "tools/serve.mjs",
    "package.json",
    "test/tools/check.test.js",
    "test/tools/fixtures/check/（新規 61 ファイル: README.md、lint01〜lint14 の *_bad・*_good〔.js・.css・.html〕、lint08_text.js、graph_good/**・graph_bad/**・graph_unresolved/**・tree_bad/**）",
    "test/tools/build.test.js",
    "test/tools/build.check.test.js",
    "test/tools/build.cli.test.js",
    "test/tools/gate.test.js",
    "test/tools/mainEntry.test.js"
  ],
  "acEvidence": [
    {
      "id": "AC-T1a-04",
      "pass": true,
      "evidence": "`time npm run lint`: real 6.4 秒、終了コード 0。出力は「ソースの静的検査（LINT-01〔ソースの分〕・05〜14。対象 35 ファイル）」で LINT-01・05・06・07・08・09・10・12・13・14 が合格。LINT-11 は警告 1 件（tools/check.mjs: 911 行）。続く tsc×3 も通り、「dist の検査」の LINT-01・02・03・04・15 も合格。`node --test test/tools/check.test.js` は 41 件 pass。規則ごとに、違反の入力が当たる行を手で書いた期待値で確かめ、違反の無い入力が [] になることも確かめた。例: lint08_bad.js を src/core/x.js として検査すると LINT-08 が 2〜16 行に当たり、src/portrait/render.js としては []。lint14_bad.js は 1・2・4・7 行。graph_bad は依存方向の誤り 7 件と循環 1 件。変異を 10 個入れて確かめ、9 個がそのまま落ちた。残った 1 個（循環の重複を除く処理）は findCycles の入り口のケースを足して落ちるようにした（scratchpad\\wf\\impl_T1a-2\\mutate.log）。"
    },
    {
      "id": "AC-T1a-01",
      "pass": true,
      "evidence": "`git diff package.json` の変更は 1 行だけ: \"lint\": \"node tools/check.mjs && tsc -p tsconfig.core.json && …\"。dependencies・devDependencies は変えていない（依存の追加なし）。"
    },
    {
      "id": "AC-T1a-02",
      "pass": true,
      "evidence": "分ける前の dist/index.html は HEAD 4d8698b で SHA-256 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50（baseline_dist）。分けて振る舞いを変えた後も、最後の npm run check の後（HEAD e5a8883）も 89ce876f…6d50 で一致した。dev のビルドも 5b1701cc… で分ける前と一致。HEAD は作業中にほかのエージェントのコミットで 4d8698b → a15534d → e5a8883 と進んだ。ただし `git diff --stat 4d8698b HEAD -- src tools/icon.mjs tools/budget.mjs package.json playwright.config.mjs` は空で、差は tools/workflows/args だけ。2 回ビルドの一致・CRLF の clone の一致を見る既存のテストは npm test で pass。"
    },
    {
      "id": "AC-T1a-03",
      "pass": true,
      "evidence": "escapeInlineScript は </script の置換だけにし、<!-- は置き換えない。JS に <!-- が残っていれば assembleHtml が BuildError を投げる。build.test.js で確かめたこと: 文字列の <!-- は BuildError になり dist を書かない。u フラグの正規表現の <!-- も BuildError。勧める書き方（['<','!--'].join('')・/<[!]--/u）ならビルドでき、CSP のハッシュがバイト列のハッシュと一致し、checkDistHtml は []。build 系の 3 本は 130 件 pass（build.check と check の 2 本で見た数）。"
    },
    {
      "id": "AC-T1a-05",
      "pass": true,
      "evidence": "build.cli.test.js（生 800,001 バイトは警告で終了コード 0、1,000,001 バイトは不合格で 1、gzip が 300,000 バイトを超えると 1）を含め npm test は 307 件 pass。"
    },
    {
      "id": "AC-T1a-06",
      "pass": true,
      "evidence": "npm test: ℹ tests 307・pass 307・fail 0。`find test/tools/fixtures -name '*.test.js'` は空。fixtures は 61 ファイルで、どれも *.test.js の名前ではない。"
    },
    {
      "id": "AC-T1a-07",
      "pass": true,
      "evidence": "check の表は ①→②→③（省略）→④ の順で、各段の所要時間と合否を出す（checkTable のとおり）。TL-01・DEF-001: 先に再現のテストを書いて落ちることを確かめた（def001_red.log: 「✖ プロジェクトの根が git の根の外…ok: false で full（TL-01・DEF-001）」と「true !== false」で fail 2）。collectChangedPaths を直した後は gate.test.js が全部 pass（def001_green.log の 29/29、いまは check.test.js と合わせて 70 件 pass）。本物の git のテストは、外のリポジトリを GIT_DIR・GIT_WORK_TREE で指したまま別の場所のプロジェクトで集めると ok:false になることを確かめる。"
    },
    {
      "id": "AC-T1a-08・09・10・13",
      "pass": true,
      "evidence": "E2E_PORT=4392 で ④ は「60 passed (41.9s)」。4 つのプロジェクトのスモークと、共通フィクスチャの壊し試験（test.fail）が全部期待どおり。1 回目はポート 4391 で同じく 60 passed（既定でないポートで動く）。serve のテストも npm test で pass。"
    },
    {
      "id": "AC-T1a-11",
      "pass": true,
      "evidence": "parseBuildArgs(['--dev']).outDir は REPO_ROOT/out/dev になる（build.cli.test.js）。--out を付ければ --dev の前でも後でも path.resolve('x')。`npm run build:dev` で out/dev/index.html（30,768 バイト、SHA 5b1701cc…）と build-report.json ができ、dist/index.html は 89ce876f… のまま。本番の dist には EventSource・__reload・connect-src 'self' が無いことを --check-dist の LINT-01・LINT-15 が確かめて合格。"
    },
    {
      "id": "AC-T1a-12",
      "pass": true,
      "evidence": ".gitignore には out/ が既にあるので変えていない。`git status --short` には生成物（dist・coverage・out）が出ない。"
    },
    {
      "id": "DEF-002 / SPEC-08（build.mjs を分ける）",
      "pass": true,
      "evidence": "wc -l の結果: tools/build.mjs 580、tools/check_dist.mjs 559、tools/entry.mjs 51、tools/gate.mjs 528（分けていない）。check_dist.mjs が import するのは budget.mjs と icon.mjs だけ。canonicalPath・entryState の写しは build・coverage・gate・serve から消して entry.mjs の 1 か所にした。mainEntry.test.js の ENTRIES に check.mjs を足した（5 本とも、リンクを経由して開いても終了コード 2）。entryState と canonicalPath の単体テストも足し、10 件 pass。"
    },
    {
      "id": "§4 ②③（LINT-02・共有する一覧）",
      "pass": true,
      "evidence": "checkCsp は script の本文に U+0000 か <!-- があれば誤りにする（build.check.test.js。script の外の HTML のコメントは許す）。EXTERNAL_FORBIDDEN は 22 行で、dist（checkExternal）とソース（check.mjs の LINT-01 は scanExternal）が同じ定数を使う。check.test.js で、22 のラベルがどれも lint01_bad.js で当たることを確かめた。"
    },
    {
      "id": "範囲（§1.4 v0.9.6）",
      "pass": true,
      "evidence": "LINT_EXCLUDES は tsconfig.node.json の exclude から node_modules を除いたものと deepEqual（テスト）。lint01_bad・lint08_bad・lint09_bad を tools/x.mjs・test/unit/x.js・test/e2e/x.spec.js として検査すると []。LINT-11・14 は tools・test にも当たる。default export の例外は ['playwright.config.mjs'] の定数 1 か所だけで、tools/playwright.config.mjs は例外にならない。"
    }
  ],
  "viewpoints": "| 観点 | テストの名前（test/tools/check.test.js ほか） |\n|---|---|\n| U1 境界値 | 「LINT-11: 600 行までは何も出さず、601 行で警告（誤りにはしない）」〔改行で終わる 600 行は 0 件、終わりに改行の無い 601 行と改行で終わる 601 行は警告〕／「LINT-14: BOM・CRLF・#! の次の行の @ts-check は通し、// の後に空白が無い形は誤り…」〔空のファイルも誤り〕／「行の終わりまでに閉じない \"/\" は正規表現にしない」／build.cli.test.js の 800,001・1,000,001 バイト |\n| U2 不変条件 | 「どの入力でも、2 つの形は元と同じ長さで、改行の位置が変わらない（行番号がずれない）」／「findCycles: 1 つの循環は 1 回だけ（最小の名前から）…」／「検査の道具とこのテスト自身は、自分の規則に当たらない（check.mjs の行数の警告だけ）」 |\n| U3 決定性 | 「runSourceCheck: 2 回動かしても同じ結果（決定的）…」／「listLintTargets: …名前順に並べる」／dist の SHA が分ける前後で一致（build.test.js の 2 回ビルドのテストと手の確かめ） |\n| U4 異常系 | 「解決できない import は LINT-07 の誤り（ファイルと行を付ける）…」／「parseCheckArgs: …値の無い --root と知らない引数は RangeError」／「コマンド: …知らない引数は 2」／「LINT-13: …属性・type をその場に書かない形も誤り」／gate.test.js の TL-01 の 3 件（DEF-001）／mainEntry「entryState: 名前は同じで実体が違う…は unknown」 |\n| U5 移行 | なし（セーブの版や移行を扱わない道具） |\n| U6 式の手計算 | 規則ごとのテストの期待の行番号は、fixtures を見て手で書いた（例: LINT-01 は 3〜28 行・16 行は 2 件、LINT-09 は 2〜14 行）。字句のテストの期待の文字列と位置（start 10・end 19 など）も手で数えたもので、テストの中で同じ処理を計算し直さない |\n| U7 検証と無害化 | 規則ごとに拒まれるケースを 1 つ以上: 「LINT-01（ソース）: 一覧の 22 の入口と URL の形…」「LINT-05…」「LINT-06…」「LINT-08…」「LINT-08: core/text.js だけは…」「LINT-09…」「LINT-10…」「LINT-11…」「LINT-12…」「LINT-13…」「LINT-14…」「依存方向の誤り・src からの node: の import・層の決まらない場所・循環が全部出る」。誤検知を防ぐ側: 各 *_good の入力、「製品のコードの規則は src/** の外に当てない」、build.check.test.js「拒まないもの: indexedDB.open(・function open(・open(){} の定義…」 |\n| U8 往復 | なし（書き出しと読み込みのような往復が無い道具） |",
  "deviations": [
    "<!-- の BuildError のメッセージで勧める書き方は ['<', '!--'].join('') と /<[!]--/u にした。レビューが挙げた '<' + '!--' は esbuild の minify が 1 つの文字列に戻すので使えない。",
    "LINT-01 の一覧（check_dist.mjs の EXTERNAL_FORBIDDEN、dist とソースで共有）の読み方を広げた・狭めたところ: (1) location.href だけでなく protocol・host・hostname・port・pathname・search への代入と += も拾う (2) function open( の宣言と、同じ行の open(){…}・async open(id) {…} のようなメソッドの定義は拾わない（UI の open という名前のメソッドでの誤検知を避ける。素の open(…) と window. などの付いた呼び出しは拾う。open(u) の後に改行してから { が来る形は拾う） (3) dist の検査では、復号した data: URI にも一覧を当てる (4) URL の形を見る前に ;base64, の中身を伏せる（+//8A などを //ホスト と見ない） (5) open( と location への代入の正規表現は、前の 1 文字を取り込む形から後読みに変えた。当たるものは同じで、ソースの検査の行番号が前の行にずれる誤りを直した。",
    "LINT-08 で拾うものを仕様の一覧より広げた: Math.asin・acos・asinh・acosh・atanh（超越関数）、toLocaleDateString・toLocaleTimeString・toLocaleUpperCase・toLocaleLowerCase、new の無い Date(、.normalize(（core/text.js の例外の書き方から、ほかの場所では禁止と読んだ）。",
    "LINT-14 は .js だけでなく .mjs にも当てる（tools/*.mjs が対象の範囲に入るため）。指示の形の @ts-ignore だけを拾う（行のコメントの先頭か、ブロックのコメントの行の先頭）。文の途中の言及や文字列の中は拾わない。",
    "LINT-05 の :hover は .css のファイルだけを見る。JS の中の CSS の文字列は見ない。",
    "LINT-06 の Set の集合の演算（.union( など）と Iterator ヘルパー（.values().map( や .toArray() など）は名前で見るので、同じ名前のメソッドを持つほかのオブジェクトにも当たる（安全側）。",
    "LINT-12 は静的な import と export … from の指定子だけを見る。動的 import は LINT-01 がもともと禁止している。",
    "LINT-13 は props がその場のオブジェクトでない（h('input', props)）ときと、type がリテラルでないときも誤りにする（確かめられないため）。",
    "LINT-07: test/unit からの node: の組み込みは許した（node:test などが要るため。§5.2 の表には書いていない）。src からの外部の import は全部誤り。portrait/render.js は表に行が無いので、純粋な portrait と同じ先に portrait（render.js 自身を含む）を足した（questions を参照）。",
    "check.mjs に --root <dir> の引数を足した（仕様に無い。テストで fixtures の小さなプロジェクトをコマンドとして検査するため。既定はリポジトリの根）。",
    "tools/check.mjs は 911 行で LINT-11 の警告（誤りではない）が 1 件出る。分けるには、許されたパスの外に tools/*.mjs を足す必要があるので分けていない（questions に案）。",
    "gate.mjs の段の表示「① lint（tsc×3・dist の検査）」は変えていない（ソースの静的検査も ① で動くが、表示の名前は変えなかった）。",
    "作業の範囲の外の注記（自分の変更ではない）: 作業中に git status に docs/qa/tools/repro_choice.mjs と docs/tech/guidelines.md（v1.5 の追補 07:17。§5.5 の持ち主の表）の変更が出た。どちらもほかのエージェントのもので、触っていない。filesChanged にも入れていない。",
    "変異の確かめのため、スクリプト（scratchpad\\wf\\impl_T1a-2\\mutate.mjs・mutate2.mjs）で tools/check.mjs を一時的に書き換えた。終わってから元に戻し、元と同じであることを確かめた（「元に戻した」の出力）。作業用のファイル（gen_fixtures.mjs・probe.mjs・各ログ）は scratchpad\\wf\\impl_T1a-2 の下だけに置いた。"
  ],
  "questions": [
    "tools/check.mjs が 911 行（600 行を超えて警告）: 分けてよいか。案: 字句の処理（scanJs・scanCss・stripHtmlComments、約 200 行）を tools/check_lex.mjs に、LINT-07 の import グラフ（layerOf・ALLOWED_IMPORTS・lintImportGraph・findCycles、約 170 行）を tools/check_graph.mjs に出す。どちらも tools/*.mjs の直下になるので、許可するパスに足してもらう必要がある。",
    "src/portrait/render.js は guidelines §5.2 の依存方向の表に行が無い。いまは core・config・data と portrait（純粋な部分）を許す形で仮置きした。表に行を足してほしい（ui や platform を許すかどうか）。",
    "test/unit/app.boot.test.js（T1a-1 のファイル）は src/app/boot.js を、計算した URL の動的 import（await import(BOOT_URL)）で読む。§5.2 の test/unit の行は app を許していない。ただ、esbuild の静的な import グラフには出ないので LINT-07 には当たらず、ファイルも直していない。表の例外にするか、テストを E2E 側に移すか、判断がほしい。",
    "*.calc.js の層: §5.2 の表は ui/**/*.calc.js だけを純粋な層にしているので、layerOf も src/ui の下の *.calc.js だけを uiCalc にした。一方、LINT-08（isPureModule）と test/unit の行は src/**/*.calc.js 全部を純粋とみなす。たとえば src/platform/x.calc.js は依存方向では platform の権限になる。§7.1 は platform の純粋な関数を *.calc.js に置くと書いているので、表を src/**/*.calc.js に広げるかどうか確かめたい。",
    "--dev の既定の出力先を out/dev/ にしたので、dev のビルドを配信するには serve.mjs に --root out/dev を渡す必要がある（serve の既定は dist。assertServableRoot は out/dev を受け付けることを確かめた）。tools/dev.mjs（T1c）と、配信の --root の制限（T1c-2）で out/dev をどう扱うか決めてほしい。",
    "URL の形の検査（スキーム付き・プロトコル省略）の既知の穴と誤検知: (1) /\\ を混ぜた //ホスト の形（/\\host）はソースでも dist でも拾わない (2) minify したオブジェクトのキーが {https:!0} のような形だと、仕様どおり外部 URL として誤検知しうる（いまの dist では起きていない）。どちらもこのままでよいか。"
  ]
}
```

## 最後のテキスト

Now the two test edits with the Edit tool.
