# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_3aefa54d-88b / agent-a981bfcf26e497cf1
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T18:16:32.513Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "medium",
      "title": "【仕様の穴（specIssue）】LINT-09 は document.write を document の直後の形でしか見ないので、el.ownerDocument.write(s)・(document).write(s)・document.open().write(s)・Document.prototype.write.call(document, s) が通る",
      "where": "tools/check.mjs 201〜202 行（DOM_FORBIDDEN の document.write の行と document の添字の行）、T1_spec §1.1 の D（① document の直後の添字、② ?. の形）",
      "evidence": "今の道具（BREAK\\repo\\_cmp\\probe1.mjs で lintFile）の結果は次のとおり。\n- 通る: el.ownerDocument.write(s)、el.ownerDocument.writeln(s)、el.ownerDocument[\"write\"](s)、(document).write(s)、(document)['write'](s)、document.open().write(s)、Document.prototype.write.call(document, s)\n- 落ちる（LINT-09:document.write）: globalThis.document.write(s)、window.document?.write(s)、document /* c */ ?. /* d */ write(s)\ntsconfig.web.json を extends で継いだ一時の設定で tsc を当てると、4 つの形（ownerDocument・(document)・document.open()・Document.prototype.write.call）は status 0 で通る（BREAK\\tsc_probe2）。\nHEAD の行でも通るので、後退ではない。\n仕分け:\n- 実行時の後ろ盾が無いもの: document.write で入れた HTML の meta refresh は、CSP が止めない画面の遷移（線の ②）。\n- T1c-1 のコード（src/platform・src/app・src/ui の DOM）に直に効く。ownerDocument は DOM のふつうの書き方。\n- 既知の見逃しの一覧にあるのは「document を変数に入れてから write を呼ぶ形」だけで、ここに挙げた形は変数を経由しない。",
      "repro": "1. C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-4\\BREAK\\repo（作業ツリーの写し。npm ci 済み）で、次を流す。\n   node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; for (const l of ['el.ownerDocument.write(s);','(document).write(s);','document.open().write(s);','Document.prototype.write.call(document, s);']) console.log(l, lintFile('src/ui/x.js', '// @ts-check\\n'+l+'\\n'))\"\n   どれも [] になる。\n2. 比べとして document.write(s); を流すと、LINT-09 が 1 件出る。",
      "suggestion": "仕様の直し（行き先はテックリードが決める。T1c-1 に直に効くので T1a-5 の候補）。D の ① を、語の document に加えて次にも広げる。\n- ownerDocument の語\n- \")\" の直後の .write・.writeln・[ （(document) と document.open() の形）\n- Document.prototype.write\nkv.write と重ならないように、受け手は document 系に限る。広げたら、通る入力の kv.write(k, v)・store['write'](x) はそのまま通ることも確かめる。"
    },
    {
      "id": "BREAK-02",
      "severity": "medium",
      "title": "D の名前の一覧 11 個のうち 8 個（outerHTML・insertAdjacentHTML・createContextualFragment・DOMParser・setHTMLUnsafe・setHTML・postMessage・Function）は、API_NAME_RULES から外してもテストが 1 件も落ちない。「write は入れない」も確かめていない",
      "where": "tools/check.mjs 221〜227 行（API_NAME_RULES）、test/tools/check_nets.test.js 141〜171 行（D）",
      "evidence": "API_NAME_RULES から 1 つずつ外し、npm test と同じ範囲（\"test/unit/**/*.test.js\" と \"test/tools/**/*.test.js\"、595 件）を流した。\n- 8 つとも SURVIVED（fail=0 pass=595）。記録は BREAK\\m_full.log の C06〜C13。\n- 外した道具では、落ちるべき入力が通る（BREAK\\mutprobe.mjs mp1.json・mutprobe2.mjs mp2.json）。例: el['outer\\x48TML'] = s、w['post\\x4dessage'](s, '*')、w['Functio\\x6e']('return 1')()、new w['DOM\\x50arser']()。\n- 今の道具では、どれも落ちる。\n- write: 'LINT-09' を足しても SURVIVED（C14）。通る入力の store['write'](x) は raw === value の除外で D に掛からないので、区別しない。エスケープした store['wr\\x69te'](x) なら、足した道具で LINT-09 になる。\n- テストにある D の名前は innerHTML・parseHTMLUnsafe・eval の 3 つだけ。",
      "repro": "1. BREAK\\repo の tools/check.mjs 223 行の \"outerHTML: 'LINT-09', \" を消す。\n2. node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\" を流す。fail 0 になる。\n3. 同じ道具で lintFile('src/ui/x.js', \"// @ts-check\\nel['outer\\\\x48TML'] = s;\\n\") を流す。[] になる。\n4. ファイルを元に戻す。\n5. ほかの 7 つの名前も同じに確かめられる。手順は BREAK\\mp1.json・mp2.json と、node mutprobe.mjs mp1.json（mp2.json は MUT_REPO=repo_nogit node mutprobe2.mjs mp2.json）。",
      "suggestion": "check_nets.test.js の D に、残り 8 つの名前のエスケープした形の落ちる入力を足す（期待は手で書く）。\nあわせて、次の 2 つも足す。\n- 通る入力 store['wr\\x69te'](x) と 'mess\\x61ge'（一覧の外の名前は、戻した値でも当たらない）\n- LINT-09 の 9 つの名前の素の文字列（'outerHTML' など）が、DOM_FORBIDDEN の行で 1 件になること（raw === value の除外は、表の行があることが前提のため）"
    },
    {
      "id": "BREAK-03",
      "severity": "medium",
      "title": "B の名前の参照の値（bsol・Tab・NewLine・colon）を URL に効かない文字に変えてもテストが落ちない。範囲の外の数値の参照（&#x110000;）の守りも確かめていない",
      "where": "tools/check_external.mjs 297〜302 行（HTML_NAMED_REFERENCES）・330 行（isBad）、test/tools/check_nets.test.js 102〜130 行",
      "evidence": "値を 'x' に変え、npm test の範囲（595 件）を流した。\n- bsol・colon・Tab・NewLine の 4 つとも SURVIVED（m_full.log の X22〜X25）。\n- 変えた道具では、次の入力が通るようになる（mutprobe）。\n  - <a href=\"&bsol;&bsol;evil.example\">\n  - <a href=\"/&Tab;/evil.example\">\n  - <a href=\"/&NewLine;/evil.example\">\n  - <a href=\"https&colon;&#x2f;&#x2f;evil.example\">\n- 今の道具では、どれも LINT-01 で落ちる。\n- period・commat を外す、amp を '' にする、の 3 つも SURVIVED（X26〜X28）。こちらは、知らない参照として誤りになる側（誤検知）に倒れる。\n- isBad を外すと、<p>&#x110000;</p> で lintFile が例外（Invalid code point 1114112）を出すが、テストは落ちない（X19。X20 も同じ）。\n- 落ちる側のテストにある名前の参照は &sol; と &frasl; だけ。",
      "repro": "1. BREAK\\repo の tools/check_external.mjs 299 行の bsol: '\\\\' を bsol: 'x' にする。\n2. node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\" を流す。fail 0 になる。\n3. lintFile('src/index.html', '// @ts-check\\n<a href=\"&bsol;&bsol;evil.example\">x</a>\\n') が [] になる。\n4. ファイルを元に戻す。\n5. ほかの値と isBad も同じに確かめられる（node mutprobe.mjs mp1.json の X22・X24・X25・X19、MUT_REPO=repo_nogit node mutprobe2.mjs mp2.json の X23）。",
      "suggestion": "check_nets.test.js の B（と dist の HTML の部分）に、次の入力を足す。\n- 落ちる入力: &bsol;&bsol;evil.example、/&Tab;/evil.example（属性値）、/&NewLine;/evil.example、https&colon;&#x2f;&#x2f;evil.example\n- 通る入力（例外を出さない）: &#x110000;・&#0;・&#xD800;\n- 通る入力: &period;・&commat;"
    },
    {
      "id": "BREAK-04",
      "severity": "medium",
      "title": "C の HTML の属性値は、引用符の無い値と単引用符の値でテストが無い。この 2 つの形を属性値の読み取りから外しても落ちない",
      "where": "tools/check_external.mjs 342 行（ATTRIBUTE_VALUE_RE）・368〜377 行、test/tools/check_nets.test.js 132〜137 行、test/tools/check_dist_nets.test.js 86〜92 行",
      "evidence": "ATTRIBUTE_VALUE_RE から、引用符の無い値の枝と単引用符の枝を 1 つずつ外して、595 件を流した。\n- どちらも SURVIVED（m_full.log の X31・X32）。\n- 外した道具では、<a href=/&#9;/evil.example>x</a> と <a href='/&#9;/evil.example'>x</a> が通るようになる（mutprobe）。\n- 今の道具では、どちらも LINT-01（プロトコル省略の外部 URL）で落ちる。\n- テストにある C の HTML の入力は、二重引用符の <a href=\"/&#9;/evil.example\"> だけ。",
      "repro": "1. BREAK\\repo の tools/check_external.mjs 342 行を /=\\s*(?:\"([^\"]*)\"|'([^']*)')/g にする（引用符の無い値の枝を消す）。\n2. node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\" を流す。fail 0 になる。\n3. lintFile('src/index.html', '// @ts-check\\n<a href=/&#9;/evil.example>x</a>\\n') が [] になる。\n4. ファイルを元に戻す（node mutprobe.mjs mp1.json の X31・X32 と同じ）。",
      "suggestion": "src の .html と dist の HTML の部分の C の落ちる入力に、<a href=/&#9;/evil.example> と <a href='/&#9;/evil.example'> を足す。"
    },
    {
      "id": "BREAK-05",
      "severity": "medium",
      "title": "B の「<script>・<style> の中身は文字参照を戻さない」を確かめるテストが無い。AC の通る入力 dist の <style> の &:hover は、戻しても戻さなくても通るので区別しない",
      "where": "tools/check_external.mjs 357〜360 行（script・style の中身を空白にする所）、test/tools/check_dist_nets.test.js 94〜102 行、T1_spec AC-T1a-17 の B の通る入力（リードQA の m-18）",
      "evidence": "script・style の中身を空白にする処理を外し（open + inner + close にした）、595 件を流した。\n- SURVIVED（m_full.log の X18）。\n- 外した道具では、次の通るべき入力が LINT-01 の誤りになる（誤検知の側。mutprobe）。\n  - <style>a::after { content: \"&frasl;\"; }</style> → 一覧の外の名前の文字参照\n  - src の .html の <script>const a = '&#47;&#47;x';</script> → プロトコル省略の外部 URL //x\n- 今の道具では、どちらも通る。\n- &:hover が区別しない理由: \"&\" の直後が英字でないので、名前の参照の字面（& ＋英字＋…＋;）に当たらない。",
      "repro": "1. BREAK\\repo の tools/check_external.mjs 359 行の open + blank(inner) + close を open + inner + close にする。\n2. node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\" を流す。fail 0 になる。\n3. lintFile('src/index.html', '// @ts-check\\n<style>a::after { content: \"&frasl;\"; }</style>\\n') が LINT-01 を 1 件出す（今の道具では []）。\n4. ファイルを元に戻す（node mutprobe.mjs mp1.json の X18）。",
      "suggestion": "仕様の直し（AC-T1a-17 の B の通る入力の差し替え）とテストの追加。\n- 通る入力に、次を足す。\n  - dist と src の .html の <style> の中の &frasl; と &sol;&sol;x\n  - src の .html の <script> の中の '&#47;&#47;x'\n- &:hover は残してよい（区別しない入力だと注を付ける）。"
    },
    {
      "id": "BREAK-06",
      "severity": "medium",
      "title": "【仕様の穴（specIssue）】I は .constructor の 2 段と添字のキーだけを見るので、関数の値の 1 段の .constructor( で Function に届く形が通る（純粋な層の決定性の網を抜ける）",
      "where": "tools/check.mjs 238 行（EVAL_FORBIDDEN の I の行）・351〜353 行（添字の constructor）、tools/check_lex.mjs 142〜147 行（\"}\" の後の \"[\" は添字ではない）、T1_spec §1.1 の I",
      "evidence": "src/core/x.js として lintFile を流した（probe1.mjs と追加の probe）。\n- 通る:\n  - export const r = Math.floor.constructor('return Math.random()')();\n  - [].map.constructor('return Date.now()')();\n  - (() => {}).constructor('return 1')();（src/app/x.js として）\n  - function () {}['constructor']('return 1')（src/ui/x.js として。\"}\" の後の \"[\" は添字の定義の外）\n- 落ちる（LINT-10・添字のキー 'constructor'）: Math.floor['constructor']('return Math.random()')()\n- 同じ意味の点の形と添字の形で、結論が違う。\n- tsconfig.core.json を extends で継いだ一時の設定の tsc も、上の 3 行を誤りにしない（BREAK\\tsc_probe\\run.mjs。誤りは import.meta.url の TS2339 だけ）。\n仕分け:\n- 実行時の後ろ盾が無いもの: 決定性の網。純粋な層を動かす Node のシミュには CSP が無い（線の ①）。ブラウザでは CSP が止める。\n- T1c-1 のコード（src/platform・src/app の DOM）には直に効かない。\n- 既知の見逃しにあるのは「変数を経由する constructor」だけで、ここに挙げた形は変数を経由しない。",
      "repro": "1. BREAK\\repo で、次を流す。\n   node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/core/x.js', \\\"// @ts-check\\nexport const r = Math.floor.constructor('return Math.random()')();\\n\\\"), lintFile('src/core/x.js', \\\"// @ts-check\\nexport const r = Math.floor['constructor']('return Math.random()')();\\n\\\"))\"\n   1 つ目は []、2 つ目は LINT-10 が 1 件になる。\n2. tsc は、BREAK\\tsc_probe\\run.mjs fx_ctor.js で確かめられる。",
      "suggestion": "仕様の直し（行き先はテックリードが決める。T1c-1 には直に効かないので、T2a の前か既知の見逃し）。\n案: 純粋な層（と src の LINT-10）で、.constructor の直後の \"(\"（呼ぶ形）を誤りにする。if (o.constructor === Object) の比べは、呼ばないので通る。\n既知の見逃しにするなら、一覧にこの形を書き足す。"
    },
    {
      "id": "BREAK-07",
      "severity": "medium",
      "title": "G の添字のキーの一覧（Intl・globalThis・self・global・Segmenter）、E の複合代入（+=・||= など）、C のタグ付きの戻した値は、外してもテストが落ちない",
      "where": "tools/check_graph.mjs 116・118 行（PURE_KEY_FORBIDDEN・PURE_KEY_TEXT_ONLY）、tools/check_external.mjs 382 行（ASSIGN_OP）・277 行（C の values）、test/tools/check_nets.test.js 184〜205 行・242〜258 行",
      "evidence": "1 つずつ外して、595 件を流した。\n- G08〜G11 は SURVIVED。外した道具では、src/core/x.js の o['Intl']・o['globalThis']・o['self']・o['global']・I['Segmenter'] が通るようになる（mutprobe）。\n- X40（ASSIGN_OP を \"=\" だけにする）は SURVIVED。外した道具では、src/app/x.js の a.host += 'x' と a['port'] ||= p が通るようになる。T1_spec の E は「代入（=・+= など）」と、+= を名指ししている。\n- X03（C のタグ付きの戻した値を外す）は SURVIVED。外した道具では、id`\\x2f\\t\\x2fevil.example` が通るようになる。書いたとおりの形にも A の形にも \"//\" が並ばず、C の戻した値だけが拾う入力。\n- 今の道具では、どれも落ちる。",
      "repro": "1. BREAK\\repo の tools/check_graph.mjs 116 行の Intl| を消す。\n2. node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\" を流す。fail 0 になる。\n3. lintFile('src/core/x.js', \"// @ts-check\\nconst I = o['Intl'];\\n\") が [] になる。\n4. ファイルを元に戻す。\n5. ほかも同じに確かめられる（node mutprobe.mjs mp1.json の G08・G11・X40・X03、MUT_REPO=repo_nogit node mutprobe2.mjs mp2.json の G09・G10）。",
      "suggestion": "次の入力を、期待を手で書いて足す。\n- G の落ちる入力: キーの残り 5 つ\n- E の落ちる入力: a.host += 'x' と a['port'] ||= p\n- C の落ちる入力: タグ付きのエスケープの TAB の id`\\x2f\\t\\x2fevil.example`"
    },
    {
      "id": "BREAK-08",
      "severity": "low",
      "title": "① の移動で、SCHEMELESS_HOST の ￿（6 文字のエスケープ）が U+FFFF の生の文字（非文字）に化けた（振る舞いは同じだが、移しただけになっていない）",
      "where": "tools/check_external.mjs 110 行（stage1 の写しの 105 行も同じ）",
      "evidence": "grep -n u0080 tools/check_external.mjs | od -c の結果、範囲の終わりが ￿ の文字列ではなく、バイト 357 277 277（EF BF BF = U+FFFF）だった。2 か所ある。\n- HEAD の tools/check_dist.mjs には生の U+FFFF が 0 件で、￿ と書いてある。\n- 開発者の dev\\oddchars.mjs の検出の一覧に 0xFFFF が無く、見逃した。\n- 振る舞い: 正規表現の範囲としては同じ。HEAD と stage1 の lintFile 770 組・dist 10,788 組の差分は 0（BREAK\\repo\\_cmp\\diff1.mjs）。\n- 見えない非文字は、エディタ・整形・変換で落ちたり U+FFFD に置き換わったりしうる。消えると [\\w%\\u0080--] の範囲の誤り（Range out of order）になる。",
      "repro": "cd C:\\dev\\g_boxing && grep -c $'\\xef\\xbf\\xbf' tools/check_external.mjs で 1（1 行に 2 か所）。git show HEAD:tools/check_dist.mjs | grep -c $'\\xef\\xbf\\xbf' で 0。",
      "suggestion": "￿ のエスケープ（String.raw の中の 6 文字）に戻す。check の道具とテストのファイルに U+FFFE・U+FFFF が無いことを確かめる（oddchars の一覧に足す）。"
    },
    {
      "id": "BREAK-09",
      "severity": "low",
      "title": "【仕様の穴（specIssue）】E は演算子の代入だけを見るので、分割代入と for-of の代入で .host を書き換える形が通る",
      "where": "tools/check_external.mjs 394〜408 行（urlPartAssignments）、T1_spec §1.1 の E",
      "evidence": "src/app/x.js として lintFile を流すと、次がどれも通る（probe1.mjs）。\n- [a.host] = [h];\n- ({ h: a.host } = o);\n- for (a.host of hs) {}\n- [a['host']] = [h];\n仕分け:\n- 実行時の後ろ盾が無いもの: CSP が止めない画面の遷移（a 要素の URL の部品の書き換え）。\n- T1c-1 の DOM のコードに直に効きうる。\n- 既知の見逃しに「Object.assign などで URL の部品を書き換える形」がある。分割代入がこの「など」に入るかは読み方しだい。入ると読むなら、指摘にしない。",
      "repro": "BREAK\\repo で node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/app/x.js', '// @ts-check\\n[a.host] = [h];\\n'))\" が [] になる（a.host = h; なら LINT-01 が 1 件）。",
      "suggestion": "仕様の直し（行き先はテックリード）。\n- 既知の見逃しの一覧に「分割代入・for-of の代入」と書き足す。\n- または E の形に「.host などの直後の ]・}・, と、for (… of の左辺」を足す。"
    },
    {
      "id": "BREAK-10",
      "severity": "low",
      "title": "【仕様の穴（specIssue）】G は、括弧で囲んだキーと Reflect.get の文字列のキーで禁止の名前を引く形を見ない",
      "where": "tools/check_lex.mjs 435〜447 行（subscriptKeys。キーは \"[\" の直後の文字列だけ）、tools/check_graph.mjs 116〜131 行、T1_spec §1.1 の「添字」の定義",
      "evidence": "src/core/x.js として lintFile を流すと、次の 2 つが通る（probe1.mjs）。\n- s[('localeCompare')]('a');\n- Reflect.get(s, 'localeCompare');\n比べると、s['localeCompare']('a'); は LINT-08 で落ちる。\n仕分け:\n- 実行時の後ろ盾が無いもの: 決定性の網（Node のシミュには CSP が無い）。\n- T1c-1 の DOM のコードには直に効かない。\n- 既知の見逃しにあるのは「文字列の連結・変数に入れたキー」で、括弧のキーと関数の引数のキーは載っていない。",
      "repro": "BREAK\\repo で node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/core/x.js', \\\"// @ts-check\\ns[('localeCompare')]('a');\\n\\\"))\" が [] になる。",
      "suggestion": "仕様の直し（行き先はテックリード。T2a の前か既知の見逃し）。次のどちらかにする。\n- 添字のキーの読み取りで外側の括弧を外す。純粋な層では Reflect.get・Reflect.apply の文字列の引数も G の一覧に当てる。\n- 既知の見逃しの一覧に「括弧で囲んだキー・Reflect などの文字列のキー」を書く。"
    },
    {
      "id": "BREAK-11",
      "severity": "low",
      "title": "K の 2 つの判定の形（git の check-attr と .gitattributes を読む形）が、同じ .gitattributes で違う結論を出す（後ろに -text・binary の行がある場合）",
      "where": "test/tools/check_eol.test.js 26〜66 行（eolFromAttributes・eolOf）",
      "evidence": ".gitattributes の tools/**/*.js の行の後に \"tools/lib/** -text\" を足し、check_eol.test.js を流した（K03）。\n- 3 件のうち落ちたのは、.git の無いコピーの test（読む形が null になる）だけ。\n- git のある作業ツリーの test は通った。git check-attr eol は -text の後でも eol: lf を返す。git check-attr text eol -- tools/lib/a.js で text と eol が別に出る。\n- git では、-text のファイルは改行を変換しない。\nこのため、.git の有無で K の結論が変わる。git のある側が緩い。",
      "repro": "1. BREAK\\repo の .gitattributes の \"tools/**/*.js text eol=lf\" の次の行に \"tools/lib/** -text\" を足す。\n2. node --test test/tools/check_eol.test.js を流す。「リポジトリで…」は通り、「.git の無いコピー…」は落ちる。\n3. 元に戻す（BREAK\\m3.json の K03 と同じ）。",
      "suggestion": "git の形でも check-attr text eol を読み、text が unset のパスは lf と数えない（読む形とそろえる）。あるいは、2 つの形の結論が一致することをテストで確かめる。"
    }
  ],
  "checked": [
    "道具とテストの写し（BREAK\\repo。.git を含めて写し、npm ci 済み）で npm run check -- --skip=e2e は緑（① 3.1 秒、② 13.8 秒、合計 17.1 秒、exit 0）。テストは 595 件で、全部通った。",
    "① は振る舞いを変えていない。HEAD の道具と ① の直後の写し（stage1。SHA256SUMS.txt を sha256sum -c で照合して一致）を、同じ入力で比べた（BREAK\\repo\\_cmp\\diff1.mjs）。lintFile は fixture・src の全部を 7 つの仮のパスで流して 770 組、dist は fixture の各行を script の本文と body に入れ、isDev の両方で 10,788 組。差は 0。EXTERNAL_FORBIDDEN・ALLOWED_NAMESPACE_URLS も HEAD と同じ。",
    "② に後退は無い。HEAD の道具で出た当たりで、今の道具で消えたものは 0 だった（BREAK\\repo\\_cmp\\diff2.mjs）。入力は fixture・src・test/unit・test/helpers・test/tools・tools の各ファイルと、その各行（10 の仮のパス）で lintFile が 159,200 組、dist が 31,338 組。",
    "壊し試験（1 か所ずつ書き換えて、check 系 8 ファイルのテストを流す）で落ちたのは次のとおり。\n- A: A の形を外す、isCookableTemplate を常に真にする、8 進の判定を外す\n- C（JS）: C を外す、URL_STRIPPED を TAB だけにする、URL_STRIPPED から CR を外す\n- J: J を外す、schemeless を真にする、\\/ の戻しを外す、isKnown を外す\n- B: 戻した形を外す、一覧の外の名前の参照を外す、\";\" を必須にする、大文字の X を外す、2 回戻す、sol の値を変える\n- C（HTML）: C を外す、戻しを外す\n- E: 点の形を外す、添字を外す、location の除外（点）を外す、port を外す、hostname を外す、比べも数える、href を足す\n- uniqueHits を外す、dist の HTML の部分と script の本文を ② の前の形に戻す\n- D: document の添字の行・?.[・?.write を外す、document.write の行を HEAD の形に戻す、raw===value の除外を外す、eval の規則を取り違える\n- I: 点の行・?.・添字の 3 つとも外す\n- §6: LINT-10 と LINT-08 の bareKeepRegex を外す\n- H: .mjs・nocheck・expect-error を外す、どこでも・src だけにする、WeakRef を外す、Atomics を外す\n- N: config を外す、data を外す\n- F: testImportHits を外す、testHelpers の層を外す、isTestModule から helpers を外す、require を外す、createRequire を外す、メンバーの .require を数える、helpers に src/ui を許す、helpers の node: を許さない、グラフの入口から helpers を外す\n- G: キーの判定を外す、キーの Math を外す、random を足す、exp を足す、text.js でも normalize のキーにする、語の normalize を HEAD の形に戻す\n- 添字の定義（L01〜L05）、literalValues、tsDirectives、bareKeepRegex",
    "H の tsc の網は、tsconfig.core.json を書き換えると落ちる。落ちたのは lib に DOM を足す、types を外す、types に node を足す、include から config を外す、exclude に core/text.js を足す、include に ui を足す、noLib、allowJs を偽にする、の 8 つ。\ncheckJs を偽にする、strict を偽にする、typeRoots を足す、の 3 つは落ちないが、網の穴ではない（同じ働きの書き換え）。fixture と src の全部の先頭に // @ts-check があり（LINT-14 が強いる）、名前が見つからない誤りは strict によらないため。",
    "H の ②（tsc --listFilesOnly と isPureModule の集合の一致）は、今の src に ui・platform・*.calc.js のファイルが無いので、その部分は空の比べになる。isPureModule に ui や platform を足す、*.calc.js を外す、の書き換えは check_tsc.test.js だけでは落ちない。check_graph.test.js の ③（代表のパスの isPureModule）が受け持つ（G01・G02 の書き換えは ③ で落ちた）。",
    "K: .git の無いコピー（BREAK\\repo_nogit。AC-T1a-13 の場面）で check_eol.test.js を流すと、読む形（file）で 3 件とも通り、省略にならない。git check-attr は status 128 で、読む形に切り替わる。\n.gitattributes から tools/** の 2 行を消すと、.git のある写しでも無い写しでも、3 件とも落ちる。\nGIT_CEILING_DIRECTORIES を付けても、git のある写しでは git の形（status 0）で動く。",
    "AC-T1a-17 の落ちる入力と通る入力は、A〜K・N・§6 の全部がテストにある（check_nets・check_dist_nets・check_tsc・check_eol・check_graph・check.test.js・build.check.test.js と照合した）。BREAK-02〜05・07 は、AC の入力が足りないのではない。仕様で決めた一覧や形の一部が、テストで固定されていないという指摘。",
    "今の道具で落ちることを確かめた形（probe1.mjs）:\n- document?.writeln・コメントをはさんだ document ?. write・globalThis.document.write・window.document?.write\n- o['constructor']?.['constructor']・o.constructor['constructor']・o[`constructor`]・改行をはさんだ constructor.constructor\n- toLocale の各名前とキー\n- /* @ts-expect-error */・//@ts-nocheck・/// @ts-expect-error・/** @ts-nocheck */\n- id`\\u{2f}\\u{2f}evil.example`\n- 正規表現の /https\\:\\/\\/…/・/new Worker\\(/・/import\\(/",
    "id`\\x2f\\x2fevil.example\\xZZ` が通るのは正しい（穴ではない）。戻せない字句のある部分では、タグの関数が受け取る戻した値は undefined、raw は書いたとおりの文字なので、どちらにも \"//evil.example\" が無い。",
    "純粋な層の import.meta.url は、tsc（core の設定）が TS2339 で止める（BREAK\\tsc_probe）。",
    "dist の SHA-256: 写しで SOURCE_DATE_EPOCH=86400 node tools/build.mjs --out ..\\dist_break を流すと、89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 で、開発者の申告と同じ。",
    "LINT-11: 道具とテストのどのファイルも 600 行以下で、警告は 0 件（写しの npm run check）。",
    "AC-T1a-16 ④: 開発者の差分（stage1_evidence\\ac16_4_comment_diff.txt）と b2fdb77 の tools/check_dist.mjs を見比べた。違うのは申告した (a) ヘッダ、(b) meta refresh の行、(c) SCHEMELESS_HOST の 3 つで、mask と LINT-02 の説明は同じ。",
    "壊し試験のたびに書き換えたファイルを元に戻し、最後に写しの tools/check*.mjs・tsconfig.core.json・.gitattributes が C:\\dev\\g_boxing と同じことを cmp で確かめた。"
  ],
  "notChecked": [
    "E2E は回していない（観点の指示どおり）。",
    "AC-T1a-16 ② の名前の一覧（559 件）を stage1 の写しから作り直して比べることはしていない。stage1 の SHA256SUMS.txt の照合と、① の振る舞いの差分（0）だけを確かめた。",
    "AC-T1a-16 ④ の (c)（b2fdb77 と違う SCHEMELESS_HOST の説明）を、受け入れてよいかの判定はしていない。確認役とテックリードの判断に残す。",
    "LINT-07 の import グラフ（lintImportGraph）は、HEAD と今の道具を多くの入力で比べてはいない。test/helpers の行の壊し試験（G16〜G23）だけ。",
    "T1a-4 の前の dist の SHA-256 は、HEAD の道具で作り直していない（tools/build.mjs と src は変わっていないので、今の値だけを確かめた）。",
    "開示: C:\\dev\\g_boxing で、読むだけの git check-attr eol -- tools/x.js tools/lib/a.mjs tools/lib/a.js を 1 回流した。許された git のコマンドの一覧（status・diff・log・show・ls-files・rev-parse）に無いコマンド。ほかの git は status・diff・log・show だけ。",
    "作業用の物はすべて C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-4\\BREAK の下に置いた。\n- repo: 写し。中に _cmp も作った。\n- repo_nogit: .git の無い写し。\n- mut.mjs・mutprobe.mjs・mutprobe2.mjs、m1〜m5・m_full・mp1・mp2 の json と結果のログ、tsc_probe・tsc_probe2、dist_break など。\nnode_modules は、それぞれの写しの中で npm ci したもの。ジャンクションは作っていない。消してもいない。"
  ]
}
```
