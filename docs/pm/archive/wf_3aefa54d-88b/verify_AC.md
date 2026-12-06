# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_3aefa54d-88b / agent-afb097fc57a95cbc5
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T18:12:30.696Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "AC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。作業ツリーの写し（AC_verify\\mut）で、一覧を 1 つずつ壊して node --test \"test/tools/**/*.test.js\" を流した。3 回とも # pass 418 / # fail 0 で、毎回 orig から戻して cmp で一致を確かめた。壊し方は次の 3 つ。① API_NAME_RULES から Function を外す。② HTML_NAMED_REFERENCES の colon を ';' にする。③ PURE_KEY_FORBIDDEN を Math|Date|localeCompare と toLocale だけにし、PURE_KEY_TEXT_ONLY を normalize だけにする。壊すと網が実際に弱くなることも確かめた。壊した写しでは、次の 4 つが当たりから [] に変わった。src/ui の const k = 'Function';、src/index.html の <a href=\"https&colon;evil.example\">、src/core の g['Intl']、I['Segmenter']。壊していない作業ツリーでは、次のものが全部当たる: D の 11 個（エスケープの形を含む）、&colon;・&bsol;・&Tab;・&NewLine;・&period;、キーの Intl・globalThis・self・global・Segmenter。なので網そのものは正しい。このうち Function・'out\\x65rHTML'・&bsol;・キーの Intl などは HEAD では [] で、T1a-4 で足した網なのに、どのテストも固定していない。AC-T1a-17 に字のとおり書いてある入力は満たしている。ただ、guidelines §7.5 の抜き取りの壊し試験は「落ちなければ不足」と決めている。開発者は、手で書いた表のテストを許されたパス（test/tools/check_nets.test.js など）に足せば直せるので、仕様の穴ではない。重大度は medium のままでよい（§7.5 では DoD の不足になる）。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現できた。src/core/x.js として lintFile に当てると、次の 3 つは HEAD でも作業ツリーでも [] だった。Math.floor.constructor('return Math.random()')()、(() => 0).constructor('return Date.now()')()、parseInt.constructor('return 1')()。src/config/x.js の Number.constructor('return Date.now()')() も同じく [] だった。比べのため: ({}).constructor.constructor は、作業ツリーでは LINT-10 に当たる。tsc も通る。本物の tsconfig.core.json を extends で継ぎ、include: [] と files だけを書いた一時の設定で、exit=0 だった。Node で読み込むと、a は 0.708…（乱数）、b は Date.now の値になった。既知の見逃しの一覧にあるのは「変数を経由する constructor」だけで、この形は変数を経由しないので載っていない。仕様の I は .constructor.constructor とキーの 'constructor' しか決めていないので、開発者が仕様どおりに作っても塞がらない（仕様の穴）。HEAD と同じなので後退ではない。種類: 実行時の後ろ盾が無いもの（決定性。Node のシミュとテストには CSP が無い。ブラウザでは CSP〔unsafe-eval が無い〕が止める）。T1c-1 のコード〔src/platform・src/app の DOM〕には直には効かない（純粋な層〔core・match・portrait・calc・config・data〕の網の穴）。LINT-08・LINT-10・tsc のどれも止めず、決定性の網を丸ごと抜けるので、medium は妥当。わざと書かないと出ない形なので、high ではない。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。src/ui/x.js として当てると、次の 3 つは HEAD でも作業ツリーでも [] だった。(document).write(s)、window['document'].write(s)、el.ownerDocument.write(s)。比べのため: window.document.write(s) は両方で当たる。globalThis.document?.write(s) は作業ツリーで当たる（HEAD では []）。既知の見逃しは「document を変数に入れてから write を呼ぶ形」だけで、この 3 つは載っていない。仕様の D は、語の document の直後の添字と document?.write( だけを決めている（仕様の穴）。後退ではない。種類: CSP が止めない遷移（document.write で入れる HTML の meta refresh）。ただし、書き込む文字列のリテラルは LINT-01 が別に拾う（el.ownerDocument.write('<meta http-equiv=refresh …>') は LINT-01 に当たる）。抜けるのは、既知の見逃し（文字列の連結など）と重なったときだけなので、low でよい。T1c-1 のコード〔src/platform・src/app の DOM〕: 網の穴はそこにも及ぶ。ただ、T1_spec の T1c-1 の分に document.write・ownerDocument を使う所は無いので、直には効かない。"
    },
    {
      "id": "AC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。test/unit/x.test.js として当てると、次の 3 つは HEAD でも作業ツリーでも [] だった。import m from 'node:module' の後の m['createRequire'](import.meta.url)(u)、Module._load(u)、node:worker_threads の new Worker(u)。比べのため: m.createRequire(import.meta.url)(u) は、作業ツリーでは LINT-07 に当たる（HEAD では []）。仕様の F が決めているのは createRequire と require( だけ。添字の定義（m-21）を使うのは E・G・I だけで、F に文字列のキーの形は求めていない。Module._load と Worker は、仕様に出てこない。キーは文字列のリテラルで、連結でも変数でもないので、既知の見逃しの一覧にも載っていない（仕様の穴）。後退ではない。種類: 実行時の後ろ盾が無いもの（テストの網。静的な import のグラフに出ない読み込み）。T1c-1 のコード〔src/platform・src/app の DOM〕には効かない（test/unit・test/helpers の網）。"
    },
    {
      "id": "AC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。src/core/x.js として当てると、次の 3 つは HEAD でも作業ツリーでも [] だった。s[('normalize')]('NFC')、s[0, 'normalize']('NFC')、g[('Math')]。比べのため: s [ 'normalize' ]('NFC') は、作業ツリーで当たる。レビュアーの例のほかに、同じキーの定義を使う E と I も抜けた: src/app の a[('host')] = h、src/ui の o[('constructor')][('constructor')]('return 1')()（どちらも HEAD・作業ツリーとも []）。subscriptKeys（check_lex.mjs の 435〜446 行）は、「[、空白、引用符の文字列、空白、]」の並びだけをキーと読む。これは仕様の「] で閉じる文字列のリテラル」に合っている。ただし s[0, 'normalize'] は、文字列のリテラルの直後が ] なので、文によっては仕様が含むとも読める。この揺れも含めて、テックリードが範囲を決める。既知の見逃し（文字列の連結・変数に入れたキー）には載っていない。後退ではない。種類: G の形は実行時の後ろ盾が無いもの（決定性。'a'[('localeCompare')]('b') のようなロケール依存）。E の形は CSP が止めない遷移。I の形は、ブラウザでは CSP が止め、純粋な層では決定性の穴になる。T1c-1 のコード〔src/platform・src/app の DOM〕には直には効かない。わざと包まないと出ない形なので low。"
    },
    {
      "id": "AC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。src/app/x.js として当てると、次の 2 つは HEAD でも作業ツリーでも [] だった。[a.host] = [h]; と ({ h: a.hostname } = o);。レビュアーの例のほかに、for (a.host of hosts) {} も両方で [] だった。比べのため: a.host ||= h と (a).protocol = p は、作業ツリーで当たる。仕様の E は代入を演算子で決めている（=・+= など）。既知の見逃しの「Object.assign などで URL の部品を書き換える形」の「など」に、分割代入や for-of の的が入るかは、文からは決まらない。どちらにするかはテックリードが決める（仕様の揺れ）。後退ではない。種類: CSP が止めない遷移（a の URL の部品を書き換えて、外へ移す）。T1c-1 のコード〔src/platform・src/app の DOM〕: 書き出しのダウンロードで使うのは a.href だけ（E で許す）。分割代入で部品に入れる形は使わないので、直には効かない。"
    },
    {
      "id": "AC-07",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。lintFile('src/ui/x.js', \"const label = 'innerHTML を使わない';\") は、HEAD でも作業ツリーでも [LINT-09 innerHTML] だった。test/tools/check_nets.test.js の 170 行は、この 1 件を期待値として固定している。AC-T1a-17 は、この入力を「通る」に挙げている。ところが HEAD の LINT-09 の表（view.code に当てる）がすでに当たるので、通すには表を緩めるしかない。リードQA の m-26 は、表を緩めないよう求めている。開発者は m-26 の案（D の一致の規則には当たらない、と読む）に従っており、テックリードの決定はまだ無い。なので仕様の文の誤り（線の ④）。表が緩んでいないことも確かめた: setAttribute('onclick'…)・'<a onclick=…>'・'javascript:…'・'_blank' の行は、作業ツリーのテストで落ちたまま（緑）。後退ではない。T1c-1 のコード〔src/platform・src/app の DOM〕: 文の中の語に当たる誤検知の側で、網の穴ではないので、直には効かない。"
    },
    {
      "id": "AC-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。作業ツリーの tools/check_external.mjs の 110 行（stage1 の写しでは 105 行）に、U+FFFF の生の文字が 2 つある。HEAD の tools/check_dist.mjs の 158 行は、String.raw の中の ￿ のエスケープだった。ほかの tools/check*.mjs には 0 件。振る舞いは同じ。範囲の端の入力で、HEAD と stage1 の lintFile の結果は全部一致した。入力は次のとおり: JS の '//\\u0080x'・'//￿x'・'//￾x'・'//\\u007fx'、生の U+FFFF、全角のホスト、絵文字、HTML と CSS の //U+FFFF。① のほかの条件も、自分で取り直して満たしていた。npm test の名前の一覧は、HEAD と stage1 で差が空（どちらも 559 件）。dist の SHA-256 は、HEAD・stage1・作業ツリーとも 89ce876f…6d50（SOURCE_DATE_EPOCH を固定）。600 行以下で、LINT-11 は合格。それでも「移しただけ」の ① で、見えない非文字に字面が変わっている。エディタやコピーで化けたり消えたりしやすい。開発者は 2 か所を ￿ に戻せば直せるので、仕様の穴ではない。振る舞いが同じなので low。"
    },
    {
      "id": "AC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。先に stage1 を確かめた。SHA256SUMS.txt の 107 件を計算し直すと全部一致し、ファイルの集合も同じで、impl_T1a-4 の直下の SHA256SUMS.txt とも同じだった。その写しで、b2fdb77 の tools/check_dist.mjs のコメントの行と、stage1 の check_dist.mjs・check_external.mjs・check_html.mjs を合わせたものを比べた（自分で取り出した結果）。b2fdb77 にだけある行は 11 行。④ が挙げる塊に入るのは、頭の 3 行と SCHEMELESS_HOST の 3 行。頭の「葉のモジュールで、build.mjs と check.mjs が import する」は、分けた後は事実と合わない。check.mjs は check_external と check_html を import し、check_dist.mjs も両方を import しているため。SCHEMELESS_HOST の「\"/\" の後に \"\\\" が続く始まりは、引用符の直後だけ」も事実と合わない。b2fdb77 の正規表現は (?<=['\"`])\\/(?:\\\\\\\\)+ だったが、HEAD は T1a-3 ② で [\\/\\\\]{2,} に変わったため。残りの 5 行（scanExternal の説明と引数・stripHtmlComments の 1 文・@type Set）は、T1a-3 ② のコードの変更（urlText など）に合わせたもので、④ の塊の外。b2fdb77 と HEAD の両方にある行は、stage1 で 1 行も欠けていない。字のとおりに戻すと誤った説明を書くことになるので、AC-T1a-16 ④ の文に許しが要る。仕様の文の誤り（線の ④）。T1c-1 のコードには関係しない。反証役の手違い: stage1 を照合したとき、作業用のフォルダの外の C:\\Users\\necoak\\AppData\\Local\\Temp\\s1files_1396.txt と C:\\Users\\necoak\\AppData\\Local\\Temp\\s1sum_1396.txt に一時のファイルを作った（消していない）。再現の写しは impl_T1a-4\\AC_verify の下（repo・head・s1・mut）にある。ジャンクションは作っていない。"
    }
  ]
}
```

## 最後のテキスト

Filenames got prefixed by grep with multiple files; fixing with `-h`.
