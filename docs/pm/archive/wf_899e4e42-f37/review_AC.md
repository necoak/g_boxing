# review:AC（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-ab85604bf57af7300
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:49:27.342Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "AC-01",
      "severity": "medium",
      "title": "LINT-01 が、前に 2 つの接頭辞が付いた location への直接の代入（window.parent.location = u・window.top.location = u）を、ソースでも dist でも拾わない。top.・parent.・self. の接頭辞のテストも無い",
      "where": "tools/check_dist.mjs:105（EXTERNAL_FORBIDDEN の 'location への代入' の行。check.mjs のソースの LINT-01 も同じ定数を使う）。§4 ③（guidelines §4.1 N2 v1.5 ②）、AC-T1a-04",
      "evidence": "N2 v1.5 ② は「location への直接の代入（window.・document.・self.・top.・parent.・globalThis. の付いたものも）」と書いている。正規表現は (?<![\\w$.]) の後読みのため、接頭辞が 1 つのときしか当たらない。\n(1) AC/probe/probe1.mjs（lintFile で src/app/x.js として検査）の出力: \"window.top.location = u;\" → []、\"window.parent.location = u;\" → []。一方、\"top.location = u;\" → LINT-01 location への代入、\"parent.location.href = u;\" → LINT-01。AC/probe/probe2.mjs の出力: \"globalThis.window.location = u;\" → []。\n(2) 本物の lint の全体: 使い捨てのコピー AC/lp1 に src/app/nav.js（中身は export function leave(u) { window.parent.location = u; }）を足して SOURCE_DATE_EPOCH=1700000000 npm run lint を流すと、exit=0 で LINT-01 は合格になる（AC/lp1_lint.log）。tsc×3 も通る（lib.dom の parent は WindowProxy で null にならない）。\n(3) dist の網も同じ定数を使うので拾わない: esbuild で minify した出力 (()=>{function n(o){window.parent.location=o}function t(o){window.top.location=o}…})() に scanExternal を当てると []。比べると、'top.location=u' は 'location への代入' で拾う。\n(4) CSP は画面の遷移を止めない（guidelines §4.1 の注）。ソースと dist の 2 層の静的検査がどちらも抜けるので、残る網は E2E の route だけで、その処理を通ったときしか効かない。\n(5) 変異 M17（接頭辞の一覧から top を外す）は、check.test.js・build.check.test.js の両方で SURVIVED（AC/mutate2.log）。build.check.test.js:47〜50 は location=u・window.・document.・globalThis. しか見ていない。\n副次（N2 の文の字面の外。仕様の直しの候補）: 同じ probe で、window?.open(u)・globalThis?.open(u)・fetch?.(u)・navigator?.serviceWorker.register(u)・\"navigator\\n  .serviceWorker…\"・navigator?.mediaDevices… はどれも []。",
      "repro": "1) C:/dev/g_boxing を node_modules・dist・.git 抜きで新しいフォルダにコピーし、npm ci する。\n2) src/app/nav.js を作る。中身は 3 行: // @ts-check ／ /** @param {string} u */ ／ export function leave(u) { window.parent.location = u; }\n3) SOURCE_DATE_EPOCH=1700000000 npm run lint を流すと、終了コード 0 で LINT-01 は合格になる。\n4) 関数だけで確かめるとき: コピーの中で node --input-type=module -e \"const {lintFile}=await import('./tools/check.mjs'); console.log(lintFile('src/app/x.js','// @ts-check\\nwindow.top.location = u;\\n'))\" を流すと []。dist の側: node --input-type=module -e \"const {scanExternal}=await import('./tools/check_dist.mjs'); console.log(scanExternal('function n(o){window.parent.location=o}'))\" を流すと []。\n5) 変異: check_dist.mjs の (?:(?:window|document|self|top|parent|globalThis)…) から top を外して node --test test/tools/check.test.js test/tools/build.check.test.js を流しても、全部 pass する。",
      "suggestion": "location への代入の行を、接頭辞を何個でも続けて書ける形にする。例: (?<![\\w$.])(?:(?:window|document|self|top|parent|globalThis)\\s*\\??\\.\\s*)*location\\s*\\+?=(?![=>])。open( と location の行でも ?. を受ける（\\s*\\??\\.\\s*）。fixtures の lint01_bad.js と build.check.test.js に、top.location=・parent.location=・self.location=・window.top.location=・window.parent.location= を足す。?. と改行の形を N2 の一覧に入れるかは「仕様の直し」（テックリードが判断する）。"
    },
    {
      "id": "AC-02",
      "severity": "medium",
      "title": "字句（scanJs）が、後置の ++ と -- の後の \"/\" を正規表現の始まりと読む。同じ行の次の \"/\" までが規則から消える（LINT-08・10・11・06、条件によっては LINT-01 も）",
      "where": "tools/check.mjs:262-264（else の枝で、'+' と '-' の後を isRegexAllowed=true にしている）と 223 行（正規表現の読み取り）",
      "evidence": "AC/probe/probe2.mjs の出力: scanJs(\"const v = n++ / k + Math.random() / 2;\") の bare が \"const v = n++ /                   / 2;\" になる。regexes は [{start:14,end:35}]。\nAC/probe/probe3.mjs（lintFile）の出力:\n- src/core/x.js の \"const r = (i++ / n) * Math.random() / 3;\" → []（LINT-08 が出ない）\n- src/ui/x.js の \"const p = i-- / n; eval(s); const q = 1 / 2;\" → []（LINT-10 が出ない）\n- \"const p = i-- / n; setTimeout(\\\"go()\\\", 0); …\" → []\n- \"const p = i++ / n; console.log(p) / 2;\" → []（LINT-11 が出ない）\n- src/app/x.js の 'const p = i++ / n + \"/\" + k; const u = \"https://evil.example/a\";' → []（LINT-01 も出ない。偽の正規表現が文字列の \"/\" で閉じ、その後の // をコメントとして消すため）\n- 比べると、++ の無い 'const p = i / n + \"/\" + k; …' → LINT-01 外部 URL\n本物の lint の全体: AC/lp1 の src/core/calc.js に const r = (k++ / n) * Math.random() / 3; を入れて npm run lint を流すと exit=0 で、LINT-08 は合格（AC/lp1_lint.log）。tsc core も通る。\nほかの層: LINT-08（決定性）と LINT-11（console）には、ほかの網が無い。LINT-10 は CSP（unsafe-eval が無い）が実行時に止める。LINT-01 の URL は、ビルドに入れば dist の網（字句を使わない）が拾う。T1b はコアを書く前に LINT-08 をそろえることが前提（T1_spec §1.1 の順序）。",
      "repro": "1) C:/dev/g_boxing のコピー（npm ci 済み）で次を流す: node --input-type=module -e \"const {lintFile}=await import('./tools/check.mjs'); console.log(lintFile('src/core/x.js','// @ts-check\\nconst r = (i++ / n) * Math.random() / 3;\\n'))\"。結果は []。\n2) 同じ行の i++ を i にすると、LINT-08 Math.random が出る。\n3) lint の全体: コピーに src/core/calc.js を作る。中身は // @ts-check と、@param を付けた export function jitter(i, n) { let k = i; const r = (k++ / n) * Math.random() / 3; return r + k; }。npm run lint を流すと終了コード 0。",
      "suggestion": "字句で、直前の字句が後置の ++・-- のとき（その前が識別子・)・] のとき）は、正規表現を許さない（わり算にする）。例: '+' か '-' が 2 つ続き、その前の字句が値で終わるなら isRegexAllowed=false にする。check.test.js の字句のテストに「i++ / n / 2 はわり算」「x-- / y + Math.random() / 2 で LINT-08 が当たる」を足す。"
    },
    {
      "id": "AC-03",
      "severity": "medium",
      "title": "LINT-12（ui・audio から match/runner.js の import の禁止、T-13）が、拡張子を省いた '../match/runner' の import と export…from を拾わない",
      "where": "tools/check.mjs:508-517（runnerImports は指定子の文字列が src/match/runner.js と一致するかだけを見る）",
      "evidence": "AC/probe/probe1.mjs（src/ui/x.js として検査）の出力: \"import { MatchRunner } from '../match/runner';\" → []、\"export { MatchRunner } from '../match/runner';\" → []。'../match/runner.js' と書いたときだけ LINT-12 が出る。\n本物の lint の全体: AC/lp1 に src/match/runner.js と src/ui/screen.js（import { MatchRunner } from '../match/runner';）を足して npm run lint を流すと exit=0 で、LINT-12 も LINT-07 も合格（AC/lp1_lint.log）。esbuild（LINT-07 の import グラフと本番のビルド）は拡張子を補って解決する。tsc（moduleResolution: Bundler）も通る。つまり、ui から runner をそのまま使える。",
      "repro": "1) C:/dev/g_boxing のコピー（npm ci 済み）に src/match/runner.js を作る（// @ts-check ／ export class MatchRunner {}）。\n2) src/ui/screen.js を作る（// @ts-check ／ import { MatchRunner } from '../match/runner'; ／ export const runnerClass = MatchRunner;）。\n3) npm run lint を流すと、終了コード 0 で LINT-12 は合格。\n4) 2) の '../match/runner' を '../match/runner.js' にすると、LINT-12 の誤りになる。",
      "suggestion": "LINT-12 の runner の判定を、LINT-07 で作る esbuild の metafile の解決済みの辺（imports[].path）で行う。from が src/ui/** か src/audio/** で、to が src/match/runner.js のものを誤りにする。fixtures に、拡張子の無い形と export…from の形を足す。"
    },
    {
      "id": "AC-04",
      "severity": "medium",
      "title": "テストの穴: package.json の lint から node tools/check.mjs を外しても、どのテストも落ちない。CSP のハッシュを「置換の前の本文」で計算する変異も生き残る（BREAK-02 の網が抜けた）",
      "where": "package.json の scripts.lint（AC-T1a-04: lint の中身は guidelines §10 の ①〜③）。tools/build.mjs:466-467。test/tools/build.test.js（BREAK-02 のテストを書き換えた所）",
      "evidence": "AC/mutate2.log の M12: package.json の \"lint\": \"node tools/check.mjs && …\" から node tools/check.mjs && を消し、check.test.js・gate.test.js・gate.stages.test.js・build.cli.test.js を流すと fail=0 で SURVIVED。gate のテストは lint を差し替えた形でしか見ていない。lint の中身（①ソースの検査・②tsc×3・③dist の検査）をそろえて確かめるテストは無い。\nAC/mutate3.log の T3: build.mjs の makeCsp(scripts.map(sha256Base64)) を、置換の前の js のハッシュに変えても、build 系の 3 本で fail=0 の SURVIVED。T1a-1 の BREAK-02 のテスト（'<!--' の置換の後の本文のハッシュ）は、'<!--' を置き換えなくなったので書き換えられ、今は置換が起きない入力だけを見ている。ただし esbuild 0.28.2 は文字列・テンプレート・String.raw の '</script' を自分で '<\\/script' にする（AC/probe/esb_script.mjs で確かめた）。このため T3 は、今の入力ではほぼ同値の変異で、lint の ③（dist の本文から計算し直す）が 2 つ目の網になる。\nほかの抜き取りの変異は落ちた: 計 26 件のうち killed 23（M1〜M11・M13〜M16・M18〜M21、T1・T2・T4・T5）。",
      "repro": "1) コピーで package.json の \"lint\" の先頭の \"node tools/check.mjs && \" を消す。\n2) node --test --test-reporter=spec test/tools/check.test.js test/tools/gate.test.js test/tools/gate.stages.test.js test/tools/build.cli.test.js を流すと、全部 pass する。\n3) まとめて流すとき: node \"<AC>/probe/mutate2.mjs\" <コピーの根> C:/dev/g_boxing M12。<AC> は C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/AC。スクリプトは原本から 1 つずつ戻す。T3 は <AC>/probe/mutate3.mjs。",
      "suggestion": "package.json の scripts.lint が、node tools/check.mjs・tsc -p の 3 つ・node tools/build.mjs --check-dist をこの順で含むことを確かめるテストを 1 本足す（guidelines §10 ①〜③）。BREAK-02 は、assembleHtml・build に '</script' を含む JS を直接渡す単体テストで、CSP のハッシュが置換の後の本文の SHA-256 と一致することを確かめる（esbuild を通さない形）。"
    },
    {
      "id": "AC-05",
      "severity": "medium",
      "title": "LINT-01 の \"\\\\ホスト\" の検査が、文字列で書いた正規表現のエスケープ（new RegExp('\\\\d+')、'[\\\\u202A-\\\\u202E]'、'\\\\p{L}'）を外部 URL と誤検知する（ソースと dist の両方）",
      "where": "tools/check_dist.mjs:129（SCHEMELESS_HOST の (?:\\\\\\\\)+。ソースの 2 文字のバックスラッシュ＝実行時の 1 文字にも当たる）",
      "evidence": "AC/probe/probe4.mjs（Write で作ったので、バックスラッシュは書いたとおり）を src/core/x.js として検査した出力:\n- new RegExp('\\\\d+') → LINT-01 プロトコル省略の外部 URL がある: \\\\d\n- new RegExp('^\\\\s*' + word) → LINT-01 …: \\\\s\n- new RegExp('[\\\\u202A-\\\\u202E]', 'g') → LINT-01 …: \\\\u202A-\n- new RegExp('\\\\p{L}', 'u') → LINT-01 …: \\\\p\n- 'C:\\\\temp' → []（前が \":\" のため）\ndist の側: esbuild の minify の出力 globalThis.r=new RegExp(\"\\\\d+\"),globalThis.t=new RegExp(\"[\\\\u202A-\\\\u202E]\",\"g\") に scanExternal を当てると、[\"…: \\\\\\\\d\",\"…: \\\\\\\\u202A-\"] の 2 件。\n実行時は 1 文字のバックスラッシュで、URL にはならない（ネットワークの \\\\host になるのは、JS のソースで 4 文字のとき）。build.check.test.js:273-277 は、HTML の本文の \\\\fileserver（2 文字）と JS の文字列の 4 文字の両方を拒む形を固定しているので、2 文字に当たるのは意図した動き。ただし dist の検査は、HTML の文字と script の中の JS の文字列を見分けない。\n影響: T1b の core/text.js（guidelines §4.3 D3）で双方向の制御文字（U+202A〜202E・2066〜2069）を除く処理を new RegExp の文字列で書くと、lint が LINT-01「プロトコル省略の外部 URL」で落ちる。誤りの文は直し方を示さない。",
      "repro": "node \"C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/AC/probe/probe4.mjs\" \"C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/AC/repo\"（引数は npm ci 済みのコピーの根）。または、コピーの src/core/x.js に // @ts-check と export const re = new RegExp('\\\\d+');（ソースではバックスラッシュ 2 文字）を書いて node tools/check.mjs を流すと、LINT-01 の誤りになる。",
      "suggestion": "仕様の直し（N2 の \"\\\\ホスト\" が、どのエスケープの段の文字列を指すかを決める）。案: ソースの検査は、JS の文字列の中では 4 文字（実行時の \\\\）だけを拾う。dist の検査は、script の本文と HTML の本文を分けて当てる。それまでは、LINT-01 の誤りの文に「正規表現は /…/ の形で書く」と直し方を書く。T1b の起動の前に、テックリードが決める。"
    },
    {
      "id": "AC-06",
      "severity": "low",
      "title": "LINT-08 が、括弧の無い new Date; と Math['random']() を拾わない（tsc core も通る）",
      "where": "tools/check.mjs:362-364（PURE_FORBIDDEN の 'new Date(' と 'Math.random' の行）",
      "evidence": "AC/probe/probe1.mjs の出力（src/core/x.js として検査）: \"const d = new Date;\" → []、\"const r = Math['random']();\" → []。AC/lp1 の src/core/calc.js に const d = new Date; を入れて npm run lint を流すと exit=0（tsc core の lib ES2022 は Date を持つ）。new Date は括弧が無くても今の時刻を返すので、決定性を壊す。globalThis.document・globalThis.performance も LINT-08 を抜けるが（probe1）、こちらは tsc core（DOM の型なし）が拾う。",
      "repro": "コピー（npm ci 済み）で node --input-type=module -e \"const {lintFile}=await import('./tools/check.mjs'); console.log(lintFile('src/core/x.js','// @ts-check\\nconst d = new Date;\\n'))\" を流すと []。",
      "suggestion": "'new Date(' の行を (?<![\\w$.])(?:new\\s+)?Date\\s*(?:\\(|;|,|\\)|$) のように括弧の無い new Date にも当てる（仕様の字面は new Date( なので「仕様の直し」として lintFile のテストに足す）。Math[ の添字の呼び出しも、Math\\s*\\[ を禁止にしてよい。"
    },
    {
      "id": "AC-07",
      "severity": "low",
      "title": "LINT-11 が、src の window.console.log(…)・globalThis.console.error(…) と、default の再エクスポート export { default } from './y.js' を拾わない",
      "where": "tools/check.mjs:624（default export の正規表現）と 629（console の後読みの (?<![\\w$.])）",
      "evidence": "AC/probe/probe1.mjs の出力: src/app/x.js の \"window.console.log(1);\" → []、\"globalThis.console.error(1);\" → []、\"export { default } from './y.js';\" → []。どれも、03 §13 規約 2 か guidelines §5.7 に当たる形。",
      "repro": "コピーで node --input-type=module -e \"const {lintFile}=await import('./tools/check.mjs'); for (const s of ['window.console.log(1);','export { default } from \\'./y.js\\';']) console.log(s, lintFile('src/app/x.js','// @ts-check\\n'+s+'\\n'))\" を流すと、どちらも []。",
      "suggestion": "console の後読みで、window.・self.・globalThis. の付いた形も当てる。default export の正規表現に \\bexport\\s*\\{[^}]*\\bdefault\\b(?!\\s+as\\b) を足す（export { default as x } は許す）。"
    },
    {
      "id": "AC-08",
      "severity": "low",
      "title": "申告済みの規約の外れ（まとめ）: 新しい tools/check.mjs が 911 行で自分の LINT-11 の警告に当たる。gate の段の名前「① lint（tsc×3・dist の検査）」にソースの検査が出ていない。LINT-05 が src/*.html の <style> の :hover を見ない",
      "where": "tools/check.mjs（911 行）、tools/gate.mjs:337（STAGE_LABELS.lint）、tools/check.mjs:646-647（LINT-05 は .css と JS だけ）",
      "evidence": "npm run lint の出力: 「LINT-11 警告 - 警告: tools/check.mjs: 911 行（600 行を超えた。分割を検討する）」（AC/check1.log）。guidelines §5.1 は 400 行で分割を検討、600 行で警告。DEF-002（build.mjs 1,080 行）と同じ種類の外れを、新しいファイルで作った。段の表は「① lint（tsc×3・dist の検査）」のままで、① の中で動くソースの検査が名前に出ない（AC-T1a-07 の段の表の読み手を誤らせる）。AC/probe/probe1.mjs の出力: src/index.html の \"<style>a:hover{color:red}</style>\" → []。どれも開発者が deviations か questions で申告している。",
      "repro": "コピーで npm run lint を流して LINT-11 の警告を見る。wc -l tools/check.mjs は 911。gate の表は npm run check -- --skip=e2e の出力で見る。<style> は lintFile('src/index.html', '<style>a:hover{color:red}</style>') が [] になることで確かめる。",
      "suggestion": "check.mjs を分ける（開発者の案: tools/check_lex.mjs に字句、tools/check_graph.mjs に LINT-07。テックリードが作ってよいパスを広げる）。段の名前を「① lint（ソースの検査・tsc×3・dist の検査）」にする（gate のテストの期待も直す）。LINT-05 は、HTML の <style> の中身に hoverOutsideMedia を当てる。"
    },
    {
      "id": "AC-09",
      "severity": "low",
      "title": "lint の対象の範囲（LINT_SCOPE）と tsconfig.node.json の include が違う。tools/x.js と tools/lib/*.mjs は型検査されるが、lint（LINT-11・14）は当たらない。テストは exclude の一致しか見ない",
      "where": "tools/check.mjs:25（LINT_SCOPE: tools/*.mjs と tools/sim/**）と tsconfig.node.json の include（tools/**/*.mjs・tools/**/*.js）。T1_spec §1.4「対象の範囲（lint の規則と tsconfig.node.json の共通）」",
      "evidence": "コピーで isLintTarget を呼ぶと、tools/lib/a.mjs → false、tools/x.js → false、tools/a/b.mjs → false、tools/sim/x.js → true。tsconfig.node.json の include は tools/**/*.mjs と tools/**/*.js で、これらを型検査する。check.test.js の「対象外の一覧は tsconfig.node.json の exclude と同じ」は exclude だけを比べ、include は比べない。今はそこにファイルが無いので実害は無い。",
      "repro": "コピーで node --input-type=module -e \"const m=await import('./tools/check.mjs'); for (const p of ['tools/lib/a.mjs','tools/x.js']) console.log(p, m.isLintTarget(p))\" を流すと、どちらも false。tsconfig.node.json の include と比べる。",
      "suggestion": "仕様の直し、または tsconfig.node.json の include を §1.4 の範囲（tools/*.mjs・tools/sim/**・test/**・playwright.config.mjs）に合わせる（tsconfig は T1a-2 の範囲の外なので、テックリードが決める）。そろえた後に、include の一致もテストで確かめる。"
    }
  ],
  "checked": [
    "npm run check（E2E_PORT=5210、コピー AC/repo、HEAD c5ffd7b）が緑: ① 5.9 秒・② 19.6 秒（307 件 pass、fail 0、quick）・③ 省略（T2d で有効）・④ 57.7 秒（60 passed、iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium、ポート 5210）、合計 83.6 秒、exit=0（AC/check1.log）。AC-T1a-07・08・09・13 の段の表と順序も確かめた",
    "AC-T1a-04: time npm run lint は 8.0 秒で exit 0。node tools/check.mjs 単体は 0.8 秒。陽性の対照（AC/lp1 の本物の src・tools・test に違反を入れて node tools/check.mjs）: boot.js の fetch( → LINT-01 src/app/boot.js:77、tools/probe_default.mjs の export default → LINT-11、test/unit → src/app/nav.js → LINT-07、src/styles/probe.css の :hover → LINT-05。どれも exit=1",
    "AC-T1a-02・DEF-002: 分ける前（AC/repo の HEAD をきれいに clone した AC/base1。tools/build.mjs 1,080 行）と分けた後で、同じ HEAD の本番の dist の SHA-256 がどちらも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50。dev のビルドもどちらも 5b1701cc…（base1 は dist、分けた後は out/dev に出る）。wc -l: build 580・check_dist 559・entry 51・gate 528。check_dist.mjs が import するのは budget.mjs と icon.mjs だけ",
    "CRLF にしたコピー（AC/lp3。183 ファイルを CRLF にした）でも npm run lint は exit 0、dist の SHA は 89ce…6d50、check.test.js は 41 pass",
    "§4 ①・AC-T1a-03（本物の build.mjs、AC/buildprobe.log）: src の文字列の <!--・u フラグの正規表現の <!--・テンプレートの <!--・'<'+'!--'（esbuild が畳む）は、どれも BuildError で status 1。dist は前の SHA のまま。勧める書き方 ['<','!--'].join('') と /<[!]--/u はビルドでき、--check-dist --no-build も合格。'</script>' の文字列もビルドでき、合格",
    "§4 ②・LINT-02: dist の script の本文に U+0000 か <!-- を手で入れて --check-dist --no-build を流すと、それぞれ「本文に U+0000 がある」「本文に \"<!--\" がある」の LINT-02 の誤り（status 1）。script の外の HTML のコメントは合格",
    "§4 ③: EXTERNAL_FORBIDDEN は check_dist.mjs の 1 つの定数（22 行）で、check.mjs は scanExternal を import して使う。N2 v1.5 の各項目（接頭辞つきの WebRTC・'stuns:'・'turns:'・//ホスト（ドットなし）・https:evil・https:\\\\evil・<meta http-equiv=refresh・location.host= など）が当たることを probe で確かめた（AC-01・AC-05 の外れは除く）",
    "§4 ④・AC-T1a-11: npm run build:dev は out/dev/index.html（30,768 バイト、connect-src 'self'、EventSource と __reload あり）と build-report.json（dev: true）を書き、dist/index.html は 89ce…のまま（connect-src 'none'）。dist の中は index.html と build-report.json だけ。build-report のキーは app・phase・dev・buildTime・buildTimeSource・versions（node・esbuild・zlib）・dist（sha256 など）・budget・modules・importGraph",
    "§4 ⑤: DEFAULT_EXPORT_ALLOWED は ['playwright.config.mjs'] の定数 1 か所。変異 M5（空にする）は killed",
    "TL-01・DEF-001・AC-T1a-07: 外のリポジトリ AC/outer（コミット 1 つ）を GIT_DIR・GIT_WORK_TREE で指したまま、AC/repo で CHECK_SKIP=e2e npm run check を流した。② は「full に倒した: プロジェクトの根が git の作業ツリーの外（git の根 …/AC/outer…）」を出し、307 件 pass で exit 0（AC/check_tl01.log）。変異 M1（守りを外す）では、偽の git と本物の git の TL-01 のテストが fail 2 で落ちた",
    "AC-T1a-07 の注 ②: .git の無いコピー（AC/lp2）で SOURCE_DATE_EPOCH=1700000000 npm run check -- --skip=e2e は緑（② は「full に倒した: git が使えないか、リポジトリの中でない」）。SOURCE_DATE_EPOCH を付けない npm run build は exit 1（T1a-1 の扱いのまま）",
    "変異の抜き取り（コピーの中だけ。1 つごとに原本から戻し、cmp で一致を確かめた）: mutate2 の 21 件のうち killed 19（M1〜M11・M13〜M16・M18〜M21）、SURVIVED は M12・M17（AC-04・AC-01）。テックリードの T1a-1 の抜き取りを分けた後のコードに当て直した mutate3 は、T1 escapeInlineScript の素通し・T2 script の本数・T4 '</script' の検査・T5 CR が killed、T3 は SURVIVED（AC-04）",
    "AC-T1a-10（serve.mjs が entry.mjs を使うように変わった後）: ポート 5210 で / と /index.html は 200、/../package.json・/%2e%2e/package.json・/%252e%252e/package.json・/docs/・/.git/ は 404、/%2e%2e%5cpackage.json と /index.html%00.txt は 400、HEAD / は 200、POST / は 405、Cache-Control: no-store、LAN の IPv4 を出す。終わった後にサーバーを止め、ポートが空いたことを確かめた",
    "AC-T1a-01: package.json の差分は lint の 1 行だけ（dependencies なし、devDependencies は 4 つで exact のまま）。HEAD をきれいに clone した AC/base1 で npm ci が通る",
    "AC-T1a-05・06: npm test は 307 件 pass（budget・build.cli の 800,001・1,000,001 バイトの境界を含む）。test/tools/fixtures の下に *.test.js の名前のファイルは無い（find で 0）",
    "AC-T1a-12: コピーで git status --short --ignored を見ると、dist/・out/・coverage/・test-results/ は「!!」（無視）で、生成物は追跡の候補に出ない",
    "T1a-1 のテストを書き換えた所を git diff で読んだ。消えたアサーションは、'<!--' の置換（仕様 v0.9.6 で無くした）と、一覧の 20 行が 22 行になった所だけで、ほかの基準を緩めてはいない（ただし BREAK-02 の網が抜けた。AC-04）",
    "lint の対象の範囲: LINT_EXCLUDES は tsconfig.node.json の exclude（node_modules を除く）と一致する。製品の規則は src/** の外に当たらない（M6 は killed）",
    "C:/dev/g_boxing の作業ツリーは読んだだけ（最後の git status --short でも、自分が触ったパスは出ない）"
  ],
  "notChecked": [
    "reuseExistingServer=false の振る舞い（同じポートに別のサーバーがいたら失敗する）は、playwright.config.mjs が T1a-2 で変わっていないので、設定を読んで確かめただけ。実行はしていない",
    "core.autocrlf=true の本物の git clone は試していない（T1a-2 のファイルがまだコミットされていないため）。代わりに、テキストのファイルを CRLF にしたコピー（AC/lp3）で確かめた",
    "ジャンクション・subst・シンボリックリンクを経由して道具を起動したときの entry.mjs の入口の判定（DET-01）と、日本語・空白を含むパスでの E2E",
    "DEF-001 の「先に再現テストを書いて落ちることを確かめた」記録（def001_red.log）は流し直していない。テストが修正の無いコードで落ちることは、変異 M1 で確かめた",
    "開発者の questions（portrait/render.js の層、app.boot.test.js の動的 import、*.calc.js の層、out/dev の配信、URL の既知の穴）の妥当性の判断はしていない（テックリードの判断）",
    "npm run verify・soak、実機",
    "作業の跡（消していない。規則で rm を使わないため）: C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/AC の下の repo（元のコピー。T1a-2 のファイルは原本と一致するように戻した）・base1（HEAD の clone）・lp1（壊し試験のファイルが残っていて、今は npm run lint が落ちる）・lp2（.git の無いコピー）・lp3（CRLF のコピー）・outer（外のリポジトリ）・probe/（probe1〜4・mutate2・mutate3・buildprobe・tocrlf・esb_script。probe1.mjs と mutate.mjs は heredoc でバックスラッシュが半分になったので、バックスラッシュの証拠は probe4.mjs と mutate2.mjs を正とする）と各ログ（check1.log・check_tl01.log・check_nogit.log・lint_time.log・lint_crlf.log・lp1_lint.log・buildprobe.log・mutate.log・mutate2.log・mutate3.log・serve.log）"
  ]
}
```

## 最後のテキスト

Let me read the check test file while the run continues.
