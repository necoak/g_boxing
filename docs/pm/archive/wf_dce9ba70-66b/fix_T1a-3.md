# fix:T1a-3（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-aec6e02b6bcb64232
- フェーズ: Fix
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T09:55:18.122Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "fixed": [
    {
      "id": "BREAK-01",
      "how": "tools/check_graph.mjs: 語の前置き NOT_MEMBER を `(?<![\\w$])(?<!(?<!\\.)\\.)` にした。直前が 1 つだけの \".\" か \"?.\" ならプロパティとして数えない。スプレッドの \"...\" の後は語として数える。window・document・navigator・localStorage・indexedDB・performance・globalThis|self|global の行は asWord で当てる。pureGlobalHits は Math・Date・Intl をプロパティの位置でも数える（g.global.Math.random()・o.Date.now()・a?.Intl.Collator）。再現テスト: ac15_lint08_bad.js の 19〜31 行（{ ...globalThis }・f(...self)・{ ...Math }・{ ...Date }・[...window]・プロパティの位置の Math・Date・Intl など）。期待は check_graph.test.js に「LINT-08:行:メッセージ」の全件の一覧として手で書いた。直す前の道具（fix1/pre）では落ち、直した後は通る。経緯（申告）: 直しの途中で NOT_MEMBER に `\\s*` を入れ、『1.』と改行の後の globalThis（ASI で本物の識別子）がすり抜ける後退を自分で作った。`\\s*` を外して直し、bad の 28〜31 行（`1.` 改行 globalThis['Math']… と `2./*` 改行 `*/globalThis.Math.random()`）と変異 G34 で固定した。そのため『a.』と改行の後の self は HEAD と同じく数える（誤検知の側）。テックリード宛て: プロパティの位置とオブジェクトのキー（o.Math・o.Date）も数えるので、仕様の文より広い。判断をください。"
    },
    {
      "id": "BREAK-02",
      "how": "check_lex.mjs: jsRuntimeView が withRegex（正規表現の中身を残し、文字列は実行時の文字にした形。位置は text と同じ）も返す。LINT-01 は check.mjs と check_dist.mjs の両方で、API・入口の行を withRegex に、URL の形を text（正規表現の中身は空白）に当てる。scanExternal に urlText の引数を足した。\"}\"/1 を正規表現と読み違えても、中の本物のコードの fetch( を見逃さない。再現テスト: check_lex.test.js の lintFile の場合（function(){}/1 … fetch → LINT-01:2）と jsRuntimeView の withRegex。build.check.test.js の dist の場合（`\"}\" の後の \"/\" を正規表現と読み違えても…`）。変異 C10 と D10 は KILLED。端から端の探り: コピーの src に足すと check.mjs も build --check-dist も exit 1。テックリード宛て: API の行は本物の正規表現の中身（/fetch\\(/ など）にも当たるようになった。N2 ③ の「正規表現は見ない」は URL の行だけ、と読んでよいか確認をください。残る穴: 読み違えた範囲の中の URL の形（{}/1+'//evil.example'/1）は見逃したまま。"
    },
    {
      "id": "SEC-01",
      "how": "BREAK-02 と同じ直し（withRegex に API の行を当てる）。再現テスト: check_lex.test.js の lintFile で、RTCPeerConnection と 'turn:' から LINT-01:2 が 2 件出る。build.check.test.js の dist の場合で [RTCPeerConnection, SCHEME_LABEL]。端から端: src/app/boot.js に入れると、ソースでも dist でも RTCPeerConnection と 'turn:' の両方が誤りになる（fix1/e2e_probe2_out.txt）。"
    },
    {
      "id": "AC-01",
      "how": "check_graph.test.js の MATRIX の列を 19 にした（src/match/b.calc.js と tools/c.calc.js を足した）。app・match・portrait・audio・core の calc の行を、期待を手で書いて足した。変異 M1・M1b・G17・G22 は KILLED。テックリード宛て（確認待ち）: match・portrait の calc から、同じ層の calc でない先は「許さない」で固めた（積の規則で純粋な行に無いため）。"
    },
    {
      "id": "AC-03",
      "how": "(1) を直した: プロパティの位置の .Math・.Date・.Intl を数える（BREAK-01 と同じ直し。bad の 25〜27 行。変異 G31）。(2) は直していない。top・parent・frames・crypto・process と @ts-expect-error で型の検査を外す形は、仕様の穴なので禁止の一覧に足さなかった。テックリードの判断を待つ。"
    },
    {
      "id": "BREAK-04",
      "how": "check_lex.mjs の isTagPosition: \".\" 1 文字（\"...\" の後）はタグにしない。\".名前\"・\"]\"・\"`\" の後はタグにする。default・extends を REGEX_AFTER_WORDS に足した。check_lex.test.js にタグの見分けの場合を足した: await・yield・void・throw・case・else・do・in・of・instanceof・delete・new・default・extends の後はタグでない。テンプレートの直後のテンプレートはタグ。変異 L02・L03・L32 は KILLED。"
    },
    {
      "id": "BREAK-05",
      "how": "check_lex.test.js の cookJs に場合を足した: 大文字の \\xHH・\\uHHHH、U+2029 の行の継続、\\b \\f \\v \\r、古い 8 進（'\\47\\400\\7'）、\\u{10FFFF} と範囲外の \\u{110000}。runtime_bad の 15・18 行で lintFile も確かめる。変異 L06〜L12 と L08・L09 は KILLED。"
    },
    {
      "id": "BREAK-06",
      "how": "テストを足した: 識別子 global（ac15_lint08_bad.js 19 行。変異 M2）、テンプレートの http-equiv（build.check.test.js の FORBIDDEN_CASES と ac15_runtime_bad.js 16 行。変異 D02）、`import (` と `import` 改行 `(`（check.test.js の LINT-07 の動的 import のテスト。変異 C04）。"
    },
    {
      "id": "SEC-05",
      "how": "check_lex.mjs に LINE_END（LF・U+2028・U+2029）と lineEnd を足した。行のコメントと hashbang はそこで閉じる。再現テスト: check_lex.test.js の「行のコメントは U+2028・U+2029 でも閉じる」と、lintFile の場合（U+2028 の後の innerHTML・Math.random・eval が LINT-09・08・10）。変異 L31 は KILLED。端から端: src/core/math.js の `// c<U+2028>…Math.random()` は LINT-08 になる。"
    },
    {
      "id": "SPEC-02",
      "how": "BREAK-01 と同じ NOT_MEMBER の直しで、スプレッドの \"...\" をメンバーと読み違えなくなった。normalize の行は `(?<!\\.)\\.\\s*normalize` にしたので、[...normalize(x)] は数えない（頼まれていない変更。good の 11 行。変異 G32）。テックリード宛ての申告: 『...normalize』を数えなくなった。"
    },
    {
      "id": "AC-02",
      "how": "識別子 global を ac15_lint08_bad.js の 19 行（global['Math']['random']()）で確かめる。プロパティの a.global と b?.global は good の 8〜9 行で通る。変異 M2-G01 は KILLED。"
    },
    {
      "id": "AC-07",
      "how": "check_graph.mjs に assertSlashPath を足した。\"\\\" を含むパスは RangeError にする。layerOf・isPureModule（isImportAllowed は layerOf 経由）・check.mjs の isLintTarget・lintFile の頭で呼ぶ。黙って unknown や対象外にしない。再現テスト: check.test.js と check_graph.test.js に RangeError のテストを 1 本ずつ。変異 G33・C11 は KILLED。"
    },
    {
      "id": "AC-09",
      "how": "完全一致の例外のテストを足した。text.js は context.js・src/match/text.js・src/core/sub/text.js が落ちる（変異 M23）。app.boot.test.js は x.boot.test.js・sub/app.boot.test.js が落ちる（変異 M24）。テンプレートの前の await は ac15_runtime_bad.js 17 行で確かめる（変異 M26）。"
    },
    {
      "id": "AC-12",
      "how": "build.check.test.js の生の U+200B（2 か所）を `​` のエスケープにした。動きの欠陥ではないので再現テストは無い。代わりに、道具・テスト・fixtures に U+2028・U+2029・U+200B・U+FEFF の生の文字が無いことを grep で確かめた。"
    },
    {
      "id": "BREAK-07",
      "how": "calc の行は AC-01 で直した。layerOf('src/ui/xcalc.js') は 'ui'、isPureModule は false（変異 G16・G17）。isLintTarget('a/tools/x.mjs') は false（変異 C07）。テストは check_graph.test.js と check.test.js に足した。"
    },
    {
      "id": "BREAK-08",
      "how": "名前の確かめ: AC-15 の LINT-08 のテストで、メッセージの名前まで全件を比べるようにした（Date.now・Date(・GLOBAL など。変異 G13）。dist のコメントの印: withScript('//evil.example') は []（変異 D08）。重複を除く: fetch(a);fetch(b); は 1 件（変異 D09）。テストは build.check.test.js に足した。"
    },
    {
      "id": "BREAK-09",
      "how": "check_lex.test.js にテストを足した。テンプレートの中のエスケープした \"`\" と \"${\" は、文字の部分のままで読む。for の条件の \")\" の後の \"/\" は正規表現として読む。lintFile の場合（LINT-01:2 と LINT-01:3）も足した。変異 L04・L27 は KILLED。"
    },
    {
      "id": "SEC-04",
      "how": "isTagPosition は \"...\" の後のテンプレートをタグにしない。default・extends の後のテンプレートもタグにしない。再現テスト: check_lex.test.js のタグの場合（スプレッドは false）と lintFile の場合（`f(...`\\x2F\\x2Fevil…`)` → LINT-01:2）。変異 L30・L32 は KILLED。"
    },
    {
      "id": "SPEC-06",
      "how": "AC-01 と同じ直し（MATRIX に match calc と portrait calc の行を手で書いた）。同じ層の calc でない先は「許さない」。テックリードの確認待ち。"
    },
    {
      "id": "SPEC-08",
      "how": "LINT-08 のテスト 5 本と isPureModule のテストを、check.test.js から check_graph.test.js の describe 'check: LINT-08（純粋な層の禁止 API）' へ移した。題は同じで、describe の名前だけ変わった。テスト名の一覧の差分は fix1/names_diff_fix1.txt。件数: ユニット＋道具は 552 → 559、道具の 4 本は 195 → 202。テックリード宛て: AC-T1a-04 の文（テストの場所・件数）を直す必要があるか判断をください。"
    },
    {
      "id": "SPEC-10",
      "how": "新しく足した行のうち 120 文字を超える行を分けた（check_graph.mjs の normalize の行、check.test.js の tools の一覧、check_lex.test.js の 2 行、check_graph.test.js の 2 行、題など）。題は + でつないだので、文は同じ。HEAD からある行は変えていない。"
    },
    {
      "id": "SPEC-11",
      "how": "check_lex.mjs の blankHtmlComments をやめ、名前を stripHtmlComments の 1 つにした（中身は同じ正規表現）。check_dist.mjs から使っていない再エクスポート `export { blankHtmlComments }` を消し、stripHtmlComments を import するようにした。MATRIX の古いコメントも今の表（§5.2 v1.6 の render.js の行・calc の行）に直した。"
    }
  ],
  "notFixed": [
    {
      "id": "SPEC-07",
      "reason": "check_dist.mjs はちょうど 600 行で、余裕が 0 行のまま（上限は守れている）。余裕を作るには、外部通信の検査を新しいファイル（check_external.mjs など）に分ける必要があるが、新しいファイルは許されたパスの外。テックリードに、次のタスクで分けるかどうかの判断を求める。"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check の結果（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\fix1\\check_run2.log。最後の変更の後に流した。exit 0）\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 3.4 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 16.6 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし） |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 41.7 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173 |\n| 合計 | 62.1 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n**守る条件の確かめ**\n- AC-T1a-14 ①: 行数は check.mjs 565、check_lex.mjs 538、check_graph.mjs 380、check_dist.mjs 600、check.test.js 421、check_lex.test.js 283、check_graph.test.js 318、build.check.test.js 587、build.test.js 520 で、すべて 600 以下。LINT-11 は合格で警告 0。CR と生の不可視の文字も無い。\n- AC-T1a-14 ③: SOURCE_DATE_EPOCH=86400 の dist の SHA-256 は 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 のまま（fix1\\dist_sha_after2.txt）。\n- T1b の src/core の 7 ファイル: LINT-08 は合格のまま。専用のテストと lint ① で確かめた。\n\n**道具のテスト**\n- 4 本は 202 件がすべて合格。\n- ユニット＋道具は 559 件で、落ちたものは 0。\n\n**根拠のファイル**（すべて C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\fix1 の下）\n- 壊し試験: mutate_out_run2.txt。最後のコードで 40 件がすべて KILLED、NOT-APPLIED は無い。mutate_out_all.txt は `\\s*` を外す前の結果。\n- 端から端の探り: e2e_probe2_out.txt（最後のコード）。check.mjs も build --check-dist も exit 1 で、BREAK-01・02、SEC-01・05 を捕まえた。e2e_probe_out.txt は最後の変更の前の結果。\n- テスト名の差分: names_diff_fix1.txt。\n\n**申告**\n- fix1\\pre・post・post2・probe1・probe2 の node_modules は、作業ツリーの node_modules へのジャンクション。PowerShell 5.1 の Remove-Item -Recurse はジャンクションの先まで消すので、片付ける時は先にジャンクションを外すこと。\n- 間違って作ったファイルは無い。\n- docs/handover/agents/tech-lead.md の変更は開始時からあったもので、自分では触っていない。",
  "filesChanged": [
    "tools/check.mjs",
    "tools/check_lex.mjs",
    "tools/check_graph.mjs",
    "tools/check_dist.mjs",
    "test/tools/check.test.js",
    "test/tools/check_lex.test.js",
    "test/tools/check_graph.test.js",
    "test/tools/build.check.test.js",
    "test/tools/fixtures/check/README.md",
    "test/tools/fixtures/check/ac15_lint08_bad.js",
    "test/tools/fixtures/check/ac15_lint08_good.js",
    "test/tools/fixtures/check/ac15_runtime_bad.js"
  ]
}
```

## 最後のテキスト

All 40 mutants were killed. Asking the advisor for a final check before I return.
