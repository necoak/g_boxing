# verify:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_3aefa54d-88b / agent-a542c76fb0bc3c9dc
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T18:20:04.927Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SEC-01",
      "refuted": false,
      "specIssue": true,
      "severity": "high",
      "reason": "再現した（作業用のコピー SEC_verify/repo）。(1) 本物の tsconfig.core.json を extends で継いだ一時の設定で確かめた。指示の無い fixture は TS2304（top・crypto・setTimeout）で exit 1。先頭に「/// <reference lib=\"dom\" />」を置くと exit 0、「/// <reference types=\"node\" />」の版（process.hrtime.bigint・crypto.randomUUID・setTimeout）も exit 0。(2) 本物の入口でも確かめた。src/core に 2 つ置いた: zz_a.js は reference の 1 行だけ、zz_b.js は指示が無く top・crypto.getRandomValues・setTimeout を使う。この状態で tsc -p tsconfig.core.json が exit 0（指示は program の全体に効く）。node tools/check.mjs も exit 0 で、当たりは 0。--listFilesOnly に lib.dom.d.ts が出る。test/tools/check_tsc.test.js は 4 件とも合格のまま（② が src の .js に絞って比べるため、見逃す）。(3) lintFile は今も HEAD も、src/core・src/config・src/ui/x.calc.js の 3 か所で当たり 0。前から通る形で、後退ではない。(4) 分け方: 実行時の後ろ盾が無いもの（決定性の網。Node のシミュには CSP が無い）。H が並べた形（@ts-expect-error・@ts-nocheck・.mjs）の外なので、仕様の穴。既知の見逃しに載っているのは「.d.ts で名前を宣言する形」だけで、.js の中の reference の指示は載っていない。high のままにする理由: 1 つのファイルの 1 行で、純粋な層の全部の tsc の網が黙って外れる。M-6 が防ごうとした失敗（lib に DOM が足される、types が効かなくなる）と同じことを、tsconfig を触らずに起こす。しかも、わざとでなくても起きうる（calc.js の JSDoc で DOM の型を使いたくて lib dom を参照する、など）。(5) T1c-1 の src/platform・src/app の DOM のコードには、直には効かない（T1c-1 がこの指示を使う予定は無い）。T1c-1 が core の include に足す globals.d.ts に reference が入ると同じことが起きるので、suggestion の --listFilesOnly の確かめ（lib.dom*・@types が無いこと）は効く。作った物: SEC_verify/tscout1/s01_*、SEC_verify/moved_s01/zz_a.js・zz_b.js（コピーから外へ移した）。"
    },
    {
      "id": "SEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "high",
      "reason": "再現した。B・C（T1a-4 の新しい網）の実装の穴で、仕様の B・C の範囲の中にある。href は本当のコメント・script・style の外にあるので、B の定義どおりに作れば塞がる。直すのは開発者（許されたパスの中で直せる）。(1) lintFile: <a title=\"<!--\" href=\"&#47;&#47;evil.example\">、<i title=\"-->\"> で閉じる版、属性値の <style>・<script>、C の形（/&#9;/）、&frasl; は、どれも当たり 0。対照の <a href=\"&#47;&#47;evil.example\"> は当たる。HEAD には B・C が無いので、この形は前も通っていた（後退ではない）。(2) 本物の入口: コピーの src/index.html に足して、check.mjs と SOURCE_DATE_EPOCH=86400 の build --check-dist を流した。A の版（<!--JS--> の後）も B の版（属性値の --> で閉じる）も、どちらも exit 0。dist にも同じ要素が入った。対照 C は両方とも LINT-01 で落ちた。(3) dist だけに入れて --check-dist --no-build を流した結果は、指摘と違う所が 1 つある。属性値の <script> の版は、ほかの誤り（script の本文を字句に分けきれない、script が 2 本）で落ちる。通るのは <!-- の版・閉じる版・<style> の版・TAB の版・&frasl; の版。(4) 指摘はブラウザで確かめていなかったので、Chromium（Playwright の DOMParser）で確かめた。5 つの形とも href は //evil.example で、https://evil.example/ に解決される。(5) high のままにする理由（追加で確かめた）: 同じ手で meta refresh も通る。src/index.html に <meta title=\"<!--\" http-equiv=\"&#114;efresh\" content=\"0;url=&#104;ttps&#58;&#47;&#47;evil.example/\"><i title=\"-->\"></i> を足した。check.mjs も build --check-dist も exit 0 だった。その dist を Chromium で開くと、dist の CSP があっても、クリックなしで https://evil.example/ へ移った（route で確かめた）。分け方: CSP が止めない遷移。T1c-1 は src/index.html を書かないので、直には効かない。参考（前からある穴）: <a title=\"<!--\" href=\"https://evil.example\"> は、HEAD でも今でも src の lint を通る。src の lint は .html に先に stripHtmlComments を当てるため。dist は書いたとおりの形の検査で落ちる。記録は SEC_verify/s02_*.log、dv_*.log、dist_s02_*、distvars/。コピーの index.html は元に戻した。"
    },
    {
      "id": "SEC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。lintFile('src/ui/x.js') で、7 つの形がどれも当たり 0: window['location'].href = u、window['location']['href'] = u、location['assign'](u)、location['replace'](u)、window['open'](u)、frames.location = u、window.frames.location = u。HEAD でも同じく 0 なので、後退ではない。対照の window.location = u は落ちる。tsc（tsconfig.web.json を継いだ設定。u は string）も 7 つとも誤り 0。分け方: CSP が止めない遷移（画面ごと外へ移る）。E は .host・.hostname・.protocol・.port の部品だけで、location・open の添字のキーと frames の受け手は A〜K・N と §6 の外にある。N2 ② の一覧（前置きの winLike と、location への代入の行）にも無い。既知の見逃しの「変数に入れたキー」は変数の形だけで、これらは文字列のリテラルのキーなので、一覧に載っていない。T1c-1 の src/platform・src/app の DOM のコードには、直には効かない（使う予定が無い）。"
    },
    {
      "id": "SEC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。lintFile('src/ui/x.js') で 5 つの形がどれも当たり 0: document.open(u, '', '')、navigation.navigate(u)、window.navigation.navigate(u)、const o = open; o(u)、Reflect.apply(open, null, [u])。HEAD でも同じく 0 なので、後退ではない。対照の const o = window.open は落ちる。tsc（web の設定）も 5 つとも誤り 0。実行時の効果も Chromium で確かめた。document.open('https://evil.example/', '', '') は、新しいウィンドウを https://evil.example/ で開いた。window.navigation.navigate('https://evil.example/nav') は、画面を https://evil.example/nav へ移した。iOS Safari の Navigation API は確かめていない。分け方: CSP が止めない遷移。仕様の穴とする理由: guidelines N2 ② は「ほかのオブジェクトの open（indexedDB.open( など）は対象外」と書いていて、document.open の 3 引数の形はその除外に入ってしまう。Navigation API の行は一覧に無い。素の open を値として使う形は、既知の見逃し（変数に入れたキー・変数を経由する constructor）のどちらにも載っていない。T1c-1 の DOM のコードには、直には効かない。"
    },
    {
      "id": "SEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。lintFile('src/ui/x.js') で 4 つの形がどれも当たり 0: (document).write(s)、el.ownerDocument.write(s)、Document.prototype.write.call(document, s)、document.open().write(s)。HEAD でも同じく 0 なので、後退ではない。対照の document?.['write'](s) は、今は落ちて HEAD では通る（D の広げた分が効いている）。tsc（web の設定。el は Element）も 4 つとも誤り 0。分け方: CSP が止めない遷移（write で入れた HTML の meta refresh。D と同じ理由）。D が広げたのは「語の document の直後の添字」と「document?.write(」の 2 つだけで、括弧・ownerDocument・Document.prototype・open() の戻り値はその外にある。既知の見逃しの「document を変数に入れてから write を呼ぶ形」は変数を経る形だけで、この 4 つは変数を経ない。write の後の meta refresh の動きは、今回は実行していない（D の前提と同じものとして扱った）。T1c-1 の DOM のコードには、直には効かない。"
    },
    {
      "id": "SEC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。lintFile('src/ui/x.js') で 3 つの形がどれも当たり 0: [a.host] = [h]、({ x: a.host } = { x: h })、for (a.host of hs) {}。対照の a.host = h は落ちる。E は T1a-4 で新しく足したもので、HEAD ではどの形も通る。後退ではない。tsc（web の設定。a は HTMLAnchorElement）も 3 つとも誤り 0。仕分けは仕様の穴にした。理由: 仕様の E は、代入を「名前の直後の演算子（=・+= など。== と === の比べは除く）」で決めている。AC-T1a-17 の落ちる入力も演算子の形だけで、分割代入と for-of の頭は書いていない。開発者が仕様どおりに作っても、この形は残る。既知の見逃しの一覧は閉じていて、「Object.assign などで URL の部品を書き換える形」は関数で書き換える形を指すので、構文の分割代入は載っていないと読んだ。テックリードは、E に足して塞ぐか、既知の見逃しに書き足すかを決める必要がある。分け方: CSP が止めない遷移（a 要素の宛先の書き換え。クリックが要る）。重大度は low に下げた: T1a-3 の SEC-10（a.host = … の形そのもの）も low だった。T1c-1 の DOM のコードには、直には効かない。"
    },
    {
      "id": "SEC-07",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。lintFile で 2 つの形がどちらも当たり 0。test/unit/x.test.js の m['createRequire'](import.meta.url) と、test/helpers/h.js の process.getBuiltinModule('node:module')['createRequire'](import.meta.url)。今の対照の import { createRequire } は LINT-07 で落ちる。F は T1a-4 で新しく足したもので、HEAD ではどれも通る（後退ではない）。本物の入口でも確かめた。コピーの test/unit と test/helpers に置くと、node tools/check.mjs（import のグラフを含む）は exit 0、tsc -p tsconfig.node.json も exit 0。置いたファイルは moved_s01 へ移した。Node 22.23.4 で動かすと、どちらの形でも隣の .mjs を require で読めた（loaded-via-require）。仕様の穴とする理由: 仕様の F は語の createRequire・require( を禁止しているだけ。添字の定義を共有するのは E・G・I で、F は入っていない。リテラルのキーは既知の見逃し（変数に入れたキー）にも載っていない。分け方: 実行時の後ろ盾が無いもの（テストの網。静的なグラフに出ない読み込み）。重大度は low に下げた: 製品には効かず、テストのコードにわざと書く形で、T1a-3 の SEC-12（createRequire そのもの）も low だった。T1c-1 の DOM のコードには、直には効かない。"
    },
    {
      "id": "SEC-08",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。lintFile('src/core/x.js') で 6 つの形がどれも当たり 0: (() => {}).constructor('…')()、(function () {}).constructor('…')()、Function.call(0, '…')()、Function.apply(0, ['…'])()、Reflect.construct(Function, ['…'])()、Function.prototype.constructor('return 1')。HEAD でも同じく 0 なので、後退ではない。対照の new Function('return 1') は LINT-10 で落ちる。tsc（core の設定）も誤り 0。Node でも実行した。どの形も、文字列の中の Math.random・Date.now を呼んで数を返した（括弧のキーの形も同じ）。この中身は LINT-08 にも tsc にも見えない。分け方は 2 つある: ブラウザでは CSP（unsafe-eval が無い）が止める。純粋な層を Node のシミュで動かすときは、何も止めない（決定性の網、実行時の後ろ盾が無い）。仕様の穴とする理由: I は .constructor.constructor とキー 'constructor' の添字だけで、これらはその外にある。既知の見逃しは「変数を経由して Function に届く形」だけで、これらは変数を経ない。T1c-1 の src/platform・src/app の DOM のコードには、直には効かない（T1c-1 の config の 2 ファイルにも使う予定は無い）。"
    },
    {
      "id": "SEC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。3 つの形が lintFile でどれも当たり 0。src/ui/x.js の a[('host')] = h、src/core/x.js の 'a'[('localeCompare')]('b')、src/core/x.js の ({})[('constructor')][('constructor')]('return 1')。HEAD でも同じく 0 なので、後退ではない。tsc（web と core の設定）も 3 つとも誤り 0。Node で動かすと、括弧のキーの constructor の形で Function に届き、Math.random を呼べた。仕様の穴とする理由: 添字の定義（m-21）は、キーの文字列を「引用符・タグの無いテンプレートで、] で閉じるもの」としていて、括弧で囲んだキーはその外にある。既知の見逃しの「変数に入れたキー」にも載っていない。分け方は形ごとに違う。E の形は CSP が止めない遷移。G の localeCompare は決定性の網（実行時の後ろ盾が無い）。I の形は、ブラウザでは CSP が止め、Node のシミュでは止めない（決定性）。わざと隠す形なので low のまま。T1c-1 の DOM のコードには、直には効かない。"
    },
    {
      "id": "SEC-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。tools/check_external.mjs の 110 行（SCHEMELESS_HOST の範囲の終わり、2 か所）は、U+FFFF の文字そのもの（非文字）になっている。HEAD の tools/check_dist.mjs と b2fdb77 の同じ式は、エスケープ（バックスラッシュ＋uffff）で書いている。stage1 の写し（impl_T1a-4/stage1/tools/check_external.mjs の 105 行）も、C:/dev/g_boxing の作業ツリーも同じ。2 つの正規表現を組み立てて、U+0000 から U+FFFF の全部で比べた。当たりの違いは 0 で、動きは同じ。AC-T1a-16 の ②③（名前の一覧・dist の SHA）は満たしたまま。④ はコメントの塊だけを比べるので、このずれは出ない。「移しただけ」のバイトのずれで、開発者が直せる（エスケープに戻す）ので、仕様の穴ではない。原因の見立て（道具の受け渡しでエスケープが文字に戻される）は、このレビューでも同じことが起きたので、たぶん正しい。私の heredoc でも、バックスラッシュ 2 つが 1 つに変わった。直すときは、書いた後のバイト（U+FFFF が 0 個か）を確かめる。"
    }
  ]
}
```
