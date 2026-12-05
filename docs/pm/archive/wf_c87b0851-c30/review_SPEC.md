# review:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a7e7381f1b41aa584
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:13:29.878Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SPEC-01",
      "severity": "medium",
      "title": "rng.int に Symbol や null プロトタイプのオブジェクトを渡すと、InvariantError でなく TypeError が漏れる（申告に無い）",
      "where": "C:\\dev\\g_boxing\\src\\core\\rng.js:67（checkIntRange の誤りの文 `int の範囲が正しくない（lo=${lo}, hi=${hi}）`）。AC-T1b-05、guidelines §7.2 U4",
      "evidence": "cd /c/dev/g_boxing で実行した結果: int(Symbol('x'), 1) → `TypeError undefined`（Cannot convert a Symbol value to a string）、int(Object.create(null), 1) → `TypeError undefined`（Cannot convert object to primitive value）。比較のため int(1.5, 1) → `InvariantError rng-int-range`。原因: Number.isSafeInteger の検査では正しく不正と判定しているが、throw の前に誤りの文を作るテンプレートリテラルが `${lo}` で文字列に変えようとして TypeError になる。hash.js の keyOf は値を埋め込まず `typeof` だけを書いているので、この形にならない。rng.test.js の不正な引数のテストは数と文字列だけで、Symbol と null プロトタイプは試していない。deviations にも書かれていない。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {createRng} from './src/core/rng.js'; for (const v of [Symbol('x'), Object.create(null), 1.5]) { try { createRng(1).int(v, 1) } catch (e) { console.log(e.constructor.name, e.code) } }\"",
      "suggestion": "誤りの文に引数の値をそのまま埋め込まない。hash.js の keyOf と同じく、`typeof` だけを書くか、安全に文字列にする補助を使う。rng.test.js の「lo > hi・小数・NaN…は InvariantError」に Symbol と Object.create(null) の境界を足す。rng の API は F1 で凍結されるので、凍結の前に直す。"
    },
    {
      "id": "SPEC-02",
      "severity": "medium",
      "title": "logistic は数でない値を黙って変換する（null→0.5、'3'→0.95、true→0.73、[]→0.5）。同じファイルの detExp・detLog は投げるので扱いがそろっていない（申告に無い）",
      "where": "C:\\dev\\g_boxing\\src\\core\\math.js:116-117（logistic → clamp → Math.max による型の変換）。JSDoc の @throws は NaN だけ",
      "evidence": "cd /c/dev/g_boxing で実行した結果: logistic(null)=0.5、logistic('3')=0.9525741268224334、logistic(true)=0.7310585786300049、logistic([])=0.5。logistic(NaN) と logistic(undefined) は `InvariantError math-domain`。一方 detExp('3')・detExp(null)・detLog('3') は InvariantError math-domain（typeof x !== 'number' で拒む）。deviations は「logistic は ±700 に収める。NaN だけは InvariantError」とだけ書き、数でない値を受けることは書いていない。math.test.js の logistic の describe（3 本）にも、数でない入力のテストが無い。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {logistic} from './src/core/math.js'; for (const v of [null, '3', true, [], NaN]) { try { console.log(JSON.stringify(v), logistic(v)) } catch (e) { console.log(JSON.stringify(v), e.constructor.name, e.code) } }\"",
      "suggestion": "logistic の先頭で `typeof x !== 'number' || Number.isNaN(x)` を InvariantError('math-domain') にし、detExp と扱いをそろえる。数でない値のテストを足す。予想勝率（GDD §5.2）などで使う関数なので、壊れた値を 0.5 にして黙って進めないようにする。"
    },
    {
      "id": "SPEC-03",
      "severity": "low",
      "title": "deriveSeed と createRng は `>>> 0` で NaN・undefined・'x'・1.5 を黙って 0 や 1 の種にする。hash32 が投げる方針と食い違う（仕様の穴。F1 の前に決める）",
      "where": "C:\\dev\\g_boxing\\src\\core\\seeds.js:39（deriveSeed）、C:\\dev\\g_boxing\\src\\core\\rng.js（createRng の `seed >>> 0`）。03 §3.1 の定義どおり",
      "evidence": "cd /c/dev/g_boxing で実行した結果: deriveSeed(w,'fight',1) の 16 進は、w=0・NaN・undefined・'x' がどれも b47ad451、w=1・1.5・'1' がどれも 68035f28。createRng(NaN).getState()=0、createRng(undefined).getState()=0。hash.js の keyOf のコメントは「黙って変えると種が衝突しうるので投げる」だが、worldSeed だけは `>>> 0` を通るので、この検査に当たらない。実装は 03 §3.1（`hash32(worldSeed >>> 0, stream, ...ids)`）と T1_spec の細目のとおり。rngFromState だけは uint32 でない値を投げる（申告済み）。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {deriveSeed} from './src/core/seeds.js'; import {createRng} from './src/core/rng.js'; console.log([0, NaN, undefined, 'x', 1, 1.5, '1'].map((w) => deriveSeed(w, 'fight', 1).toString(16)).join(' '), createRng(NaN).getState())\"",
      "suggestion": "仕様の直し: 03 §3.1 で、deriveSeed の worldSeed を「整数（安全な整数）でなければ投げ、整数なら >>> 0」にするか、今の黙った変換を正とするかを決めて書く（壊れたセーブの worldSeed が NaN だと、どのセーブも世界シード 0 と同じ NPC・試合になる）。F1 で凍結される定義なので、T1b の完了の前にテックリードが決める。値（ゴールデン値）は、正しい整数の入力では変わらない。"
    },
    {
      "id": "SPEC-04",
      "severity": "low",
      "title": "凍結される seeds.js の fx のコメントが GDD の (fightNo, tick) を写している。03 は fxSeed＝deriveSeed(world,'fx',fightNo) で、tick は hash32(fxSeed, t, …) と書いていて、2 つの文書が食い違う",
      "where": "C:\\dev\\g_boxing\\src\\core\\seeds.js:14（`fx: 'fx', // (fightNo, tick)`）。C:\\dev\\g_boxing\\docs\\03_tech_design.md:445（`fxSeed = deriveSeed(world,'fx',fightNo)`）・:1534（`hash32(fxSeed, t, 1)`）。C:\\dev\\g_boxing\\docs\\02_game_design.md §3.10（fx の ID は「通算試合番号, tick」）",
      "evidence": "seeds.js の STREAMS の ID のコメントは、GDD §3.10 の表（fx = 通算試合番号, tick）を写している。03 §2.3 の MatchInput.fxSeed は ID が fightNo だけで、03 §6.5 は tick ごとに hash32(fxSeed, t, 1) で派生する。deriveSeed(world,'fx',fightNo,tick) と hash32(deriveSeed(world,'fx',fightNo), t, 1) は違う値になる。golden_rng.json の deriveSeed にも {worldSeed:-1, stream:'fx', ids:[1,30]} があり、GDD の形が使い方の例に見える。T2a が実装するときに、どちらが正かが分からない。",
      "repro": "cd /c/dev/g_boxing && sed -n 14p src/core/seeds.js && sed -n '445p;1534p' docs/03_tech_design.md && grep -n '`fx`' docs/02_game_design.md",
      "suggestion": "仕様の直し: GDD §3.10 の fx の ID と、03 §2.3・§6.5 の fxSeed の作り方をそろえる（テックリードと企画オーナー）。決まるまで、seeds.js のコメントは「(fightNo) → fxSeed。tick ごとの派生は 03 §6.5」のように 03 の側に合わせるか、食い違いを注記する。F1 で凍結されるファイルなので、T1b の完了の前に決める。"
    },
    {
      "id": "SPEC-05",
      "severity": "low",
      "title": "申告済み（F1 の前に決める）: types.js に MatchState と FighterRuntime を入れた。T1_spec §2.1 の「モジュールの中だけで使う型〔例 MatchState の内部〕は各モジュールに置く」と、読み方が 2 通りある",
      "where": "C:\\dev\\g_boxing\\src\\core\\types.js:252（FighterRuntime。03 のコメントは「MatchState 内部（エンジン所有。UI は読まない）」）・:268（MatchState）。C:\\dev\\g_boxing\\docs\\tech\\tasks\\T1_spec.md:122",
      "evidence": "types.js は 03 §2.1〜§2.3 の写しで、AC-T1b-01（03 と一致）は満たしている（ヘッダーを除く 302 行の空でない行が 03 と完全に一致。スクリプトで確かめた）。ただし T1_spec §2.1 の括弧書き「例 MatchState の内部」は、03 §2.3 が自分で「MatchState 内部」と書く FighterRuntime のことにも読める。F1 の後は types.js がテックリードの承認制（T1_spec §2.7）なので、types.js に入れたままにすると、T2a〜T2c・B1 でエンジンの内部の状態（FighterRuntime.tally、MatchState.ch・mk など）を変えるたびに承認が要る（T2_spec §0 の「型の変更は deviations に書いて承認」）。開発者は questions の 1 番目で判断を求めている。",
      "repro": "cd /c/dev/g_boxing && sed -n '252p;268p' src/core/types.js && sed -n 122p docs/tech/tasks/T1_spec.md && sed -n 583p docs/03_tech_design.md",
      "suggestion": "仕様の直し: テックリードが F1 の前に、MatchState・FighterRuntime を F1 で凍結するか（今のまま）、03 §2.3 の外に出して core/fight/state.js の持ち物にするかを決め、T1_spec §2.1 の括弧書きと 03 §2.3 の見出しを、決めた方に合わせて書き直す。"
    },
    {
      "id": "SPEC-06",
      "severity": "low",
      "title": "申告済み（F1 の前に決める）: types.js の 7 行が 1 行 120 字（03 §13 規約 13、.editorconfig max_line_length）を超える。03 の写しのため",
      "where": "C:\\dev\\g_boxing\\src\\core\\types.js:41・142・201・214・221・222・235",
      "evidence": "行の字数（コードポイントで数えた）: 41 行=134、142=121、201=137、214=145、221=121、222=126、235=137。T1b のほかの新しいファイルには 120 字を超える行は無い。lint（LINT-11）は行の長さを見ないので、検査では通る。開発者は deviations と questions の 4 番目に書いている。F1 の後は types.js の変更が承認制なので、折り返すなら凍結の前が安い。",
      "repro": "cd /c/dev/g_boxing && node -e \"const L=require('fs').readFileSync('src/core/types.js','utf8').split('\\n'); L.forEach((l,i)=>{if([...l].length>120)console.log(i+1,[...l].length)})\"",
      "suggestion": "仕様の直し: 03 §2.2・§2.3 の該当の行（コメントの長い property）を 120 字以内に折り返し、types.js を写し直す。または 03 §13 規約 13 に「types.js の 03 の写しは例外」と書く（テックリードの判断）。"
    },
    {
      "id": "SPEC-07",
      "severity": "low",
      "title": "checksum32・hashBytes・hex32 に型の違う値を渡すと InvalidDataError（データの誤り）になる。rng・math・seeds・text では同じ種類の呼び出しの誤りが InvariantError で、分け方がそろっていない（申告済み。凍結の前に分け方を確かめたい）",
      "where": "C:\\dev\\g_boxing\\src\\core\\hash.js:94（hashBytes）・:119（checksum32）。guidelines §5.6",
      "evidence": "checksum32(1)・hashBytes('abc')・hex32('abc') → InvalidDataError('hash-input')（hash.test.js で確かめている）。rng.int('0','9') → InvariantError('rng-int-range')、normalizeName(1) → InvariantError('name-type')、detExp('3') → InvariantError('math-domain')。guidelines §5.6 は「型の食い違い」をプログラムの誤りとし、errors.js のコメントは InvalidDataError を「受け取ったデータが形に合わない（hash32 の鍵、セーブ・書き出しファイルの検証）」としている。checksum32 は JSON の文字列を受ける関数なので、文字列でない値は呼ぶ側の誤り。T3 のセーブの読み込みが InvalidDataError を「壊れたデータ → 控えから戻す」に分けると、プログラムの誤りが破損として隠れる。AC-T1b-04 が決めているのは hash32 の鍵（InvalidDataError）だけで、checksum32 などの型の誤りは仕様に無い。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {checksum32} from './src/core/hash.js'; import {createRng} from './src/core/rng.js'; for (const f of [() => checksum32(1), () => createRng(1).int('0', '9')]) { try { f() } catch (e) { console.log(e.name, e.code) } }\"",
      "suggestion": "仕様の直し（テックリード）: checksum32・hashBytes・hex32 の入力の型の誤りを InvariantError にするか、InvalidDataError のままにするかを決め、guidelines §5.6 か T1_spec §2.1 の細目に 1 行で書く。hash の API は F1 で凍結されるので、T1b の完了の前に決める。"
    },
    {
      "id": "SPEC-08",
      "severity": "low",
      "title": "申告済み: config/ の 9 つの雛形と tools/golden.mjs に自動のテストが無い。T1_spec §2.1 の細目（export の名前・凍結・キーの順・LF・書く先）は、手で 1 回確かめただけ",
      "where": "C:\\dev\\g_boxing\\src\\config\\{fight,career,timing,ui,audio,storage,budget,backup,portrait}.js、C:\\dev\\g_boxing\\tools\\golden.mjs。T1_spec §2.1 の細目「config/ の雛形」「tools/golden.mjs」",
      "evidence": "スクラッチのコピーで回した check の coverage/summary.md の「参考」の表に、src/config/ の 9 つが全部「0（import なし）」と出る。どのテストも import していない。golden.mjs は手で確かめた: 2 回回して sha256 ad756507…f7 が同じで、CR は無く、末尾は改行。--fight と rng（-- 無し）は exit 2。ただしテストは無い。そのため、export の名前の打ち間違い（例 UI → Ui）、Object.freeze の抜け、serializeGolden の末尾の改行の抜け、parseGoldenArgs の後退は、どのテストでも落ちない。原因は allowedPaths に test/unit/config.*.test.js・test/tools/golden.test.js が無いこと（開発者は questions の 3 番目で聞いている）。",
      "repro": "cd /c/dev/g_boxing && grep -rln \"src/config/\\(fight\\|career\\|timing\\|ui\\|audio\\|storage\\|budget\\|backup\\|portrait\\)\" test/ ; echo \"exit=$? （1 なら import するテストが無い）\"",
      "suggestion": "仕様の直し（args・タスクの割り振り）: T1a-3 か T1c-1 の範囲に、test/tools/golden.test.js（buildRngGolden の 2 回が同じバイト列、serializeGolden の LF と末尾の改行、parseGoldenArgs の既定と知らない引数、書く先が FIXTURES_DIR の下だけ）と、config の 9 ファイルの形のテスト（export が大文字の名前の 1 つだけ、Object.isFrozen）を足す。"
    },
    {
      "id": "SPEC-09",
      "severity": "low",
      "title": "双方向の制御文字の一覧（D3・V3）に U+061C（ARABIC LETTER MARK、Bidi_Control）が無い。そのため normalizeName でも isStoredNameValid でも残る。ゼロ幅の文字だけの名前も、空にならずに残る（仕様の穴）",
      "where": "C:\\dev\\g_boxing\\src\\core\\text.js:19（REMOVED_CHARS）・:25（STORED_FORBIDDEN）。guidelines §4.3 D3 の「双方向の制御文字（U+202A〜202E、U+2066〜2069、U+200E・200F）」",
      "evidence": "cd /c/dev/g_boxing で実行した結果: normalizeName('a'+U+061C+'b') は長さ 3 で、U+061C が残り、isStoredNameValid は true。U+200B・U+2060・U+3164 も同じく残る。normalizeName(U+200B) は '' でなく 1 文字の見えない名前になり、呼ぶ側（T8a）は空でないので、おまかせ名に置き換えない。Unicode の Bidi_Control は {U+061C, U+200E, U+200F, U+202A–202E, U+2066–2069} の 12 個で、D3 の一覧は U+061C を落としている（/\\p{Bidi_Control}/u.test('؜') は true）。実装は D3 の一覧のとおりで、開発者の誤りではない。ほかに、ねらった入力 30 万件で自分で回したファズでは、冪等・NFC・上限・除く文字の違反は 0 件だった。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {normalizeName, isStoredNameValid} from './src/core/text.js'; const o = normalizeName('a' + String.fromCodePoint(0x061c) + 'b'); console.log(o.length, o.codePointAt(1).toString(16), isStoredNameValid(o), JSON.stringify(normalizeName(String.fromCodePoint(0x200b))))\"",
      "suggestion": "仕様の直し（テックリード・リードQA）: D3 と V3 の一覧を `\\p{Bidi_Control}`（U+061C を含む）で書く。ゼロ幅の文字（U+200B・U+2060 など）だけになった名前を空として扱うかを決める（T8a のおまかせ名の条件）。V3 の一覧を広げると、古いセーブが読めなくなることがあるので、Phase1 のリリースの前（今）に決める。"
    },
    {
      "id": "SPEC-10",
      "severity": "low",
      "title": "AC-T1b-09 で errors.js を core-base の判定に足したのに、guidelines §7.1 の表と coverage.mjs の core-base の label には errors.js が無い（文書と表示の食い違い）",
      "where": "C:\\dev\\g_boxing\\tools\\coverage.mjs:44（label 'core/rng.js・hash.js・seeds.js・math.js・text.js'）、C:\\dev\\g_boxing\\docs\\tech\\guidelines.md:495（§7.1 の表の 1 行目）",
      "evidence": "CORE_BASE には 'errors.js' が入り、coverage/summary.md の「ファイルごとの下限」には src/core/errors.js が 100/95/100 の行として出る。label が使われるのはまとめて見る行の表示（coverage.mjs:286）だけで、core-base はファイルごとの行なので、いま画面に出る誤りは無い（申告の「表示には errors.js が出ない」はやや不正確。ファイルの行には出る）。guidelines §7.1 の表の下限の正には errors.js が無い。開発者は questions の 2 番目で聞いている。",
      "repro": "cd /c/dev/g_boxing && sed -n '32,46p' tools/coverage.mjs && sed -n 495p docs/tech/guidelines.md",
      "suggestion": "仕様の直し: guidelines §7.1 の表の 1 行目に core/errors.js を足す（テックリード）。合わせて coverage.mjs の core-base の label にも errors.js を足す（T1a-3 か次のタスクで、テックリードが許したとき）。"
    }
  ],
  "checked": [
    "範囲: 新しいファイルと変えたファイルは、allowedPaths の中だけだった（src/core 7 つ、src/config 9 つ、golden_rng.json、golden.mjs、builders.js、unit のテスト 7 本、coverage.mjs と coverage.test.js）。git status と git diff HEAD で確かめた。package.json・.gitignore・tsconfig×3・.gitattributes は HEAD から変わっていない（package.json の最後の変更は 623c9f5）",
    "範囲の外の先取りは無い: builders.js は export {} だけの骨格で、makeBoxer・makeMatchInput は無い。正規分布の近似、試合エンジン、?selftest=1 も無い",
    "範囲の中で作っていないものは無い: T1_spec §2.1 の作るもの（types・errors・rng・hash・seeds・math・text、config の 9 つ、golden_rng.json、golden.mjs、builders、unit のテスト）は全部ある",
    "AC-T1b-01: types.js から見出しのコメントを除いた 302 行の空でない行が、03 §2.1〜§2.3 の ```js ブロックの 302 行と完全に一致した（スクリプトで比べ、差は 0）。コピーの中で、tsc が複数行の型（ChoicePrompt.view、MatchState.ch・mk、FighterRuntime.tally）と 1 行に並んだ @property（EffectCond・EligibleCond）を読めることを確かめた。わざと型を誤った 11 か所が、全部期待どおりの型の誤りになった",
    "03 §3.1 との一致（hash.js）: fnv1a32 は UTF-16 の 1 単位を下位 8bit → 上位 8bit で入れ、ASCII でも 0x00 を入れる。hash32 は keyOf → U+001F でつなぐ → FNV-1a → (h1^0x9e3779b9) を初期値に 2 回目 → fmix32。fmix32 の定数は 03 と同じ。keyOf は安全な整数を 10 進にし、文字列は /[^\\x20-\\x7e]/ で拒む。hashBytes は FNV-1a を 1 バイトずつ → fmix32。hex32(u8) は hashBytes の小文字 0 埋め 8 桁。checksum32 は fnv1a32 → fmix32 の小文字 8 桁",
    "03 §3.1 との一致（seeds.js・rng.js）: STREAMS は 03 の 16 種と同じ順・同じ値で、simBot・simFork は無い。deriveSeed は hash32(worldSeed >>> 0, stream, ...ids)。seedToCode は Crockford base32（0-9A-HJKMNP-TV-Z）の 7 文字を上の桁から並べ、8 文字目は 7 文字の値の和 mod 32。codeToSeed は、文字列でない値を含むどんな入力でも投げずに null を返す。mulberry32 の式は 03 と 1 字も違わない。int は 03 の式の前に検査を足しただけ。weighted は「x<累積」の最初の添字で、重み 0 を選ばない形に同値になっている",
    "math.js の export は clamp・lerp・detExp・detLog・logistic の 5 つだけ。core と config には LINT-08 の禁止 API が無い（grep で確かめた。コードの中で当たったのは text.js の .normalize と Intl.Segmenter だけで、どちらも例外として許されている）",
    "text.js: 順序は「除く → NFC → 空白（U+2028・U+2029 → U+0020、/(\\s)\\s+/ で最初の 1 文字を残す、trim）→ 書記素で切る → trimEnd」。ロケールは 'ja' で固定し、16 個で数えるのを止める。isStoredNameValid は長さ 64 と、Cc・D3 の双方向の制御文字・U+FEFF だけを見る。自分で回したファズ（ハングルの字母、インドの文字の合成、ccc の違う結合文字、ZWJ、国旗、空白の各種、除く文字、孤立したサロゲート、NFC の単独の分解を混ぜた 30 万件）で、冪等・NFC・64・16・除く文字・前後の空白・空白の続きの違反は 0 件",
    "config/ の雛形は 9 つで、export の名前は FIGHT・CAREER・TIMING・UI・AUDIO・STORAGE・BUDGET・BACKUP・PORTRAIT（ファイル名を大文字にしたもの）。中身は Object.freeze({})。持ち主のコメントは guidelines §5.5 と同じ（fight=T2a、career=T3、timing=T2c、ui=T4、audio=T7、storage=T4、budget=T4、backup=T3b、portrait=T6）",
    "規約（guidelines §5・§9）: 全ファイルの先頭に // @ts-check がある。export には JSDoc がある。named export だけ。src に console の直接の呼び出しが無い。空の catch が無い（golden.mjs の catch は中身あり）。ファイルは最大 323 行。コメントは日本語。core の import は core/ の中だけ（依存方向）。120 字を超える行は types.js の 7 行だけ（SPEC-06）",
    "tools/golden.mjs: コピーで 2 回回し、sha256 は ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7 で、コミットされる fixture と同じバイト列だった。CR は 0 個で、末尾は改行。--rng --rng は 1 回だけ書く。--fight と rng（-- 無し）は使い方を出して exit 2。書く先は FIXTURES_DIR/golden_rng.json だけ。TARGETS の形で --fight を足せる",
    "AC-T1b-02〜04 の中身: hash32 の組は 27 組で、0・MAX_SAFE_INTEGER・−1・''・STREAMS の 16 種を含む。first5 は 4 つの種で float64 の 16 桁。checksum32 は空・ASCII・日本語・🥊・孤立したサロゲート・NUL・1 万単位。FNV-1a の公開値（'a'=0xe40c292c など）との突き合わせは hashBytes で行っている",
    "コピーで npm ci の後に `npm run check -- --skip=e2e` を回し、exit 0（① lint は合格で、LINT-11 の既知の警告 2 件だけ。② ユニット quick＋カバレッジは合格。core の 6 ファイルは行・分岐・関数が全部 100.0、core/** 全体は 7 ファイルで 100/100）。TEST_TIER=full で新しい 7 本をそれぞれ回し、全部合格（rng 0.9 秒、hash 0.7、seeds 0.5、math 2.0、text 10.0、errors 0.5、types 0.4。full の件数は 1,000,000 回・20,000 件・200,000 点）",
    "coverage.mjs の差分は CORE_BASE に 'errors.js' を足して 3 行に折り返しただけ。coverage.test.js の差分は 2 行（'src/core/errors.js' と ['src/core/errors.js','core-base']）だけ",
    "deviations が正直か: 申告の 19 項目のうち、誤りの code の名前、dailySeed の 8 桁の文字列、seedToCode の InvariantError、normalizeName の name-type、logistic を ±700 に収めること、rngFromState の検査、detLog の定義域、サロゲートを 1 回の置換で除くこと、Cc を空白にしないこと、U+2000・U+2001 の NFC、hash-input、合計が有限でない重み、pickWeighted に if を置かないこと、coverage.mjs の折り返し、config・golden のテストが無いこと、types.js の 120 字を、コードと突き合わせて申告どおりと確かめた。申告に無かったのは SPEC-01（rng.int の TypeError）と SPEC-02（logistic の型の変換）。申告の「core-base の label のため表示に errors.js が出ない」はやや不正確で、ファイルごとの行には errors.js が出る（SPEC-10）",
    "03 の写しのとおりの振る舞いなので指摘にしなかったもの: hash32() と hash32('') が同じ値（どちらも鍵は空の文字列）、fnv1a32(123) が offset basis を返し fnv1a32(null) が TypeError（入力を検査しない内部の関数として 03 のまま export している）"
  ],
  "notChecked": [
    "E2E（指示により回していない）と、WebKit・JavaScriptCore で golden_rng.json と同じ値が出るか（T1c の範囲。QR-025）",
    "開発者の壊し試験の 32 件は回し直していない（BREAK の観点）。detExp・detLog の精度は、テストの合格と 1 の近くの境界の点のテストの名前を見ただけで、自分では測り直していない（DET の観点）",
    "text.test.js の 141 行より後と math.test.js の 81 行より後は、テストの名前と構成を見ただけで、本文を 1 行ずつは読んでいない",
    "コピーの中で check の段の表が「full に倒した: git diff HEAD が失敗した（unable to read 01eb727…）」になった。ほかのエージェントがコミットしている間に .git をコピーしたためとみられ、T1b の欠陥ではない。ただし、開発者の quick の段の行を、そのままの形では再現していない（試合のテストはまだ無いので、結果は変わらない）",
    "自分のスクラッチのコピー（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SPEC\\repo）に、型の確かめ用の test/zz_scratch/typeprobe.js を作った（わざと型の誤りを入れたファイル）。そのため、このコピーでは今後 tsc -p tsconfig.node.json が赤になる。C:\\dev\\g_boxing には何も作っていない。check の緑の証拠（check1.log）は、このファイルを作る前に回したもの",
    "1 万字の checksum32 や 100 万字の normalizeName の時間を、手元の遅い端末（実機）で測ること"
  ]
}
```

## 最後のテキスト

Now let me diff types.js against 03 programmatically.
