# review:AC（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a37d9133080e5bbfa
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:20:50.305Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "AC-01",
      "severity": "medium",
      "title": "normalizeName は NFC を入力全体にかけるため、結合文字の長い列で時間が二乗に伸びる（§2.1 ④ の「巨大な入力で遅くならない」が効いていない）",
      "where": "src/core/text.js:40（normalizeName の .normalize('NFC')）、T1_spec §2.1 細目 ④、AC-T1b-08",
      "evidence": "C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/perf_nfc.mjs の出力。入力は 'a' のあとに『U+0301・U+0316』の組を n 回並べた列（結合クラス 230 と 220 が交互）。\n- n=1000（2,001 単位）: 40.3 ms\n- n=5000（10,001 単位）: 103.1 ms\n- n=20000（40,001 単位）: 1,426.3 ms\n- n=50000（100,001 単位）: 11,794.5 ms\n同じ入力に素の s.normalize('NFC') だけをかけても 11,224.3 ms かかるので、時間はほぼ NFC の並べ替えに使われている。結合文字の無い入力（空白 100 万字、'あい' 50 万回）は 11〜50 ms で終わる。text.test.js の『100 万字の入力でも 1 秒以内』は 'あい' の繰り返ししか試していない。二乗で伸ばすと、100 万単位ではおよそ 20 分かかる見込み（推定。実際には測っていない）。どの AC にも時間の上限は無いので、AC 違反ではない。",
      "repro": "1. コピー C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/repo（npm ci 済み）で次を実行する: node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/perf_nfc.mjs C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/repo\n2. 出力の『alt pairs n=50000』の行で、normalizeName が 10 秒を超えることを見る。",
      "suggestion": "仕様の直し（テックリード）。§2.1 ④ の「巨大な入力で遅くならないように」を、NFC の前にも効かせる。案は 2 つ。\n- (a) 除く処理の後、NFC の前に UTF-16 の長さを上限（例 1,024 単位）で切る。結合文字の列の途中で切ると結果が変わるので、切る位置と冪等の扱いを §2.1 に書く。\n- (b) T8a の入力欄の maxlength を正とし、normalizeName の前提として 03・D3 に書く。\nどちらでも、交互の結合クラスの長い列で時間の上限を見るテストを足す。"
    },
    {
      "id": "AC-02",
      "severity": "medium",
      "title": "ゴールデン値が detExp・detLog の定義を固定しきれていない（多項式の次数を変えると出力のビットが変わるのに、テストが全部通る）",
      "where": "test/fixtures/golden_rng.json（detExp 16 点・detLog 20 点）、src/core/math.js の EXP_DEGREE・LOG_TERMS、AC-T1b-02、QR-025、F1 の凍結",
      "evidence": "コピー C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/tamper3 で 2 つの変異を入れ、test/unit の rng・hash・seeds・math・text・errors の 6 本を回した。\n- EXP_DEGREE 14→13: quick も TEST_TIER=full も全部合格（exit=0）。20 万点のうち 377 点（0.19%）で出力のビット列が変わる。例 x=678.952965978533。\n- LOG_TERMS 12→9: quick も TEST_TIER=full も全部合格（exit=0）。20 万点のうち 6 点で出力のビット列が変わる。例 x=0.00004246908427883794。\n- 比較のため EXP_DEGREE 14→12 はテストが落ちた。\n出力の違いは variants/cmp_variants.mjs で数えた。精度のテストは相対誤差 1e−13 しか見ないので、この差では落ちない。ビットの単位で見ているのは fixture の 36 点（logistic を足すと 45 点）だけ。03 §3.1 は『以後この定義を変えることは禁止』と書いているが、この 2 つの変更は通ってしまう。",
      "repro": "1. node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/mutate2.mjs C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/tamper3\n   出力で『SURVIVED math.js: const LOG_TERMS = 12; -> 9』と『EXP_DEGREE = 14 -> 13』の 2 行を見る。\n2. 同じ 2 つの変異を tamper3/src/core/math.js に入れ、TEST_TIER=full で同じ 6 本を回すと exit=0 になる。\n3. cd C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/variants && node cmp_variants.mjs\n   出力で 377/200000 と 6/200000 を見る。",
      "suggestion": "golden_rng.json にダイジェストを 1 つ足し、テストで一致を見る。ダイジェストは、大量の固定点（例: 固定のシードで detExp 2 万点・detLog 2 万点、logistic も）の出力のビット列をつないで checksum32 にした値。T1c の自己診断と WebKit の E2E でも同じ値を比べられる。参考: この形で作ったダイジェスト（C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/webkit/entry.js）は、Node・Chromium・WebKit のどれでも 40cc9089 で一致した。"
    },
    {
      "id": "AC-03",
      "severity": "low",
      "title": "シードのコードの検査文字（7 文字の値の和 mod 32）は、値の文字どうしの入れ替えを見つけない。テスト名の『2 文字の入れ替え』は言い過ぎ",
      "where": "src/core/seeds.js の codeToSeed（03 §3.1 の定義どおり）、test/unit/seeds.test.js『検査文字が合わないと null（1 文字の打ち違い・2 文字の入れ替え）』、AC-T1b-06",
      "evidence": "- seedToCode(123456789) は '03NQK8NZ'。隣り合う N と Q を入れ替えた '03QNK8NZ' を codeToSeed に渡すと、null ではなく 125488405（別の有効なシード）が返る。\n- seedToCode(32) は '00000101'。6・7 文字目を入れ替えた '00000011' は codeToSeed で 1 になる。\n- テストの入れ替えの例 '00000110' は、値の文字と検査文字を入れ替えたもの。値の文字どうしの入れ替えは試していない。\n振る舞いは 03 の定義どおりで、AC-T1b-06 は満たしている。",
      "repro": "cd C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/repo && node -e \"import('./src/core/seeds.js').then(m=>console.log(m.seedToCode(123456789), m.codeToSeed('03QNK8NZ'), m.seedToCode(32), m.codeToSeed('00000011')))\"\n期待される出力: 03NQK8NZ 125488405 00000101 1",
      "suggestion": "仕様の直し（03 §3.1）。T1b の完了で seeds は F1 として凍結されるので、その前に決める。\n- 変える場合: 位置で重みを付けた検査文字にする（例 Σ w_i·d_i mod 32。w_i は互いに違う奇数）。\n- 変えない場合: テスト名から『2 文字の入れ替え』を除き、入れ替えを見つけないことを 03 に書く。"
    },
    {
      "id": "AC-04",
      "severity": "low",
      "title": "U+061C（ARABIC LETTER MARK。Unicode の Bidi_Control の文字）が除かれず、isStoredNameValid も true を返す",
      "where": "src/core/text.js（REMOVED_CHARS・STORED_FORBIDDEN）、guidelines §4.3 D3・§4.4 V3 の『双方向の制御文字』の一覧",
      "evidence": "C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/fuzz_name.mjs の最後の行の結果は次のとおり。\n- normalizeName('ab'＋U+061C＋'cd') の出力に U+061C が残る（kept: true）。\n- その出力に isStoredNameValid は true を返す。\n- その出力は Bidi_Control の性質の正規表現（u フラグ）に一致する（true）。\nUnicode の PropList.txt の Bidi_Control は U+061C・U+200E〜200F・U+202A〜202E・U+2066〜2069 で、D3 の一覧は U+061C だけが抜けている。実装は仕様どおり。",
      "repro": "node C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/fuzz_name.mjs C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/repo\n最後の行の『U+061C kept by normalizeName: true  isStoredNameValid: true』を見る。",
      "suggestion": "仕様の直し: D3 と V3 の一覧に U+061C を足すか、一覧を『Unicode の Bidi_Control の文字』と書き直す。U+200F（RLM）を除くのと同じ理由で除く。text.js の 2 つの正規表現とテストもそれに合わせる。"
    },
    {
      "id": "AC-05",
      "severity": "low",
      "title": "MatchState・FighterRuntime の置き場所について、T1_spec §2.1 の括弧書きと AC-T1b-01（03 §2.3 の写し）が食い違う",
      "where": "src/core/types.js の §2.3（FighterRuntime・MatchState）、T1_spec §2.1『モジュールの中だけで使う型〔例 MatchState の内部〕は各モジュールに置く』、docs/03_tech_design.md 583 行（FighterRuntime『MatchState 内部（エンジン所有。UI は読まない）』）・599 行（MatchState）",
      "evidence": "types.js の本体は、03 §2.1〜§2.3 の js ブロックの空でない 302 行と 1 字も違わない（自分で抜き出して diff し、IDENTICAL_302）。\n- AC-T1b-01 は §2.3 をそのまま写すことを求めているので、FighterRuntime・MatchState も写すことになる。\n- 一方 §2.1 の括弧書きの例が指すのは、まさに 03 で『MatchState 内部』と注記された型で、それは各モジュールに置けと言っている。\n開発者も questions の 1 番目で挙げている。",
      "repro": "1. sed -n 583,620p C:/dev/g_boxing/docs/03_tech_design.md を読む。\n2. C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/t03.txt と timpl2.txt を diff する（一致する）。",
      "suggestion": "仕様の直し（テックリード。F1 の前に決める）。\n- types.js に残す場合: T1_spec §2.1 の括弧書きを『03 §2 に無い型』に直す。\n- 移す場合: 03 §2.3 から MatchState・FighterRuntime を外し、T2a の state.js に置くことにする。"
    },
    {
      "id": "AC-06",
      "severity": "low",
      "title": "tools/golden.mjs と src/config の 9 ファイルには自動テストが無い（§2.1 の細目は手で確かめただけ。開発者の申告どおり）",
      "where": "tools/golden.mjs、src/config/{fight,career,timing,ui,audio,storage,budget,backup,portrait}.js、T1_spec §2.1 細目（tools/golden.mjs・config/ の雛形）",
      "evidence": "- coverage/summary.md の参考の表で、config の 9 ファイルはどれも『0（import なし）』（閾値が無いので不合格にはならない）。\n- test/ の下に golden.mjs を import するテストは無い（grep で確かめた）。\n- 手では確かめた。node tools/golden.mjs を 2 回回すと、どちらも sha256 が ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7 で、--rng でも同じ。--fight・rng・--__proto__ は exit 2。--rng --rng は exit 0。git status で変わったのは test/fixtures の中だけ。\n- config の 9 ファイルは、export が大文字の名前 1 つ・Object.freeze({})・持ち主のコメント（guidelines §5.5 のとおり）であることを目で確かめた。",
      "repro": "cd C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/repo で次の 2 つを行う。\n1. grep -rn golden.mjs test/ を実行する（何も出ない）。\n2. coverage/summary.md の参考の表を読む。",
      "suggestion": "次のタスク（T1a-3 か T2a）の args に 2 本のテストを足す。\n- test/tools/golden.test.js: parseGoldenArgs、serializeGolden の LF と末尾の改行、2 回で同じバイト列、書く先が FIXTURES_DIR の中だけ。\n- test/unit/config.test.js: 9 ファイルの export の名前と凍結。\n許された道の外だったので、T1b の不備ではない。"
    }
  ],
  "checked": [
    "環境: C:/dev/g_boxing の作業ツリーを C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/repo にコピーし、npm ci は通った（added 9 packages）。T1b のファイル（src/core・src/config・tools/golden.mjs・tools/coverage.mjs・test/unit の T1b の分・test/helpers・test/fixtures・test/tools/coverage.test.js）は、cmp で元のツリーとバイト単位で同じ。コピーの最中に他のエージェントがコミットしたため、コピーの HEAD は d1a8d36。docs の 2 ファイルが staged に見えるのは、コピーの副産物。",
    "npm run check（E2E_PORT=5210、コピーで実行）は exit=0。所要時間（括弧は開発者の申告）は次のとおり。\n- ① lint: 7.7 秒（申告 5.5 秒）で合格。LINT-11 の警告は既存の 2 件（test/tools/check.test.js 651 行・tools/check.mjs 1128 行）だけ。\n- ② ユニット quick＋カバレッジ: 30.8 秒（申告 20.2 秒）で合格。TEST_TIER は quick。試合のファイルとして hash・math・rng・seeds・config/fight が挙がり、試合のテストはまだ無い。\n- ③ sim smoke: 省略（T2d で有効）。\n- ④ E2E: 67.1 秒、60 passed。4 プロジェクト、ポート 5210。\n- 合計: 106.1 秒で合格。\n時間の差は負荷の違いと見ている。",
    "AC-T1b-01: tsc×3 は lint の中で誤り 0 件。types.js の見出しのコメント・区切り・export {} を除いた本体が、03 §2.1〜§2.3（03 の 340〜653 行）の js ブロックの空でない 302 行と完全に一致した（自分で抜き出して diff）。types.test.js が実行時に import し、export が 0 個であることを確かめている。",
    "AC-T1b-02: tools/golden.mjs の buildRngGolden を serializeGolden した結果は、fixture とバイト単位で同じ（sha256 ad7565…、CR 無し、末尾は LF）。fixture の中身は次のとおり。\n- hash32: 27 組。0・MAX_SAFE_INTEGER・−1・空文字と STREAMS の 16 種を含む。\n- first5: 4 つの種（0・1・0xFFFFFFFF・hash32(1,'fight',1)=0x68035f28）で、16 桁の 16 進。\n- checksum32: 空・ASCII・日本語・🥊・10,000 単位を含む。\n- そのほか int・weighted・hashBytes・hex32・detExp・detLog・logistic・seedToCode。\nfixture の 16 か所を 1 つずつ書き換えると、16 か所ともテストが落ちた（基準は exit 0）。書き換えたのは各節の後ろの方の項目で、STREAMS の 1 種を消す・1 万字の項目・日本語の項目も含む。スクリプトは AC/tamper.mjs。",
    "AC-T1b-03: Python で独立に書いた実装（AC/xref.py）と突き合わせた。FNV-1a は 'a'=0xe40c292c・'foobar'=0xbf9cf968・''=0x811c9dc5、fmix32 は (1)=0x514e28b7・(0xffffffff)=0x81f16f39。fixture の hash32・deriveSeed・dailySeed・fnv1a32・fmix32・hashBytes・checksum32・first5・int・weighted・seedToCode は、全部で食い違い 0。test/unit に tools/golden.mjs を import するものは無い（作り直さずに一致を見ている）。",
    "AC-T1b-04: コードと 6 つのテストを読んだ。変異（鍵の文字の範囲を 0x1F からにする・0x7F までにする、isSafeInteger を isInteger にする）はどれもテストが落ちた。checksum32 はランダムな列で投げない（quick 2,000・full 20,000 件で合格）。",
    "AC-T1b-05: テスト名から回数を確かめた。int の範囲と重み 0 は quick 100,000・full 1,000,000 回。χ²（seed 0x5eed0001・0x5eed0002）は quick も full も合格。幅 2^32 は通り、2^32＋1 は InvariantError。rng の変異 6 つはどれもテストが落ちた。重み 0 を飛ばす明示の if が無い形は、明示の if を持つ参照の実装と 190,032 件で差 0（AC/variants/weighted_diff.mjs）。getState → rngFromState の続きも確かめた。",
    "AC-T1b-06: テストの中身を読み、自分でも入力を試した。null になったもの: Proxy、Object.create(null)、NUL 8 文字、'IIIIIIIi'（検査文字の誤り）。読み替えは 'oooooooo'→0、'0000000O'→0、'LLLLLLL7'→1108378657。変異（O と L の読み替えを消す、検査文字の比較を消す、uint32 の上限を変える、typeof の検査を消す）はどれもテストが落ちた。",
    "AC-T1b-07: mpmath（精度 200bit）と比べた。fixture の点では最大の相対誤差が exp 1.1e−16、log 9.4e−17。自分で作った点（AC/variants/sweep.mjs・sweep.py）では、exp 4,029 点（±700 と ±ln2/2 の前後の数 ulp を含む）で最大 1.47e−16、log 9,800 点（√2·2^k の前後、非正規化数、1±k ulp、MAX_VALUE を含む）で最大 2.22e−16。範囲外・NaN・0 以下で InvariantError になる。detLog が 1e300 より上も受けることは、開発者の申告どおり（AC の (0, 1e300] は精度を見る範囲と読める）。",
    "AC-T1b-08: 手で書いた 6 例を確かめた。順序を『NFC → 除く』に変えた変異（AC/tamper2）では、6 例と、混ぜた列の性質テスト（quick 2,000 件）の両方が落ちた。text.js の変異（trimEnd を消す、Cs を除く文字から外す、空白を半角にまとめる、U+2028 の置き換えを消す、NFC を消す、16 と 64 の境界、双方向の制御文字の範囲）はどれもテストが落ちた。自分の部品で作った列（Hangul LVT・Indic・国旗・ZWJ・U+FB2C・U+0344 など）30 万件でも、冪等・NFC・64 単位・16 書記素・isStoredNameValid・trim・空白の連続・孤立したサロゲートの違反は 0（AC/fuzz_name.mjs）。",
    "AC-T1b-09: coverage/summary.md は合格。errors・hash・math・rng・seeds・text はどれも 100/100/100（下限 100/95/100）。core/** 全体（7 ファイル）は 100/100 で、types.js も import されており『import なし』は無い。git diff は tools/coverage.mjs の CORE_BASE（3 行に折り返し）と、test/tools/coverage.test.js の 2 行だけ。core-base の label の文字列に errors.js が出ないのは表示だけで、判定には効いている。",
    "AC-T1b-10: LINT-08 は合格。core を grep すると、禁止の API は text.js の normalize と Intl.Segmenter だけ。網が本当に効くかも試した: rng.js に Math.exp と Intl.Collator、seeds.js に normalize を入れると、LINT-08 は 3 件とも不合格にした。その後ファイルを元に戻し、cmp で同じことを確かめた。",
    "test/unit の T1b の 7 本の時間（カバレッジ付き）。\n- quick: rng 1.0 秒・hash 0.6 秒・seeds 0.6 秒・math 0.9 秒・text 2.7 秒・errors 0.7 秒・types 0.7 秒で、どれも 10 秒の内。\n- full: text が 11.2 秒で最大。\n件数は 123 件で、申告どおり。",
    "TEST_TIER=full npm test は 484 件すべて合格（14 秒）。",
    "T1a: npm run check の緑で、AC-T1a-03〜11・13 を確かめた。そのほかは次のとおり。\n- AC-T1a-01: コピーで npm ci が通り、package.json の差分は無い。\n- AC-T1a-02: 同じツリーで 2 回ビルドし、SHA-256 は 89ce876f… で一致。\n- AC-T1a-12: git status に生成物（coverage・dist・test-results）が出ない。\n- AC-T1a-13: E2E_PORT=5210 を使い、段の表に出た。\nAC-T1a-14・15 は T1a-3 の分なので見ていない。",
    "tools/golden.mjs の CLI を確かめた: 2 回で同じバイト列、--rng も同じ、知らない引数は exit 2、書く先は test/fixtures だけ。config の 9 ファイルは export 名・Object.freeze({})・持ち主のコメント（T2a・T3・T2c・T4・T7・T4・T4・T3b・T6）が guidelines §5.5 と合う。math.js の export は clamp・lerp・detExp・detLog・logistic だけ。builders.js は骨格（export {}）。",
    "T1b の範囲の外（参考）: esbuild で core を束ね（target safari16.4）、Playwright の WebKit（Windows 上のビルドで、iOS の JavaScriptCore ではない）・Chromium・Node で比べた。fixture の全項目、4 万点のダイジェスト 40cc9089、normalizeName の 7 例が 3 つとも同じだった（AC/webkit/run.mjs）。"
  ],
  "notChecked": [
    "実機の iOS Safari（JavaScriptCore）と Firefox 128 ESR での golden 値と normalizeName は見ていない。WebKit は Playwright の Windows 上のビルドで見ただけで、T1c の範囲。",
    "npm run verify（ゲートの前の full 全体）は回していない。TEST_TIER=full で確かめたのは npm test と T1b の 7 本だけ。",
    "core.autocrlf=true の新しい clone から作った SHA（AC-T1a-02 の後半）は見ていない。T1b のファイルは未追跡なので、clone には入らない。",
    "χ² 統計量の値と閾値との余裕は見ていない。固定のシードで quick・full とも合格することだけを確かめた。",
    "guidelines §9 のレビューのチェックリスト（保守性・命名・コメントの質）は、ほかの観点に任せた。",
    "後片付けしていないもの: C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/AC/tamper2/src/core/text.js は変異（NFC → 除く）のままなので、基準として使わない。AC/repo の dist・coverage・test/fixtures/golden_rng.json は自分の実行で作り直されている（golden は元と同じ sha256）。"
  ]
}
```

## 最後のテキスト

Running E2E. Meanwhile, read the tests.
