# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-af94ba2d0d7dbcaee
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:56:28.911Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "medium",
      "title": "LINT-01 は、2 段の前置きを付けた location への代入（window.parent.location =）と、?. を使った呼び出し（window?.open( など）を、ソースでも dist でも見逃す。npm run lint 全体が緑のまま通る",
      "where": "tools/check_dist.mjs:96-105（EXTERNAL_FORBIDDEN の open( の行と、location への代入の行）。src と dist の両方の LINT-01 がこの表を使う",
      "evidence": "作業用のコピー（scratchpad の BREAK/probe）で、src/app/boot.js に navProbe(u) を足した。中身は `if (u === '#never') { window?.open(u); window.parent.location = u; }` で、boot() から呼ぶ。`SOURCE_DATE_EPOCH=86400 npm run lint` の結果は exit 0。ソースの検査も dist の検査も LINT-01 は「合格」。dist/index.html には `function E(e){return e===\"#never\"&&(window?.open(e),window.parent.location=e),e}` がそのまま入っている。\n関数を直接呼んだ結果: scanExternal は window?.open(u)・fetch?.(u)・location?.assign(u)・window.top.location=u でどれも 0 件。比べると self.location=u・top.location=u・parent.location=u は 1 件で当たる。lintFile('src/app/x.js') でも open?.(u)・navigator?.serviceWorker・navigator?.mediaDevices・this.location = u は [] になる。\n原因: location への代入の行には後読み (?<![\\w$.]) がある。このため `.top.location` のように前に '.' があると、前置きの部分からも location からも当たらない。API の行は `open\\s*\\(`・`\\.\\s*open` の形なので `?.` を通す。\nguidelines §4.1 の注のとおり、CSP は画面の遷移（open・location）を止めない。",
      "repro": "1) コピーの src/app/boot.js の末尾に次を足す:\n/** @param {string} u @returns {string} */\nexport function navProbe(u) { if (u === '#never') { window?.open(u); window.parent.location = u; } return u; }\n2) boot() の `renderTitle(doc, root);` の次の行に `root.dataset.probe = navProbe('x');` を足す。\n3) `SOURCE_DATE_EPOCH=86400 npm run lint` を流す。期待: exit 0 で、LINT-01 は両方の表で「合格」。`grep -o \"window?.open(e),window.parent.location=e\" dist/index.html` は 1 件当たる。\n4) 関数だけで確かめるときは次を流す: node --input-type=module -e \"import {scanExternal} from './tools/check_dist.mjs'; for (const s of ['window?.open(u)','fetch?.(u)','location?.assign(u)','navigator?.serviceWorker','window.top.location=u','window.parent.location=u','self.location=u']) console.log(s, scanExternal(s).length)\"。期待: self.location=u だけが 1 で、ほかは 0。",
      "suggestion": "2 種類に分けて扱う。(a) 実装の直し: window.top.location = ・window.parent.location = などの 2 段の前置きは、N2 が top.・parent. の前置きを名指ししているので見逃しは実装の誤り。後読みの代わりに `(?:(?:window|document|self|top|parent|globalThis)\\s*\\??\\.\\s*)*location\\s*\\+?=` のように前置きを 0 回以上くり返せる形にし、テストに window.top.location=u・window.parent.location=u を足す。(b) 仕様の直し: ?. の形（window?.open(・open?.(・fetch?.(・location?.assign(・navigator?.serviceWorker・navigator?.mediaDevices）は N2 に書かれていないので、N2 に「?. の形も拾う」と足すかを決めてもらう。拾うなら、各行の `\\.` を `\\??\\.` に、`\\s*\\(` を `\\s*(?:\\?\\.)?\\s*\\(` にし、FORBIDDEN_CASES にこれらの形を足す。"
    },
    {
      "id": "BREAK-02",
      "severity": "medium",
      "title": "LINT-12（ui・audio から match/runner.js の import の禁止）は指定子の文字列を正規表現で見るだけなので、拡張子なしの '../match/runner' を通す。LINT-07 も tsc もビルドも通り、npm run lint が緑のまま",
      "where": "tools/check.mjs:508-517（runnerImports。`target === 'src/match/runner.js'` の文字列の比較）",
      "evidence": "コピーに 3 つのファイルを作った: src/match/runner.js（export const RUNNER = 'runner'）、src/ui/runnerUser.js（`import { RUNNER } from '../match/runner';`）、それを import する src/app/boot.js。`SOURCE_DATE_EPOCH=86400 npm run lint` は exit 0 で、LINT-07・LINT-12 とも「合格」。tsc×3 もビルドも通った（esbuild と tsc の moduleResolution Bundler は拡張子なしを解決する）。\n比べるため、3 ファイルだけの小さなプロジェクト（scratchpad の BREAK/fx_lint12）で `node tools/check.mjs --root <dir>` を流した。`'../match/runner.js'` と書いた y.js だけが「誤り: src/ui/y.js:2: ui・audio から match/runner.js の import（T-13）」になり、拡張子なしの x.js は当たらない。",
      "repro": "1) 空のフォルダ P に次の 3 つを作る。どれも先頭は `// @ts-check`。\n- P/src/match/runner.js: `export const R = 1;`\n- P/src/ui/x.js: `import { R } from '../match/runner';` と `export const X = R;`\n- P/src/ui/y.js: `import { R } from '../match/runner.js';` と `export const Y = R;`\n2) `node tools/check.mjs --root P` を流す。期待: LINT-12 の誤りは y.js の 1 件だけで、x.js は出ない。LINT-07 は合格。",
      "suggestion": "実装の直し。LINT-12 の runner の判定を、LINT-07 で作っている esbuild の metafile の解決済みのパス（meta.inputs[from].imports[].path）で行う。from が src/ui/** か src/audio/** で、解決先が src/match/runner.js なら誤りにする。fixtures に拡張子なしの import を足す。拡張子を必ず書く規約にするなら、拡張子なしの相対 import を禁止する規則を足す案もある（仕様の直し）。"
    },
    {
      "id": "BREAK-03",
      "severity": "medium",
      "title": "LINT-07 の依存方向の表のテストは、表の行ごとの禁止の側を確かめていない。許す先を広げる変異 8 個と、狭める変異 4 個が npm test（307 件）を全部通る",
      "where": "tools/check.mjs:702-727（ALLOWED_IMPORTS）、test/tools/check.test.js:341-368（layerOf と isImportAllowed の表）と fixtures/check/graph_good・graph_bad",
      "evidence": "tools/check.mjs の ALLOWED_IMPORTS を 1 か所ずつ変え、毎回 `node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流した。どれも tests=307・fail=0 で生き残った。\n許す先を広げた 8 個: data に src/core/ を足す、match に src/ui/ を足す、platform に src/ui/ を足す、audio に src/ui/ を足す、portrait（純粋）に src/platform/ を足す、render に src/ui/ を足す、uiCalc に src/platform/ を足す、testUnit に src/platform/ を足す。\n許す先を狭めた 4 個（安全側に倒れる向き）: testUnit から test/helpers/ を外す、testUnit から src/match/ を外す、platform から core/hash.js を外す、audio から src/data/ を外す。\n元の実装は広げた 8 個の違反を正しく拾う。小さなプロジェクト（scratchpad の BREAK/fx_graph）で `node tools/check.mjs --root` を流すと LINT-07 の誤りが 8 件出る（src/data/d.js → src/core/a.js、src/match/m.js → src/ui/s.js、src/platform/p.js → src/ui/s.js、src/audio/a.js → src/ui/s.js、src/portrait/face.js → src/platform/p2.js、src/portrait/render.js → src/ui/s.js、src/ui/l.calc.js → src/platform/p2.js、test/unit/t.js → src/platform/p2.js）。狭めた 4 個にあたる import（platform→core/hash.js、audio→data、test/unit→test/helpers・match）だけのプロジェクト（BREAK/fx_graph_ok）は 0 件。\nどちらの向きでも、壊したときにテストが落ちない。",
      "repro": "例: tools/check.mjs の `  data: [under('src/config/')],` を `  data: [under('src/config/'), under('src/core/')],` に置き換え、`node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: tests 307・pass 307（落ちない）。\n同じ形で次も試す:\n- `  match: [...BASE_PURE, under('src/match/')],` の後ろに `, under('src/ui/')` を足す\n- `  testUnit: [...BASE_PURE, under('src/match/'), isPortraitPure, isCalc, under('test/helpers/')],` の後ろに `, under('src/platform/')` を足す\n- `  render: [...BASE_PURE, under('src/portrait/')],` の後ろに `, under('src/ui/')` を足す\n元の実装が拾うことの確かめ: P/src/data/d.js（`// @ts-check` / `import '../core/a.js';` / `export const V = 1;`）と P/src/core/a.js を作り、`node tools/check.mjs --root P` を流す。期待: 「依存方向の誤り: src/data/d.js → src/core/a.js」。",
      "suggestion": "guidelines §5.2 の表を、行（from の層）× 列（to の場所）の全部の組み合わせの期待値の表として test/tools/check.test.js に書き、isImportAllowed をその全部で確かめる。期待値は手で書く。少なくとも次の 2 点は入れる: 各行で許す先それぞれに true が 1 件以上、許さない代表の層（ui・platform・app・audio）それぞれに false が 1 件以上。render.js の行は表に無いので、仕様の側（§5.2）に行を足してもらう必要もある（開発者の questions と同じ）。"
    },
    {
      "id": "BREAK-04",
      "severity": "medium",
      "title": "検査の対象の拡張子（TEXT_EXTENSIONS）から .css や .html を外してもテストが落ちない。外すと src の CSS と index.html の LINT-01・05・09 が黙って止まり、:hover（LINT-05）はほかのどこでも検査されなくなる",
      "where": "tools/check.mjs:61（TEXT_EXTENSIONS）と 104-129（listLintTargets）、test/tools/check.test.js:95-102・425-481（tree_bad に .css・.html が無い）",
      "evidence": "変異 C01（`['.js', '.mjs', '.css', '.html']` → `['.js', '.mjs', '.html']`）と変異 C02（'.html' を外す）は、どちらも npm test の 307 件が全部通った。lintFile を直接呼ぶテストは拡張子の一覧を通らない。runSourceCheck・listLintTargets・コマンドのテストの小さなプロジェクト（tree_bad・graph_*）には .css・.html のファイルが 1 つも無い。\ndist の検査は LINT-05（:hover）と LINT-09（インラインのイベント属性）を見ないので、src/styles/*.css の :hover の誤りは lint のどこでも拾われなくなる（REQ-038）。\nあわせて、LINT-09 には HTML の「違反の無い入力」（lint09_good.html）が無い。",
      "repro": "1) tools/check.mjs の `const TEXT_EXTENSIONS = Object.freeze(['.js', '.mjs', '.css', '.html']);` を `const TEXT_EXTENSIONS = Object.freeze(['.js', '.mjs', '.html']);` に置き換える。\n2) `node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。\n3) 置き換えたまま、src/styles/main.css の末尾に `.title-name:hover { color: red; }` を足し、`node tools/check.mjs` を流す。期待: LINT-05 が「合格」（元の実装なら「不合格」）。",
      "suggestion": "tree_bad（またはコマンドのテスト用の小さなプロジェクト）に、違反を含む src/styles/x.css（:hover）と src/index.html（onclick= など）を足す。runSourceCheck とコマンドの出力にその 2 つのファイルの誤りが出ること、listLintTargets の一覧に .css・.html が入ることを確かめる。lint09_good.html も足す。"
    },
    {
      "id": "BREAK-05",
      "severity": "medium",
      "title": "LINT-06・08・09 で、同じ表示名を持つ 2 本目の行と、1 本の正規表現の中の選択肢を消してもテストが落ちない（T1a-1 の BREAK-04 と同じ型の穴）",
      "where": "tools/check.mjs:335-348（LOWER_BOUND_FORBIDDEN）・355-372（PURE_FORBIDDEN）・381-394（DOM_FORBIDDEN）、test/tools/check.test.js:247-271、fixtures/check/lint06_bad.js・lint08_bad.js・lint09_bad.js",
      "evidence": "規則の表を行ごとに消した結果: LOWER_BOUND は 9 行のうち 9 行目だけが生き残り、PURE は 16 行のうち 11 行目（三角関数）だけが生き残った。DOM・EVAL・EXTERNAL は全部の行で落ちた。生き残った 2 行は、同じ表示名の別の行と同じ行番号を当てるので、行番号だけを見るテストでは消えても分からない。\n選択肢を減らす変異も、npm test の 307 件で全部生き残った:\n- LINT-06: Set の演算を union だけにする、Map.groupBy を外す、scheduler.yield を外す、new Iterator と .toArray() を外す\n- LINT-08: 超越関数を exp だけにする（log・pow・hypot などを外す）、toLocale を String だけにする\n- LINT-09: writeln を外す、messageerror を外す、setAttributeNS を外す\nどれも、元の実装は正しく拾う（lintFile の結果）: Math.sin(x)・Math.pow(x,2)・Math.atan2・Math.tanh・d.toLocaleDateString() は LINT-08、m.keys().forEach(f)・a.intersection(b)・Map.groupBy・scheduler.yield() は LINT-06、document.writeln(s)・addEventListener('messageerror', f)・setAttributeNS(null,'onclick',s) は LINT-09。guidelines §5.2 と §2.2 はこれらを名指ししている。fixtures で確かめているのは各行の 1 つ目の選択肢だけ（例: Math.exp・union・Object.groupBy・postTask）。",
      "repro": "1) tools/check.mjs から次の行を消す: `  [/\\bMath\\s*\\.\\s*(?:a?(?:sin|cos|tan)h?|atan2)\\b/, '超越関数（Math.exp など）'],`\n2) `node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。\n3) 元の実装なら当たり、消した後は当たらないことの確かめ: node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/core/x.js', '// @ts-check\\nconst s = Math.sin(x);\\n'))\"。期待: 元は LINT-08 の 1 件、消した後は []。\n同じ形で次も試す:\n- `  [/\\.\\s*(?:values|keys|entries)\\s*\\(\\s*\\)\\s*\\.\\s*(?:toArray|forEach|some|every|find)\\s*\\(/, 'Iterator ヘルパー'],` の行を消し、入力 m.keys().forEach(f) で確かめる\n- `(?:exp|expm1|log|log10|log2|log1p|pow|hypot|cbrt)` を `(?:exp)` にし、入力 Math.pow(x, 2) で確かめる",
      "suggestion": "build.check.test.js の FORBIDDEN_CASES と同じ形にする。選択肢 1 つごとに「入力 → 期待の表示名」を並べ、各 1 件以上当たることを確かめる表を、LOWER_BOUND・PURE・DOM・EVAL のそれぞれに作る。対象: Math の 17 関数（guidelines §5.2 の列挙）、Map.groupBy、Set の 7 演算、scheduler.yield、Iterator の各形、write／writeln、setAttribute／setAttributeNS、message／messageerror。同じ表示名の行が 2 本ある所（超越関数・Iterator ヘルパー）は、行ごとに区別できる入力を必ず 1 つ入れる。"
    },
    {
      "id": "BREAK-06",
      "severity": "medium",
      "title": "LINT-01 で N2 が名指ししている形のうち、テストに違反の入力・許す入力が無いものがある（self.・top.・parent. の付いた location への代入、名前空間 xhtml の許し）。開発者が自分で足した項目にも、テストの無いものがある",
      "where": "tools/check_dist.mjs:22-26（ALLOWED_NAMESPACE_URLS）・104-105（location の 2 行）、test/tools/build.check.test.js:44-50（FORBIDDEN_CASES の location の分）、fixtures/check/lint01_good.js",
      "evidence": "次の変異が、npm test の 307 件を全部通った:\n- D04: location への代入の前置きから self・top・parent を外す。N2 は「window.・document.・self.・top.・parent.・globalThis. の付いたものも」と書いているのに、テストは window.・document.・globalThis. と素の形しか見ていない\n- D01: 許す名前空間から 'http://www.w3.org/1999/xhtml' を外す。タスクは「名前空間の 3 つの URL は通る」とするが、ソースの good は svg だけ、dist の good は svg・xlink だけを見ている\n- D02・D03: location.hostname・port・pathname・protocol への代入を外す（開発者の申告の 1 にある、仕様より広げた分）\n- D05: location += を外す\n元の実装は、self.location=u・top.location=u・parent.location=u・location.hostname=u・location.port=u・location.pathname=u・location.protocol=u・location+=u のどれも 1 件で拾う。'http://www.w3.org/1999/xhtml' は通す。",
      "repro": "1) tools/check_dist.mjs の `(?:(?:window|document|self|top|parent|globalThis)\\s*\\.\\s*)?location` を `(?:(?:window|document|globalThis)\\s*\\.\\s*)?location` に置き換える。\n2) `node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。\n3) 元に戻し、tools/check_dist.mjs から `  'http://www.w3.org/1999/xhtml',\\n` の行を消して、同じテストを流す。期待: 307 件が全部通る。\n4) 消したまま次を流す: node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/ui/x.js', \\\"// @ts-check\\\\nconst XH = 'http://www.w3.org/1999/xhtml';\\\\n\\\"))\"。期待: LINT-01 が 1 件出る（元の実装なら []）。",
      "suggestion": "FORBIDDEN_CASES に self.location=u・top.location=u・parent.location=u（と、BREAK-01 を直した後の window.top.location=u）を足す。広げた分（location.hostname・port・pathname・protocol、location +=）も 1 件ずつ足すか、仕様に無いのでやめるかを決める。lint01_good.js と dist の「拒まないもの」のテストに、名前空間の 3 つ（svg・xlink・xhtml）を全部並べる。"
    },
    {
      "id": "BREAK-07",
      "severity": "medium",
      "title": "LINT-05 は `@media not (hover: hover)` と `@media (hover: hover), (pointer: coarse)` を「hover の中」と読み、その中の :hover を見逃す（タッチの端末に当たる規則なのに通る）。dblclick などの選択肢のテストも無い",
      "where": "tools/check.mjs:453-475（hoverOutsideMedia。464 行の isHoverMedia の正規表現が `(hover: hover)` を prelude のどこかに含めば真になる）と 482-500（pointerOnlyEvents）",
      "evidence": "lintFile('src/ui/x.css', '@media not (hover: hover) { .a:hover { color: red; } }\\n') の結果は []。'@media (hover: hover), (pointer: coarse) { .a:hover {...} }' も []。比べると '@media (hover: none) {...}'・'@supports (display: grid) {...}'・'.b, .a:hover {...}' は LINT-05 で当たる。\n作業用のコピーで src/styles/main.css に `@media not (hover: hover) { .title-name:hover { color: red; } }` を足しても、`SOURCE_DATE_EPOCH=86400 npm run lint` は exit 0 だった。dist の検査は :hover を見ないので、どの段でも止まらない。\n変異も npm test の 307 件を全部通った:\n- C40: ondblclick の形を外す（元は el.ondblclick = f を拾う）\n- C43: contextmenu の handler の後の確かめを外す（元は `(e) => e.preventDefault() || openMenu()` を拾う）\n- C41: 安全側に倒れる変異。許す形 `e => e.preventDefault()` の正規表現を消しても落ちない",
      "repro": "1) node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; for (const c of ['@media not (hover: hover) { .a:hover { color: red; } }\\\\n','@media (hover: hover), (pointer: coarse) { .a:hover { color: red; } }\\\\n']) console.log(lintFile('src/ui/x.css', c))\"。期待: どちらも []。\n2) tools/check.mjs の `/\\bondblclick\\b|['\"`]dblclick['\"`]/g` を `/['\"`]dblclick['\"`]/g` に置き換え、`node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。",
      "suggestion": "実装の直し: hover の中と読むのは、media query の並びの全部の項が `(hover: hover)` を含み、not が付いていないときだけにする（`,` で分けた各項を調べる。`not` や `only` の付いた形は外と読む）。テストを足す: not の形と、並びの形の :hover が当たること。el.ondblclick、contextmenu の `|| 他の処理` の形、許す形の `e => e.preventDefault()`、入れ子の @media (hover: hover) の中の :hover が当たらないこと。"
    },
    {
      "id": "BREAK-08",
      "severity": "low",
      "title": "字句の読み違いで、後ろが黙って空白になり、どの規則にも当たらなくなる（後置の ++ の後の \"/\"、\")\" の後の正規表現の中の \"/*\"）。npm run lint が緑のまま",
      "where": "tools/check.mjs:155-268（scanJs。263 行の isRegexAllowed = c !== ')' && c !== ']' と、++・-- の後の扱い）",
      "evidence": "作業用のコピーで、2 つのファイルを足して `SOURCE_DATE_EPOCH=86400 npm run lint` を流した。結果は exit 0 で、LINT-01・LINT-08 とも「合格」:\n- src/core/lexProbe.js: `a++ / 2; const r = Math.random() / 3;`。++ の後の \"/\" を正規表現の始まりと読み、Math.random を隠す。tsc はこれを止めない\n- src/app/lexProbe2.js: `if (ok) /[/*]/.test(s);` の次の行に `return fetch(s);`。\")\" の後をわり算と読むので、正規表現の中の \"/*\" をブロックのコメントの始まりと読み、ファイルの終わりまで空白にする\nlintFile の直接の呼び出しでも、どちらも []。\n変異 C62（\"]\" の後の \"/\" を正規表現とみなす）も npm test の 307 件を全部通った。元の実装は `const s = a[0] / 2; const w = window / 1;`（core）を LINT-08 で拾うので、テストの穴。",
      "repro": "1) node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/core/x.js', '// @ts-check\\\\nlet a = 1;\\\\na++ / 2; const r = Math.random() / 3;\\\\n')); console.log(lintFile('src/app/x.js', '// @ts-check\\\\nif (ok) /[/*]/.test(s);\\\\nfetch(u);\\\\n'))\"。期待: どちらも []。\n2) tools/check.mjs の `if (!/\\s/.test(c)) isRegexAllowed = c !== ')' && c !== ']';` を `if (!/\\s/.test(c)) isRegexAllowed = c !== ')';` に置き換え、`node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。",
      "suggestion": "++・-- の後は isRegexAllowed=false にする（前置と後置の区別は、直前の字句が式の終わりかどうかで見る）。\")\" の後は、対応する \"(\" の直前が if・while・for・with なら正規表現を許す（括弧の深さの積み上げで覚える）。コメントが閉じないままファイルの終わりまで行ったら LINT-14 などで警告にし、黙って空白にしない。テストを足す: a++ / 2、arr[0] / 2、if (x) /re/.test(s) の後の行の違反が当たること。"
    },
    {
      "id": "BREAK-09",
      "severity": "low",
      "title": "LINT-10・11・12・13・14 で選択肢のテストが無いもの（変異が生き残る）と、正規表現が見逃す形（console?.log・export { default } from・(0, eval)・globalThis.Function）",
      "where": "tools/check.mjs:400-404（EVAL_FORBIDDEN）・624-631（LINT-11）・508-517・668（LINT-12）・528（LINT-13）・583（LINT-14）",
      "evidence": "次の変異が npm test の 307 件を全部通った。元の実装はどの入力も正しく拾う:\n- C50: console['log'] の形を外す（元は console['log'](x) を LINT-11 で拾う）\n- C51: 副作用の import '../match/runner.js' を見ない（元は ui で LINT-12）\n- C52: choices = 'off' の代入の形を見ない（元は app で LINT-12）\n- C54: /// @ts-ignore を見ない（元は LINT-14）\n- C56: h ( 'input' のような空白入りを見ない（元は LINT-13）\n元の実装でも見逃す形（lintFile の結果が []）:\n- console?.log(x)\n- export { default } from './y.js'（default の再エクスポート）\n- (0, eval)(s)\n- globalThis.Function('a', s)\neval と Function は CSP（script-src に unsafe-eval が無い）が止める。",
      "repro": "1) tools/check.mjs の `(?<![\\w$.])console\\s*(?:\\.\\s*[A-Za-z_$]|\\[)` を `(?<![\\w$.])console\\s*(?:\\.\\s*[A-Za-z_$])` に置き換え、`node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。\n2) 見逃す形の確かめ: node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; for (const b of ['console?.log(x);', \\\"export { default } from './y.js';\\\", '(0, eval)(s);', \\\"globalThis.Function('a', s);\\\"]) console.log(b, lintFile('src/ui/x.js', '// @ts-check\\\\n' + b + '\\\\n'))\"。期待: どれも []。",
      "suggestion": "テストを足す: 上の 5 つの変異の入力を fixtures の *_bad に 1 行ずつ足す。正規表現の直し（仕様の直し。§1.4 の各行は形を列挙していない）: console は `console\\s*(?:\\?\\.|\\.|\\[)`、default export は `export\\s*\\{[^}]*\\bdefault\\b[^}]*\\}`、Function は `(?<![\\w$])` に緩めて globalThis.Function も拾う、eval は `\\beval\\s*\\)` も拾う、を検討する。"
    },
    {
      "id": "BREAK-10",
      "severity": "low",
      "title": "TL-01 の判定の 3 つの分岐のうち 2 つ（path.relative が絶対パスになる別のドライブと、根が git の根のちょうど 1 つ上の '..'）を消してもテストが落ちない。'..' の分岐は本物の git でも通る",
      "where": "tools/gate.mjs:121、test/tools/gate.test.js:159-185・397-412",
      "evidence": "変異 G01（`path.isAbsolute(relRaw) ||` を消す）と変異 G02（`prefixRaw === '..' ||` を消す）は、どちらも npm test の 307 件を全部通った。G03（startsWith('../') を消す）は落ちた。\n'..' の分岐に本物の git で入れることを確かめた。scratchpad の BREAK/fx_g02 に、根 P と、その子 P/sub の git リポジトリを作った。GIT_DIR=P/sub/.git・GIT_WORK_TREE=P/sub を付けて collectChangedPaths({projectRoot: P}) を呼ぶと、元の実装は ok:false（「プロジェクトの根が git の作業ツリーの外」）で full になる。G02 の変異では prefix が '../' になって、どのパスにも当たらず ok:true・paths [] になり、quick に倒れる。\n本物の gate も確かめた。外のリポジトリを GIT_DIR・GIT_WORK_TREE で指したまま `node tools/gate.mjs check --skip=e2e` を流すと、② に「full に倒した: プロジェクトの根が git の作業ツリーの外…」と出て合格。外のリポジトリのコミットは増えていない。TL-01 そのものは直っている。",
      "repro": "1) tools/gate.mjs の `if (path.isAbsolute(relRaw) || prefixRaw === '..' ||` を `if (path.isAbsolute(relRaw) ||` に置き換え、`node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。\n2) 同じ文字列を `if (prefixRaw === '..' ||` に置き換え、同じテストを流す。期待: 307 件が全部通る。",
      "suggestion": "偽の git のケースを 2 つ足す: (a) rev-parse が path.resolve('/a/game/sub') を返し、projectRoot が path.resolve('/a/game') のとき ok:false（'..'）。(b) Windows でだけ、rev-parse が 'D:\\\\x' を返し、projectRoot が 'C:\\\\y' のとき ok:false（別のドライブ）。"
    },
    {
      "id": "BREAK-11",
      "severity": "low",
      "title": "テストが期待を実装の定数や同じ式から作っている（CHECK_RULES・canonicalPath）。CHECK_RULES から規則を 1 つ外すと、その規則の誤りは表から消えるのに、どのテストも落ちない",
      "where": "test/tools/check.test.js:446（`1 + CHECK_RULES.length + 2`）・477（`for (const rule of CHECK_RULES)`）、tools/check.mjs:46-58・864-876、test/tools/mainEntry.test.js:81",
      "evidence": "変異 C63（CHECK_RULES から 'LINT-13' を外す）は npm test の 307 件を全部通った。外すと、formatCheckFindings は LINT-13 の行を出さない。誤りがあれば終了コードは 1 になるが、表に理由が出ない。テストは表の行数と「全部合格」の確かめを CHECK_RULES そのものから作っているので、外したことに気づかない。\nmainEntry.test.js:81 の canonicalPath のテストは、期待を `path.resolve(missing).toLowerCase()` と、実装と同じ式で作っている。小文字化を消す変異 E01 は別のテストで落ちたので、実害は小さい。\n変異 C61（警告だけでも終了コード 1 にする）も 307 件で生き残った。今は check.mjs の 911 行の警告があるので npm run lint が落ちて気づくが、テストには「警告だけなら 0」のケースが無い。",
      "repro": "1) tools/check.mjs の `  'LINT-13',\\n  'LINT-14',\\n]);` を `  'LINT-14',\\n]);` に置き換え、`node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"` を流す。期待: 307 件が全部通る。\n2) 置き換えたまま、P/src/ui/x.js に fixtures/check/lint13_bad.js の中身を置き、`node tools/check.mjs --root P` を流す。期待: 終了コードは 1 だが、表に LINT-13 の行も誤りの場所も出ない。",
      "suggestion": "規則の一覧を、テストの中に手で書いた並び（['LINT-01','LINT-05',…,'LINT-14']）で deepEqual する。formatCheckFindings の行数の期待も手で数えた数（14 など）にする。canonicalPath の期待は、手で書いた小文字のパスの文字列にする。警告だけのプロジェクト（601 行のファイル 1 つ）をコマンドで流し、終了コード 0 と「警告」の表示を確かめるテストを足す。"
    }
  ],
  "checked": [
    "規則の表を 1 行ずつ消して、テストが落ちるかを見た。LOWER_BOUND_FORBIDDEN は 9 行のうち 8 行、PURE_FORBIDDEN は 16 行のうち 15 行、DOM_FORBIDDEN は 12 行全部、EVAL_FORBIDDEN は 3 行全部、EXTERNAL_FORBIDDEN は 22 行全部でテストが落ちた。生き残った 2 行は BREAK-05 に書いた。dist 側の 22 行の表示名の並びは build.check.test.js に手で書いてあり、行を消せば必ず落ちる",
    "落ちた変異（テストは役に立っている）: check.mjs の tools/sim の範囲、requestIdleCallback の行、performance の行、new Date( の行、core/text.js の例外を広げる形、isPureModule から match を外す形、eval の行、app の LINT-12、autocapitalize の必須、export default の形、ui→app を許す形、test/unit からの node: の扱い。check_dist.mjs の ws・wss、dev と本番の EventSource の扱い、LINT-02 の U+0000、\\\\ホスト、接頭辞つきの RTC、引用符の無い turn: の誤検知、data: URI の入れ子。build.mjs の <!-- の BuildError、</SCRIPT の大文字、--dev の既定の出力先。gate.mjs の startsWith('../')。entry.mjs の小文字化、unknown、realpath",
    "生き残った変異は全部、npm test と同じ全部のテスト（test/unit と test/tools、307 件）で流し直し、生き残ることを確かめた。どの回の後も、5 つの道具のファイルの SHA-256 は始める前と同じだった（ログの最後の行が「元と同じ」）。コピーの git status も変わっていない",
    "誤検知の側: 今の src・dist・tools・test は新しい規則で落ちない。.git のあるコピーで `npm run check -- --skip=e2e` を流すと、① lint 5.9 秒合格、② quick 20.1 秒合格、合計 26.4 秒で全部合格。indexedDB.open(、location.protocol === 'https:'、名前空間の 3 つ（svg・xlink・xhtml。テンプレートの中を含む）は、ソースの LINT-01 で当たらない。dialog.open(・location.href === ・location == ・new URL('./', location.href) も当たらない",
    "TL-01・DEF-001: 外のリポジトリを GIT_DIR・GIT_WORK_TREE で指したまま、本物の `node tools/gate.mjs check --skip=e2e` を流した（git の無いコピーで、SOURCE_DATE_EPOCH=86400）。② に「full に倒した: プロジェクトの根が git の作業ツリーの外…」と出て合格。外のリポジトリのコミットは増えていない。git の根の子を GIT_WORK_TREE にした '..' の形も、元の実装は ok:false",
    "AC-T1a-02: HEAD 1ce6c35 の道具（コピーの git archive）と、今の作業ツリーの道具で、同じ src を SOURCE_DATE_EPOCH=86400 でビルドした。dist/index.html の SHA-256 はどちらも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 で一致。--dev のビルドもどちらも 5b1701cc1523b26e7cddd30b49918be34b8b88c96bc6923ec59d08cbd4e9e2b1 で一致。--dev の既定の出力先は out/dev（index.html と build-report.json）",
    "AC-T1a-03・LINT-02: escapeInlineScript は </script だけを置き換え、<!-- が残ると assembleHtml が BuildError を出す（壊すとテストが落ちる）。dist の script の本文の U+0000・<!-- の検査も、壊すとテストが落ちる",
    "AC-T1a-04: `node tools/check.mjs` は約 0.9 秒、lint 全体は 6〜7 秒（60 秒の内）。check.test.js は 41 件。test/tools/fixtures の下に *.test.js の名前のファイルは無い",
    "DEF-002・SPEC-08: build.mjs は 580 行、gate.mjs は 528 行（分けていない）。check_dist.mjs が import するのは budget.mjs と icon.mjs だけ",
    "C:\\dev\\g_boxing は読むだけにした（git は status・diff・log だけ）。ビルドと変異は scratchpad\\wf\\impl_T1a-2\\BREAK\\repo（.git 付きのコピー）と BREAK\\probe（.git の無いコピー）の中だけで行った。probe には、探りのために足したファイルが残っている: src/match/runner.js・src/ui/runnerUser.js・src/core/lexProbe.js・src/app/lexProbe2.js・.base_head/。boot.js と main.css は元に戻した",
    "変異の台本と結果のログの場所: BREAK\\mut.mjs、mutations1.mjs、mutations_rows.mjs、mutations_full.mjs、rows.log、m1.log、full.log、probe1.log"
  ],
  "notChecked": [
    "E2E（指示どおり回していない。AC-T1a-08・09・13 の E2E の分は確かめていない）",
    "TL-01 の別のドライブの分岐（G01）は、本物の git では確かめていない（このマシンのドライブが 1 つのため）。偽の git では、分岐を消してもテストが落ちないことだけを確かめた",
    "今回は変異を入れていないもの: サイズ予算（budget.mjs）、カバレッジの判定（coverage.mjs）、serve のパスの正規化、TL-01 以外の gate の段の判定",
    "LINT-03・04・15 を check_dist.mjs に移した後の検査の壊し試験（行ごとの変異）はしていない。dist の SHA の一致が示すのはビルドの出力が変わらないことで、検査の側が正しいことではない。build.check.test.js のそれぞれのケースが通ることだけを見た",
    "大文字と小文字を区別するファイルシステム（Linux・macOS）での動き（matchesPattern・canonicalPath・layerOf のパスの比較）",
    "開発者の mutate.log にある 10 個の変異を、同じ形で流し直してはいない（自分で別の変異を 100 個あまり流した）",
    "{https:!0} の誤検知と /\\ホスト の見逃しは、開発者が questions で申告済みなので、指摘から外した"
  ]
}
```

## 最後のテキスト

Now a generator for row-by-row deletions of every rule table.
