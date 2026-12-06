# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-ac6373b2b6f8431a2
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:28:54.832Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "AC-01",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。コピー C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC_verify/repo で perf_nfc.mjs を回すと、'a'＋（U+0301・U+0316）×n の入力で次のとおりだった。\n- n=20000: normalizeName 735.9 ms（素の NFC 748.0 ms）\n- n=50000: normalizeName 5,648.5 ms（素の NFC 5,821.6 ms）\n長さが 2.5 倍で時間が約 7.7 倍なので、二乗で伸びている。この環境ではレビュアーの「10 秒を超える」は出ず、約 5.6 秒だった。時間は ICU の NFC の並べ替えに使われていて、normalizeName 自身の上乗せはほぼ無い。空白 100 万字は 4.4 ms、'あい'×50 万は 6.2 ms だった。text.test.js:217 の 1 秒の試験は 'あい' の繰り返ししか見ていない。\n原因は仕様にある。T1_spec §2.1 ⓪ は「除く → NFC → 空白 → 切る」の順を決めていて、NFC は入力全体にかかる。④ が上限を付けているのは書記素を数える部分だけで、NFC の前で切ることは仕様に無い。結果を変えずに先に切るのは自明でない（空白をまとめると長さがいくらでも縮み、NFC でも長さが変わる）。仕様どおりに作っても直らないので specIssue とする。\n重大度は low に下げる。D3 では、正規化は入力欄から dispatch する前に 1 回だけ行う。保存データの検査（V3）は isStoredNameValid で、長さ 64 を超えれば先に落ちる。このため悪い入力を渡せるのは本人の入力欄だけで、起きるのは自分のタブが数秒固まることにとどまる。docs には maxlength の定めがまだ無い（03・04・tech の grep で 0 件）。直し方（NFC の前で長さを切るか、T8a の maxlength を前提として書くか）はテックリードが決める。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。コピー AC_verify/mutA（EXP_DEGREE 14→13）と mutB（LOG_TERMS 12→9）で、core の 7 本（math・rng・hash・seeds・text・errors・types）を回した。\n- quick: どちらも『# pass 123 / # fail 0』で exit=0\n- TEST_TIER=full: どちらも同じく exit=0\n- 対照の mutC（EXP_DEGREE 14→12）は quick で『not ok … detExp・detLog・logistic の出力のビット列は固定値と一致する』になり、exit=1\n出力が本当に変わることは AC_verify/work/cmp.mjs で数えた。\n- detExp を 13 次にすると、[−700, 700] の 20 万点のうち 374 点でビット列が変わる。[−20, 20] では 363 点。logistic も [−30, 30] で 184 点変わる。\n- detLog を 9 項にすると、対数一様の 20 万点のうち 8 点、[0.001, 1000] では 99 点変わる。\nguidelines §7.5 は「重要な分岐か係数を変えて落ちなければ『不足』」としていて、それに当たる。golden_rng.json・tools/golden.mjs・math.test.js はどれも allowedPaths の中にある。AC-T1b-02 は点の数を決めていないので、開発者がダイジェストや点を足せば直る。だから specIssue ではない。\n補足: レビュアーの根拠の「F1 の凍結」は言い過ぎ。T1_spec §2.7 の F1 の一覧に math.js は無く、03 の「以後この定義を変えることは禁止」は §3.1（rng・hash のゴールデン値）の文。それでも、detExp・logistic のビットが変われば試合や予報の結果が変わる。guidelines §6.4 は、そういう変更をゴールデン値の差分と ENGINE_VERSION で見ることを求めているので、気づかずに通る穴として medium のままにする。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。AC_verify/work/ac03_04.mjs の出力は次のとおり。\n- seedToCode(123456789)=03NQK8NZ、codeToSeed('03QNK8NZ')=125488405\n- seedToCode(32)=00000101、codeToSeed('00000011')=1\n- 1 万個のシードで値の文字の隣どうしを入れ替えると、58,157 件のうち 49,360 件（84.9%）が別の有効なシードとして通った。残りが null になるのは、先頭の文字が大きくなって uint32 を超えるときだけと見られる。\n- 1 文字の打ち違いは 496,000 件のうち通ったものが 0 件だった。\ntest/unit/seeds.test.js:148 の入れ替えの例 '00000110' は、値の文字と検査文字を入れ替えたもの。テスト名の『2 文字の入れ替え』は言い過ぎで、その指摘は正しい。\n振る舞いは 03 §3.1 の定義（8 文字目は 7 文字の値の和 mod 32。和なので順序を見ない）どおり。AC-T1b-06（不正な検査文字は null）も満たしている。原因は仕様の定義にあり、開発者は直せないので specIssue とする。\nseeds は T1_spec §2.7 の F1 の一覧に入っているので、検査文字を変えるかどうかは凍結の前にテックリードが決める必要がある。テスト名の直しは開発者の側の小さな作業で、その決定の後に行う。"
    },
    {
      "id": "AC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。AC_verify/work/ac03_04.mjs の出力は『U+061C kept: true isStoredNameValid: true Bidi_Control: true』。同じ Node で /\\p{Bidi_Control}/u に当たる文字を全部数えると『61c 200e 200f 202a 202b 202c 202d 202e 2066 2067 2068 2069』だった。src/core/text.js の REMOVED_CHARS（19 行目）と STORED_FORBIDDEN（25 行目）が抜かしているのは U+061C だけ。比較として、U+200F は除かれる（『U+200F kept: false』）。\n実装は guidelines §4.3 D3 の一覧（U+202A〜202E、U+2066〜2069、U+200E・200F）と T1_spec §2.1 のとおりで、原因は仕様の一覧の抜け。D3 と V3 の一覧を直すのはテックリード。"
    },
    {
      "id": "AC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。03 の 340〜653 行の js ブロックから空の行と末尾の空白を除いて 302 行を取り出し、src/core/types.js と diff した。違いは、types.js の頭の注釈・節の区切りのコメント・末尾の『export {};』を足したことだけで、typedef の本体は 1 字も違わない。FighterRuntime（03 583 行『MatchState 内部（エンジン所有。UI は読まない）』）も MatchState（599 行）も写してある。\nAC-T1b-01 と §2.1 の前半の『F1 分＝03 §2.1〜§2.3 の typedef を写す』に従えば、この実装が正しい。一方、§2.1 の括弧書き『モジュールの中だけで使う型〔例 MatchState の内部〕は各モジュールに置く』は、03 で『MatchState 内部』と注記された FighterRuntime を指すとも読める。読み違いと言い切れない文言の曖昧さで、開発者も質問に挙げている。\nF1 の後は types.js がテックリードの承認制になる。T2a で MatchState を変えるたびに承認が要るかどうかに関わるので、凍結の前にテックリードが文言を決める必要がある（specIssue）。何かが壊れているわけではないので low とする。"
    },
    {
      "id": "AC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "事実は確かめられた。コピー AC_verify/repo で E2E_PORT=5215 npm run check を回すと exit=0 で、4 つの段すべて合格だった。そのときの coverage/summary.md の参考の表で、src/config の 9 ファイルはどれも『0（import なし）』だった。\ntest/unit・test/tools・test/e2e で golden.mjs を参照するテストのコードは無い。test/tools/gate.test.js の 'src/config/fight.js' は、変わったファイルを判定するための文字列で、import ではない。なお、レビュアーの再現手順 1（grep -rn golden.mjs test/ で何も出ない）は、文字どおりには再現しない。test/fixtures/golden_rng.json の _about の行が当たるため。\n手でも動きを確かめた（コピー AC_verify/gold1）。\n- 引数なしでも --rng でも、sha256 は ad756507…b0f7 で変わらない。\n- --fight と rng（-- なし）は『知らない引数』で exit 2。\n- config の 9 ファイルは、どれも大文字の名前 1 つを export し、Object.freeze({}) と持ち主のコメントを持つ。\n原因はタスクの範囲にある。impl_T1b.json の allowedPaths にも T1_spec §2.1 にも、test/tools/golden.test.js と test/unit/config.test.js は入っていない。開発者は足せないので specIssue とし、次のタスクに回すかどうかをテックリードが決める。重大度は low のまま。"
    }
  ]
}
```

## 最後のテキスト

Meanwhile, I'll look at the reviewer's scripts and relevant docs.
