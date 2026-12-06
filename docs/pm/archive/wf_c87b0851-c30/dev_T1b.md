# dev:T1b（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-aa1630b0073509e77
- フェーズ: Implement
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T02:56:08.515Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "status": "done",
  "checkGreen": true,
  "checkTable": "E2E_PORT=5200 npm run check（最後の編集の後に回した 2 回目。ログ: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\check_run2.log、exit=0）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 5.5 秒 | 合格 | LINT-01・05〜10・12〜14 合格。LINT-11 は既存の警告 2 件（test/tools/check.test.js 651 行・tools/check.mjs 1128 行。どちらも担当外） |\n| ② ユニット quick＋カバレッジ | 20.2 秒 | 合格 | TEST_TIER: quick（試合のファイルが変わった: src/config/fight.js・src/core/hash.js・math.js・rng.js・seeds.js）。試合のテスト（test/unit/fight.*.test.js）はまだ無い。カバレッジ: coverage/summary.md 合格 |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 46.4 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 5200。60 passed |\n| 合計 | 72.5 秒 | 合格 | 目標 5 分・上限 7 分の内 |",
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
  "acEvidence": [
    {
      "id": "AC-T1b-01",
      "pass": true,
      "evidence": "npm run lint（check の ① の中）で `tsc -p tsconfig.core.json && tsc -p tsconfig.web.json && tsc -p tsconfig.node.json` が誤り 0 件（① 合格）。03 との一致は機械で確かめた: 03 §2〔§2.1〜§2.3〕の ```js ブロックの空でない行（302 行）と、types.js から見出しのコメント・`export {};`・空行を除いた本体を diff した → `TYPES_IDENTICAL_TO_03 (302 行の非空行が一致)`。項目名・型・節番号のコメント（§2.2 の不変条件・Effect.when・delegate の注記も）は 03 と同じ。types.test.js は実行時の import（export 0 個）と、ts-expect-error による型の誤りの検出（型が any に落ちていない）を確かめる。"
    },
    {
      "id": "AC-T1b-02",
      "pass": true,
      "evidence": "`node tools/golden.mjs` を 2 回 → どちらも sha256 ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7、`cmp` で同じバイト列（SAME_BYTES_2RUNS）。LF で末尾に改行。fixture の中身: hash32 は 27 組（0・MAX_SAFE_INTEGER・−1・−MAX_SAFE_INTEGER・''・STREAMS の 16 種を含む。テスト『ゴールデン値の hash32 の組は STREAMS の全種を含む』で確かめる）、hash32(1,'fight',1)=68035f28、rng.first5（s=0・1・0xFFFFFFFF・hash32(1,'fight',1)）は float64 のビッグエンディアン 16 桁、int と weighted の固定の出力（幅 2^32・安全な整数の下端・重み 0 を含む）、checksum32（空・ASCII・日本語・🥊・a🥊b・孤立した U+D800・NUL・'リングライン🥊AB'×1000＝1 万字）、hashBytes と hex32（数値と文字列の両方を確かめる）、detExp 16 点・detLog 20 点・logistic 9 点のビット列、seedToCode 9 例、deriveSeed・dailySeed・fnv1a32・fmix32。テスト: hash・rng・seeds・math の『ゴールデン値』の describe（全部合格）。"
    },
    {
      "id": "AC-T1b-03",
      "pass": true,
      "evidence": "hash.test.js『hashBytes の FNV-1a の部分は標準の FNV-1a 32bit の公開値と一致する（\"\" 0x811c9dc5・\"a\" 0xe40c292c・\"foobar\" 0xbf9cf968）』: hashBytes(ascii('a')) === fmix32(0xe40c292c) など。『fmix32 は murmur3 の最終混合の公開値と一致する』: fmix32(1)=0x514e28b7、fmix32(0xffffffff)=0x81f16f39（空の入力の murmur3_32 の公開ベクトル）。『checksum32 は UTF-16LE のバイト列の hex32 と同じ』は Node の Buffer.from(s,'utf16le') で、実装とは別の道から作ったバイト列と突き合わせる。BigInt で別に書いた fnv・hash32・fmix・mulberry32 との比較もした（スクラッチの xcheck.mjs、食い違い 0）。"
    },
    {
      "id": "AC-T1b-04",
      "pass": true,
      "evidence": "hash.test.js describe『hash32: 鍵の正規化と異常系（AC-T1b-04）』の 6 テストが合格。0x20 と 0x7E は受け、0x1F（区切り）と 0x7F は InvalidDataError、ASCII の外（日本語・é・全角・絵文字・孤立したサロゲート）とタブ・NUL も同じ、安全でない整数・小数・NaN・Infinity・オブジェクト・配列・null・undefined・真偽値・BigInt も同じ。どれも code 'hash-key' で、誤りの文に鍵の中身を入れない。『checksum32 は任意の文字列で投げない（ランダムな UTF-16 の列 2,000 件。full は 20,000 件）』も合格。"
    },
    {
      "id": "AC-T1b-05",
      "pass": true,
      "evidence": "rng.test.js が全部合格。int の範囲は quick 100,000 回、full 1,000,000 回（DRAWS で切り替え）。『幅 hi − lo + 1 はちょうど 2^32 なら通り、2^32 + 1 なら InvariantError』。lo>hi・小数・NaN・Infinity・安全な整数でない境界は InvariantError('rng-int-range')。weighted の負・NaN・Infinity・空の配列・合計 0・合計が有限でない重みは InvariantError('rng-weights')。『重み 0 の添字は 100,000 回とも選ばれない』と、境界の状態（next()=0 になる状態 0x92d4860b で weighted([0,1])=1・[0,0,5,0]=2、最大になる状態 394144346、ちょうど 0.25 になる状態 951241320 で weighted([1,0,0,3])=3。どれも 2^32 通りを全数で探した値）も確かめる。χ²: 『int(0, 9) の 10 区分（自由度 9）の χ² は 27.877 未満（seed 0x5eed0001）』『weighted([1, 2, 3, 4]) の 4 区分（自由度 3）の χ² は 16.266 未満（seed 0x5eed0002）』が quick と full の両方で合格。『getState → rngFromState の後の列は、元の列の続きと一致する（int・weighted を混ぜて 1,000 回）』。"
    },
    {
      "id": "AC-T1b-06",
      "pass": true,
      "evidence": "seeds.test.js『ランダムな 1 万個の uint32 と 0・0xFFFFFFFF で seedToCode → codeToSeed が元に戻り、コードは Crockford の 8 文字』が合格。読み替えは codeToSeed('3zzzzzzx')=0xFFFFFFFF、'OOOOOOOO'→0、'OOOOOOIL'→1、'0000001l'→1、'00000i0i'→32。null になるもの: 検査文字の誤り（'3ZZZZZZW'、入れ替え）、長さ 0・7・9・100,000、受けない文字（U・ハイフン・空白・全角・ı・ſ）、uint32 を超える 35bit の値（'40000004'＝2^32、'7ZZZZZZ1'）、文字列でない値（Symbol・BigInt・String オブジェクトを含む。投げない）。"
    },
    {
      "id": "AC-T1b-07",
      "pass": true,
      "evidence": "math.test.js の detExp・detLog の describe が全部合格。[−700, 700] の一様な点（quick 20,000／full 200,000）、(0, 1e300] の一様な点、指数が一様な点（2^−1074〜1e300、非正規化数を含む）、1±1e−6、境界の点（±700、ln2/2 の前後、非正規化数の最小、正規化数の最小とその前後、√2 の前後、MAX_VALUE）で、Math.exp・Math.log との相対誤差が 1e−13 以下。スクラッチの acc.mjs で測った最大の相対誤差は exp 2.2e−16、log 4.4e−16。範囲外の 700.0000000001・NaN・±Infinity・文字列・null、log の 0・−0・負・NaN・Infinity は InvariantError('math-domain')。"
    },
    {
      "id": "AC-T1b-08",
      "pass": true,
      "evidence": "text.test.js が全部合格。M-5 の 6 例（'か'+U+0001+U+3099→U+304C、e+{U+0001,U+200E,U+FEFF,孤立 U+D800}+U+0301→U+00E9、U+1100+U+0001+U+1161→U+AC00）で、出力が NFC で冪等。性質テストは『ランダムな Unicode 列 2,000 件…（seed 0x7e57a001）』と『除く文字・結合文字・空白・サロゲートペアを多めに混ぜた列 2,000 件…（seed 0x7e57a002）』（full ではどちらも 20,000 件）。確かめる性質: 書記素 16 以下、UTF-16 64 以下、Cc・双方向の制御文字・U+FEFF・孤立したサロゲートが無い、s === s.normalize('NFC')、冪等、isStoredNameValid が true。検査の補助は実装の正規表現を使わず、コードポイントの範囲で書いた。境界は 16 と 17 書記素、国旗 16 個（64 単位）と 17 個、64 と 65 単位の 1 書記素、切った後の末尾の空白。100 万字の入力でも 1 秒以内。"
    },
    {
      "id": "AC-T1b-09",
      "pass": true,
      "evidence": "coverage/summary.md の判定は合格。行/分岐/関数（%）は src/core/errors.js・hash.js・math.js・rng.js・seeds.js・text.js のどれも 100.0/100.0/100.0 で、下限は 100/95/100。core/** 全体（7 ファイル、types.js を含む）は 100.0/100.0 で、下限は 90/80。tools/coverage.mjs は CORE_BASE に 'errors.js' を足しただけで、test/tools/coverage.test.js には 'src/core/errors.js' と ['src/core/errors.js','core-base'] の 2 行を足した。git diff --stat は 2 files changed, 5 insertions(+), 1 deletion(-)。"
    },
    {
      "id": "AC-T1b-10",
      "pass": true,
      "evidence": "check_run2.log の lint の段で『LINT-08  合格』。LINT-01・05〜10・12〜14 と dist の LINT-01〜04・15 も合格し、警告は既存の LINT-11 の 2 件だけ（担当外のファイル）。core で Math.exp・Math.log・** を使わない（detExp と detLog は DataView と多項式で作った）。Intl.Segmenter と .normalize('NFC') を使うのは text.js だけ（LINT-08 の例外）。"
    }
  ],
  "viewpoints": "| 観点 | 対応するテスト（ファイル: テスト名） |\n|---|---|\n| U1 境界値 | rng『next() の境界（U1）』の 4 テスト（next()=0・最大・ちょうど 0.25 の状態、非正規化数の合計）、rng『幅 hi − lo + 1 はちょうど 2^32 なら通り、2^32 + 1 なら InvariantError』、hash『鍵の文字の境界: 0x20（空白）と 0x7E（~）は受け、0x1F（区切り）と 0x7F は InvalidDataError』『安全でない整数・小数・NaN・Infinity は InvalidDataError（MAX_SAFE_INTEGER は受ける）』、hash『hash32 は 10 組以上（0・MAX_SAFE_INTEGER・負の整数・空文字・STREAMS の全種を含む）』、seeds『手計算: 0 → 00000000 … 0xFFFFFFFF → 3ZZZZZZX』『35bit の値が uint32 を超えると null』、math『境界の点…』（detExp と detLog）、text『切る（書記素 16・UTF-16 64。U1）』の 8 テスト（16 と 17 書記素、64 と 65 単位）、isStoredNameValid『UTF-16 の長さ 64 は true、65 は false』 |\n| U2 不変条件 | なし（T1b の関数は状態の不変条件を持たない。試合とキャリアの不変条件は T2・T3 で見る）。ただし重み 0 を選ばない（rng『重み 0 の添字は 100,000 回とも選ばれない』）と、名前の出力の性質（text の性質テスト）は性質として確かめた |\n| U3 決定性 | hash・rng・seeds・math の『ゴールデン値』の describe（固定値との一致。浮動小数はビット列）、rng『getState → rngFromState の後の列は、元の列の続きと一致する』『状態は uint32 の整数で、1 回引くごとに 0x6d2b79f5 を足した値になる』、rng『不正な引数で投げたときは乱数を引かない』、χ² の 2 テスト（シード固定） |\n| U4 異常系 | hash『hash32: 鍵の正規化と異常系（AC-T1b-04）』の 6 テスト、『checksum32 に文字列でない値・hashBytes に Uint8Array でない値を渡すと InvalidDataError』、rng『lo > hi・小数・NaN・Infinity・安全な整数でない境界は InvariantError』『合計 0・空の配列・負・NaN・Infinity の重み・…は InvariantError』『rngFromState は uint32 の整数でない状態で InvariantError』、math『範囲外・NaN・数でない値は InvariantError』『0 以下・NaN・Infinity・数でない値は InvariantError』『logistic(NaN) は InvariantError』、seeds『seedToCode は uint32 の整数でないと InvariantError』『dailySeed は 8 桁の数字の文字列でないと InvariantError』、text『文字列でない入力は InvariantError（code name-type）』、errors の 7 テスト |\n| U5 保存・移行 | なし（保存データとスキーマは T3 の save で扱う。T1b にセーブは無い） |\n| U6 GDD の式・手計算 | なし（T1b に GDD の式は無い）。それでも手計算の値は置いた: rng『手計算: createRng(1) の最初の値から int(1, 6) は 4、int(0, 9) は 6、幅 2^32 の int はその uint32』、seeds『手計算: 0 → 00000000…』、math『clamp・lerp（手計算）』、math『浮動小数のゴールデン値は…（手計算: 1.0 は 3ff0000000000000…）』 |\n| U7 検証と無害化 | text『リードQA M-5 の 6 例』『除く文字（U7）』の 6 テスト、『空白』の 5 テスト、『性質テスト』の 2 テスト（quick 2,000／full 20,000 件）、isStoredNameValid の 5 テスト、hash『誤りの文に鍵の中身を入れない』 |\n| U8 往復 | seeds『ランダムな 1 万個の uint32 と 0・0xFFFFFFFF で seedToCode → codeToSeed が元に戻り…』『小文字と Crockford の読み替え…』、types『§2.1〜§2.3 の代表の値が型どおりに書け、JSON の往復で変わらない』、rng の状態の往復（getState → rngFromState） |\n\n補足:\n- 新しい 7 ファイルのテストは 123 件。quick は合計 1.3 秒、full は約 10 秒で、どちらも 123 件合格。\n- ファイルごとの時間（quick＋カバレッジ／full）は次のとおりで、quick はどれも 10 秒の内:\n  - hash 0.6／0.6 秒\n  - rng 1.0／0.9 秒\n  - seeds 0.7／0.5 秒\n  - math 0.9／1.9 秒\n  - text 1.6／10.1 秒\n  - errors 0.5／0.5 秒\n  - types 0.5／0.5 秒\n- 壊し試験の抜き取り（スクラッチのコピーで 1 か所ずつ壊す。C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\mutate_run3.txt）は 32 件:\n  - 30 件はテストが落ちた。\n  - 1 件は当たらなかった（rng の `if (w[i] === 0) continue;` を本体から消したため）。\n  - 1 件は生き残った: text.js の Intl.Segmenter のロケールを 'ja' から 'en' に変えても落ちない。書記素の切れ目は事実上ロケールに依らないので、テストでは見分けにくい。",
  "deviations": [
    "誤りの code の名前は自分で決めた。InvariantError は 'rng-int-range'・'rng-weights'・'rng-state'・'seed-range'・'daily-date'・'math-domain'・'name-type'。InvalidDataError は 'hash-key'・'hash-input'。",
    "dailySeed(yyyymmdd) は seeds.js に置き、hash32('daily', yyyymmdd) を返す。入力は /^\\d{8}$/ に合う文字列だけを受け、それ以外（数・区切り入り・全角）は InvariantError('daily-date')。",
    "seedToCode は uint32 の整数でない値で InvariantError('seed-range') を投げる。仕様が「投げない」と決めているのは codeToSeed だけで、codeToSeed は仕様どおり、どんな入力でも null を返して投げない。",
    "normalizeName は文字列でない入力で InvariantError('name-type') を投げる。isStoredNameValid は文字列でない値で投げずに false を返す。",
    "logistic(x) は x を ±700 に収めてから detExp に渡す（|x|>700 でも投げない）。NaN だけは InvariantError('math-domain')。",
    "rngFromState(state) は、state が 0〜0xFFFFFFFF の整数でないと InvariantError('rng-state') を投げる（壊れた状態を黙って 0 などにしない）。createRng(seed) は 03 の定義どおり、これまでと同じく `>>> 0` で uint32 にする。",
    "detLog の定義域は有限の正の数すべて（非正規化数から MAX_VALUE まで）。AC の (0, 1e300] は精度を確かめる範囲として扱った。",
    "除く文字は 1 回の置換で除く。そのため、上位のサロゲート＋U+0001＋下位のサロゲートは、U+0001 を除いた後に対にせず、2 つのサロゲートも孤立したものとして除く（テスト『除く文字で隔てられた上位と下位のサロゲートは、除いた後に対にせず両方除く』）。",
    "Cc（タブ・改行・U+0085 を含む）は空白に変えず除く（D3 ⓪ の「除く」に合わせた）。空白に変えるのは U+2028・U+2029 だけ。",
    "除く → NFC → 空白 の順なので、U+2000・U+2001 は NFC で U+2002・U+2003（正準の単独の分解）に変わってから、空白として扱われる。テストにも書いた。",
    "checksum32 に文字列でない値、hashBytes・hex32 に Uint8Array でない値を渡すと InvalidDataError('hash-input')。任意の文字列で checksum32 が投げないことは AC どおり。",
    "weighted は、重みの合計が有限でないとき（例: [MAX_VALUE, MAX_VALUE] で Infinity にあふれる）も InvariantError('rng-weights')。",
    "pickWeighted に重み 0 を飛ばす明示の if は置かない。重み 0 の所では累積が増えないので、x < 累積 が成り立たず、選ばれない。この形にした理由は 2 つ。分岐の網羅を保てること。明示の if は壊し試験で生き残る同値の変異だったこと。振る舞いは同じで、fixture の weighted の値も変わっていない（前後の diff は detLog の追加だけ）。",
    "golden_rng.json の形（キーと並び）は自分で決めた（_about・hash32・deriveSeed・dailySeed・fnv1a32・fmix32・hashBytes・checksum32・rng{first5,int,weighted}・detExp・detLog・logistic・seedToCode）。作業の途中で 1 回作り直した。壊し試験で detLog の m>√2 の条件の変異が生き残ったので、detLog の入力に 0.75・1.5・1.75・3・6.5 を足した（既存の値は変わらず、足しただけ）。最終の sha256 は ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7。dev_log には書けない（担当外）ので、ここに書く。",
    "tools/coverage.mjs は CORE_BASE に 'errors.js' を足しただけ。1 行が 120 字を超えるので、配列を 3 行に折り返した（書式だけ）。FILE_RULES の core-base の label の文字列（'core/rng.js・hash.js・seeds.js・math.js・text.js'）は、触ってよいのが CORE_BASE だけなので変えていない。そのため表示には errors.js が出ない。",
    "src/config の 9 ファイルと tools/golden.mjs のテストは書いていない（test/unit/config.*.test.js と test/tools/golden.test.js は許された道の外）。config はコマンドで確かめた: 9 ファイルとも export は ['<大文字の名前>'] の 1 つだけで、Object.isFrozen が true、キーは 0。golden.mjs は 2 回回して同じバイト列になることを確かめた。",
    "src/core/types.js の 7 行は 120 字を超える。03 §2.1〜§2.3 の写しで、1 字も変えないため。LINT は合格。",
    "道具の癖: 道具に渡す文字列の \\uXXXX は実際の文字に変えられてしまう。そのため正規表現は /…/ の字面に \\u{XXXX} の形で書いた。ソースに制御文字や書式文字がそのまま入っていないことは、スクラッチの scan_ctrl.mjs で確かめた。",
    "リポジトリの中で、許された道の外にファイルは作っていない。git status にあるのは許された道だけ。coverage/・dist/ は npm run check が作るもので、git の対象外。.gitignore は触っていない。"
  ],
  "questions": [
    "types.js には 03 §2.3 の MatchState・FighterRuntime も、§2.3 の写しとして入れた。これらは試合の内部の型なので、T2a に回す方がよければ消す。どちらにするか決めてほしい。",
    "tools/coverage.mjs の core-base の label（表示の文字列）に errors.js を足すかどうか。今回は CORE_BASE だけを変えた。表示を直すなら、テックリードの判断か次のタスクでやる。",
    "src/config の 9 ファイル（凍結・export 名）と tools/golden.mjs（引数・キーの順・LF・書く先）のテストを、どのタスクで足すか。今回は許された道の外なので書いていない。",
    "types.js で 03 の写しの行が 120 字を超えている。このまま認めるか、03 の側を折り返すか。",
    "dailySeed の入力を 'YYYYMMDD' の 8 桁の文字列に限った（数の 20261205 は投げる）。T3 の呼び出し側と合っているかを確かめたい。"
  ]
}
```

## 最後のテキスト

Now the golden tool.
