# 欠陥の一覧（DEF）

- 版: v1.6（2026-12-06 16:13。T1a-5a の DoD の確認で DEF-005 を完了。LINT-05 の 1 形と 1 行に 2 つのタグの件数の後退を足した）／v1.5（2026-12-06 13:38。DEF-005 の LINT-01 の後退を 3 形に直し、決定番号 D-071 と担当 T1a-5a を入れた）／v1.4（2026-12-06 05:44。T1a-4 の DoD の確認で DEF-005 を起票）／v1.3（2026-12-05 19:29。T1a-3 の DoD の確認で DEF-003・004 を完了）／v1.2（2026-12-05 09:58。T1a-2 の DoD の確認で DEF-001・002 を完了、DEF-003・004 を起票）／v1.1（2026-12-05 04:49。T1a-1 の DoD の確認で DEF-001・002 を起票）／v1.0（2026-12-04 17:30）／作成: リードQA（`lead-qa`）
- 根拠: 05 §4（欠陥管理。S1／S2 が未解決ならゲートを通過できない）、06 §12、`docs/qa/README.md` §5（重大度・優先度・ライフサイクル・起票の様式）
- 状態: **P1-A の実装の開始（T1a-1）に合わせて作った。起票 0 件。**

## 1. 何を DEF にするか
| 見つかった場所 | DEF にするか | 扱い |
|---|---|---|
| 実装のワークフローの中のレビュアーの指摘（コミットの前） | **しない** | ワークフローの中で直す（`tools/workflows/impl_task.js`）。直せずに残ったもの（notFixed・unresolved）は、コミットの後に DEF にする。テックリードのコードレビューの指摘（TL-nn）で、直さずにコミットしたものも同じ。ただし unresolved のうち**「未確認」**（壊れると確かめていない環境・条件。例: シンボリックリンクで試していない）は DEF にしない。テックリードの扱いの決定（後回し・再確認の時期）をレビューの記録で追い、リードQA が DoD の確認で拾う |
| コミットされたコードで見つかった不具合（テスト・E2E・sim・手での確認・ほかのタスクの作業中） | **する** | 下の様式で起票する。再現テストを先に書く（03 §13 規約 14） |
| 敵対的検証ゲート（G1 など）の確定指摘 | **する** | 06 §12。ゲートの記録（`docs/test_reports/adversarial_*.md`）の指摘 ID を「関連」に書く |
| 実機確認（DR-n）とテストプレイで見つかった不具合 | **する** | 端末・OS の版・ブラウザ・表示の形（タブ／ホーム画面）を環境に書く |
| バランスの目標外れ（B-xx） | **条件つき** | D-062 の「達成が危ない目標」5 つと BAL-xx は、B1 の作業（dor_backlog・`qa_repro_*`）で追う。**B1 が終わってもまだ外れているもの**を、G1 の前に DEF（S3。README §5.1 の例）にする。G1 で S3 を残すには PM の保留の判断（decision_log）が要る |
| 仕様どおりだが体験が悪いもの | **しない** | 「企画意図との相違候補」として企画オーナーに回す（06 §12） |
| 文書・仕様の食い違い | **しない** | 持ち主に直接伝えるか、decision_log の提案欄（CLAUDE.md 絶対ルール 5） |

## 2. 運用
- 起票は、見つけた人なら誰でもよい（エージェントはサブPM 経由でリードQA に送ってもよい）。トリアージはリードQA が案を出し、最終決定は PM（05 §4.2）。
- **S1・S2** は、起票したらすぐ PM と PMO に知らせ、PMO の課題表（`I-nnn`、種別「バグ」）にも載せる。DEF と I の番号を互いに書く。
- トリアージの時期: 欠陥が出たときと、各ゲートの前（P1-7 などテストの集中期間は毎日）。
- 修正: 再現テストを先に書く → 直す → `npm run check` が緑 → 作者以外（リードQA か QA）が検証する。
- ID は `DEF-nnn`（3 桁の通し番号）。一度振った番号は使い直さない（却下・重複も残す）。
- 「環境」の欄には、ビルドを `__game.version`（app・engine・schema・build）で書く。再現手順にはシードと `__game` の操作を書く。

