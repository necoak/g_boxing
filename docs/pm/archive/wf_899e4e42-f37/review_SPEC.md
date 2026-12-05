# review:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a8ca1a1fdebb236b8
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:35:07.588Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SPEC-01",
      "severity": "medium",
      "title": "LINT-12（ui・audio から match/runner.js の import の禁止、T-13）は、拡張子を省いた import ですり抜ける。esbuild はそれを解決して runner.js を ui に束ねる。申告なし",
      "where": "tools/check.mjs:508-517（runnerImports は指定子の文字列を path.posix.normalize して 'src/match/runner.js' と比べるだけ）・666。guidelines §6.5 T-13、03 §13 規約 2",
      "evidence": "lintFile('src/ui/x.js', \"// @ts-check\\nimport { run } from '../match/runner';\\n\") の結果は []。'../match/runner.js' と書けば [\"LINT-12:2\"] になる。src/match/runner.js・src/ui/screen.js（import { run } from '../match/runner'）・src/app/boot.js の 3 ファイルの小さなプロジェクトに `node tools/check.mjs --root <mini>` を当てると、LINT-07 も LINT-12 も「合格」で終了コード 0。同じプロジェクトを esbuild でバンドルすると、metafile の src/ui/screen.js の imports は [{\"path\":\"src/match/runner.js\",\"kind\":\"import-statement\",\"original\":\"../match/runner\"}] で、出力に function run が入る。拡張子の省略を禁じる 03 §13 規約 2 を見る lint の規則は無い。tsconfig の moduleResolution: Bundler も省略を許すので、LINT-12 が当てにしている前提（指定子に .js がある）は機械では守られていない。LINT-07 は ui→match を許すので、ここも止めない。",
      "repro": "1) C:\\dev\\g_boxing をスクラッチにコピーし（node_modules は除く）、コピーの中で npm ci。2) コピーの外に小さなプロジェクト M を作る。M/src/match/runner.js は \"// @ts-check\\nexport function run() { return 1; }\\n\"、M/src/ui/screen.js は \"// @ts-check\\nimport { run } from '../match/runner';\\nexport const s = () => run();\\n\"、M/src/app/boot.js は \"// @ts-check\\nimport { s } from '../ui/screen.js';\\nexport const v = s();\\n\"。3) コピーで `node tools/check.mjs --root <M の絶対パス>` を動かす。期待は LINT-12 不合格・終了コード 1、実際は全部「合格」で終了コード 0。4) screen.js の指定子を '../match/runner.js' に変えると LINT-12 不合格になる（比べるため）。5) 1 行で確かめる形: `node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/ui/x.js', \\\"// @ts-check\\nimport { run } from '../match/runner';\\n\\\"))\"` が [] を出す。",
      "suggestion": "LINT-12 の runner の規則を、LINT-07 が作る esbuild の metafile のグラフ（解決した後のパス。imports[].path）で判定する。from が src/ui/・src/audio/ で、to が src/match/runner.js なら誤りにする。esbuild の構文の情報を使う形なので、T1_spec §1.4 の範囲の中で済む。check.test.js には拡張子なしの指定子のケースを足す（graph_bad に ui→'../match/runner' を 1 本足す形）。あわせて、03 §13 規約 2（.js を省かない）を lint で見るかをテックリードが決める（仕様の直しの候補）。"
    },
    {
      "id": "SPEC-02",
      "severity": "low",
      "title": "LINT-11 の default export の検査が、export { default } from・export * as default from・export { a as 'default' } の 3 つの形を見逃す（03 §13 規約 2「named export のみ」）。申告なし",
      "where": "tools/check.mjs:623-627（正規表現は /\\bexport\\s+default\\b|\\bexport\\s*\\{[^}]*\\bas\\s+default\\b/ だけ）",
      "evidence": "lintFile('src/ui/x.js', …) に当てた結果: \"export { default } from './y.js';\" は []、\"export * as default from './y.js';\" は []、\"const a = 1;\\nexport { a as 'default' };\" は []（bare の形では文字列の中身が空白になるため）。比べると \"export { a as default };\" は [\"LINT-11:3\"]。3 つの形を entryPoints にして esbuild の metafile を作ると、outputs[…].exports はどれも [\"default\"] で、default export があることは esbuild が知っている。",
      "repro": "コピーで `node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; for (const t of ['// @ts-check\\nexport { default } from \\'./y.js\\';\\n', '// @ts-check\\nexport * as default from \\'./y.js\\';\\n', '// @ts-check\\nconst a = 1;\\nexport { a as \\'default\\' };\\n']) console.log(lintFile('src/ui/x.js', t))\"` を動かす。期待はどれも LINT-11 の誤りが 1 件、実際は 3 つとも []。",
      "suggestion": "default export の判定を、esbuild の metafile の outputs[].exports に 'default' があるかに変える。LINT-07 で src・test/unit の各ファイルを entryPoints にして作っているので、そこで一緒に見られる（tools・test・playwright.config.mjs は今の正規表現のままでよい）。または正規表現に `export\\s*\\{[^}]*\\bdefault\\b` と `export\\s*\\*\\s*as\\s+default` を足し、文字列の export 名は code の形で見る。lint11_bad.js に 3 つの形を足す。"
    },
    {
      "id": "SPEC-03",
      "severity": "low",
      "title": "新しく書いた tools/check.mjs が 911 行で、lint に LINT-11 の警告が常に出る。自分の検査のテストがその警告を期待値として固めている（申告済み。allowedPaths に分ける先が無かった）",
      "where": "tools/check.mjs（911 行）、test/tools/check.test.js:328-337（own の結果を ['LINT-11:warn'] と deepEqual）、tools/workflows/args/impl_T1a-2.json の allowedPaths、guidelines §5.1（400 行で分割を検討、600 行で警告）、DEF-002",
      "evidence": "wc -l の結果は tools/check.mjs 911・check_dist.mjs 559・build.mjs 580・gate.mjs 528・entry.mjs 51。コピーで `npm run lint` を動かすと「LINT-11 警告 - 警告: tools/check.mjs: 911 行（600 行を超えた。分割を検討する）」が出る（緑のまま）。DEF-002 は「build.mjs が LINT-11 の 600 行の線を超える」を直す欠陥だった。build.mjs は 580 行になったが、同じ警告が別のファイルで出続ける。allowedPaths は tools/check.mjs・check_dist.mjs・entry.mjs だけで、tools/check_lex.mjs などは入っていない（開発者の申告のとおり）。check.test.js:335 は ['LINT-11:warn'] を期待しているので、後で分けるとこのテストも直す必要がある。",
      "repro": "1) コピーで `wc -l tools/check.mjs`（911）。2) `npm run lint` の出力の LINT-11 の行を見る。3) test/tools/check.test.js の 328〜337 行で、期待値が ['LINT-11:warn'] であることを確かめる。4) `git show HEAD:tools/workflows/args/impl_T1a-2.json` の allowedPaths に、分ける先の新しい tools/*.mjs が無いことを確かめる。",
      "suggestion": "仕様の直し（テックリード）: 開発者の案どおり、tools/check_lex.mjs（scanJs・scanCss・stripHtmlComments）と tools/check_graph.mjs（layerOf・ALLOWED_IMPORTS・lintImportGraph・findCycles）に分けることを許す。どちらも tools/*.mjs の直下なので、§1.4 の範囲・.gitattributes・tsconfig は変えずに済む。分けたら check.test.js:335 の期待値を [] にする。今回は分けずに受け入れるなら、警告を残す期限（T1b の前など）を決めて DEF-002 の解決の記録に書く。"
    },
    {
      "id": "SPEC-04",
      "severity": "low",
      "title": "scanJs が 114 行の 1 つの関数で、guidelines §5.1 の「1 関数 80 行を超えたらレビューで理由を聞く」に当たる。理由はコメントにも申告にも無い",
      "where": "tools/check.mjs:155-268（export function scanJs）",
      "evidence": "トップレベルの関数の長さを awk で数えると、80 行を超えるのは tools/check.mjs:155 の scanJs（114 行）だけ。tools/check_dist.mjs・build.mjs・gate.mjs・entry.mjs・test/tools/check.test.js には 80 行を超える関数は無い（checkCsp は 71 行、lintFile は 74 行）。",
      "repro": "コピーで `awk '/^(export )?(async )?function [A-Za-z_]+/ {n=$0; s=NR} /^}/ { if (s) { if (NR-s+1>80) print FILENAME\":\"s\" \"NR-s+1; s=0 } }' tools/check.mjs` を動かすと「tools/check.mjs:155 114」が出る。",
      "suggestion": "文字列・テンプレート・正規表現・語・括弧の各分岐を小さな関数（readString・readRegex など）に出して 80 行以下にする。SPEC-03 で check_lex.mjs に分けるときに一緒にやる。分けないなら、理由（字句の状態機械を 1 か所で読めるようにする、など）をコメントに書く。"
    },
    {
      "id": "SPEC-05",
      "severity": "low",
      "title": "check の段の表の ① の名前が「① lint（tsc×3・dist の検査）」のままで、新しく足したソースの静的検査（check.mjs）が名前に出ない（申告済み）",
      "where": "tools/gate.mjs:337（STAGE_LABELS.lint）、package.json の lint、guidelines §10 の ①",
      "evidence": "package.json の lint は `node tools/check.mjs && tsc … && node tools/build.mjs --check-dist` に変わった。一方、`npm run check -- --skip=e2e` の表は「| ① lint（tsc×3・dist の検査） | 5.6 秒 | 合格 |」のまま。guidelines §10 では ① の 1 番目が tools/check.mjs（静的検査）。check.mjs の誤りで ① が不合格になったとき、表の名前では原因の段がたどれない。gate.mjs は filesChanged に入っていて、直すのは 1 行で済む。",
      "repro": "コピーで `npm run check -- --skip=e2e` を動かし、表の ① の行の名前と package.json の scripts.lint の中身を見比べる。",
      "suggestion": "STAGE_LABELS.lint を「① lint（静的検査・tsc×3・dist の検査）」にする（gate.stages.test.js などで名前を固めているなら、そこも合わせる）。"
    },
    {
      "id": "SPEC-06",
      "severity": "low",
      "title": "check.mjs は対象のファイルが 0 件でも全部「合格」で終了コード 0 になる。listLintTargets の catch は、コメントの「無いフォルダ」より広く、readdir のどの誤りも黙って飛ばす",
      "where": "tools/check.mjs:104-129（listLintTargets。111-115 の catch { return; }）、841-856、guidelines §5.6",
      "evidence": "コピーで `node tools/check.mjs --root docs` を動かすと「ソースの静的検査（…対象 0 ファイル）」で全部の規則が「合格」になり、終了コード 0。空のフォルダを --root にしても同じ（0 ファイル・終了コード 0）。catch は ENOENT だけでなく EACCES・ENOTDIR なども飲み込むので、src の下の 1 フォルダが読めなくても、そこを黙って検査しない。--root はテスト用の引数（申告済み）なので、実害は小さい。",
      "repro": "コピーで `node tools/check.mjs --root docs; echo $?` を動かす。期待は「対象が無い」の誤りで終了コード 1、実際は 0 ファイル・全部合格・終了コード 0。",
      "suggestion": "catch では e.code === 'ENOENT' のときだけ飛ばし、ほかの誤りは投げ直す。runSourceCheck で src/ に対象のファイルが 1 つも無ければ誤りにする（根の指定違いで黙って緑にしない。TL-01 と同じ考え方）。"
    },
    {
      "id": "SPEC-07",
      "severity": "low",
      "title": "ソースの検査が見るファイルの種類が .js・.mjs・.css・.html だけ。src/index.html の <style> の :hover は LINT-05 に当たらず、src の .json（esbuild が既定で束ねる）は LINT-01 で見ない。HTML の <style> の分は申告に無い",
      "where": "tools/check.mjs:61（TEXT_EXTENSIONS）・646（LINT-05 の :hover は css のときだけ）、T1_spec §1.4 の LINT-05",
      "evidence": "lintFile('src/index.html', '<!doctype html>\\n<style>a:hover{color:red}</style>\\n') の結果は []。同じ規則を src/ui/x.css に当てると [\"LINT-05:1\"]。dist の検査（check_dist.mjs）にも :hover の検査は無いので、index.html に書いた <style> の :hover はどこでも止まらない。lintFile('src/data/x.json', '{\"u\":\"https://evil.example/x\"}') も [] になる。ただしこちらは束ねた後の dist の LINT-01 が拾う。申告されているのは「JS の中の CSS の文字列は見ない」だけ。",
      "repro": "コピーで `node --input-type=module -e \"import {lintFile} from './tools/check.mjs'; console.log(lintFile('src/index.html', '<!doctype html>\\n<style>a:hover{color:red}</style>\\n'), lintFile('src/ui/x.css', 'a:hover{color:red}\\n'))\"` を動かす。前者は []、後者は LINT-05 の誤りが 1 件。",
      "suggestion": ".html では <style>…</style> の中身を scanCss に通してから hoverOutsideMedia を当てる（位置は元の HTML の位置に直す）。src の下の知らない拡張子（.json・.cjs・.jsx など）は、LINT-01 の scanExternal を当てるか、LINT-07 の「層の決まらない場所」と同じく誤りにするかを決め、申告に書く。"
    },
    {
      "id": "SPEC-08",
      "severity": "low",
      "title": "test/unit/app.boot.test.js が、計算した URL の動的 import で src/app/boot.js（DOM・performance を使う）を読む。guidelines §5.2 の test/unit の行に反するが、LINT-07 のグラフには出ない（申告済み。質問 3）",
      "where": "test/unit/app.boot.test.js:5・10-12（BOOT_URL = new URL('../../src/app/boot.js', import.meta.url)、await import(BOOT_URL)）、guidelines §5.2（test/unit は app を import しない）",
      "evidence": "grep すると 10 行目が `const BOOT_URL = new URL('../../src/app/boot.js', import.meta.url).href;`、12 行目が `const { boot, BootError } = await import(BOOT_URL);`。5 行目のコメントは「計算した URL で import して node の型検査に boot.js を引き込まない」で、静的な解析から外すことを意図している。lintImportGraph は esbuild の静的なグラフだけを見るので、LINT-07 は合格になる。T1a-1 のファイルで、notes の「T1a-1 のファイルが新しい規則に当たったら直す」には形の上で当たらない。",
      "repro": "`grep -n \"import\\|BOOT_URL\" C:/dev/g_boxing/test/unit/app.boot.test.js` で 10〜12 行を見る。コピーで `npm run lint` を動かすと LINT-07 は「合格」。",
      "suggestion": "仕様の直し（テックリード）: (a) §5.2 の test/unit の行に「app/boot.js の起動の最小のテストだけは例外」と書き、check.mjs に例外の定数を 1 か所置く。または (b) このテストを E2E（スモーク）に移し、test/unit から app を外す。あわせて、test/unit の動的 import（import( に文字列のリテラルでない引数を渡すもの）を LINT-07 で誤りにするかを決める。"
    },
    {
      "id": "SPEC-09",
      "severity": "low",
      "title": "仕様が名前を決めた tools/check_dist.mjs は snake_case で、03 §13 規約 12「ファイルは camelCase.js」と食い違う",
      "where": "tools/check_dist.mjs、T1_spec §1.1 v0.9.6 の ①、code_T1a-1 のレビュー §4.2 の SPEC-08、03 §13 規約 12、guidelines §5.3",
      "evidence": "03 §13 の表の 12 は「名前: 関数・変数は camelCase、型（typedef）は PascalCase、定数は UPPER_SNAKE、ファイルは camelCase.js」。新しいファイルの名前は check_dist.mjs で、テックリードの決定（レビュー §4.2）と T1_spec v0.9.6 §1.1 がこの名前を指定している。開発者は仕様どおりに作っただけで、実装の誤りではない。",
      "repro": "`grep -n \"ファイルは camelCase\" C:/dev/g_boxing/docs/03_tech_design.md` と `ls C:/dev/g_boxing/tools/*.mjs` を見比べる。",
      "suggestion": "仕様の直し（テックリード）: 03 §13 規約 12 を src/ に限ると書く（tools は snake_case を許す）か、名前を checkDist.mjs に変える。決めた方を T1_spec と guidelines §5.3 にそろえる。src/data/strings_ja.js も同じ形で食い違っているので、一緒に決める。"
    }
  ],
  "checked": [
    "コピー（SPEC\\repo、HEAD 1ce6c35＋作業ツリーの T1a-2 の変更、npm ci 済み）で `npm run lint`: 終了コード 0、13.3 秒（60 秒以内）。ソースの検査は対象 35 ファイルで、LINT-01・05〜10・12〜14 が合格、LINT-11 は警告 1 件（check.mjs の 911 行）だけ。tsc×3 と dist の検査（LINT-01・02・03・04・15）も合格",
    "コピーで `npm run check -- --skip=e2e`: 合計 26.2 秒で合格。② は quick で、tests 307・pass 307・fail 0。③・④ は「省略」と出る",
    "AC-T1a-02 の dist の SHA-256: 同じ HEAD（1ce6c35）の `git archive` の展開と作業ツリーのコピーを、どちらも SOURCE_DATE_EPOCH=86400 でビルドした。2 つとも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 で一致し、開発者の申告の値とも同じ",
    "package.json の差分は scripts.lint の 1 行だけ（check.mjs を先頭に足した）。version 0.1.0・engines・devDependencies の 4 つ（exact）は変わらず、dependencies は無い。package-lock.json・.gitignore（out/ あり）・.gitattributes・tsconfig×3・playwright.config.mjs は変わっていない",
    "範囲の外を作っていないこと: src/・test/e2e/・tsconfig・.gitattributes に変更なし。resolveBuildTime は `git log -1 --format=%ct` のまま（T1c-1 の `-- .`・0 への退避を先取りしていない）。serve.mjs は entry.mjs への置き換えだけで、--root の制限（T1c-2）は入っていない。E2E の WebRTC の網（T1c-1）も無い",
    "分けた先と行数: build.mjs 580（600 以下）・check_dist.mjs 559・entry.mjs 51・gate.mjs 528（分けていない）・coverage.mjs 387・serve.mjs 322。分けた先はどれも tools/*.mjs の直下。check_dist.mjs が import するのは budget.mjs・icon.mjs だけ（葉）。canonicalPath・entryState の定義は entry.mjs にしかなく、build・check・coverage・gate・serve が isMainEntry を使う",
    "default export の例外: DEFAULT_EXPORT_ALLOWED = ['playwright.config.mjs'] の定数 1 か所だけ（check.mjs:40）。tools/playwright.config.mjs は例外にならず LINT-11 に当たることを probe で確かめた。根の playwright.config.mjs の console は LINT-11 に当たる（tools/・test/ だけを除く仕様どおり）",
    "規則ごとの対象: lintFile は 641 行の `if (!isSrc) return findings;` で、製品のコードの規則（LINT-01・05・06・08・09・10・12・13）を src/** の外に当てない。LINT-08 は isPureModule（core・match・portrait〔render.js 以外〕・*.calc.js）、LINT-12 は ui・audio（runner）と app・ui（choices）だけ。LINT-11・14 は範囲の全部（tools・test・playwright.config.mjs を含む）",
    "LINT_EXCLUDES は tsconfig.node.json の exclude から node_modules を除いたものと同じ（テストあり）。LINT_SCOPE に playwright.config.mjs がある",
    "LINT-01 の一覧（EXTERNAL_FORBIDDEN の 22 行と URL の 2 つの正規表現）を guidelines §4.1 N2 v1.5 の項目ごとに突き合わせた（WebRTC の接頭辞・stuns/turns・mailto/sms/tel・location への直接の代入と接頭辞・open( と接頭辞・meta refresh・// の無い URL・\\ の URL・ドットの無い //ホスト・名前空間の 3 つの URL だけを許す）。dist（checkExternal）とソース（check.mjs の scanExternal）が同じ定数を使う",
    "AC-T1a-03・§4 ①: escapeInlineScript は </script だけを置き換え、<!-- が残れば assembleHtml が BuildError で止める（開発のビルドの DEV_RELOAD_SCRIPT も同じ道を通る）。文字列・u フラグの正規表現・勧める書き方のテストがある。§4 ②: checkCsp が script の本文の U+0000・<!-- を LINT-02 の誤りにする（build.check.test.js:161-170）",
    "§4 ④・AC-T1a-11: DEV_OUT_DIR = 'out/dev'。parseBuildArgs(['--dev']).outDir は根の out/dev で、--out は前でも後でも効く（build.cli.test.js）",
    "TL-01・DEF-001: collectChangedPaths は、根からの相対が絶対パスか '..'・'../' で始まるとき ok:false と理由を返す（'..x' は外と取り違えない）。偽の git と本物の git（GIT_DIR・GIT_WORK_TREE）のテストがある。再現テストを先に書いたこと: def001_red.log（06:45:11、fail 2）が def001_green.log（06:45:31、29/29）より前",
    "test/tools/fixtures/ に *.test.js の名前のファイルは無い（find の結果が空。61 ファイル）。README.md で対象外であることを書いている",
    "規約: 新しいファイル（check.mjs・check_dist.mjs・entry.mjs・check.test.js）は、先頭が // @ts-check、export に JSDoc、named export だけ。空の catch は無い（無視するものには「意図的に無視」のコメント）。コメントは日本語。依存（npm のパッケージ）は足していない",
    "申告の照合: deviations の LINT-08 を広げたもの（asin など・toLocale*・Date(・.normalize(）、LINT-14 を .mjs に当てること、LINT-05 の :hover は .css だけ、LINT-07 で test/unit から node: を許すこと、render.js の層、--root、911 行は、どれもコードと一致する",
    "LINT-08 のすり抜けの候補（core で globalThis.performance・self.document）は、tsconfig.core（lib ES2022・types []）の tsc が TS7017・TS2304 で止めることを probe で確かめた（2 段目の網があるので指摘にしない）"
  ],
  "notChecked": [
    "E2E（指示どおり回していない）。AC-T1a-08・09・13 は開発者の申告（ポート 4392 で 60 passed）を読んだだけ",
    "core.autocrlf=true の新しい clone での dist の SHA の一致（DET の観点）",
    "規則ごとの変異の壊し試験（BREAK の観点）。開発者の mutate.log は読んでいない",
    "61 個の fixtures の中身を 1 行ずつ読むこと。テストの期待値の行番号を通して見ただけ",
    "ジャンクション・シンボリックリンクを経由した入口の手での確認。mainEntry.test.js が npm test の中で pass したことだけを見た",
    "セキュリティの観点のすり抜け（SEC の観点に回す）: probe で、window.open?.(u) と location['href'] = u が LINT-01 に当たらないこと（どちらも []）を見た。深くは調べていない",
    "開発者の質問 1（check.mjs の分け方）・2（render.js の層）・4（*.calc.js の層）・5（out/dev の配信）・6（URL の形の既知の穴）の妥当性の判断は、仕様の持ち主（テックリード）に任せる。3 は SPEC-08 で扱った",
    "T1_spec は作業中に v0.9.7（c5ffd7b）へ上がった。T1b の §2.1 の細目だけと読み、§1 との差分は確かめていない"
  ]
}
```
