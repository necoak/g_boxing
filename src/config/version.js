// @ts-check
// 版の定数（03 §1.3・§9.4、guidelines §1.1・§5.5）。持ち主は T1a（ENGINE_VERSION は T2a〜T2c・B1 が上げる）。
// 値はどれも書き換えられない素の値なので、Object.freeze の包みは要らない。

/** 配布物の版。package.json の version と同じ値にする（tools/build.mjs が食い違いを検査して止める）。 */
export const APP_VERSION = '0.1.0';

/** 試合エンジンの版（'x.y.z'）。P1-A の間は 0.x（T2_spec §0）。同じ入力で結果が変わる変更で上げる（03 §9.4）。 */
export const ENGINE_VERSION = '0.1.0';

/** セーブの形の版（整数。Phase1 = 1。03 §2.6・§9.4）。 */
export const SAVE_SCHEMA = 1;

/** 開発の段階（1〜3）。サイズ予算などの段階をこれで切り替える（guidelines §1.1。値の表は tools/budget.mjs）。 */
export const PHASE = 1;
