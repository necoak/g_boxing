# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_3aefa54d-88b / agent-a7f769902c89e7871
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T18:34:13.910Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "BREAK-01",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。作業ツリーの写し（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-4\\BREAK_verify\\repo）で lintFile('src/ui/x.js') を流した。\n- 通る（[]）: el.ownerDocument.write(s)・el.ownerDocument.writeln(s)・el.ownerDocument[\"write\"](s)・(document).write(s)・(document)[\"write\"](s)・document.open().write(s)・Document.prototype.write.call(document, s)。src/app・src/platform としても通る。\n- 落ちる（LINT-09）: document.write(s)・globalThis.document.write(s)・window.document?.write(s)。\n- HEAD の道具（git archive で取り出した _head\\tools）でも 7 つとも通る（_v\\b01_head.log）。後退ではない。\n仕様の穴とした理由: T1_spec の D は「語の document の直後の添字」と「document?.write(」に閉じている。開発者が仕様どおりに作っても塞がらない。guidelines §4.3 D1 の既知の見逃しにあるのは「document を変数に入れてから write を呼ぶ形」だけで、ここの形は変数を経由しない。\n仕分け:\n- 実行時の後ろ盾: 無い。document.write で入れた HTML の meta refresh は、CSP が止めない遷移（線の ②）。dist の CSP に require-trusted-types-for は無いことを確かめた。\n- T1c-1 のコード（src/platform・src/app の DOM）に直に効く。ownerDocument は DOM のふつうの書き方。\n未確認: tsconfig.web.json での tsc の結果は流し直していない（判定は変わらない）。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。API_NAME_RULES から outerHTML・insertAdjacentHTML・createContextualFragment・DOMParser・setHTMLUnsafe・setHTML・postMessage・Function を 1 つずつ外し、npm test と同じ範囲（595 件）を流した。\n- 8 つとも SURVIVED（fail=0）。\n- 外した道具では、エスケープの形（el['outer\\x48TML']・w['post\\x4dessage'](s,'*')・w['Functio\\x6e'](...)・new w['DOM\\x50arser']() など）が [] になる。\n- 今の道具では、どれも LINT-09／LINT-10 で落ちる（_v\\m1.log・_v\\m1_base.log）。\n- write: 'LINT-09' を足した変異も SURVIVED。store['write'](x) は変異の前後とも通るので区別しない。store['wr\\x69te'](x) なら、変異の道具だけ LINT-09 になる。\n- 陽性の対照として、innerHTML・eval を外した変異は KILLED（_v\\m3.log）。仕組みは正しく動いている。\n仕様の穴ではない理由: guidelines §7.5 の壊し試験で落ちない変異は「不足」。テスト（check_nets.test.js）に入力を足せば、許されたパスの中で、仕様を変えずに直せる。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。HTML_NAMED_REFERENCES の bsol・colon・Tab・NewLine の値を 'x' に変えた 4 つの変異は、どれも SURVIVED（595 件で fail=0）。\n- 変えた道具では、次が [] になる。\n  - <a href=\"&bsol;&bsol;evil.example\">\n  - <a href=\"https&colon;&#x2f;&#x2f;evil.example\">\n  - <a href=\"/&Tab;/evil.example\">\n  - <a href=\"/&NewLine;/evil.example\">\n- 今の道具では、どれも LINT-01 で落ちる。\n- period・commat を外す変異も SURVIVED。こちらは一覧の外の参照の誤り（誤検知の側）になる。amp を '' にする変異も SURVIVED。\n- isBad を false にすると、<p>&#x110000;</p> で lintFile が例外（Invalid code point 1114112）を出す。それでもテストは落ちない（X19）。\n- 落ちる側の名前の参照のテストは &sol; と &frasl; だけ（check_nets・check_dist_nets を確かめた）。\n- 陽性の対照（sol を 'x'）は KILLED。\n記録: _v\\m1.log・_v\\m3.log。\n仕様の穴ではない理由: テストを足せば直せる。\n未確認: X20 は流し直していない。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。ATTRIBUTE_VALUE_RE から、引用符の無い値の枝（X31）と、単引用符の枝（X32。(?!) で殺した）を 1 つずつ外し、595 件を流した。\n- どちらも SURVIVED。\n- 外した道具では、それぞれ <a href=/&#9;/evil.example>x</a> と <a href='/&#9;/evil.example'>x</a> が [] になる。\n- 今の道具では、どちらも LINT-01（//evil.example）で落ちる（_v\\m1.log）。\n- テストにある C の HTML の入力は、二重引用符の形だけ。\nこの穴は緩む側に倒れる（a の href の遷移は CSP が止めない）。重大度は medium が妥当。テストを足せば直せるので、仕様の穴ではない。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。<script>・<style> の中身を空白にする処理を外した変異（open + inner + close）は SURVIVED（595 件で fail=0）。\n- 変異の道具では、次の通るべき入力が LINT-01 の誤りになる。\n  - <style>a::after { content: \"&frasl;\"; }</style>\n  - <script>const a = '&#47;&#47;x';</script>\n- 今の道具では、どちらも通る（_v\\m1.log・m1_base.log）。\n- AC の通る入力の &:hover は、\"&\" の直後が英字でないので参照の字面に当たらない。変異の前後で結果が同じで、区別しない。\n重大度を medium から low に下げた理由: 変異は厳しくなる側（誤検知）にしか倒れず、網が緩む形ではない。今の src と dist が合格のままのテストも、変異の下で通った。\n仕様の穴ではない理由: AC-T1a-17 の入力は最低限の一覧で、区別する通る入力をテストに足すのに仕様の変更は要らない。AC の &:hover が区別しないことは、テックリードへの注として残す。"
    },
    {
      "id": "BREAK-06",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。lintFile の結果は次のとおり。\n- 通る（[]）:\n  - src/core/x.js: Math.floor.constructor('return Math.random()')() と [].map.constructor('return Date.now()')()\n  - src/app/x.js: (() => {}).constructor('return 1')()\n  - src/ui/x.js: function () {}['constructor']('return 1')\n- 落ちる（LINT-10）: Math.floor['constructor'](...) と (function () {})['constructor'](...)。同じ意味の点の形と添字の形で結論が違う（_v\\m2.log）。\n- tsconfig.core.json を extends で継いだ一時の設定（include: []、files は _v\\fx_ctor.js だけ）で tsc を流すと、status 0（誤りなし）。\n- HEAD の道具でも全部通る（_v\\m2_head.log）。後退ではない。\n仕様の穴とした理由: 仕様の I は「.constructor の直後の .constructor」と「添字のキー 'constructor'」に閉じている。\"}\" の直後の \"[\" は、添字の定義の外。guidelines §5.2 の既知の見逃しにあるのは「変数を経由して Function に届く形」で、ここの形は変数を経由しない。\n仕分け:\n- 実行時の後ろ盾: 純粋な層では無い（決定性の網、線の ①。Node のシミュには CSP が無い）。src/app・src/ui では CSP（unsafe-eval が無い）が止める。\n- T1c-1 のコード（src/platform・src/app の DOM）には直に効かない（CSP が止める側）。\nわざと書かないと出ない形だが、Function に届けば任意のコードになり、決定性の網を全部抜ける。このため medium のままとした。"
    },
    {
      "id": "BREAK-07",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。次の変異はどれも SURVIVED（595 件で fail=0）。\n- PURE_KEY_FORBIDDEN から Intl・globalThis・self・global を 1 つずつ外す\n- PURE_KEY_TEXT_ONLY から Segmenter を外す\n- ASSIGN_OP を \"=\" だけにする（X40）\n- C のタグ付きの戻した値を外す（X03）\n変異の道具で通るようになる入力:\n- src/core/x.js の o['Intl']・o['globalThis']・o['self']・o['global']・I['Segmenter']\n- src/app/x.js の a.host += 'x' と a['port'] ||= p\n- id`\\x2f\\t\\x2fevil.example`\n今の道具では、どれも落ちる（_v\\m1.log・m1_base.log）。陽性の対照は KILLED なので、仕組みは正しく動いている。\nどれも緩む側に倒れる（決定性の網と、CSP が止めない遷移）。T1_spec の E は += を名指ししている。テストを足せば直せるので、仕様の穴ではない。"
    },
    {
      "id": "BREAK-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。\n- C:\\dev\\g_boxing\\tools\\check_external.mjs の 110 行の SCHEMELESS_HOST に、生の U+FFFF（バイト EF BF BF）が 2 か所ある（od -c で確かめた）。\n- grep -c で数えると、check_external.mjs は 1 行、ほかの tools/check*.mjs は 0。\n- HEAD の tools/check_dist.mjs は 0 件で、158 行に \\uffff と書いてある。\n- stage1 の写しの check_external.mjs にも同じ 1 行がある。① の移動で化けた。\n振る舞いは同じ（正規表現の範囲の終わりの値は同じ）。ただ「移しただけ」になっておらず、見えない非文字は整形や変換で落ちうる。重大度 low が妥当。開発者が \\uffff のエスケープに戻せば直る。\n未確認: HEAD と stage1 の lintFile 770 組・dist 10,788 組の差分 0 は、流し直していない。"
    },
    {
      "id": "BREAK-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。src/app/x.js として、次がどれも [] になる。\n- [a.host] = [h]\n- ({ h: a.host } = o)\n- for (a.host of hs) {}\n- [a['host']] = [h]\n比べとして、a.host = h は LINT-01 で落ちる（_v\\m2.log）。HEAD の道具でも通る（_v\\m2_head.log）。後退ではない。\n仕様の穴とした理由: 仕様の E は「演算子の代入（=・+= など）」に閉じていて、分割代入と for-of の左辺は書いていない。guidelines §4.1 N2 ③ の既知の見逃しは「Object.assign などで URL の部品を書き換える形」。分割代入はこの「など」に入るかが読み方しだいなので、テックリードが決める（入ると読むなら対象外）。\n仕分け:\n- 実行時の後ろ盾: 無い（CSP が止めない画面の遷移。a の URL の部品の書き換え）。\n- T1c-1 の DOM のコードに直に効きうる。ただし、ふつうには書かない形なので low とした。"
    },
    {
      "id": "BREAK-10",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。src/core/x.js として、次の 4 つが [] になる。\n- s[('localeCompare')]('a')\n- Reflect.get(s, 'localeCompare')\n- s[('normalize')]('NFC')\n- o[('Math')]\n比べとして、s['localeCompare']('a') は LINT-08 で落ちる。Reflect.get(globalThis, 'Math') も、globalThis の語で落ちる（_v\\m2.log）。HEAD でも 4 つとも通る（_v\\m2_head.log）。後退ではない。\n仕様の穴とした理由: 仕様の「添字」の定義は、キーを \"[\" の直後の文字列（\"]\" で閉じるもの）に限っている。括弧で囲んだキーと、関数の引数の文字列キーは定義の外。guidelines §5.2 の既知の見逃しは「変数に入れたキー」と「変数を経由して Function に届く形」で、この形は載っていない。\n仕分け:\n- 実行時の後ろ盾: 無い（決定性の網。Node のシミュには CSP が無い。線の ①）。\n- T1c-1 の DOM のコードには直に効かない。\nわざと書かないと出ない形なので low が妥当。"
    },
    {
      "id": "BREAK-11",
      "refuted": true,
      "specIssue": false,
      "severity": "low",
      "reason": "指摘は 2 つの主張に分かれる。前半は再現したが、後半（結論）は再現しない。\n前半（再現した）: git の形と読む形が別の答えを出す。\n- BREAK_verify\\k1 で確かめた。git 2.56 の check-attr eol は、後ろの -text・binary の行の後でも eol: lf を返す（text は unset と別に出る）。\n- 読む形（eolFromAttributes）は null を返す。\n後半（再現しない）: 「.git の有無で K の結論が変わる。git のある側が緩い」。\n- 写しの .gitattributes に tools/lib/** -text を足して check_eol.test.js を流した。git がある側では、テスト 1 は ok、テスト 2 は not ok で、fail 1。\n- GIT_DIR を無効にした側（how: 'file' を確かめた）では、テスト 1 とテスト 2 が not ok で、fail 2。\n- tools/lib/** binary でも同じ結果になった。\n- テスト 2 は、git の有無によらず、リポジトリの .gitattributes を一時フォルダに写して読む形で判定する。そのため K の網全体は、どちらの環境でも赤になる。指摘の再現の手順でも、git のある側でテスト 2 が落ちていた。\neolOf の 2 つの枝が別の答えを出すことは本当なので、テックリードが任意の小さな直しとして取ることはできる。逆の向き（-eol や下のフォルダの .gitattributes で、読む形の側が緩い）は、この指摘の範囲の外。\n.gitattributes は元に戻し、SHA が作業ツリーと一致することを確かめた。\n片付けの申告（消さずに残した。ジャンクションは作っていない）: BREAK_verify\\repo\\_v\\m1.json（バックスラッシュが崩れて JSON として読めない失敗作）、BREAK_verify\\repo\\_head（HEAD の tools を取り出したもの）、BREAK_verify\\k1（git の確かめ用の使い捨てのリポジトリ）。"
    }
  ]
}
```
