# review:AC（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a90bcea46a8d383a4
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T08:55:30.330Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "AC-01",
      "severity": "medium",
      "title": "TL-04（DEF-004）の *.calc.js の一般化は、ui と platform の calc しかテストで押さえていない。ほかの層に戻しても全部通る",
      "where": "tools/check_graph.mjs:169-176（layerOf）、test/tools/check_graph.test.js:44-61（MATRIX）",
      "evidence": "壊し試験 M1: check_graph.mjs:173 の `if (m) return rel.endsWith('.calc.js') ? `${m[1]}Calc` : m[1];` を `... rel.endsWith('.calc.js') && (m[1] === 'ui' || m[1] === 'platform') ? ...` に変えても、node --test test/tools/check.test.js test/tools/check_lex.test.js test/tools/check_graph.test.js test/tools/build.check.test.js は「SURVIVED (pass 195 fail 0)」。MATRIX の calc の行は 'src/ui/x.calc.js' と、新しく足した 'src/platform/x.calc.js' の 2 つだけ。isImportAllowed を HEAD と比べた実測（今 / HEAD）: app/x.calc.js→platform/kv.js false/true、app/x.calc.js→ui/a.js false/true、match/x.calc.js→match/a.js false/true、portrait/x.calc.js→portrait/face.js false/true、audio/x.calc.js→platform/a.js false/true。直し自体は効いているが、テストが無い。特に app/x.calc.js は HEAD では app の行（src/** の全部）を使っていたので、DEF-004 の「03 より緩い」のいちばん大きな所が回帰しても落ちない。あわせて、match・portrait の calc から同じ層の calc でないファイル（match/a.js など）を拒むようになった。guidelines §5.2 の文のとおりで、開発者も申告している。",
      "repro": "① 作業ツリーのコピー（node_modules 入り）で tools/check_graph.mjs の 173 行目を上のとおりに書き換え、`node --test test/tools/check.test.js test/tools/check_lex.test.js test/tools/check_graph.test.js test/tools/build.check.test.js` を流すと fail 0 になる。または `node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/mutate.mjs C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/mut C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/mutations.json M1`（書き換えたファイルは実行の後に元へ戻る）。② HEAD との比べ方: `node --input-type=module -e \"const g=await import('file:///<作業ツリーのコピー>/tools/check_graph.mjs');const h=await import('file:///<HEAD のコピー>/tools/check.mjs');console.log(g.isImportAllowed('src/app/x.calc.js','src/platform/kv.js'),h.isImportAllowed('src/app/x.calc.js','src/platform/kv.js'))\"` で false true になる。",
      "suggestion": "MATRIX に src/app/x.calc.js・src/match/x.calc.js・src/portrait/x.calc.js・src/audio/x.calc.js・src/core/x.calc.js の行と、列 src/match/b.calc.js を手で書いて足す（app の calc が platform・ui に行けないことを含める）。match・portrait の calc が同じ層の calc でないファイルを import できなくなる点は、テックリードに仕様どおりか確かめる（guidelines §5.2 の文をそのまま読んだ結果）。"
    },
    {
      "id": "AC-02",
      "severity": "medium",
      "title": "純粋な層の識別子 global の禁止は、どのテストにも入力が無い。正規表現から消しても全部通る",
      "where": "tools/check_graph.mjs:38（PURE_FORBIDDEN）、test/tools/fixtures/check/ac15_lint08_bad.js・lint08_bad.js",
      "evidence": "T1_spec §1.1 の T1a-3 ②（v0.9.13 m-15）と guidelines §5.2 は「識別子 globalThis・self・global」の 3 つを禁止する。fixtures にあるのは globalThis（12・14 行目）と self（13 行目）だけ。壊し試験 M2: `(?:globalThis|self|global)(?!` を `(?:globalThis|self)(?!` に変えると「SURVIVED (pass 195 fail 0)」。今の実装は lintFile('src/core/x.js', '// @ts-check\\nconst g = global;\\n') を LINT-08 で正しく落とす（probe2 で確認）。",
      "repro": "`node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/mutate.mjs C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/mut C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/mutations.json M2`。手でするなら、コピーの tools/check_graph.mjs の 38 行目から `|global` を消して、上の 4 本のテストを流す。",
      "suggestion": "ac15_lint08_bad.js に `global['Math']['random']();` の行を足し、行番号とラベルを手で書いて期待に加える。あわせて `a.global` と `a?.global`（プロパティ）が当たらないことを通る入力に足す。"
    },
    {
      "id": "AC-03",
      "severity": "medium",
      "title": "純粋な層で top・parent・frames（window の別名）と crypto・process が LINT-08 を通る。@ts-expect-error を付けると lint 全体を通る",
      "where": "tools/check_graph.mjs:31-42（PURE_FORBIDDEN）。仕様では T1_spec §1.1 の T1a-3 ②（m-15）、guidelines §5.2、03 §3.2",
      "evidence": "probe2（src/core/x.js として）の結果: `const r = top['Math']['random']();`・`parent['Math']['random']()`・`frames['Math']['random']()`・`top.Math.random()`・`crypto.getRandomValues(new Uint32Array(1))`・`process.hrtime()` がどれも PASS（LINT-08 に当たらない）。m-15 が塞ぎたい「文字列のキーでグローバルを引く形」そのものだが、仕様が名前を挙げるのは globalThis・self・global だけ。このコードの EXTERNAL_FORBIDDEN の winLike と CONSOLE_RE は、すでに top・parent を window の別名として扱っている。二つ目の網として tsconfig.core.json（lib ES2022・types []）があり、`top[...]` は `error TS2304: Cannot find name 'top'` で落ちる。しかし直前に `// @ts-expect-error <理由>` を置くと、tsc も node tools/check.mjs も合格になる（LINT-08・14 も合格）。LINT-14 が禁止するのは @ts-ignore だけ。",
      "repro": "C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/probe_files/zzprobe.js（関数 a は注釈なし、b・c は @ts-expect-error 付き）を、作業ツリーのコピーの src/core/ に置く。`npx tsc -p tsconfig.core.json` を流すと誤りは a の 6 行目だけで、`node tools/check.mjs` は LINT-08 が合格になる。lintFile だけで見るなら `node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/probe2.mjs <作業ツリーのコピーの根> C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/probe_inputs5.txt`（入力の「§」はバックスラッシュ 1 文字に置き換わる）。",
      "suggestion": "仕様の直し: 純粋な層の禁止の識別子に top・parent・frames（と opener・content など、window の別名）を足す。決定性を壊す crypto・process（と setTimeout・queueMicrotask・WeakRef）を 03 §3.2 と LINT-08 に入れるかを決める。純粋な層で @ts-expect-error を禁止するか、レビューのチェックリストで見るかも決める。"
    },
    {
      "id": "AC-04",
      "severity": "medium",
      "title": "String.raw 以外のタグ付きテンプレートを書いたとおりにだけ数えるため、タグ関数が受け取る実行時の文字（\\x2f\\x2f → //）を見逃す。通る入力の fixture がこの見逃しを正しいものとして固定している",
      "where": "tools/check_lex.mjs:350-351（jsRuntimeView が isTagged を飛ばす）、test/tools/fixtures/check/ac15_runtime_good.js:7、T1_spec §1.1 の T1a-3 ②（AC-05 の 3 つ目の点）",
      "evidence": "probe6（規則を絞らない lintFile の全部の結果）: `const t = (s) => s.raw[0] + s[0];⏎export const a = t`\\x2f\\x2fevil.example`;` → []。実行時、t が受け取る s[0] は '//evil.example' になる。dist でも同じで、probe3 の `t`\\x2f\\x2fevil.example`` は HEAD でも今でも PASS。fixture の 7 行目 `const t = tag`\\x5c\\x5cevil.example`;` は通る入力として [] を期待している。仕様は「String.raw などのタグ付きのテンプレートは書いたとおりの文字で数える（…ほかのタグは確かめられないので安全の側に倒す）」と書く。だが書いたとおりの形が安全の側になるのは `\\\\` の形だけで、`\\x5c`・`\\x2f` の形ではエスケープを戻した形のほうが安全の側になる。参考: `export default` のテンプレートは LINT-11 が落とし、`await` の後はタグ無しと正しく読む（probe6）ので、見分けの間違いは問題にならない。",
      "repro": "`node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/probe6.mjs <作業ツリーのコピーの根>` の 3 行目の結果が []。dist の側は `node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/probe3.mjs <根（dist/index.html を作った後）> C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/probe_inputs7.txt` の 3 行目が PASS（入力ファイルの「§」はバックスラッシュ）。",
      "suggestion": "仕様の直し: String.raw 以外のタグは、書いたとおりの形とエスケープを戻した形の両方で当てる（どちらかで当たれば誤り）。String.raw だけを書いたとおりにする。直したら、ac15_runtime_good.js の 7 行目を落ちる入力に移す。"
    },
    {
      "id": "AC-05",
      "severity": "low",
      "title": "dist の script の正規表現のリテラルの中身を見なくなり、dist の網が T1a-3 の前より狭くなった（開発者が申告した質問への判断待ち）",
      "where": "tools/check_dist.mjs:284-290（checkExternal）、tools/check_lex.mjs:349",
      "evidence": "probe3 で dist の script の本文に `const re = /https:\\/\\/evil.example/;` を入れた結果: HEAD のコピーは「FAIL 外部 URL がある: https:\\/\\/evil.example/;」、作業ツリーのコピーは PASS。仕様（正規表現のリテラルは既知の見逃し。JS の本文には dist のインラインの script を含む）には合っている。字句の読み違いで、割り算が正規表現と読まれると、dist でもその間の文字列が見えなくなる（T1a-3 の前は dist を全部書いたとおりに見ていたので、この依存は無かった）。",
      "repro": "`node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/probe3.mjs <HEAD のコピーの根> C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/probe_inputs7.txt` と、同じことを作業ツリーのコピーの根で流して 1 行目を比べる。どちらも先に `SOURCE_DATE_EPOCH=86400 node tools/build.mjs` で dist を作っておく。",
      "suggestion": "テックリードが開発者の質問 3 に答える。安全の側に倒すなら、dist の script だけは正規表現の中身も、書いたとおりの形で別に当てる（コメントと同じやり方）。"
    },
    {
      "id": "AC-06",
      "severity": "low",
      "title": "HTML の文字参照と CSS のエスケープで書いたプロトコル省略の URL（&#x2f;&#x2f;evil.example・\\5c\\5c）が、ソースでも dist の HTML の部分でも当たらない",
      "where": "tools/check.mjs:388（HTML・CSS は書いたとおり）、tools/check_dist.mjs:284（outside）。仕様では T1_spec §1.1 の T1a-3 ②（HTML と CSS の本文は書いたとおりの文字で数える）",
      "evidence": "probe2: src/index.html の `<img src=\"&#x2f;&#x2f;evil.example/a.png\">`・`<img src=\"&#92;&#92;evil.example/a.png\">`・`&bsol;&bsol;` と、src/styles/a.css の `url(\"\\5c\\5c evil.example/x.png\")` が全部 PASS。probe3: dist の HTML の部分の `<img src=\"&#x2f;&#x2f;evil.example/a.png\">` も、HEAD と今の両方で PASS。ブラウザはこれらを //evil.example・\\\\evil.example（特別なスキームでは // と同じ）に戻す。CSP の img-src data: blob: が止めるので実害は小さく、仕様どおり。",
      "repro": "`node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/probe2.mjs <作業ツリーのコピーの根> C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/probe_inputs2.txt` の src/index.html と src/styles/a.css の行（「§」はバックスラッシュ）。",
      "suggestion": "仕様の直し: AC-05 と同じ考え方で、HTML は文字参照（&#…;・&#x…;・名前の参照の / と \\）を、CSS は \\HH のエスケープを戻してから当てるか、既知の見逃しとして guidelines N2 ③ の注に足す。"
    },
    {
      "id": "AC-07",
      "severity": "low",
      "title": "区切りが \\ のパスを渡すと、isLintTarget・isPureModule・lintFile が黙って対象外・規則なしになる（失敗の側に倒れない）。\\ のパスのテストが無い",
      "where": "tools/check.mjs:111-126（matchesPattern・isLintTarget）、:362-383（lintFile）、tools/check_graph.mjs:64-68・169-176",
      "evidence": "probe4（win32）: isLintTarget('src\\\\core\\\\x.js')・('tools\\\\lib\\\\a.mjs')・('tools\\\\x.js') はどれも false。lintFile('src\\\\core\\\\x.js', '// @ts-check\\nMath.random();\\n') は []（同じ入力を 'src/core/x.js' で渡すと LINT-08）。isPureModule('src\\\\core\\\\x.js') は false、layerOf は 'unknown'。今の呼び出し元は listLintTargets（'/' でつなぐ）だけなので、実害は無い。win32 の実際の一覧（66 件）は、git ls-files から自分で計算した一覧と一致した。契約は JSDoc に「'/' 区切り」と書いてあるだけ。",
      "repro": "`node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/probe4.mjs <作業ツリーのコピーの根>`（コピーは git の作業ツリーにしておく）。",
      "suggestion": "isLintTarget と lintFile の入口で \\ を / に直すか、\\ を含む rel を RangeError にする（黙って緑にしない。SPEC-06 と同じ考え方）。'tools\\\\lib\\\\a.mjs' の場合をテストに足す。"
    },
    {
      "id": "AC-08",
      "severity": "low",
      "title": "LINT_SCOPE を tools/**/*.js・tools/<フォルダ>/*.mjs に広げたが、.gitattributes の eol=lf は tools/*.mjs と tools/sim/** だけのまま",
      "where": ".gitattributes:4-5、tools/check.mjs:45-52",
      "evidence": "`git check-attr text eol -- tools/x.js tools/lib/a.mjs tools/lib/a.js` → 3 つとも text: unspecified / eol: unspecified。テストは isLintTarget('tools/lib/a.mjs')・('tools/x.js') を true と確かめている。今の新しいファイル（tools/check_lex.mjs・check_graph.mjs、test/tools の 2 本、fixtures の ac15_*・graph_calc/**）は全部 text: set・eol: lf で、core.autocrlf=true の clone でも CR は 0 バイトだった。仕様は「新しいフォルダを足すときに行を足す」なので、今は違反ではない。",
      "repro": "C:\\dev\\g_boxing で `git check-attr text eol -- tools/x.js tools/lib/a.mjs`（読むだけの操作）。",
      "suggestion": "仕様の直し: .gitattributes に `tools/**/*.mjs`・`tools/**/*.js` の text eol=lf を入れて LINT_SCOPE とそろえる。そろっていることを確かめるテスト（git check-attr で範囲の代表のパスを見る）を足すことも考える。"
    },
    {
      "id": "AC-09",
      "severity": "low",
      "title": "例外の判定（text.js・app.boot.test.js）が完全一致であることと、await の後のテンプレートの見分けが、テストで押さえられていない",
      "where": "tools/check_graph.mjs:78、tools/check.mjs:380、tools/check_lex.mjs:15-18",
      "evidence": "壊し試験: M23（`rel === PURE_TEXT_FILE` を `rel.endsWith('text.js')` に変える。src/core/context.js などにも例外が広がる）→ SURVIVED (pass 195 fail 0)。M24（`!DYNAMIC_IMPORT_ALLOWED.includes(rel)` を `!rel.endsWith('.boot.test.js')` に変える）→ SURVIVED。M26（REGEX_AFTER_WORDS から await を消す。await の後のテンプレートがタグ付き＝書いたとおりになる）→ SURVIVED。今の振る舞いは正しい（probe6 の `return await `\\x5c\\x5cevil.example`` は LINT-01 で落ちる）。",
      "repro": "`node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/tools/mutate.mjs C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/mut C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-3/AC/mutations.json M23`（M24・M26 も同じ。書き換えの元と先は mutations.json にある）。",
      "suggestion": "通らない入力を足す。src/core/context.js と src/match/text.js として Intl.Segmenter・normalize が落ちること、test/unit/x.boot.test.js と test/unit/sub/app.boot.test.js で await import(url) が落ちること、`await `\\x5c\\x5cevil.example`` がタグ無しと読まれること。"
    },
    {
      "id": "AC-10",
      "severity": "low",
      "title": "AC-T1a-04 の文は「規則ごとのテストが test/tools/check.test.js にある」のままで、① で 3 つのファイルに分けた今の形と合わない",
      "where": "docs/tech/tasks/T1_spec.md:56（AC-T1a-04）",
      "evidence": "LINT-07 のテスト（違反あり graph_bad・違反なし graph_good・graph_calc）は test/tools/check_graph.test.js、字句と実行時の文字のテストは test/tools/check_lex.test.js にある。開発者は deviations で、3 つのファイルを合わせて満たすと申告している。規則ごとに落ちる入力と通る入力がそろっていることは確かめた。",
      "repro": "`grep -n \"AC-T1a-04\" docs/tech/tasks/T1_spec.md` と `grep -n \"graph_good\\|graph_bad\" test/tools/check_graph.test.js`。",
      "suggestion": "仕様の直し: AC-T1a-04 の「test/tools/check.test.js」を「test/tools/check*.test.js（T1a-3 ① で分けた）」にする。"
    },
    {
      "id": "AC-11",
      "severity": "low",
      "title": "tools/check_dist.mjs がちょうど 600 行で、収めるためにドキュメントコメントを縮めた。次に 1 行足すと LINT-11 の警告が出る",
      "where": "tools/check_dist.mjs（600 行）",
      "evidence": "`wc -l tools/check_dist.mjs` → 600。① の時点も 600（snap1）。② で SEC-05 の行・SCRIPT_RE・checkExternal が増えた分、既存のコメント（ヘッダ・EXTERNAL_FORBIDDEN の SEC-03・SCHEMELESS_HOST など）を縮めて 600 に収めた（開発者の申告。git diff で確かめた。意味は変わっていない）。AC-T1a-14 ① は満たしている（600 以下・警告 0 件）。ただし T1c-1 の WebRTC の網など、次の変更ですぐ DEF-003 と同じ状態に戻る。test/tools/gate.test.js（600 行。T1a-3 の外）も同じ。",
      "repro": "`wc -l tools/check_dist.mjs test/tools/gate.test.js`。`node tools/check.mjs` は LINT-11 合格。",
      "suggestion": "T1c-1 の前に、check_dist.mjs から LINT-03・04（ホーム画面とメディア）か LINT-01（checkExternal と EXTERNAL_FORBIDDEN）を別のファイルに分けることを、テックリードの判断で計画に入れる。"
    },
    {
      "id": "AC-12",
      "severity": "low",
      "title": "test/tools/build.check.test.js に生の U+200B（幅の無い空白）が 2 つ残っている（T1a-3 の前からある。U+FEFF を直したのと同じ種類）",
      "where": "test/tools/build.check.test.js:208・225",
      "evidence": "`grep -nP '[\\x{200B}]' test/tools/build.check.test.js` → 208 行目 `broken('<head>\\n', '<head>\\n​x\\n')`、225 行目 `const zw = '​';`。HEAD でも 187・204 行目にある。U+FEFF の 2 か所（build.test.js:73、check.test.js の旧 399 行目）は ﻿ に直っていて、生の U+FEFF は tools・test に 0 個。",
      "repro": "C:\\dev\\g_boxing で `grep -nP '[\\x{200B}\\x{FEFF}]' test/tools/*.js tools/*.mjs`（読むだけ）。",
      "suggestion": "code_T1b_2026-12-05.md §4.6 と同じ考え方で '​' のエスケープに書き換える（振る舞いは変えない）。T1a-3 の範囲の外なので、次に build.check.test.js を触るときでもよい。"
    }
  ],
  "checked": [
    "AC-T1a-14 ②（① の後の名前の一覧）: 自分で作った reporter（describe > test の題をつなぎ、並べ替え、ファイル名を除く）で、HEAD を git archive したコピーと、HEAD に開発者の ① の写し（scratchpad/wf/impl_T1a-3/snap1 の tools 4 本・test/tools 5 本）を重ねたコピーを流した。どちらも 533 件・pass 533 で、差は空（diff の出力なし）。dev の orig/ の 5 ファイルが HEAD と同じであることを cmp で確かめた。① の中身が移しただけであることは、行を並べ替えた集まりの差で確かめた。テストの差は import・ヘッダのコメント・自己検査の期待値（own.filter(…LINT-11 の警告を除く) から lintFile(...) が []）・U+FEFF のエスケープだけ。道具の差は export の追加と、LINT-08 を pureApiHits に移したこと（同じ論理であることを読んで確かめた）だけ。check_dist.mjs は ① で変わっていない",
    "② の後の一覧: HEAD と作業ツリーで比べると、題が変わったテスト 6 本と新しいテスト 19 本で 533 件から 552 件になり、全部 pass。開発者の申告と一致",
    "AC-T1a-14 ①: ① の時点（snap1）で check.mjs 512・check_lex 386・check_graph 278・check_dist 600・check.test 365・check_lex.test 178・check_graph.test 137 行で、node tools/check.mjs は LINT-11 合格。② の後は check.mjs 560・check_lex 526・check_graph 356・check_dist 600・check.test 454・check_lex.test 230・check_graph.test 150・build.check.test 570・build.test 520 行で、どれも 600 以下。npm run check の静的検査で LINT-11 合格（警告 0 件、対象 66 ファイル）",
    "AC-T1a-14 ③: SOURCE_DATE_EPOCH=86400 node tools/build.mjs の dist/index.html の SHA-256 は、HEAD・① の写し・作業ツリー・core.autocrlf=true で clone したコピーのどれも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50",
    "npm run check（E2E を含む。E2E_PORT=5210・SOURCE_DATE_EPOCH=86400、作業ツリーのコピー）: ① lint 2.8 秒 合格、② ユニット 14.0 秒 合格（tests 552・suites 65・fail 0）、③ 省略、④ E2E 36.3 秒 合格（4 プロジェクト、60 passed）、合計 53.3 秒。coverage/summary.md の判定は合格（core の 7 ファイルは 100%）。git status に生成物は出ない（AC-T1a-12）",
    "AC-T1a-04: lint は 60 秒以内で緑。規則ごとに落ちる入力と通る入力のテストがある（LINT-07 は check_graph.test.js に。AC-10 を参照）",
    "AC-T1a-15 の表の入力を 1 つずつ（probe2・probe3。バックスラッシュが縮まないように § で書いて置き換えた）: 落ちる入力（'\\\\\\\\evil.example'・'/\\\\evil.example'・'\\x5c\\x5c…'・'/\\x5c…'・'https\\x3a//…'・String.raw`\\\\evil.example`・httpEquiv・'http-equiv'・'HTTP-EQUIV'・new Date;・Math['random']・Math?.['random']・Date['now']・setHTMLUnsafe・parseHTMLUnsafe・setHTML、LINT-08 の網の 13 個）が全部、仕様のとおりの規則で落ちる。通る入力（new RegExp('\\\\d+')・'\\\\p{L}'・'C:\\\\temp'・'/\\evil.example'、T1b の 6 行）が全部通る。text.js として Intl.Segmenter と normalize('NFC') は通り、Intl.Collator と Math.random は落ちる。dist の script に入れても同じ結論になり、HTML の部分の \\\\evil.example は落ちる。test/unit の await import(url)、platform/x.calc.js→platform/kv.js、ui/x.calc.js→platform/kv.js は落ち、app.boot.test.js、node:fs、platform/x.calc.js→core/types.js、ui/x.calc.js→core/a.js は通る（テストにある）。isLintTarget の 3 つのパス、LINT_SCOPE と tsconfig の include・exclude の一致もテストにある",
    "AC-T1a-15 の期待は手で書いてある（行番号・ラベル・MATH_ALLOWED の 18 個・依存の表・cookJs と jsRuntimeView の期待の文字列）。check_lex.test.js の新しい 4 本を読み、入力のバックスラッシュの数が題のとおりであることを確かめた（例: '/* //x */ b = \"\\\\\\\\\\\\\\\\h\";' は書いたとおり 4 個で、実行時は 2 個）。fixtures の ac15_runtime_bad・good も cat で生のバイトを確かめた",
    "壊し試験（道具のテスト 195 本）: M3（if の条件の ) の後をタグ付きに）・M4（dist の script のコメントを見ない）・M5（dist の script を書いたとおりに見る）・M6（行の継続）・M7（\\e で \\ を残す）・M12・M13・M16・M17・M19（http-equiv の i フラグ）・M20（正規表現の中身を残す）・M21（ソースの LINT-01 を書いたとおりに戻す）・M25 は全部 KILLED。生き残ったのは M1・M2・M23・M24・M26（AC-01・02・09）",
    "LINT-08 の書き方の違い: Math. random・改行・コメントを挟む形、Math・Math・\\u{44}ate・s.normalize・globalThis、Reflect.get(Math,…)、Math.random`x`、x.toLocaleString の参照は全部落ちる。text.js の (Intl).Segmenter と const { Segmenter } = Intl も落ちる（厳しい側）",
    "LINT-01 の書き方の違い: タグ無しのテンプレートの \\\\\\\\・\\x5c、\\134（8 進）、\\、\\u{5c}・\\u{00005C}、\"\\/\\/\"、\\x2f\\x2f、ht\\x74ps、ws\\x3a、https、行の継続、オブジェクトの値、${} の中の入れ子のテンプレート、'http\\x2dequiv'、`http-equiv`、meta['httpEquiv']・meta['httpEquiv']、{ httpEquiv: … } は全部落ちる。文字列の連結は既知の見逃し（仕様どおり）",
    "T1b の src/core の 7 ファイルは、直した LINT-08 で lintFile が []（テストがあり、lint 全体も緑）。src/**・tools/build.mjs・gate.mjs は変わっていない（git status と git diff --stat）",
    "U+FEFF: build.test.js:73 と check.test.js（今は 332 行目）は '﻿' のエスケープになっていて、tools・test に生の U+FEFF は 0 個",
    "LINT_SCOPE の判定（Windows）: win32 で listLintTargets(根) の 66 件が、git ls-files --cached --others --exclude-standard から自分で計算した一覧と一致した（差 0）。\\ のパスの振る舞いは AC-07",
    ".gitattributes: 新しいファイル（tools/check_lex.mjs・check_graph.mjs、test/tools/check_lex.test.js・check_graph.test.js、fixtures の ac15_*.js・graph_calc/**）は git check-attr で text: set・eol: lf。作業ツリーのバイトにも CR は 0 個。スクラッチのコピーで仮のコミットをし、git clone -c core.autocrlf=true で取り直したコピーでも CR は 0 個で、npm ci・build（SHA-256 は同じ）・道具のテスト 195 本 pass・node tools/check.mjs 合格",
    "モジュールの境界: check_lex.mjs は何も import しない。check_graph.mjs と check_dist.mjs は check_lex.mjs だけを import し、check.mjs が全部を import する（循環なし）。check_dist.mjs から blankHtmlComments を export し直しているので、build.mjs の import は変わらない",
    "依存は増えていない（package.json・package-lock.json は差分なし）"
  ],
  "notChecked": [
    "① の直後の状態は、開発者の写し（scratchpad/wf/impl_T1a-3/snap1）を HEAD に重ねて作り直したもので、作業ツリーからは作り直せない。タイムスタンプ（snap1 は 17:01:59、names_after1 は 17:00:46、② の編集は 17:09 以降）は話が合っているが、写しが ① の全部のファイル（fixtures を含む）と同じだとは証明できない",
    "実機（iPhone Safari・Android Chrome）での確認（この観点の範囲外。E2E のエミュレーションだけ）",
    "Linux・macOS（区切りが / の OS）での npm run check（win32 だけで回した）",
    "開発者の質問 1・2（文字列のキーで normalize を引く形、({}).constructor.constructor で Function に届く形、dist の script のコメントを書いたとおりに見る判断）への是非。振る舞いは確かめたが、判断はテックリードに任せる。test/unit の createRequire(…)(計算したパス) も SPEC-08 の網の外（仕様が見るのは import( だけ）だが、壊し試験はしていない",
    "作業の跡（スクラッチの中だけ）: scratchpad/wf/impl_T1a-3/AC の下に repo・head・step1・mut・cc（仮のコミット eced05d を 1 つ作った）・crlf の各コピーと、probe・mutate の道具、入力のファイルを置いた。C:\\dev\\g_boxing には何も書いていない（git は status・diff・log・check-attr・ls-files だけを使った）"
  ]
}
```

## 最後のテキスト

Let me simplify the budget lookup.
