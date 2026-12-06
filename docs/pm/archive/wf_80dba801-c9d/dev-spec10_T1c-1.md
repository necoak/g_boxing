# dev-spec10（T1c-1 のコードレビューの直し R-1・R-2。メイン PM が 21:29 に起動した開発者 1 体の最終回答）

- 記録: wf_80dba801-c9d の後の単独のエージェント（adev-spec10-213edc4f77f3ff68）。ワークフローではない
- 写し: メイン PM が保存した最終回答（スクラッチの wf/impl_T1c-1/spec10_fix/final_answer.md）を、中身を変えずにサブPM が写した

---

# dev-spec10（臨時の開発者）の最終回答（2026-12-06 21:4x、メイン PM が受け取った全文を写した）

T1c-1 の直しは 2 つとも終わりました（SPEC-10: selftest.js を 648 行から 427 行に分割、新しい selftestSpikes.js は 237 行。AC-05: platform.spec.mjs に件数の下限を追加）。check・lint・E2E はすべて緑で、コミット・push はしていません。

## 変えたファイル（3 つ）
- src/app/selftest.js（648 行から 427 行）
- src/app/selftestSpikes.js（新規、237 行。LF、// @ts-check で始まる）
- test/e2e/platform.spec.mjs（452 行から 455 行）

## 移した物（selftest.js から selftestSpikes.js へ）
- 関数: measureFps（export）、renderSpikes（export）、decodeAndShrink（export しない。renderSpikes だけが使う）
- 定数: FPS_RUN_MS、FPS_CANVAS_CSS_HEIGHT（コメントも一緒に）
- 両方のファイルで使う小さな部品: reasonOf（export）、failText（export）、REASON_TEXT（failText だけが使うので export しない）
- import: runIdbSpike（selftest.js の store.js の import から外し、新しいファイルで import する）
- 型（判断が要る点。下に書く）: RowState、Row、OnTap、Button、SelftestContext
- selftest.js に残した物: el、unitsHex、setFailure、safeStorageKey、LIFECYCLE_LOG_SIZE、renderSelftest。spike 側はどれも使っていません。

**判断が要る点（テックリードに決めてほしい）**: renderSpikes の JSDoc は SelftestContext・Row・Button を使います。selftest.js に残したまま `import('./selftest.js')` で引くと、型の上で循環します。esbuild と lint には見えませんが、指示の「共有の物は新しいファイルに置き、selftest.js から import する」に従い、型 5 つも selftestSpikes.js に移しました。selftest.js では `/** @typedef {import('./selftestSpikes.js').X} X */` の別名を 4 つ書いています（RowState・Row・Button・SelftestContext）。SelftestContext は自己診断の文脈を表す主な型なので、spike のファイルに置くのが落ち着かなければ、ほかの形にもできます。たとえば、spike が使う欄だけの SpikeContext を新しいファイルに作る形です。

## 移しのほかに変えた行（これで全部）
- export の語を 4 か所に足した: reasonOf・failText・measureFps・renderSpikes
- selftest.js の store.js の import から runIdbSpike を外した
- selftest.js に `import { failText, measureFps, reasonOf, renderSpikes } from './selftestSpikes.js';` を足した
- selftest.js に型の別名 4 行と、コメント 2 行（ヘッダの末尾に 1 行、別名の前に 1 行）を足した
- 新しいファイルの先頭に // @ts-check と、ヘッダのコメント 4 行を書いた
- ロジックは変えていません。2 つのファイルは、手で打ち直さず、元のファイルの行の範囲を node のスクリプトで切り出して作りました。

## import の向き（循環なし）
- selftest.js → ./selftestSpikes.js（実行時の import と型）
- selftestSpikes.js → ../platform/images/store.js（実行時の import は runIdbSpike だけ）
- selftestSpikes.js の型の参照は ../platform/env.js・kv.js・images/store.js・viewport.js だけです。./selftest.js への参照は、コメントを除いて 0 件です（grep で確かめた）。lint の LINT-07（依存の向きと循環）も合格しました。

## 確かめ 1〜5
ログはどれも C:\Users\necoak\AppData\Local\Temp\claude\89fc2101dad3325e\0e70331e-0ae2-41c4-91a9-d76876de09a9\scratchpad\wf\impl_T1c-1\spec10_fix\ の下にあります。

