# verify:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-aa41b4be38ebaa480
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:19:25.534Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SPEC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "コピー（SPEC_verify/repo、Node 22.23.4）で再現した。createRng(1).int(Symbol('x'),1) は TypeError（Cannot convert a Symbol value to a string）、int(Object.create(null),1) は TypeError（Cannot convert object to primitive value）になった。toString が投げるオブジェクトでは、その Error がそのまま漏れる。int(1.5,1) と int(10n,1) は InvariantError rng-int-range になる。原因は指摘のとおりで、rng.js:67 のテンプレートリテラルが ${lo} を文字列に変えるところで落ちる。AC-T1b-05 の「安全な整数でない境界 → InvariantError」を文字どおりには満たしていない。テストにも Symbol と null プロトタイプのケースが無い。ただし重大度は low に下げる。①throw は乱数を引く前に起き、getState は変わらない（確かめた）。黙って進むことは無い。②tsconfig.core.json は strict: true なので、core の中から Symbol などを渡すと tsc で落ちる。③weighted は同じ入力でも InvariantError rng-weights になり、問題ない。開発者が直せる: 誤りの文に値を埋め込まない（typeof だけを書く）。テストに Symbol と Object.create(null) を足す。"
    },
    {
      "id": "SPEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。logistic(null)=0.5、logistic('3')=0.9525…、logistic(true)=0.7310…、logistic([])=0.5 になる。NaN と undefined は InvariantError math-domain、detExp('3')・detExp(null) も InvariantError になる。同じファイルの中で扱いがそろっていないのは事実で、テストにも数でない入力のケースが無い。ただし重大度は low に下げる。①仕様（AC-T1b-07）が型の検査を求めているのは detExp・detLog だけで、logistic は求めていない。logistic の JSDoc の @throws も NaN だけである。②tsconfig.core.json が strict なので、core の中から数でない値を渡すと tsc で落ちる。③clamp('3',0,10)=3、lerp('1',2,0.5)='10.5'（文字列の連結）のように、clamp・lerp も同じく黙って変換する。直すなら logistic だけでなく、math.js の公開関数の扱いをそろえて決めるのがよい（開発者が直せる範囲）。"
    },
    {
      "id": "SPEC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。deriveSeed(w,'fight',1) は、w=0・NaN・undefined・'x'・2**32・-0・null がどれも b47ad451 になる。w=1・1.5・'1' はどれも 68035f28 になる。createRng(NaN).getState() と createRng(undefined).getState() は 0 である。実装は 03 §3.1 の定義（hash32(worldSeed >>> 0, …)、createRng の seed >>> 0）どおりなので、開発者の誤りではない。keyOf の「黙って変えずに投げる」方針と食い違うかどうかは、仕様の判断になる。ただし、指摘の「壊れたセーブの worldSeed が NaN」という筋書きは弱い。guidelines §4.4 V3 は、読み込みで「有限の数（NaN・Infinity なし）、整数であるべき値」を検査する。JSON にはそもそも NaN が無い。なので今の挙動は、多層の防御が 1 枚足りないという程度である。worldSeed=-1 は 0xFFFFFFFF にする必要がある（ゴールデン値で使っている）。したがって、直すとしても「安全な整数でなければ投げ、整数なら >>> 0」の形になる。正しい整数の入力に対する値は変わらない。F1 の前にテックリードが決める事項。"
    },
    {
      "id": "SPEC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。seeds.js:14 のコメントは `fx: 'fx', // (fightNo, tick)` で、GDD §3.10 の表（fx = 通算試合番号, tick）の写しになっている。一方、03 §2.3 の MatchInput.fxSeed は deriveSeed(world,'fx',fightNo)（03:445）で、tick ごとの派生は hash32(fxSeed, t, 1)（03:1534）である。2 つの式は違う値になる。GDD §3.10 が 03 に委ねているのは「hash32 の詳細」だけで、ID の表は GDD の中身である。03 §0.2 の正の文書の表にも、ストリームの ID の持ち主は書かれていない。よって、GDD と 03 の食い違いは文書どうしの問題で、開発者が黙って片方に合わせるべきではない（F1 の方針）。golden_rng.json に {worldSeed:-1, stream:'fx', ids:[1,30]}（hex 736a9315）があるのも確かめた。ただしこれは deriveSeed に複数の ID を渡す例で、使い方を決めているわけではない。実害は小さい。types.js（03 の写し）の MatchInput.fxSeed がすでに 03 の形で、UI の側は world を持たず fxSeed しか受け取らないので、T2a が迷う余地は少ない。直し方は 2 つ。テックリードと企画オーナーが GDD の表と 03 をそろえる。seeds.js のコメントは、決まった方に合わせて 1 行を直す（または 03 §2.3・§6.5 を参照する注記にする）。"
    },
    {
      "id": "SPEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。types.js:252 に FighterRuntime（コメントは「MatchState 内部（エンジン所有。UI は読まない）」）、:268 に MatchState がある。03 §2.3 も、:583 に FighterRuntime、:599 に MatchState を自分で載せている。よって types.js は AC-T1b-01（03 §2.1〜§2.3 と一致）を満たしている。一方、T1_spec §2.1 の括弧書き「モジュールの中だけで使う型〔例 MatchState の内部〕は各モジュールに置く」は、03 が「MatchState 内部」と呼ぶ FighterRuntime を指すとも読める。F1 の後は types.js が承認制なので、どちらに読むかで T2a〜T2c・B1 の手間が変わる。仕様が 2 通りに読めることが原因で、開発者は仕様どおりに作っても片方の読み方に反してしまう。テックリードが F1 の前に決め、T1_spec §2.1 と 03 §2.3 の見出しをそろえる事項。開発者も申告済み。"
    },
    {
      "id": "SPEC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。types.js の 41・142・201・214・221・222・235 行がコードポイントで 120 字を超える（134・121・137・145・121・126・137）。.editorconfig は max_line_length = 120、03 §13 規約 13 も 1 行 120 字以内である。7 行それぞれを grep -cF で docs/03_tech_design.md と照らすと、どれも 1 件ずつ一致した。つまり 7 行とも 03 の行をそのまま写したもので、開発者が足した行ではない。AC-T1b-01（03 と一致）と規約 13（120 字）がぶつかっていて、開発者はどちらかに反するしかない。テックリードが決める事項（03 の側を折り返す、または types.js を例外とする）。LINT-11 は行の長さを見ないので、検査は通る。申告済み。"
    },
    {
      "id": "SPEC-07",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。checksum32(1)・hashBytes('abc')・hex32('abc') は InvalidDataError hash-input になる。int('0','9') は InvariantError rng-int-range、normalizeName(1) は InvariantError name-type、detExp('3') は InvariantError math-domain になる。仕様が決めているのは、AC-T1b-04 の hash32 の鍵（InvalidDataError）だけである。checksum32・hashBytes・hex32 の型の誤りを、どちらの型にするかは仕様に無い。考え方は 2 通りある。InvalidDataError を推す側: checksum32 は読み込んだ書き出しファイルの項目にも使う（guidelines §4.4 V6）ので、項目の型が違えば「データの誤り」とも言える。InvariantError を推す側: guidelines §5.6 は型の食い違いをプログラムの誤りとしている。開発者が仕様から一つに決められないので、仕様の穴とする。hash の API は F1 で凍結されるので、テックリードが T1b の完了の前に 1 行で決める事項。申告済み。"
    },
    {
      "id": "SPEC-08",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。test/ の中で src/config/{fight,…,portrait}.js と tools/golden.mjs に触れているのは、golden_rng.json の _about の文と、test/tools/gate.test.js:53 のパスの文字列 'src/config/fight.js' だけだった。import しているテストは無い（import しているのは T1a の config.version.test.js だけ）。原因は範囲の側にある。T1_spec §2.1 の作るものと、args（tools/workflows/args/impl_T1b.json）の許されたパスのどちらにも、config の形のテストと test/tools/golden.test.js が無い。開発者は仕様どおりに作っても足せない。重大度は low でよい。config の 9 つは空の Object.freeze({}) である。golden.mjs は作り直すときにだけ使う道具で、テストは fixture とその場で計算した値の一致を見るので、golden.mjs が退行しても今の判定は崩れない。T1a-3 か T1c-1 の範囲に足すかを、テックリードとサブPM が決める。"
    },
    {
      "id": "SPEC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。normalizeName('a'+U+061C+'b') は長さ 3 で U+061C が残り、isStoredNameValid は true になる。normalizeName(U+200B)・(U+3164)・(U+2060) は '' にならず、1 文字の見えない名前として残る。\\p{Bidi_Control} を全コードポイントで数えると、61c・200e・200f・202a〜202e・2066〜2069 の 12 個になり、guidelines §4.3 D3（V3）の一覧には U+061C が無い。text.js の REMOVED_CHARS・STORED_FORBIDDEN は D3 の一覧どおりで、開発者の誤りではない。表示は textContent だけ（D1）なので、影響は見た目の並びのなりすまし程度で、low とする。V3 の一覧を広げると、古いセーブを拒むおそれが出る。そのため、テックリードとリードQA が Phase1 のリリースの前に決める事項。ゼロ幅の文字だけの名前を空として扱うか（T8a のおまかせ名の条件）も、同じく決める。"
    },
    {
      "id": "SPEC-10",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。coverage.mjs は、CORE_BASE には 'errors.js' を足してある（git diff）。一方、FILE_RULES の core-base の label は 'core/rng.js・hash.js・seeds.js・math.js・text.js' のままである。ただし label が表示に使われるのは AGGREGATE_RULES だけ（coverage.mjs:286 の rule.label）で、FILE_RULES の label は画面に出ない。よって、表示の誤りは今は無い。残るのは label のずれと guidelines §7.1 の表（:495 に errors.js が無い）で、文書と道具の記述が合っていない。T1_spec §2.1 と args は、coverage.mjs の変更を「CORE_BASE に errors.js を足すだけ」に限っている。開発者は docs も直せない。よって仕様の側の直し（guidelines §7.1 の表と、許されたときに label も直す）で、テックリードの事項。"
    }
  ]
}
```
