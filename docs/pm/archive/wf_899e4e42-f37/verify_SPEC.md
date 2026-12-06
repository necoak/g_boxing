# verify:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a76b7d402a2f6352a
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:45:04.360Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SPEC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。コピー（SPEC_verify/repo）で lintFile('src/ui/x.js', \"// @ts-check\\nimport { run } from '../match/runner';\\n\") は []、'../match/runner.js' と書くと [\"LINT-12:2\"]。runner.js・screen.js（拡張子なし）・boot.js の小さなプロジェクトに node tools/check.mjs --root を当てると、全規則が合格で終了コード 0。esbuild の metafile では src/ui/screen.js の imports が [{path:'src/match/runner.js', kind:'import-statement', original:'../match/runner'}] で、出力に function run が入る。実際のパイプラインでも試した。コピーの src/match/runner.js と src/ui/screen.js（拡張子なしの import）を足して npm run lint を全部流すと、終了コード 0 だった。tsc×3 は moduleResolution: Bundler なので省略を許し、LINT-07 は ui→match を許すので、止めるものが無い。補足として、動的な import('../match/runner.js') も LINT-12 はすり抜ける。ただし LINT-01 が「動的 import(」を誤りにするので、lint 全体では止まる（終了コード 1）。穴として残るのは拡張子なしの静的な import だけ。T-13（UI が先行計算のバッファを読まない）を機械で守るはずの規則が黙ってすり抜けるので、medium は妥当。LINT-07 が作っている metafile の解決後のパスで判定すれば、T1_spec §1.4 の範囲（esbuild の構文の情報）の中で開発者が直せる。03 §13 規約 2（.js を省かない）を lint で見るかは、別にテックリードが決める候補。"
    },
    {
      "id": "SPEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。lintFile('src/ui/x.js', …) の結果は、\"export { default } from './y.js';\"・\"export * as default from './y.js';\"・\"const a = 1;\\nexport { a as 'default' };\" の 3 つとも [] だった。比べると \"export { a as default };\" は [\"LINT-11:3\"]。3 つの形を esbuild で束ねると、metafile の outputs[].exports はどれも [\"default\"]。Node で import しても、3 つとも名前空間に 'default' があった。どれも本物の default export で、03 §13 規約 2 に反するのに見逃している。ただ、export { default } from は元のモジュールに default export が要り、それが範囲の中にあれば、そのファイルで LINT-11 が当たる。ほかの 2 つもめったに書かない形なので、low は妥当。正規表現を広げるか metafile の exports を見る形で、開発者が直せる。"
    },
    {
      "id": "SPEC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。コピーで wc -l を取ると tools/check.mjs は 911 行。npm run check -- --skip=e2e（終了コード 0）の ① に「LINT-11 警告 - 警告: tools/check.mjs: 911 行（600 行を超えた。分割を検討する）」が出る。test/tools/check.test.js の 328〜337 行は、own の結果を ['LINT-11:warn'] と deepEqual で固めている。git show HEAD:tools/workflows/args/impl_T1a-2.json の allowedPaths にある新しい tools のファイルは check.mjs・check_dist.mjs・entry.mjs だけで、check.mjs を分ける先が無い。check_dist.mjs（559 行）に移すと 600 行を超え、entry.mjs は役目が違う。開発者が許可の中で 600 行以下にする道は無い。DEF-002 も「許可されたパスの外の新しいファイルが要ったため」に分けられず、テックリードの決定で直した。同じ形なので、許可の範囲（タスクの定義）の穴として specIssue とする。警告どまりで lint は緑なので low。開発者の申告そのものは、こちらでは確かめていない。"
    },
    {
      "id": "SPEC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。コピーで awk を使ってトップレベルの関数の長さを数えると、tools/check.mjs:155 の scanJs が 114 行で、check.mjs・check_dist.mjs・build.mjs・gate.mjs・entry.mjs の中で 80 行を超えるのはこれだけ。guidelines §5.1 の「1 関数 80 行を超えたらレビューで理由を聞く」に当たり、理由のコメントは無い。ただし禁止ではなくレビューで理由を聞く項目なので、重大度は low（ほぼ nit）。理由をコメントに書くか、分岐を小さな関数に出すかは、開発者が check.mjs の中でできる。"
    },
    {
      "id": "SPEC-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。コピーの tools/gate.mjs:337 の STAGE_LABELS.lint は '① lint（tsc×3・dist の検査）' で、HEAD と同じ。npm run check -- --skip=e2e の表も「| ① lint（tsc×3・dist の検査） | 6.8 秒 | 合格 |」だった。一方、package.json の lint は node tools/check.mjs で始まり、guidelines §10 の ① も tools/check.mjs が 1 番目。check.mjs で落ちたとき、段の名前から原因をたどれない。表示の名前だけの問題なので low。gate.mjs は allowedPaths にあり、check.mjs を lint に足したことから直接出る 1 行の直し。gate.stages.test.js は STAGE_LABELS の定数を参照していて、期待値の文字列は固めていない。開発者の申告そのものは確かめていない。"
    },
    {
      "id": "SPEC-06",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。コピーで node tools/check.mjs --root docs を流すと「対象 0 ファイル」で全規則が合格、終了コード 0。src がフォルダでなくファイルの根（readdir が ENOTDIR）でも、0 ファイル・終了コード 0 だった。listLintTargets の catch は ENOENT に限らず飲み込み、コメントの「無いフォルダ」より広い。存在しない根は、根の readdirSync が try の外なので ENOENT で落ちる（終了コード 1）。--root はテスト用の引数で、npm run lint はファイルの位置から決めた PROJECT_ROOT を使うので、実害は小さい。low は妥当。"
    },
    {
      "id": "SPEC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。lintFile('src/index.html', '<!doctype html>\\n<style>a:hover{color:red}</style>\\n') は []、lintFile('src/ui/x.css', 'a:hover{color:red}\\n') は [\"LINT-05:1\"]。TEXT_EXTENSIONS に .json は無く、LINT-05 の :hover は CSS のファイルだけに当てている。tools/check_dist.mjs と build.mjs には hover の検査が無く、CSP は style-src 'unsafe-inline' なので、index.html に書いた <style> の :hover はどこでも止まらない。今の src/index.html は差し込み口だけで、CSS は src/styles/*.css に置く作りなので、起きる見込みは小さい。.json の URL は束ねた後の dist の LINT-01 が拾う（指摘のとおり）。low は妥当で、開発者が直せる。"
    },
    {
      "id": "SPEC-08",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。test/unit/app.boot.test.js の 10 行目は BOOT_URL = new URL('../../src/app/boot.js', import.meta.url).href、12 行目は await import(BOOT_URL) で、app 層を読んでいる。guidelines §5.2 の test/unit の行では、app は import してよいものに入っていない。LINT-07 は esbuild の静的なグラフしか見ないので、npm run lint の LINT-07 は合格のまま。このファイルは T1a-1（6bdf981）のもので、T1a-1 のコードレビュー（code_T1a-1_2026-12-05.md §6）がコミットしてよいファイルとして承認している。§5.2 と、承認済みのテストとの食い違いになる。§5.2 に例外を足すか、E2E に移すかはテックリードが決めることで、新しい規則の文面にも当たらないので、開発者は仕様どおりに作っても直せない。よって specIssue とする。製品のコードの不具合ではないので low。開発者の申告（質問 3）そのものは確かめていない。"
    },
    {
      "id": "SPEC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。03 §13 規約 12 は「ファイルは camelCase.js」、guidelines §5.3 もそれを引いている。一方、T1a-1 のレビュー §4.2 の SPEC-08 の決定と T1_spec v0.9.6 §1.1 ① が、名前を tools/check_dist.mjs と決めている。開発者は仕様どおりに作っただけ。03 の中でも、規約 7 が src/data/*_ja.js（src/data/strings_ja.js）を決めていて、規約 12 と食い違っている。規約 12 が tools/*.mjs に当たるかもはっきりしない。仕様の穴なので specIssue。名前だけの問題なので low。"
    }
  ]
}
```

## 最後のテキスト

Now let me read check.mjs and the relevant spec.
