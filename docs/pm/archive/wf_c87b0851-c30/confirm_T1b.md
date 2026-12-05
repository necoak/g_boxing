# confirm:T1b（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a40dce2f60964190e
- フェーズ: Confirm
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T04:31:31.584Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "confirmed": [
    {
      "id": "AC-02",
      "ok": true,
      "note": "直っている。壊し試験はコピー confirm1\\repo で、core の 7 本（quick）に対して行った（mut_quick2.tsv。BASE は exit=0、135/135）。\n- EXP_DEGREE を 14→13 にすると 2 本が落ちる:『detExp・detLog・logistic の出力のビット列は固定値と一致する』（足した点 678.952965978533）と『大量の点のダイジェスト…は固定値と一致する』\n- LOG_TERMS を 12→9 にしても、同じ 2 本が落ちる\nダイジェストは自分で WebKit（UA Version/26.0）・Chromium 145・Node で計算し、ed230909・b5f05b1f・29186315・0e3babde が 3 つとも fixture と一致した（wk_probe.log）。\n残る小さな穴（新しい観察、low）: 開発者は LOG_TERMS 11 を「どの点でもビットが変わらない同値の変異」としたが、正しくない。20 万点のうち [0.5, 2) で 1 点、別のシードの 200 万点で 6 点、ビットが変わる。例 x=1.4320434861583635 では、12 項 3fd6fb88c81a7dc7、11 項 3fd6fb88c81a7dc9。この変異はテストを通り抜ける。この点を LOG_INPUTS に足せば落とせる"
    },
    {
      "id": "BREAK-02",
      "ok": true,
      "note": "直っている。変異 T13b（超過だけ continue）は、足したテスト『64 を超える書記素の後ろに短い書記素が続いても拾わない（飛ばして先へ進まず、そこで止める）』で落ちる（fail=1）。変異 T13（if の全体を continue）も同じテストで落ち、時間のテストだけには頼っていない（mut_quick2.tsv）。実装は変わっていない"
    },
    {
      "id": "BREAK-03",
      "ok": true,
      "note": "直っている。S10（U を 27 で受ける）・S11（toUpperCase してから引く）・S12（ハイフンを除く）・S13（trim）の 4 つは、どれも足したテスト『受けない文字は、値の位置にあって検査文字が合っていても null（読み替えて受ける実装を見分ける）』で落ちる（mut_quick2.tsv）。作業ツリーでも codeToSeed('000000UV') は null だった"
    },
    {
      "id": "BREAK-04",
      "ok": true,
      "note": "直っている。変異 R27（let a = seed;）は『createRng は seed を >>> 0 で uint32 にする…』で落ちる（mut_quick2.tsv）。テストには getState の確かめが入っている: -1→0xffffffff、2^32+1→1、1.5→1、NaN→0。rngFromState で続けられることも確かめている"
    },
    {
      "id": "BREAK-05",
      "ok": true,
      "note": "直っている。fixture を 1 か所ずつ壊す 35 通りを試し（confirm1\\tamper.mjs、結果は tamper.tsv）、35 通りとも落ちた（SURVIVED 0）。\n- 15 の節をそれぞれ [] にしたもの\n- AC-T1b-02 が挙げる必須の行（int の幅 2^32・安全な整数の下端・幅 1、weighted の重み 0、checksum32 の ASCII）を消したもの\n- fnv1a32 の b・ab、hashBytes の 61、seedToCode の 0xFFFFFFFF、logistic の ±1000 を消したもの\n- values を 1 つ減らしたもの\n- digest の n・行・hex・seed を変えたもの"
    },
    {
      "id": "BREAK-07",
      "ok": true,
      "note": "直っている。変異 R19（last = i;）は『重みの合計が非正規化数で x が合計に丸められても、最後の正の重みの添字を返す』で落ちる（足した 1 行 [MIN, MIN, 0] → 1。mut_quick2.tsv）"
    },
    {
      "id": "BREAK-10",
      "ok": true,
      "note": "直っている（mut_quick2.tsv）。\n- H11（fnv1a32 の 2 バイト目の >>>0 を抜く）: 『fnv1a32 は UTF-16LE のバイト列の標準 FNV-1a 32bit（BigInt で書いた別の実装）と一致し…』と『fnv1a32・fmix32 は固定値と一致する』の 2 本で落ちる\n- M18（LOG_TERMS 9）と LOG_TERMS 10: 固定値・ダイジェストのテストで落ちる\n- M22（lerp を a(1−t)+bt にする）: 『lerp は a + (b − a)·t の形（…0.28…）』で落ちる\ndetLog は、提案の数十点ではなく、固定点 2 つとダイジェスト 2 つで直している。LOG_TERMS 11 が約 100 万分の 3 の点でビットを変えて残ることは、AC-02 の note に書いた"
    },
    {
      "id": "SEC-01",
      "ok": true,
      "note": "直っている（ただし証拠はブラウザでの実行だけ）。text.js の正規表現から u フラグが無くなった（grep で 0 件。ソースに制御文字・書式文字がそのまま入っていないことも確かめた）。\n作業ツリーの text.js を esbuild で IIFE（target safari16.4）にし、Playwright の WebKit（webkit の UA Version/26.0）・Chromium 145・Node で回した（confirm1\\wk_probe.cjs、結果は wk_probe.log）。\n- normalizeName('a'+D800+FEFF+'b') の出力の単位は '61 62'。isStoredNameValid(入力) は false\n- 上位のサロゲート（D800・DA00・DBFF）に BMP の全部の後続を付けた場合、除く単位の残りは 0、V3 の判定の誤りは 0、出力が V3 で false になるのも 0\n- 下位のサロゲート（DC00・DFFF）の前に全部の単位を置いた場合も、残りは 0\n- 3 つのエンジンで結果が同じ\n- 対照: 同じ WebKit で /\\p{Cs}/u は、D800+FC00〜FFFF の孤立を 1024 個見逃した（Chromium・Node は 0）。JIT の誤りは今もこの WebKit にあり、残りが 0 になったのは直しの効果と言える\nNode のユニットテストと壊し試験は、この指摘を見分けられない（足したテストは回帰の網）。iOS の実機（ARM64）は未確認。T1c の自己診断と E2E への固定の例と、guidelines への注記の提案は、まだ残っている（unresolved に書いた）"
    },
    {
      "id": "SEC-06",
      "ok": true,
      "note": "直っている。作業ツリーで確かめた結果、Symbol・Object.create(null)・toString が投げるオブジェクト・toString を数えるオブジェクト・10n・'山田太郎'・1.5 を lo と hi のどちらに渡しても、InvariantError rng-int-range になる。\n- 文は lo=symbol などの型の名前だけで、利用者の文字列は入らない\n- toString は 0 回しか呼ばれない\n- getState は 1 のまま\n直す前の文に戻す変異は、『数でない境界（Symbol・null プロトタイプ・toString が投げる・BigInt・文字列）も InvariantError で、値を文字列に変えない』で落ちる"
    },
    {
      "id": "DET-01",
      "ok": true,
      "note": "直っている（mut_quick2.tsv）。EXP_DEGREE を 13・15・16 にしたもの、Horner を p = 1 + (r / n) * p にしたものは、どれも『大量の点のダイジェスト（detExp・detLog〔0.5〜2 と全域〕・logistic、各 2 万点）は固定値と一致する』で落ちる。テストは作り方を直書きして fixture と deepEqual で突き合わせるので、n・seed・行を変えた fixture も落ちる（tamper.tsv）。ダイジェストは WebKit・Chromium・Node で一致した（wk_probe.log）"
    },
    {
      "id": "DET-02",
      "ok": true,
      "note": "直っている。DET-02 の再現（9 つの節を同時に []）は落ちる（fail=5）。1 つずつ [] にしても、どの節も 1 本以上落ちる（tamper.tsv）"
    },
    {
      "id": "DET-03",
      "ok": true,
      "note": "直っている。作業ツリーで、logistic に null・'5'・true・[]・undefined・{}・10n・Symbol・NaN を渡すと、どれも InvariantError math-domain になった。logistic(1000)=1、logistic(-1000)===logistic(-700) は変わっていない。型の検査を抜く変異は『数でない値（…）は黙って数に変えず InvariantError』で落ちる"
    },
    {
      "id": "DET-04",
      "ok": true,
      "note": "SEC-06 と同じ直しで直っている（Symbol は TypeError ではなく InvariantError rng-int-range。toString の副作用もない）"
    },
    {
      "id": "DET-05",
      "ok": false,
      "note": "直していない（notFixed、low）。SEGMENTER_LOCALE を 'ja' から 'tr' にする変異は、今も全部合格で残る（mut_quick2.tsv、135/135）。採否はテックリードの判断。開発者の理由は、出力の変わらない同値の変異で、テストで確かめるとグローバルを包むことになり、guidelines §7.4 と相性が悪いため"
    },
    {
      "id": "SPEC-01",
      "ok": true,
      "note": "SEC-06 と同じ直しで直っている。int(Symbol('x'),1) と int(Object.create(null),1) は InvariantError rng-int-range になり、テストもある。F1 の凍結の前に直っている"
    },
    {
      "id": "SPEC-02",
      "ok": true,
      "note": "logistic の分は直っている（DET-03 と同じ）。clamp・lerp の黙った型の変換（例 lerp('1',2,0.5)='10.5'）は変えていない。math.js の公開関数の扱いをどうそろえるかは、テックリードの判断待ち"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check（作業ツリー、2026-12-05 13:16〜13:17、exit=0。ログは C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\confirm1\\check.log）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 5.7 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 20.3 秒 | 合格 | TEST_TIER: quick（試合のファイルが変わったので、試合のテストは full も。変わったファイル: src/config/fight.js・src/core/hash.js・src/core/math.js・src/core/rng.js・src/core/seeds.js）。試合のテスト（test/unit/fight.*.test.js）はまだ無い。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 45.5 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定） |\n| 合計 | 71.9 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n補足:\n- ① の LINT-01・05〜10・12〜14 と、dist の LINT-01〜04・15 はすべて合格。LINT-11 の警告 2 件（test/tools/check.test.js 651 行・tools/check.mjs 1128 行）は既知のもので、T1b では触らない。\n- ② は tests 496・pass 496・fail 0（test/unit と test/tools）。④ は 60 passed。\n- core の 7 本を単独で回した結果: quick 135/135（1.6 秒）、TEST_TIER=full 135/135（9.9 秒）。",
  "coverageSummary": "# モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）\n\n- 判定: **合格**\n- 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。\n\n## ファイルごとの下限\n\n| ファイル | 行 % | 分岐 % | 関数 % | 下限（行/分岐/関数） | 判定 |\n|---|---|---|---|---|---|\n| src/core/errors.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/hash.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/math.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/rng.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/seeds.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/text.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n\n## まとめて見る下限\n\n| 範囲 | 行 % | 分岐 % | 下限（行/分岐） | 判定 |\n|---|---|---|---|---|\n| core/** 全体（7 ファイル） | 100.0 | 100.0 | 90/80 | 合格 |\n\n## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）\n\n| ファイル | 行 % | 分岐 % | 関数 % |\n|---|---|---|---|\n| src/app/boot.js | 100.0 | 81.8 | 100.0 |\n| src/config/audio.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/backup.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/budget.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/career.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/fight.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/portrait.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/storage.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/timing.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/ui.js | 0（import なし） | 0（import なし） | 0（import なし） |\n| src/config/version.js | 100.0 | 100.0 | 100.0 |\n| src/core/types.js | 100.0 | 100.0 | 100.0 |\n| src/data/strings_ja.js | 100.0 | 100.0 | 100.0 |\n| src/main.js | 0（import なし） | 0（import なし） | 0（import なし） |",
  "acEvidence": [
    {
      "id": "AC-T1b-01",
      "pass": true,
      "evidence": "`./node_modules/.bin/tsc -p tsconfig.core.json` は出力なし、exit=0（0.8 秒。strict: true、noEmit）。npm run check の ①（tsc×3）も合格。\ntypes.js と 03 §2.1〜§2.3 を突き合わせた（03 の 340〜653 行のコードブロック）。比べたのは、types.js から先頭の説明 6 行・節の区切り・`export {};` を除いた本文。行末の空白と空行は無視した。結果は 302 行対 302 行で、違う行は 0。\ntypes.test.js の 4 本（読み込める・実行時の export が無い・Rng の型・JSON の往復・型の誤りの検出）は合格。\n申告済みのこと: 120 字を超える行が 7 つある（41・142・201・214・221・222・235 行。03 の写しのため。SPEC-06）。MatchState・FighterRuntime の置き場所（SPEC-05・AC-05）。どちらもテックリードの判断待ち"
    },
    {
      "id": "AC-T1b-02",
      "pass": true,
      "evidence": "golden_rng.json（sha256 19a8fafbe8653341a817186432cf4c936346fc24079890314943bb835b98050c）の中身:\n- hash32: 27 組。0・MAX_SAFE_INTEGER・−1・空文字・STREAMS の 16 種を含む\n- rng.first5: seed 0・1・0xFFFFFFFF・hash32(1,'fight',1)、16 桁の 16 進\n- rng.int: 5 行（幅 2^32・安全な整数の下端・幅 1 を含む）\n- rng.weighted: 3 行（重み 0 を含む）\n- checksum32: 9 行（空・ASCII 'a'・'ringline 0.1.0'・日本語・🥊・1 万字ほか）\n- hashBytes・hex32: 6 行\n- detExp 17・detLog 22・logistic 9（16 桁の 16 進）、digest 4、seedToCode 9\n関係するテストはすべて合格。必須の行の検査は、35 通りの改ざんですべて落ちる（tamper.tsv）。\nコピー（confirm1\\repo3）で `node tools/golden.mjs` と `--rng` を回した。2 回とも sha が 19a8fafb… で作業ツリーと同じバイト列、LF で CR は 0、末尾に改行あり。`--fight` は『知らない引数』で exit=2。\n直す前の fixture（ad756507…）と比べると、既存の行の値はすべて同じ。足したのは fnv1a32 +2・detExp +1・detLog +2・digest の節で、_about の文が変わった"
    },
    {
      "id": "AC-T1b-03",
      "pass": true,
      "evidence": "作業ツリーで hashBytes(Uint8Array.of(0x61)) === fmix32(0xe40c292c) は true。\nテスト『hashBytes の FNV-1a の部分は標準の FNV-1a 32bit の公開値と一致する（\"\" 0x811c9dc5・\"a\" 0xe40c292c・\"foobar\" 0xbf9cf968）』と『fmix32 は murmur3 の最終混合の公開値と一致する』は合格。\n足したテスト『fnv1a32 は UTF-16LE のバイト列の標準 FNV-1a 32bit（BigInt で書いた別の実装）と一致し、uint32 を返す』（207 個の入力）も合格"
    },
    {
      "id": "AC-T1b-04",
      "pass": true,
      "evidence": "作業ツリーで確かめた結果、次はどれも InvalidDataError:hash-key になる: hash32('名前')、U+001F を含む鍵、2**53、1.5、NaN、{}。\nchecksum32(孤立した D800) は '40344f31' を返して投げない。\nテストの『鍵の文字の境界…』『ASCII の外の文字…』『安全でない整数…』『オブジェクト・配列…』『checksum32 は任意の文字列で投げない（quick 2,000／full 20,000）』は合格"
    },
    {
      "id": "AC-T1b-05",
      "pass": true,
      "evidence": "int の範囲:『int(lo, hi) は 100,000 回とも…』（quick）と『1,000,000 回とも…』（full）が合格。\n重み 0:『重み 0 の添字は 1,000,000 回とも選ばれない』（full）が合格。\nχ² 検定（シードは固定）: int(0,9) は seed 0x5eed0001 で 27.877 未満、weighted([1,2,3,4]) は seed 0x5eed0002 で 16.266 未満。quick 10 万回・full 100 万回とも合格。\n作業ツリーで確かめた値:\n- int(0, 2^32−1) は 2693262067 を返す\n- int(0, 2^32)・int(5,4) は InvariantError rng-int-range\n- weighted の [0,0]・[]・[−1,2]・[NaN,1]・[Infinity,1] は InvariantError rng-weights\n- 数でない境界（Symbol など）も rng-int-range\nテスト『getState → rngFromState の後の列は、元の列の続きと一致する』は合格"
    },
    {
      "id": "AC-T1b-06",
      "pass": true,
      "evidence": "テスト『ランダムな 1 万個の uint32 と 0・0xFFFFFFFF で seedToCode → codeToSeed が元に戻り…』と、小文字・読み替え・検査文字・長さ・受けない文字（2 本）・35bit 超・文字列でない入力の各テストは合格。\n作業ツリーで確かめた値:\n- seedToCode(0)='00000000'、seedToCode(0xffffffff)='3ZZZZZZX'\n- codeToSeed('3zzzzzzx')=4294967295、codeToSeed('OOOOOOIL')=1\n- codeToSeed の '40000004'・'000000UV'・Symbol() は null"
    },
    {
      "id": "AC-T1b-07",
      "pass": true,
      "evidence": "Math.exp・Math.log との相対誤差 1e−13 以下は、quick（各 20,000 点）と full（各 200,000 点）で合格。範囲は [−700,700]、(0,1e300]、指数が一様（非正規化数を含む）、1±1e−6、境界の点。\n作業ツリーで確かめた値:\n- detExp(700.0000001)・detExp(NaN)・detLog(0)・detLog(−1) は InvariantError math-domain\n- detLog(1)=0、detExp(0)=1"
    },
    {
      "id": "AC-T1b-08",
      "pass": true,
      "evidence": "性質テスト 2 本（ランダムな Unicode 列と、除く文字などを混ぜた列）は、quick 各 2,000 件・full 各 20,000 件で合格。\nM-5 の 6 例は作業ツリーで 6 つとも、期待値・NFC・冪等の条件を満たした。isStoredNameValid('a'.repeat(65)) は false。\nWebKit・Chromium・Node（wk_probe.log）:\n- normalizeName('a'+D800+FEFF+'b') は 'ab'、isStoredNameValid(入力) は false\n- 上位のサロゲート＋全後続、下位のサロゲートの前の全単位で、除く単位の残りは 0、V3 の誤りは 0\n対照: WebKit の /\\p{Cs}/u は 1024 個を見逃す"
    },
    {
      "id": "AC-T1b-09",
      "pass": true,
      "evidence": "coverage/summary.md（13:16 に check が出力）の結果:\n- errors・hash・math・rng・seeds・text はすべて行 100.0・分岐 100.0・関数 100.0（下限 100/95/100）\n- core/** 全体（7 ファイル）は 100.0/100.0（下限 90/80）\ntools/coverage.mjs の差分は、CORE_BASE に 'errors.js' を足したことだけ（3 行に折り返した）。test/tools/coverage.test.js は対応の 2 行だけ"
    },
    {
      "id": "AC-T1b-10",
      "pass": true,
      "evidence": "npm run check の ① で LINT-08 は合格（ほかの規則も合格。LINT-11 の警告 2 件は既知）。\n網が拾わない形は目で見る指定なので、src/core と src/config のコメント以外の行を grep した。対象: new Date・Date(・Math[・Math.random・超越関数・**・.normalize(・Intl.・performance・.sort(・?.(・.call( など。\n当たったのは text.js:49 の .normalize('NFC') と text.js:60 の Intl.Segmenter だけで、どちらも例外として認められている。\ncore の Math の使い方は imul・round・max・min・floor・SQRT2 だけ"
    }
  ],
  "viewpoints": "| 観点 | 対応するテスト（test/unit/*.test.js の名前） |\n|---|---|\n| U1 境界値 | rng『next() がちょうど 0 のとき…』『next() が最大（1 − 2^−32）のとき…』『x がちょうど累積の境目のときは次の添字…』『重みの合計が非正規化数で…』『幅 hi − lo + 1 はちょうど 2^32 なら通り、2^32 + 1 なら InvariantError』『lo > hi・小数・NaN・Infinity・安全な整数でない境界は InvariantError（MAX_SAFE_INTEGER は通る）』／hash『鍵の文字の境界: 0x20 と 0x7E は受け、0x1F と 0x7F は InvalidDataError』『安全でない整数・小数・NaN・Infinity は InvalidDataError（MAX_SAFE_INTEGER は受ける）』『hex32 と checksum32 は小文字・0 埋めの 8 桁』／seeds『手計算: 0 → 00000000 … 0xFFFFFFFF → 3ZZZZZZX』『長さが 8 でないと null』『35bit の値が uint32 を超えると null』／math『detExp(0) と detExp(−0) は 1 ちょうど』『境界の点（±700・0 の近く・ln2/2 の前後…）』『境界の点（非正規化数の最小・正規化数の最小…最大の有限の数）』『logistic(0) は 0.5 ちょうど、\\|x\\| ≥ 700 は…』／text『書記素 16 はそのまま、17 は 16 に切る』『国旗 16 個はちょうど UTF-16 で 64…』『1 つの書記素が UTF-16 で 64 ならそのまま、65 なら空になる』『64 を超える書記素の後ろに短い書記素が続いても拾わない』『100 万字の入力でも 1 秒以内に終わり…』『除いて空になったら空文字』／isStoredNameValid『UTF-16 の長さ 64 は true、65 は false（空文字も true）』 |\n| U2 不変条件 | なし。T1b は乱数・ハッシュ・数学・名前の土台で、GDD §3.1 の I1〜I5 などの不変条件を持つ状態が無い（T1_spec §2.5）。近いものとして、rng『不正な引数で投げたときは乱数を引かない』と『状態は uint32 の整数で…』がある |\n| U3 決定性 | ゴールデン値のテスト: rng『createRng(s) の最初の 5 値は固定値と一致する』『int・weighted の固定の出力と一致する』、hash『hash32 は 10 組以上…で固定値と一致する』『fnv1a32・fmix32 は固定値と一致する』『hashBytes と hex32 は固定値と一致し…』『checksum32 は…既知ベクトルと一致する』、seeds『deriveSeed は固定値と一致する』『dailySeed は固定値と一致し…』『seedToCode の例は固定値と一致する』、math『detExp・detLog・logistic の出力のビット列は固定値と一致する』『大量の点のダイジェスト（各 2 万点）は固定値と一致する』／状態の復元: rng『getState → rngFromState の後の列は、元の列の続きと一致する』『状態は uint32 の整数で、1 回引くごとに 0x6d2b79f5 を足した値…』／χ² の 2 本はシード固定／確認役の wk_probe で、ダイジェストが WebKit・Chromium・Node で一致 |\n| U4 異常系 | hash『ASCII の外の文字…と制御文字は InvalidDataError』『オブジェクト・配列・null・undefined・真偽値・BigInt は InvalidDataError』『checksum32 に文字列でない値・hashBytes に Uint8Array でない値を渡すと InvalidDataError（code hash-input）』／rng『lo > hi…は InvariantError』『数でない境界（Symbol・null プロトタイプ・toString が投げる・BigInt・文字列）も InvariantError で、値を文字列に変えない』『合計 0・空の配列・負・NaN・Infinity の重み…は InvariantError』『rngFromState は uint32 の整数でない状態で InvariantError』／math『範囲外・NaN・数でない値は InvariantError』『0 以下・NaN・Infinity・数でない値は InvariantError』『logistic(NaN) は InvariantError』『数でない値（null・文字列・真偽値・配列・undefined・オブジェクト・BigInt・Symbol）は黙って数に変えず InvariantError』／seeds『seedToCode は uint32 の整数でないと InvariantError』『dailySeed は 8 桁の数字の文字列でないと InvariantError』『deriveSeed は ASCII の外の ID で InvalidDataError』『文字列でない入力は投げずに null』／text『文字列でない入力は InvariantError（code name-type）』／errors の 7 本（GameError と 3 つの派生、instanceof、cause、code で分岐） |\n| U5 移行 | なし。T1b には保存データの版（SAVE_SCHEMA）と移行が無い（T1_spec §2.5） |\n| U6 式の手計算 | なし（該当の GDD の式は無い。T1b の式は 03 §3.1・§3.2 の定義）。定義の手計算の例は U1・U3 に入れた: rng『手計算: createRng(1) の最初の値から int(1, 6) は 4、int(0, 9) は 6…』、seeds『手計算: 0 → 00000000…』、math『lerp は a + (b − a)·t の形（0.1 → 0.7 の 0.3 は 0.28…）』『浮動小数のゴールデン値は…（手計算: 1.0 は 3ff0000000000000…）』 |\n| U7 検証と無害化 | text『リードQA M-5 の 6 例』（6 本）『制御文字は空白にせず除く』『双方向の制御文字と U+FEFF は除く』『孤立したサロゲートは除き、対になったサロゲートは残す』『孤立した上位のサロゲートの後ろに U+FC00〜U+FFFF…が続いても…除く』『除く文字で隔てられた上位と下位のサロゲートは…両方除く』、空白の 5 本、性質テスト 2 本（quick 2,000／full 20,000）、isStoredNameValid の 6 本（『制御文字・双方向の制御文字・U+FEFF があると false』『孤立した上位のサロゲートの直後の U+FEFF も見逃さない』『書記素の数は見ない』など）／hash『誤りの文に鍵の中身を入れない』／rng の数でない境界のテスト（文に利用者の文字列が入らない） |\n| U8 往復 | seeds『ランダムな 1 万個の uint32 と 0・0xFFFFFFFF で seedToCode → codeToSeed が元に戻り…』『小文字と Crockford の読み替え（O → 0、I・L → 1。小文字も）を受ける』／types『§2.1〜§2.3 の代表の値が型どおりに書け、JSON の往復で変わらない』 |",
  "filesChanged": [
    "src/core/types.js",
    "src/core/errors.js",
    "src/core/rng.js",
    "src/core/hash.js",
    "src/core/seeds.js",
    "src/core/math.js",
    "src/core/text.js",
    "src/config/fight.js",
    "src/config/career.js",
    "src/config/timing.js",
    "src/config/ui.js",
    "src/config/audio.js",
    "src/config/storage.js",
    "src/config/budget.js",
    "src/config/backup.js",
    "src/config/portrait.js",
    "test/fixtures/golden_rng.json",
    "tools/golden.mjs",
    "test/helpers/builders.js",
    "test/unit/rng.test.js",
    "test/unit/hash.test.js",
    "test/unit/seeds.test.js",
    "test/unit/math.test.js",
    "test/unit/text.test.js",
    "test/unit/errors.test.js",
    "test/unit/types.test.js",
    "tools/coverage.mjs",
    "test/tools/coverage.test.js"
  ],
  "outOfScopeChanges": [],
  "unresolved": [
    "SEC-01（medium、直っている）: iOS の実機の Safari（ARM64）では確かめていない。WebKit の証拠は、Windows 上の Playwright の WebKit（UA Version/26.0）だけ。JIT のコードは CPU ごとに作るので、実機での確かめは T1c か §4（ユーザーの手）に残る。",
    "SEC-01 の引継ぎ（T1c の担当で、まだやっていない）: 自己診断 ?selftest=1 と WebKit の E2E に、normalizeName と isStoredNameValid の固定の例を足す（例: a+D800+FEFF+b → 'ab'、V3 は false）。guidelines §4.3 D3（か §2）への「core の正規表現でサロゲートを u フラグで判定しない」の注記は、テックリードに提案するもので、まだ入っていない。",
    "AC-02・DET-01・QR-025 の引継ぎ（T1c）: digest の 4 つの値（ed230909・b5f05b1f・29186315・0e3babde）は、確認役が Playwright の WebKit・Chromium・Node で一致を確かめた。自己診断と E2E にはまだ入っていない。",
    "新しい観察（low、確認役が見つけた。扱いはテックリード）: 開発者は LOG_TERMS 11 を「どの点でもビットが変わらない同値の変異」としたが、正しくない。[0.5, 2) の 200 万点のうち 6 点でビットが変わり、テストを通り抜ける。例 x=1.4320434861583635 では、12 項が 3fd6fb88c81a7dc7、11 項が 3fd6fb88c81a7dc9。この点を LOG_INPUTS（golden.mjs）に足せば落とせる。",
    "T1a の AC-T1a-01〜13 は、npm run check の緑（unit と tools の 496/496、E2E 60 passed、lint 合格）で壊れていないと判断した。AC ごとの証拠は取り直していない。"
  ],
  "declaration": "# T1b（決定性の土台）完了の申告（確認役のまとめ。2026-12-05 13:16〜13:30）\n\n確認役は作業ツリー C:\\dev\\g_boxing を読むだけにし、壊し試験と fixture の作り直しはスクラッチのコピー（`C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\confirm1\\repo`・`repo3`）で行った。証拠のログ:\n- `...\\confirm1\\check.log`（npm run check）\n- `...\\confirm1\\mut_quick2.tsv`（壊し試験 20 種）\n- `...\\confirm1\\tamper.tsv`（fixture の改ざん 35 種）\n- `...\\confirm1\\wk_probe.log`（WebKit・Chromium・Node）\n- `...\\confirm1\\unit_full.log`・`unit_quick.log`\n- `...\\confirm1\\git_status_final.txt`\n\n全部を流し終えた後も、作業ツリーの src/core の sha256 と fixture（19a8fafb…）は流す前と同じで、`git status --porcelain -uall` も同じ 28 件だった。\n\n## ① npm run check の結果（緑、exit=0）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 5.7 秒 | 合格 | LINT-11 の警告 2 件（tools/check.mjs・test/tools/check.test.js）は既知。T1b では触らない |\n| ② ユニット quick＋カバレッジ | 20.3 秒 | 合格 | 496/496。試合のファイルが変わったので試合のテストは full も回すが、fight.*.test.js はまだ無い |\n| ③ sim smoke | — | 省略 | T2d で有効 |\n| ④ E2E スモーク | 45.5 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium、60 passed |\n| 合計 | 71.9 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\ncore の 7 本を単独で回した結果: quick 135/135（1.6 秒）、TEST_TIER=full 135/135（9.9 秒）。\n\n## ② coverage/summary.md\n| ファイル | 行 % | 分岐 % | 関数 % | 下限 | 判定 |\n|---|---|---|---|---|---|\n| src/core/errors.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/hash.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/math.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/rng.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/seeds.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| src/core/text.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |\n| core/** 全体（7 ファイル） | 100.0 | 100.0 | — | 90/80 | 合格 |\n\nsrc/config の 9 つの雛形は「0（import なし）」で、閾値の無い参考の表に出る（テストが無い。SPEC-08・BREAK-06 でテックリードに回した）。全文は coverageSummary に載せた。\n\n## ③ 観点 U1〜U8 の対応表\nviewpoints に載せた。U2・U5・U6 は「なし」とし、理由を書いた。\n\n## ④ 受け入れ基準ごとの証拠\n| AC | 合否 | 証拠の要点 |\n|---|---|---|\n| AC-T1b-01 | 合格 | `tsc -p tsconfig.core.json` は exit=0。types.js と 03 §2.1〜§2.3 のコードブロックは 302 行対 302 行で、違う行は 0。120 字を超える行が 7 つ（SPEC-06）と MatchState の置き場所（SPEC-05）は、判断待ち |\n| AC-T1b-02 | 合格 | fixture に必須の中身がそろい、35 通りの改ざんですべて落ちる。golden.mjs で作り直すと 2 回ともバイト列が同じ（sha 19a8fafb…）。直す前の fixture と比べて、既存の行の値は変わらない |\n| AC-T1b-03 | 合格 | hashBytes(\"a\") === fmix32(0xe40c292c)。BigInt で書いた別の FNV-1a との突き合わせ（207 個の入力）も合格 |\n| AC-T1b-04 | 合格 | hash32 は ASCII の外・U+001F・2^53・1.5・NaN・{} で InvalidDataError hash-key。checksum32 は孤立したサロゲートでも投げない |\n| AC-T1b-05 | 合格 | quick 10 万回・full 100 万回の範囲、χ² の 2 本（シードは固定）、幅 2^32 は通り 2^32＋1 は投げる、不正な重み、状態の復元 |\n| AC-T1b-06 | 合格 | 1 万個と境界の往復、読み替え、受けない文字（値の位置に置いて検査文字を合わせた形を含む）、35bit 超、文字列でない入力は null |\n| AC-T1b-07 | 合格 | 精度は quick 2 万点・full 20 万点で相対誤差 1e−13 以下。範囲外・NaN・0 以下は InvariantError |\n| AC-T1b-08 | 合格 | 性質テスト（quick 2,000・full 20,000）、M-5 の 6 例、WebKit・Chromium・Node の全数の確かめで残り 0 |\n| AC-T1b-09 | 合格 | 6 ファイルとも 100/100/100、core/** 全体は 100/100 |\n| AC-T1b-10 | 合格 | LINT-08 は合格。コメント以外の行を grep すると、禁止 API は text.js の 2 つの例外だけで、`new Date;`・`Math[` は 0 件 |\n\n各 AC のコマンドと出力の抜粋は acEvidence に載せた。\n\n## ⑤ 変えたファイルの一覧（`git status --porcelain -uall`、28 件。すべて作る・直してよいパスの中）\n- 新規（src/core）: types.js・errors.js・rng.js・hash.js・seeds.js・math.js・text.js\n- 新規（src/config）: fight.js・career.js・timing.js・ui.js・audio.js・storage.js・budget.js・backup.js・portrait.js\n  - export は FIGHT など 1 つずつで、Object.isFrozen は true、キーは 0\n  - 持ち主のコメントは guidelines §5.5 と一致（T2a・T3・T2c・T4・T7・T4・T4・T3b・T6）\n- 新規（fixture と道具）: test/fixtures/golden_rng.json・tools/golden.mjs・test/helpers/builders.js（骨格）\n- 新規（テスト）: test/unit/rng・hash・seeds・math・text・errors・types の .test.js\n- 変更: tools/coverage.mjs（CORE_BASE に errors.js を足しただけ）・test/tools/coverage.test.js（対応の 2 行だけ）\n- 許されたパスの外の変更は無い（outOfScopeChanges は空）。\n\n## 確定した指摘の直しの確かめ（16 件）\n| ID | 重大度 | 結果 | 確かめ方 |\n|---|---|---|---|\n| AC-02 | medium | 直っている | EXP_DEGREE 13・LOG_TERMS 9 は、固定点とダイジェストの 2 本で落ちる。ダイジェストは 3 つのエンジンで一致 |\n| DET-01 | medium | 直っている | EXP_DEGREE 13・15・16、Horner の書き換えは、ダイジェストのテストで落ちる |\n| BREAK-02 | medium | 直っている | T13b・T13 は『64 を超える書記素の後ろに短い書記素が続いても拾わない』で落ちる |\n| BREAK-03 | medium | 直っている | S10〜S13 は『受けない文字は、値の位置にあって検査文字が合っていても null』で落ちる |\n| BREAK-04 | medium | 直っている | R27 は、getState の確かめで落ちる |\n| SEC-01 | medium | 直っている（ブラウザで確かめた） | u フラグは無くなった。WebKit で残り 0・V3 の誤り 0。対照の /\\p{Cs}/u は同じ WebKit で 1024 個を見逃す。Node のテストは回帰の網で、iOS 実機は未確認 |\n| BREAK-05 | low | 直っている | 35 通りの改ざんがすべて落ちる |\n| DET-02 | low | 直っている | 9 つの節を同時に空にすると 5 本落ちる |\n| BREAK-07 | low | 直っている | R19 は非正規化数のテストで落ちる |\n| BREAK-10 | low | 直っている | H11・LOG_TERMS 9 と 10・lerp の変異が落ちる |\n| SEC-06・DET-04・SPEC-01 | low | 直っている | Symbol などで InvariantError rng-int-range になり、toString は 0 回、状態は変わらない |\n| DET-03・SPEC-02 | low | 直っている（logistic の分） | 数でない値は InvariantError math-domain。clamp・lerp は判断待ち |\n| DET-05 | low | 直していない（notFixed） | SEGMENTER_LOCALE を 'tr' にする変異は今も残る。採否はテックリード |\n\n## 確認役の新しい観察\n- **LOG_TERMS 11 は同値の変異ではない**（low）。[0.5, 2) の 200 万点のうち 6 点でビットが変わり、テストを通り抜ける。例 x=1.4320434861583635 では、12 項 …7dc7、11 項 …7dc9、V8 の Math.log …7dc8。golden.mjs の LOG_INPUTS にこの点を足せば落とせる。\n\n## 未確認・引継ぎ\n- SEC-01 の iOS 実機（ARM64）は確かめていない（Windows の Playwright の WebKit だけ）。\n- T1c に引き継ぐもの: 自己診断と WebKit の E2E に、normalizeName・isStoredNameValid の固定の例と、digest の 4 つの値を足すこと。\n- テックリードへの提案（docs は開発者の担当外）: guidelines への「core の正規表現でサロゲートを u フラグで判定しない」の注記。\n- T1a の AC-T1a-01〜13 は、check の緑で代えた（AC ごとの証拠は取り直していない）。\n\n## 仕様の穴としてテックリードに回した指摘（一覧だけ。24 件、うち medium は SEC-02 の 1 件）\nAC-01（NFC が入力全体で 2 乗）、AC-03（検査文字は値の文字の入れ替えを見つけない）、AC-04（U+061C）、AC-05（MatchState・FighterRuntime の置き場所）、AC-06（golden.mjs・config のテストが無い）、BREAK-01（Zalgo の形で 2 乗の時間）、BREAK-06（config・golden.mjs の決まりの検査が無い）、BREAK-08（types.js と 03 の一致を機械で守るものが無い）、BREAK-09（LINT-08 の抜け道）、BREAK-11（検査文字と「2 文字の入れ替え」の名前）、SEC-02〔medium〕（NFC の正準順序で主スレッドが止まる）、SEC-03（U+061C）、SEC-04（見えない文字だけの名前、結合文字の積み上げ）、SEC-05（deriveSeed の >>> 0 で種が衝突する）、DET-06（createRng・deriveSeed の >>> 0）、DET-07（golden.mjs の細目のテスト）、SPEC-03（>>> 0 の方針の食い違い）、SPEC-04（seeds.js の fx のコメントと 03 の食い違い）、SPEC-05（types.js の MatchState・FighterRuntime）、SPEC-06（types.js の 120 字超え）、SPEC-07（hash の型の誤りが InvalidDataError）、SPEC-08（config と golden.mjs のテスト）、SPEC-09（U+061C、ゼロ幅の文字だけの名前）、SPEC-10（coverage.mjs の label と guidelines §7.1 の表に errors.js が無い）\n\n## 最初の実装の報告の deviations と questions（そのまま）\n### deviations\n- 誤りの code の名前は自分で決めた。InvariantError は 'rng-int-range'・'rng-weights'・'rng-state'・'seed-range'・'daily-date'・'math-domain'・'name-type'。InvalidDataError は 'hash-key'・'hash-input'。\n- dailySeed(yyyymmdd) は seeds.js に置き、hash32('daily', yyyymmdd) を返す。入力は /^\\d{8}$/ に合う文字列だけを受け、それ以外（数・区切り入り・全角）は InvariantError('daily-date')。\n- seedToCode は uint32 の整数でない値で InvariantError('seed-range') を投げる。仕様が「投げない」と決めているのは codeToSeed だけで、codeToSeed は仕様どおり、どんな入力でも null を返して投げない。\n- normalizeName は文字列でない入力で InvariantError('name-type') を投げる。isStoredNameValid は文字列でない値で投げずに false を返す。\n- logistic(x) は x を ±700 に収めてから detExp に渡す（|x|>700 でも投げない）。NaN だけは InvariantError('math-domain')。\n- rngFromState(state) は、state が 0〜0xFFFFFFFF の整数でないと InvariantError('rng-state') を投げる（壊れた状態を黙って 0 などにしない）。createRng(seed) は 03 の定義どおり、これまでと同じく `>>> 0` で uint32 にする。\n- detLog の定義域は有限の正の数すべて（非正規化数から MAX_VALUE まで）。AC の (0, 1e300] は精度を確かめる範囲として扱った。\n- 除く文字は 1 回の置換で除く。そのため、上位のサロゲート＋U+0001＋下位のサロゲートは、U+0001 を除いた後に対にせず、2 つのサロゲートも孤立したものとして除く（テスト『除く文字で隔てられた上位と下位のサロゲートは、除いた後に対にせず両方除く』）。\n- Cc（タブ・改行・U+0085 を含む）は空白に変えず除く（D3 ⓪ の「除く」に合わせた）。空白に変えるのは U+2028・U+2029 だけ。\n- 除く → NFC → 空白 の順なので、U+2000・U+2001 は NFC で U+2002・U+2003（正準の単独の分解）に変わってから、空白として扱われる。テストにも書いた。\n- checksum32 に文字列でない値、hashBytes・hex32 に Uint8Array でない値を渡すと InvalidDataError('hash-input')。任意の文字列で checksum32 が投げないことは AC どおり。\n- weighted は、重みの合計が有限でないとき（例: [MAX_VALUE, MAX_VALUE] で Infinity にあふれる）も InvariantError('rng-weights')。\n- pickWeighted に重み 0 を飛ばす明示の if は置かない。重み 0 の所では累積が増えないので、x < 累積 が成り立たず、選ばれない。この形にした理由は 2 つ。分岐の網羅を保てること。明示の if は壊し試験で生き残る同値の変異だったこと。振る舞いは同じで、fixture の weighted の値も変わっていない（前後の diff は detLog の追加だけ）。\n- golden_rng.json の形（キーと並び）は自分で決めた（_about・hash32・deriveSeed・dailySeed・fnv1a32・fmix32・hashBytes・checksum32・rng{first5,int,weighted}・detExp・detLog・logistic・seedToCode）。作業の途中で 1 回作り直した。壊し試験で detLog の m>√2 の条件の変異が生き残ったので、detLog の入力に 0.75・1.5・1.75・3・6.5 を足した（既存の値は変わらず、足しただけ）。最終の sha256 は ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7。dev_log には書けない（担当外）ので、ここに書く。\n- tools/coverage.mjs は CORE_BASE に 'errors.js' を足しただけ。1 行が 120 字を超えるので、配列を 3 行に折り返した（書式だけ）。FILE_RULES の core-base の label の文字列（'core/rng.js・hash.js・seeds.js・math.js・text.js'）は、触ってよいのが CORE_BASE だけなので変えていない。そのため表示には errors.js が出ない。\n- src/config の 9 ファイルと tools/golden.mjs のテストは書いていない（test/unit/config.*.test.js と test/tools/golden.test.js は許された道の外）。config はコマンドで確かめた: 9 ファイルとも export は ['<大文字の名前>'] の 1 つだけで、Object.isFrozen が true、キーは 0。golden.mjs は 2 回回して同じバイト列になることを確かめた。\n- src/core/types.js の 7 行は 120 字を超える。03 §2.1〜§2.3 の写しで、1 字も変えないため。LINT は合格。\n- 道具の癖: 道具に渡す文字列の \\uXXXX は実際の文字に変えられてしまう。そのため正規表現は /…/ の字面に \\u{XXXX} の形で書いた。ソースに制御文字や書式文字がそのまま入っていないことは、スクラッチの scan_ctrl.mjs で確かめた。\n- リポジトリの中で、許された道の外にファイルは作っていない。git status にあるのは許された道だけ。coverage/・dist/ は npm run check が作るもので、git の対象外。.gitignore は触っていない。\n\n**直しで変わった点**（上の原文のうち、今の状態と違うもの。確認役が確かめた）:\n- logistic は、NaN だけでなく数でない値（null・文字列・真偽値・配列・undefined・オブジェクト・BigInt・Symbol）も InvariantError('math-domain') にする（DET-03・SPEC-02）。\n- fixture の最終の sha256 は 19a8fafbe8653341a817186432cf4c936346fc24079890314943bb835b98050c。キーに digest が増え（logistic と seedToCode の間）、fnv1a32 +2（'b'・'ab'）、detExp +1、detLog +2。既存の行の値は ad756507… と同じ（確認役が行ごとに比べた）。\n- text.js の正規表現は u フラグを使わず、`\\xXX`・`\\uXXXX` のコード単位で書いている（SEC-01）。`\\u{XXXX}` の形は text.js には残っていない。\n- rng.int の誤りの文は describeBound で型の名前か数だけを書く（SEC-06・DET-04・SPEC-01）。\n\n### questions\n- types.js には 03 §2.3 の MatchState・FighterRuntime も、§2.3 の写しとして入れた。これらは試合の内部の型なので、T2a に回す方がよければ消す。どちらにするか決めてほしい。\n- tools/coverage.mjs の core-base の label（表示の文字列）に errors.js を足すかどうか。今回は CORE_BASE だけを変えた。表示を直すなら、テックリードの判断か次のタスクでやる。\n- src/config の 9 ファイル（凍結・export 名）と tools/golden.mjs（引数・キーの順・LF・書く先）のテストを、どのタスクで足すか。今回は許された道の外なので書いていない。\n- types.js で 03 の写しの行が 120 字を超えている。このまま認めるか、03 の側を折り返すか。\n- dailySeed の入力を 'YYYYMMDD' の 8 桁の文字列に限った（数の 20261205 は投げる）。T3 の呼び出し側と合っているかを確かめたい。"
}
```

## 最後のテキスト

まず作業ツリーの状態と仕様を確かめます。