## 3. 一覧
| ID | 起票日 | 重大度 | 優先度 | 状態 | 件名 | 環境（端末・ブラウザ・ビューポート・ビルド） | 再現手順（シード・`__game` の操作を含む） | 期待 | 実際 | 関連（REQ・QR・テストID） | 担当 | 解決 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DEF-001 | 2026-12-05 | S3 | P2 | 完了 | `npm run check` の ② が、プロジェクトの根が git の作業ツリーの外にあると、理由を出さずに quick になる（`tools/gate.mjs` の `collectChangedPaths`） | 開発の道具（Node）。製品の dist には効かない。6bdf981 | 外の `GIT_DIR`・`GIT_WORK_TREE` がほかのリポジトリを指したまま（例: ほかのリポジトリの git のフックの中）で `npm run check` を回す。テックリードが見つけ、偽の git と本物の git で再現した（レビューの記録 §3、99b656c）。T1a-2 で足す偽の git のテストが再現テストになる | AC-T1a-07「分からなければ full」: 根からの相対パスが `..` で始まるか絶対パスなら `ok: false`（理由「プロジェクトの根が git の作業ツリーの外」）で full に倒す | 接頭辞が `../…` になって全部のパスが捨てられ、`ok: true`・空の一覧で返る → ② が quick。確かめるテストも無い | TL-01（`docs/tech/reviews/code_T1a-1_2026-12-05.md` §3）、AC-T1a-07、テックリードのユニットテストの充足の条件 | T1a-2 の開発者（期限: T1a-2 の完了）。検証: リードQA（T1a-2 の DoD） | **12/05 09:58 完了**（623c9f5）: `collectChangedPaths` は、外かどうかと接頭辞を git の答え（`--is-inside-work-tree`・`--show-prefix`）で決める。再現テスト: `test/tools/gate.test.js` の偽の git（「git が作業ツリーの外と答えたら…full（TL-01・DEF-001）」）と、本物の git（「外のリポジトリを GIT_DIR・GIT_WORK_TREE で指したまま…full」）。テックリードの変異 M4 は killed。リードQA が HEAD で `npm run check` の緑を確かめた |
| DEF-002 | 2026-12-05 | S4 | P2 | 完了 | `tools/build.mjs` が 1,080 行で、LINT-11 の 600 行の警告の線を超える。入口の判定（`entryState`）が 4 本の道具に重複 | 開発の道具。6bdf981（`wc -l`: build 1,080・gate 557・coverage 422・serve 357） | `wc -l tools/*.mjs` | テックリードの決定（レビュー §4.2）: `tools/check_dist.mjs`（dist の検査と禁止の一覧の定数）と `tools/entry.mjs`（`canonicalPath`・`entryState`）に分け、build.mjs を 600 行以下にする。gate.mjs は T2d で分ける | 分けていない（許可されたパスの外の新しいファイルが要ったため。ワークフローの notFixed） | SPEC-08（wf_965e2c9d-a37 の返り値）、guidelines の LINT-11 | T1a-2 の開発者（期限: T1a-2 の完了）。検証: リードQA（T1a-2 の DoD） | **12/05 09:58 完了**（623c9f5）: `wc -l` で build.mjs 591 行。`tools/check_dist.mjs`（600 行）と `tools/entry.mjs` に分けた。`entryState` は entry.mjs の 1 本で、build・check・coverage・gate・serve の 5 本が import する。分けた後も dist の SHA-256 は前と同じ（テックリードの確かめ）。新しい check.mjs の行数は DEF-003 で追う |
| DEF-003 | 2026-12-05 | S4 | P2 | 完了 | `tools/check.mjs` が 1,128 行、`test/tools/check.test.js` が 651 行で、LINT-11 の 600 行の警告の線を超える。check.test.js は自分の LINT-11 の警告を期待値として固めている | 開発の道具。623c9f5（`wc -l`） | `wc -l tools/check.mjs test/tools/check.test.js`。`npm run lint` で LINT-11 の警告 2 件 | テックリードの決定（code_T1a-2 §3 TL-03）: 振る舞いを変えずに `tools/check_lex.mjs`（字句）と `tools/check_graph.mjs`（依存のグラフ）に分け、361 件が緑のままであることを確かめる。テストも分け、自分の警告の期待値は `[]` にする | 分けていない（許可されたパスの外の新しいファイルが要ったため。ワークフローの lowDeclined の AC-08） | TL-03（`docs/tech/reviews/code_T1a-2_2026-12-05.md` §3）、AC-08・SPEC-03（wf_899e4e42-f37）。DEF-002 と同じ種類 | T1a-3 の開発者（期限: T1a-3 の完了）。検証: リードQA（T1a-3 の DoD） | **12/05 19:29 完了**（4833723。T1a-3）: リードQA が git archive の木で wc -l を取り直した。tools/check.mjs 565 行（前は 1,128）、test/tools/check.test.js 421 行（前は 651）。字句は tools/check_lex.mjs（538）、依存のグラフと LINT-08 は tools/check_graph.mjs（380）、テストは check_lex.test.js（283）・check_graph.test.js（318）に分けた。node tools/check.mjs は LINT-11 合格（警告 0）。自分の LINT-11 の警告を期待値にしていたテストは、期待値が [] に変わった。注: tools/check_dist.mjs はちょうど 600 行で余裕が無い（レビュー §5 の M。T1a-4 の ① で分ける。S-020） |
| DEF-004 | 2026-12-05 | S4 | P2 | 完了 | LINT-07 の依存方向で、`src/platform/x.calc.js` を platform の層として扱っている。03 §1.2 では `src/**/*.calc.js` は純粋な層なので、網が仕様より緩い | 開発の道具。623c9f5 | `test/tools/check.test.js` の依存方向の表（行き先 17 × 元の層 15）で、`src/platform/x.calc.js` が platform の行として固めてある | テックリードの決定（code_T1a-2 §4.2 ②）: `src/**/*.calc.js` は純粋な層とする。import してよい先は、そのファイルの層の行と純粋な層の行の**両方に入るもの**だけ（例: `src/platform/x.calc.js` は `core/types.js`・`core/hash.js`・`core/save/**`・`config/`・同じフォルダの *.calc.js）。`layerOf` とテストの表を直す | platform の層の行だけで判定している（仮置き） | TL-04 ②（code_T1a-2 §3・§4.2）、03 §1.2、guidelines §5.2 | T1a-3 の開発者（期限: T1a-3 の完了。T1c-1 が `env.calc.js`・`kv.calc.js` を作る前）。検証: リードQA（T1a-3 の DoD） | **12/05 19:29 完了**（4833723。T1a-3）: layerOf は *.calc.js を「フォルダの層＋Calc」として返し、isImportAllowed はフォルダの層と純粋な層の両方が許す先だけを許す。リードQA の独立の試し（期待を手で書いた 6 件）: platform/x.calc.js → core/types.js は通る、→ platform/kv.js は落ちる。app/x.calc.js → platform/kv.js は落ちる。ui/x.calc.js → ui/screen.js は落ち、→ core/math.js は通る。calc でない ui/screen.js → platform/kv.js は通る。再現テストは test/tools/check_graph.test.js の MATRIX（手で書いた表）と graph_calc の fixture |
| DEF-005 | 2026-12-06 | S3 | P2 | 完了 | src の .html の検査（LINT-09・LINT-01。12/06 16:13 に LINT-05 も見つけた）が、属性値の中に閉じたコメント（`<!--…-->`）があるタグで、その後ろの属性に当たらなくなった（4833723 からの後退。T1a-4 の SEC-02 の直しで、stripHtmlComments が属性値の中の `<!--` を空白にしなくなったため） | 開発の道具（Node）。4416755。今の src と dist には当たる形が無い（当たり 0） | `lintFile('src/x.html', …)` に `<a title="x<!--y-->" onclick="x()">a</a>` などを当てる。テックリードの 20 形（code_T1a-4 §2.3）では LINT-09 が 7 形で 4833723 から当たらなくなる（リードQA が 4833723 と 4416755 の写しで流し直して再現）。リードQA の独立の入力では、LINT-09 のイベント属性が 6 形、LINT-01 の入口の行が 3 形（`<meta title="x<!--y-->" http-equiv="refresh" …>`・`<link title="x<!--y-->" rel="preconnect" …>`・`<a title="x<!--y-->" href="http://…">` の入口の行。最後の形の外の URL は URL の行が今も落とす。12/06 の追いで 2 形から直した）。確かめる道具は docs/qa/tools/def005_html_forms.mjs。**12/06 16:13 の追い**: LINT-05 も 1 形（`<style title="x<!--y-->">a:hover { color: red; }</style>`。4833723 で 1 件、4416755 で 0 件）、1 行に 2 つの a があり片方の属性値に閉じたコメントがある形の LINT-09 の件数（2 件 → 1 件）も後退していた（起票のときの記録の漏れ） | 4833723 と同じく落ちる（D-071 の T1a-5a ⓪〔T1_spec v0.9.16 の T1a-5 ⓪〕: 今の読み方と T1a-3 までの読み方の和。meta refresh はタグの属性でも見る） | 落ちない（その行の誤りが出ない）。同じタグの `javascript:`・`_blank`・外の URL は今も落ちる。イベント属性と `javascript:` は CSP が止め、残る害は同じオリジンへの meta refresh と preconnect の入口 | QR-038・QR-022、メイン PM の条件（LINT-09 の表の差分）、code_T1a-4 §2.3、T1a-5 ⓪、AC-T1a-18 ⓪、AC-T1c-20 ③、task_T1 の T1a-4 の DoD | 開発者（T1a-5a ⓪。D-071 で T1c-1 の前。完了は T1a-5a の DoD で def005_html_forms.mjs の後退 0） | **12/06 16:13 完了**（fcdf7a7。T1a-5a ⓪）: リードQA が git archive の写しで確かめた。def005_html_forms.mjs は 4833723 と比べて後退 0（TL20・QA16 とも LINT-09・LINT-01 の後退 0、exit 0）。LINT-05 の形は 1 件に戻り、1 行に 2 つのタグの形は 2 件に戻った。T1a-4 で当たるようになった形（style・title・textarea の中の `<!--` の後）も保つ。通しの形 c2・c5 は `npm run lint` が exit 1（誤りはそれぞれ 1 件）。直しを外すとテストが落ちる（K1〜K5）。再現テストは test/tools/check_t1a5a.test.js。記録は task_T1 の T1a-5a の DoD |

