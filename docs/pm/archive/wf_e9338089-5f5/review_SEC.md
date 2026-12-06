# review:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a48315e9f4876222c
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T06:04:34.874Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SEC-01",
      "severity": "medium",
      "title": "① の tsc の網（⑤）が lib を名前の頭（lib.es）で許すので、ES2022 より新しい lib（lib.es2023〜・lib.esnext.*）が通る。src の .d.ts に `/// <reference lib=\"esnext\" />` を 1 行書くと純粋な層で Temporal.Now（壁の時計）が使え、npm run check（E2E を除く）が全段合格する（仕様の穴）",
      "where": "test/tools/check_tsc.test.js:67（outsideAllowed の `/^lib\\.(?:es|decorators)/`）。実装は次の仕様の文をそのまま写している: T1_spec §1.1 の T1a-5a ①（73 行）、AC-T1a-18 ①（105 行）、guidelines §4.9 の類 G（「名前が lib.es・lib.decorators で始まる lib」）",
      "evidence": "【前提】\n- 本物の lib のフォルダ（node_modules/@typescript/typescript-win32-x64/lib）には lib.es2023〜2025.* と lib.esnext.* がある（lib.esnext.temporal.d.ts を含む）。\n- lib.esnext.d.ts は `/// <reference lib=\"esnext.temporal\" />` を含む。\n- LINT-08 の禁止の語に Temporal は無い。今の src・test・tools に Temporal は 0 件。\n\n【測ったこと】場所は SEC\\exp1（SEC\\repo の写し。.git は無い）。core に、隣に .d.ts を持つモジュールを置いた（中身は repro）。\n- `node tools/check.mjs`: exit 0（LINT-01・05〜14 がどれも合格）。\n- `tsc -p tsconfig.core.json`: exit 0。\n- `--listFilesOnly` の一覧: lib.esnext.temporal.d.ts と src/core/sib.d.ts が出る。\n- `node --test --test-name-pattern=\"⑤\" test/tools/check_tsc.test.js`: exit 0（pass 1・fail 0）。\n- `SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e`: exit 0。① 合格、② 合格。\n  - core/** 全体のカバレッジは行 100.0・分岐 99.3（下限 90/80）。src/core/wall.js は分岐 66.7。\n  - 出力は SEC\\exp1_check_sib.txt。\n\n【対照】\n- sib.d.ts の reference の行だけを外すと、tsc core が exit 1: `src/core/wall.js(6,35): error TS2304: Cannot find name 'Temporal'.`\n  - 穴を開けているのは reference の 1 行。\n- 同じ形の .d.ts に次を書くと、⑤ は exit 1（網が効く）。\n  - `/// <reference lib=\"dom\" />`\n  - `/// <reference types=\"node\" />`\n  - src の外を指す `/// <reference path=\"../../test/types_probe/outside.d.ts\" />`\n- `lib=\"esnext\"` と `lib=\"esnext.temporal\"` だけが ⑤ を通った（後者は SEC\\exp1_t5_temporal.txt で exit 0）。\n\n【別の形も測った（今の exp1 からは戻したので、そのままでは再現できない）】\n- 形: src/types/clock.d.ts に reference を書き、core の JSDoc の `@typedef {import('../types/clock.js')}` で引く。\n- 結果: lint・tsc core・⑤ がどれも exit 0。\n- Temporal を typeof で囲んだ形では、npm run check（E2E 以外）も exit 0（SEC\\exp1_check_full2.txt）。\n\n【後ろ盾】\n- 実行時の後ろ盾は無い（決定性の穴。CSP は関わらない）。\n- Node v22.23.4 では typeof Temporal が 'undefined'。\n- typeof で囲んだ形は、ユニットとカバレッジを通る。\n- 囲まない形で ② が落ちた回はあるが、理由は「テストが import していないファイルがある」だった。ReferenceError で落ちることは確かめていない。\n\n【言えるのはここまで】\n- 主張は、静的な網（lint・tsc・⑤）とユニットの段まで。\n- wall.js は main.js から import していないので dist には入っていない。配る物の中で動くことは確かめていない。\n\n【類と範囲】\n- 類 G には入らない。G が外すのは .d.ts の declare。.d.ts の reference は、§4.9 G で「tsc の網のテストで塞ぐ」とした形で、その網を抜けている。\n- 開発者の実装は仕様の字面どおりで、穴は ① の網の物差し（仕様の文）にある。\n- T1a-5a の後退ではない（HEAD に ⑤ は無い）。\n\n【T1c-1 への効き方: 直に効く】\n- AC-T1c-16 は、src/types/globals.d.ts を tsconfig.core の include に足す。\n- globals.d.ts に `/// <reference lib=\"esnext\" />` を書いても ⑤ は通る。歯止めは「declare const の 3 行だけ」の文とレビューだけ。\n- config・data に隣の .d.ts を置く形も同じく効く。",
      "repro": "1. 作業ツリーの写しを作る（例: SEC\\repo を写し、node_modules はジャンクション）。次の 4 つのファイルを置く（行は「 / 」で区切った）。\n   - src/core/sib.js: `// @ts-check` / `export const BASE = 1;`\n   - src/core/sib.d.ts: `/// <reference lib=\"esnext\" />` / `export declare const BASE: number;`\n   - src/core/wall.js: `// @ts-check` / `import { BASE } from './sib.js';` / `/** @returns {number} */` / `export const wall = () => (typeof Temporal === 'undefined' ? BASE : Number(Temporal.Now.instant().epochMilliseconds));`\n   - test/unit/core.wall.test.js: `// @ts-check` / `import { test } from 'node:test';` / `import assert from 'node:assert/strict';` / `import { wall } from '../../src/core/wall.js';` / `test('wall は数を返す', () => { assert.equal(typeof wall(), 'number'); });`\n2. 写しの根で次を流す（終了コードはパイプを通さずに取る）。\n   - `node tools/check.mjs; echo $?` → 0\n   - `node node_modules/typescript/bin/tsc -p tsconfig.core.json; echo $?` → 0\n   - `node node_modules/typescript/bin/tsc -p tsconfig.core.json --listFilesOnly | grep -i \"temporal\\|sib\"` → lib.esnext.temporal.d.ts と sib.d.ts が出る\n   - `node --test --test-name-pattern=\"⑤\" test/tools/check_tsc.test.js; echo $?` → 0\n   - `SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e; echo $?` → 0。.git の無い写しでは SOURCE_DATE_EPOCH が要る。\n3. 対照を取る。\n   - sib.d.ts の 1 行目を消すと、tsc core が TS2304（Temporal）で exit 1。\n   - 1 行目を `/// <reference lib=\"dom\" />` か `/// <reference types=\"node\" />` にすると、⑤ が exit 1。\n4. 置いたままの再現: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\SEC\\exp1 が今この形になっている。\n   - 違いはテストのファイル名だけで、test/unit/core.clock.test.js が clock.js と wall.js を import する。\n   - そのフォルダで手順 2 のコマンドがそのまま流せる。",
      "suggestion": "仕様の直し（T1_spec ①・AC-T1a-18 ①・guidelines §4.9 G の文）。行き先はテックリードが決める。S-021 のため、T1a-5a の中では仕様を変えない。\n\n案:\n- (1) ⑤ の lib の許す一覧を、名前の頭ではなく基準の実行で決める。\n  - 基準の実行: ⑧ と同じ作りの一時の設定（本物を extends し、include: []、files は tsc_plain.js だけ）で --listFilesOnly を流し、出た lib の集合を取る。\n  - 判定: 本物の一覧の lib が、基準の lib の部分集合であること。\n  - lib の名前を決め打ちしないので、tsconfig の lib を変えれば基準も変わる。\n- (2) LINT-08 の禁止の識別子に Temporal を足すかを決める。tsc の lib に頼らない二重の網になる。今の src・test・tools は 0 件。\n- (3) ⑦ の逆の例に、`/// <reference lib=\"esnext\" />` を書いた .d.ts を足す。一覧に lib.esnext.temporal.d.ts があり、⑤ の判定で外になることを確かめる。\n\nT1c-1 の globals.d.ts（AC-T1c-16）が core の include に入る前に決めるのがよい。"
    }
  ],
  "checked": [
    "SEC の写し（SEC\\repo。npm ci した）で `npm run check -- --skip=e2e` は exit 0。\n- ① lint 3.6 秒、② 合格。\n- check_t1a5a・check_tsc ⑤〜⑧・check_dist_nets の T1a-5a のテストはどれも合格（skipped 0）。",
    "DEF-005 を閉じる確かめ: `node docs/qa/tools/def005_html_forms.mjs WORK\\old4833723 WORK\\SEC\\repo` を、パイプを通さずに流して exit 0。\n- 結果は「後退した入力 0」（SEC\\def005_sec.txt）。\n- old4833723\\tools の 12 個の .mjs は、`git show 4833723:tools/<名前>` と 1 バイトも違わない（cmp で確かめた）。",
    "⓪ の meta refresh の壊し試験（SEC\\probe1.mjs）。src は lintFile、dist は checkExternal の HTML の部分（<body> の直後）に入れた。\n- 落とせたもの: 属性値の \">\" の後の http-equiv を、文字参照（&#x72;・&#114 の \";\" 無し・大文字の数値参照）・前後の FF・タグの区切りの \"/\"・改行・引用符無しの形で書いたもの。\n- 落とせたもの: DOCTYPE・\"<?\"・\"</ \" の偽のコメント、title・xmp・textarea・script type=text/plain・noscript の中の \"<!--\"、svg の CDATA の後にある meta。\n- 落とせたもの: \"<!--!>\"・\"<!-->\" の入れ子・\"--!-->\" で閉じたコメントの後の meta、属性値をまたぐ \"<!--…-->\"。\n- 結果: src・dist とも 1 件の `<meta http-equiv=\"refresh\"` で落ちた。",
    "比べた結果（probe1）。\n- src: 4833723 → 作業ツリーで、前に当たって今当たらないものは 0。\n- dist: HEAD 4416755 → 作業ツリーは足しただけ（後退 0）。\n- 4833723 の dist は checkExternal を読めなかったので比べていない。",
    "本当のコメントの中の meta（src。M28・P1）は 0 件で、仕様どおり。dist はコメントの中も当てる（仕様どおり）。",
    "c2・c5 は lintFile で確かめた（npm run lint の終了コードではない）。\n- 本物の src/index.html の写しの文字に 1 行入れて lintFile に渡した（SEC\\c25.mjs）。\n- c2: `LINT-09:9:インラインのイベント属性` の 1 件。\n- c5: `LINT-01:6:外部へ出る API・入口がある: <meta http-equiv=\"refresh\"` の 1 件。\n- 属性値に \">\" がある c5 の形も同じ 1 件。何も入れない元の形は 0 件。",
    "前の属性値に \">\" か \"<!--…-->\" がある a・link・base でも、外の URL は URL の行が src・dist とも落とすことを確かめた（probe1 の A1〜A10、probe4）。\n- 試した形: \"/\\\"・\"\\/\"・\"\\\\\"・\"https:/\\\"・文字参照・TAB・FF・大文字。\n- 開発者の質問 3 のとおり、入口の行が当たらなくても外へは出ない。\n- probe3 の \"\\\" の形はシェルで \"\\\" が半分になったので、根拠にしない（probe4 で取り直した）。",
    "① LINT-14 の reference の指示（SEC\\probe2.mjs）。次の形はどれも 1 件で落ちた。\n- hashbang の後の 3 行目\n- U+2028・U+2029 の後（行のコメントが分かれる形）、1 行目の U+2028 の後（先頭の行の誤りも出る）\n- CR だけの改行\n- ブロックのコメントの後の同じ行\n- 単引用符、TAB、NBSP",
    "① tsc の網（SEC\\exp1 で本物の ⑤ を流した）。src の .d.ts が core の一覧に入る形で、次の 3 つは ⑤ が exit 1 で落とした。\n- `/// <reference lib=\"dom\" />`\n- `/// <reference types=\"node\" />`\n- src の外を指す `/// <reference path>`",
    "src の .ts を、.js の名前で core から import する形を試した。\n- tsc core は通るが、LINT-07 が「検査できない種類のファイルを束ねる」で落とした（後ろ盾がある）。",
    "AC-T1a-14 ③: SEC の写しで `SOURCE_DATE_EPOCH=86400 node tools/build.mjs` を流し、仕様の値と一致した。\n- dist/index.html: 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50\n- build-report.json: a71bab6314a791ecf767e59b8c089c2a00ff42f9abd103e8636f18f93c6c464f",
    "AC-T1a-14 ①: 600 行を超えるファイルは無く、LINT-11 は合格（警告の行なし）。\n- tools: check.mjs 588・check_external.mjs 431\n- test/tools: check_t1a5a 190・check_tsc 211・check_dist_nets 192",
    "和の決まりの申告（deviations の 1 つ目）。\n- (行, 文言) の組の集合は、どちらかの読み方に 1 件でもあれば残る。そのため合否と表示の集合は、仕様の字面どおりの和と同じで、セキュリティの網は狭まらない。\n- 件数の決まりは、テックリードへの質問のとおり。",
    "meta refresh の数えすぎ（\"<!--!>\" の形で 1 つのタグが 2 件になる）は誤検知の側で、開発者の申告どおり。",
    "本物の作業ツリー（C:\\dev\\g_boxing）は読むだけにした。\n- 最後に git status --short を見て、始めと同じ 10 件だった。\n- def005 の道具は根のフォルダで流したが、書いたのは WORK の下だけ。"
  ],
  "notChecked": [
    "E2E は回していない（指示どおり）。",
    "開発用サーバーは確かめていない。\n- 見ていないもの: パスの抜け（..・%2e・%5c・二重エンコード・Windows の区切り・大文字小文字・末尾のドット）、ディレクトリの一覧、メソッドの扱い、開発のビルドの残り。\n- 理由: T1a-5a の差分は tools/check.mjs・check_external.mjs とテストだけで、serve.mjs・dev.mjs・build.mjs を変えていない。\n- CSP の文字列とハッシュは、dist の SHA-256 が変わらないことで間接に確かめただけ。",
    "http-equiv の値の前後に VT（U+000B）や NBSP がある形（probe1 の M15・M16）は、道具では 0 件だった。\n- ブラウザがこれを refresh と読まないという判断は、仕様（前後の ASCII の空白だけを除く）とエンジンの作りの理解によるもので、実ブラウザでは確かめていない。",
    "SEC-01 で、Temporal のほかの ES2023 以降・esnext の API に非決定的なものが無いかは、測っていない。",
    "SEC-01 の Temporal.Now が配る物（dist）の中で実際に動くかと、どのブラウザ・Node の版に Temporal があるかは、確かめていない。",
    "S-019 の申告。ジャンクションを 1 つ作り、消していない。\n- 作った所: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\SEC\\exp1\\node_modules\n- 指す先: 同じ SEC\\repo\\node_modules（SEC の写しで npm ci したもの）。\n- 壊し試験で置いたファイルの一部（tick.ts・stamp2.js・types_probe）は消さずに SEC\\parked へ移した。\n- 片付けはサブPM に任せる。"
  ]
}
```

## 最後のテキスト

Now let me view the diff of the tools.
