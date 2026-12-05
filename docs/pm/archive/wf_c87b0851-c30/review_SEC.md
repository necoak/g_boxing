# review:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-aab714777ea25833b
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:26:30.936Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SEC-01",
      "severity": "high",
      "title": "WebKit（JavaScriptCore）で、孤立した上位のサロゲートの直後に U+FC00〜U+FFFF があると、normalizeName が孤立したサロゲートと U+FEFF を除かない。isStoredNameValid も U+FEFF を見逃すので、V3 の判定がエンジンで食い違う",
      "where": "src/core/text.js:19（REMOVED_CHARS の u フラグの正規表現）・:25（STORED_FORBIDDEN）、AC-T1b-08（孤立したサロゲート・U+FEFF が無い）、guidelines §4.3 D3・§4.4 V3",
      "evidence": "Playwright の WebKit（webkit-2248、UA は Version/26.0 Safari/605.1.15）と Chromium 145 で、about:blank に text.js を読み込んで確かめた（通信なし）。\n(1) 'a'＋U+D800＋U+FEFF＋'b' の normalizeName の出力の単位: WebKit は [61 d800 feff 62]（孤立したサロゲートと BOM が残る）、Chromium は [61 62]。isStoredNameValid の結果は、この出力にも同じ入力にも、WebKit は true、Chromium は false。\n(2) 後続の単位を BMP の全部で調べた。上位は U+D800・U+DA00・U+DBFF の 3 つ。WebKit では、REMOVED_CHARS を当てても上位のサロゲートが残る後続は fc00-ffff だった（U+FE0F の異体字セレクタ、U+FEFF、全角英数 U+FF01〜、半角カナ、U+FFFD を含む）。STORED_FORBIDDEN が見逃した除く文字は feff。Chromium ではどちらも「なし」。WebKit の u フラグの正規表現が、上位のサロゲートと U+FC00 以上の単位を 1 つのコードポイントとして読んでいるように見える（/^.{4}$/u が D800+FE0F で false になる）。\n(3) 狙った材料の性質テスト 2 万件の失敗: WebKit 4,676 件、Chromium 0 件（browser_sweep3.cjs）。別の材料での 2 万件では WebKit 1,223 件（browser_forbid.cjs）。\n開発者の性質テストは Node（V8）でしか動かないので、この誤りを捕まえられない。T1c の WebKit の確認もゴールデン値だけ。\n影響: 主な対象の iPhone Safari で、AC-T1b-08 の「孤立したサロゲート・U+FEFF が無い」が成り立たない。さらに、iPhone で作った名前（例 上位のサロゲート＋U+FEFF）は iPhone の V3 を通るのに、PC・Android の V3（isStoredNameValid）では false になる。そのため、書き出しファイルを別の端末で読み込むと「壊れている」で拒否される（データを移せない）",
      "repro": "作業の場所 W = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work、コピー R = 同じ場所の ...\\SEC\\repo（npm ci 済み）。\n1) cd W && node browser_lone2.cjs \"C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/SEC/repo\" → webkit の行 D800+feff・D800+fe0f・D800+ff21 に d800 が残る。isStoredNameValid_literal は webkit が true、chromium が false\n2) node browser_sweep2.cjs \"<R と同じパス>\" → 「REMOVED_CHARS で残る後続: fc00-ffff」「STORED_FORBIDDEN が見逃す除く文字: feff」（webkit だけ）\n3) node browser_sweep3.cjs \"<同じパス>\" → 「4676 / 0」（webkit）、「0 / 0」（chromium）\n4) 手で試すとき: Safari のコンソールで normalizeName('a' + String.fromCharCode(0xd800, 0xfeff) + 'b') を呼び、出力の charCodeAt を見る",
      "suggestion": "実装の直し: サロゲートや U+FEFF を単位で判定する正規表現に u フラグを使わない。次の案を WebKit と Chromium で確かめた（browser_sweep2.cjs・browser_sweep3.cjs の FIX_REMOVED・FIX_STORED）。どちらも全部の後続で残り 0、性質テスト 2 万件で失敗 0。\n- 除く: u フラグの無い 'g' の正規表現。中身は、Cc（U+0000〜001F・U+007F〜009F）・双方向の制御文字・U+FEFF の文字クラス、または「上位のサロゲート（後ろに下位が続かないもの）」、または「下位のサロゲート（前に上位が無いもの）」。後ろは否定の先読み、前は否定の後読みで書く。後読みは tech-lead の追記 ⑤ で使ってよい。\n- 保存の検査: STORED_FORBIDDEN も、u フラグの無い同じ文字クラスにする。\nテストの直し: 上位のサロゲートに U+FC00〜U+FFFF（特に U+FEFF・U+FE0F・U+FF21）が続く例を、text.test.js に足す（Node では今でも通るが、回帰の網になる）。T1c の自己診断と WebKit の E2E に、normalizeName と isStoredNameValid の固定の例を足す。\n仕様の直し: guidelines §4.3 D3（または §2 の互換性）に「core の正規表現で、サロゲートを u フラグで判定しない（JavaScriptCore の誤り）」と書く。実機の iOS Safari での再現は確かめていない（notChecked）"
    },
    {
      "id": "SEC-02",
      "severity": "high",
      "title": "normalizeName は入力全体に NFC をかけるので、結合文字の並べ替え（正準順序）が入力の長さの 2 乗で遅くなる。細工した数万字の貼り付けで、主スレッドが数秒から数十分止まる",
      "where": "src/core/text.js:40（切る前に入力全体へ normalize('NFC')）、test/unit/text.test.js:217-224（無害な 'あい'×500,000 だけを測っている）、T1_spec §2.1 ④（16 個で止めるのは書記素を数える所だけ）",
      "evidence": "結合クラスの違う結合文字を混ぜた入力で測った。'a' の後に U+0301（ccc 230）と U+0316（ccc 220）を交互に並べる形と、230 を N/2 個並べた後に 220 を N/2 個並べる形。\n- Node v22.23.4（perf2.mjs）の normalizeName: 交互の形は N=10,000 で 196 ms、20,000 で 372 ms、40,000 で 1,909 ms、80,000 で 8,376 ms、160,000 で 46,949 ms。後ろにまとめる形は 20,000 で 1,006 ms、40,000 で 3,642 ms、80,000 で 15,236 ms、160,000 で 42,662 ms。normalize('NFC') だけでも同じように伸びるので、原因は ICU の並べ替え。\n- 100 万字の交互の形は、600 秒たっても終わらなかった（perf1.mjs。打ち切った）。\n- WebKit（browser_perf.cjs）: 交互の形が 10,000 で 195 ms、20,000 で 772 ms、40,000 で 3,654 ms。Chromium は 40,000 で 1,221 ms。\n- 無害な 100 万字（'あい'）は Node 72 ms、WebKit 29 ms。ほかの 100 万字の形（ハングル・国旗・ZWJ の列・GB9c・Prepend・U+FEFF・U+2028 など）は、どれも 160 ms 以内だった。\n名前の入力欄の上限（maxlength）は docs のどこにも無い（grep で 0 件）。LINT-13 も maxlength を求めていない（tools/check.mjs:673-）。テックリードの「100 万字で 1 秒以内」は成り立たない。開発者の申告（AC-T1b-08 の「100 万字の入力でも 1 秒以内」）は、無害な入力でしか確かめていない",
      "repro": "cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work && node perf2.mjs（N ごとの ms を出す。160,000 まで約 3 分）。WebKit では node browser_perf.cjs \"C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1b/SEC/repo\"。手で試すとき: const s = 'a' + String.fromCharCode(0x301, 0x316).repeat(20000); const t = performance.now(); normalizeName(s); console.log(performance.now() - t)",
      "suggestion": "実装の直し: NFC の前で、処理する長さに上限を設ける。たとえば、除いた後の文字列を、出力に要る分（UTF-16 で 64 の数倍）＋次の「安定な starter」（ccc=0 かつ NFC_QC=Yes）の手前で切ってから NFC にする。または、非 starter の連続を数えて上限を超えた所で止める（UAX #15 の stream-safe の 30 が目安）。どちらの形でも、AC-T1b-08 の性質（NFC・冪等・16 書記素・64 単位）を保ち、先頭の長い空白や除く文字の連続の後ろにある名前を失わないようにする（今の実装と出力が変わる場合は、仕様で決める）。\nテストの直し: 交互の ccc の結合文字 100 万字が 1 秒以内に終わるテストを足す（Node）。T1c の WebKit でも、小さめの N で同じ形を測る。\n仕様の直し: T1_spec §2.1 ④ と guidelines §4.3 D3 は、書記素を数える所の上限しか決めていない。「NFC の前に長さの上限を置く」を足す。二重の守りとして、04 と T8a で名前の入力欄に maxlength を付ける"
    },
    {
      "id": "SEC-03",
      "severity": "low",
      "title": "双方向の制御文字の一覧に U+061C（ARABIC LETTER MARK）が無い。normalizeName が残し、isStoredNameValid も通す",
      "where": "src/core/text.js:19・25、guidelines §4.3 D3・§4.4 V3、T1_spec AC-T1b-08 の一覧（U+202A〜202E・U+2066〜2069・U+200E・200F）",
      "evidence": "forbid.mjs で、0〜U+10FFFF のうち Unicode の Bidi_Control の性質を持つものを調べた。'a'＋その文字＋'b' に normalizeName をかけて残ったものは U+061C だけ。isStoredNameValid('a'＋U+061C＋'b') は true。WebKit・Chromium でも同じく残る（browser_perf.cjs の alm と almValid）。U+061C は、除いている U+200F（RLM）と同じ種類の書式の文字で、周りの記号の向きを変えうる。実装は仕様の一覧どおりなので、仕様の穴",
      "repro": "cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work && node forbid.mjs → 「Bidi_Control で残るもの: U+061C  isStoredNameValid(a+U+061C+b)= true」。手で試すとき: normalizeName('a' + String.fromCharCode(0x61c) + 'b').length === 3",
      "suggestion": "仕様の直し: guidelines §4.3 D3・§4.4 V3 と T1_spec の一覧に U+061C を足す（Unicode の Bidi_Control と同じ集合にする）。実装は REMOVED_CHARS と STORED_FORBIDDEN に 1 文字足すだけ。SEC-01 の直しと同じく、u フラグの無いクラスに入れる。足すと V3 が厳しくなるので、F1 の凍結の前に決める"
    },
    {
      "id": "SEC-04",
      "severity": "low",
      "title": "見えない文字だけの名前が '' にならない（おまかせ名に替わらない）。結合文字を 60 個あまり積んだ 1 書記素も通る",
      "where": "src/core/text.js:38-43（normalizeName）、guidelines §4.3 D3（「空になったらおまかせ名」）",
      "evidence": "forbid.mjs で調べた。Default_Ignorable_Code_Point の文字 1 つだけの名前のうち、normalizeName が '' にしないものが 4,162 個あった（例 U+00AD・U+034F・U+115F・U+1160・U+180B〜180F・U+200B、異体字セレクタ、タグ文字）。normalizeName(U+200B) は U+200B（長さ 1）、normalizeName(U+3164×3)（ハングルの埋め字）は長さ 3。どちらも isStoredNameValid は true。'a'＋（U+0301・U+0316）×31＋U+0301 は、長さ 63・1 書記素で通る（上下の行に重なって描かれる）。仕様どおりの振る舞いで、害は自分の画面と、読み込んだファイルの表示が崩れる程度",
      "repro": "cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work && node forbid.mjs → 「Default_Ignorable だけの 1 字の名前で \"\" にならないもの: 4162 個」。手で試すとき: normalizeName(String.fromCharCode(0x200b)) が '' でないこと",
      "suggestion": "仕様の直し（企画オーナー・04 と相談）: 次のどちらかを決める。(a) 見える文字（Default_Ignorable・空白・埋め字の外の文字）が 1 つも無ければ '' として扱う。(b) 書記素あたりの結合文字の数に上限を置く。04 の表示側（名前の欄の overflow の切り取り）でも受ける。今の T1b の範囲では直さなくてよい（T8a か仕様の決定の後）"
    },
    {
      "id": "SEC-05",
      "severity": "low",
      "title": "deriveSeed は世界シードを >>> 0 で黙って uint32 にするので、NaN・文字列・null・小数・安全でない整数が別の種に衝突する（hash32 の鍵の検査の外を通る）",
      "where": "src/core/seeds.js:39（03 §3.1 の定義どおり）",
      "evidence": "hash_probe.mjs で確かめた。deriveSeed(NaN,'fight',1)、deriveSeed('abc','fight',1)、deriveSeed(0,'fight',1) は同じ値（3027948625）になる。deriveSeed(2^53+2,'fight',1) は deriveSeed(2,'fight',1) と同じ。deriveSeed(1.5,'fight',1) は投げない。codeToSeed の null を確かめずに渡すと、世界シードは黙って 0 になる。ほかにも、hash32() と hash32('') が同じ値、hash32(1,'fight',1) と hash32('1','fight','1') が同じ値になる。後の 2 つは 03 §3.1 の「安全な整数 → 10 進の文字列」の定義どおり。一方、rngFromState は uint32 でない値で InvariantError を投げる。同じ種類の入力で、扱いがそろっていない",
      "repro": "cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work && node hash_probe.mjs → 「deriveSeed(NaN,\"fight\",1) → 3027948625」「deriveSeed(\"abc\",\"fight\",1) → 3027948625」「hash32() === hash32(\"\"): true」",
      "suggestion": "仕様の直し（F1 の凍結の前にテックリードが決める）: deriveSeed の worldSeed は、0〜0xFFFFFFFF の整数でなければ InvariantError にする（rngFromState とそろえる）。-1 のような負の整数を受けるかも決める（今のゴールデン値の deriveSeed には worldSeed −1・4294967301 の例があるので、変えるならゴールデン値も作り直す）。hash32 を引数なしで呼んだら投げる。数と数字の文字列が同じ鍵になることを、03 §3.1 と hash32 の JSDoc に書く"
    },
    {
      "id": "SEC-06",
      "severity": "low",
      "title": "rng.int の誤りの文が lo・hi をそのまま埋め込む。Symbol では InvariantError の代わりに TypeError になり、toString の副作用も走る。利用者の文字列が記録に残りうる",
      "where": "src/core/rng.js:67（`int の範囲が正しくない（lo=${lo}, hi=${hi}）`）",
      "evidence": "rng_msg.mjs で確かめた。int(Symbol('x'), 1) は TypeError（Cannot convert a Symbol value to a string。code なし）になる。int({toString(){throw …}}, 1) は、その toString の Error がそのまま出る。int('山田太郎', 1) は InvariantError で、文に「lo=山田太郎」が入る。hash.js の keyOf は、誤りの文に鍵の中身を入れず、型だけを書く（guidelines §5.7 の考え。hash.js:56 のコメント）。rng はこの方針とそろっていない。どの場合も、乱数は引く前に投げている（列はずれない）",
      "repro": "cd C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work && node rng_msg.mjs → 「int(Symbol(), 1) → throws TypeError undefined」",
      "suggestion": "実装の直し: 誤りの文には typeof と、数のときだけ値を入れる（例 Number.isFinite で数か確かめてから書く）。どの入力でも InvariantError('rng-int-range') になることを rng.test.js で確かめる（Symbol・toString で投げるオブジェクト）"
    }
  ],
  "checked": [
    "SEC のコピー（...\\impl_T1b\\SEC\\repo。npm ci 済み）で npm run check -- --skip=e2e を回した。exit=0。lint（tsc×3・dist の検査を含む）は合格、ユニットの quick とカバレッジも合格。合計 43.5 秒（ログは ...\\SEC\\work\\check_run1.log）。提出の直前に、作業ツリーの src/core/*.js・src/config/*.js・tools/golden.mjs・tools/coverage.mjs・text.test.js・hash.test.js・golden_rng.json がコピーと同じバイト列であることを cmp で確かめた",
    "dist/index.html: CSP のメタは charset の次にあり、文字列は guidelines §4.2 の本番のものと同じ。script-src の sha256 を、インラインの script 1 本の本文から別に計算した値（GwmkCJnw…）と突き合わせて一致した（csp_check.mjs）。T1b のコードはまだ dist に入っていない（Segmenter・normalize(・GameError・checksum32・mulberry32 の定数は 0 件）。http://・https://・__reload・fetch(・EventSource も 0 件",
    "開発用サーバー（コピーで 127.0.0.1:5230、--root dist）: 次のパスはどれも 404 か 400 になった。大文字小文字、末尾のドットと %20、..%2f、%2e%2e、%252e%252e（二重エンコード）、..%5c と %5c..%5c（400）、/../、/./、::$DATA、8.3 の名前、/src/、/.git/config、/dist/、%00（400）、%2f と //。POST・PUT・DELETE・OPTIONS・TRACE・PATCH・PROPFIND・CONNECT は 405。応答に Cache-Control: no-store と nosniff が付く。ディレクトリの一覧は出ない。配信される build-report.json に、手元のパスや利用者の名前は入っていない（serve.mjs は T1b で変わっていない）",
    "tools/golden.mjs: import するのは node:fs・node:path・node:url・src/core・tools/entry.mjs だけで、通信の API は無い。書く先は FIXTURES_DIR（test/fixtures）と固定のファイル名だけ。--../x・--__proto__・--constructor・--・rng・--RNG・--fight は終了コード 2 で、何も書かない。コピーで作り直すと sha256 ad756507… で、作業ツリーの fixture と同じバイト列になった。LF で末尾に改行があり、CR は 0 個。--rng --rng も同じ 1 ファイルを書く。外に書かないことは、コードを読んだのと git status で確かめた（find -newer はコピーで時刻が変わったので判断に使っていない）",
    "hash32 は次のどれでも InvalidDataError('hash-key') を投げた: é・あ・U+001F・U+007F・孤立した U+D800 と U+DC00・絵文字・NUL・タブ・U+0080・U+212A、String のオブジェクト・toString を持つオブジェクト・Symbol・BigInt・1e21・0.1。誤りの文に鍵の中身は入らない。正規表現は u フラグを使っていないので、SEC-01 の WebKit の誤りは当たらない",
    "checksum32 の JSDoc（hash.js:113）に「偶然の破損を見つけるためのもので、暗号のハッシュではない（改ざんは防げない）」とある。hashBytes の JSDoc（hash.js:88）にも同じ趣旨がある。checksum32 は孤立したサロゲートの並びでも投げず、文字列でない値には InvalidDataError('hash-input') を投げる",
    "codeToSeed は次のどれでも投げずに null を返した: null・undefined・数・オブジェクト・配列・Symbol・BigInt・String のオブジェクト・取り出しで投げる Proxy・NUL 入り・全角・'toString'・'construc'。dailySeed は末尾の改行と全角の数字を InvariantError にする",
    "どのコードポイント（0〜U+10FFFF、サロゲートを除く）に NFC をかけても、除く文字（Cc・双方向の制御文字・U+FEFF）は新しく現れない（0 件）",
    "Node で、除く文字・結合文字・空白・サロゲート・ハングル・ZWJ・国旗を混ぜた狙った性質テストを 20 万件回して、失敗 0 件。確かめた性質: 除く文字と孤立したサロゲートが無い、NFC、冪等、64 単位以下、isStoredNameValid が true、前後に空白が無い、空白の連続が無い（forbid.mjs）。Chromium でも 2 万件で 0 件",
    "リードQA M-5 の例（'か'＋U+0001＋U+3099、'e'＋U+D800＋U+0301）は、WebKit でも U+304C と U+00E9 になった",
    "並べ替えの起きない 100 万字の入力は、どれも 160 ms 以内に終わった（Node）。ハングルの L・V・T と L だけ、国旗、ZWJ の列、GB9c の結合子音、Prepend、U+FEFF、U+200E、U+2028（118 ms）、全角の空白、U+0344、U+1D15E、互換漢字",
    "新しい 29 ファイル（src/core・src/config・tools/golden.mjs・tools/coverage.mjs・test/unit の 7 本・builders.js・golden_rng.json・coverage.test.js）に、生の制御文字・双方向の制御文字・幅 0 の文字・BOM・CR・U+2028 と U+2029 が入っていない（rawscan2.mjs）",
    "LINT-08 の例外は src/core/text.js の Intl.Segmenter と normalize だけに限られている（check.mjs の 838〜845 行。ほかの Intl. は text.js でも誤りになる）",
    "normalizeName の誤りの文は入力の中身を含まない。config の 9 ファイルは Object.freeze({}) とコメントだけで、URL や外部の参照は無い"
  ],
  "notChecked": [
    "実機の iOS Safari と、下限の Safari 16.4 では確かめていない。SEC-01・SEC-02 の WebKit の結果は、Windows 上の Playwright の WebKit（webkit-2248、UA は Version/26.0）で得たもの。JavaScriptCore の同じ誤りが実機にもあるかは、T1c の実機の確認か E2E で確かめる必要がある",
    "Firefox（対象外のはずだが確かめていない）",
    "E2E（指示どおり回していない）",
    "dev ビルド（--dev）の CSP とライブリロード（T1b で変わっていないので見ていない）",
    "0.0.0.0 で待ち受けて LAN の別の端末から確かめること",
    "100 万字の交互の形の最後までの時間（600 秒で打ち切った）",
    "SEC-02 の直し方の案（NFC の前で切る）の正しさと速さは確かめていない。SEC-01 の案は WebKit と Chromium で確かめた",
    "後始末: tar でコピーしている最中に .git が書き換わったので、壊れた .git の写しを C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC\\work\\git_broken1 に移して残した（消していない）。SEC\\repo の dist・coverage・node_modules と golden の作り直しは、どれもコピーの中だけ"
  ]
}
```

## 最後のテキスト

Now run the check in the background while I read serve.mjs and the lint rules.
