# review:AC（ワークフローのエージェントの最終回答）

- 記録: wf_3aefa54d-88b / agent-aaa14f07405f98cee
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T18:01:33.757Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "AC-01",
      "severity": "medium",
      "title": "閉じた一覧（D の 11 個の名前・B の 18 個の名前の参照・G の添字のキー）のほとんどをテストが固定していない。一覧を壊しても npm test は緑のまま",
      "where": "test/tools/check_nets.test.js・check_dist_nets.test.js（対象: tools/check.mjs の API_NAME_RULES 225 行、tools/check_external.mjs の HTML_NAMED_REFERENCES 299〜300 行、tools/check_graph.mjs の PURE_KEY_FORBIDDEN 116 行・PURE_KEY_TEXT_ONLY 118 行）。AC-T1a-17 の D・B・G",
      "evidence": "作業ツリーのコピー（AC\\repo）で、一覧を 1 つずつ壊して node --test \"test/tools/**/*.test.js\" を流した。結果は 3 回とも「# pass 418 / # fail 0」。\n① API_NAME_RULES から Function: 'LINT-10' を外した。\n② HTML_NAMED_REFERENCES の colon: ':' を colon: ';' にした。\n③ PURE_KEY_FORBIDDEN から Intl・globalThis・self・global を外し、PURE_KEY_TEXT_ONLY から Segmenter を外した。\n毎回 cp で元に戻し、cmp で一致を確かめた。\n- テストが当てている名前: D は 11 個のうち innerHTML・parseHTMLUnsafe・eval だけ。B の名前の参照は sol と、通る側の amp・lt・gt・quot・apos・nbsp だけ。G のキーは Math・Date・normalize・localeCompare・toLocaleString だけ。\n- 網そのものは正しく動く。自分で全部の名前を当てた（ac_tools\\cases8.mjs・cases9.mjs）: 11 個はエスケープの形で全部 LINT-09/10 に当たる。&colon;・&bsol;・&Tab;・&period; も戻る。self・global・Intl のキーも当たる。",
      "repro": "S=C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-4\\AC\n1) 作業ツリーのコピー（$S\\repo）で、tools/check.mjs の「eval: 'LINT-10', Function: 'LINT-10'」を「eval: 'LINT-10'」に置き換える。\n2) node --test --test-reporter=tap \"test/tools/**/*.test.js\" を流す。# fail 0 のまま。\n3) 元に戻す。tools/check_external.mjs の colon: ':' を colon: ';' にして、同じく流す。\n4) 元に戻す。tools/check_graph.mjs の 116 行を /^(?:(?:Math|Date|localeCompare)$|toLocale)/ に、118 行を /^(?:normalize)$/ にして、同じく流す。\n（どれも退避の写しは $S\\*.orig）",
      "suggestion": "一覧ごとに、手で書いた表のテストを足す（期待は定数から作らない）。\n- D: 11 個それぞれのエスケープの形（例 o['\\x46unction']）が LINT-09/10 に当たること。\n- B: 18 個それぞれが、戻した文字に効く入力で当たること（例 https&colon;//…、&bsol;&bsol;…、/&Tab;/…）。\n- G: キー 'Intl'・'globalThis'・'self'・'global'、text.js の外の 'Segmenter' が当たること。"
    },
    {
      "id": "AC-02",
      "severity": "medium",
      "title": "（仕様の穴）純粋な層で、関数の値の .constructor を 1 回たどると Function に届く。LINT-08・LINT-10・tsc の全部を通り、Node で Math.random を呼べる",
      "where": "tools/check.mjs の EVAL_FORBIDDEN（I の行は .constructor.constructor だけ）と apiNameHits。T1_spec §1.1 の I、guidelines §5.2 の ⑥",
      "evidence": "src/core/x.js として lintFile に当てた。次の 2 つは HEAD でも作業ツリーでも [] だった（ac_tools\\cases2.mjs）。\n- export const a = Math.floor.constructor('return Math.random()')();\n- export const b = (() => 0).constructor('return Date.now()')();\nこの 2 行を、本物の tsconfig.core.json を extends で継いだ設定で tsc にかけると exit=0。.constructor の型は Function で、呼べるため（AC\\tscprobe）。\nNode で読み込むと、a に 0.742… の乱数が入った。\n- 既知の見逃しの一覧にあるのは「変数を経由する constructor」だけ。この形は変数を経由しないので、一覧に載っていない。\n- HEAD と同じ結果なので、T1a-4 の後退ではない。\n- 種類: 実行時の後ろ盾が無いもの（決定性。Node のシミュには CSP が無い）。ブラウザの層では CSP が止める。\n- T1c-1 のコード（src/platform・src/app の DOM）には直には効かない（純粋な層の網の穴）。",
      "repro": "1) node AC\\ac_tools\\probe2.mjs AC\\head AC\\repo AC\\ac_tools\\cases2.mjs を流す。末尾の 4 件のうち constructor の 2 件が HEAD・FINAL とも []。\n2) cd AC\\repo で node node_modules/typescript/bin/tsc -p AC/tscprobe/tsconfig.probe.json --pretty false を流す。exit=0。\n3) node --input-type=module -e \"const m = await import('file:///…/AC/tscprobe/probe_ctor.js'); console.log(m.a)\" を流す。乱数が出る。",
      "suggestion": "仕様の直し（行き先はテックリードが決める）。純粋な層では .constructor の語をどの形でも誤りにする（クラスの constructor() の定義は除く）。または、既知の見逃しの一覧に「関数の値の .constructor」を足す。"
    },
    {
      "id": "AC-03",
      "severity": "low",
      "title": "（仕様の穴）document.write の網を、(document).write(s)・window['document'].write(s)・el.ownerDocument.write(s) の形が抜ける",
      "where": "tools/check.mjs の DOM_FORBIDDEN（document.write の行と document の添字の行）。T1_spec §1.1 の D、guidelines §4.3 D1",
      "evidence": "src/ui/x.js として lintFile に当てた（ac_tools\\cases1.json・cases4.mjs）。次の 3 つは HEAD でも作業ツリーでも []。\n- (document).write(s);\n- window['document'].write(s);\n- el.ownerDocument.write(s);\n比べのため: window.document.write(s)・self.document.write(s)・globalThis.document?.write(s) は作業ツリーで当たる。\n- 既知の見逃しの一覧は「document を変数に入れてから write を呼ぶ形」だけで、上の 3 つは変数を経由しない。\n- HEAD と同じなので、後退ではない。\n- 種類: CSP が止めない遷移（document.write で入れた HTML の meta refresh）。ただし、入れる文字列の meta refresh・URL は LINT-01 が別に拾う。抜けるのは、文字列の連結で隠した場合（既知の見逃し）と重なったときだけ。\n- T1c-1 のコード: 網の穴は src/platform・src/app にも及ぶが、T1c-1 が作るものはこの形を使わないので、直には効かない。",
      "repro": "node AC\\ac_tools\\probe2.mjs AC\\head AC\\repo AC\\ac_tools\\cases4.mjs を流し、'window['document'].write(s)' の行を見る。(document).write(s) と el.ownerDocument.write(s) は、cases1.json を probe1.mjs で流して見る（HEAD・FINAL とも []）。",
      "suggestion": "仕様の直し。D に「(document)・['document'] の添字・ownerDocument の直後の write」を足すか、既知の見逃しの一覧に足す。行き先はテックリードが決める（T1c-1 に直には効かないので、T2a の前か既知の見逃し）。"
    },
    {
      "id": "AC-04",
      "severity": "low",
      "title": "（仕様の穴）test/unit・test/helpers で、計算したパスを読む道が import(・createRequire・require( のほかに残る（m['createRequire']・Module._load・new Worker(u)）",
      "where": "tools/check_graph.mjs の testImportHits（F）。T1_spec §1.1 の F、guidelines §5.2 の test/helpers の行",
      "evidence": "test/unit/x.test.js として lintFile に当てた（ac_tools\\cases4.mjs）。次の 3 つは HEAD でも作業ツリーでも []。\n- import m from 'node:module'; const x = m['createRequire'](import.meta.url)(u);\n- import { Module } from 'node:module'; const x = Module._load(u);\n- import { Worker } from 'node:worker_threads'; new Worker(u);\nキーは文字列のリテラルで、連結でも変数でもないので、既知の見逃しの一覧に載っていない。\n- 種類: 実行時の後ろ盾が無いもの（テストの網。静的なグラフに出ない読み込み）。\n- T1c-1 のコードには効かない。",
      "repro": "node AC\\ac_tools\\probe2.mjs AC\\head AC\\repo AC\\ac_tools\\cases4.mjs を流し、先頭の 3 件を見る（HEAD・FINAL とも []）。",
      "suggestion": "仕様の直し。F の禁止の語に、文字列のキーの 'createRequire'（D と同じ戻した値の一致）と、node:module の Module・node:worker_threads の import を足すかを決める。足さないなら、既知の見逃しの一覧に足す。"
    },
    {
      "id": "AC-05",
      "severity": "low",
      "title": "（仕様の穴）添字のキーの定義（「]」で閉じる文字列のリテラル）のため、括弧や「,」で包んだキーが G・E・I を抜ける（s[('normalize')]・s[0, 'normalize']）",
      "where": "tools/check_lex.mjs の subscriptKeys。T1_spec §1.1 の添字の定義（m-21）",
      "evidence": "src/core/x.js として lintFile に当てた（ac_tools\\cases1.json・cases2.mjs）。次の 2 つは HEAD でも作業ツリーでも []。\n- export const a = s[('normalize')]('NFC');\n- export const a = s[0, 'normalize']('NFC');\n比べのため: s [ 'normalize' ]・s[/* c */'normalize']・改行をはさんだ形は、作業ツリーで当たる。\n- 種類: 実行時の後ろ盾が無いもの（決定性）。\n- 既知の見逃しの一覧（文字列の連結・変数に入れたキー）に載っていない。\n- HEAD と同じなので、後退ではない。T1c-1 のコードには効かない。",
      "repro": "node AC\\ac_tools\\probe1.mjs AC\\head AC\\repo AC\\ac_tools\\cases1.json を流し、s[('normalize')] と s[0, 'normalize'] の行を見る。",
      "suggestion": "仕様の直し。キーの定義を「[ の後の括弧・コンマ式の最後の文字列のリテラル」まで広げるか、既知の見逃しに「括弧・コンマで包んだキー」を足す。"
    },
    {
      "id": "AC-06",
      "severity": "low",
      "title": "（仕様の穴）E の URL の部品への代入を、分割代入の的（[a.host] = [h]・({ h: a.hostname } = o)）が抜ける",
      "where": "tools/check_external.mjs の urlPartAssignments（E）。T1_spec §1.1 の E、guidelines N2 ③ ⓔ",
      "evidence": "src/app/x.js として lintFile に当てた（ac_tools\\cases1.json）。次の 2 つは HEAD でも作業ツリーでも []。\n- [a.host] = [h];\n- ({ h: a.hostname } = o);\n比べのため: a.host ||= h・a.port += 1・(a).protocol = p・a[`host`] = h は、作業ツリーで当たる。\n- 既知の見逃しの一覧には「Object.assign などで URL の部品を書き換える形」がある。分割代入がこの「など」に入るかは、文からは決まらない。\n- 種類: CSP が止めない遷移。\n- T1c-1 のコード: 書き出しのダウンロードで a.href は使うが、host などに分割代入する形は使わないので、直には効かない。",
      "repro": "node AC\\ac_tools\\probe1.mjs AC\\head AC\\repo AC\\ac_tools\\cases1.json を流し、'[a.host] = [h];' と '({ h: a.hostname } = o);' の行を見る。",
      "suggestion": "仕様の直し。既知の見逃しの「Object.assign など」に分割代入を含めると明記するか、E に分割代入の的を足すかを、テックリードが決める。"
    },
    {
      "id": "AC-07",
      "severity": "low",
      "title": "AC-T1a-17 の D の通る入力 'innerHTML を使わない' は、lintFile で LINT-09 が 1 件出る。テストはこの誤検知を期待値として固定している（m-26。テックリードの決定待ち）",
      "where": "test/tools/check_nets.test.js 170 行。AC-T1a-17 の「通る」D",
      "evidence": "lintFile('src/ui/x.js', \"// @ts-check\\nconst label = 'innerHTML を使わない';\\n\") は ['innerHTML']（LINT-09。HEAD と同じ）。\n- テストは assert.deepEqual(messages(...), ['innerHTML']) で、この 1 件を期待値にしている。\n- AC の字面は「それぞれの規則で通る」。リードQA の m-26 の案（「D の一致の規則には当たらない」と読む）に従った形だが、決めるのはテックリードで、まだ決まっていない。\n- 表は view.code のまま。setAttribute('onclick'…)・'<a onclick=…>'・'javascript:…'・'_blank' は今も落ちる（同じテストファイルの 173〜182 行。自分の後退の探りでも 0 件）。",
      "repro": "cd AC\\repo で node -e \"import('./tools/check.mjs').then(m=>console.log(m.lintFile('src/ui/x.js', '// @ts-check\\nconst label = \\'innerHTML を使わない\\';\\n')))\" を流す。",
      "suggestion": "仕様の直し。AC-T1a-17 の D の通る入力の文を、「D の一致の規則には当たらない（LINT-09 の表の行は文の中の語にも当たる。誤検知の側）」に書き換える。テックリードが決めた後、必要ならテストの題も合わせる。"
    },
    {
      "id": "AC-08",
      "severity": "low",
      "title": "① の「移しただけ」: SCHEMELESS_HOST の正規表現の ￿ が、移した先で見えない非文字 U+FFFF そのものに変わった（振る舞いは同じ）",
      "where": "tools/check_external.mjs 110 行（stage1 の写しでは 105 行）。HEAD の tools/check_dist.mjs 158 行では ￿ のエスケープ。AC-T1a-16 ①",
      "evidence": "道具のソースの非文字・見えない文字を数えた（ac_tools\\oddchars.mjs）。\n- 作業ツリーの tools/check_external.mjs: 「110:U+FFFF 110:U+FFFF」\n- stage1 の写し: 「105:U+FFFF 105:U+FFFF」\n- HEAD の check_dist.mjs と check_lex.mjs: 0 件。\n- 意味は同じ。u フラグの無い正規表現の文字の範囲なので、[\\u0080-￿] と同じになる。HEAD と stage1 の比べでも、ソースの入力 3,281 件・dist の入力 711 件で当たりの差は 0（両方向）。\n- ただ、「① 分ける（振る舞いを変えない、移しただけ）」で字面が変わっている。U+FFFF は見えない非文字で、エディタ・diff・コピーで化けたり消えたりしやすい。",
      "repro": "node AC\\ac_tools\\oddchars.mjs C:\\dev\\g_boxing\\tools\\check_external.mjs を流す。比べのため、grep -n u0080 で HEAD の check_dist.mjs（git show HEAD:tools/check_dist.mjs）の 158 行を見る。",
      "suggestion": "2 か所を String.raw の中の ￿（6 文字のエスケープ）に戻す。"
    },
    {
      "id": "AC-09",
      "severity": "low",
      "title": "AC-T1a-16 ④: 頭の説明と SCHEMELESS_HOST の説明は、b2fdb77 の文のとおりではない（b2fdb77 の文が事実と合わなくなった所を、今の動きで書き直した）",
      "where": "tools/check_dist.mjs 1〜6 行、tools/check_external.mjs の SCHEMELESS_HOST の説明（stage1 の写しで 93〜101 行）。AC-T1a-16 ④",
      "evidence": "stage1 の写し（SHA を計算し直して一致を確かめたもの）で、b2fdb77 の tools/check_dist.mjs と比べた。\n- 字のとおり戻っている塊: EXTERNAL_FORBIDDEN の SEC-03 の例（81〜88 行の分）、maskBase64Payloads、checkCsp の LINT-02 の 3 行、stripHtmlComments の説明（check_html.mjs）。\n- 字が違う塊が 2 つある（comm で見た b2fdb77 だけの行）。\n  ① 頭:「ここは葉のモジュールで、build.mjs と check.mjs が import する」が無い。分けたので事実と合わなくなったため。\n  ② SCHEMELESS_HOST:「正規表現の \"\\//\" など」「\"/\" の後に \"\\\" が続く始まりは、引用符の直後だけを数える」が無い。T1a-3 ② の jsRuntimeView で動きが変わったため。\n- 開発者は deviations で理由を書いている。stage1 から最後までは、check_dist.mjs は同じで、check_external.mjs の説明は ② で変えた所だけが違う。",
      "repro": "1) AC\\repo で git show b2fdb77:tools/check_dist.mjs > AC\\b2fdb77_check_dist.mjs を作る。\n2) コメントの行を取り出して並べ替え、comm -23 で、stage1\\tools\\check_dist.mjs と check_external.mjs を合わせたものと比べる（今回の手順は会話の中の cmt の関数。結果は 14 行）。",
      "suggestion": "仕様の直し。AC-T1a-16 ④ の文に「b2fdb77 の文のうち、分けたことや T1a-3 ② で事実と合わなくなった所は、今の動きに直してよい」と足す。もしくは、テックリードがこの 2 つの塊を受け入れると明記する。"
    }
  ],
  "checked": [
    "範囲: git status・git diff の結果、変わったのは tools/check*.mjs（check_external.mjs・check_html.mjs は新規）、test/tools/**、.gitattributes だけ。docs/handover/agents の 2 つは、ほかのエージェントの変更。src・tools/build.mjs・gate.mjs・tsconfig*.json・package.json の差は 0。",
    "AC-T1a-16 ②（m-23）の写しの確かめ: stage1\\ で sha256sum -c SHA256SUMS.txt を流し、107 件が全部 OK。写しのファイルの集合と一覧の集合は同じ。SHA256SUMS.txt 自身は f6c724c3…7b5b。返り値の一覧（tools/check*.mjs と test/tools の数件）とも一致した。HEAD の 105 件に check_external.mjs・check_html.mjs の 2 件を足した形。",
    "AC-T1a-16 ② の名前の一覧: 自分の reporter（AC\\ac_tools\\rep.mjs。describe > test、ファイル名を除き LC_ALL=C で並べ替え）で、HEAD の木（AC\\head）と、HEAD に stage1 の写しを重ねた木（AC\\s1）を比べた。どちらも 559 件が pass。並べ替えた一覧はバイト単位で同じ（sha256 d2d28af5…）で、差は 0 バイト。一覧が 561 行なのは、題に改行を含むテストが 2 件あるため。開発者の 559 行の一覧は、その 2 件の 2 行目を落としているだけで、ほかは同じ。stage1 のテストの変更は import の行（3 ファイル）だけ。",
    "① の「振る舞いを変えない」: HEAD と s1 の lintFile に、フィクスチャの全体と 1 行ずつを 9 種の仮のパスで当てた。木の全部と合わせて 3,281 件。dist の checkDistHtml には、script と HTML の部分に入れて 711 件。当たりの差は両方向とも 0（regress=0・added=0）。",
    "AC-T1a-16 ③・AC-T1a-14 ③: dist/index.html の SHA-256 は、HEAD・s1・最後の 3 つの木とも 89ce876f…6d50。SOURCE_DATE_EPOCH を 86400 と 1700000000 の両方で同じ。core.autocrlf=true で clone したコピー（AC\\crlf）でも同じで、AC-T1a-02 は保たれている。",
    "AC-T1a-16 ①・AC-T1a-14 ①: s1 は最大で 588 行（build.check.test.js）、最後は 589 行（同じ）。check.mjs は 559 行。どちらの木も 600 行以下。lintFile を対象の全部に当てると、s1 は 68 ファイルで warn 0・error 0、最後は 72 ファイルで warn 0・error 0。",
    "AC-T1a-16 ④（stage1 の写しで判定）: EXTERNAL_FORBIDDEN の SEC-03 の例・maskBase64Payloads・checkCsp の LINT-02 は、b2fdb77 の文のとおりに戻っている。stripHtmlComments の説明は check_html.mjs にそのまま残っている。stage1 から最後まで check_dist.mjs は同じで、check_external.mjs の説明の差は ② の網の所だけ。違う 2 つの塊は AC-09 に書いた。",
    "npm run check（E2E を含む。E2E_PORT=5210）: 最後の木で合格（lint 3.3 秒、ユニット 595 件が pass、E2E 60 件が passed、合計 54.6 秒）。s1 の木でも合格（559 件、E2E 60 件、83.0 秒）。git の無いコピー（AC\\nogit）でも、SOURCE_DATE_EPOCH=86400 と CHECK_SKIP=e2e の check が合格した（AC-T1a-13）。autocrlf の clone でも、ユニット 595 件が pass。",
    "HEAD より通るようになった形（後退）: HEAD と最後の lintFile に 3,366 件、dist に 711 件を当てて、HEAD だけで当たる所は 0 件。LINT-09 の表は view.code のままで、onclick・javascript:・_blank・テンプレートの中の名前は今も落ちる。",
    "AC-T1a-17 の落ちる入力・通る入力（A〜K・N・§6 と、dist の A・C・J・B・C）は、全部が check_nets・check_dist_nets・check_tsc・check_eol・check_lex・check_graph のテストにある。期待は文字列で手で書いてあり、定数（API_NAME_RULES・HTML_NAMED_REFERENCES・*_FORBIDDEN）を import するテストは無い。通る入力のうち 'innerHTML を使わない' だけが例外（AC-07）。",
    "自分の探り（HEAD と最後を並べた。AC\\ac_tools\\cases1〜9）で確かめたこと。\n- 識別子の \\u エスケープ（Math.random・Date.now・document.write・eval・a.host =）は、全部当たる。\n- 添字の定義: 配列のリテラル（=>・?・...・typeof・yield・await・case・void・! の後）は当たらない。o /*c*/ [・改行・()・]・this・super・?.[・テンプレートのキーの後は当たる。\n- B: ; の無い 16 進の参照は、e のような 16 進の字が続くと別の文字になる（ブラウザと同じ）。&#x2F&#x2Fwww.example は当たる。&SOL;・&semi;・&notin; は一覧の外として当たる。\n- C: 実の TAB と \\t・\\x09・\\u{9}・LF の継続は当たる。\n- 例外は出ない: '\\u{110000}'・'\\xZZ'・&#x110000;・&#99999999999999999999;・&#xD800;・&#0;・&#;。",
    "H の tsc の網のテスト（M-6）。\n- ① lib・types のキーと値・include の .js の行・exclude を、手で書いた一覧と比べている。② は --listFilesOnly と isPureModule が同じ集合か。③ は代表のパス 18 件で、render.js は false。④ は一時の設定が本物を extends で継ぎ、include: [] と files だけで、オプションを写していない。\n- 壊し試験。lib に DOM を足すと ①④ が落ちる。include から config を外すと ①② が落ちる。types を消すと ① が落ちる。④ は types の消失に気づかないが、仕様どおり一時の設定が OS の一時フォルダにあり、@types が自動では読まれないためで、① が見ている。",
    "K: git check-attr eol で tools/x.js・tools/lib/a.mjs・tools/lib/a.js が lf（HEAD では unspecified）。git の無いコピーと CRLF の .gitattributes では、読む形で 3 件とも合格。2 行を消すと落ちる。実の作業ツリーの tools の追跡ファイルは、ls-files --eol で全部 w/lf なので、改行が変わるファイルは出ない。",
    "import の向き: check は check_external・check_graph・check_html・check_lex・entry を import する。check_external は check_html・check_lex、check_graph は check_lex、check_dist は check_external・check_html・budget・icon を import する。check_lex と check_html はどれも import しない。check を import するものは無く、循環も無い。",
    "§9 の規約: 道具と新しいテスト・fixture の全部の先頭が // @ts-check。default export は無い。空の catch は無い（catch の 6 か所はどれも中身がある）。コメントは日本語。どのファイルも 600 行以下。",
    "\\ 区切りのパスの RangeError（T1a-3 の AC-07）: lintFile・isLintTarget・isPureModule・layerOf・isImportAllowed に加え、新しい testImportHits も RangeError を出す。",
    "N: src/config・src/data の 11 ファイルは、直した網でも合格。isPureModule は config・data で真。LINT-07 の MATRIX の行で変わったのは、test/helpers の行を足したことだけ。check_graph.test.js の 76 行は「確認済み（code_T1a-3 §3 (a)）」に直っている。",
    "開発者が申告した広げ方は、文より広いが「禁止」の字面と合うので、指摘にしなかった。\n- document.write の行を \\b で終える（呼ばない参照も落ちる。文字列の中の 'document.write' の語にも当たる）。\n- import の行の createRequire も語として数える。\n- 純粋な層では、正規表現の中の語も LINT-08 で見る（/\\bglobal\\b/・/Date/。text.js の /Math/ も当たる）。今の src に当たりは無い。",
    "AC-T1a-16 ② の名前の一覧は、本文ではなく、パス・件数・SHA（fedd6bf0…）で渡されている。保存物は stage1_evidence の写しとバイト単位で同じで、自分の一覧とも合った（本文に入れるかは開発者の questions のとおり、判断待ち）。"
  ],
  "notChecked": [
    "① の直後の写し（stage1）が、本当に ① を終えた時点のものかは証明できない。確かめたのは、SHA の一致、HEAD との振る舞いの差 0、② の印（HTML_NAMED_REFERENCES・subscriptKeys など）が無いこと、名前の一覧が同じこと、の整合だけ。",
    "tsc 7.0.2（tsgo）が、どの書き方の @ts-expect-error・@ts-nocheck を指示として扱うかは、全部の形は確かめていない。道具は、JSDoc の中の行など tsc が見ない形も数える（安全の側）。tsc が見るのに道具が数えない形は、自分の探りの 9 形では見つからなかった。",
    "B の 18 個の名前の参照と D の 11 個の名前を、1 つずつ確かめたのはソース（lintFile）だけ。dist の HTML の部分と script の本文では、一部しか当てていない。",
    "実機（iPhone・Android）での確かめは、この観点の外（道具だけのタスク）。",
    "C:\\dev\\g_boxing 本体では npm run check を流していない（読むだけの決まりのため。全部コピーの中で行った）。",
    "作業の記録: スクラッチの AC\\ の下に repo・head・s1・crlf・nogit・tscprobe・ac_tools を作った。AC\\repo の .git には、確かめ用のコミット 11b9fc0 がある（コピーの中だけで、本体には効かない）。AC\\repo の tsconfig.core.json・tools/check.mjs・check_external.mjs・check_graph.mjs は、壊し試験の後に cp で戻し、cmp で一致を確かめた。ジャンクションは作っていない。消したものは無い。"
  ]
}
```
