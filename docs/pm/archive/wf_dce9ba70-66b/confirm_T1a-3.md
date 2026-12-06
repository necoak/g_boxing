# confirm:T1a-3（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a2fd257ae71c41204
- フェーズ: Confirm
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T10:11:35.377Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "confirmed": [
    {
      "id": "AC-01",
      "ok": true,
      "note": "直った。MATRIX（test/tools/check_graph.test.js:78-100）に app・match・portrait・audio・core の calc の行と、列 src/match/b.calc.js・tools/c.calc.js が手で書いて足してある。壊し試験は CONF\\mutate_out.txt にある。KILLED: M1（calc を ui・platform だけに戻す）、M1b（app）、M1c（match）、M1d（portrait）、M1f（audio）。M1e（core の calc を core の行に戻す）だけ SURVIVED だが、等価な変異で穴ではない（core の行と純粋な層の行が同じなので isImportAllowed は変わらず、変わるのは layerOf の名前だけ）。isImportAllowed の今／HEAD: app/x.calc.js→platform/kv.js が false/true、→ui/a.js が false/true（CONF\\probe_now.txt・probe_head.txt）。注: 判定では、match・portrait の calc から同じ層の calc でない先への列は『テックリードが確かめてから足す』としていた。開発者は『許さない』で先に固めた（テストのコメントに『確認待ち』とある）。テックリードの判断待ちとして unresolved に入れた。"
    },
    {
      "id": "AC-02",
      "ok": true,
      "note": "直った。ac15_lint08_bad.js の 19 行目に global['Math']['random']()、good の 8〜9 行目に a.global と b?.global がある。M2（正規表現から global を外す）は KILLED。探り: const g = global; は LINT-08 で落ち、a.global と b?.global は通る（HEAD はどれも通る）。"
    },
    {
      "id": "AC-03",
      "ok": true,
      "note": "開発者が直す分 (1)（回帰）は直った。o.Math.random()・top.Math.random()・top?.Math.random()・top.Date.now()・a.Math.exp(1)・a?.Intl.Collator は、今どれも LINT-08 で落ちる（CONF\\probe_now.txt）。G31（プロパティの位置の Math・Date・Intl を数えない形に戻す）は KILLED。(2)（仕様の穴）の top['Math']['random']() と crypto.getRandomValues(…) は、今も HEAD も通る。直さずにテックリードへ回した分（SEC-07・SEC-11 と同じ）なので unresolved の判断待ちに入れた。"
    },
    {
      "id": "AC-07",
      "ok": true,
      "note": "直った。バックスラッシュ区切りのパスを渡すと、isLintTarget・lintFile・isPureModule・layerOf はどれも RangeError を投げる。HEAD では false・0 件・false・'unknown' だった（CONF\\probe_now.txt の A07 の行）。G33（assertSlashPath を空にする）・C11（isLintTarget の呼び出しを外す）・C12（lintFile の呼び出しを外す）はどれも KILLED。テストは check.test.js と check_graph.test.js に 1 本ずつある。"
    },
    {
      "id": "AC-09",
      "ok": true,
      "note": "直った。探りの結果: src/core/context.js の Intl.Segmenter と src/match/text.js の normalize は LINT-08 で落ちる。test/unit/x.boot.test.js と test/unit/sub/app.boot.test.js の await import(url) は LINT-07 で落ち、test/unit/app.boot.test.js は通る。M23（text.js を名前の終わりで見る）・M24（.boot.test.js を名前の終わりで見る）・L01-no-await（REGEX_AFTER_WORDS から await を消す。M26 と同じ）は KILLED。"
    },
    {
      "id": "AC-12",
      "ok": true,
      "note": "直った。tools と test/tools の 112 ファイルに、生の U+200B・U+FEFF・U+2028・U+2029・U+200C・U+200D・U+2060 は 0 件（CONF\\invis_out.txt）。HEAD は 4 件: build.check.test.js:187・204 の U+200B、build.test.js:73・check.test.js:399 の U+FEFF。今は build.check.test.js:209・226 が ​ のエスケープになり、build.test.js の差分は 73 行目の 1 行（﻿ のエスケープ）だけ。"
    },
    {
      "id": "BREAK-01",
      "ok": true,
      "note": "直った。端から端で確かめた。コピーの src/core/types.js に指摘の 2 行（{ ...globalThis } を経由した .Math.random() と .Date.now()）を足すと、check.mjs は exit 1（types.js:324 で globalThis・self・global、:325 で Math.random・Date.now）。tsc の 3 つの設定は 0 だった（CONF\\e2e_out.txt の E1）。lintFile でも、{ ...globalThis } と { ...self } の後の g.global.Math.random()・g.Date.now() は LINT-08 で落ちる。B01-not-member-old（前置きを (?<![\\w$.]) に戻す）と G34（\".\" の後に \\s* を入れる）は KILLED。プロパティの位置とキーの Math・Date・Intl まで数えるので仕様の文より広い。この点はテックリードの判断待ち。"
    },
    {
      "id": "BREAK-02",
      "ok": true,
      "note": "直った。端から端で確かめた。コピーの boot.js に @ts-expect-error と function () {} / 1 + fetch(location.hash.slice(1)) / 1 を足すと、check.mjs は exit 1（boot.js:78 の fetch(）、build --check-dist も exit 1（fetch(）。tsc×3 は 0（CONF\\e2e_out.txt の E2）。C10（ソースの API の行を text に当てる）と D10（dist で同じ）は KILLED。開発者が書いた『残る穴』の例 {}/1+'//evil.example'/1 は、今も HEAD も LINT-01 と LINT-14 で落ちるので、再現しなかった。実際に残るのは、読み違えた範囲の中にエスケープで書いた URL（{} / 1 + '\\x2f\\x2fevil.example' + 1 / 1）で、今も HEAD も通る。後退ではない（CONF\\residual_out.txt）。"
    },
    {
      "id": "BREAK-04",
      "ok": true,
      "note": "直った。await と case の後のタグの無いテンプレート（\\x2f\\x2fevil.example）は LINT-01 で落ちる（HEAD は通る）。String.raw`a` の直後のテンプレートはタグ付きとして書いたとおりに数える。L01（await を消す）・L02（case を消す）・L03（\"`\" の後をタグにしない）は KILLED。"
    },
    {
      "id": "BREAK-05",
      "ok": true,
      "note": "直った。'\\x5C\\x5Cevil.example'・'\\\\evil.example' と、U+2029 の行の継続を挟んだ '/' + バックスラッシュ + U+2029 + '/evil.example' は LINT-01 で落ちる（HEAD はどれも通る）。KILLED: L06・L06b（U+2029・U+2028 の行の継続）、L07（1 文字のエスケープ）、L08・L09（大文字の 16 進）、L11（古い 8 進）、L12（\\u{…} の上限）。"
    },
    {
      "id": "BREAK-06",
      "ok": true,
      "note": "直った。M2（global）・D02（http-equiv の引用符の組から \"`\" を外す）・C04（import\\s*\\( を import\\( にする）は KILLED。探りでも、global['Math']['random']()、el.setAttribute(`http-equiv`, x)、await import (url)、import と改行を挟んだ ( は、どれも当たる。"
    },
    {
      "id": "BREAK-07",
      "ok": true,
      "note": "直った。G16・G17（'.calc.js' を 'calc.js' にする）・G22（isCalc の 'src/' を外す）・C07（matchesPattern の ^ を外す）は KILLED。layerOf('src/ui/xcalc.js') は 'ui'、isPureModule は false、isLintTarget('a/tools/x.mjs') は false。"
    },
    {
      "id": "BREAK-08",
      "ok": true,
      "note": "直った。KILLED: G13（Date.now の表示の名前）、G05（MEMBER_AFTER の頭の \\s*）、G06（SUBSCRIPT_AFTER の ?.）、D08（dist のコメントの印を除かない）、D09（重複を除かない）。LINT-08 のテストは「行:表示の名前」を全件比べる（check_graph.test.js:291）。"
    },
    {
      "id": "BREAK-09",
      "ok": true,
      "note": "直った。L04（テンプレートの中のエスケープで 1 文字だけ進める）と L27（PAREN_BEFORE_STATEMENT から for を消す）は KILLED。"
    },
    {
      "id": "SEC-01",
      "ok": true,
      "note": "直った。端から端で確かめた。boot.js に [+{ a: Date.now() } / 1, new RTCPeerConnection({ iceServers: [{ urls: 'turn:evil.example:3478' }] }), 2 / 1] を足すと、check.mjs は exit 1、build --check-dist も exit 1 で、どちらも RTCPeerConnection と 'turn:' の 2 件を出す。tsc×3 は 0。dist にはこのコードが残っていた（CONF\\e2e_out.txt の E3）。lintFile の指摘の入力も 2 件を出す。C10 と D10 は KILLED。"
    },
    {
      "id": "SEC-04",
      "ok": true,
      "note": "直った。[...`https\\x3a//evil.example`]、f(...`\\x2F\\x2Fevil.example`)、export default `\\x2f\\x2fevil.example` は、どれも LINT-01 で落ちる（HEAD はどれも通る）。L30（\".\" 1 文字の後もタグにする）と L32・L32b（default・extends を消す）は KILLED。"
    },
    {
      "id": "SEC-05",
      "ok": true,
      "note": "直った。端から端で確かめた。math.js に // c<U+2028>return Math.random(); を、boot.js に // c<U+2028>el.innerHTML = s; を足すと、check.mjs は exit 1（LINT-08 math.js:133、LINT-09 boot.js:78）。tsc×3 は 0（CONF\\e2e_out.txt の E4）。lintFile では U+2029 の後の eval も LINT-10 で落ちる。L31（行の終わりを LF だけにする）は KILLED。"
    },
    {
      "id": "SPEC-02",
      "ok": true,
      "note": "直った。({ ...globalThis }).localStorage、{ ...Math }、{ ...Date }、f(...self)、[...global]、[...window] は、どれも LINT-08 で落ちる（HEAD はどれも通る）。B01-not-member-old は KILLED。注: [...normalize(x)] は数えなくなった（HEAD は数えていた。開発者が申告済み。G32 は KILLED）。この点はテックリードの判断待ちとして unresolved に入れた。"
    },
    {
      "id": "SPEC-06",
      "ok": true,
      "note": "直った。MATRIX に src/match/x.calc.js と src/portrait/x.calc.js の行が手で書いてあり、同じ層の calc でない先は『許さない』。M1c と M1d は KILLED。この読み方が意図どおりかは、テックリードの確認待ち（AC-01 と同じ）。"
    },
    {
      "id": "SPEC-07",
      "ok": false,
      "note": "直していない（notFixed。low）。tools/check_dist.mjs は 600 行のままで、上限の内にあり、LINT-11 の警告は 0。分けるには許されたパスの外の新しいファイルが要るので、テックリードが判断する。指示のとおり unresolved には入れない。"
    },
    {
      "id": "SPEC-08",
      "ok": true,
      "note": "直った。LINT-08 のテスト 5 本と isPureModule のテストは、check_graph.test.js の describe『check: LINT-08（純粋な層の禁止 API）』（208 行〜）に移った。check.test.js に残る LINT-08 は、RULES の一覧（317 行）だけ。名前の一覧の差は describe の名前だけ。AC-T1a-04 の文を直すかは、テックリードの判断待ち。"
    },
    {
      "id": "SPEC-10",
      "ok": true,
      "note": "直った。9 つのファイルで 120 字を超える行は 6 行あるが、どれも HEAD に同じ中身の行がある。新しく書いた行で 120 字を超えるものは 0（CONF\\longlines_out.txt）。"
    },
    {
      "id": "SPEC-11",
      "ok": true,
      "note": "直った。blankHtmlComments という名前は、tools と test のコードから消えた（残るのは check_lex.mjs:413 のコメントだけ）。check_dist.mjs は stripHtmlComments を check_lex.mjs から import している。MATRIX の説明は『render.js の行は guidelines §5.2（v1.6）』に直った。"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check の結果。作業ツリー C:\\dev\\g_boxing で確認役が流した（2026-12-05 18:56、exit 0）。ログは C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\CONF\\check_run.txt。\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 2.5 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 10.5 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 29.4 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定） |\n| 合計 | 42.6 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n**段ごとの中身**\n- ① ソースの静的検査（対象 66 ファイル）: LINT-01・05〜14 はすべて合格。LINT-11 も合格で、警告は 0。dist の検査: LINT-01〜04・15 はすべて合格。\n- ② tests 559・pass 559・fail 0（test/unit と test/tools）。\n- ④ 60 passed。ログの「x」の行は、落ちることを期待する壊し試験のテスト。",
  "coverageSummary": "# モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）\n\n- 判定: **合格**\n- 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。\n\n## ファイルごとの下限\n\n| ファイル | 行 % | 分岐 % | 関数 % | 下限（行/分岐/関数） | 判定 |\n|---|---|---|---|---|---|\n| src/core/errors.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/hash.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/math.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/rng.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/seeds.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/text.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n\n## まとめて見る下限\n\n| 範囲 | 行 % | 分岐 % | 下限（行/分岐） | 判定 |\n|---|---|---|---|---|\n| core/** 全体（7 ファイル） | 100.0 | 100.0 | 90/80 | 合格 |\n\n## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）\n\n| ファイル | 行 % | 分岐 % | 関数 % |\n|---|---|---|---|\n| src/app/boot.js | 100.0 | 81.8 | 100.0 |\n| src/config/audio.js | 100.0 | 100.0 | 100.0 |\n| src/config/backup.js | 100.0 | 100.0 | 100.0 |\n| src/config/budget.js | 100.0 | 100.0 | 100.0 |\n| src/config/career.js | 100.0 | 100.0 | 100.0 |\n| src/config/fight.js | 100.0 | 100.0 | 100.0 |\n| src/config/portrait.js | 100.0 | 100.0 | 100.0 |\n| src/config/storage.js | 100.0 | 100.0 | 100.0 |\n| src/config/timing.js | 100.0 | 100.0 | 100.0 |\n| src/config/ui.js | 100.0 | 100.0 | 100.0 |\n| src/config/version.js | 100.0 | 100.0 | 100.0 |\n| src/core/types.js | 100.0 | 100.0 | 100.0 |\n| src/data/strings_ja.js | 100.0 | 100.0 | 100.0 |\n| src/main.js | 0（import なし） | 0（import なし） | 0（import なし） |\n\n（注: T1a-3 は道具だけのタスクで、src/ のカバレッジの表は変わらない。tools/ はこの表の対象外。道具の充足は、壊し試験 47 件で見た。46 件が KILLED、1 件は等価な変異。）",
  "acEvidence": [
    {
      "id": "AC-T1a-04",
      "pass": true,
      "evidence": "npm run check の ① lint は 2.5 秒で合格（60 秒以内。中身は静的検査・tsc×3・dist の検査）。規則ごとに、落ちる入力と通る入力のテストがある。置き場は test/tools/check.test.js（LINT-01・05・06・09〜14 と範囲）、check_lex.test.js（字句）、check_graph.test.js（LINT-07・LINT-08）と、dist の側の build.check.test.js。注: 仕様の文は『check.test.js にある』のままで、3 つのファイルに分けた今の形とずれている（SPEC-08・AC-10。文を直すかはテックリードの判断）。"
    },
    {
      "id": "AC-T1a-14 ①",
      "pass": true,
      "evidence": "T1a-3 の終わりの行数（CONF\\wc_now.txt）: check.mjs 565、check_lex.mjs 538、check_graph.mjs 380、check_dist.mjs 600、check.test.js 421、check_lex.test.js 283、check_graph.test.js 318、build.check.test.js 587、build.test.js 520。どれも 600 以下で、npm run check の LINT-11 は合格（警告 0）。① の直後: 開発者が保存した snap1 を HEAD の木に重ねて作り直した（CONF\\snap1tree）。行数は check.mjs 512、check_lex 386、check_graph 278、check_dist 600、check.test 365、check_lex.test 178、check_graph.test 137、build.check.test 512。その木で node tools/check.mjs を流すと exit 0 で、LINT-11 は合格。"
    },
    {
      "id": "AC-T1a-14 ②",
      "pass": true,
      "evidence": "確認役の reporter（CONF\\names.mjs。describe と test の題を ' > ' でつなぎ、ファイル名を除いて並べ替える）で作った名前の一覧は、HEAD（CONF\\names_head.txt）も ①（CONF\\names_snap1tree.txt）も 533 件。diff の差は空（CONF\\names_diff_head_vs_step1.txt）。どちらも FAIL は 0 件。開発者の names_before.txt・names_after1.txt とも一致した。期待値を [] に変えたのは 1 か所: check.test.js の自己検査（HEAD の 406〜418 行）で、tools/check.mjs と test/tools/check.test.js の LINT-11 の警告を除く filter をやめ、[] と比べる形にした（名前は ① では変わらない）。② の後（今）は 559 件で、① との差は 9 件が消え 35 件が増えた（CONF\\names_diff_step1_vs_now.txt。題を変えたテスト・移したテスト・足したテスト）。"
    },
    {
      "id": "AC-T1a-14 ③",
      "pass": true,
      "evidence": "SOURCE_DATE_EPOCH=86400 で node tools/build.mjs を流した。HEAD の木（CONF\\head）と今の木のコピー（CONF\\repo2）のどちらでも、dist/index.html の SHA-256 は 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50、build-report.json は a71bab6314a791ecf767e59b8c089c2a00ff42f9abd103e8636f18f93c6c464f で同じ（CONF\\dist_sha.txt）。"
    },
    {
      "id": "AC-T1a-15",
      "pass": true,
      "evidence": "AC-T1a-15 の表の入力 55 件を、期待を手で書いて作業ツリーの道具に流した（CONF\\ac15.mjs → CONF\\ac15_out.txt）。NG は 0。内訳: lintFile が 48 件（LINT-01・07・08・09 の落ちる入力、通る入力、LINT-08 の網、text.js の例外とその外）、isImportAllowed が 4 件、isLintTarget が 3 件。テストの側: check.test.js の『LINT-01（ソース。AC-T1a-15）』2 本、check_graph.test.js の『LINT-08（AC-T1a-15）』3 本と『*.calc.js は純粋な層…（AC-T1a-15）』、build.check.test.js の『AC-T1a-15: AC-05・SEC-05 の形を script の本文に入れると…』と『script の外（HTML の部分）は書いたとおりに数える』は、どれも合格。T1b の src/core の 7 ファイル（errors・hash・math・rng・seeds・text・types）は、直した LINT-08 でも合格（テスト『T1b の src/core の 7 ファイルは、直した網でも合格のまま』と、lint ① の LINT-08 の合格）。"
    },
    {
      "id": "DEF-003（TL-03）",
      "pass": true,
      "evidence": "tools/check.mjs は 1,128 行から 565 行に、test/tools/check.test.js は 651 行から 421 行になった。字句は check_lex.mjs（538 行）、グラフと LINT-08 は check_graph.mjs（380 行）に分けた。テストも check_lex.test.js（283 行）と check_graph.test.js（318 行）に分けた。LINT-11 の警告は 0。"
    },
    {
      "id": "DEF-004（TL-04 ②）",
      "pass": true,
      "evidence": "layerOf は *.calc.js を『フォルダの層 + Calc』の層として返す。isImportAllowed は、フォルダの層の行と純粋な層の行の両方が許す先だけを許す。MATRIX（19 列 × 21 行。手で書いた）に、ui・platform・core・match・portrait・audio・app の calc の行がある。壊し試験 M1・M1b・M1c・M1d・M1f は KILLED（M1e は等価な変異）。HEAD と比べると、app/x.calc.js → platform/kv.js は true から false に変わった。"
    },
    {
      "id": "T1a の AC-T1a-01〜13 と T1b を壊さない",
      "pass": true,
      "evidence": "npm run check の 4 つの段は、どれも合格だった（① lint、② 559 件、③ は T2d まで省略、④ E2E は 4 つの設定で 60 passed）。git diff HEAD で見ると、src/**・tools/build.mjs・tools/gate.mjs・package.json・package-lock.json・.gitattributes は変わっていない。依存も足していない。"
    },
    {
      "id": "SEC-05（QR-038）・SEC-08（QR-022）の違反の入力のテスト",
      "pass": true,
      "evidence": "SEC-05 の入力は LINT-01 で落ちる: m.httpEquiv = 'refresh'、el.setAttribute('http-equiv'・'HTTP-EQUIV'・`http-equiv`, x)。ソースは ac15_runtime_bad.js と lint01_bad.js、dist は build.check.test.js の FORBIDDEN_CASES の 3 本（『el.setAttribute(\"HTTP-EQUIV\",x) は…』など）で確かめる。SEC-08 の入力は LINT-09 で落ちる: el.setHTMLUnsafe(s)、Document.parseHTMLUnsafe(s)、el.setHTML(s)（lint09_bad.js、テスト『LINT-09: HTML として入れる API（setHTMLUnsafe など）…』）。ac15_out.txt でも同じ結論。"
    },
    {
      "id": "U+FEFF の 2 か所（T1b のレビュー §4.6）",
      "pass": true,
      "evidence": "build.test.js:73 と check.test.js（旧 399 行目、今は 299 行目）は、どちらも ﻿ のエスケープになった。build.test.js の差分は、この 1 行だけ。tools と test/tools に生の U+FEFF は 0 件（CONF\\invis_out.txt）。"
    }
  ],
  "viewpoints": "| 観点 | 該当 | テストの名前（describe > test）と根拠 |\n|---|---|---|\n| U1 境界値 | あり | 3 つの境界を押さえている。<br>・行数: 『check: ファイルごとの規則 > LINT-11: 600 行までは何も出さず、601 行で警告（誤りにはしない）』と『check: 全体・表示・コマンド > コマンド: 警告だけなら終了コード 0 で「警告」と出す（601 行のファイル 1 つ。BREAK-11）』。<br>・コードポイントの上限: 『cookJs: 1 文字のエスケープ・\\xHH・\\uHHHH・\\u{…}・古い 8 進・行の継続…』で \\u{10FFFF} と \\u{110000} の両側を見る。<br>・Math の名前の一覧の端: 『LINT-08（AC-T1a-15）: Math は \".\" か \"?.\" と許された 18 の名前だけ…』で、許す 18 個と一覧の外の Math.fround を見る。 |\n| U2 不変条件 | あり | 『jsRuntimeView: 長さは元と同じ…』（位置と長さを保つ）。『toSource: 行の継続を含む文字列の後も行番号がずれず…』。『LINT-08（AC-T1a-15）: T1b の src/core の 7 ファイルは、直した網でも合格のまま』。 |\n| U3 決定性 | あり（計測） | dist の SHA-256（SOURCE_DATE_EPOCH=86400）は T1a-3 の前後で同じ（AC-T1a-14 ③。確認役の計測で、テストではない）。道具は入力だけで結果が決まる関数で、乱数も時刻も使わない。『isImportAllowed: guidelines §5.2 の表の全部の組み合わせ』は、同じ入力に同じ結論を返すことを全部の組で固める。 |\n| U4 異常系 | あり | 次の 6 本。<br>・『check: 範囲と対象外 > \"\\\" 区切りのパスは isLintTarget・lintFile が RangeError…（AC-07）』<br>・『check: LINT-07 > \"\\\" 区切りのパスは layerOf・isPureModule が RangeError…』<br>・『check: 字句 > 閉じないブロックのコメント・文字列・テンプレートは problems に出す（BREAK-08）』<br>・『check: 字句 > 行の終わりまでに閉じない \"/\" は正規表現にしない』<br>・『build: … > script の本文を字句に分けきれない…』<br>・『parseCheckArgs: …値の無い --root と知らない引数は RangeError』 |\n| U5 移行 | なし | セーブの版や移行を扱わない（道具のタスク）。 |\n| U6 式の手計算 | あり（期待を手で書く） | 定数から作らず、手で書いた期待を使う。<br>・MATRIX（19 列 × 21 行）: 『isImportAllowed: guidelines §5.2 の表の全部の組み合わせ』<br>・LINT-08 の『行:表示の名前』の全件: 『LINT-08（AC-T1a-15）: Math は…』<br>・戻した文字の期待: cookJs の表<br>・『タグの見分け: …』の表 |\n| U7 検証と無害化 | あり | 落ちる入力と通る入力を両方持つ。<br>・LINT-01: 『LINT-01（ソース。AC-T1a-15）: JS の文字列は実行時の文字で数える…』『…当たらない（実行時に \"\\\" が 1 文字の形・\"\\e\"・タグ付き）』『LINT-01（ソース）: 一覧の 23 の入口と URL の形…』<br>・LINT-07: 『LINT-07（test/unit の動的 import(）…』<br>・LINT-08: 『LINT-08（AC-T1a-15）: text.js の例外は Intl.Segmenter と normalize だけ…』<br>・LINT-09: 『LINT-09: HTML として入れる API（setHTMLUnsafe など）…』<br>・dist: 『AC-T1a-15: AC-05・SEC-05 の形を script の本文に入れると…』『\"}\" の後の \"/\" を正規表現と読み違えても…』 |\n| U8 往復 | なし | 往復する変換が無い（cookJs は実行時の文字に戻す一方向）。 |",
  "filesChanged": [
    "tools/check.mjs",
    "tools/check_lex.mjs",
    "tools/check_graph.mjs",
    "tools/check_dist.mjs",
    "test/tools/check.test.js",
    "test/tools/check_lex.test.js",
    "test/tools/check_graph.test.js",
    "test/tools/build.check.test.js",
    "test/tools/build.test.js",
    "test/tools/fixtures/check/README.md",
    "test/tools/fixtures/check/lint01_bad.js",
    "test/tools/fixtures/check/lint09_bad.js",
    "test/tools/fixtures/check/ac15_lint08_bad.js",
    "test/tools/fixtures/check/ac15_lint08_good.js",
    "test/tools/fixtures/check/ac15_lint08_text.js",
    "test/tools/fixtures/check/ac15_runtime_bad.js",
    "test/tools/fixtures/check/ac15_runtime_good.js",
    "test/tools/fixtures/check/graph_calc/src/core/a.js",
    "test/tools/fixtures/check/graph_calc/src/core/types.js",
    "test/tools/fixtures/check/graph_calc/src/platform/kv.js",
    "test/tools/fixtures/check/graph_calc/src/platform/x.calc.js",
    "test/tools/fixtures/check/graph_calc/src/ui/x.calc.js",
    "test/tools/fixtures/check/graph_calc/test/unit/b.js"
  ],
  "outOfScopeChanges": [
    "docs/handover/agents/tech-lead.md（開始時からあった、ほかのエージェントの未コミットの変更。触っていない）"
  ],
  "unresolved": [
    "テックリードの判断待ち（直しは済んでいる。DoD の前に確かめが要る）(a): AC-01・SPEC-06。match・portrait の *.calc.js から、同じ層の calc でない先（match/a.js・portrait/face.js）への import を、MATRIX で『許さない』に固めた。判定は『その列はテックリードが確かめてから足す』だったが、開発者が先に固めた（テストのコメントに『確認待ち』とある）。",
    "テックリードの判断待ち (b): BREAK-01・AC-03。LINT-08 は、プロパティの位置の Math・Date・Intl（o.Math・g.Date）と、オブジェクトのキー（{ Date: 1 }）も数える。仕様の文（識別子）より広い。",
    "テックリードの判断待ち (c): BREAK-02・SEC-01。API と入口の行（fetch( など）が、本物の正規表現の中身（/fetch\\(/ など）にも当たるようになった。N2 ③ の『正規表現は見ない』を URL の行だけと読んでよいか。残る穴: 読み違えた範囲の中のエスケープで書いた URL（{} / 1 + '\\x2f\\x2fevil.example' + 1 / 1）は、今も HEAD も通る（後退ではない）。開発者の書いた例 {}/1+'//evil.example'/1 は、今は LINT-01 と LINT-14 で落ちるので、再現しなかった（CONF\\residual_out.txt）。",
    "テックリードの判断待ち (d): SPEC-02（G32）。スプレッドの [...normalize(x)] を LINT-08 で数えなくなった（HEAD は数えていた。頼まれていない変更として開発者が申告済み）。",
    "テックリードの判断待ち (e): SPEC-08・AC-10。AC-T1a-04 の文『規則ごとのテストが test/tools/check.test.js にある』を、check*.test.js（3 つのファイル）に直すか。",
    "テックリードの判断待ち (f): AC-03 の (2)。仕様の穴で、開発者は直していない。純粋な層で top・parent・frames（window の別名）、crypto・process・setTimeout と、@ts-expect-error で tsc を黙らせる形が通る。top['Math']['random']() と crypto.getRandomValues(…) は、今も HEAD も LINT-08 を通る。SEC-07・SEC-11 と同じ件。",
    "未確認: ① の直後の証拠（行数・LINT-11・名前の一覧）は、開発者が保存した snap1（tools と test/tools）を HEAD の木に重ねて作り直した物で確かめた。snap1 が ① の直後の状態そのものかは、git の履歴が無いので確かめられない。名前の一覧は、開発者の names_before.txt・names_after1.txt とも一致した。",
    "確認役が間違って作ったもの（消していない）: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\CONF\\head2_node_modules_unused は、C:\\dev\\g_boxing\\node_modules へのジャンクション。ほかに CONF\\repo・CONF\\repo2・CONF\\head・CONF\\snap1tree の下の node_modules も、同じ先へのジャンクション（作業用で、意図して作った）。片付けるときは Remove-Item -Recurse を使わない（PowerShell 5.1 ではリンクの先の本物の node_modules まで消える）。先に cmd の rmdir（/s なし）でジャンクションだけを外す。"
  ],
  "declaration": "# T1a-3（道具の直し）完了の申告（確認役、2026-12-05）\n\n## 0. 前提\n- 仕様: T1_spec v0.9.13（cb26bbc。T1_spec を最後に変えたコミットと同じ）。HEAD は 8ad2db6。\n- 確認役の作業場所（以下「CONF」）: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\CONF。CONF の下に作った木は次の 4 つ。\n  - repo・repo2: 作業ツリーのコピー\n  - head: HEAD の木を git show で 1 ファイルずつ書き出したもの\n  - snap1tree: HEAD の木に開発者の snap1 を重ねた、① の直後の木\n- 作業ツリー C:\\dev\\g_boxing では、npm run check と読むだけの git（status・diff・log・show・ls-files）だけを使った。\n\n## 1. ① npm run check の結果（緑、exit 0）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 2.5 秒 | 合格 | LINT-01・05〜14（対象 66 ファイル）と dist の LINT-01〜04・15 はすべて合格。LINT-11 の警告は 0 |\n| ② ユニット quick＋カバレッジ | 10.5 秒 | 合格 | 559 件、fail 0 |\n| ③ sim smoke | — | 省略 | T2d で有効 |\n| ④ E2E スモーク | 29.4 秒 | 合格 | 4 つの設定で 60 passed |\n| 合計 | 42.6 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\nログ: CONF\\check_run.txt。\n\n## 2. ② coverage/summary.md\n判定は合格。src/core の 6 ファイルと core 全体は、行・分岐・関数がどれも 100%。T1a-3 は道具だけの直しなので、表は変わらない。全文は返り値の coverageSummary にあり、写しは CONF\\coverage_summary.md。\n\n## 3. ③ 観点 U1〜U8 の対応表\n返り値の viewpoints にある。あり: U1・U2・U3（計測）・U4・U6（期待を手で書く）・U7。なし: U5・U8。\n\n## 4. 受け入れ基準ごとの証拠（詳細は acEvidence）\n- **AC-T1a-04**: lint は 2.5 秒で合格。規則ごとのテストは check・check_lex・check_graph・build.check の 4 つのファイルにある。文の直しはテックリードの判断。\n- **AC-T1a-14 ①**: 今の 9 つのファイルはどれも 600 行以下（最大は check_dist.mjs の 600）。LINT-11 の警告は 0。① の直後（snap1tree）も 600 行以下で、LINT-11 は合格。\n- **AC-T1a-14 ②**: 名前の一覧は、HEAD も ① も 533 件で、差は空。期待値を [] に変えたのは、check.test.js の自己検査の 1 か所。\n- **AC-T1a-14 ③**: dist/index.html の SHA-256 は、前後とも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50。\n- **AC-T1a-15**: 表の入力 55 件を、期待を手で書いて流した。NG は 0（CONF\\ac15_out.txt）。T1b の src/core の 7 ファイルも合格。\n- **DEF-003**: check.mjs は 1,128 行から 565 行、check.test.js は 651 行から 421 行になった。\n- **DEF-004**: calc の積の規則が効いている。MATRIX と壊し試験で確かめた。\n- **AC-T1a-01〜13・T1b**: npm run check は全段で緑。src・build.mjs・gate.mjs・package*.json・.gitattributes は変わっていない。\n- **壊し試験（guidelines §7.5）**: 47 件を当てた（CONF\\mutations.mjs → CONF\\mutate_out.txt）。46 件が KILLED。SURVIVED は M1e の 1 件で、等価な変異（core の calc を core の行に戻しても、core の行と純粋な層の行が同じなので結論は変わらない）。どの変異も、元のファイルへ書き戻したことを git status で確かめた。\n- **端から端**: コピーに入れて確かめた（CONF\\e2e_out.txt）。\n  - BREAK-01・SEC-05: check.mjs が exit 1。LINT-08・09 には dist の網が無いので、ここで止まれば足りる。\n  - BREAK-02・SEC-01: check.mjs も build --check-dist も exit 1。\n  - どの場合も、tsc×3 は 0（型の検査では止まらない）。\n\n## 5. 確定した指摘の確かめ（23 件。詳細は confirmed）\n- **直った（22 件）**: AC-01・02・03（開発者の分）・07・09・12、BREAK-01・02・04〜09、SEC-01・04・05、SPEC-02・06・08・10・11。\n- **直していない（1 件）**: SPEC-07（low・notFixed）。check_dist.mjs は 600 行のままで、余裕は 0 行。分けるかはテックリードが決める。\n- **high・medium で直っていないもの**: 無い。\n\n## 6. 変えたファイル（git status --untracked-files=all で確かめた。許されたパスの中の 23 件）\n- tools: tools/check.mjs・check_lex.mjs（新規）・check_graph.mjs（新規）・check_dist.mjs\n- テスト: test/tools/check.test.js・check_lex.test.js（新規）・check_graph.test.js（新規）・build.check.test.js・build.test.js（73 行目の 1 行だけ）\n- fixtures（test/tools/fixtures/check/ の下）:\n  - 変えたもの: README.md・lint01_bad.js・lint09_bad.js\n  - 新規: ac15_lint08_bad.js・ac15_lint08_good.js・ac15_lint08_text.js・ac15_runtime_bad.js・ac15_runtime_good.js\n  - 新規の graph_calc の下: src/core/a.js・src/core/types.js・src/platform/kv.js・src/platform/x.calc.js・src/ui/x.calc.js・test/unit/b.js\n- .gitattributes は変えていない。\n- 直しの報告の filesChanged（12 件）には、最初の実装で変えた build.test.js・lint01_bad.js・lint09_bad.js・ac15_lint08_text.js・ac15_runtime_good.js・graph_calc/** が入っていなかった。上の一覧はそれらを足した最終の形。\n- 担当外: docs/handover/agents/tech-lead.md。開始時からあった変更で、触っていない。\n\n## 7. 未解決・判断待ち（詳細は unresolved）\n- テックリードの判断待ち:\n  - (a) match・portrait の calc の読み方（AC-01・SPEC-06）\n  - (b) プロパティの位置の Math・Date・Intl を数える（BREAK-01・AC-03）\n  - (c) API の行を正規表現の中身にも当てる。あわせて、残る穴は「読み違えた範囲の中のエスケープの URL」だけで、後退ではない（BREAK-02・SEC-01）\n  - (d) ...normalize を数えなくなった（SPEC-02）\n  - (e) AC-T1a-04 の文（SPEC-08）\n  - (f) top・parent・crypto などの仕様の穴（AC-03 の (2)）\n- 未確認: ① の直後の木は、開発者の snap1 から作り直したもの。\n- 確認役が間違って作ったジャンクション: CONF\\head2_node_modules_unused（消していない）。片付けるときは、先にジャンクションだけを外す。\n\n## 8. 最初の実装の報告の deviations と questions（そのまま載せる。直しで変わった所は【注】）\n### deviations\n1. ① の分け方: 仕様の例（字句は check_lex、依存のグラフは check_graph）に加えて、次のように置いた。LINT-08 の部品（PURE_FORBIDDEN・PURE_TEXT_FILE・isPureModule・pureApiHits）と LINT-12 の runner の部品（RUNNER_FILE・RUNNER_MESSAGE・isRunnerSpecifier）、CheckFinding の型は check_graph.mjs（層の判定と同じ所）。lineFinder・scanTable・RuleTable・hover の判定・tsIgnoreDirectives は check_lex.mjs。check.mjs を 600 行以下にするため。check_lex.mjs は何も import しない葉のモジュールにした。\n2. blankHtmlComments を check_dist.mjs から check_lex.mjs に移した。check_dist.mjs からも同じ名前で export し直しているので、build.mjs の import は変わらない。check_dist.mjs は check_lex.mjs（jsRuntimeView・scanJs・blankHtmlComments）を import する。【注】SPEC-11 の直しで、名前は stripHtmlComments の 1 つになり、check_dist.mjs の再 export は消えた。build.mjs はもともとこれを import していない。\n3. AC-T1a-04 は「規則ごとのテストが test/tools/check.test.js にある」と書いているが、T1a-3 ① で分けたので、LINT-07 のテストは check_graph.test.js、字句のテストは check_lex.test.js にある。3 つのファイルを合わせて満たす。【注】SPEC-08 の直しで、LINT-08 のテストも check_graph.test.js に移った。\n4. テストの名前: ① では名前を 1 つも変えていない（差は空）。② で題を変えたテストが 6 本、新しく足したテストが 19 本で、533 件から 552 件になった（差は scratchpad の names_diff_final.txt）。題を変えたのは次の 6 本: 自己検査（「…出てよいのは行数の警告だけ」から「…行数の警告も出ない。AC-T1a-14 ①」にし、対象に check_lex・check_graph・その 2 本のテスト・build.check.test.js を足した）、isLintTarget（範囲が変わったため）、LINT-01 の 22 の入口から 23 の入口へ、dist の禁止の一覧の 22 行から 23 行へ、LINT-09（setHTMLUnsafe など）、LINT-01 の CSS と HTML（「書いたとおりの文字で数える」を足した）。【注】指摘の直しの後は 559 件（確認役の計測。① との差は、消えた 9 件と増えた 35 件）。\n5. dist の LINT-01: script の本文は jsRuntimeView（コメントと正規表現の中身を空白にした形）で見る。ただしコメントは配る物に残るので、\"//\"・\"/*\"・\"*/\" の印だけを除いて、書いたとおりの形で別に見る（② の前は dist 全体を書いたとおりに見ていたので、網を狭めないため。仕様に無い判断。sourceMappingURL と /*! */ のテストあり）。正規表現のリテラルの中身は、仕様の既知の見逃しのとおり、ソースでも dist の script でも見ない。② の前は dist の script の中の正規表現も書いたとおりに見ていたので、dist については ② で網が少し狭くなった。【注】BREAK-02・SEC-01 の直しで、API と入口の行は、正規表現の中身を残した形（withRegex）にも当てるようになった（ソースと dist の両方）。中身を見ないのは URL の行だけ。\n6. SEC-05 の行は EXTERNAL_FORBIDDEN という共有の定数なので、JS だけでなく src の HTML・CSS と dist の HTML の部分にも当たる（httpEquiv の語と、引用符で囲んだ \"http-equiv\"）。テンプレートの <meta http-equiv=\"…\"> は属性の名前を引用符で囲まないので当たらない。\n7. タグ付きのテンプレートかどうかは、直前の字句で見分ける。名前（return・typeof などのキーワードは除く）・\"]\"・\"`\"・呼び出しの \")\" の後はタグ付き、if・while などの条件の \")\"・\"=\"・\"(\"・\"${\" の後はタグ無し。タグ付きは書いたとおりに数える（エスケープを戻さない側に倒すので、見分けを間違えると見逃しになる）。【注】SEC-04・BREAK-04 の直しで、\"...\" の後と default・extends の後もタグ無しになった。\n8. cookJs は、JS では構文の誤りになる壊れた \\x・\\u・\\u{>10FFFF} を、その文字そのもの（x・u）として戻す（構文の検査はしない）。古い 8 進（\\0〜\\377）、\\8・\\9、行の継続（LF・CR・CRLF・U+2028・U+2029）は JS と同じに扱う。\n9. LINT-08 の誤りの文（表示の名前）を変えた。\n   - Intl: 'Intl.' を 'Intl（text.js の Intl.Segmenter のほか）' にした。\n   - Date: 'Date.now'・'new Date('・'括弧の無い new Date'・'new の無い Date('・'Date[ の添字'・'識別子 Date（どの使い方も禁止）' に分けた。\n   - Math: 'Math.random'・'超越関数（Math.exp など）'・'Math の一覧の外の名前（Math.<名前>。03 §3.2）'・'Math[ の添字'・'Math を値として使う形（分割代入・別名・引数など）' に分けた。\n   - 新しい名前: 'globalThis・self・global（文字列のキーでグローバルを引ける）' を足した。\n   - Math・Date・Intl・normalize は、表（PURE_FORBIDDEN）から外して pureGlobalHits で見る。\n10. LINT-08 の識別子 Date・Math・Intl・globalThis・self・global は、オブジェクトのキー（{ Date: 1 }・{ self }）にも当たる。安全の側に倒した誤検知で、T1b の src/core の 7 ファイルには当たらない。【注】BREAK-01 の直しで、プロパティの位置の Math・Date・Intl も数える（テックリードの判断待ち）。\n11. SPEC-08（test/unit の、リテラルでない引数の動的 import(）は、esbuild の metafile に出てこないので、lintFile で字句（bare）から見て、規則の名前は LINT-07 で出す。テンプレートは ${ の無いものだけをリテラルとみなす。例外の定数 DYNAMIC_IMPORT_ALLOWED は check.mjs に置いた。\n12. TL-04: layerOf は *.calc.js を「フォルダの層 + Calc」（uiCalc・platformCalc・matchCalc など）として返す。以前は ui だけが uiCalc で、ほかはフォルダの層のままだった。そのため src/match/x.calc.js なども同じ積の規則になる（以前は match の行をそのまま使っていた）。\n13. AC-09: LINT_SCOPE を test/**/*.mjs・test/**/*.js にしたので、test/ の下の JS 以外（.json・.css など）は対象から外れる（今は当てはまるファイルが無く、対象は 66 件のまま）。tools/**/*.js も新しく対象になる（今は当てはまるファイルなし）。\n14. graph_calc の test/unit のファイルの名前は b.js にした（fixtures に *.test.js を置かないという README と AC-T1a-06 の決まりのため）。app.boot.test.js の例外は、lintFile に仮のパスを渡して確かめた。\n15. check_dist.mjs を 600 行に収めるため、もとからあるドキュメントコメント（ヘッダ・EXTERNAL_FORBIDDEN の SEC-03 の説明・SCHEMELESS_HOST・maskBase64Payloads・LINT-02）を、意味を変えずに短くした。\n16. build.check.test.js の「拒まないもの」の 2 本は、JS の形の入力を <p>（HTML の部分）から script の本文（新しい補助関数 withScript）に移した。HTML の部分は書いたとおりに数えるので、\"/\\//g\" が \"//ホスト\" の形として当たってしまうため。a//b は HTML の部分に残した。題は変えていない。\n17. test/tools/fixtures/check/README.md に、ac15_* と graph_calc の説明を 2 行足した（許された fixtures/check/** の中）。.gitattributes は変えていない（tools/ に新しいフォルダを作っていない。fixtures は test/** の eol=lf に入るので、build.check.test.js の \";\\n\" で区切る処理は CRLF の影響を受けない）。\n18. 作業ツリーにある docs/handover/agents/tech-lead.md の変更と、途中の diff で見えた docs/dev_log.md・docs/tech/tasks/T2_spec.md の変更は、私の変更ではない（触っていない）。\n19. 道具の都合: 途中から、シェル（heredoc・printf）で書くと \"\\\\\" が \"\\\" に縮み、編集の道具では日本語が \\uXXXX に変わることがあった。\n   - check_lex.mjs の 1 行のコメントがそうなったので、元に戻して確かめた。\n   - バックスラッシュを含む編集は、プレースホルダ（U+00A4）で書いた置き換えの組を node（apply_pairs.cjs）で当てた。書いた後は od と grep でバイトを確かめた。\n   - scratchpad の下に、縮んだ版の lex_tests_add.txt と調べるための bs_probe.txt が残っている（消していない。リポジトリには入っていない）。\n   - 【注】確認役も、heredoc で書いた 1 つのファイル（CONF\\residual.mjs）で同じ縮みに会った。Write の道具で書き直した。ほかの探りと壊し試験の台本は、どの変異も当たったこと（NOT-APPLIED が 0 件）と構文の誤りが無いことで確かめた。\n\n### questions\n1. LINT-08 に残る見逃しをどうするか、決めてほしい。塞ぐか、guidelines に既知の見逃しとして書くか。\n   - ① 文字列のキーで引く形（s['normalize']('NFC') など）。bare では文字列の中身が空白になるので当たらない（Math['random'] と Date['now'] は添字として落ちる）。\n   - ② ({}).constructor.constructor('…') のように Function に届く形。LINT-10 は new Function・Function( の形だけを見る。\n2. dist の script のコメントを書いたとおりに見る判断（deviations）でよいか。ソースの LINT-01 はコメントを見ないままにしてある（esbuild はコメントを落とすが /*! */ は残す。残った物は dist の網で拾う）。\n3. dist の script の正規表現のリテラルの中身を見なくなった点（仕様の既知の見逃しを dist にも当てた結果）でよいか。dist の側だけは、② の前と同じく正規表現の中身も書いたとおりに見るほうがよいなら直す。【注】直しで、API と入口の行は正規表現の中身も見るようになった。見ないのは URL の行だけ。\n\n## 9. 仕様の穴としてテックリードに回した指摘（開発者は直さない。22 件）\n- **medium（5 件）**:\n  - BREAK-03: String.raw 以外のタグ付きテンプレートの戻した文字の URL\n  - SEC-02: 同じ形で、https\\x3a// と \\x5c\\x5c がソースと dist を抜ける\n  - SEC-03: HTML の文字参照で書いた meta refresh と外部 URL\n  - SEC-09: TAB・LF・CR を挟んだ URL\n  - AC-03 の (2): top・parent・crypto など\n- **low（17 件）**:\n  - AC-04: タグ付きテンプレートの見逃しを、通る入力の fixture が固めている\n  - AC-05: dist の script の正規表現の中身\n  - AC-06・SPEC-09: HTML の文字参照・CSS のエスケープの //\n  - AC-08: .gitattributes の eol=lf の範囲\n  - AC-10: AC-T1a-04 の文\n  - AC-11: check_dist.mjs の 600 行\n  - BREAK-10・SEC-08・SPEC-03: 分割代入で取り出した normalize\n  - SEC-06: LINT-09 のエスケープしたキー\n  - SEC-07: Math・Date・Intl のプロパティの名前と window の別名\n  - SEC-10: a.host などへの代入\n  - SEC-11: 並べていない非決定的な API\n  - SEC-12: createRequire\n  - SPEC-01: タグ付きテンプレートの見逃しの固定\n  - SPEC-04: ソースの正規表現の中の https:\\/\\/\n  - SPEC-05: test/helpers を経由した import\n"
}
```

## 最後のテキスト

Start npm run check in the background in the working tree while I verify findings.
