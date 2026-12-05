# verify:DET（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a88de42715186d53c
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:31:28.017Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "DET-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。コピー（DET_verify/m01a・m01b・m01c）で math.js を 3 通りに変えた。どれも TEST_TIER=full の T1b の 7 ファイルで tests 123 / pass 123 / fail 0。自分で測った値（シード 0xabcdef01、各 10 万点）で、元の実装と出力のビット列が違った点の数は次のとおり。EXP_DEGREE を 13 にすると、detExp の [−700,700] で 186 点、logistic の [−40,40] で 92 点（[−10,10] で 85 点）。Horner を p = 1 + (r / n) * p に書き換えると 54 点と 25 点。EXP_DEGREE を 16 にすると 1 点と 2 点（ビットはほとんど変わらないので、指摘の『同様に』はテストが緑のままという意味でだけ当たる）。ゴールデン値の detExp 16 点・logistic 9 点では、3 通りとも 0 点。detLog は 0 点。差は 1 ulp ほど（相対で約 1.8e−16）なので、相対誤差 1e−13 の精度のテストでは原理的に拾えない。ビットの変化を捕まえるのはゴールデン値だけである。そのゴールデン値も変わらないので、guidelines §6.4 の『レビューでゴールデン値の差分を見る』も働かない。ENGINE_VERSION の上げ忘れや、リプレイのハッシュの不一致につながる。§7.5 の壊し試験の『係数を変えて落ちなければ不足』に当たるので、medium は妥当。直す先は tools/golden.mjs・golden_rng.json・math.test.js で、どれも allowedPaths の中なので specIssue ではない。"
    },
    {
      "id": "DET-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。コピー（DET_verify/m02）で fixture の rng.int・rng.weighted・logistic・deriveSeed・seedToCode・fnv1a32・fmix32・hashBytes・dailySeed を空の配列にしても、hash・rng・seeds・math の 4 ファイルは tests 80 / pass 80 / fail 0 だった。rng.test.js のテストは、名前で『幅 2^32・安全な整数の下端・重み 0 を含む』とうたっている。しかし、その組が fixture にあるかは確かめていない。一方で、手計算のテストと公開値で実装そのものはおおむね押さえてあり、fixture は golden.mjs が作るので、空になる経路は狭い。そのため low が妥当。直す先は allowedPaths の中のテスト。"
    },
    {
      "id": "DET-03",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた（読むだけ）。logistic(null)=0.5、logistic('5')=0.9933071490757153、logistic(true)=0.7310585786300049、logistic([])=0.5 で、どれも投げなかった。undefined と {} は InvariantError('math-domain') を投げた。BigInt と Symbol は TypeError を投げた（InvariantError ではない）。detExp・detLog は typeof で数でない値を拒むので、扱いがそろっていない。guidelines §5.6 は『型の食い違い』をプログラムの誤りとしている。決定性は壊れない（ToNumber は仕様で決まっている）ことは指摘者も認めているが、これは refuted の理由ではなく、low にとどめる理由になる。直す先は src/core/math.js で、allowedPaths の中。"
    },
    {
      "id": "DET-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた（読むだけ）。createRng(1).int(Symbol(),1) と int(1,Symbol()) は、どちらも TypeError『Cannot convert a Symbol value to a string』を投げた。toString を持つオブジェクトを渡すと、誤りの文を作る途中でその toString が走った（ログで確かめた）。AC-T1b-05 は『安全な整数でない境界 → InvariantError』としているので、端のケースでこれに違反している。誤りを投げた後も getState() は 1 のままで、乱数を引く前に投げているので、列はずれない。引数が Symbol になるのは、コードの誤りか型の検査を外したときだけなので、low が妥当。直す先は src/core/rng.js の checkIntRange で、allowedPaths の中。"
    },
    {
      "id": "DET-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。コピーで SEGMENTER_LOCALE を 'tr' にしたもの（DET_verify/m05a、full）と undefined にしたもの（m05b）は、どちらも text.test.js が tests 32 / pass 32 / fail 0 だった。この PC の既定のロケールは ja-JP で、テストの側の基準も 'ja' を直書きしている。細目④がロケールの固定を決めていることは、指摘のとおり。ただし、書記素の区切りは今のエンジンでは事実上ロケールに依らない。この変異は出力の変わらない同値の変異で、実害は無い。これは refuted の理由ではなく、low にとどめる理由である。修正案（グローバルの Intl.Segmenter を包んで引数を記録する）は、guidelines §7.4 の『実装の内部ではなく公開の API で確かめる』と相性が悪い。目で見るレビューで済ませるかどうかを含め、採否はテックリードに任せる。テストは allowedPaths の中（test/unit/text.test.js）なので specIssue ではない。"
    },
    {
      "id": "DET-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた（読むだけ）。createRng(undefined).getState()=0、createRng('abc').getState()=0。createRng(NaN) は createRng(0) と同じ列になる。deriveSeed(undefined|1.5|'7', 'fight', 1) は、それぞれ (0|1|7, 'fight', 1) と同じ値になる（6 つとも true）。実装は 03 §3.1 の字面どおり（createRng の `let a = seed >>> 0`、deriveSeed の `hash32(worldSeed >>> 0, …)`）。既存のテストと fixture の −1・4294967301 も、この定義を前提にしている。開発者が仕様どおりに作っても直らず、F1 の凍結の前にテックリードが決める事柄なので specIssue。指摘の『壊れたセーブで種 0 の世界になる』筋は、guidelines §4.4 V3 のスキーマの検証（型・整数・値域）がセーブの読み込みで先に止める。残るのは、コードの誤りで undefined が渡る場合だけで、その多くは tsc の @ts-check でも捕まる。そのため low が妥当。今のままにするなら、03 に『型の検査は呼ぶ側（V3）が行う』と書き足すだけで足りる。"
    },
    {
      "id": "DET-07",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。test/tools/ に golden の名前のテストは無い（build・check・coverage・budget・gate・icon・serve・mainEntry にはある）。性質は手で確かめ、問題は無かった。コピーで node tools/golden.mjs と --rng を続けて回すと、どちらも sha256 は ad756507…b0f7 で、元の fixture と同じ。CR は 0 で、末尾は LF。JSON.parse で読める。--fight は『知らない引数』で終了コード 2 になる。test/tools/golden.test.js は、T1_spec §2.1 の『作るもの』にも、T1b の args の allowedPaths にも無い。開発者は仕様の範囲では足せないので specIssue。指摘のとおり、T2a（--fight を足すタスク）の範囲に入れるかどうかはテックリードの判断になる。いまの出力は正しいので low が妥当。"
    }
  ]
}
```

## 最後のテキスト

Now reproducing DET-02 with a separate copy.
