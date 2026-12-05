# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a93e0fdb60cb6f267
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:58:56.494Z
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
      "reason": "再現した（AC_verify/probe/p1.mjs）。lintFile（src/app/x.js）で window.top.location = u・window.parent.location = u・globalThis.window.location = u は []、top.location = u・parent.location = u・self.location = u・window.location = u は LINT-01。scanExternal も 'function n(o){window.parent.location=o}'・'function t(o){window.top.location=o}' に []。本物の lint の全体: コピー AC_verify/lp1 に src/app/nav.js（export function leave(u) { window.parent.location = u; }）を足して SOURCE_DATE_EPOCH=1700000000 npm run lint を流すと exit=0、LINT-01 はソース・dist とも合格（AC_verify/lp1_lint2.log）。window.top の形は tsc web が TS18047（possibly null）で落とす（AC_verify/lp1_lint.log）が、window.parent の形と dist の側は何も拾わない。変異 M17（location の行の接頭辞から top を外す）も AC_verify/lp3 で check.test.js・build.check.test.js の 130 件が全部 pass し、top.location = u が [] になった（AC_verify/lp3_m17.log）。N2 v1.5 ② は「parent.・top. の付いたものも」と書いており、window.parent.location は字面のとおり parent. の付いた代入なので、仕様の穴ではなく実装（(?<![\\w$.]) の後読みで接頭辞 1 つに限った）の不足。CSP は遷移を止めず、ソースと dist の 2 層がどちらも抜けるので medium のまま。なお window?.open(u) など ?. の形は N2 の字面の外で、仕様の直しの候補（テックリード）。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。scanJs('const v = n++ / k + Math.random() / 2;') の bare は 'const v = n++ /                   / 2;'、regexes は [{start:14,end:35}]。lintFile で src/core の (i++ / n) * Math.random() / 3 → []（++ を外すと LINT-08）、src/ui の i-- / n; eval(s); … → []（-- を外すと LINT-10）、i++ / n + \"/\" + k; … \"https://evil.example/a\" → []（++ を外すと LINT-01）。原因は check.mjs の else の枝で '+'・'-' の後を isRegexAllowed=true にしていること（後置の ++・-- を見分けない）。さらに AC_verify/probe/p2.mjs で、i++ / n + `/${k}` の 1 行がテンプレートの開閉をずらし、その後の 2 行の Math.random()・Date.now() まで LINT-08 から消えることを確かめた（行をまたいで広がる。++ を外すと 2 件とも出る）。本物の lint の全体でも AC_verify/lp1 の src/core/calc.js に (k++ / n) * Math.random() / 3 を入れて exit=0（tsc core も通る）。LINT-08 はコアの決定性の唯一の機械の網で、T1b の前提なので medium は妥当。字句の実装の誤りで、仕様の穴ではない。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。lintFile（src/ui/x.js）で import/export { MatchRunner } from '../match/runner' は []、'../match/runner.js' のときだけ LINT-12。本物の lint の全体でも AC_verify/lp1 に src/match/runner.js と src/ui/screen.js（拡張子の無い import と export…from）を足して exit=0（LINT-07 は guidelines §5.2 で ui → match を許すので拾わない。esbuild と tsc の Bundler 解決は拡張子を補う）。仕様の LINT-12 は「match/runner.js の import の禁止」で、拡張子を省いた形も同じモジュールの import なので実装の不足（仕様の穴ではない）。ただし抜ける形は 03 §13 規約 2（import の拡張子 .js を省略しない）にも反する書き方で、T-13 を知らずに runner を import し、かつ拡張子も省く、の 2 つが重ならないと起きない。影響も安全性ではなく設計の規則（テスト容易性）なので、medium から low に下げる。直し方（metafile の解決済みの辺で判定）は妥当。"
    },
    {
      "id": "AC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "前半（M12）は再現した。コピー AC_verify/lp2 で package.json の lint から 'node tools/check.mjs && ' を外し、4 本ではなく npm test の全体（unit と tools の 307 件）を流しても fail=0（AC_verify/lp2_test.log）。scripts.lint の中身（guidelines §10 の ①〜③）を確かめるテストは無い。後半（T3: CSP のハッシュを置換の前の本文で計算する変異）は再実行していない。代わりに AC_verify/probe/p4.mjs で、esbuild 0.28.2 が文字列・テンプレート・String.raw・オブジェクトのキーの '</script' を自分で '<\\/script' にし、'b < /script/' も 'b< /script/' と空白を入れて出すこと（minify の有無とも、生の '</script' は 0 件。legalComments は 'none'）を確かめた。build() の中では escapeInlineScript が実質 no-op なので T3 は同値の変異で、「BREAK-02 の網が抜けた」は言い過ぎ。残るのは設定（package.json）の退行を見るテストが無いという穴で、AC-T1a-04 そのもの（今の lint の中身が ①〜③ で緑）は満たしている。DoD でも lint の出力に「ソースの静的検査」が出ることで見える。テストを 1 本足せば直る開発者の範囲の話なので、medium から low に下げる。"
    },
    {
      "id": "AC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（Write で作った AC_verify/probe/p5.mjs。バックスラッシュは String.fromCharCode(92) で組んだ）。src/core/x.js として new RegExp('\\\\d+')・new RegExp('^\\\\s*' + word)・new RegExp('[\\\\u202A-\\\\u202E]', 'g')・new RegExp('\\\\p{L}', 'u')（ソースでは 2 文字）がどれも「LINT-01 プロトコル省略の外部 URL」。ほかに正規表現リテラルの /[\\\\d]/ と、文字列 'a \\\\n b' も当たる。esbuild の minify の出力にも scanExternal が 2 件出す。一方、正規表現リテラル /[\\u202A-\\u202E\\u2066-\\u2069]/g・/\\d+/ と 'C:\\\\temp' は通る。原因は SCHEMELESS_HOST の (?:\\\\\\\\)+ がソースの 2 文字（実行時の 1 文字）にも当たること。ただし N2 v1.5 ③ は「\\\\ホスト（ドットの無いホストも）」「ソースの検査は…文字列の中は見る」とだけ書き、どのエスケープの段の文字を指すかを決めていない。HTML の本文の 2 文字は実際の UNC（特別なスキームでは \\ が / と同じ）なので dist では拾う必要があり、1 つの定数を共有せよという仕様のもとで、script の本文と HTML の本文、JS の文字列の段を分けるかは仕様の判断（2 文字の形のテスト build.check.test.js:273-277 は HEAD には無く、今回足したもの）。開発者が字面どおりに作るとこうなるので specIssue。重大度は、誤検知で大きな声で落ちる（黙って抜けるのではない）こと、T1b の text.js（guidelines §4.3 D3）は正規表現リテラルで書けて通ること、仕様もリテラルを禁じていないことから、medium から low に下げる。T1b の前にテックリードが段を決め、それまでは誤りの文に「正規表現は /…/ の形で書く」を出すのがよい。注: p1.mjs の AC-05 の行はシェルでバックスラッシュが潰れたので無効（p5.mjs の結果だけを根拠にした）。"
    },
    {
      "id": "AC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。lintFile（src/core/x.js）で 'const d = new Date;' と \"Math['random']()\" は []（new Date()・Math.random()・Date.now() は LINT-08）。本物の lint の全体でも AC_verify/lp1 の src/core/calc.js に export const d = new Date; を入れて exit=0（tsc core の ES2022 は Date を持つ）。new Date は括弧が無くても今の時刻を返すので決定性を壊す。ただし T1_spec §1.4 LINT-08 と guidelines §5.2 の禁止の一覧は、字句として 'new Date(' と 'Math.random' を挙げており、今の実装はその字面どおり。直すには一覧の字面を広げる（括弧の無い new Date、Math の添字の呼び出し）判断が要るので specIssue。わざと書かないと出ない形で、T1b のゴールデン値のテストも別の網になるので low。"
    },
    {
      "id": "AC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。lintFile（src/app/x.js）で window.console.log(1)・globalThis.console.error(1)・export { default } from './y.js' は []（console.log(1)・export { x as default }・export default 1 は LINT-11）。export { default } from は、このモジュールの default export を作る書き方そのものなので、仕様の「default export の禁止」（03 §13 規約 2）の字面の中。window.console.log も console.* の直接の呼び出しで、guidelines §5.7 の字面の中。開発者が直せる正規表現の不足（仕様の穴ではない）。わざと書かないと出ない形で、外部通信や決定性に関わらないので low のまま。export { default as x } from は named export なので許してよい（今も [] で正しい）。"
    },
    {
      "id": "AC-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "3 つとも起きていることは確かめた。①check.mjs は 911 行で、npm run lint が「LINT-11 警告 - tools/check.mjs: 911 行（600 行を超えた）」を出す（AC_verify/lp1_lint2.log。警告で、lint は緑）。guidelines §5.1（400 行で分割を検討、600 行で警告）に外れ、DEF-002 と同じ種類。②gate.mjs の STAGE_LABELS.lint は '① lint（tsc×3・dist の検査）' のままで、① の中で動くソースの検査が名前に出ない。③lintFile('src/index.html', '<style>a:hover{color:red}</style>') は []（.css なら LINT-05）。誰が直せるかで分けると、②は開発者がすぐ直せる（gate.mjs は TL-01 で今回触る範囲。gate のテストの期待も直す）。③も開発者が直せるが、今の src/index.html は差し込み口だけの雛形で <style> を持たず、CSS は src/styles/*.css から入るので、今は実害が無い。①の分割は、§1.1 の T1a-2 の作ってよいファイルに check.mjs を分けた先が無いので、新しいパス（tools/check_*.mjs など）を許すかはテックリードの判断が要る。開発者が直せる部分（②③）があるので specIssue=false とし、①はテックリードに作ってよいパスを確かめる、とする。「どれも開発者が申告している」は、開発者の返り値を見ていないので確かめていない。どれも合否（AC）を壊さないので low のまま。"
    },
    {
      "id": "AC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。コピーで isLintTarget は tools/lib/a.mjs・tools/x.js・tools/a/b.mjs が false、tools/sim/x.js・tools/build.mjs・playwright.config.mjs が true。tsconfig.node.json の include は tools/**/*.mjs・tools/**/*.js・test/**・playwright.config.mjs で、tools の下の入れ子のファイルは型検査されるが lint（LINT-11・14）は当たらない。exclude は LINT_EXCLUDES と一致しており、テストは exclude だけを比べる。ただし LINT_SCOPE は T1_spec §1.4 の「対象の範囲」（tools/*.mjs・tools/sim/**）の字面どおりで、食い違いの元は T1a-1 で作った tsconfig.node.json の include（git diff HEAD で変更なし）と §1.4 の範囲の差。§1.4 は「tsconfig.node.json の include と同じにする」とも書くので仕様の中で食い違っており、今回の指示は tsconfig を変えないとしている。開発者が仕様どおりに作っても直らないので specIssue。今は tools の下に該当のファイルが無く実害が無いので low のまま。"
    }
  ]
}
```

## 最後のテキスト

Now let me write a probe script to reproduce the findings.
