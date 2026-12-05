# fix:T1b（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a3bd4e9cd7d61738d
- フェーズ: Fix
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T04:16:00.098Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "fixed": [
    {
      "id": "SEC-01",
      "how": "src/core/text.js の正規表現から u フラグを外し、UTF-16 のコード単位で書き直した。STORED_FORBIDDEN は \\x00-\\x1f・\\x7f-\\x9f・双方向の制御文字・U+FEFF の文字クラス（u なし）。REMOVED_CHARS は、それに「孤立した上位のサロゲート（否定の先読み）」と「孤立した下位のサロゲート（否定の後読み）」をつないだもの。LINE_SEPARATORS も u なしにした。理由（JSC の JIT の誤り）はファイルの先頭のコメントに書いた。ソースに制御文字・書式文字がそのまま入っていないことは、バイト列で確かめた。\n確かめたこと:\n(a) V8 では新旧の出力が同じ: normalizeName・isStoredNameValid の 955,360 件で差 0（ランダムな列、狙った材料、上位・下位のサロゲート＋BMP の全数）。上位＋U+0001＋下位を両方除く振る舞いも変わらない。\n(b) 直したことの証拠は WebKit の実行だけ。足したテストは直す前の Node でも通る（旧の text.js に戻したコピーで text.test.js は 35/35 合格）ので、回帰の網にとどまる。Playwright の WebKit（UA Version/26.0）・Chromium 145・Node で同じ検査を回した。旧の text.js は WebKit で、後続 1024 個のサロゲートが残り、性質テストは 2 万件中 5,628 件が失敗、チェックサム 68b707dd（Chromium・Node は 8da26421）。新は 3 つとも、残り 0・V3 の判定の食い違い 0・失敗 0 で、チェックサムは 3 つとも 8da26421。記録は C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\fix\\wk\\sweep_final.log、スクリプトは同じフォルダの sweep_text.cjs。\ntext.test.js に足したテスト: 上位のサロゲート（D800・DA00・DBFF）＋U+FC00〜FFFF の全数で除く単位が残らないこと、FEFF・FE0F・FF21 の例、下位の前に FEFF・FF21 がある例、isStoredNameValid(上位＋FEFF) が false。\nやっていないこと:\n- T1c の自己診断と WebKit の E2E に、normalizeName と isStoredNameValid の固定の例（a+D800+FEFF+b → 'ab'・V3 は false など）を足すこと。T1c の担当。\n- guidelines §4.3 D3（か §2 の互換性）に「core の正規表現でサロゲートを u フラグで判定しない（JavaScriptCore の JIT の誤り）」と書くこと。docs は担当外なので、テックリードに提案する。\n- iOS の実機の Safari（ARM64）で再現するか。確かめていない。"
    },
    {
      "id": "AC-02",
      "how": "golden_rng.json に digest の節を足した（tools/golden.mjs の DIGEST_RECIPES と mathDigest）。中身は 4 つの作り方で、各 2 万点の出力の float64（ビッグエンディアン）をつないだバイト列の hex32。\n- detExp: uniform [−700, 700]\n- detLog: uniform [0.5, 2)\n- detLog: bits（上位 32bit を int(0, 0x7fefffff)、下位 32bit を int(0, 0xffffffff) の順に引く。非正規化数を含む全域）\n- logistic: uniform [−40, 40]\n入力は createRng と 03 §3.2 の演算だけで作るので、T1c の自己診断でも同じ値を計算できる。math.test.js は作り方・seed・点の数を直書きし、fixture の値を信じずに deepEqual で突き合わせてから hex を比べる。ビットが変わる点として 678.952965978533（detExp）、6.763674423870825e-7 と 0.00004246908427883794（detLog）も固定点に足した。\n変異の確かめ（コピー fix\\mut\\repo1、結果は fix\\mut\\mutrun_quick.tsv）: EXP_DEGREE 13・15・16、Horner の書き換え、LOG_TERMS 9・10、log の足し方の変異はすべて落ちた。LOG_TERMS 11 は同値の変異（どの点でもビットが変わらない）で残る。\nダイジェストは WebKit・Chromium・Node で一致した: ed230909・b5f05b1f・29186315・0e3babde。WebKit で約 160ms（fix\\wk2\\run.log）。\nfixture: sha256 は ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7 から 19a8fafbe8653341a817186432cf4c936346fc24079890314943bb835b98050c に変わった。差分は足しただけ: fnv1a32 +2（'b'・'ab'）、detExp +1、detLog +2、digest の節、_about の文。既存の行はすべて同じ値で、2 回回して同じバイト列になる。dev_log に書けないので、ここに書く。"
    },
    {
      "id": "DET-01",
      "how": "AC-02 と同じ直し（digest の節に 4 つの作り方を各 2 万点、テストは作り方を直書きして突き合わせる）。EXP_DEGREE 13・16 と Horner の書き換え（p = 1 + (r / n) * p）は、quick で『大量の点のダイジェスト…』のテストが落ちるようになった。logistic のダイジェストは [−40, 40] で、detExp の変異を独立に検出する（実験では 2 万点のうち 18 点・8 点が変わる）。3 つのエンジンで値が一致することも確かめた（AC-02 の how）。"
    },
    {
      "id": "BREAK-02",
      "how": "text.test.js にテスト『64 を超える書記素の後ろに短い書記素が続いても拾わない』を足した。次の 3 つを確かめる。\n- normalizeName(`${g65}ab`) === ''\n- normalizeName(`a${g65}b`) === 'a'\n- normalizeName(family×6＋'a') === family×5\n変異 T13b（超過だけ continue）と T13（if の全体を continue）は、時間のテストに頼らず、このテストで落ちる（fix\\mut\\mutrun_quick.tsv）。実装は変えていない。"
    },
    {
      "id": "BREAK-03",
      "how": "seeds.test.js にテストを足した。受けない文字を値の位置に置き、検査文字を合わせたコードが null になることを見る: '000000UV'・'000000uV'・'000000ı1'・'000000ſS'・'0000-0000'・' 00000000'・'00000000 '。比べるため、受ける文字の同じ形（'000000SS' → 25、'000000I1' → 1）も確かめる。S10〜S13 の 4 つの変異はすべて落ちる（fix\\mut\\mutrun_quick.tsv）。実装は変えていない。"
    },
    {
      "id": "BREAK-04",
      "how": "rng.test.js の「>>> 0」のテストに、引く前の状態の確かめを足した。\n- createRng(-1).getState() === 0xffffffff\n- createRng(2^32+1).getState() === 1\n- createRng(1.5).getState() === 1\n- createRng(NaN).getState() === 0\n- rngFromState(createRng(-1).getState()) の続きが createRng(0xffffffff) と一致する\n変異 R27（let a = seed;）は落ちる。"
    },
    {
      "id": "BREAK-07",
      "how": "rng.test.js の非正規化数のテストに 1 行足した: rngFromState(STATE_NEXT_MAX).weighted([MIN_VALUE, MIN_VALUE, 0]) === 1。変異 R19（last = i;）は落ちる。"
    },
    {
      "id": "BREAK-10",
      "how": "3 つの変異それぞれに固定値を足した。どれも落ちる。\n- fnv1a32: ゴールデン値の入力に 'b'（9d2c3f7f）と 'ab'（81977b96）を足した。さらに hash.test.js に、BigInt で書いた標準の FNV-1a 32bit の別の実装と、UTF-16LE のバイト列で fmix32 の前の値を直接比べるテストを足した（207 個の入力。最上位ビットが 1 の結果を含むこと、'b'・'ab' の値も確かめる）。変異 H11 は 2 本のテストで落ちる。\n- detLog: 提案の「0.5〜2 と 1e−7 付近の数十点」ではなく、固定点 2 つ（6.763674423870825e-7・0.00004246908427883794）と、digest の 2 つの作り方（[0.5, 2) の 2 万点と全域の 2 万点）にした。M18（LOG_TERMS 9）は固定点とダイジェストの両方で落ち、LOG_TERMS 10 もダイジェストで落ちる。\n- lerp: 手計算のテスト lerp(0.1, 0.7, 0.3) === 0.28 を足した。M22 は落ちる。"
    },
    {
      "id": "BREAK-05",
      "how": "ゴールデン値のテストの先頭で、節ごとの必須の行を確かめるようにした。\n- rng.test.js: int の幅 2^32・安全な整数の下端・幅 1 の行、weighted は 3 行以上で重み 0 の行を含む、各行の values.length === n ≥ 1\n- hash.test.js: fnv1a32 の ''・'a'・'b'・'ab' と最上位ビットが 1 の行、fmix32 の 0・1・ffffffff、hashBytes の ''・'61'・'666f6f626172'、checksum32 の ASCII の行\n- seeds.test.js: deriveSeed の世界シード −1・2^32+5・simBot、dailySeed の 20261205 と 2 行以上、seedToCode の 0 と 0xFFFFFFFF\n- math.test.js: logistic の ±1000・±700・0、detExp・detLog の境界と追加した点、digest の作り方の一致\nコピーで fixture を 32 通りに改ざんして確かめた（fix\\mut\\tamper.tsv）。15 の節をそれぞれ [] にしたもの、必須の行を消したもの、values を減らしたもの、digest の点の数や作り方を変えたものは、すべて落ちる。"
    },
    {
      "id": "DET-02",
      "how": "BREAK-05 と同じ直し。DET-02 の再現（9 つの節を空にする）で落ちなかった節も、1 つずつ [] にすると、どれも 1 本以上のテストが落ちる（fix\\mut\\tamper.tsv）。AC-T1b-02 が挙げる int の幅 2^32・安全な整数の下端・weighted の重み 0 の行を消した場合も落ちる。"
    },
    {
      "id": "SEC-06",
      "how": "src/core/rng.js の checkIntRange で、誤りの文に describeBound(v) を使うようにした。数のときは String(v)、ほかは typeof v だけを書く。値を文字列に変えないので、Symbol でも TypeError にならず、オブジェクトの toString も走らない。利用者の文字列も文に入らない（hash.js の keyOf と同じ考え）。\nrng.test.js に足したテスト: Symbol・Object.create(null)・toString が投げるオブジェクト・toString を数えるオブジェクト・10n・'山田太郎' を lo と hi のそれぞれに渡し、次を確かめる。\n- InvariantError('rng-int-range') になる\n- toString が 0 回しか呼ばれない\n- getState が変わらない（乱数を引かない）\n- 文に '山田' が入らず 'string' が入る\n- 数のときは 'lo=5, hi=4' が入る\n直す前の文に戻す変異では、このテストが落ちる（fix\\mut\\mutrun_quick.tsv）。"
    },
    {
      "id": "DET-04",
      "how": "SEC-06 と同じ直し（rng.js の describeBound と、rng.test.js の Symbol・null プロトタイプ・toString の副作用のテスト）。"
    },
    {
      "id": "SPEC-01",
      "how": "SEC-06 と同じ直し。F1 の凍結の前に、Symbol・Object.create(null) でも InvariantError('rng-int-range') になるようにし、テストで確かめた。"
    },
    {
      "id": "DET-03",
      "how": "src/core/math.js の logistic の先頭で、typeof x !== 'number' か NaN なら InvariantError('math-domain') にした（detExp・detLog と同じ扱い）。JSDoc の @throws も直した。\nmath.test.js に足したテスト: null・'5'・true・[]・undefined・{}・10n・Symbol がすべて InvariantError('math-domain') になる。型の検査を抜く変異では、このテストが落ちる。\nclamp と lerp は変えていない。指摘の外で、仕様も決めておらず、どちらも試合の計算で何度も呼ぶ。そろえるかどうかはテックリードの判断。"
    },
    {
      "id": "SPEC-02",
      "how": "DET-03 と同じ直し（logistic で数でない値を InvariantError('math-domain') にし、テストを足した）。verdict が触れていた clamp・lerp の黙った型の変換（例 lerp('1',2,0.5)='10.5'）は直していない。仕様（AC-T1b-07）が型の検査を求めているのは detExp・detLog だけで、tsconfig.core.json が strict なので core の中からは tsc で落ちる。math.js の公開関数の扱いをどうそろえるかは、テックリードに決めてほしい。"
    }
  ],
  "notFixed": [
    {
      "id": "DET-05",
      "reason": "テストを足していない。指摘も確かめ（verdict）も、採否をテックリードに任せている。修正案はグローバルの Intl.Segmenter を包んでコンストラクタの引数を記録するもので、guidelines §7.4 の「実装の内部ではなく公開の API で確かめる」と相性が悪い。今のエンジンでは書記素の区切りはロケールに依らず、出力の変わらない同値の変異なので、実害は無い。今も SEGMENTER_LOCALE を 'tr' にする変異は残る（fix\\mut\\mutrun_quick.tsv）。細目④（'ja' に固定）は、当面レビューで目で見る。テックリードがテストで確かめると決めれば、text.test.js に数行で足せる。"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check の結果（最後の編集の後に回し直したもの。ログは C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\fix\\check_fix2.log、exit=0）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 5.3 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 20.1 秒 | 合格 | TEST_TIER: quick（試合のテストは full も。試合のファイルが変わった: src/config/fight.js・src/core/hash.js・src/core/math.js・src/core/rng.js・src/core/seeds.js）。試合のテスト（test/unit/fight.*.test.js）はまだ無い。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 45.6 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定） |\n| 合計 | 71.4 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n補足:\n- カバレッジ: core の errors・hash・math・rng・seeds・text はすべて行 100・分岐 100・関数 100、core/** 全体（7 ファイル）は 100/100。\n- lint: LINT-08 は合格。LINT-11 の警告 2 件（tools/check.mjs・test/tools/check.test.js）は既知のもので、触っていない。\n- core の 7 本: quick 135/135、TEST_TIER=full 135/135。\n- 変えた 9 つの JS ファイルで、120 字を超える行は 0。\n- git status は直す前と同じ 22 行で、許されたパスだけ。",
  "filesChanged": [
    "src/core/text.js",
    "src/core/rng.js",
    "src/core/math.js",
    "tools/golden.mjs",
    "test/fixtures/golden_rng.json",
    "test/unit/math.test.js",
    "test/unit/rng.test.js",
    "test/unit/seeds.test.js",
    "test/unit/hash.test.js",
    "test/unit/text.test.js"
  ]
}
```

## 最後のテキスト

15 件を直し、1 件（DET-05）は直していません。`npm run check` は緑です（exit 0。最後の編集の後に回し直しました）。