1. `E2E_PORT=5401 npm run check` は exit 0 で、全部の段が合格しました（check_1.log）。① lint 合格（5.9 秒）② ユニット 765 本合格・失敗 0（34.8 秒）③ sim smoke 省略（T2d で有効）④ E2E スモーク 4 プロジェクトで 88 本合格（ポート 5401）。合計 92.1 秒。
2. `npm run lint` は exit 0（lint_1.log）。LINT-11 の警告は 0 件（前は selftest.js の 648 行で 1 件）。LINT-01〜15 の全部で、警告 0・誤り 0。
3. selftest.spec.mjs をゲートの 4 プロジェクト（iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium）で回し、exit 0、47 本合格・5 本省略（e2e_selftest_gate4_1.log）。スパイクの S-1・S-2・S-4・S-5・S-8 のテストも合格。省略の 5 本は、もとからある test.skip（Chromium だけ・http だけ）。
4. git diff について: selftest.js と platform.spec.mjs は、どちらも Git にまだ登録されていないファイル（??）なので `git diff --` は何も出さない。代わりに、作業の前に写した原本と比べた（スクラッチの selftest.orig.js・platform.spec.orig.mjs、`git diff --no-index`）。新しい selftestSpikes.js から export の語を除くと、原本に無い行はヘッダのコメントと runIdbSpike の import だけ。ほかの行は原本と同じ順。selftest.js で原本に無い行は、上の「移しのほかに変えた行」の 8 行だけ。空でない行を数で突き合わせ、原本の行で新しい 2 つのファイルに無いのは、分ける前の store.js の import 1 行だけ。比べたスクラッチのファイルとリポジトリのファイルが同じことも cmp で確かめた。
5. 行数: selftest.js 427、selftestSpikes.js 237、platform.spec.mjs 455。selftest.js と selftestSpikes.js に 120 字を超える行は無い。platform.spec.mjs の 120 字超えの 6 行は、どれも原本にもとからある行。

追加の確かめ: platform.spec.mjs は check に入っていないので、ゲートの 4 プロジェクトで全部を回した。exit 0、96 本合格（e2e_platform_gate4_1.log）。golden_rng の突き合わせのテストも 4 つとも合格。3 の 47 本・省略 5 本と合わせると 143 本・5 本で、アーカイブの数と同じ。

## platform.spec.mjs の直しの中身（決定性の describe、hashFights のテスト）
```js
    // 返りが空でも下のループは合格してしまうので、行の数の下限を先に見る（hash32 は 3、checksum32 は 2。AC-05）
    expect(got.hash32.length).toBeGreaterThanOrEqual(3);
    for (const row of got.hash32) { …（変えていない） }
    expect(got.checksum32.length).toBeGreaterThanOrEqual(2);
    for (const row of got.checksum32) { …（変えていない） }
```

## テックリードへの時刻の注意
selftest.js を差し替えたのは 21:34:12 で、開発者の check が dist を作り直したのは 21:35:26。テックリードの check（ポート 5291）がそれより前に始まっていたなら、その回は分ける前のコードを見ている。

## 範囲の外の点
- docs/dev_log.md は編集を許されたファイルの外なので、書いていない。サブPM に追記をお願いしたい文: 「2026-12-06 21:41 開発者（臨時）: T1c-1 のコードレビューの直し。SPEC-10: src/app/selftest.js（648 行）の measureFps・renderSpikes・decodeAndShrink と FPS の定数、共有の reasonOf・failText・REASON_TEXT、型 RowState・Row・OnTap・Button・SelftestContext を、新しい src/app/selftestSpikes.js に移した（移しだけ。427 行と 237 行）。AC-05 の一部: test/e2e/platform.spec.mjs の hash32・checksum32 のループの前に、件数の下限（3・2）を足した。E2E_PORT=5401 npm run check は緑、LINT-11 の警告 0、selftest.spec・platform.spec はゲートの 4 プロジェクトで合格。残りの課題: 型をどこに置くか（テックリードの判断）、コミットはまだ。」
- このほかに範囲の外のファイルは変えていない。git status の件数は 30 で、前の 29 件に selftestSpikes.js が 1 件増えただけ（メイン PM も 30 件・行数 427／237／455 を確かめた）。
