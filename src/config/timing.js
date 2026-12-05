// @ts-check
// 表示のテンポ（T(R)・ヒットフレーム・間引き・countSec・DECISION_SEC・choiceSlowSec・CHOICE_DECIDE_SEC・区間の速度の決まり。
// 03 §4.5。値の正は GDD §1.2）。持ち主は T2c（guidelines §5.5、ADR-0012 の追補。旧 T5）。
// 雛形は T1b（03 §1.3 のファイル分け。凍結点 F1）。値は持ち主のタスクが入れ、GDD・04 の節番号をコメントに書く
// （03 §13 規約 6、guidelines §5.5）。実行時に書き換えない（テストで差し替えるときは関数の引数で渡す）。

/** 表示のテンポ。T2c が入れる。 */
export const TIMING = Object.freeze({});
