# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a7da8256a306e91ed
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T06:11:17.939Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "medium",
      "title": "LINT-05 の和で今の読み方が拾う側を見るテストが無い。T1a-3 までの読み方だけに戻しても npm run check が全部合格する",
      "where": "tools/check.mjs の lintFile の `for (const hit of htmlUnion(hovers))`（T1_spec ⓪「LINT-01・05・09 を両方に当てて和にする」）／test/tools/check_t1a5a.test.js の LINT-05 のテスト（65〜69 行）",
      "evidence": "写しの BREAK\\repo で、上の行を `for (const hit of (htmls.length ? hovers(htmls[1]) : []))` に変えた（T1a-3 までの読み方だけ。BREAK\\apply_mg.mjs）。\n- `SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e`: exit=0。tests 632・pass 632・fail 0（BREAK\\check_MG.txt）。\n- `node --test \"test/tools/**/*.test.js\"`: 455/455 で合格（BREAK\\mutate_break.txt の MG）。\n- 逆向き（MF。今の読み方だけ）は、check_t1a5a の LINT-05 のテストが落とす。テストがあるのは T1a-3 までの読み方の側だけ。\n\nこの変更で、T1a-4 で落ちるようになった次の 4 つが黙って 0 件に戻る（BREAK\\in3.txt の 1〜4 行を BREAK\\probe.mjs に通した）。\n- `<style><!-- a:hover { color: red; } --></style>`\n- `<style>/* <!-- */ a:hover { color: red; }</style>`\n- `<title><!--</title><style>a:hover { color: red; }</style>`\n- `<textarea><!--</textarea><style>a:hover { color: red; }</style>`\n- 件数: 作業ツリーと HEAD 4416755 は LINT-05 が 1 件、4833723 は 0 件、MG を当てると 0 件。\n\nリードQA の DEF-005 の道具も、LINT-09・LINT-01 しか比べないので、この後退を拾えない。\n（LINT-09 の同じ側は和のテストの `<style>/* <!-- */</style><a onclick…><b onclick…>` が落とす〔MH2〕。LINT-01 は T1a-4 の SEC-02 のテストが落とす〔MJ〕。）",
      "repro": "1. 作業ツリーを写し（node_modules は写さずに npm ci）、写しの中で `node <BREAK>\\apply_mg.mjs tools/check.mjs` を流す。\n2. `SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e` → exit 0（632/632）。\n3. 同じ写しで `lintFile('src/index.html', '// @ts-check\\n<style><!-- a:hover { color: red; } --></style>\\n')` → []。\n   - 変える前は `[LINT-05:2:@media (hover: hover) の外の :hover]` の 1 件。\n4. 写しの tools/check.mjs を元に戻す。\n\n<BREAK> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK",
      "suggestion": "check_t1a5a.test.js の ⓪ に、今の読み方だけが当てる LINT-05 の落ちる入力を足す。期待は手で書く。\n- 例: `<style><!-- a:hover { color: red; } --></style>` → `['LINT-05:2:@media (hover: hover) の外の :hover']`\n- LINT-09 の `<style>/* <!-- */</style><a onclick…>` と対になるテスト。\n\n許されたパスの中で直せる。"
    },
    {
      "id": "BREAK-02",
      "severity": "medium",
      "title": "開発者の和（行と文言ごとに多い方の読み方）は、同じ行の 2 つの本当のタグを 1 件に数える（仕様の字面の和なら 2 件）",
      "where": "tools/check.mjs の lintFile の htmlUnion（開発者の deviations の 1 つ目・質問 1）／T1_spec ⓪「同じ位置で同じ文言のものは 1 件」「1 つのタグで 1 件」",
      "evidence": "同じ入力を、開発者の和と、写しで鍵を `${hit.index}\\n${hit.message}` に変えた形（ME＝仕様の字面の uniqueHits の和。BREAK\\apply_me.mjs）に通して比べた（BREAK\\in3_out.txt・in3_ME.txt・in4_*.txt）。\n\n(a) `<a title=\"x<!--y-->\" onclick=\"x()\">a</a><style>/* <!-- */</style><b onclick=\"y()\">b</b>`（イベント属性のある本当のタグが 2 つ）\n- 開発者の和: LINT-09 が 1 件。字面の和: 2 件。4833723・HEAD はどちらも 1 件。\n- 1 つ目のタグは T1a-3 までの読み方だけ、2 つ目は今の読み方だけが当てる。行と文言で 1 つの鍵になり、各々 1 件なので、多い方を選んでも 1 件になる。\n\n(b) `<a title=\"x<!--y-->\" href=\"http://evil.example/\">a</a><style>/* <!-- */</style><a href=\"http://evil2.example/\">b</a>`\n- 開発者の和: 3 件（入口 `<a href=\"http` は 1 件）。字面の和: 4 件（入口 2 件）。\n\n(c) 開発者が挙げた `<a title=\"<!--\"><!--!><a href=\"https://evil.example\">x</a><i title=\"-->\">`\n- 開発者の和: 2 件。字面の和: 3 件（入口が 2 件）。\n\nどちらの決まりにも外れる形がある。\n- 開発者の和は、本当のタグの数より少なく数える。\n- 字面の和は、1 つのリンクを 2 件に数える。\n\nnpm run lint の表示は、runSourceCheck（check.mjs 528 行）が規則・ファイル・行・文言で 1 つにまとめるので、どちらでも 1 行で同じ。違うのは lintFile の件数だけ。",
      "repro": "1. BREAK の写しで `node <BREAK>\\probe.mjs <写しの根> <BREAK>\\in3.txt` を流す。5・6 行目の件数を見る。\n2. `node <BREAK>\\apply_me.mjs tools/check.mjs` で鍵を位置と文言にする。\n3. もう一度 probe.mjs を流して比べる。\n4. 写しの check.mjs を元に戻す。\n\n（lintFile に `// @ts-check` の行を付けて渡す。1 行の入力は 2 行目になる。）",
      "suggestion": "仕様の直し（テックリードの判断。開発者の質問 1 の材料）。\n\n(1) 開発者の和を採るとき:\n- 仕様に、lintFile の件数は「行と文言ごとに、どちらかの読み方の多い方」で、タグの数ではないと書く。\n- (a) の件数（1 件）をテストで固定する。今は、片方の読み方が 2 つとも見る形だけが固定されている。\n\n(2) 字面の和を採るとき:\n- (a)・(b) は本当の数（2 件・入口 2 件）になる。\n- (c) は 3 件になる。check_nets.test.js:257 の期待を直す必要がある。"
    },
    {
      "id": "BREAK-03",
      "severity": "low",
      "title": "属性値の中に \"<meta \" がある meta refresh が 1 つのタグで 2 件になる（タグの読みが属性値の中から始まる偽のタグも読む）。開発者の申告した形とは別",
      "where": "tools/check_external.mjs の htmlExternalHits の meta refresh のタグの読み（readHtmlTagsEverywhere(html) の全部のタグ）／T1_spec ⓪「行の正規表現・タグの読み・2 つの読み方のどれで当たっても、1 つのタグで 1 件」",
      "evidence": "BREAK\\in3_out.txt・in2_*.txt の結果:\n- `<meta title=\"<meta \" http-equiv=\"refresh\" content=\"0\">` → LINT-01 の `外部へ出る API・入口がある: <meta http-equiv=\"refresh\"` が 2 件。4833723 と HEAD は 1 件。\n- `<meta content=\"<meta x\" http-equiv=\"refresh\">` → 2 件。\n- 鍵を位置と文言にした形（ME）でも 2 件。和の決まりとは関係ない。\n\n原因: readHtmlTagsEverywhere は、title の値の中の `<meta \" http-equiv=\"refresh\" content=\"0\">` も 1 つのタグとして読む。\n- 名前は meta、属性は `\"`・http-equiv=refresh。\n- 本当のタグの始まり（行の正規表現と、本当のタグの読みの位置）とは違う位置に当たりが出て、uniqueHits が 2 つとも残す。\n\n開発者の deviations (1) は `<!--!>` の形で、これとは別。\n増える側（誤検知の側）で、npm run lint の表示は行と文言で 1 行にまとまる。",
      "repro": "BREAK の写しで lintFile('src/index.html', '// @ts-check\\n<meta title=\"<meta \" http-equiv=\"refresh\" content=\"0\">\\n') の LINT-01 を数える → 2 件。\n\n4833723 の写し（WORK\\old4833723）と HEAD の写し（WORK\\head4416755）は 1 件（BREAK\\probe.mjs に <根> と BREAK\\in3.txt を渡す）。",
      "suggestion": "次のどちらかにする。\n- 開発者の質問 2 と一緒に、既知の誤検知（1 つのタグで 2 件になる形）として仕様に書く。\n- タグの読みの当たりから、scanHtml で読んだほかのタグの範囲（属性値）の中から始まるものを除く。\n\nどちらにするかはテックリードが決める。増える側なので、T1a-5a の受け入れは妨げない。"
    },
    {
      "id": "BREAK-04",
      "severity": "low",
      "title": "誤検知の側の分岐に、通る入力のテストが無い（meta 以外のタグの http-equiv、2 本の斜線の // <reference、2 つ目の http-equiv）",
      "where": "tools/check_external.mjs の htmlExternalHits（`tag.name !== 'meta'`）と isRefreshEquiv の `some`／tools/check.mjs の LINT-14 の `/^\\/\\/\\/\\s*<reference\\b/i`",
      "evidence": "BREAK\\mutate_break.txt で、次の 3 つは test/tools の 455 件がどれも合格のまま。\n- XC: `tag.name !== 'meta' ||` を外す。meta 以外のタグも当てる。\n  - 外すと `<link title=\">\" http-equiv=\"refresh\" content=\"0\">`・`<div title=\">\" http-equiv=\"refresh\"></div>` が誤りになる（今は 0 件。BREAK\\in3_out.txt）。\n- MQ2: `/^\\/\\/\\/?\\s*<reference\\b/i` にする。`// <reference lib=\"dom\" />` も当てる。TS 7 はこの形を読まない（BREAK\\tsc_probe の f2 で lib.dom が 0）。\n- XK2: 最初の http-equiv だけを見る（ブラウザと同じ）。開発者の決め（どれか 1 つが refresh なら当てる）は、テストで固定されていない。\n\nどれも誤検知を増やす・減らす側で、落ちるべき形を通す変更ではない。",
      "repro": "BREAK の写しで `node <BREAK>\\mutate.mjs <写しの根> <出力> XC,MQ2,XK2` を流す。どれも exit=0・pass 455・fail 0。\n\nmutate.mjs は変えたファイルを試験ごとに元に戻す。",
      "suggestion": "check_t1a5a.test.js の「通る:」に、次の入力の期待 [] を足す。\n- `<link title=\">\" http-equiv=\"refresh\" content=\"0\">`（meta だけ）\n- `// <reference lib=\"dom\" />`（2 本の斜線。src/core/x.js）\n\nhttp-equiv が 2 つある形は、今の決め（当てる）を 1 件で固定する。"
    },
    {
      "id": "BREAK-05",
      "severity": "low",
      "title": "（仕様の穴。⓪・① の外。4833723 から）改行をまたぐタグのイベント属性は、どちらの読み方でも LINT-09 に当たらず、npm run lint が全部合格する",
      "where": "tools/check.mjs の DOM_FORBIDDEN のイベント属性の行 `/<[a-z][^<>\\n]*\\son[a-z]+\\s*=/i`（src の .html）",
      "evidence": "BREAK\\in2_head.txt・in2_new.txt・in2_old.txt の結果。次の 3 つは、作業ツリー・HEAD 4416755・4833723 のどれでも 0 件。\n- `<a⏎title=\"x\"⏎onclick=\"x()\">a</a>`（⏎ は改行）\n- `<a⏎title=\"x<!--y-->\"⏎onclick=\"x()\">a</a>`\n- `<a title=\"x<!--⏎y-->\" onclick=\"x()\">a</a>`\n\n写しの src/index.html の `<div id=\"app\"></div>` の後に 1 つ目の形（g4）を入れると、`SOURCE_DATE_EPOCH=86400 npm run lint` は exit=0 で、dist の検査も合格（BREAK\\lint_forms.txt）。\n\n原因: 行の正規表現が改行を越えない。T1a-3 までの読み方も、コメントを空白にするとき改行を残す。\n\n実行時の後ろ盾: CSP（script-src のハッシュ）がインラインのハンドラーを止める。CSP の後ろ盾が無い形ではない。\n\n類との関係: 1 つ目の形は属性値に `<` が無いので、類 F に入らない。\n\nT1c-1 のコードへの効き方: src/index.html に直に効きうる。複数行に分けたタグは整形で普通に書く。ただし CSP が止め、E2E でハンドラーが効かないことが見える。\n\nT1a-5a の変更で通るようになった形ではない（後退ではない）。",
      "repro": "BREAK の写しで `node <BREAK>\\lint_forms.mjs <写しの根> <出力>` を流す。\n- g4 の行が exit=0。\n- c2（1 行の同じ形）は exit=1。\n- lint_forms.mjs は src/index.html を元に戻す。\n\nlintFile だけで見るなら `node <BREAK>\\probe.mjs <根> <BREAK>\\in2.txt` の 5〜7 行目（3 つの根で 0 件）。",
      "suggestion": "仕様の穴として扱う（specIssue）。行き先はテックリードが決める。\n- T1a-5b で、src の .html のイベント属性を、行の正規表現の代わりにタグの読み（readHtmlTagsEverywhere の属性名が on で始まるもの）でも見る。\n- または、類 F に「改行をまたぐタグ」を足す。"
    }
  ],
  "checked": [
    "写しの BREAK\\repo（npm ci）で `SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e` は exit=0。tests 632・pass 632、① lint 4.9 秒（BREAK\\check_baseline.txt）。test/unit・helpers・e2e は tools を import しないので、道具の壊し試験は test/tools を流せば足りる（grep で確かめた）",
    "壊し試験（BREAK\\mutate_break.txt）。⓪ の和で落ちたもの: MA・MB・MD・ME・MF・MH・MH2・MI・MJ・MJ3（今だけ・T1a-3 までだけ・鍵から行を外す・鍵を位置にする・LINT-05・09・01 を片方だけにする・並べ替えを外す）。落ちなかった MG は BREAK-01。MC（同じ数のとき T1a-3 までの読み方を残す）と MJ2（読み方ごとの uniqueHits を外す）は、行と文言の表示も件数も変わらない同じ働きの変更で、穴ではない",
    "壊し試験。meta のタグの読みで落ちたもの: XA・XB・XD・XD2・XE・XF・XG・XG2・XG3・XH・XI・XK・XL（読みを外す・閉じのタグも読む・位置を 1 つずらす・位置をタグの終わりにする・文字参照を戻さない・JS の trim・空白を除かない・前だけ除く・空白だけ除く・大文字小文字を区別・前方一致・最初の属性だけ・値の無い http-equiv も当てる）。XC・XK2 は BREAK-04",
    "壊し試験。① の LINT-14 で落ちたもの: MK・ML・MM・MN・MO・MQ（大文字小文字の区別・\"///\" の後の空白を必須にする・lib と types だけ・純粋な層だけ・2 行目までだけ・先頭の固定を外す）、対照の MR",
    "① を TS 7.0.2 で確かめた（BREAK\\tsc_probe）。tsc は、`/* a */ /// <reference`・大文字の `<REFERENCE LIB`・空白の無い `///<reference`・`/>` の無い形を読む（lib.dom が入る）。どれも LINT-14 が当てる（BREAK\\probe_raw.txt。hashbang の後・CRLF・BOM・1 行に 2 つも 1 件）。tsc が読まない `////`・`//`・文の後の行・JSDoc の中は、LINT-14 は 0 件か、当てても厳しい側",
    "① の tsc の網。core の lib に DOM・ScriptHost・WebWorker.ImportScripts を足すと ⑤ が落ちる（TA・TC・TD）。`\"types\": [\"node\"]` でも ⑤・⑦・⑧ が落ちる（BREAK\\tb2_tsc.txt）。types: [] を外しただけ（TB）は ① の設定の中身のテストだけが落ちる。TS 7 は types の既定が空で、@types を入れないため（網の穴ではない）",
    "① の判定の関数を壊した UA・UB・UC・UD・UE・UF（lib. の全部を許す・下のフォルダを許す・道の途中の /src/・@types を / まで見ない・lib のフォルダを見ない・\\ を / にそろえない）は、⑥ か ⑦・⑧ が落とす。UG（Windows で小文字にそろえない）はこの機械では同じ働き",
    "⑦ の @types/node の解決: 一時の設定が os.tmpdir() の下なので、この機械ではユーザーのフォルダの node_modules に解決される。typeRoots を無いフォルダにした設定でも、fixture のフォルダから上へたどってリポジトリの node_modules/@types/node に解決し、exit 0（BREAK\\tsc_probe の t1・t2）。ユーザーのフォルダに無い機械でも ⑦ は通る見込み",
    "通しの形（写しの src/index.html に入れて npm run lint。BREAK\\lint_forms.txt）: c0 は exit=0。c2 は exit=1 で `LINT-09 不合格 / src/index.html:9: インラインのイベント属性`。c5 は exit=1 で `LINT-01 不合格 / src/index.html:6: 外部へ出る API・入口がある: <meta http-equiv=\"refresh\"`。前置きのある meta refresh（g3 `<style>/* <!-- */</style><meta title=\"x<!--y-->\" http-equiv=\"refresh\" …>`）も、タグの読みで exit=1",
    "DEF-005 の道具: `node docs/qa/tools/def005_html_forms.mjs WORK\\old4833723 BREAK\\repo` は exit=0、後退した入力 0（BREAK\\def005_break.txt。パイプを通さずに取った）。WORK\\old4833723\\tools の 12 ファイルは `git show 4833723:tools/<名前>` と 1 バイトも違わない",
    "後退の確かめ: BREAK\\in2.txt の 25 形、in3 の 11 形、in1 の 43 形で、作業ツリーの件数が HEAD 4416755 や 4833723 より少ない入力は無い（in2_head/new/old の比べ）",
    "前置き（`<style>/* <!-- */</style>`・`<title><!--</title>`・`<textarea><!--</textarea>`・text/plain の script）の後の `<a title=\"x<!--y-->\" onclick=\"x()\">` は、3 つの根のどれでも 0 件で、npm run lint も exit 0（g1・g2）。属性値に `<` を含むタグのイベント属性なので類 F（CSP が止める）で、4833723 からの形。指摘にしない",
    "前置きの後の link・a の入口: 外の URL（`//evil.example`・`https://evil.example`・`http://evil.example/`）は URL の行が落とす。残るのは同じオリジンの preconnect・prefetch だけで、外へは出ない",
    "T1a-3 までの読み方を足したことによる誤検知: 属性値に `<` の無いタグ、本当のコメントの中のタグ、ふつうの head（charset・viewport・CSP の meta・theme-color・title・link icon・content-type の http-equiv）、置き場所のコメントの 10 形は、どれも 0 件（BREAK\\in5_out.txt）。作り物の `<p title=\"<!--\">a--> onclick=1</p>` だけが LINT-09 に 1 件当たる（HEAD 0、4833723 1）。T1a-3 までと同じ誤検知の側",
    "meta refresh のタグの読みの書き方（BREAK\\in1.txt・in2.txt の結果）。どれも 1 件: 引用符なし・単引用符・前後の空白・大文字・属性の順・`<meta/http-equiv=…>`・改行をまたぐ属性・閉じない属性値・閉じないタグ・`&#114;`・`&#x52;`・`&#82`（; なし）・`&NewLine;`・`&Tab;`。`&nbsp;refresh`・`refreshx`・値の無い http-equiv・name=refresh は 0 件。本当のコメントの中は 0 件。`<!-->`・`<!--->`・`--!>` の後は 1 件",
    "AC-T1a-18 の手で書いた期待: check_t1a5a.test.js の文言は定数から作らずに書いてある（EVENT_ATTR・META_REFRESH・REFERENCE などを手で書いた）。check_dist_nets の meta の 3 形・check_tsc ⑥ の 14 のパスの期待も手で書いてある。⓪ の落ちる 11 形・タグの読みの形・通る 5 形・① の 3×2 形と文字列の形が、テストに全部ある",
    "AC-T1a-14: 写しで `SOURCE_DATE_EPOCH=86400 node tools/build.mjs` の dist/index.html が 89ce876f…6d50、build-report.json が a71bab63…c464f で、仕様の値と同じ。check.mjs 588 行・check_external.mjs 431 行・新しいテストのファイルはどれも 600 行以下",
    "C:\\dev\\g_boxing の作業ツリーは読むだけにした。git status は始めと同じ。写しで変えたファイル（check.mjs・check_external.mjs・tsconfig.core.json・check_tsc.test.js・src/index.html）は、どれも元に戻したことを cmp で確かめた",
    "S-019: ジャンクションは作っていない。写しの node_modules は npm ci で作った本物のフォルダ。作ったのは BREAK の下（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK）だけで、消したものは無い"
  ],
  "notChecked": [
    "E2E は流していない（指示のとおり）",
    "ブラウザでの確かめはしていない: http-equiv の値の前後の空白の扱い、http-equiv が 2 つあるときにどちらが使われるか、改行をまたぐタグや前置きの形が実際にどう動くか",
    "Linux・macOS（\"/\" 区切りで、大文字・小文字を区別するファイルシステム）では check_tsc.test.js の ⑤〜⑧ を流していない。Windows だけで確かめた",
    "ユーザーのフォルダに @types/node が無い、まっさらな機械での ⑦ は流していない。typeRoots を無いフォルダにした設定で、リポジトリの node_modules に解決されることだけを確かめた",
    "壊し試験 XN（タグの読みを T1a-3 までの読み方で隠した形に当てる）は効いていない。check_external.mjs が stripHtmlCommentsLegacy を import していないので、ReferenceError で 174 件落ちた。根拠にしない（BREAK\\mutate_break.txt に残っている）",
    "仕様の字面の和（開発者の質問 1 の (2)）で npm run check の全段を流すことはしていない。lintFile の件数を比べただけ（BREAK-02）。全段が緑になることは、開発者の WORK\\tree_fix の申告（631/631）を見ただけで、取り直していない",
    "T1a-5b の範囲（②〜⑥）と、T1c-1 で実際に書く src/index.html は見ていない。今の src/index.html と、ありそうな head の形だけで確かめた"
  ]
}
```
