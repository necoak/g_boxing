// @ts-check
// プログラムの誤りの型（guidelines §5.6、03 §1.3・§13 規約 16。凍結点 F1）。想定内の失敗は例外にせず Result で返す。
// ここの型は「起きてはいけないこと」を表す。境界（store.dispatch・シーンの包み・boot）で捕まえて記録する。
// code は小文字の英単語をハイフンでつないだ語（例 'hash-key'）。画面の文言にはしない（記録と欠陥の切り分け用）。
// name は文字列で書く（ビルドで名前が縮められても、記録に同じ名前が残るように）。

/** ゲームのプログラムの誤りの基底。`code` で種類を見分ける。 */
export class GameError extends Error {
  /**
   * @param {string} code 誤りの種類（例 'hash-key'）
   * @param {string} message 開発者向けの説明（画面には出さない）
   * @param {ErrorOptions} [options] 元の誤り（cause）
   */
  constructor(code, message, options) {
    super(message, options);
    this.name = 'GameError';
    /** 誤りの種類。 */
    this.code = code;
  }
}

/** 不変条件・前提の違反（呼び出し側の誤り。範囲外の引数、合計 0 の重みなど）。 */
export class InvariantError extends GameError {
  /**
   * @param {string} code
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, message, options) {
    super(code, message, options);
    this.name = 'InvariantError';
  }
}

/** 検証の関数が見つけた、受け取ったデータの形の誤り（保存データ・書き出しファイル・config の値・MatchInput の検証。guidelines v1.7 の追補 §5.6）。 */
export class InvalidDataError extends GameError {
  /**
   * @param {string} code
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, message, options) {
    super(code, message, options);
    this.name = 'InvalidDataError';
  }
}

/** 記録からの再現が元と食い違った（試合の replay・キャリアのジャーナル。guidelines §6.3）。 */
export class ReplayMismatchError extends GameError {
  /**
   * @param {string} code
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, message, options) {
    super(code, message, options);
    this.name = 'ReplayMismatchError';
  }
}
