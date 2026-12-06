# verify:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a495c9e615378ab48
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T06:10:22.506Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SEC-01",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "【結論】再現した。起きていることは本当で、原因は仕様の物差しにある（specIssue）。開発者の outsideAllowed（test/tools/check_tsc.test.js:67 の /^lib\\.(?:es|decorators)/）は、次の文の字面どおり。T1_spec §1.1 ①（73 行）と AC-T1a-18 ①（105 行）の「名前が lib.es・lib.decorators で始まる lib」、guidelines §4.9 G。lib.esnext.* は名前が lib.es で始まるので、仕様どおりに作ると通る。\n\n【後退ではない】HEAD の check_tsc.test.js には outsideAllowed が無く、--listFilesOnly は ② の src の .js の集合を比べるのに使うだけで、lib は見ていない。T1a-5a の前もこの形は通っていた。\n\n【類に入らない】guidelines §4.9 の物差しは「型の誤りを消すための普通の手当て（/// <reference の指示など）」を塞ぐ側に置く。類 G も「.d.ts では tsc の網のテストで塞ぐ」と書く。この形は類の外で、塞ぐはずの網を抜けている。\n\n【自分で再現した手順】場所は SEC_verify\\exp1。作業ツリーを git ls-files -co で写し、npm ci した repo の写しで、.git は無い。指摘の手順 1 の 4 ファイルを置いた。\n- node tools/check.mjs: exit 0（LINT-01・05〜14 がどれも合格）。\n- tsc -p tsconfig.core.json: exit 0。\n- --listFilesOnly: lib.esnext.temporal.d.ts・sib.d.ts・wall.js が出る（v_list.txt）。\n- node --test --test-name-pattern=⑤: exit 0（pass 1・fail 0）。\n- SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e: exit 0。① 合格、② 合格（pass 633・fail 0。wall.js の分岐は 66.7、core/** 全体は行 100.0・分岐 99.3）。出力は v_check_exp1.txt。\n\n【対照】場所は exp2。\n- sib.d.ts の reference を外すと、tsc core が exit 1: wall.js(4,35) TS2304 Cannot find name 'Temporal'。\n- lib=\"dom\" と types=\"node\" は、⑤ が exit 1（fail 1）。\n- lib=\"esnext.temporal\" は、tsc core も ⑤ も exit 0。\n- lib=\"esnext.full\" は名前が解決されない（tsc は TS2304 のままで、lib も足されない）。抜け道ではない。\n- 指摘にある「src の外を指す reference path」の対照と、src/types/clock.d.ts を JSDoc の import で引く形は、取り直していない。\n\n【T1c-1 への効き方: 直に効く】exp2 で、src/types/globals.d.ts（`/// <reference lib=\"esnext\" />` と `declare const __APP_VERSION__: string;`）を tsconfig.core の include に足した。sib.d.ts の reference は外した。\n- tsc core: exit 0（wall.js の Temporal が通る）。\n- check_tsc.test.js の ①・⑤〜⑧: どれも合格（pass 5・fail 0。v_c_globals.txt）。\n- ① は include の .d.ts の行を比べないので、AC-T1c-16 の globals.d.ts に 1 行足しても網は効かない。歯止めは文とレビューだけ。\n\n【後ろ盾】実行時の後ろ盾は無い（決定性の穴。CSP は関わらない）。\n- Node v22.23.4 には Temporal が無い。typeof で囲んだ形は、ユニットとカバレッジを通る。\n- E2E のブラウザ（Playwright の Chromium 145.0.7632.6）の about:blank では、Temporal.Now.instant().epochMilliseconds が number を返した。実機の Chrome 系でも壁の時計が読める見込みが高い。\n\n【言えるのはここまで】静的な網（lint・tsc・⑤）、ユニットの段、「E2E のブラウザにその API がある」まで。wall.js は dist に入っていない。配る物の中で動くことは確かめていない。\n\n【重大度】medium のまま。\n- high にしない理由: 今の src では 0 件。.d.ts の reference と、Temporal を呼ぶことの 2 つが要る。\n- low にしない理由: 物差しが塞ぐ側に置く普通の手当てで、実行時の後ろ盾も無い。\n\n【直し方】T1a-5a の中では直さない（S-021）。行き先はテックリードが決める（指摘の案 (1)〜(3)）。\n\n【作ったジャンクション（S-019。消していない）】\n- C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\SEC_verify\\exp2\\node_modules\n- 指す先: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\SEC_verify\\repo\\node_modules\n- exp1 の node_modules はジャンクションではなく、本物の写し。"
    }
  ]
}
```
