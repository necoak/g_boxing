# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a2843e0de657da30c
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T09:05:18.249Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "high",
      "title": "LINT-08 の後退: {...globalThis} の spread で取り出した window・global 経由の .Math.random()・.Date.now() が npm run lint 全体を通る（② の前は落ちていた）",
      "where": "tools/check_graph.mjs:38（PURE_FORBIDDEN の globalThis・self・global の行の後読み (?<![\\w$.])）、tools/check_graph.mjs:99（pureGlobalHits の (?<![\\w$.])(Math|Date|Intl)）。AC-T1a-15 の「LINT-08 の網」、guidelines §5.2 v1.7 の追補 2（m-15）",
      "evidence": "コピーの src/core/types.js の終わりに次を足して lint の各段を流した（lint_probe.mjs の spread）: const probeG = /** @type {any} */ ({ ...globalThis }); export const probeR = () => (probeG.window ?? probeG.global).Math.random() + (probeG.window ?? probeG.global).Date.now();\n【今】node tools/check.mjs → exit 0（LINT-08 合格）、tsc -p tsconfig.core/web/node → exit 0×3、build → 0、build --check-dist → exit 0（lint_probe_spread2.txt）。\n【T1a-3 の前（HEAD 8ad2db6 の木）】check.mjs → exit 1「src/core/types.js:327: 純粋なモジュールで禁止の API: Date.now」「…: Math.random」（lint_probe_spread2_before.txt）。HEAD の表は /\\bMath\\s*\\.\\s*random\\b/・/\\bDate\\s*\\.\\s*now\\b/・/\\bIntl\\s*\\./ で、前に \".\" があっても拾っていた。② の pureGlobalHits は前が \".\" の Math・Date・Intl を見ないので、globalThis の禁止をすり抜けた所から先の .Math.random が消えた。\n原因: 後読み (?<![\\w$.]) が spread の \"...\" の 3 つ目の点をメンバーの \".\" と読むので、...globalThis・...self・...window の語が当たらない。\n実行できることの確認: node -e で ({...globalThis}) の Object.keys に global・performance が入り、(g.window ?? g.global).Math.random() は数を返した（Node。ブラウザでは window・self が列挙される想定だが未確認）。\n同じ根の穴: probes.mjs の P08-top（top.Math.random()）は今 なし・前 Math.random（ただし tsc core が TS2304 で落とすので lint 全体では止まる）。spreadperf（({...globalThis}).performance.now()）は前も今も LINT-08 を通る（globalThis の禁止〔m-15〕の穴。後退ではない）。",
      "repro": "1) BREAK/repo（コピー）で node <BREAK>/lint_probe.mjs <repo の根> spread（<BREAK> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\BREAK。ファイルを書き戻す）。2) 同じものを <BREAK>/before（git archive HEAD の木、npm ci 済み）で流して比べる。3) 短い形: node -e で tools/check.mjs の lintFile('src/core/x.js', '// @ts-check\\nconst g = { ...globalThis };\\nexport const r = g.global.Math.random();\\n') が [] になる（probes.mjs の P08-spread-globalThis・P08-spread-self、出力は probes_out.txt）。",
      "suggestion": "① 後読みを「1 つだけの点（メンバーの \".\"）」だけ除く形にする（例 (?<![\\w$])(?<!(?:^|[^.])\\.)。spread の \"...\" の後は語として当てる）。PURE_FORBIDDEN の全行と pureGlobalHits の両方。② 前が \".\" の .Math.random・.Date.now・.Intl. も（② の前と同じく）落とすか、純粋な層ではプロパティ名の Math・Date・Intl を誤りにする。③ 仕様の直し: AC-T1a-15 の LINT-08 の落ちる入力に { ...globalThis }・{ ...self } と、それを経由した .window.Math.random()・.global.Math.random()・.performance.now() を足す。"
    },
    {
      "id": "BREAK-02",
      "severity": "high",
      "title": "LINT-01 の後退: \"}\" の後のわり算を正規表現と読み違え、jsRuntimeView がその中の fetch( を空白にするので、ソースと dist の両方の検査を通る（② の前は両方で落ちていた）",
      "where": "tools/check_lex.mjs:263（lexPunct: \"}\" の後は isRegexAllowed = true）、tools/check_lex.mjs:349（jsRuntimeView が正規表現の中身を空白にする。② で追加）、tools/check.mjs:387-389（LINT-01 は runtime の形だけ）、tools/check_dist.mjs:284-289（script の本文を jsRuntimeView だけで見る）",
      "evidence": "コピーの src/app/boot.js の終わりに次の 2 行を足した（lint_probe.mjs の fndiv）: 「// @ts-expect-error わり算の左が関数」と「export const probeV = function () {} / 1 + fetch(location.hash.slice(1)) / 1;」\n【今】check.mjs → exit 0（LINT-01・LINT-14 合格）、tsc×3 → exit 0、build → 0、build --check-dist → exit 0。dist には var E=function(){}/1+fetch(location.hash.slice(1))/1; がそのまま入っている（lint_probe_fndiv2.txt）。\n【T1a-3 の前】check.mjs → exit 1「src/app/boot.js:79: 外部へ出る API・入口がある: fetch(」、--check-dist → exit 1「外部へ出る API・入口がある: fetch(」（lint_probe_fndiv_before.txt）。\nlintFile だけの形: probes.mjs の P01-fn-div（export const v = function () {} / 1 + fetch(u) / 1;）は 今 なし・前 fetch(。\n開発者の questions ③（dist の正規表現のリテラルの中身を見なくなった）とは別物: ここで隠れるのは正規表現ではない本物のコード。条件: tsc の TS2362 を避けるため @ts-expect-error が要る（@ts-ignore は LINT-14 で禁止だが @ts-expect-error は許されている）。実行時は CSP の connect-src 'none' が止める（多層の一段が外れた）。同じ根の既存の穴: LINT-08 も bare で正規表現の中身を消すので、export const v = {} / 1 + Math.random() / 1; は前も今も通る（P08-brace-div）。",
      "repro": "node <BREAK>/lint_probe.mjs <BREAK>/repo fndiv と、node <BREAK>/lint_probe.mjs <BREAK>/before fndiv を比べる（どちらも終わりに書き戻す）。lintFile だけなら node <BREAK>/probes.mjs <BREAK>/repo <BREAK>/before の P01-fn-div の行。",
      "suggestion": "① LINT-01 の「API・入口」の行（fetch( など）は、② の前と同じくコメントだけを除いた view.code（正規表現の中身を残す形）にも当て、URL の形だけを実行時の文字の形で当てる。dist も script の本文の書いたとおりの形に API の行を当てる（② の前の網を狭めない）。② か、字句で \"}\" の対応する \"{\" が式の側（関数式・オブジェクト・クラス式）かを覚え、式の \"}\" の後の \"/\" はわり算にする。③ 落ちる入力に function () {} / 1 + fetch(u) / 1 を足す（ソースと dist の両方）。"
    },
    {
      "id": "BREAK-03",
      "severity": "medium",
      "title": "String.raw 以外のタグ付きのテンプレートを書いたとおりに数えると、タグの関数が受け取る戻した文字（strings[0]）の URL を見逃す（仕様の穴。通る入力のテストが見逃しを固定している）",
      "where": "T1_spec §1.1 T1a-3 ②（「ほかのタグは確かめられないので安全の側に倒す」）、guidelines §4.1 N2 ③、tools/check_lex.mjs:351（if (lit.isTagged) continue;）、test/tools/fixtures/check/ac15_runtime_good.js:7（tag のテンプレートを通る入力にしている）",
      "evidence": "probes.mjs の P01-tag-cooked: const id = (s) => s[0]; img.src = id テンプレート（中身はバックスラッシュ x 2 f を 2 回 + evil.example/a.png）→ 今も前も LINT-01 なし。P01-tag-cooked-bs（バックスラッシュ x 5 c を 2 回）も同じ。node -e で同じタグを評価すると '//evil.example/a.png' と '\\\\evil.example' が返り、new URL(後者 + '/a.png', 'https://app.example/') は https://evil.example/a.png になった。タグの関数は第 1 引数に「戻した文字」を受け取るので、書いたとおりだけを見るのは安全の側ではない（String.raw だけが書いたとおりの文字を返す）。実行時は CSP の img-src data: blob: が止める。",
      "repro": "node <BREAK>/probes.mjs <BREAK>/repo <BREAK>/before の P01-tag-cooked・P01-tag-cooked-bs の行を見る。タグの意味は node -e \"const id=(s)=>s[0]; console.log(id`\\x2f\\x2fevil.example`)\" で確かめる（// が出る）。",
      "suggestion": "仕様の直し: タグ付きのテンプレートは「書いたとおり」と「戻した文字」の両方に一覧を当てる（String.raw とわかる形だけは書いたとおりだけでもよい）。ac15_runtime_good.js の 7 行目（tag のテンプレート）は落ちる入力に移す。"
    },
    {
      "id": "BREAK-04",
      "severity": "medium",
      "title": "タグの見分けのテストの穴: await・case などのキーワードの後と、テンプレートの直後のテンプレートを変えてもテストが落ちない（題は \"`\" の後を確かめると書いている）",
      "where": "tools/check_lex.mjs:15-18（REGEX_AFTER_WORDS）、:121（isTagPosition の /^[.\\]`]/）、test/tools/check_lex.test.js:214-223（タグの見分け）",
      "evidence": "mutate.mjs の変異（npm test 全体 552 件と node tools/check.mjs で流した。mutate_full_out.txt）: L01-await（REGEX_AFTER_WORDS から 'await' を消す）→ SURVIVED（552 pass、check 緑）。L02-case（'case' を消す）→ SURVIVED。L03-tag-after-backtick（isTagPosition の文字の組から \"`\" を消す）→ SURVIVED。テストの例は return・typeof の 2 語だけで、テンプレートの直後のテンプレートの例は無い。タグ付きと読み違えると戻さずに書いたとおりに数えるので、await の後のテンプレートの中の「バックスラッシュ x 2 f」2 つの URL などを見逃す向きに壊れる。",
      "repro": "cd <BREAK> && FULL=1 ONLY=L01-await,L02-case,L03-tag-after-backtick node mutate.mjs <BREAK>/repo（各変異の後に元の中身を書き戻す。基準 tests 552 fail 0）",
      "suggestion": "「タグの見分け」の表に、await・case・yield・else・do・void・throw・in・of・instanceof・delete・new の後のテンプレート（タグ無し）と、テンプレートの直後のテンプレート（タグ付き）を手で書いて足す。"
    },
    {
      "id": "BREAK-05",
      "severity": "medium",
      "title": "cookJs のテストの穴: 大文字の 16 進（\\xHH・\\uHHHH）と U+2029 の行の継続の扱いを壊してもテストが落ちない",
      "where": "tools/check_lex.mjs:313・318・319（cookEscape）、test/tools/check_lex.test.js:182-196、test/tools/fixtures/check/ac15_runtime_bad.js",
      "evidence": "mutate_full_out.txt: L08-x-hex-case（\\x の 16 進を小文字だけにする）→ SURVIVED、L09-u4-hex-case（\\u の 4 桁を小文字だけにする）→ SURVIVED、L06-u2029（行の継続から U+2029 を外す）→ SURVIVED（どれも 552 pass、check 緑）。テストと fixture の \\x・\\u の 4 桁は小文字か数字だけ（例 5c・3a・2f・41・005c）で、大文字の C・F の 4 桁の形が無い（\\u{5C} の波括弧の形だけは大文字があり L10 は KILLED）。今の実装は大文字を拾う（probes.mjs の P01-hex-upper・P01-u-upper は今 LINT-01 に当たる）が、それを固定するテストが無いので、1 文字の後退で AC-05 の網（バックスラッシュ x 5 C を 2 つ並べた形）が黙って抜ける。ほかに L07（\\b・\\f・\\r・\\v）・L11（古い 8 進の 4〜7）・L12（\\u{…} の 10FFFF の上限）・L29（終わりのバックスラッシュ）も SURVIVED（影響は小さい。ESM では古い 8 進は構文の誤り）。",
      "repro": "cd <BREAK> && FULL=1 ONLY=L06-u2029,L08-x-hex-case,L09-u4-hex-case node mutate.mjs <BREAK>/repo",
      "suggestion": "cookJs の表に、大文字の 16 進の \\x（5C）と \\u の 4 桁（005C）、バックスラッシュ + U+2029、\\b・\\f・\\v・\\r を手で書いた期待とともに足す。ac15_runtime_bad.js に大文字の 16 進の行を 1 つ足す。"
    },
    {
      "id": "BREAK-06",
      "severity": "medium",
      "title": "② で足した正規表現の選択肢 3 つ（global・テンプレートの http-equiv・import の後の空白）を 1 文字消してもテストが落ちない",
      "where": "tools/check_graph.mjs:38（(?:globalThis|self|global)）、tools/check_dist.mjs:140（http-equiv の引用符の組の \"`\"）、tools/check.mjs:415（import\\s*\\( の \\s*）",
      "evidence": "mutate_full_out.txt: G01-global（'global' を消す）→ SURVIVED、D02-httpequiv-no-backtick（引用符の組から \"`\" を消す）→ SURVIVED、C04-import-ws（import の後の \\s* を消す）→ SURVIVED（どれも 552 pass、check 緑）。今の実装はどれも拾う（probes.mjs: P08-global・P01-httpequiv-tpl・P07-import-ws・P07-import-newline は今 当たる）が、fixture に global・テンプレートで囲んだ http-equiv・import と ( の間の空白の形が無い。G01 は tsc core が TS2304 で拾う（lint_probe の global を before で確かめた）が、D02（el.setAttribute のテンプレートの http-equiv）と C04（await import (url)）は後ろの網が無い。",
      "repro": "cd <BREAK> && FULL=1 ONLY=G01-global,D02-httpequiv-no-backtick,C04-import-ws node mutate.mjs <BREAK>/repo",
      "suggestion": "ac15_lint08_bad.js に global['Math'].random() を、FORBIDDEN_CASES（build.check.test.js）と ac15_runtime_bad.js にテンプレートで囲んだ http-equiv を、LINT-07 の動的 import( のテストに import (url) と改行を挟む形を、期待を手で書いて足す。"
    },
    {
      "id": "BREAK-07",
      "severity": "low",
      "title": "*.calc.js の判定と範囲の型の端を変えてもテストが落ちない（core・match・portrait・app の x.calc.js の行と、xcalc.js の否定の例が無い）",
      "where": "tools/check_graph.mjs:66（isPureModule）・:173（layerOf）・:181（isCalc）、tools/check.mjs:116（matchesPattern の ^）、test/tools/check_graph.test.js:42-59（MATRIX）",
      "evidence": "mutate_full_out.txt: G16-pure-calc-suffix（'.calc.js' → 'calc.js'）・G17-layer-calc-suffix（同じ）・G22-isCalc-any-root（'src/' の頭を外す）・C07-pattern-anchor（^ を外す）→ どれも SURVIVED。MATRIX の calc の行は ui と platform だけ。guidelines §5.2（338 行）の「同じ層は同じフォルダの層の *.calc.js」から、src/match/x.calc.js → src/match/a.js は誤りになる（実装もそうなる）が、テストで固定されていない。",
      "repro": "cd <BREAK> && FULL=1 ONLY=G16-pure-calc-suffix,G17-layer-calc-suffix,G22-isCalc-any-root,C07-pattern-anchor node mutate.mjs <BREAK>/repo",
      "suggestion": "MATRIX に src/match/x.calc.js・src/core/x.calc.js・src/app/x.calc.js の行を手で足し、isPureModule と layerOf に src/ui/xcalc.js（false・'ui'）、isLintTarget に a/tools/x.mjs（false）の否定の例を足す。"
    },
    {
      "id": "BREAK-08",
      "severity": "low",
      "title": "表示の名前と dist の細部の変異が生き残る（Date.now・new Date(・Date( の名前を確かめていない、dist のコメントの印・重複の除き）",
      "where": "test/tools/check.test.js:226-243（labels は 17 件のうち 0・3・4・9・10・13・14・16 番だけ）、tools/check_graph.mjs:83・85・139、tools/check_dist.mjs:288・295",
      "evidence": "mutate_full_out.txt: G13-date-now-label（'Date.now' の名前を変える）・G05-member-lead-ws・G06-subscript-optional（Math?.[ が「Math を値として使う形」の名前に変わる。落ちるのは同じ）・D08-dist-comment-markers（コメントの // と /* */ の印を除かない）・D09-dist-no-dedupe（同じ誤りの文の重複を除かない）→ どれも SURVIVED。誤り自体は出るので網の穴ではないが、AC-T1a-15 の「期待は手で書く」が名前の一部だけ。",
      "repro": "cd <BREAK> && FULL=1 ONLY=G05-member-lead-ws,G06-subscript-optional,G13-date-now-label,D08-dist-comment-markers,D09-dist-no-dedupe node mutate.mjs <BREAK>/repo",
      "suggestion": "ac15_lint08_bad.js の 17 行の表示の名前を全部手で書いて比べる。dist のコメントは、行のコメントの先頭が //evil.example の形（印を除くと当たらない）の期待を書く。同じ誤りが 2 か所にある入力で 1 件になることを確かめる。"
    },
    {
      "id": "BREAK-09",
      "severity": "low",
      "title": "① で移した字句のコードの既存のテストの穴: テンプレートの中のエスケープの読み飛ばしと for の条件の括弧を変えても落ちない",
      "where": "tools/check_lex.mjs:169（lexTemplate の st.i += 2）、:21（PAREN_BEFORE_STATEMENT の 'for'）",
      "evidence": "mutate_full_out.txt: L04-tpl-escape-step（テンプレートの中のバックスラッシュで 1 文字だけ進める）→ SURVIVED、L27-paren-for（'for' を消す）→ SURVIVED。HEAD の check.mjs:266・148 にも同じコードがあり（T1a-2 からの既存）、① で移しただけ。ただし ② の jsRuntimeView は字句の文字の部分の境目（literals）をそのまま使うので、テンプレートの中の \\` や \\${ を読み違えると戻す範囲がずれる。",
      "repro": "cd <BREAK> && FULL=1 ONLY=L04-tpl-escape-step,L27-paren-for node mutate.mjs <BREAK>/repo",
      "suggestion": "字句のテストに、テンプレートの中のエスケープした \"`\" と \"${\"（その後ろの違反が当たること）と、for (…) の後の正規表現の例を足す（既存の穴なので T1a-3 で直すかはテックリードの判断）。"
    },
    {
      "id": "BREAK-10",
      "severity": "low",
      "title": "LINT-08 の .normalize は分割代入で取り出すと text.js の外でも通る（開発者の questions に無い形）",
      "where": "tools/check_graph.mjs:113（/\\.\\s*normalize(?![\\w$])/）、guidelines §5.2（「.normalize は呼ばない参照と ?. を含めて text.js だけ」）",
      "evidence": "probes.mjs の P08-normalize-destructure: const { normalize } = String.prototype; export const n = normalize.call(s, 'NFC'); を src/core/x.js として → 今も前も なし。仕様の文は \".\" の付いた形だけを書いているので、実装は仕様どおり（仕様の穴）。開発者が questions で挙げた s['normalize'] と .constructor.constructor の道とは別の形。",
      "repro": "node <BREAK>/probes.mjs <BREAK>/repo <BREAK>/before の P08-normalize-destructure の行。",
      "suggestion": "仕様の直し: 純粋な層（text.js の外）では、分割代入のキーの normalize（{ normalize }・{ normalize: x }）も誤りにする。questions ① の s['normalize'] と合わせて判断する。"
    }
  ],
  "checked": [
    "コピー（BREAK/repo、npm ci 済み）で npm run check -- --skip=e2e: 緑。ユニット tests 552 / suites 65 / pass 552 / fail 0、静的検査は対象 66 ファイルで LINT-11 合格（警告 0 件）（BREAK/check_skip_e2e.log）",
    "AC-T1a-14 ①: wc -l で check.mjs 560・check_lex.mjs 526・check_graph.mjs 356・check_dist.mjs 600・check.test.js 454・check_lex.test.js 230・check_graph.test.js 150・build.check.test.js 570・build.test.js 520。どれも 600 以下",
    "AC-T1a-14 ②（代わりの証拠）: 自分で書いた reporter（BREAK/names_reporter_break.mjs）で、HEAD（git archive の木。BREAK/before）と今の題（describe > test、ファイル名は除く）を比べた。533 件から 552 件。消えた題は 6 つで、申告の改名 6 本と一致した（自己検査・isLintTarget・LINT-01 の 22→23・CSS と HTML・LINT-09・dist の 22→23 行）。足した題は 25 で、重複は無い。黙って消えたテストは無い",
    "残ったテストの本文を題ごとに HEAD と比べた（BREAK/body_diff.cjs）。check 系の 45 本は同じ。違うのは 3 本で、どれも申告どおり（LINT-14 の BOM のエスケープ、layerOf の platformCalc、分けた所の閉じ括弧）。build.check 系の 40 本も同じで、違う 3 本は申告どおり（withScript への移動）。改名した 6 本の新しい本文は、古い assert を全部含んでいる",
    "U+FEFF: HEAD は build.test.js:73 と check.test.js:399 に生の BOM があった（git show を Node の includes で確かめた）。今の tools・test には 1 つも無い",
    "AC-T1a-14 ③: SOURCE_DATE_EPOCH=86400 で build した dist/index.html の SHA-256 は、HEAD の木もコピーも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 で同じ",
    "LINT-07 の MATRIX は HEAD と比べて src/platform/x.calc.js の行だけが増えた。guidelines §5.2（338 行）の「層の行と純粋な層の行の両方」「同じ層は同じフォルダの *.calc.js」と合う",
    "変異 68 個（L01〜L29・G01〜G24・C01〜C10・D01〜D09）を 1 つずつ当て、5 本の道具のテスト（基準 232 件）を流した。44 個は KILLED: lexString のエスケープ・\\u{…} の大文字・CR・CRLF の行の継続・タグ付きを戻す・正規表現を空白にしない・閉じる引用符・toSource・タグの push と pop・条件の \")\"・キーワードを除く判定・isProperty・正規表現のエスケープ・if の括弧・HTML のコメント・self・globalThis・Math?. ・Intl・後読みの \".\"・Intl の例外の 2 つ・normalize の 2 つ・new Date の名前・fround・純粋な行の 3 つ・test/unit の calc・src からの node:・performance・動的 import( の 3 つ・LINT-01 の形・toSource・setHTML 系の 3 つ・http-equiv の大文字と小文字・httpEquiv の語・dist のコメント・dist の本文・script の外・字句の問題。生き残った 24 個は npm test 全体（552 件）と check.mjs でも流し直し、全部が生き残った（BREAK/mutate_out.txt・mutate_full_out.txt）",
    "変異と probe のあと、コピーの tools・test・src を diff -r で C:\\dev\\g_boxing と比べ、全部同じ（書き戻し済み）",
    "AC-T1a-15 の落ちる入力と通る入力が fixture にあることを、仕様の一覧と 1 つずつ照らした（ac15_runtime_*・ac15_lint08_*・lint09_bad の 19〜21 行・graph_calc・LINT-07 の動的 import( の表・isLintTarget の 3 つ）",
    "tsc の core の設定（lib ES2022・types []）は top と global を TS2304 で落とす（BREAK-01 の top の形は lint 全体では止まる）",
    "T1b の src/core の 7 ファイルは、直した LINT-08 で lintFile が [] のまま（テストが緑）",
    "build.mjs・gate.mjs・src・.gitattributes・tsconfig は作業ツリーで変更されていない（git status）"
  ],
  "notChecked": [
    "① の直後の状態は今のツリーから再現できないので、① の直後の名前の一覧が分ける前と同じこと（names_diff1.txt が空）と、① で期待値を変えたのが 1 か所だけという申告は、直接は確かめていない（HEAD と最終の題・本文の差で代えた）",
    "E2E は回していない（指示どおり）。{...globalThis} がブラウザで window・self を列挙するかは未確認（Node では global・performance が入り、Math.random まで届くことを確かめた）",
    "① で移しただけのコードのうち、scanCss・hoverOutsideMedia・htmlStyleHovers・tsIgnoreDirectives・findCycles・runnerEdge・listLintTargets・nameInputs・pointerOnlyEvents・defaultExports は変異を当てていない",
    "サイズ予算・カバレッジの判定・段の判定（gate）・パスの正規化（serve）は T1a-3 で変わっていないので、変異を当てていない",
    "変異を当てた道具で tsc×3 は流していない（テストと check.mjs だけで判定した）",
    "BREAK-02 の \"}\" の後のわり算の形で、.mjs のファイルや別の書き方で @ts-expect-error なしに tsc を通せるかは確かめていない",
    "作業で作ったもの（消していない）: BREAK/repo（コピー）・BREAK/before（git archive HEAD の木と、その中の node_modules・dist）・BREAK の下の mutate.mjs・probes.mjs・lint_probe.mjs・names_reporter_break.mjs・body_diff.cjs と、その出力の *.txt・*.log。BREAK/repo と BREAK/before の dist は probe を足した状態で build したことがあるが、src は書き戻した。BREAK/mutate.mjs の L06 の最初の版は、Write の道具が   を本物の文字に変えたので 1 回目は無効になり、2 回目で直して流した"
  ]
}
```

## 最後のテキスト

The first replace didn't apply; I'll edit the probe line directly.
