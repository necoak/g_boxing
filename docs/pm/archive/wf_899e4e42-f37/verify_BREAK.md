# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a7204b04c8bb1a3c5
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T23:08:35.204Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "BREAK-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。コピー（BREAK_verify/repo2）の boot.js に navProbe を足して `SOURCE_DATE_EPOCH=86400 npm run lint` を流すと exit 0 になる。LINT-01 はソースの表でも dist の表でも「合格」で、dist/index.html に `window?.open(e),window.parent.location=e` がそのまま残る。scanExternal を直接呼ぶと、window.top.location=u・window.parent.location=u・globalThis.top.location=u・window?.open(u)・fetch?.(u)・location?.assign(u)・navigator?.serviceWorker・navigator?.mediaDevices・open?.(u) はどれも 0 件。self./top./parent.location=u は 1 件で当たる。原因は 105 行の後読み (?<![\\w$.]) で、前置きが 2 段だとどこからも当たらない。2 種類に分けて扱う。(a) 2 段の前置きの見逃しは開発者が直す。N2 ② が top.・parent. の付いた location への代入を名指ししているので、仕様どおりに作れば直る。このため specIssue は false にした。(b) ?. の形を拾うかは N2 に書かれていないので、テックリードが決める。guidelines §4.1 の注のとおり CSP は画面の遷移を止めず、遷移の網はこの静的検査と E2E の route だけになる。このため medium のままとする。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。src/match/runner.js と src/ui/x.js（'../match/runner'）・y.js（'../match/runner.js'）だけの小さなプロジェクトで check.mjs --root を流すと、LINT-12 の誤りは y.js の 1 件だけで、x.js は出ない。コピーの本物の src に runner.js と runnerUser.js（拡張子なしの import）を足し、boot.js から import すると、`npm run lint` は exit 0 になる。LINT-07・12 とも合格で、tsc の 3 設定（moduleResolution Bundler）もビルドも通る。LINT-12 は「runner.js の import の禁止」なので、metafile の解決済みのパスで見れば仕様の中で直せる（specIssue は false）。ただし、この穴を踏むには 03 §13 規約 2（import の拡張子 .js を省略しない）も破る必要がある。ふつうの書き方で踏む見込みが低いので、medium から low に下げる。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。ALLOWED_IMPORTS を 1 か所ずつ変えた変異 12 個が、どれも npm test と同じ範囲（307 件）を全部通った。許す先を広げた 8 個: data+core、match+ui、platform+ui、audio+ui、portrait+platform、render+ui、uiCalc+platform、testUnit+platform。狭めた 4 個: testUnit から test/helpers と match を外す、platform から core/hash.js を外す、audio から data を外す。陽性の対照（Math.random の行・fetch の行を消す変異）は落ちたので、変異の当て方そのものは正しい。元の実装は、広げた 8 個に当たる import を全部拾う。8 つの違反を置いた小さなプロジェクトで、LINT-07 の誤りが 8 件出た。guidelines §7.5 の「壊し試験で落ちなければ不足」に当たる。テストの直しは開発者の分（specIssue は false）。render.js の行が §5.2 の表に無い点だけは仕様の側の補足。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。TEXT_EXTENSIONS から '.css' を外す変異 C01 も、'.html' を外す変異 C02 も、307 件を全部通った。tree_bad などのコマンドのテスト用のプロジェクトには .css・.html のファイルが無く、lintFile を直接呼ぶテストは拡張子の一覧を通らない。C01 を当てた check.mjs をコピーの根で流し、src/styles/main.css に .title-name:hover を足すと、LINT-05 は「合格」になる。元の実装は main.css:4 を「不合格」にする。dist の検査は :hover を見ないので、REQ-038 の CSS の検査が、テストも lint も緑のまま全部止まる。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。307 件を全部通った変異は 11 個。表の行を消したもの: 三角関数の行（366 行）、Iterator の 3 本目の行（347 行）。選択肢を減らしたもの: 超越関数を exp だけにする、toLocale を String だけにする、Set の演算を union だけにする、Map.groupBy を外す、scheduler.yield を外す、new Iterator と toArray を外す、writeln を外す、messageerror を外す、setAttributeNS を外す。lintFile を直接呼ぶと、元の実装は次をどれも拾う: Math.sin・pow・atan2・tanh・log・hypot・cbrt・log1p・expm1・log10・log2・cos・asin・acosh、toLocaleDateString・toLocaleUpperCase、m.keys().forEach、intersection・difference などの Set の演算、Map.groupBy、scheduler.yield、new Iterator、toArray、document.writeln、messageerror、setAttributeNS。fixtures（lint08_bad.js など）は各行の最初の選択肢しか持たない。guidelines §5.2 は Math の関数を列挙し、§2.2 は Map.groupBy・Set の演算・scheduler.yield・Iterator ヘルパーを名指ししている。T1a-1 の BREAK-04 と同じ型のテストの不足。"
    },
    {
      "id": "BREAK-06",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。307 件を全部通った変異は 4 つ。D04: location への代入の前置きから self・top・parent を外す。D01: 名前空間の xhtml を許す一覧から外す。D02: location.protocol・hostname・port・pathname を外す。D05: location += を外す。元の実装は self.・top.・parent.location=u、location.hostname・port・pathname・protocol=u、location+=u をどれも 1 件で拾い、'http://www.w3.org/1999/xhtml' は通す。lint01_good.js には名前空間の URL が svg しか無く、テストには N2 ② が名指しする self.・top.・parent. の形の違反の入力も無い。LINT-01 は外部通信（QR-038）の網なので、medium のままとする。"
    },
    {
      "id": "BREAK-07",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。lintFile で '@media not (hover: hover) { .a:hover {…} }' も '@media (hover: hover), (pointer: coarse) { .a:hover {…} }' も [] になる（(hover: none) の形は LINT-05 で当たる）。コピーの main.css に not の形を足しても `npm run lint` は exit 0 で、LINT-05 は合格。dist の検査は :hover を見ないので、どの段でも止まらない。464 行の isHoverMedia が「prelude のどこかに (hover: hover) がある」で真になるのが原因で、実装の直し（specIssue は false）。テストの不足もある。C40（ondblclick を外す）・C43（contextmenu の handler の後の確かめを外す）・C41（許す形 e => e.preventDefault() を消す）の 3 個が 307 件を通った。not の形は不自然で踏みにくいが、`,` の並びは書きうる。テストの穴と合わせて medium のままとする。"
    },
    {
      "id": "BREAK-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。lintFile で core の 'a++ / 2; const r = Math.random() / 3;'（a-- も同じ）と、app の 'if (ok) /[/*]/.test(s);' の次の行の fetch(u) が、どちらも [] になる。コピーの src/core と src/app に同じ形の 2 ファイルを置いても `npm run lint` は exit 0 だった（tsc も止めない）。変異 C62（']' の後の '/' を正規表現とみなす）も 307 件を通った。元の実装は 'a[0] / 2; window / 1' で window を拾う。字句の扱いの穴で、実装で直せる。踏む書き方（後置の ++ の直後のわり算、if (…) の直後の正規表現のリテラル）はまれ。fetch のように dist の LINT-01 が 2 段目の網になるものもあるので、low のままとする。"
    },
    {
      "id": "BREAK-09",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。変異 C50（console['x'] の形）・C51（副作用の import）・C52（choices = 'off' の代入の形）・C54（/// @ts-ignore）・C56（空白入りの h ( 'input'）は、どれも 307 件を通った。元の実装はどの入力も拾う。見逃す 4 形（console?.log(x)・export { default } from './y.js'・(0, eval)(s)・globalThis.Function('a', s)）は、どれも lintFile で [] だった。生き残った変異 5 個はテストの不足で、開発者が直す（specIssue は false）。見逃す 4 形を拾うかは §1.4 が形を列挙していないので、テックリードの判断になる。eval・Function は CSP（unsafe-eval なし）が止め、ほかは規約の規則なので low のままとする。"
    },
    {
      "id": "BREAK-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。G01（path.isAbsolute(relRaw) を消す）と G02（prefixRaw === '..' を消す）はどちらも 307 件を通った。G03 は 2 件落ちる。本物の git でも確かめた。P と P/sub のリポジトリを作り、GIT_DIR・GIT_WORK_TREE を P/sub に向けて collectChangedPaths({projectRoot: P}) を呼ぶと、元は ok:false で full、G02 は ok:true・paths [] で quick になる。偽の git（rev-parse が D:\\x、根が C:\\y）では、元は ok:false で full、G01 は ok:true・[] で quick になる。どちらの変異も Windows で等価ではなく、テストの穴は本物。TL-01 そのもの（'../' の形）は直っていてテストもあるので、low のままとする。"
    },
    {
      "id": "BREAK-11",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。C63（CHECK_RULES から 'LINT-13' を外す）と C61（警告だけでも終了コード 1）は、どちらも 307 件を通った。C63 を当てた check.mjs を lint13_bad.js 1 ファイルのプロジェクトで流すと、終了コードは 1 だが、表に LINT-13 の行も誤りの場所も出ない（元は 3 件を表示する）。テストは表の行数と「全部合格」の確かめを CHECK_RULES そのものから作っている（check.test.js 446・477 行）。canonicalPath のテスト（mainEntry.test.js:81）も、期待を実装と同じ式で作っている。guidelines §7.5 の「同じ式を計算し直さない」に当たるテストの書き方の不足。終了コードで失敗には気づけるので、low のままとする。"
    }
  ]
}
```

## 最後のテキスト

Let me read the main files.
