# review:DET（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-ac4d6cb5d83ae839c
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:25:28.713Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "DET-01",
      "severity": "medium",
      "title": "detExp・logistic のゴールデン値（16 点・9 点）が疎で、出力のビット列を変える書き換えをテストが見逃す（full でも緑）",
      "where": "test/fixtures/golden_rng.json の detExp・logistic（tools/golden.mjs の EXP_INPUTS・LOGISTIC_INPUTS）、test/unit/math.test.js『detExp・detLog・logistic の出力のビット列は固定値と一致する』。AC-T1b-02、QR-025、AC-T1c-07",
      "evidence": "src/core/math.js の EXP_DEGREE を 14→13 にした写しで、TEST_TIER=full の T1b の 7 ファイルは『# tests 123 / # pass 123 / # fail 0』。それでも detExp の出力は、[−700, 700] の一様な 100,000 点のうち 203 点（0.2%）でビット列が変わる。ゴールデン値の 16 点では 0 点。logistic は [−40, 40] の 100,000 点のうち 95 点で変わり、ゴールデン値の 9 点では 0 点。Horner の書き方を `p = 1 + (r / n) * p` に変えた場合も、100,000 点のうち 46 点で変わり、ゴールデン値では 0 点、math.test は fail=0。EXP_DEGREE=16 も同様にテストは緑のまま。detLog の LOG_TERMS の 11・14 はビット列を変えなかった（同値の変異）ので、主張は detExp・logistic に限る。これらの値は予想勝率（GDD §5.2）・AI リーグ（§7.3）に使われる。ゴールデン値の役目は、版をまたいだ一致の変化を捕まえることと、T1c で WebKit の値と突き合わせること（QR-025）。疎な 16 点では、0.2% の点だけが変わる違いを捕まえられない。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/DET; D=$S/re01v（新しい名前で作る）; mkdir -p \"$D\" && cd /c/dev/g_boxing && tar -cf - src test package.json | (cd \"$D\" && tar xf -) && cd \"$D\" && cp src/core/math.js src/core/math_base.js && sed -i 's/const EXP_DEGREE = 14;/const EXP_DEGREE = 13;/' src/core/math.js && TEST_TIER=full node --test test/unit/math.test.js | grep -E '^# (pass|fail)'   → fail 0。続けて: node --input-type=module -e \"import {detExp as a, logistic as la} from './src/core/math_base.js'; import {detExp as b, logistic as lb} from './src/core/math.js'; import {createRng} from './src/core/rng.js'; import {readFileSync} from 'node:fs'; const r=createRng(0x1234); let d=0; for(let i=0;i<100000;i++){const x=-700+1400*r.next(); if(!Object.is(a(x),b(x))) d++;} const G=JSON.parse(readFileSync('test/fixtures/golden_rng.json','utf8')); console.log(d, G.detExp.filter(c=>!Object.is(a(c.x),b(c.x))).length, G.logistic.filter(c=>!Object.is(la(c.x),lb(c.x))).length)\"   → 203 0 0。補助: $S/scripts/mut_math.mjs（9 種の変異と 10 万点の要約）",
      "suggestion": "fixture に関数ごとの要約値を 1 つずつ足す。例: detExpDigest = {seed, n: 10000, hex}。中身は createRng(seed) で作った 1 万点の入力について、出力の float64 のビット列を fnv1a32 か hashBytes で畳んだ値。detLog と logistic も同じ形にする。テストは作り直さずに要約値の一致を見る。入力の作り方は 03 §3.2 の演算だけにする（Math.pow・** を使わない。例 −700 + 1400·next()）。そうすれば T1c の自己診断と WebKit の E2E で同じ要約値を計算でき、QR-025 の突き合わせが 16 点から 1 万点に強まる。費用は Node で数十 ms。"
    },
    {
      "id": "DET-02",
      "severity": "low",
      "title": "ゴールデン値の配列を空にしてもテストが落ちない（int・weighted ほか 9 つ。件数と必須の組の検査が無い）",
      "where": "test/unit/rng.test.js『int・weighted の固定の出力と一致する』、math.test.js（logistic）、seeds.test.js（deriveSeed・dailySeed・seedToCode）、hash.test.js（fnv1a32・fmix32・hashBytes）。どれも `for (const c of GOLDEN.x)` の形。AC-T1b-02",
      "evidence": "fixture の rng.int・rng.weighted・logistic・deriveSeed・seedToCode・fnv1a32・fmix32・hashBytes・dailySeed を同時に [] にした写しで、hash・rng・seeds・math の 4 ファイルは『# tests 80 / # pass 80 / # fail 0』。1 つずつ空にした場合も、落ちるのは hash32（4 件）・checksum32・rng.first5・detExp・detLog（各 1 件）だけ。この 5 つには件数か入力の存在の検査がある。ほかの手当て: int・weighted は手計算のテスト（createRng(1) の int(1,6)=4、境界の状態）で、hash32(1,'fight',1)=0x68035f28 は seeds・hash の固定の値で、fnv1a32・fmix32・hashBytes は公開値で押さえてある。そのため実装を壊せば多くは落ちる。欠けているのは、fixture の側の件数と必須の組の検査だけ。例えば AC-T1b-02 が名指しする int の幅 2^32・安全な整数の下端・weighted の重み 0 の組を消しても気づかない。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/DET; D=$S/re02v; mkdir -p \"$D\" && cd /c/dev/g_boxing && tar -cf - src test package.json | (cd \"$D\" && tar xf -) && cd \"$D\" && node -e \"const fs=require('fs');const p='test/fixtures/golden_rng.json';const g=JSON.parse(fs.readFileSync(p,'utf8'));g.rng.int=[];g.rng.weighted=[];g.logistic=[];g.deriveSeed=[];g.seedToCode=[];g.fnv1a32=[];g.fmix32=[];g.hashBytes=[];g.dailySeed=[];fs.writeFileSync(p,JSON.stringify(g,null,2)+'\\n')\" && node --test test/unit/hash.test.js test/unit/rng.test.js test/unit/seeds.test.js test/unit/math.test.js | grep -E '^# (tests|pass|fail)'   → pass 80 fail 0。1 つずつの版: node $S/scripts/vacuous.mjs <コピーの根>",
      "suggestion": "各キーに最小の件数と必須の組の検査を足す。detExp に既にある『入力は境界を含む』と同じ形にする。例: rng.int に {lo:0,hi:4294967295} と {lo:-9007199254740991} の組があること、rng.weighted に重み 0 を含む組があること、logistic に ±700・±1000 があること、deriveSeed に sim 専用の名前があること、seedToCode に 0 と 0xFFFFFFFF があること。"
    },
    {
      "id": "DET-03",
      "severity": "low",
      "title": "logistic だけが数でない引数を黙って数に変える（null→0.5、'5'→0.993、true→0.731、[]→0.5）",
      "where": "src/core/math.js logistic（clamp の Math.max が ToNumber してから detExp に渡す）",
      "evidence": "detExp・detLog は typeof で数でない値を InvariantError('math-domain') にする。logistic(null)=0.5、logistic('5')=0.9933071490757153、logistic(true)=0.7310585786300049、logistic([])=0.5 は投げない。logistic(undefined) は投げる（NaN になるので）。logistic(10n) は InvariantError ではなく TypeError。値はエンジンの間で同じ（ToNumber は仕様で決まる）なので、決定性は壊れない。ただし、JSON から読んだ能力値が文字列のまま入ったような誤りを、もっともらしい確率に変えて隠す。開発者の deviations は『NaN だけは InvariantError』としか書いていない。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {logistic} from './src/core/math.js'; console.log(logistic(null), logistic('5'), logistic(true), logistic([]))\"   → 0.5 0.9933071490757153 0.7310585786300049 0.5（読むだけ。ツリーは変えない）",
      "suggestion": "logistic の先頭で `typeof x !== 'number' || Number.isNaN(x)` を InvariantError('math-domain') にする（detExp と同じ扱い）。テストに null・'5'・true・BigInt を足す。"
    },
    {
      "id": "DET-04",
      "severity": "low",
      "title": "int の誤りの文が lo・hi をそのまま埋め込むので、Symbol で TypeError になり、オブジェクトでは利用者の toString が走る",
      "where": "src/core/rng.js checkIntRange（`int の範囲が正しくない（lo=${lo}, hi=${hi}）`）",
      "evidence": "createRng(1).int(Symbol(), 1) は InvariantError ではなく『TypeError Cannot convert a Symbol value to a string』を投げる。toString に副作用を持つオブジェクトを渡すと、誤りを作る途中でその toString が走る（副作用を確かめた）。guidelines §5.6 の境界では InvariantError を code で見分ける前提なので、種類がぶれる。weighted と hash32 の誤りの文は、添字と typeof しか入れていない。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {createRng} from './src/core/rng.js'; try{createRng(1).int(Symbol(),1)}catch(e){console.log(e.constructor.name, e.message)}\"   → TypeError Cannot convert a Symbol value to a string",
      "suggestion": "誤りの文には typeof lo・typeof hi だけを入れる。数のときだけ値を入れるなら `typeof lo === 'number' ? lo : typeof lo` の形にする。テストに Symbol の引数を足す。"
    },
    {
      "id": "DET-05",
      "severity": "low",
      "title": "Intl.Segmenter のロケールを 'ja' に固定していることを、どのテストも確かめていない（'tr'・undefined に変えても緑）",
      "where": "src/core/text.js SEGMENTER_LOCALE、test/unit/text.test.js（テストの側の graphemes も 'ja' を直書き）",
      "evidence": "SEGMENTER_LOCALE を undefined にしても 'tr' にしても、text.test.js は『# pass 32 / # fail 0』。開発者の壊し試験の 'en' でも生き残った。この PC の既定のロケールは ja-JP（new Intl.Segmenter().resolvedOptions().locale）なので、undefined はここでは見分けようがない。書記素の規則は事実上ロケールに依らないので、今は実害は無い。ただし細目④は固定を決めており、これを守っているかは目で見るしかない。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/DET; D=$S/re03v; mkdir -p \"$D\" && cd /c/dev/g_boxing && tar -cf - src test package.json | (cd \"$D\" && tar xf -) && cd \"$D\" && sed -i \"s/const SEGMENTER_LOCALE = 'ja';/const SEGMENTER_LOCALE = 'tr';/\" src/core/text.js && node --test test/unit/text.test.js | grep -E '^# (pass|fail)'   → pass 32 fail 0",
      "suggestion": "テストの中で globalThis.Intl.Segmenter を一時的に包み、コンストラクタの引数（'ja' と granularity 'grapheme'）を記録する。normalizeName を 1 回呼んだ後に引数を確かめ、元に戻す。"
    },
    {
      "id": "DET-06",
      "severity": "low",
      "title": "仕様の直し: createRng・deriveSeed の世界シードは `>>> 0` で、undefined・NaN・文字列・小数を黙って別の種に潰す（hash32 が鍵の衝突を避けるために投げる方針と食い違う）",
      "where": "03 §3.1 の createRng（`seed >>> 0`）と deriveSeed（`hash32(worldSeed >>> 0, …)`）。実装（src/core/rng.js・seeds.js）は 03 どおりで、開発者も deviations で申告している",
      "evidence": "createRng(undefined).getState()=0、createRng('abc').getState()=0、createRng(NaN).next() は createRng(0).next() と同じ。deriveSeed(undefined,'fight',1) は deriveSeed(0,'fight',1) と同じ。deriveSeed(1.5,…) は (1,…) と、deriveSeed('7',…) は (7,…) と同じ。hash32 は小数・NaN・安全でない整数を『黙って変えると種が衝突しうる』として InvalidDataError にしている（keyOf のコメント）。しかし世界シードは `>>> 0` を先に通るので、この検査が効かない。壊れたセーブで世界シードが欠けると、種 0 の世界になり、それが一貫して再現されるので、破損が見えない。rngFromState は uint32 の整数でないと投げるので、入口ごとに扱いが違う。",
      "repro": "cd /c/dev/g_boxing && node --input-type=module -e \"import {createRng} from './src/core/rng.js'; import {deriveSeed} from './src/core/seeds.js'; console.log(createRng(undefined).getState(), createRng('abc').getState(), createRng(NaN).next()===createRng(0).next(), deriveSeed(undefined,'fight',1)===deriveSeed(0,'fight',1), deriveSeed(1.5,'fight',1)===deriveSeed(1,'fight',1), deriveSeed('7','fight',1)===deriveSeed(7,'fight',1))\"   → 0 0 true true true true",
      "suggestion": "仕様の直し（テックリード判断。F1 の前に決める）。案: 03 §3.1 で、createRng・deriveSeed の世界シードは数で、かつ安全な整数に限る（数でない・小数・NaN は InvariantError）と決める。負の整数と 2^32 以上は `>>> 0` を残す（既存のテストと fixture の −1・4294967301 を変えないため）。今のままにするなら、03 に『型の検査は呼ぶ側（セーブの検証 V○）が行う』と書いておく。"
    },
    {
      "id": "DET-07",
      "severity": "low",
      "title": "tools/golden.mjs の細目（LF・末尾の改行・キーの順・書く先・引数）を守っているかを見る自動のテストが無い（開発者の質問 3 への判断: 足すべき）",
      "where": "tools/golden.mjs（serializeGolden・parseGoldenArgs・writeGolden・FIXTURES_DIR）。test/tools/golden.test.js は無い",
      "evidence": "手で確かめた範囲では問題無い。LF のコピー・CRLF に変えたコピー・空白と日本語を含むパスのコピーのどれで回しても、出力は sha256 ad756507e49d8b5fb716baf7f18302081577026161ca33073b9825a64be2b0f7 で元の fixture と同じバイト列（2 回とも）。tools/ から相対で呼んでも、test/fixtures に書いた。T2a が --fight を足すとき、この性質を守っているかを見るのはレビューの目だけになる。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/DET; ls /c/dev/g_boxing/test/tools/ | grep -c golden   → 0（テストが無い）。性質の手での確かめ: cd $S/repo && node tools/golden.mjs && sha256sum test/fixtures/golden_rng.json（2 回）",
      "suggestion": "T2a（--fight を足すタスク）の範囲に test/tools/golden.test.js を入れる。テックリードが許せば今入れてもよい。見るもの: serializeGolden が '\\n' で終わり '\\r' を含まない、buildRngGolden() を 2 回呼ぶと serializeGolden が同じ、parseGoldenArgs([]) が ['rng'] になる、知らない引数で RangeError、FIXTURES_DIR が test/fixtures の下、TARGETS の file に区切り文字が無い。ディスク上の fixture は書き換えない。一時フォルダに書く口を引数で渡す。"
    }
  ],
  "checked": [
    "元のツリーの T1b のファイル（src/core・src/config・tools/golden.mjs・tools/coverage.mjs・test/unit の 7 本・builders・fixture・coverage.test.js）の sha256 は、コピーを作った時点と最後の時点で同じだった（途中で変わっていない）",
    "node_modules の無いコピー（DET/repo）で npm ci が成功（9 packages, 11s）。そのコピーで npm run check -- --skip=e2e は exit 0。lint・ユニット quick・カバレッジは合格で、core の 6 ファイルは 100/100/100、core/** 全体（7 ファイル）は 100/100",
    "空白と日本語を含むパス（DET/日本語 パス/repo）でも npm run check -- --skip=e2e は exit 0。node tools/golden.mjs は、根からの相対・絶対パス・tools/ からの相対のどれで呼んでも test/fixtures に書き、sha256 は ad7565…（isMainEntry の判定も正しい）",
    "dist の 2 回のビルドの一致: dist/index.html の sha256 は 89ce876f…で 2 回とも同じ。ただし今の dist は core を含まない（main.js → boot → version・strings_ja だけ）。そこで、core と config の 16 本を全部 import する入口を、build.mjs と同じ esbuild の設定（target・charset utf8・minify・legalComments none・LF のプラグイン）でまとめた。結果は LF・CRLF・CRLF でプラグイン無し・日本語パスの 4 通りとも sha256 0900b520… で同じ",
    "CRLF の壊し試験: コピーの src・test・tools の .js・.mjs・.html・.css・.json 218 本を CRLF にした。そのコピーでも dist/index.html は 89ce876f…で元と同じ。T1b の 7 本のユニットは 123 件合格（fixture が CRLF でも読める）。npm run lint も合格（LINT-11 の既知の警告 2 件だけ）。golden.mjs を回すと LF の ad7565…に戻る",
    "node tools/golden.mjs を 2 回: どちらも sha256 ad756507…で、元のツリーの fixture と同じバイト列（作り直しても差分 0）",
    "テストは golden.mjs を import せず、test/fixtures/golden_rng.json を読んで、その場で計算した値と比べている（作り直していない）",
    "golden_rng.json の形: BOM 無し、LF、末尾に改行 1 つ、CR 0 個。孤立した U+D800 と NUL は JSON の \\u エスケープで書かれていて生のバイトは無い（\\p{Cs} に当たらない）。浮動小数のゴールデン値は DataView による float64 のビッグエンディアンの小文字 16 桁（math.test も形を検査）。入力の x は 10 進の最短表記で、どのエンジンの JSON.parse でも同じ double になる（17 桁以下）",
    "golden_rng.json を build.mjs の設定の esbuild で束ねて評価した結果は、JSON.parse と deepStrictEqual で一致（esbuild は U+D800 を \\uD800、NUL を \\0 で出す）。check_dist.mjs の scanExternal（LINT-01）は、束ねた fixture にも core の束にも 0 件",
    "エンジンの間の一致（QR-025 の先取り。E2E ではなく Playwright のライブラリで about:blank、サーバー・ポート・test-results は使わない）: ゴールデン値 192 項目の照合は Node（ソース）・Node（minify した束）・WebKit 26.0・Chromium 145 のすべてで食い違い 0。10 万点の要約もすべて同じ値だった: detExp の一様 aaeba7e4、detLog の指数一様 c253272d、detLog の 1 の近く e90f5a27、logistic 3de8ce75、rng の混合 8890b86f、deriveSeed 5172a111、checksum32 6952c180。normalizeName の 2 万件（インドの文字の結合・絵文字・国旗・タグ列・ハングルを含む）の要約 28351c44 も 4 つで同じ。ブラウザの JSON.parse で読み直した fixture でも 192 項目一致",
    "file:// で開いた場合（日本語と空白を含むパスの HTML に束と fixture をインライン）: WebKit・Chromium とも 192 項目一致、要約も同じ",
    "core と config に禁止の API が無いことを目で見た: Math.random・Date・performance・Math[・**・toLocale*・localeCompare・sort・for-in・toFixed は 0 件。Math は imul・floor・round・min・max と定数 SQRT2 だけ（SQRT2 は仕様で正しく丸めた定数なので決定的）。Intl.Segmenter と .normalize('NFC') は text.js だけ。toLowerCase は seeds.js の ASCII の表の組み立てだけ（ロケールに依らない）。新しいファイルに目に見えない制御・書式の文字は無い",
    "LN2_LO の 21 桁の数値リテラル（20 桁を超えると丸めが実装に任される）は、仕様が許すどの丸め（20 桁目で切る・繰り上げる）でも同じ double（1.9082149292705877e-10）になる。LN2_HI は有効桁 20 で正しく丸められる",
    "detLog の精度: Object.is(detLog(1), 0) は true。1 ± k ulp（k ≤ 2000）・1 ± 1e−8〜1e−15・√2 の前後 2000 ulp・全指数の 2 の累乗の前後 2 ulp・ランダムな点 20 万個で、相対誤差の最大は 3.2e−16。√2 の継ぎ目と 2 の累乗の前後、隣り合う点の単調性も保たれる",
    "detExp: detExp(0)=detExp(−0)=1。x=±700 で k=±1010、2^k は正規化数で、結果 1.014e304・9.86e−305 も正規化数。(k+0.5)·ln2 の丸めの境目の前後 3 ulp と ±700 の隣で相対誤差の最大は 2.2e−16。単調性も保たれる",
    "rng: getState は常に uint32 の整数（テストと読みで確認）。getState → rngFromState の続きが一致する。int の幅 2^32 で lo + floor(next()·w) は丸めで hi+1 にならない（読みで確認）。不正な引数では乱数を引く前に投げる",
    "TEST_TIER=full で T1b の 5 ファイルを手で回した結果は 112 件合格（10.3 秒）。check は全ユニットを quick で回し、full は fight.*.test.js だけに渡す。T1b の full は guidelines §7.3 の verify（未作成）の役目なので指摘にしない",
    "100 万字の normalizeName の 1 秒の時間の検査: 普段 23〜54 ms。16 本の忙しいループとカバレッジ付きでも 48 ms で、余裕は約 20 倍。結合文字・除く文字・空白・ZWJ・100 万個の結合文字の 1 書記素の入力でも 36〜163 ms",
    "normalizeName の追加の乱打: 合成・並べ替え・書記素の境目が絡む部品（オリヤー・シンハラ・ミャンマー・カイティーの合成、U+0345、Hangul LV/LVT、U+212B・U+2126・U+F900 など）で 40 万件を試した。冪等・NFC・64 単位・16 書記素・isStoredNameValid・前後の空白の違反は 0 件",
    "seeds の DECODE は Object.hasOwn で引くので、プロトタイプの名前に当たらない。codeToSeed は Symbol・BigInt・String オブジェクトでも投げない（テストで確認）",
    "errors.js の name は文字列で書いてあるので、minify で名前が縮んでも記録の名前は変わらない",
    ".gitattributes の text eol=lf が test/fixtures/golden_rng.json・tools/golden.mjs・src/core・src/config・test/helpers に効いていて、どれも .gitignore の対象外。git の autocrlf=true（システムの設定）でも LF でチェックアウトされる",
    "開示: 元のツリーで、読むだけの git check-attr・git check-ignore・git config --get を実行した（許された一覧の status・diff・log・show・ls-files・rev-parse の外。ツリーと index は変えていない）。壊し試験はすべて DET の下のコピー（repo・repo_crlf・日本語 パス/repo・vac・vac_loc・vac_mut・vac_full13・re01〜re03）で行った。vac_mut の中に、変異用の math_m13.js・math_mh.js を作った（コピーの中だけ）"
  ],
  "notChecked": [
    "E2E は回していない（指示どおり。Playwright のライブラリで about:blank と file:// のページを開いただけ。ポートと test-results は使っていない）",
    "実機（iPhone Safari・Android Chrome）、ARM の CPU、iOS Safari 16.4 などの下限の版の JavaScriptCore での一致。WebKit は Playwright の Windows 版 26.0 だけで見た",
    "Firefox（firefox128 は esbuild の target にあるが、ブラウザが入っていない）",
    "古い ICU・Unicode の版での書記素の区切りの違い（GB9c のインドの文字の結合など）が normalizeName の出力を端末ごとに変える範囲。WebKit 26 と Node（ICU 78.3、Unicode 17.0）は一致した",
    "既定のロケールが ja 以外の環境。この PC の既定は ja-JP で、ユーザーの設定は変えられないので試していない",
    "Windows 以外の OS と、Node 22.23.4 以外の版での golden.mjs の出力と dist の一致",
    "types.js と 03 §2.1〜§2.3 の一致（AC-T1b-01。観点 SPEC の範囲として見ていない）",
    "full の tier を check・verify の段から回すこと（verify は未作成）。手で TEST_TIER=full を渡して確かめただけ",
    "T1c の src/data/selftestGolden.js（JS の定数に写すゴールデン値）が LINT-01 に引っかからない形で書けるか。T1c の範囲"
  ]
}
```

## 最後のテキスト

Meanwhile, let me read the tests.
