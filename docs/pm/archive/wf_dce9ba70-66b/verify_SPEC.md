# verify:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a24bf467354fe796e
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T09:03:54.723Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SPEC-01",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（SPEC_verify\\probe\\s1.mjs・d1.mjs）。ソースでは tag`\\x2f\\x2fevil.example`・tag`\\x5c\\x5cevil.example`・tag`//evil.example`・tag`https\\x3a//evil.example` がどれも []。タグの無い `\\x2f\\x2fevil.example` は //evil.example で落ちる。dist の script に入れた場合も []。node で ((s)=>s[0])`\\x2f\\x2fevil.example` を評価すると //evil.example になり、String.raw 以外のタグには実行時の文字が渡ることも確かめた。つまり、仕様（T1_spec §1.1 ② と guidelines N2 ③）の「ほかのタグは書いたとおりに数えれば安全の側」は、\\xHH・\\uHHHH の形では成り立たない。ただ、開発者は仕様の文どおりに作っており、ac15_runtime_good.js:7 も仕様の帰結を固めただけ。その行を落ちる入力に移すにも、仕様を直す必要がある。そのため specIssue とした。同じ見逃しは HEAD にもあり（タグ付きの 4 形は HEAD でも []）、T1a-3 が足したのはそれを固める fixture だけ。重大度は low に下げた。わざわざタグ関数と 16 進のエスケープを使う形で、文字列の連結（'/' + '/evil'）という、もっと簡単な見逃しをすでに受け入れているため。テックリードには、タグ付きを書いたとおりと実行時（cookJs）の両方で当てるかを決めてもらい、決まったら fixture の 7 行目と AC-T1a-15 を直す。開発者の deviations の文は見られなかった（未確認）。"
    },
    {
      "id": "SPEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（probe\\s2.mjs。src/core/x.js として流した）。({ ...globalThis }).localStorage・{ ...Math }・{ ...Date }・f(...self)・[...global] がどれも LINT-08 で []。[globalThis]・[Math] は落ちる。原因は後読みの (?<![\\w$.]) で、「...」の最後の「.」をメンバー参照の「.」と取り違えている。仕様（T1_spec v0.9.13 と guidelines v1.7 の追補・追補 2）は「識別子 Date をどの形でも使わない」「識別子 globalThis・self・global も使わない」「Math を値として使う形は誤り」と書いている。網が仕様の文より狭いので、文どおりに作れば直る（specIssue=false）。補足が 2 つある。① 実行時に効くのは globalThis・self・global の展開だけ。Node で確かめると ({...Math}).random と ({...Date}).now は undefined（非列挙）で、({...globalThis}).performance は object だった（fetch・crypto・navigator も写る）。② tsc -p tsconfig.core.json は ({...globalThis}).localStorage・.performance・.navigator を TS2339 で落とし、self も TS2304 で落とした。ただ /** @type {any} */ のキャストか @ts-expect-error で外せるので、静的な網は LINT-08 だけになる。...window は HEAD からある穴（HEAD でも []）。globalThis・Math・Date の行は T1a-3 が作った網なので、重大度は medium のままにした。"
    },
    {
      "id": "SPEC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（probe\\s3.mjs）。src/core/x.js として流すと、const { normalize } = String.prototype; と const { normalize: n } = ''; はどちらも []。s.normalize(…)・s.normalize?.(…)・const n = String.prototype.normalize; は落ちる。tsc -p tsconfig.core.json でも分割代入の形は型の誤りにならないことを確かめた（コピーの src/core に置いて流した。見本は probe\\zz_moved_out_of_src に移した）。ただ、仕様の網は T1_spec §1.1 ② と guidelines §5.2 で「`.normalize` は、呼ばない参照と ?. を含めて text.js だけ」と字面で決まっており、開発者はそのとおりに作っている。D3 の「String.prototype.normalize を使ってよい唯一のファイル」より狭いのは仕様の文の食い違いなので、specIssue とした（参考: localeCompare と toLocaleString は \\b で見ているので、分割代入でも落ちる。そろっていない）。分割代入でわざわざ取り出す形は普通は書かないので、重大度は low にした。"
    },
    {
      "id": "SPEC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（probe\\s4.mjs・d1.mjs で HEAD と今を比べた）。ソースでは /https:\\/\\/evil.example\\/x/.source と /wss:\\/\\/evil.example/ が、HEAD の LINT-01 では落ち、今は通る。指摘より範囲は広く、正規表現の中の /RTCPeerConnection/ や /fetch(/ も、HEAD は落とし今は通る。dist の script の中の正規表現の URL も同じく、HEAD では落ち今は []。ただ、仕様（T1_spec §1.1 ② の「正規表現のリテラル…は見ない。既知の見逃し」と guidelines N2 ③ の「静的検査の外」）が見ないことを決めているので、狭くなったのは仕様の帰結になる。HEAD の網を残すかどうかはテックリードが決める（specIssue）。開発者の側で直すのは、deviations の「dist の側だけ狭くなった」を「ソースと dist の両方」に直すことだけ。ただ、開発者の返り値（deviations の原文）は手元に見つからず、指摘の引用は確かめられていない。判定は、再現した振る舞いだけに基づく。仕様で受け入れた見逃しの中の話なので、重大度は low にした。"
    },
    {
      "id": "SPEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。SPEC_verify\\proj_helpers1 で、test/unit/x.test.js → test/helpers/h.js（src/ui/screen.js の import と、import(u)）とつなぐと、今の check.mjs は全部合格（exit 0）だった。HEAD の check.mjs でも同じく exit 0。同じ中身を test/unit に直接書いた proj_helpers2 では、LINT-07 の 2 件（計算した import( と test/unit → src/ui）で落ちる（exit 1）。guidelines §5.2 には test/helpers の行が無く、T1_spec §1.1 ② の SPEC-08 は「test/unit で」と範囲を決めている。開発者は仕様どおりなので、specIssue とした。静的な import の経路は HEAD からある穴で、計算した import( の経路は T1a-3 の網を 1 段経由するだけで外せる。どちらもテストのコードの層の話で、製品には効かないので、重大度は low にした。"
    },
    {
      "id": "SPEC-06",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（probe\\s6.mjs）。src/match/x.calc.js → src/match/a.js と src/portrait/x.calc.js → src/portrait/face.js は今は false で、HEAD は true。拡張子の無い x.js から同じ先へは、今も true。check_graph.test.js の MATRIX には、ui と platform の calc の行だけがあり、match と portrait の calc の行は無い。この振る舞いの変化を固めるテストが無いのは確か。guidelines §5.2 の「「同じ層」は、同じフォルダの層の *.calc.js を指す」は、字面どおりに読めば値が 1 つに決まり、開発者の実装と一致する。そのため、MATRIX に今の値の行を手で書くのは、仕様の「依存方向の手書きの表のテストも直す」の中で開発者ができる（specIssue=false）。もとから純粋な層である match・portrait の calc に、この読み方を当てるのが意図どおりかは、テックリードに確かめてもらう。03 と T1_spec には match・portrait の *.calc.js を作る予定が無いので、重大度は low にした。"
    },
    {
      "id": "SPEC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "事実は確かめた。tools/check_dist.mjs は 600 行で、git diff は 42 行足して 42 行削っている。EXTERNAL_FORBIDDEN の SEC-03 の例（location?.assign(・navigator?.serviceWorker・location.replace.call）や、SCHEMELESS_HOST・maskBase64Payloads・LINT-02 の説明を詰めて、行を減らしている。ただ、HEAD の check_dist.mjs もちょうど 600 行で、余裕 0 行は T1a-3 の前からある状態。T1a-3 はそれを、コメントを詰めて保った。AC-T1a-14 ① の対象（check.mjs・check_lex・check_graph と分けたテスト）と、LINT-11 の警告 0 件は満たしている。そのため、仕様に反するものではなく、保守性の懸念（guidelines §5.1 の 400 行）にとどまる。重大度は low。分けるか、記録に残すかはテックリードが決める。"
    },
    {
      "id": "SPEC-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた。LINT-08 の実装（PURE_FORBIDDEN・MATH_ALLOWED・pureApiHits・isPureModule）は check_graph.mjs にあるが、LINT-08 のテスト 5 本は check.test.js にある（212・221・226・245・250 行目）。check.test.js も check_graph.mjs から MATH_ALLOWED・isPureModule を import している。check_graph.test.js には LINT-07 だけがある。import の向きは一方向で、循環は無い（check → check_lex・check_graph・check_dist、check_graph → check_lex、check_dist → check_lex）。テストを移すかモジュールを分けるかは開発者が直せる範囲で、構成の nit にとどまる（low）。もう 1 つ、AC-T1a-04 の「test/tools/check.test.js にある」の文は、§1.1 ① の「テストも分ける」と食い違っている。これはテックリードに仕様の文の直しとして回す。"
    },
    {
      "id": "SPEC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（probe\\s9.mjs・d1.mjs）。lintFile で src/index.html の <a href=\"&#47;&#47;evil.example/\"> と <img src=\"&sol;&sol;evil.example/x.png\"> を流すとどちらも []、src/ui/x.css の url(\"\\2f\\2f evil.example/a.png\") も []。dist の HTML の部分に入れても []。HEAD でも同じく [] なので、前からある穴。T1_spec §1.1 ② と guidelines N2 ③ は「HTML と CSS の本文は書いたとおりの文字で数える」と決めているので、開発者は仕様どおりで、specIssue とした。CSP が止めないのは <a> の遷移だけで、<img> と CSS の url は img-src などの CSP で止まる。src の HTML はテンプレートだけなので、重大度は low にした。"
    },
    {
      "id": "SPEC-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた（probe\\s10.cjs で、HEAD の行と中身で照らし合わせた）。新しく書いた行で 120 字を超えるのは 9 行: check.mjs:389（123）、check_lex.mjs:121（125）、check.test.js:83（124）・165（123）・166（130）・245（123）・340（124）、check_lex.test.js:226（127）、check_graph.test.js:133（151）。指摘の一覧は 1 か所ずつずれている。build.check.test.js:357 は HEAD の 335 行目と同じ中身で、新しい行ではない。check.test.js:340（124 字）は新しい行だが、一覧に無い。数の 9 は合っている。guidelines §5.3（03 §13 の規約）の 1 行 120 字に反する nit で、重大度は low。② で足したテストの題は、① の名前の一覧の比較の外なので、直してよい。"
    },
    {
      "id": "SPEC-11",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた。tools と test の全体を grep すると、check_dist.mjs の export { blankHtmlComments } を import しているファイルは無い。HEAD では check.mjs が check_dist から import していたが、今は check_lex から import している。この再 export は T1a-3 で足したもので、使われていない。check_graph.test.js:38 の「render.js は表に行が無いので…仮置き（questions）」は HEAD の check.test.js:444 から移したままで、guidelines §5.2 の 339 行目に render.js の行がある今は古い。一方、stripHtmlComments の包みは HEAD の check.mjs にもあった。仕様の ① も「stripHtmlComments などを check_lex.mjs に移す」と名指ししており、① の名前の一覧を保つ意味もある。2 つの名前を 1 つにまとめる提案は任意の nit。重大度は low。"
    }
  ]
}
```

## 最後のテキスト

Now let me reproduce SPEC-01.
