# review:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a45a3b778218be88c
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T08:51:23.130Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SPEC-01",
      "severity": "medium",
      "title": "String.raw 以外のタグ付きテンプレートを書いたとおりに数えると、\\x2f などのエスケープを見逃す。通る入力の fixture がその見逃しを正しいものとして固めている",
      "where": "tools/check_lex.mjs:338-352（jsRuntimeView の isTagged の扱い）、test/tools/fixtures/check/ac15_runtime_good.js:7、T1_spec §1.1 ② の「String.raw などのタグ付きのテンプレートは書いたとおり（ほかのタグは…安全の側に倒す）」",
      "evidence": "C:\\dev\\g_boxing で lintFile('src/app/x.js', …) を流した結果。tag`\\x2f\\x2fevil.example` は []、tag`\\x5c\\x5cevil.example` も []。同じ文字列をタグ無しの `\\x2f\\x2fevil.example` にすると「LINT-01:プロトコル省略の外部 URL がある: //evil.example」で落ちる。dist の側も同じで、checkDistHtml に script の本文として const t = tag`\\x2f\\x2fevil.example`; を足しても LINT-01 は []（probe\\p3.mjs）。String.raw 以外のタグ関数は、解釈済みの文字列（strings[0] は実行時の //evil.example）を受け取る。仕様は書いたとおりに数えるのを「安全の側」としているが、それが安全なのは \\\\\\\\（数が増える側）のときだけで、\\xHH・\\uHHHH の形では逆に見逃す側になる。ac15_runtime_good.js:7 の const t = tag`\\x5c\\x5cevil.example`; は仕様の AC-T1a-15 の「通る」の一覧には無く、開発者が足した。テスト「LINT-01（ソース。AC-T1a-15）: 実行時に \"\\\" が 1 文字の形・\"\\e\"・タグ付きのテンプレート（書いたとおり）は当たらない」と build.check.test.js の「同じ結論」のテストは、この見逃しを正しいものとして固めている。開発者は deviations で「見分けを間違えると見逃しになる」とだけ書き、タグ付きの見逃しそのものは申告していない。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import { lintFile } from './tools/check.mjs'; const B = String.fromCharCode(92); for (const b of ['const t = tag\\`' + B + 'x2f' + B + 'x2fevil.example\\`;', 'const t = \\`' + B + 'x2f' + B + 'x2fevil.example\\`;']) console.log(b, JSON.stringify(lintFile('src/app/x.js', '// @ts-check\\n' + b + '\\n').map((f) => f.message)));\"\n期待: 1 行目は [] になり（見逃し）、2 行目は //evil.example で落ちる。dist の側は C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\SPEC\\probe で node p3.mjs を流す（../repo/dist/index.html が要る。コピーの中で SOURCE_DATE_EPOCH=86400 node tools/build.mjs）。",
      "suggestion": "仕様の直し: String.raw 以外のタグ付きテンプレートは、書いたとおりの形と実行時の形（cookJs）の両方に一覧を当て、どちらかで当たれば落とす（String.raw だけを書いたとおりの 1 形にする）。あわせて ac15_runtime_good.js:7 を落ちる入力に移し、T1_spec AC-T1a-15 の落ちる入力に tag`\\x2f\\x2fevil.example` を足す。"
    },
    {
      "id": "SPEC-02",
      "severity": "medium",
      "title": "LINT-08 の識別子の検査がスプレッドの「...」を「.」のメンバー参照と取り違え、...globalThis・...Math・...Date がすり抜ける（v1.7 の追補の文より網が狭い）",
      "where": "tools/check_graph.mjs:32-38（PURE_FORBIDDEN の (?<![\\w$.])）、tools/check_graph.mjs:99（pureGlobalHits の (?<![\\w$.])(Math|Date|Intl)）",
      "evidence": "src/core/x.js として lintFile に渡した結果。const g = ({ ...globalThis }).localStorage; は []、const m = { ...Math }; は []、const d = { ...Date }; は []、f(...self); は []、const a = [...global]; は []。比べると const g = [globalThis]; は「globalThis・self・global（文字列のキーでグローバルを引ける）」で落ちる。後読みの [\\w$.] は、「...」の 3 つめの「.」をメンバー参照の「.」とみなすので、識別子を見に行かない。T1_spec v0.9.13 と guidelines v1.7 の追補 2 は「識別子 globalThis・self・global も使わない」「識別子 Date をどの形でも使わない」「Math を値として使う形（分割代入・別名・引数など）は誤り」と書いている。...X も識別子を値として使う形なので、網が文より狭い。...window・...document（もとからある PURE_FORBIDDEN の行）も HEAD の時点から同じくすり抜ける（SPEC\\probe\\p6.mjs で HEAD も今も PASS）が、globalThis・Math・Date の行は T1a-3 で新しく作った網。ブラウザでは ({...globalThis}) が window の列挙できる属性（localStorage など）を写すので、型の検査を @ts-expect-error で外すと動く。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import { lintFile } from './tools/check.mjs'; for (const b of ['const g = ({ ...globalThis }).localStorage;', 'const m = { ...Math };', 'const d = { ...Date };', 'f(...self);', 'const g = [globalThis];']) console.log(b, JSON.stringify(lintFile('src/core/x.js', '// @ts-check\\n' + b + '\\n').map((f) => f.message)));\"\n期待: 最後の 1 行だけが LINT-08 で落ち、ほかの 4 つは []。",
      "suggestion": "後読みを「直前が「.」で、その前が「.」でない」（メンバー参照の「.」だけを除き、「...」は除かない）に直す。例: (?<![\\w$])(?<!(?<!\\.)\\.)。PURE_FORBIDDEN と pureGlobalHits の両方に当て、AC-T1a-15 の落ちる入力に { ...Math }・({ ...globalThis }).localStorage・{ ...Date } を足す（仕様にも足す）。"
    },
    {
      "id": "SPEC-03",
      "severity": "medium",
      "title": "normalize を分割代入で取る形（const { normalize } = String.prototype）は、text.js の外の core でも LINT-08 と tsc の両方を通る。開発者の questions にも挙がっていない",
      "where": "tools/check_graph.mjs:112-114（\\.\\s*normalize だけを見る）、guidelines §4.3 D3「core/text.js は core で … String.prototype.normalize を使ってよい唯一のファイル」、§5.2",
      "evidence": "src/core/x.js として lintFile に渡した結果。const { normalize } = String.prototype; export const f = (s) => normalize.call(s, 'NFC'); は []。s.normalize('NFC') は「normalize」で落ちる。tsc -p tsconfig.core.json でも、分割代入の形は型の誤りにならない（コピーの src/core/zz/probe.js で確かめた。誤りは top・parent・frames・crypto の行だけ）。開発者の questions の ① は文字列のキーの形（s['normalize']）だけで、分割代入は挙がっていない。D3 は normalize を使ってよいのは text.js だけと書いており、正規化の結果はエンジンの Unicode の版で変わりうる（決定性）。網は「.normalize」の字面より広げていないが、D3 の文より狭い。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import { lintFile } from './tools/check.mjs'; for (const b of ['const { normalize } = String.prototype; export const f = (s) => normalize.call(s, 1);', 'const { normalize: n } = \\'\\';', 'export const f = (s) => s.normalize(1);']) console.log(b, JSON.stringify(lintFile('src/core/x.js', '// @ts-check\\n' + b + '\\n').map((f) => f.message)));\"\n期待: 最後の行だけが LINT-08 の normalize で落ち、分割代入の 2 つは []。",
      "suggestion": "text.js の外では、bare の (?<![\\w$])normalize(?![\\w$]) をどの形でも誤りにする（分割代入・別名を含む。自前の関数に normalize の名前を付けられなくなるのは許す）。仕様の直し: T1_spec §1.1 ② と guidelines §5.2 の「.normalize」を「識別子 normalize（分割代入を含む）」に直し、AC-T1a-15 の落ちる入力に足す。文字列のキーの形（開発者の questions ①）とあわせて、テックリードが決める。"
    },
    {
      "id": "SPEC-04",
      "severity": "medium",
      "title": "正規表現のリテラルの中身を空白にしたので、ソースの検査でも HEAD が拾っていた https:\\/\\/… を見逃すようになった。deviations は「dist の側だけ狭くなった」と書いている",
      "where": "tools/check_lex.mjs:349（jsRuntimeView が正規表現の中身を空白にする）、tools/check.mjs:387-389、deviations の「dist の LINT-01: … dist については ② で網が少し狭くなった」",
      "evidence": "SPEC\\probe\\p4.mjs で HEAD（git archive HEAD を展開したもの）と今の lintFile('src/app/x.js') を比べた。const u = /https:\\/\\/evil.example\\/x/.source; は HEAD では「LINT-01:外部 URL がある: https:\\/\\/evil.example\\/x/.source;」、今は PASS。/wss:\\/\\/evil.example/ も HEAD は落ち、今は PASS。dist の側（p3.mjs）も、HEAD は script の中の /https:\\/\\/evil.example\\/x/ を落とし、今は []。開発者の deviations は「正規表現のリテラルの中身は、仕様の既知の見逃しのとおり、ソースでも dist の script でも見ない。② の前は dist の script の中の正規表現も…見ていたので、dist については ② で網が少し狭くなった」と書いており、ソースの側でも前は拾えていたことを書いていない。仕様の「既知の見逃し」は実行時の文字でバックスラッシュを数えるための注で、スキーム付きの URL（https:）まで外すかどうかは仕様の文からは読み切れない。",
      "repro": "cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\SPEC\\probe && node p4.mjs head && node p4.mjs repo\n（SPEC\\head は git -C C:\\dev\\g_boxing archive HEAD を展開し、node_modules を SPEC\\repo\\node_modules へのジャンクションにしたもの。無ければ作り直す）。期待: head では 1・3 行目が LINT-01 で落ち、repo では PASS になる。",
      "suggestion": "deviations を「ソースと dist の両方で狭くなった」に直す。仕様の直し（開発者の questions ③ の判断の材料）: 正規表現のリテラルの中身は、実行時の文字で数える SCHEMELESS_HOST からは外したまま、URL_WITH_SCHEME（https?:・wss?:）と EXTERNAL_FORBIDDEN の行には書いたとおりの形で当てると、HEAD の網を保てる。決めた結果を guidelines N2 ③ の注に書く。"
    },
    {
      "id": "SPEC-05",
      "severity": "medium",
      "title": "test/unit から test/helpers を経由すると、LINT-07 の test/unit の行（DOM のモジュールの禁止）と SPEC-08 の計算した import( の禁止がどちらも効かない",
      "where": "tools/check_graph.mjs:308（src/・test/unit/ 以外の from を飛ばす）、tools/check.mjs:380（computedImports を test/unit/ だけに当てる）、guidelines §5.2 の test/unit の行（test/helpers/ を許す。test/helpers の行は無い）",
      "evidence": "スクラッチの小さなプロジェクト（SPEC\\proj_helpers）を作った: test/unit/x.test.js → ../helpers/h.js、h.js は import { s } from '../../src/ui/screen.js' と export const load = (u) => import(u)。node tools/check.mjs --root proj_helpers は今の版で LINT-07 合格（exit 0）。HEAD の check.mjs でも同じく合格なので、静的な import の経路は前からある穴。計算した import( の経路は T1a-3 で作った網（SPEC-08）の目的「静的なグラフに出ない import を通さない」を、1 つ経由するだけで外せる。網は仕様の文（「test/unit で」）のとおり。",
      "repro": "P=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/SPEC/proj_helpers2; mkdir -p $P/src/app $P/src/core $P/src/ui $P/test/helpers $P/test/unit; printf '// @ts-check\\nexport const boot = 1;\\n' > $P/src/app/boot.js; printf '// @ts-check\\nexport const a = 1;\\n' > $P/src/core/a.js; printf '// @ts-check\\nexport const s = 1;\\n' > $P/src/ui/screen.js; printf \"// @ts-check\\nimport { s } from '../../src/ui/screen.js';\\nexport const load = (u) => import(u);\\nexport const S = s;\\n\" > $P/test/helpers/h.js; printf \"// @ts-check\\nimport { load, S } from '../helpers/h.js';\\nimport { a } from '../../src/core/a.js';\\nexport const x = [load, S, a];\\n\" > $P/test/unit/x.test.js; cd /c/dev/g_boxing && node tools/check.mjs --root $P; echo exit=$?\n期待: 全部合格で exit=0（test/unit/x.test.js に直接書くと LINT-07 で落ちる形が通る）。",
      "suggestion": "仕様の直し: guidelines §5.2 に test/helpers の行を足し、test/unit と同じ行（DOM のモジュール不可、node: は可）と、計算した import( の禁止を当てる。check_graph の from の対象と、check.mjs の computedImports の対象に test/helpers/ を足し、AC-T1a-15 に入力を足す。"
    },
    {
      "id": "SPEC-06",
      "severity": "low",
      "title": "*.calc.js の積の規則を match・portrait に広げた結果（match/x.calc.js → match/a.js が誤りになる）を、手書きの表もテストも押さえていない",
      "where": "tools/check_graph.mjs:169-176・222-232、test/tools/check_graph.test.js:42-59（MATRIX に src/match/x.calc.js・src/portrait/x.calc.js の行が無い）",
      "evidence": "isImportAllowed の結果。src/match/x.calc.js → src/match/a.js は false、src/match/x.js → src/match/a.js は true。src/portrait/x.calc.js → src/portrait/face.js は false、src/portrait/x.js → src/portrait/face.js は true。guidelines §5.2 の「「同じ層」は、同じフォルダの層の *.calc.js を指す」の字面には合う。ただし、もとから純粋な層である match・portrait の calc が、同じフォルダの純粋なモジュールを import できなくなる。開発者は deviations に「src/match/x.calc.js なども同じ積の規則になる（以前は match の行をそのまま使っていた）」と書いたが、MATRIX の行は ui と platform の calc だけで、この振る舞いの変化を固めるテストが無い（壊しても落ちない）。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import { isImportAllowed } from './tools/check_graph.mjs'; for (const [a, b] of [['src/match/x.calc.js','src/match/a.js'],['src/match/x.js','src/match/a.js'],['src/portrait/x.calc.js','src/portrait/face.js'],['src/portrait/x.js','src/portrait/face.js']]) console.log(a, '->', b, isImportAllowed(a, b));\"\n期待: false, true, false, true。check_graph.test.js の MATRIX には match・portrait の calc の行が無い。",
      "suggestion": "仕様の直し: match・portrait（もとから純粋な層）の *.calc.js が、同じフォルダの純粋なモジュールを import してよいかを guidelines §5.2 で決める。決めた結果を MATRIX に src/match/x.calc.js・src/portrait/x.calc.js の行として手で書く。"
    },
    {
      "id": "SPEC-07",
      "severity": "low",
      "title": "check_dist.mjs は、もとからあるドキュメントのコメントを削ってちょうど 600 行に収めた。1 行足すだけで LINT-11 の警告が出て、DEF-003（TL-03）と同じ形に戻る",
      "where": "tools/check_dist.mjs（600 行）、guidelines §5.1（400 行を超えたら分割を検討）",
      "evidence": "wc -l tools/check_dist.mjs は 600。git diff HEAD -- tools/check_dist.mjs を見ると、EXTERNAL_FORBIDDEN の SEC-03 の説明（location?.assign(・navigator?.serviceWorker・location.replace.call の例）、SCHEMELESS_HOST・maskBase64Payloads・LINT-02 の説明、ヘッダを詰めて行を減らしている（開発者の deviations にもある）。check.mjs 560、check_lex.mjs 526、build.check.test.js 570 も上限の近く。LINT-01 の網は今後もこのファイルの EXTERNAL_FORBIDDEN・checkExternal に足していく作りなので、次に網を足すと 600 を超える。",
      "repro": "cd /c/dev/g_boxing && wc -l tools/check_dist.mjs tools/check.mjs tools/check_lex.mjs test/tools/build.check.test.js && git diff HEAD -- tools/check_dist.mjs | grep '^-' | head -40",
      "suggestion": "LINT-01 の一覧と照合（EXTERNAL_FORBIDDEN・URL_WITH_SCHEME・SCHEMELESS_HOST・scanExternal・checkExternal）を tools/check_external.mjs などに分け、削った説明を戻す。今回分けないなら、テックリードの判断として deviations と DEF-003 の記録に「check_dist は余裕 0 行」と残す。"
    },
    {
      "id": "SPEC-08",
      "severity": "low",
      "title": "分け方とテストの置き場がそろっていない。LINT-08 の実装は check_graph.mjs にあるのに、テストは check.test.js に残っている。AC-T1a-04 の文も古いまま",
      "where": "tools/check_graph.mjs:22-143（PURE_FORBIDDEN・MATH_ALLOWED・pureApiHits・LINT-12 の runner の部品）、test/tools/check.test.js:212-256（LINT-08 のテスト）、T1_spec §1.1 ①「test/tools/check.test.js も同じ単位で分ける」・AC-T1a-04",
      "evidence": "仕様の ① は「依存のグラフ（layerOf・ALLOWED_IMPORTS・lintImportGraph・findCycles）は check_graph.mjs」と書いている。開発者は LINT-08 の禁止の表と Math・Date・Intl の判定、LINT-12 の runner の部品も check_graph.mjs に置いた（deviations で申告済み）。ところがテストは、LINT-08 の 5 本が check.test.js にあり、check_graph.test.js には LINT-07 だけがある。check.test.js も MATH_ALLOWED・isPureModule を check_graph.mjs から import している。AC-T1a-04 は「規則ごとのテストが test/tools/check.test.js にある」のままで、3 つのファイルに分かれたことは deviations にだけ書いてある。",
      "repro": "cd /c/dev/g_boxing && grep -n \"LINT-08\" test/tools/check.test.js test/tools/check_graph.test.js | head && grep -n \"^export\" tools/check_graph.mjs",
      "suggestion": "LINT-08（純粋な層の禁止 API）を tools/check_pure.mjs などに分けて、テストも同じ単位に置く。分けないなら、LINT-08 のテストを check_graph.test.js に移して単位をそろえる。仕様の直し: AC-T1a-04 の文を「test/tools/check*.test.js にある」に直す。"
    },
    {
      "id": "SPEC-09",
      "severity": "low",
      "title": "HTML の文字参照と CSS のエスケープで書いた // は、ソースの検査でも dist の HTML の部分でも見逃す（仕様の「書いたとおり」のとおり。HEAD からある穴）",
      "where": "tools/check.mjs:388（HTML・CSS は書いたとおり）、tools/check_dist.mjs の checkExternal（script の外は書いたとおり）、T1_spec §1.1 ②「HTML と CSS の本文は、書いたとおりの文字で数える」",
      "evidence": "lintFile('src/index.html', '<a href=\"&#47;&#47;evil.example/\">x</a>') は []、'<img src=\"&sol;&sol;evil.example/x.png\">' も []。lintFile('src/ui/x.css', '.a { background: url(\"\\2f\\2f evil.example/a.png\"); }') も []。dist の checkDistHtml に <a href=\"&#47;&#47;evil.example/\"> を足しても LINT-01 は []（p3.mjs。HEAD も同じ）。HTML は属性の値と本文の文字参照を戻し、CSS は \\2f を / に戻すので、実行時はどれも //evil.example になる。<a> の遷移は CSP では止まらない（guidelines §4.1 の「CSP が止めないもの」）。T1a-3 は JS について「実行時の文字で数える」に直したが、HTML・CSS は仕様の文のとおり書いたとおりのまま。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import { lintFile } from './tools/check.mjs'; const B = String.fromCharCode(92); console.log(JSON.stringify(lintFile('src/index.html', '<a href=\\\"&#47;&#47;evil.example/\\\">x</a>\\n'))); console.log(JSON.stringify(lintFile('src/ui/x.css', '.a { background: url(\\\"' + B + '2f' + B + '2f evil.example/a.png\\\"); }\\n')));\"\n期待: どちらも []。",
      "suggestion": "仕様の直し: HTML の部分は文字参照（&#NN;・&#xHH;・&sol;・&bsol;・&colon; など）を、CSS は \\HH のエスケープを戻した形にも一覧を当てる（書いたとおりの形との和）。今回の範囲の外にするなら、guidelines N2 ③ の既知の見逃しに書き足す。"
    },
    {
      "id": "SPEC-10",
      "severity": "low",
      "title": "新しく書いた行に、規約の 1 行 120 字を超えるものが 9 行ある",
      "where": "tools/check.mjs:389（123 字）、tools/check_lex.mjs:121（125）、test/tools/check.test.js:83（124）・165（123）・166（130）・245（123）、test/tools/check_lex.test.js:226（127）、test/tools/check_graph.test.js:133（151）、test/tools/build.check.test.js:357（121）",
      "evidence": "文字数で数えた（[...line].length > 120）。HEAD からあった行（check.mjs:451 の CONSOLE_RE、check_dist.mjs:125、check.test.js:148、check_lex.test.js:167、check_graph.test.js:125）は数に入れていない（どれも HEAD の同じ行に 120 字超えがある）。guidelines §5.3（03 §13 の規約）は 1 行 120 字。",
      "repro": "cd /c/dev/g_boxing && for f in tools/check.mjs tools/check_lex.mjs test/tools/check.test.js test/tools/check_lex.test.js test/tools/check_graph.test.js test/tools/build.check.test.js; do node -e 'const L=require(\"fs\").readFileSync(process.argv[1],\"utf8\").split(\"\\n\");L.forEach((l,i)=>{if([...l].length>120)console.log(process.argv[1]+\":\"+(i+1)+\" \"+[...l].length)})' \"$f\"; done",
      "suggestion": "テストの題と式を 2 行に分け、120 字以内にする（題は変えない。変えると名前の一覧の差が増える）。"
    },
    {
      "id": "SPEC-11",
      "severity": "low",
      "title": "使われない再 export と同じ関数の別名が残っている。手書きの表の説明も古い",
      "where": "tools/check_dist.mjs:15（export { blankHtmlComments }）、tools/check_lex.mjs:400-407（stripHtmlComments は blankHtmlComments をそのまま返すだけ）、test/tools/check_graph.test.js:38",
      "evidence": "grep の結果、blankHtmlComments を check_dist.mjs から import しているファイルは無い（build.mjs の import は BUILD_REPORT・DIST_ALLOWED_FILES・DIST_HTML・checkDist・formatFindings・sha256Base64 だけ）。deviations の「build.mjs の import は変わらない」は、もともと build.mjs が使っていないので理由になっていない。check_lex.mjs は同じ関数を 2 つの名前で export している。check_graph.test.js:38 の「render.js は表に行が無いので…仮置き（questions）」は、guidelines v1.6 §5.2 に render.js の行がある今は古い（HEAD の check.test.js:444 から移してきたままの説明）。",
      "repro": "cd /c/dev/g_boxing && grep -rn \"blankHtmlComments\\|stripHtmlComments\" tools test --include=*.mjs --include=*.js | grep -v fixtures && sed -n 36,41p test/tools/check_graph.test.js && grep -n 'src/portrait/render.js' docs/tech/guidelines.md | head -2",
      "suggestion": "check_dist.mjs の再 export を消す。stripHtmlComments と blankHtmlComments は 1 つの名前にまとめる。MATRIX の説明を「render.js の行は guidelines §5.2（v1.6）」に直す。"
    }
  ],
  "checked": [
    "範囲: git status・git diff HEAD で、変えたのは tools/check.mjs・check_dist.mjs（変更）と check_lex.mjs・check_graph.mjs（新規）、test/tools/check.test.js・build.check.test.js・build.test.js（変更）と check_lex.test.js・check_graph.test.js（新規）、test/tools/fixtures/check/**（README・lint01_bad・lint09_bad の変更と、ac15_*・graph_calc の新規）だけ。src/**・tools/build.mjs・tools/gate.mjs・package.json・package-lock.json・tsconfig*.json・.gitattributes・.gitignore は HEAD のまま。docs/handover/agents/tech-lead.md の変更は開発者のものではない（申告どおり）",
    "後のタスクの先取りが無い: src/platform・app の DOM、自己診断、buildTime、WebRTC の網は作っていない",
    "分けたファイルの名前と置き場: tools/check_lex.mjs・tools/check_graph.mjs は tools/*.mjs の直下なので、.gitattributes の tools/*.mjs eol=lf と tsconfig.node.json の include に入る",
    "import は一方向で循環が無い: check.mjs → check_dist・check_graph・check_lex・entry、check_graph → check_lex（と esbuild）、check_dist → check_lex・budget・icon、check_lex は何も import しない（葉）。check_lex・check_graph は check.mjs を import しない。build.mjs が import するのは check_dist だけ",
    "AC-T1a-14 ③: コピーで SOURCE_DATE_EPOCH=86400 node tools/build.mjs を流すと、今の版も HEAD（git archive を展開したもの）も dist/index.html の SHA-256 が 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 で同じ（開発者の申告と一致）",
    "AC-T1a-14 ①（② の後）: wc -l で check.mjs 560・check_lex.mjs 526・check_graph.mjs 356・check_dist.mjs 600・check.test.js 454・check_lex.test.js 230・check_graph.test.js 150・build.check.test.js 570・build.test.js 520。どれも 600 以下。コピーでの npm run check -- --skip=e2e で LINT-11 合格（警告 0 件）、対象 66 ファイル",
    "AC-T1a-14 ①②（① の直後）: 開発者の snap1（① の時点の tools と test/tools）を HEAD の展開に重ねて作り直した（SPEC\\after1）。node tools/check.mjs は全規則合格（LINT-11 の警告 0 件）。行数は check.mjs 512・check_lex 386・check_graph 278・check.test.js 365・check_lex.test.js 178・check_graph.test.js 137。describe > test の題（ファイル名を除く）を並べた一覧は HEAD と同じ（533 件、FAIL 0、diff は空）。① では check_dist.mjs と build.check.test.js は変えておらず、build.test.js の U+FEFF のエスケープだけを変えている",
    "② の後のテストの名前の差: HEAD との差は、題を変えた 6 本と新しく足した 19 本（533 → 552）で、開発者の申告と一致。名前の一覧の行数が 535/554 になるのは、題に改行を含むテストが 2 本あり、自作の reporter がそこで行を分けるため（件数の食い違いではない）",
    "npm run check -- --skip=e2e（コピー）: 段 ① lint 合格（ソースの LINT-01・05〜14、dist の LINT-01〜04・15）、② ユニット quick＋カバレッジ合格（tests 552・suites 65・pass 552・fail 0）、③ 省略、④ 省略。合計 18.5 秒",
    "LINT_SCOPE = ['src/**', ...tsconfig.node.json の include] と、LINT_EXCLUDES = tsconfig.node.json の exclude（node_modules を除く）。テストで両方の一致を見ている（AC-09）。isLintTarget('tools/lib/a.mjs')・('tools/x.js') は true、('tools/model_check/x.mjs') は false",
    "AC-T1a-15 の入力の一覧と fixture の突き合わせ: 仕様の落ちる入力・通る入力（LINT-01・SEC-05・LINT-08・LINT-09・LINT-07・dist の側・範囲・LINT-08 の網・text.js の両側）が、ac15_*.js・lint09_bad.js・graph_calc・check.test.js の中の入力に全部あり、期待は行番号とラベルを手で書いている（MATH_ALLOWED の 18 個も手書き）。T1b の src/core の 7 ファイル（errors・hash・math・rng・seeds・text・types）の lintFile は []",
    "DEF-004（TL-04）: isImportAllowed は *.calc.js をフォルダの層の行と純粋な層の行の積で見る。MATRIX の src/platform/x.calc.js の行と、graph_calc の誤り 2 件（platform/x.calc.js → platform/kv.js、ui/x.calc.js → platform/kv.js）と通る 3 件を確かめた",
    "SPEC-08（LINT-07 の test/unit の計算した import(）: 例外は DYNAMIC_IMPORT_ALLOWED の 1 か所（test/unit/app.boot.test.js）。test/unit の外と例外のファイルには当てない",
    "U+FEFF の直し: test/tools/build.test.js:73 と check.test.js（もとの 399 行め、今の 332 行め）は ﻿ のエスケープ。tools と test/tools（fixtures を除く）に生の U+FEFF は無い（grep -P '\\x{FEFF}' で 0 件）",
    "§9 の規約: 新しい 2 つのファイルの先頭に // @ts-check がある。export に JSDoc がある（RUNNER_FILE・RUNNER_MESSAGE は 1 つの説明を共有。軽微）。named export だけ。コメントは日本語。catch は空でない（check_dist の catch {} には処理か「意図的に無視」の説明がある）。tools の console は LINT-11 の対象外",
    "識別子の \\u エスケープ（Math.random()・Date.now()・globalThis・s.normalize・setHTMLUnsafe）は lexWord が戻すので、LINT-08・LINT-09 で落ちる",
    "LINT-01 の実行時の文字: //・\\57\\57（8 進）・\\x2f\\x2f\\x65、'ht' + 'tps://evil.example'（後ろの //evil.example）、テンプレートの http-equiv・'http\\x2dequiv'・大文字小文字の混ざった HTTP-equiv、String.raw`http-equiv` は落ちる。タグかどうかの見分けは、?:・[・{} の後・関数の } の後・if {} の後・y++ の後・void・=>・await・yield・do・in・ラベル・,・!・&&・(0, …)・else・default:・typeof・数の後ではタグ無し、async・super・new.target・.a・this の後ではタグ付きとして扱う（JS の読み方と合う）",
    "指摘にしなかったもの: top・parent・frames・crypto は LINT-08 を通るが、tsc -p tsconfig.core.json が Cannot find name で落とす（ES2022 の lib だけのため）。Math.max.apply・arr.map(Math.floor)・const sq = Math.sqrt は仕様の文で許される形。文字列の連結とテンプレートの ${} で作る URL は、仕様の既知の見逃し。Math.floor.constructor('…')() と s['normalize'] は開発者の questions にもう挙がっている",
    "LINT-07 の自分の規則: test「検査の道具とそのテストは、自分の規則に当たらない」は、道具 5 本とテスト 4 本の lintFile が [] になることを確かめている（LINT-11 の警告を期待値にしていた所は [] に変わった）"
  ],
  "notChecked": [
    "E2E（npm run check の ④）は回していない（指示どおり --skip=e2e）。開発者が申告した 60 passed は確かめていない",
    "① の直後の状態は、開発者のスクラッチの snap1 から作り直して確かめた。snap1 が本当に ① の時点のファイルかどうかは、それ以上は確かめられない（作り直した状態での名前の一覧・行数・lint は申告と一致）",
    "core.autocrlf=true の新しい clone からのビルド（AC-T1a-02）は、今回の変更の外なので回していない",
    "壊し試験で、コピーの src/core/zz/probe.js を一時的に作った。終わったあとで SPEC\\probe\\zz_moved_out_of_src に移した（消していない）。コピーの外のリポジトリには何も書いていない",
    "開発者のスクラッチにある lex_tests_add.txt・bs_probe.txt（開発者の申告）は中身を見ていない"
  ]
}
```

## 最後のテキスト

Meanwhile, the other test files.
