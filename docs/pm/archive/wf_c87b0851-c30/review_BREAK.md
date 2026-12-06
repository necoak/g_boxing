# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a3de0ea55675b540a
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:35:00.294Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "medium",
      "title": "normalizeName は結合文字の長い列（Zalgo の形）で 2 乗の時間がかかる。100 万字の時間のテストは 'あい' だけなので見えない",
      "where": "src/core/text.js 299 行（s.replace(REMOVED_CHARS, '').normalize('NFC')）、test/unit/text.test.js 217〜224 行、T1_spec §2.1 細目 ④（巨大な入力で遅くならないように）",
      "evidence": "perf_one.mjs で 'x'＋(U+0301 U+0316)×n を測った。U+0301 は ccc 230、U+0316 は ccc 220 で、NFC が並べ替える。\n- 2,001 単位: normalizeName 32 ms（NFC だけで 3 ms）\n- 8,001 単位: 68 ms（40 ms）\n- 32,001 単位: 832 ms（627 ms）\n- 64,001 単位: 2,815 ms（2,145 ms）\n- 128,001 単位: 10,282 ms（10,680 ms）\n長さを 2 倍にすると時間は約 4 倍になる。この率だと 100 万単位で約 10 分かかる。\n比べると、同じ ccc の U+0332×100 万は 54 ms、'あい'×50 万は 42 ms で速い。遅いのは String.prototype.normalize('NFC') の並べ替えで、書記素を 16 個で止めても効かない。最初の書記素が入力の全体になるので、Segmenter も全体を読む（32k で 1,138 ms）。\ndocs/ に入力欄の maxlength の決めは無い（grep で 0 件）。",
      "repro": "1) 担当外は変えない。コピーの中だけで行う。\n2) cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\BREAK\n3) 次を順に回す:\n   node --no-warnings perf_one.mjs alt 4000\n   node --no-warnings perf_one.mjs alt 16000\n   node --no-warnings perf_one.mjs alt 32000\n   node --no-warnings perf_one.mjs alt 64000\n4) 比べるために次も回す: node --no-warnings perf_one.mjs ai 500000 と node --no-warnings perf_one.mjs same 1000000\nperf_one.mjs は ./probe1/src/core/text.js（C:\\dev\\g_boxing\\src の写し）を読む。alt の入力は 'x' + String.fromCodePoint(0x301, 0x316).repeat(n)。",
      "suggestion": "仕様の直し（テックリード）: 入力の長さの上限を決める。案は 2 つで、どちらでもよい。\n- 入力欄の maxlength（T8a）\n- normalizeName が NFC の前に UTF-16 の長さを切る値（例 1,024）。この案では、切ると出力が変わる場合（長い空白の並びなど）の読み方も決める。\nそのうえで text.test.js に、長い結合文字の列（ccc が混ざったもの、例 'x'＋(U+0301 U+0316)×50,000）の時間のテストを足す。"
    },
    {
      "id": "BREAK-02",
      "severity": "medium",
      "title": "「1 つの書記素が UTF-16 で 64 を超えたら、その前で止める」が機能として確かめられていない（止めずに後ろの短い書記素を拾う変異が quick でも full でも生き残る）",
      "where": "src/core/text.js 314 行（truncateGraphemes の break）、test/unit/text.test.js 186〜198 行、T1_spec §2.1 細目 ③",
      "evidence": "変異 T13b（UTF-16 の超過だけ continue にした）は、7 本のユニットテストで quick 123/123、full 123/123 がすべて合格した（mut_run2_quick.tsv・mut_run2_full.tsv）。\n元の実装と変異で出力が違う入力:\n- 'x'＋U+0332×64＋'ab': 元は ''、変異は 'ab'\n- 家族の絵文字×6＋'a': 元は ×5、変異は ×5＋'a'\nどちらの形もテストに無い。テストにあるのは `ab${g65}` だけで、超える書記素が末尾にある。\n性質テストは、この変異でも上限・NFC・冪等がすべて保たれるので落ちない。自前の差分の突き合わせ（fuzz_T13b.mjs）は 50,000 件中 1,096 件で検出した。\nif の全体を continue にした変異 T13 も、落ちたのは「100 万字の入力でも 1 秒以内」の時間のテストだけだった。この機械で Segmenter が全体を読むと 1,566 ms で、速い機械では通りうる。",
      "repro": "1) BREAK\\repo（C:\\dev\\g_boxing のコピー、npm ci 済み）の src/core/text.js で、次の 1 行を置き換える。\n   置き換える行: `if (count === MAX_GRAPHEMES || out.length + segment.length > MAX_UTF16_LENGTH) break;`\n   新しい 2 行: `if (count === MAX_GRAPHEMES) break;` と `if (out.length + segment.length > MAX_UTF16_LENGTH) continue;`\n2) `node --test test/unit/text.test.js` → 全部合格する。TEST_TIER=full でも同じ。\n3) 比べるときは BREAK で `node --no-warnings diffprobe.mjs` を回す（T13b の行。probe_mut/T13b は mkmut.mjs で作る）。\n4) 元に戻す。",
      "suggestion": "text.test.js の「1 つの書記素が UTF-16 で 64 なら…」に次の 2 つを足す。\n- normalizeName(`${g65}ab`) === ''\n- normalizeName(family.repeat(6) + 'a') === family.repeat(5)\nこの規則を時間のテストに頼らずに確かめられる。"
    },
    {
      "id": "BREAK-03",
      "severity": "medium",
      "title": "codeToSeed の「受けない文字は null」のテストは、受けてしまう実装を見分けられない（U・ı/ſ の toUpperCase・ハイフンを除く・trim の 4 変異が生き残る）",
      "where": "test/unit/seeds.test.js 157〜160 行（受けない文字）、AC-T1b-06",
      "evidence": "変異 S10〜S13 は quick でも full でも 123/123 が合格した。\n- S10: 'U' を 27 として受ける\n- S11: decodeChar で ch.toUpperCase() してから引く\n- S12: 長さを見る前にハイフンを除く\n- S13: 長さを見る前に trim する\nテストの入力に問題がある。\n- '0000000U'・'0000000ı'・'0000000ſ' は、どれも検査文字の位置にある。値の和が 0 なので、0 以外に読まれれば検査文字の不一致で null になってしまう。\n- '0000-000' と ' 0000000' は、除くと 7 文字になって null になる。\n元の実装と変異で結果が違う入力（diffprobe.mjs）:\n- '000000UV': 元 null／S10 は 27\n- '000000ı1': 元 null／S11 は 1\n- '000000ſS': 元 null／S11 は 25\n- '0000-0000': 元 null／S12 は 0\n- ' 00000000' と '00000000 ': 元 null／S13 は 0\n今の実装は正しい（DECODE の表を引くだけ）。穴があるのはテストの側。",
      "repro": "BREAK\\repo の src/core/seeds.js で、次の 1 行を置き換える。\n- 置き換える行: `return Object.hasOwn(DECODE, ch) ? DECODE[ch] : null;`\n- 新しい行: `const u = ch.toUpperCase(); return Object.hasOwn(DECODE, u) ? DECODE[u] : null;`\n`node --test test/unit/seeds.test.js` → 全部合格する。\nほかの 3 つの変異:\n- S12: 先頭の検査を `if (typeof code !== 'string') return null; code = code.replace(/-/g, ''); if (code.length !== CODE_LENGTH) return null;` にする → 合格する\n- S13: 同じ形で `code = code.trim();` にする → 合格する\n- S10: DECODE に `U: 27,` を足す → 合格する\nmutations2.mjs と mut.mjs で、まとめて再現できる。",
      "suggestion": "受けない文字は、値の位置に置き、検査文字を合わせたコードで確かめる。\n- '000000UV'\n- '000000ı1'\n- '000000ſS'\n- '0000-0000'（9 文字）\n- ' 00000000'\n- '00000000 '\nどれも null を期待する。"
    },
    {
      "id": "BREAK-04",
      "severity": "medium",
      "title": "createRng の `seed >>> 0`（03 §3.1 の定義）を抜いても落ちない。抜くと createRng(-1).getState() が −1 になり、rngFromState で再開できなくなる",
      "where": "src/core/rng.js 153 行（let a = seed >>> 0;）、test/unit/rng.test.js 97〜106 行",
      "evidence": "変異 R27（`let a = seed;`）は quick でも full でも 123/123 が合格した。\nテスト「createRng は seed を >>> 0 で uint32 にする」は next() の列だけを比べている。next() は内部で `(a + STEP) >>> 0` にするので、整数の seed では列が変わらない。\n元の実装と変異で結果が違う入力（diffprobe.mjs）:\n- createRng(-1).getState(): 元 4294967295／変異 −1\n- rngFromState(createRng(-1).getState()): 元 ok／変異 InvariantError rng-state\n- createRng(NaN).next(): 元 0.26642920868471265（seed 0 と同じ）／変異 0\n影響: 引く前の状態をセーブすると、再開のときに投げる。",
      "repro": "BREAK\\repo の src/core/rng.js で、`let a = seed >>> 0;` を `let a = seed;` に置き換える。\n`node --test test/unit/rng.test.js` → 全部合格する（TEST_TIER=full でも同じ）。\n比べるときは BREAK で `node --no-warnings diffprobe.mjs` を回し、R27 の 3 行を見る。",
      "suggestion": "rng.test.js の「>>> 0」のテストに、引く前の状態を確かめる 3 つを足す。\n- createRng(-1).getState() === 0xffffffff\n- createRng(2 ** 32 + 1).getState() === 1\n- createRng(1.5).getState() === 1"
    },
    {
      "id": "BREAK-05",
      "severity": "medium",
      "title": "ゴールデン値のファイルの節を空にしたり、AC-T1b-02 が挙げる行を消したりしても、テストが通る（中身を 1 つずつ見るループが空回りする）",
      "where": "test/fixtures/golden_rng.json と、hash・rng・seeds・math の『ゴールデン値』の describe。AC-T1b-02",
      "evidence": "tamper.mjs で 1 か所ずつ書き換えた（結果は tamper.tsv）。\n値を 1 桁変えたものは、14 節すべてで落ちた。\n空の配列にしても通った節は 9 つ:\n- deriveSeed、dailySeed、fnv1a32、fmix32、hashBytes\n- rng.int、rng.weighted、logistic、seedToCode\n行を消しても通ったものは 3 つ:\n- checksum32 の ASCII のベクトル（'a'・'ringline 0.1.0'）。AC は ASCII を必須にしている\n- rng.int の幅 2^32 の行\n- rng.weighted の重み 0 を含む行\n件数や必須の行を確かめているのは、hash32（4 種と STREAMS）、checksum32（空・1 万字・日本語・サロゲートペア）、detExp・detLog の境界、first5 の seed の並びだけ。\nT2a が golden.mjs に --fight を足すときに節を落としても、検出できない。",
      "repro": "cd BREAK && node tamper.mjs && type tamper.tsv\n手で確かめるときは、BREAK\\repo\\test\\fixtures\\golden_rng.json の \"int\": [...] を [] にする。node --test test/unit/rng.test.js → 合格する。終わったら orig\\golden_rng.json で戻す。",
      "suggestion": "ゴールデン値のテストの先頭で、節ごとの最小の件数と必須の行を確かめる。\n- int: 幅 2^32・安全な整数の下端・幅 1 の行\n- weighted: 重み 0 を含む行\n- checksum32: ASCII の行\n- hashBytes: \"a\"・\"foobar\" の行\n- seedToCode: 0 と 0xFFFFFFFF\n- logistic: ±1000\nhash32 と detExp で既にやっている形にそろえる。"
    },
    {
      "id": "BREAK-06",
      "severity": "medium",
      "title": "config/ の 9 ファイル（F1 で凍結）と tools/golden.mjs の決まりに、テストも検査も無い。export の名前・凍結・LF・書く先を壊しても npm run check は緑",
      "where": "src/config/{fight,career,timing,ui,audio,storage,budget,backup,portrait}.js、tools/golden.mjs（serializeGolden・FIXTURES_DIR・parseGoldenArgs）、T1_spec §2.1 細目（config/ の雛形・tools/golden.mjs）",
      "evidence": "次を壊して `npm run check -- --skip=e2e` を回すと、exit 0（合格）だった（cfg_golden_mut.log）。\n- fight.js: `export const FIGHT = Object.freeze({});` → `export const FIGHTS = {};`\n- budget.js: → `export let BUDGET = { x: 1 };`\ngolden.mjs で次を壊しても exit 0 だった（golden_mut_check.log）。\n- serializeGolden を CRLF にし、末尾の改行も無くした\n- FIXTURES_DIR を test/ に変えた（fixtures の外に書く）\n- parseGoldenArgs が常に [] を返す（引数なしで何も書かない）\ncoverage/summary.md では、config の 9 ファイルは『参考』の表で「0（import なし）」。\n今の golden.mjs は正しく動く。probe1 で 2 回回すと、リポジトリの fixture と同じバイト列になった（sha256 ad7565…b0f7、LF、末尾に改行）。--fight と 'rng' は exit 2。\n開発者も questions で、テストを足す先のタスクを聞いている。",
      "repro": "BREAK で `node golden_mut.mjs` を回すと、repo/tools/golden.mjs が書き換わる。\nconfig の 2 つは、BREAK\\repo の src/config/fight.js と budget.js を上の形に手で書き換える。\ncd repo → npm run check -- --skip=e2e → 合格する。\n終わったら BREAK\\orig の fight.js・budget.js・golden.mjs を写して戻す。",
      "suggestion": "仕様の直し（許された道に test/unit/config.*.test.js と test/tools/golden.test.js を足す）。\n- config: 9 ファイルとも export がファイル名の大文字 1 つだけで、Object.isFrozen で、キーが 0。\n- golden.mjs:\n  - parseGoldenArgs（引数なしは ['rng']、知らない引数は RangeError）\n  - serializeGolden の LF と末尾の改行\n  - 書く先が FIXTURES_DIR の中\n  - buildRngGolden() を serializeGolden した結果が、test/fixtures/golden_rng.json と同じバイト列"
    },
    {
      "id": "BREAK-07",
      "severity": "low",
      "title": "weighted の「最後の正の重み」（if (v > 0) last = i）を確かめるテストが無い。後ろに重み 0 がある非正規化数の合計で、重み 0 を選ぶ変異が生き残る",
      "where": "src/core/rng.js 215 行、test/unit/rng.test.js 135〜139 行",
      "evidence": "変異 R19（`last = i;`）は quick でも full でも合格した。\nrngFromState(394144346).weighted([MIN_VALUE, MIN_VALUE, 0]) は、元が 1、変異が 2（重み 0 の添字）になる（diffprobe.mjs）。\nテストにあるのは [MIN, 0, MIN] で、最後が正の重みなので、last の決め方が違っても結果は同じ。\n通常の重みでは x が合計に丸められないので、差は出ない。",
      "repro": "BREAK\\repo の src/core/rng.js で、`if (v > 0) last = i;` を `last = i;` に置き換える。\n`node --test test/unit/rng.test.js` → 全部合格する。",
      "suggestion": "rng.test.js の非正規化数のテストに 1 行足す: `rngFromState(STATE_NEXT_MAX).weighted([Number.MIN_VALUE, Number.MIN_VALUE, 0]) === 1`。"
    },
    {
      "id": "BREAK-08",
      "severity": "low",
      "title": "core/types.js が 03 §2.1〜§2.3 と同じであることを、機械で守るものが無い（F1 の後の承認制のファイル）",
      "where": "src/core/types.js、test/unit/types.test.js、AC-T1b-01",
      "evidence": "今は一致している。自前の typesdiff2.mjs で、03 の ```js ブロックの空でない 302 行と、types.js の本体を比べた。差は export {} の説明の 1 行だけ。\nただし types.js で ForecastResult の ` * @property {number} koLossP` を ` * @property {string} koLossPct` に変えても、次がすべて通った。\n- check.mjs: exit 0\n- tsc -p tsconfig.core.json: 0\n- tsc -p tsconfig.node.json: 0\n- types.test: 4/4\n代表の値で使っていない typedef は、黙って 03 からずれうる。",
      "repro": "cd BREAK && node --no-warnings typesdiff2.mjs で一致を見る。\nBREAK\\repo の src/core/types.js で、上の行を置き換える。\nnode tools/check.mjs、npx tsc -p tsconfig.core.json、npx tsc -p tsconfig.node.json、node --test test/unit/types.test.js → すべて緑。\n終わったら orig\\types.js で戻す。",
      "suggestion": "道具の直し（テックリード）。案は 2 つ。\n- typesdiff2.mjs の形の検査（03 の該当の節のコードブロックと types.js の本体が行ごとに一致）を、test/tools か check の規則に足す。\n- types.js のハッシュを固定し、変えるときは承認の記録とともに更新する。"
    },
    {
      "id": "BREAK-09",
      "severity": "low",
      "title": "LINT-08 の網に、既知の 2 つ（new Date;・Math['random']()）のほかにも抜け道がある（分割代入・?.・.call）",
      "where": "tools/check.mjs 447〜464 行（PURE_FORBIDDEN）。AC-T1b-10 の前提",
      "evidence": "lintprobe.mjs で core のファイルに 1 行ずつ足し、node tools/check.mjs を回した（lintprobe.tsv）。\n次の 7 つは、どれも LINT-08 が合格のままだった:\n- `const { exp } = Math; … exp(x)`\n- `Math?.exp(x)`\n- `s.normalize?.('NFC')`（seeds.js）\n- `String.prototype.normalize.call(s, 'NFC')`（seeds.js）\n- `Intl?.Collator`\n- `new Date`\n- `Math['random']()`\n同じ所に次を足すと、どれも検出された:\n- Math.exp・**・.normalize(（seeds.js）・Intl.（math.js）\n- text.js の Math.log・Intl.NumberFormat・localeCompare\n- Math.random・Date.now・Math.asin・performance・Math.pow\nT1b のコードには、上の抜け道の形が無い（src/core・src/config を grep して 0 件）。",
      "repro": "cd BREAK && node lintprobe.mjs && type lintprobe.tsv\n各行は、BREAK\\repo の src/core/<file> の末尾に 1 行足し、node tools/check.mjs を回して、元に戻す。",
      "suggestion": "道具の直し（T1a-3 か次の道具のタスク）。PURE_FORBIDDEN に次を足す。\n- `Math\\s*\\??\\.`\n- `Intl\\s*\\??\\.`\n- `\\.\\s*normalize\\s*(\\?\\.)?\\s*[(.]`\n- `=\\s*Math\\b`（Math の分割代入・別名）\n- `=\\s*Date\\b`（Date の分割代入・別名）\nそれまでは、DET の観点の目視の項目に書いておく。"
    },
    {
      "id": "BREAK-10",
      "severity": "low",
      "title": "ビット列の固定の点が少なく、ビットが変わる変異が生き残る（fnv1a32 の uint32・detLog の項数・lerp の式）",
      "where": "src/core/hash.js 34 行、src/core/math.js 151 行（LOG_TERMS）・187 行（lerp）、test/fixtures/golden_rng.json（fnv1a32 は 3 件、detLog は 20 点）",
      "evidence": "fnv1a32（H11）: 2 バイト目の行の `>>> 0` を抜いても合格した。\n- ゴールデン値の '' は、ループを通らないので影響しない。'a'（2b24d044）と 'リング'（3de29cf4）は最上位ビットが 0。\n- 抜くと fnv1a32('b') が −1658044545 になる（元は 2636922751＝0x9d2c3f7f）。\ndetLog（M18）: LOG_TERMS を 12 から 9 にしても合格した。\n- 指数が一様な 20 万点のうち 42 点でビットが変わる（例 x=6.763674423870825e-7）。\nlerp（M22）: `a*(1−t)+b*t` にしても合格した。\n- 20 万点のうち 69,706 点で値が違う。lerp(0.1, 0.7, 0.3) は、元が 0.28、変異が 0.27999999999999997。\nINV_LN2 の最下位を変えた変異（M03）は、20 万点で 0 点の差で、同値だった（指摘しない）。",
      "repro": "BREAK\\repo の該当の行を 1 か所ずつ書き換え、`node --test test/unit/hash.test.js test/unit/math.test.js` を回す → 合格する。\n- hash.js: `h = Math.imul(h ^ (c >>> BYTE_BITS), FNV_PRIME) >>> 0;` → `>>> 0` を抜く\n- math.js: `const LOG_TERMS = 12;` → `9`\n- math.js: `return a + (b - a) * t;` → `return a * (1 - t) + b * t;`\nビットの差は、BREAK で node --no-warnings mathdiff.mjs と diffprobe.mjs を回すと見られる。",
      "suggestion": "足す固定値は 3 つ。\n- fnv1a32 に最上位ビットが立つ値: 'b' → 9d2c3f7f、'ab' → 81977b96\n- detLog の固定点: 0.5〜2 の間と 1e−7 付近を数十点（ビット列で）\n- lerp の手計算: lerp(0.1, 0.7, 0.3) === 0.28"
    },
    {
      "id": "BREAK-11",
      "severity": "low",
      "title": "シードのコードの検査文字（7 文字の値の和 mod 32）は、値の文字どうしの入れ替えを見つけられない。テストの名前「2 文字の入れ替え」は、検査文字との入れ替えしか見ていない",
      "where": "03 §3.1（seedToCode の検査文字の定義）、test/unit/seeds.test.js 145〜149 行",
      "evidence": "和なので、値の文字の順を変えても検査文字は同じになる。\n例: '00000101'（32）の前の 2 文字を入れ替えた '00001001' は 1024 として読める。どちらも 7 文字の和が 1 で、検査文字は '1'。\nテストの '00000110' は、値の文字と検査文字を入れ替えたものなので null になる。\n実装は 03 どおり（仕様の側の性質）。",
      "repro": "`node -e \"import('file:///C:/dev/g_boxing/src/core/seeds.js').then(m=>console.log(m.codeToSeed('00000101'), m.codeToSeed('00001001')))\"` → 32 1024",
      "suggestion": "仕様の直し（テックリード。F1 の前に決める）: 利用者が手で打つコードなら、入れ替えを見つける検査にする（例 重み付きの和 Σ(i+1)·d_i mod 32、または Crockford の mod 37）。今のままにするなら、テストの名前を「検査文字との入れ替え」に直す。"
    }
  ],
  "checked": [
    "壊し試験の作業場所: C:\\dev\\g_boxing を BREAK\\repo にコピーし（node_modules などは除く）、npm ci した。基準の `npm run check -- --skip=e2e` は exit 0（check_baseline.log）。core の 7 ファイルとも 100/100/100。core/** 全体も合格。LINT-11 の警告は既知の 2 件だけ。",
    "1 か所ずつ壊した 116 件の内訳（mutations1.mjs・mut_run1.tsv）:\n- 100 件は落ちた。\n- 生き残った 16 件のうち 7 件は同値か、実質的に同値だった（下の項目）。\n- 残る 9 件のうち 7 件（R19・R27・S10〜S13・M22）は、生き残りの組（mutations2.mjs）にまとめ、元の実装と違う出力になる入力を見つけた（BREAK-03・04・07・10）。H11 は mutations2.mjs で、M18 は mathdiff.mjs で同じく確かめた（BREAK-10）。\n- 生き残りの組の T13b は追加の変異で、mut_run1 の 116 件には入っていない。H11 と合わせて quick・full とも生き残った。\n- 戻したことは cmp で確かめた。",
    "テックリードの抜き取りの項目は、どれもテストが落ちた:\n- FNV の素数と初期値\n- hash32 の 2 回目の混ぜ値（1bit 変えたもの、h1 のままにしたもの）\n- 区切りの U+001F\n- fmix32 の 2 つの定数と 3 つのシフト、最後の >>> 0\n- mulberry32 の加算定数・t|1・t|61・3 つのシフト、出力と状態の >>> 0、割る数\n- int の hi を含まない形と round\n- weighted の x<=累積（先頭の重み 0。STATE_NEXT_ZERO のテストが落ちる）\n- seedToCode の検査文字（片側だけ・両側とも変えたもの）\n- Crockford の O・o・I・i・L・l をそれぞれ抜いたもの\n- detExp の ±700 の境界と EXP_LIMIT\n- detLog の 0・Infinity・√2・非正規化数・足す順・項数 7\n- 不正な引数で乱数を引く順を変えたもの",
    "不正な引数の境界は、どれもテストが落ちた:\n- int の lo>hi を >= にしたもの\n- 幅の上限を >= にしたもの（2^32 ちょうどを投げる）と、2^32+1 まで許すもの\n- lo・hi の isSafeInteger を isInteger にしたもの\n- 重みの v<0 を <=0 にしたもの\n- 合計が有限かの検査を抜いたもの\n- rngFromState の上限と、整数の検査を抜いたもの\n- seedToCode の上限、codeToSeed の長さと uint32 超えの検査\n- hash32 の 0x7F・0x1F・先頭の 1 文字だけを見るもの\n- checksum32 と hashBytes の型の検査",
    "normalizeName の壊し試験（M-5 の順序の戻しを含む）は、どれもテストが落ちた:\n- 順序を NFC → 除く に戻したもの（7 件落ちた）\n- 除く文字から Cs・Cc の C1・2069・202E・FEFF を抜いたもの\n- U+2028 と 2029 の置き換えを抜いたもの\n- 全角の空白を半角にするもの、最初の 1 文字が ASCII のときだけまとめるもの\n- 書記素の上限 16 と 17、UTF-16 の 63・64\n- trimEnd を抜いたもの\n- NFKC にしたもの、除く文字を空白に置き換えるもの\n- STORED_FORBIDDEN の Cc を抜く・Cs を足す・g フラグを付けたもの\n- typeof を抜いたもの、長さの <= を < にしたもの",
    "同値として扱った生き残り（元の実装と違う出力の入力が無いか、実害が無い）:\n- H17: hashBytes の途中の >>> 0\n- R18: Infinity の重みも、合計の検査で同じ code で投げる\n- R22: pickWeighted のループを <= last にしたもの\n- R28: 空の配列も、合計 0 で同じ code\n- M15: 非正規化数の境界を <= にしたもの\n- M23: clamp の min と max の順\n- M21: logistic の上端を 699 にしたもの\n- M03: INV_LN2 の最下位（20 万点で差 0）\n- T10: trim を trimStart にしたもの（後ろは trimEnd が除く）\n- T15: ロケールを en にしたもの\n- T26: 空白の処理を NFC の前にしたもの\n- S20: dailySeed の先頭 0 の日付（現実の日付では同じ）",
    "外の基準との独立の突き合わせ（anchor.mjs。開発者の xcheck.mjs は見ず、03 §3.1 から BigInt で書いた）:\n- hash32(1,'fight',1) = 68035f28\n- FNV-1a の 'a' = e40c292c、'foobar' = bf9cf968\n- fmix32(1) = 514e28b7\n- mulberry32(1) の最初の値 = 2693262067\n- 実装との食い違いは 0。数えた範囲は mulberry32 の 5 シード×2,000 値、hash32 の 2,000 組、checksum32 の 5 件。",
    "normalizeName の独立の差分ファズ（fuzz.mjs、自前のシード 0x0bad5eed）:\n- 30 万件で、D3 の手順をコードポイントの範囲で書き直した参照との差 0。冪等・NFC・64 単位・16 書記素・isStoredNameValid の崩れも 0。\n- 入力の部品: Prepend、SpacingMark、ハングルの字母、国旗、ZWJ、タグ、NFC で伸びる文字、単独の分解、孤立したサロゲート、全空白、長い 1 書記素\n- このファズは T01（順序の戻し）を 5 万件中 4,213 件、T13b を 1,096 件で検出した（検出力の確認）",
    "ゴールデン値のファイルの各節で 1 桁を変えたものは、14 節すべてでテストが落ちた（tamper.tsv）。first5 を 4 値にしたもの、hash32 の STREAMS の行を消したもの、hash32 と checksum32 と first5 と detExp と detLog を空にしたものも落ちた。",
    "tools/golden.mjs の動き（probe1 のコピーで確かめた）:\n- 引数なしで書いた fixture は、リポジトリの fixture と同じバイト列（sha256 ad756507…b0f7）\n- LF で、末尾に改行があり、CR は 0\n- --fight・'rng'・--__proto__ は exit 2\n- --rng --rng は合格",
    "カバレッジの判定（AC-T1b-09。npm run check -- --skip=e2e の ② で確かめた）:\n- errors.js に呼ばれない export を足す → 不合格（行 96.8・関数 80.0）\n- errors.js に通らない分岐を足す → 不合格（分岐 83.3）\n- types.test.js の import を外す → core/** 全体が不合格（「テストが import していないファイル: src/core/types.js」）\n- CORE_BASE の errors.js を戻す → test/tools/coverage.test.js が落ちて ② が不合格",
    "LINT-08（AC-T1b-10）は次を検出した:\n- Math.exp・**・Math.asin・Math.pow・Math.random・Date.now・performance\n- seeds.js の .normalize(、math.js の Intl.\n- text.js の Math.log・Intl.NumberFormat・localeCompare（text.js の例外は Segmenter と normalize だけ）",
    "types.js と 03 §2.1〜§2.3: 302 行が一致した（typesdiff2.mjs。AC-T1b-01 の写しは正しい）。",
    "χ² のシードは固定されていて、quick でも full でも合格。int の χ² は 10 区分、weighted の χ² は 4 区分。",
    "C:\\dev\\g_boxing は読むだけにした。壊し試験の後に、コピーの src・test・tools が原本と同じであることを diff -rq で確かめた。git status は開始のときと同じ（docs はほかのエージェントの変更）。"
  ],
  "notChecked": [
    "E2E（WebKit・Chromium）は回していない（指示どおり --skip=e2e）。JavaScriptCore（Safari）で次を確かめていない:\n- ゴールデン値の一致（T1c の範囲）\n- BREAK-01 の NFC の 2 乗の時間が同じように出るか\n- Intl.Segmenter の書記素の区切りの版の差",
    "BREAK-01 の 100 万単位の時間は外挿（約 10 分）で、実測は 128,001 単位（10.3 秒）まで。",
    "types.test.js の ts-expect-error（型が any に落ちていないことを見る指示）を壊して、tsc が落ちるかは確かめていない。",
    "quick の時間のテスト（100 万字が 1 秒以内）は、遅い機械やカバレッジの計測の下で揺れないかを測っていない（この機械では normalizeName が 42 ms）。",
    "mulberry32 の公開されている参照値（外部の文献）との突き合わせはしていない。03 の定義から自分で書いた BigInt 版との一致だけを見た。",
    "開発者の check_run2.log（E2E を含む 72.5 秒）は再実行していない。check を回したのは --skip=e2e だけ。",
    "誤って作ったファイルは無い。作ったものはすべて BREAK の下にある: repo、probe1、probe_mut、orig、*.mjs、*.tsv、*.log。"
  ]
}
```

## 最後のテキスト

Now let me read the source files.
