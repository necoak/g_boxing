# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a4f86dbfa5d453c80
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T09:09:29.898Z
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
      "reason": "再現した。作業ツリーのコピー（impl_T1a-3/AC_verify/repo）で M1（calc の一般化を ui・platform だけに戻す）と M1b（app の calc だけを app の行に戻す）を当てても、check・check_lex・check_graph・build.check の 4 本のテスト（195 件）は全部通る。HEAD（check.mjs）と今（check_graph.mjs）の isImportAllowed を比べると、次の組がどれも true から false に変わった: app/x.calc.js→platform/kv.js・ui/a.js、match/x.calc.js→match/a.js、portrait/x.calc.js→portrait/face.js、audio/x.calc.js→platform/a.js。直し自体は効いている。しかし MATRIX と graph_calc が押さえているのは ui と platform の calc だけで、guidelines §7.5 の壊し試験でいう「不足」に当たる。DEF-004 のいちばん大きな所（app の calc が src/** を全部許していた所）が戻っても落ちないので、medium のまま。注: match・portrait の calc から、同じ層の calc でないファイルを拒むのは、guidelines §5.2 の「同じ層は、同じフォルダの層の *.calc.js」の文どおり。ただし MATRIX にその組を足すと、この読み方をテストで固めることになる。その列は、テックリードが確かめてから足す。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。M2（正規表現から global を外す）を当てても 195 件が全部通り、fixtures にも識別子 global の入力が無い。今の実装は `const g = global;` と `global['Math']['random']()` を LINT-08 で落とし、`a.global` と `b?.global` は通す（HEAD はどれも通す）ので、振る舞いは正しい。重大度を low に下げた理由は 3 つ: AC-T1a-15 の表の落ちる入力は globalThis と self の形だけで、表は満たしている。global はブラウザに無く、実行すると ReferenceError になる。tsconfig.core.json（types []）の tsc でも TS2304 で落ちる。ただし、壊し試験で残るテストの穴なので、入力を 1 行足す価値はある。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。調べると、指摘の入力の一部は仕様の穴ではなく、T1a-3 ② での回帰だった。分けて扱う。(1) 開発者が直す分（回帰）: check_graph.mjs:99 の `(?<![\\w$.])(Math|Date|Intl)` は、直前が「.」の Math・Date・Intl を数えない。`a.Math.random()`・`top.Math.random()`・`top?.Math.random()`・`top.Date.now()`・`a.Math.exp(1)`・`a.Intl.Collator` は、HEAD では LINT-08 で落ち、今は通る（AC_verify/tools/probe.mjs、in_lint08b.txt）。T1_spec §1.4 と guidelines §5.2 は今も Math.random・Date.now・超越関数・Intl. を禁止しているので、仕様どおりに直せる（プロパティの位置の .Math.<許す 18 個の外>・.Date・.Intl も当てるなど）。直したら、落ちる入力にも足す。この作業で締めるはずの網が HEAD より狭くなったので medium。(2) テックリードに回す分（仕様の穴）: `top['Math']['random']()`（HEAD でも今でも通る）、parent・frames、crypto.getRandomValues・process.hrtime・setTimeout は、仕様が禁止の名前に挙げていない。tsconfig.core.json の tsc は top・crypto・process を TS2304・TS2591 で落とす。しかし直前に `// @ts-expect-error <理由>` を置くと tsc は通り、lintFile も 0 件（LINT-08・14 なし）になることを確かめた。こちらは、理由を書いて tsc をわざと黙らせる書き方が要るので low 相当。"
    },
    {
      "id": "AC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。ソースの `const t = (s) => s.raw[0] + s[0]; … t`\\x2f\\x2fevil.example`` と `tag`\\x5c\\x5cevil.example`` は、LINT-01 に当たらない（HEAD も同じ）。dist の script に入れても通る（AC_verify/tools/dprobe.mjs）。ac15_runtime_good.js:7 と check.test.js:175 が、これを通る入力として固定している。仕様（T1_spec §1.1 の T1a-3 ②、guidelines N2 ③）は「String.raw などのタグ付きのテンプレートは書いたとおりに数える」と決めており、開発者は仕様どおりに作った。ところが仕様の理由「ほかのタグは確かめられないので安全の側に倒す」は、\\xHH・\\uHHHH の形では成り立たない（タグ関数は戻した後の文字列 s[0] を受け取る）。開発者が仕様どおりに作っても直らないので、仕様の穴。low に下げた理由: 自前のタグ関数と、/ や \\ をエスケープで書く形の両方がそろわないと起きず、うっかりでは書きにくい。CSP（connect-src 'none'・img-src data: blob:）と、location・open( を見るほかの行も残る。"
    },
    {
      "id": "AC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。dist の script に `const re = /https:\\/\\/evil.example/;` を入れると、HEAD は LINT-01 で落ち（外部 URL がある）、今は通る。ソースの同じ入力も、HEAD では落ち、今は通る。ただし guidelines N2 ③ は、正規表現のリテラルを src と dist の両方で既知の見逃しにしているので、仕様どおり。dist の網を T1a-3 の前より狭めてよいかは、開発者の質問 3 へのテックリードの判断になる。"
    },
    {
      "id": "AC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。次の 4 つは HEAD でも今でも LINT-01 に当たらない: src/index.html の `&#x2f;&#x2f;evil.example`・`&#92;&#92;`・`&bsol;&bsol;` と、src/styles/a.css の `url(\"\\5c\\5c evil.example/x.png\")`。dist の HTML の部分に入れた `&#x2f;&#x2f;evil.example` も、両方で通る。仕様は HTML と CSS の本文を書いたとおりの文字で数えると決めているので、開発者が直すものではない。CSP の img-src data: blob: が止めるので low。"
    },
    {
      "id": "AC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（AC_verify/tools/pathprobe.mjs）。区切りが \\ のパスを渡すと、isLintTarget（src\\core\\x.js・tools\\lib\\a.mjs・tools\\x.js）は false、lintFile('src\\core\\x.js', 'Math.random()') は []、isPureModule は false、layerOf は unknown になる。HEAD でも同じで、T1a-3 の前からある。実際の呼び出し元の listLintTargets は win32 でも '/' でつなぎ、出てくる 66 件は、git ls-files から計算した一覧と完全に一致した（Windows の範囲の判定は正しい）。実害は無いので、黙って緑にならないようにする固め（SPEC-06 の考え方）として low。"
    },
    {
      "id": "AC-08",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。作業ツリーと同じ .gitattributes を持つコピーで git check-attr を見ると、tools/x.js・tools/lib/a.mjs・tools/lib/a.js は text・eol とも unspecified。今回の新しいファイル（check_lex.mjs・check_graph.mjs、test の 2 本、ac15_*、graph_calc/**）は text が set・eol が lf で、作業ツリーの CR も 0 バイトだった。仕様は「tools/ の下に新しいフォルダを足すときに行を足す」なので、今は違反ではない。.gitattributes は開発者に許されたパスの外でもある。LINT_SCOPE と範囲をそろえるかは仕様の判断。lintFile は CRLF を LF に直してから見るので、害は小さい。"
    },
    {
      "id": "AC-09",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。M23（text.js の例外を名前の終わりで見る）、M24（.boot.test.js で終わる名前を全部例外にする）、M26（REGEX_AFTER_WORDS から await を外す）は、どれを当てても 195 件が全部通る。今の振る舞いは正しい: src/core/context.js の Intl.Segmenter と src/match/text.js の normalize は LINT-08 で落ち、`return await `\\x5c\\x5cevil.example`` は LINT-01 で落ちる（HEAD では通っていた）。AC-T1a-15 の表の入力は満たしているが、例外が完全一致であることと、await の後のテンプレートの見分けを確かめるテストが無い。guidelines §7.5 の壊し試験でいう「不足」なので low。"
    },
    {
      "id": "AC-10",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。T1_spec の 56 行目（AC-T1a-04）は「規則ごとのテストが test/tools/check.test.js にある」のまま。一方、同じ仕様の T1a-3 ①（31 行目）は、テストを check_lex.test.js・check_graph.test.js に分けるよう指示している。仕様の中で食い違っている。規則ごとの落ちる入力と通る入力のテストは、3 本のファイルに分かれてそろっている。"
    },
    {
      "id": "AC-11",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。tools/check_dist.mjs は 600 行（HEAD も 600 行）、test/tools/gate.test.js も 600 行。LINT-11 は 600 行を超えたときだけ警告するので（MAX_FILE_LINES=600、lineCount > 600）、node tools/check.mjs は LINT-11 合格で、AC-T1a-14 ① は満たしている。git diff で、② で足したコード（SEC-05 の行・SCRIPT_RE・checkExternal）の分だけ、ヘッダと EXTERNAL_FORBIDDEN・SCHEMELESS_HOST・base64 のコメントを縮めたことを確かめた（意味は残っている）。欠陥ではなく、T1c-1 の前に check_dist.mjs を分けるかどうかの計画の判断なので、テックリードに回す。参考: dist の SHA-256（SOURCE_DATE_EPOCH=86400）は、HEAD と作業ツリーで同じ（89ce876f…）。"
    },
    {
      "id": "AC-12",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。test/tools/build.check.test.js の 208 行目と 225 行目に、生の U+200B がある（HEAD でも 187 行目と 204 行目にある。T1a-3 の前から）。生の U+FEFF は、tools と test/tools に 1 つも残っていない（指示の 2 か所は直っている）。指示されたのは U+FEFF の 2 か所だけ。ただ build.check.test.js は許されたパスで、② でも触っているので、ついでに ​ のエスケープに直せる。振る舞いは変わらないので low。"
    }
  ]
}
```