## 4. 集計
| 状態 | S1 | S2 | S3 | S4 |
|---|---|---|---|---|
| 未解決（新規・割当・修正中・修正済み・再オープン） | 0 | 0 | 0 | 0 |
| 完了 | 0 | 0 | 2 | 3 |
| 却下・重複・保留 | 0 | 0 | 0 | 0 |

## 5. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-12-04 17:30 | v1.0 | 新規（P1-A の実装の開始に合わせて。06 §12・README §5）。DEF にするものとしないもの（§1）を決めた |
| 2026-12-05 04:49 | v1.1 | T1a-1（6bdf981）の DoD の確認で起票: DEF-001（TL-01、S3・P2）・DEF-002（SPEC-08、S4・P2）。どちらも T1a-2 で直す。§1 に、テックリードの指摘（TL-nn）で直さずにコミットしたものも DEF にすること、unresolved の「未確認」は DEF にしないこと（DET-01・DET-02 はレビュー §4.2 の決定で追う）を書いた |
| 2026-12-05 09:58 | v1.2 | T1a-2（623c9f5）の DoD の確認: DEF-001・002 を完了にした（再現テストと行数を確かめ、HEAD で `npm run check` が緑）。起票: DEF-003（TL-03、check.mjs・check.test.js の行数、S4・P2）、DEF-004（TL-04 ②、calc の層の網が 03 より緩い、S4・P2）。どちらも T1a-3 で直す。specIssues の網の穴（SEC-05・SEC-08・AC-06）は仕様の穴として DEF にせず、QR-038 などで追う |
| 2026-12-05 19:29 | v1.3 | T1a-3（4833723）の DoD の確認: DEF-003・004 を完了にした（行数と LINT-11 の警告 0 件、calc の層の判定を独立の試しで確かめ、HEAD で npm run check が緑）。未解決は 0 件 |
| 2026-12-06 05:44 | v1.4 | T1a-4（4416755）の DoD の確認で起票: DEF-005（S3・P2。src の .html の検査が、属性値の中に閉じたコメントがあるタグの後ろの属性に当たらなくなった。メイン PM の条件の LINT-09 の表の差分で見つかった。T1a-5 ⓪ で直す）。未解決は S3 が 1 件 |
| 2026-12-06 13:38 | v1.5 | DEF-005: LINT-01 の入口の行の後退を 2 形から 3 形に直した（`<a href="http` の入口の行も 4416755 で当たらない。外の URL の行は今も当たる。誤りの文ごとに比べて分かった）。決定番号 D-071（T1a-5a を T1c-1 の前）、担当 T1a-5a ⓪、完了の確かめの道具 def005_html_forms.mjs |
| 2026-12-06 16:13 | v1.6 | T1a-5a（fcdf7a7）の DoD の確認: DEF-005 を完了にした（def005_html_forms.mjs の後退 0、通しの形 c2・c5、直しを外す試し）。DoD の追いで、LINT-05 の 1 形と、1 行に 2 つのタグの件数も T1a-4 で後退していたことが分かったので、DEF-005 に足した（どちらも 5a で直った）。未解決は 0 件 |
