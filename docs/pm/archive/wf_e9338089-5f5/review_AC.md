# review:AC（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a7de9757c14fd308b
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T05:58:59.016Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "AC-01",
      "severity": "medium",
      "title": "⓪ の src の .html の和の決まりが、仕様の文（同じ位置で同じ文言は 1 件）と違う。仕様の文どおりにすると、許されたパスの外の既存テストが落ちる（仕様の中の食い違い）",
      "where": "tools/check.mjs:384-403（htmlUnion）／T1_spec §1.1 T1a-5a ⓪「同じ位置で同じ文言のものは 1 件。今の uniqueHits の決まり」／test/tools/check_nets.test.js:254-259（T1a-4 SEC-02 の期待 2 件）／impl_T1a-5a.json の BREAK の観点「和で、同じ所の誤りが 2 件に増えないか（同じ位置で同じ文言は 1 件。」",
      "evidence": "実装は「行と文言ごとに、当たりの多い読み方の当たりだけを残す」。仕様の文のとおりの和は `uniqueHits(htmls.flatMap((h) => scan(h)))`。\n\n写しの中で htmlUnion を仕様の文どおりに置き換えて流した（AC\\mutate_lit.txt）。\n- 結果: `literal union: exit=1 # pass 104 # fail 2`\n- 落ちたのは 2 件。\n  - check_nets.test.js の「T1a-3 までの読み方より隠す所を増やさない（\"<!--!>\" は…今までどおり当てる）」。差分は `+ '外部へ出る API・入口がある: <a href=\"http'`（2 件の期待に対して 3 件）。\n  - 開発者が足した check_t1a5a の「和は行と文言ごとに…」。\n- AC-T1a-18 に書かれた入力のテストは、どちらの和でも全部合格した。\n\ncheck_nets.test.js は許されたパスの外にある。impl_T1a-5a.json の allowedPaths にも「check_nets.test.js〔553 行〕…には足さない」とある。そのため、仕様の文と「T1a-5a の後も AC-T1a-01〜17 を満たす（npm run check が緑）」の両方は満たせない。\n\n実害はほぼ無い。\n- runSourceCheck（check.mjs:515-535）は、規則・ファイル・行・文言で 1 つにまとめる。そのため、npm run lint の表示はどちらの和でも同じになる。\n- 違うのは lintFile の件数だけ。\n\n開発者はこれを deviations の 1 つ目と questions で申告している。申告の中身（落ちるテスト・3 件→2 件）は、自分で取り直して確かめた。",
      "repro": "1. 作業ツリーを写す（AC\\mut。node_modules は AC\\repo\\node_modules へのジャンクション）。\n2. `node AC\\mutate_lit.mjs <AC\\mut の Windows パス>` を流す。\n   - これは写しの tools/check.mjs の htmlUnion を `const htmlUnion = (scan) => uniqueHits(htmls.flatMap((h) => scan(h)));` に置き換える。\n   - そのうえで check_t1a5a・check_nets・check・check_lex のテストを TAP で流し、元に戻す。\n3. 結果: 落ちるのは check_nets の SEC-02 の 1 件と、check_t1a5a の「和は…」の 1 件だけ。\n4. 入力 `<a title=\"<!--\"><!--!><a href=\"https://evil.example\">x</a><i title=\"-->\">` の件数:\n   - 作業ツリーの lintFile('src/x.html', …) は LINT-01 が 2 件。\n   - 字面どおりの和では 3 件（入口の行が位置違いで 2 件）。",
      "suggestion": "仕様の直し（テックリードが決める）。どちらかにする。\n(1) T1_spec ⓪ の和の文を、「行と文言ごとに当たりの多い読み方の当たりを残す。同じ位置で同じ文言は 1 件のまま」に直す。表示は同じで、BREAK の観点「同じ所の誤りが 2 件に増えない」にも合う。\n(2) 字面どおりに戻す。その場合は、check_nets.test.js:257 の期待に入口の行を 1 件足すことを、allowedPaths に入れて許す。\n決まるまでは、実装と仕様の文が食い違ったままになる。"
    },
    {
      "id": "AC-02",
      "severity": "low",
      "title": "「行の正規表現・タグの読み・2 つの読み方のどれで当たっても、1 つのタグで 1 件」が崩れる形がある（数えすぎ）。2 行に分けた形では、npm run lint の表示も 1 つのタグに 2 行出る",
      "where": "T1_spec §1.1 T1a-5a ⓪（1 つのタグで 1 件）／tools/check.mjs:389-403／test/tools/check_t1a5a.test.js:112-118（2 行の形の数えすぎを期待として固めている）",
      "evidence": "refresh のタグが 1 つだけの入力を、3 つの道具で比べた（AC\\probe_union.txt）。\n\n`<meta title=\"<!--\"><!--!><meta http-equiv=\"refresh\" content=\"0\"><i title=\"-->\">`\n- 4416755・4833723: LINT-01:1 の meta refresh が 1 件\n- 作業ツリー: 同じ LINT-01:1 が 2 件\n\n上の形の `<meta title=\"<!--\">` の後に改行を入れた形（2 行）\n- 4833723: 1 件（1 行目）\n- 4416755: 1 件（2 行目）\n- 作業ツリー: 1 行目と 2 行目の 2 件。runSourceCheck でもまとまらず、表示に 2 行出る。\n\n同じことが a の入口の行でも起きる（`<a title=\"<!--\">` ／ `<!--!><a href=\"https://evil.example\">…`）。\n- 作業ツリーは、入口の行を 1 行目と 2 行目に 2 件出す。\n- check_t1a5a の和のテストは、これを期待として固めている。\n\nどれも増える側（誤検知）で、後退ではない。開発者は deviations の 2 つ目で申告している。",
      "repro": "`node AC\\probe_union.mjs <AC\\old4833723> <AC\\head4416755> <AC\\repo>`（Windows パス）を流す。\n- 1・2 つ目の入力（meta）と 3・4 つ目の入力（a）で、作業ツリーの行が 4833723 より多いことを見る。\n- 中身は 3 つの道具の lintFile('src/x.html', 入力 + '\\n') の LINT-01・05・09 を並べるだけ。",
      "suggestion": "テックリードが決める。どちらかにする。\n- 意図せずには書かない形（属性値の中の `<!--` の後の `<!--!>`）として、仕様の「1 つのタグで 1 件」の例外（既知の誤検知）に書く。\n- 「1 つのタグで 1 件」を、仕様の文から「同じ位置で同じ文言は 1 件」に弱める。\n直すとしても T1a-5a の中では不要（後退ではない）。"
    },
    {
      "id": "AC-03",
      "severity": "low",
      "title": "check_tsc ⑥ の期待が、入力の配列の位置から作られている（files.slice(5)）。開発者の報告の「外になる 9 つを手で書いて比べる」と食い違う",
      "where": "test/tools/check_tsc.test.js:162-185（⑥。`assert.deepEqual(outsideAllowed(files, root), files.slice(5))`）",
      "evidence": "期待は、入力の 14 のパスの並びのうち後ろの 9 つ（`files.slice(5)`）。手で書いた 9 つの一覧ではない。並びを変えれば期待も一緒に変わる。ただし、許す一覧の中のパスを後ろに動かすとテストは落ちるので、黙って通る形にはならない。実害は小さい。\n\n⑥ は AC-T1a-18 に書かれた入力ではない（開発者が足した判定のテスト）。AC-T1a-18 の「期待は手で書く（定数から作らない）」の字面に照らすと、境い目にあたる。",
      "repro": "test/tools/check_tsc.test.js の 182 行を読む。期待が `files.slice(5)` で、外になるパスを列挙していないことを見る。",
      "suggestion": "外になる 9 つのパスを、期待として文字で並べる。例: `[at(`${lib}/lib.dom.d.ts`), …, at('other/lib/lib.es2015.d.ts')]`。"
    }
  ],
  "checked": [
    "範囲。本物の作業ツリーの git status は 10 ファイルだけ（M 5・?? 5）。\n- どれも allowedPaths（impl_T1a-5a.json）の中。\n- src・tools/build.mjs・gate.mjs・tsconfig*.json・.gitattributes は変わっていない。\n- diff に T1a-5b の ②〜⑥（純粋な層の Function、location の添字・frames・navigation、ownerDocument の write、svg・math の絞り）は無い。\n- test のファイルは足しただけ。git diff --numstat で test 側の削除は 0 行。\n- 本物の src/index.html は書き換えていない。\n- 検証に使った写し AC\\repo の 11 ファイルは、本物と cmp で一致（最後に取り直した）。",
    "npm run check（E2E を含む）を、写し AC\\repo（npm ci 済み、.git あり、E2E_PORT=5310）で流した。exit=0。\n- ① lint 3.6 秒: LINT-01・05〜14 と、dist の LINT-01・02・03・04・15 がどれも合格。LINT-11 の警告は無い。\n- ② tests 632・pass 632・fail 0。\n- ④ E2E: 4 つのプロジェクトで 60 passed、ポート 5310。\n- 合計 59.5 秒。\n- 出力: AC\\check_full.txt・check_full_exit.txt",
    "AC-T1a-04: npm run lint は 60 秒以内（3.6 秒）に緑。§6（今の src・test/unit・test/helpers と dist が合格のまま）も同じ実行で確かめた。",
    "AC-T1a-14 ①（600 行以下）:\n- wc -l で check.mjs 588・check_external.mjs 431・check_t1a5a.test.js 190・check_tsc.test.js 211・check_dist_nets.test.js 192。\n- tools/**・test/** に 600 を超えるファイルは無い（gate.test.js がちょうど 600）。\n- LINT-11 は合格で、警告 0。",
    "dist の SHA-256（SOURCE_DATE_EPOCH=86400）は前後で一致した。\n- 作業ツリーの写し: index.html 89ce876f…6d50、build-report.json a71bab63…c464f。\n- HEAD（AC\\mut の中で git stash -u して build し、pop で戻した）: 同じ値。\n- どちらも仕様の値と一致。",
    "DEF-005 を閉じる確かめ（後退 0）。\n- 4833723 の写しは自分で作った: AC\\old4833723。git show 4833723:tools/ の .mjs 12 個、import は書き換えていない、node_modules はジャンクション。\n- 次をパイプを通さずに流した: `node docs/qa/tools/def005_html_forms.mjs AC\\old4833723 AC\\repo > AC\\def005_after.txt`\n  - 結果: exit=0。「TL20 の計 20 形: LINT-09 が後退 0、LINT-01 が後退 0、増えた 4」「QA16 の計 16 形: 後退 0・増えた 0」「後退した入力 0」。\n  - 開発者の def005_after.txt と diff が空。本物の作業ツリーを比べる側にしても exit=0。\n- 対照として HEAD 4416755 の写しを比べる側にすると、exit=1・「後退した入力 16」（AC\\def005_head.txt）。",
    "後退 0 の補強（.html の形を含む差分ファズ。AC\\fuzz_html.mjs）。\n- 内容: src/x.html の LINT-01・05・09 の（規則・行・文言）の組と、その件数を、4833723・4416755・作業ツリーで比べた。\n- 結果: 2 つのシードで計 60,000 入力。4833723 からも 4416755 からも、消えた組 0・減った件数 0（AC\\fuzz_html_1.txt・fuzz_html_2.txt）。\n- ファズが穴を見つけられることの対照: 作業ツリーの代わりに 4416755 を入れると、4833723 から消えた入力が 115 件出た（AC\\fuzz_html_sanity.txt）。",
    "通しの形 c2・c5。作業ツリーの写し（.git あり、node_modules はジャンクション）の src/index.html に 1 行を入れ、npm run lint を流した（パイプなし）。\n- 対照 ctl（何も変えない）: exit=0\n- c2（`<div id=\"app\"></div>` の直後に `<a title=\"x<!--y-->\" onclick=\"x()\">`）: exit=1。出力は「LINT-09 不合格 / 誤り: src/index.html:9: インラインのイベント属性」。\n- c5（`</head>` の直前に `<meta title=\"x<!--y-->\" http-equiv=\"refresh\" content=\"3600;url=./x\">`）: exit=1。出力は「LINT-01 不合格 / 誤り: src/index.html:6: 外部へ出る API・入口がある: <meta http-equiv=\"refresh\"」。\n- 出力: AC\\lint_ctl.txt・lint_c2.txt・lint_c5.txt",
    "AC-T1a-18 ⓪ の表を 1 つずつ確かめた（check_t1a5a.test.js と check_dist_nets.test.js を読み、全部が緑であることを確かめた）。\n- src の .html の 11 形\n  - LINT-09 の 7 形は、どれも [LINT-09:2:インラインのイベント属性]。\n  - link・meta・meta REFRESH は、入口の行の文で 1 件。\n  - 外の URL の a は、入口と URL の 2 件。\n- タグの読みの `<meta title=\">\"…>` は 1 件。\n- dist の `<body>` の直後の 3 形は、どれも 1 件。\n- 通る 5 形は 0 件。\n- どの期待も、手で書いた文字列で、全部の誤りとの完全な一致で見ている（details は全部の規則を返す）。",
    "AC-T1a-18 ① LINT-14。\n- src/core/x.js・src/platform/x.calc.js の 2 行目の lib・types・path（3×2）は、どれも LINT-14 が 1 件（完全に一致）。\n- 文字列の `'/// <reference lib=\"dom\" />'` は 0 件。\n- 自分の探りでも当たった（AC\\probe_ref\\probe2.txt）: U+2028・U+2029 で区切った形、字下げ、ブロックのコメントの後、`\"dom\"/>`。\n- tsc は、それらの形でどれも lib.dom.d.ts を読み、setTimeout を通す（exit 0）。この網が要ることを確かめた。",
    "AC-T1a-18 ① tsc の網。実物の core の --listFilesOnly は、AC\\repo の node_modules/@typescript/typescript-win32-x64/lib の lib.es*・lib.decorators* と、src の 18 ファイルだけ。\n\nm-32（逆の例が空振りしない）は、自分で壊して確かめた。\n- fixture の tsc_reference_lib.js の reference を外す（M8）: ⑦ が落ちる。\n- tsc_reference_types.d.ts の reference を外す（M9）: ⑦ が落ちる。\n\n⑤ が本物の設定で効くことも確かめた。\n- src/core に reference types node の .js（M10）: ⑤ が落ちる。\n- src の外の .d.ts への reference path（M11）: ⑤ が落ちる。\n- lib に DOM を足す（M12）: ①・④・⑤・⑧ が落ちる。\n- lint では見ない .d.ts の運び手（src/types/zz.d.ts に reference lib dom／types node を書き、core の .js が JSDoc の import() で引く）: ⑤ が落ち、lint は 0 件。⑤ だけが拾う形を、⑤ が拾った（AC\\mutate_dts.txt）。",
    "m-33（判定の決め方）。\n- lib のフォルダは、一覧の lib.es5.d.ts のフォルダで決めている。lib.es5.d.ts がちょうど 1 つでなければ assert で落とす。\n- src は、リポジトリの根の src/ を絶対パスで比べている。\n- @types は `/node_modules/@types/node/` で見ている。\n- 一時の設定は extends と include: []・files だけで、オプションを写していない。\n- tsconfig.node.json は fixtures/check/** を除いているので、reference lib dom の fixture が node の tsc に lib.dom を足すことは無い（--listFilesOnly で確かめた）。",
    "⑦ の types の逆の例は、この機械では C:/Users/necoak/node_modules/@types/node（リポジトリの外）に解決される。\n- 型の根を空にした一時の設定でも、リポジトリの node_modules/@types/node に解決される（AC\\probe_ref\\probe_types.txt）。\n- そのため、家のフォルダの node_modules が無い機械でも空振りしない。",
    "壊し試験（AC\\mutate_ac.txt・mutate_ac2.txt。写し AC\\mut の中だけで変え、どれも元に戻したことを cmp で確かめた）。\n- 次のどれでも、AC-T1a-18 のテストが落ちた。\n  - タグの読みを外す（src と dist の両方のテストが落ちる）\n  - 今の読み方だけ\n  - T1a-3 までの読み方だけ\n  - LINT-05 を和にしない\n  - reference を見ない／2 行目だけ／大文字・小文字を区別／空白を 1 つ以上に／文字列の中でも当てる\n  - http-equiv の値の文字参照を戻さない／trim() にする\n  - 閉じのタグも見る\n- M16（src/core に reference lib dom の .js を足す）: check_nets の「今の src… は合格のまま」が落ちる（網が src の全体で効く）。",
    "import の向き。\n- check.mjs は check_external（uniqueHits を足した）と check_html（stripHtmlCommentsLegacy）を import している。\n- check_external は check_html・check_lex だけを import する。check_html・check_lex は check を import しない。循環は無い。",
    "§9 の規約。\n- 新しいテストと fixture の .js は、1 行目が // @ts-check。\n- JSDoc あり。default export なし。console なし。\n- 足したコードに空の catch は無い（check_external.mjs:180 の catch は前からあるもの）。\n- コメントは日本語。どのファイルも 600 行以下。",
    "開発者の申告の数値は、自分の実行と一致した。\n- tests 632・pass 632。\n- 足したテスト 18 件（check_t1a5a 13・check_tsc 4・check_dist_nets 1）。\n- 行数・ハッシュ。\n- DEF-005 の出力の全文。\n- c2・c5 の誤りの文。",
    "既知の見逃しの扱い（S-020）。\n- 属性値に \">\" がある link preconnect・a href http が、行の入口の行に当たらない形は、開発者が質問 3 で既に申告している。\n- どちらも外の URL なら URL の行が落とし、同じオリジンなら通信も遷移もしない。新しい指摘にはしなかった。\n- イベント属性の \">\" の形は CSP が止めるので、指摘にしなかった。\n- check.mjs が check_html から 2 つの import の文で読む書き方は、規約の違反ではないので、指摘にしなかった。"
  ],
  "notChecked": [
    "Linux・macOS（CI）では流していない。この機械は Windows だけ。\n- lib のフォルダの場所が違う環境で判定が合うか。\n- comparable の大文字・小文字をそろえない枝。\n- ⑦ の解決先。",
    "分ける前のテストの名前の一覧（614 件）は、HEAD のテストを流して取り直していない。\n- 代わりに確かめたこと: git diff --numstat で test 側の削除が 0 行。足した 18 件と、今の 632 件の数が合う。",
    "開発者の壊し試験の記録（mutate_union2.txt の M-U1〜M-U6、mutate_final.txt）と、WORK の下の写し（tree_c2b など）は読み直していない。\n- どれも自分の壊し試験（M1〜M18・D1・D2・字面の和）と通しの形で取り直した。",
    "開発のビルド（build:dev。isDev で EventSource を許す）の dist に、タグの読みを当てた形は、npm run check の中の既存のテストのほかには、個別に試していない。",
    "AC-T1a-01〜17 は 1 つずつ取り直していない。npm run check の全段の合格（それらのテストを含む）で確かめたことにした。",
    "写しの中に残したもの（S-019。どれも消していない）。\n- AC\\mut\\src\\types: mutate_dts.mjs が作った空のフォルダ。\n- AC\\probe_ref\\ac-probe-types-eTkfnt: 一時の tsconfig。\n- AC\\probe_ref\\probe.mjs: エスケープを誤った 1 回目。流れずに終わり、根拠にしていない。\n- AC\\mutate_ac.mjs の M5〜M7・M14: 置き換え元が合わず「無効」になった。mutate_ac2.mjs で取り直した。\n- AC\\repo\\dist: SOURCE_DATE_EPOCH=86400 のビルドで上書きした。",
    "【S-019 の申告】作ったジャンクションは 6 つ。どれも C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\AC\\repo\\node_modules（npm ci で作った実体）を指す。消していない。\n\n置き場所（どれも上の AC の下）:\n- AC\\old4833723\\node_modules\n- AC\\head4416755\\node_modules\n- AC\\c2\\node_modules\n- AC\\c5\\node_modules\n- AC\\ctl\\node_modules\n- AC\\mut\\node_modules\n\nAC\\repo\\node_modules はジャンクションではなく、実体。リポジトリ（C:\\dev\\g_boxing）の node_modules を指すジャンクションは作っていない。\n\nAC = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\AC"
  ]
}
```

## 最後のテキスト

Now run the DEF-005 tool against my own 4833723 copy and the AC repo copy, plus the HEAD baseline.
