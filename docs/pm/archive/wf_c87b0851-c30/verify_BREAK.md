# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a2a189df11422efd7
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:49:53.647Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "BREAK-01",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（BREAK_verify/perf.mjs。入力は 'x'＋(U+0301 U+0316)×n）。normalizeName と、その中の NFC は次のとおり。\n- 2,001 単位: 40 ms（NFC 4 ms）\n- 8,001 単位: 102 ms（63 ms）\n- 32,001 単位: 1,005 ms（933 ms）\n- 64,001 単位: 3,807 ms（4,542 ms）\n長さを 2 倍にすると約 4 倍で、2 乗の時間。比べると、同じ ccc の U+0332×100 万は 66 ms、'あい'×50 万は 63 ms で速い。\n遅いのは String.prototype.normalize('NFC') の並べ替え。\n確かめられなかった点: 「Segmenter も全体を読む（32k で 1,138 ms）」は再現しない。最初の書記素を取るのは 1 ms で、normalizeName の時間はほぼ NFC の時間と同じだった。\n仕様の穴とした理由: T1_spec §2.1 細目 ⓪ は順序を「除く → NFC → 空白 → 切る」と決めている。入力の全体に NFC をかけるのは、この順序の帰結。NFC の前に長さを切ると、空白の並び（'a'＋空白 100 万＋'b' → 'a b'）や除く文字の扱いで出力が変わる。開発者が仕様どおりに作ったままでは直せず、入力の上限（T8a の maxlength か、normalizeName の前で切る値とその読み方）はテックリードが決める。\n重大度を low に下げた理由: guidelines §4.3 D3 では、normalizeName を通すのは画面から入れたときの 1 回だけ。読み込むセーブは isStoredNameValid（UTF-16 で 64 以下を先に見る）を通るので、他人のデータがここを通る経路は無い。数万字の作った列を自分で貼り付けたときに、自分の画面が止まるだけ。\n補足: where の行番号はずれている（text.js は 72 行。該当は 40 行）。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。text.js 55 行の break を 2 つに分けた変異で、T1b の 7 本は quick 123/123・full 123/123 が合格した。\n- 書き換え後: `if (count === MAX_GRAPHEMES) break;` と `if (超過) continue;`\n元と変異で出力が違う入力（probe_text.mjs）:\n- g65＋'ab': 元 ''、変異 'ab'\n- family×6＋'a': 元 family×5、変異 family×5＋'a'\n今あるテストでは見分けられない。`ab${g65}` は超える書記素が末尾にあり、family×6 は後ろに続く書記素が無いので、どちらの実装でも同じ出力になる。\nT1_spec §2.1 細目 ③（その書記素の前で止める）は明文の規則で、テックリードの壊し試験の一覧にも挙がっている。guidelines §7.5 では、抜き取りの壊し試験で落ちなければ「不足」。text.test.js に 2 つの assert を足せば直る（開発者の担当の範囲）ので、medium のままとする。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。S10〜S13 の 4 つの変異は、どれも T1b の 7 本で 123/123 が合格した（mut.mjs）。\n- S10: DECODE に U:27 を足す\n- S11: decodeChar で toUpperCase してから引く\n- S12: 長さを見る前にハイフンを除く\n- S13: 長さを見る前に trim する\n同じ変異ではないことも確かめた（probe_seeds.mjs）。元はどの入力も null で、変異は次の値を返す。\n- '000000UV': S10 が 27\n- '000000ı1': S11 が 1\n- '000000ſS': S11 が 25\n- '0000-0000': S12 が 0\n- ' 00000000' と '00000000 ': S13 が 0\nテストの入力が見分けられない理由は、指摘のとおり。'0000000U'・'0000000ı'・'0000000ſ' は検査文字の位置にあり、どう読まれても検査文字が合わずに null になる。'0000-000'・' 0000000' は、除くと 7 文字になって null になる。\n実装（seeds.js 116 行の表を引く形）は正しい。足りないのはテストの側。AC-T1b-06 の「不正な文字は null」が、文字を拒む分岐とは別の理由で通ってしまっている。guidelines §7.5 では「不足」に当たり、seeds.test.js に足せば直るので medium のままとする。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。rng.js 23 行の `let a = seed >>> 0;` を `let a = seed;` にした変異で、rng.test.js は quick・full とも 20/20、T1b の 7 本でも 123/123 が合格した。\n元と変異で違う結果（probe_rng.mjs）:\n- createRng(-1).getState(): 元 4294967295、変異 −1\n- rngFromState(その値): 元は通り、変異は InvariantError rng-state を投げる\n- createRng(NaN).next(): 元 0.2664…（seed 0 と同じ）、変異 0\nテスト「createRng は seed を >>> 0 で uint32 にする」は next() の列しか比べない。next() の中で `(a+STEP)>>>0` にするので、整数の seed では列が変わらず、名前どおりの確かめになっていない。\n03 §3.1 は createRng の定義に `let a = seed >>> 0;` と書き、「以後この定義を変えることは禁止」としている（F1 で凍結）。テックリードの壊し試験の一覧にも「>>> 0 の抜け」がある。\n今の呼ぶ側（deriveSeed・codeToSeed・dailySeed）は uint32 しか渡さないので、実害が出る条件は狭い。それでも凍結する定義のテストの穴で、assert を 3 つ足せば直るので medium のままとする。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "空にする側と行を消す側は再現した（BREAK_verify/tamper.mjs で、1 つずつ書き換えて T1b の 7 本を回した）。\n- 節を [] にしても合格したのは 9 つ: deriveSeed・dailySeed・fnv1a32・fmix32・hashBytes・rng.int・rng.weighted・logistic・seedToCode\n- 落ちたのは 5 つ: hash32・checksum32・rng.first5・detExp・detLog\n- 行を消しても合格したもの: rng.int の幅 2^32 の行、rng.weighted の重み 0 を含む行、checksum32 の ASCII の行\n確かめていない点: 「1 桁変えると全部落ちる」側は回していない。\n重大度を low に下げた理由:\n- 今の fixture は AC-T1b-02 の中身をそろえている。\n- 空になった節の多くには、手で書いた別のテストがある: hashBytes と fmix32 の公開値、deriveSeed(1,'fight',1)=0x68035f28、seedToCode の手計算、int の手計算、weighted の境界。\n- 節が落ちるのは、golden.mjs で作り直すときの事故に限る。guidelines §6.4 は、レビューでゴールデン値の差分を必ず見ることにしている。\nそれでも、空の配列でループが空回りするのは本当で、節ごとの件数と必須の行を確かめるのは開発者の担当のテストで直せる。"
    },
    {
      "id": "BREAK-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。コピーで次の変異を入れ、`npm run check -- --skip=e2e` がすべて exit 0（合格）だった。\n- fight.js: `export const FIGHTS = {};`\n- budget.js: `export let BUDGET = { x: 1 };`\n- golden.mjs: FIXTURES_DIR を test/ に変え、parseGoldenArgs を常に [] にした\n- serializeGolden を CRLF・末尾の改行なしにしたもの（mut_crlf2.mjs で入れ、git diff と CRLF の出力を確かめてから回した）\nテストも gate も、9 つの config と golden.mjs を import していない（grep で確かめた）。\n今の golden.mjs は正しく動く。コピーで作り直すと、リポジトリの fixture と同じバイト列（sha256 ad7565…b0f7）になった。--fight と 'rng' は exit 2。\n仕様の穴とした理由: impl_T1b.json の allowedPaths に test/unit/config.*.test.js も test/tools/golden.test.js も無く、T1b の AC にもこれらのテストが無い。開発者は仕様どおりに作っても足せない。テックリードがテストの置き場を決める。\n重大度を low に下げた理由:\n- config の export の名前を間違えても、持ち主のタスクが最初に import したときに、ESM の import の誤りと tsc ですぐに分かる。\n- golden.mjs の誤りは、作り直したときの fixture の差分に出る（guidelines §6.4 のレビュー）。"
    },
    {
      "id": "BREAK-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。rng.js 85 行の `if (v > 0) last = i;` を `last = i;` にした変異で、rng.test.js は quick・full とも合格し、T1b の 7 本でも 123/123 が合格した。\nrngFromState(394144346).weighted([MIN_VALUE, MIN_VALUE, 0]) は、元が 1、変異が 2（重み 0 の添字）になった（probe_rng.mjs）。今のテストの [MIN, 0, MIN] は最後の重みが正なので、見分けられない。\n差が出るのは、重みの合計が非正規化数で、x が合計に丸められるときだけ。low が妥当で、1 行足せば直る。"
    },
    {
      "id": "BREAK-08",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。types.js 311 行の ` * @property {number} koLossP` を ` * @property {string} koLossPct` に変えても、次がすべて緑だった。\n- node tools/check.mjs: exit 0\n- tsc -p tsconfig.core.json: 0\n- tsc -p tsconfig.node.json: 0\n- types.test.js: 4/4\n代表の値で使っていない typedef は、03 からずれても機械では分からない。\nただし、今の時点で AC-T1b-01 は満たしている（不一致は指摘されていない）。T1_spec §2.7 は、F1 の後の types.js をテックリードの承認制にしていて、機械で照合することは求めていない。\n仕様の穴とした理由: 直し方（03 のコードブロックとの行ごとの照合、ハッシュの固定）は道具か承認の手順の決めごとで、テックリードが決める。\n重大度: 今のずれは無く、将来のずれを防ぐ網の提案なので low。"
    },
    {
      "id": "BREAK-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。コピーの seeds.js の末尾に 1 行ずつ足し、node tools/check.mjs の exit code で見た。\n- 次の 5 つは exit 0（LINT-08 が拾わない）: `const { exp } = Math; exp(x)`、`Math?.exp(x)`、`s.normalize?.('NFC')`、`String.prototype.normalize.call(s,'NFC')`、`Intl?.Collator`\n- 比べるために足した `Math.exp(x)` は exit 1 だった。\n7 つのうち `new Date` と `Math['random']()` は既知で、回していない。T1b の src/core・src/config に、上の形は無い（grep で 0 件）。\n仕様の穴とした理由: PURE_FORBIDDEN は tools/check.mjs（T1a の持ち物）にあり、T1b の allowedPaths の外。道具を直すかどうかはテックリードが決める（T1a-3 か次の道具のタスク）。\n修正案の注意: 案の `=\\s*Math\\b`・`=\\s*Date\\b` は、今のコードの `h = Math.imul(...)`（hash.js 33・34 行など）や `rest = Math.floor(...)`（seeds.js 85 行）に当たって誤検知になる。分割代入と別名だけに絞った形にする必要がある。"
    },
    {
      "id": "BREAK-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。3 つの変異は、どれも T1b の 7 本で 123/123 が合格した（mut.mjs。detLog の変異は math.test.js を full でも回して合格）。\n- H11: hash.js 34 行の `>>> 0` を抜く\n- M18: math.js 21 行の LOG_TERMS を 12 から 9 にする\n- M22: math.js 57 行の lerp を `a*(1-t)+b*t` にする\nビットの差（probe_bits.mjs）:\n- fnv1a32('b'): 元 2636922751、変異 −1658044545\n- fnv1a32('ab'): 元 81977b96、変異 −7e68846a\n- lerp(0.1, 0.7, 0.3): 元 0.28、変異 0.27999999999999997\n- detLog(6.763674423870825e-7): 最下位の桁が変わる\n仕様との関係:\n- fnv1a32 の 2 つの `>>> 0` は、03 §3.1 に定義として書いてある（凍結）。\n- lerp の式と detLog の項数は、03 では決めていない。それでもビット列は V8 と JSC の一致やリプレイに効く。\nhash32・checksum32 は外で uint32 に直すので、実害は fnv1a32 を直接使ったときと、ビットの回帰を見逃すことに限る。low が妥当で、開発者が固定値を足せば直る。"
    },
    {
      "id": "BREAK-11",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。codeToSeed('00000101') は 32、codeToSeed('00001001') は 1024 で、どちらも通る。\n2 万個の seed で、隣り合う値の文字を入れ替えた 116,259 件のうち 98,758 件がほかの有効なシードとして読めた。通らなかった分は、uint32 を超えたもの。\n検査文字を「7 文字の値の和 mod 32」とするのは 03 §3.1（972 行）の定義で、実装はそのとおり。和なので、値の文字どうしの入れ替えは原理的に見つけられない。\n仕様の穴とした理由: 検査の方式を変えるのは、F1 の前にテックリードが決めること。\n開発者が直せる部分: テストの名前「2 文字の入れ替え」は、実際には値の文字と検査文字の入れ替え（'00000110'）しか見ていない。名前を「検査文字との入れ替え」に直すことは、開発者がテストの中でできる。\n重大度: 打ち間違えたときに、別の世界に黙って入るだけで、壊れはしないので low。"
    }
  ]
}
```

## 最後のテキスト

Now the BREAK-03 non-equivalence probe.
