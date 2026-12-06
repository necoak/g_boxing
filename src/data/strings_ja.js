// @ts-check
// 画面の文言（03 §13 規約 7）。1 件を {id, text, tags, vars} の形にする（guidelines §6.5 T-12。tone は数える対象の
// レコードにだけ付けるので、画面の文言には付けない）。T1a はタイトルの仮画面の分だけ（T1_spec §1.1）。
// アプリ名は D-063 の正式のタイトルと、ホーム画面・マニフェストの短い名前（03 §5.6）。差し込みは {名前} の形。

/**
 * 文言の 1 件。
 * @typedef {object} TextRecord
 * @property {string} id                 一意の ID（英小文字・数字・ドット）
 * @property {string} text               表示する文（差し込みは {名前}）
 * @property {readonly string[]} tags    カテゴリだけ（トーンを入れない）
 * @property {readonly string[]} vars    text の中の差し込み変数の名前
 */

/** @type {readonly TextRecord[]} */
export const STRINGS_JA = Object.freeze([
  Object.freeze({
    id: 'app.name',
    text: 'リングライン —拳で描く人生曲線—',
    tags: Object.freeze(['app']),
    vars: Object.freeze([]),
  }),
  Object.freeze({
    id: 'app.shortName',
    text: 'リングライン',
    tags: Object.freeze(['app']),
    vars: Object.freeze([]),
  }),
  Object.freeze({
    id: 'title.version',
    text: 'バージョン {version}',
    tags: Object.freeze(['title']),
    vars: Object.freeze(['version']),
  }),
]);
