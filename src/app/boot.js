// @ts-check
// 起動の手順（03 §5.1）。T1a は最小: 手順 0 の mark → タイトルの仮画面（アプリ名と版）→ 手順 12 の mark（T1_spec §1.1）。
// meta・bootFail・セーフモードは作らない（P1-A_tasks §4 ①）。T1c が env・viewport・kv・ImageStore のプローブ・__game を
// 2 つの mark の間に差し込む。画面の作りは仮で、T4 で作り直す。

import { APP_VERSION } from '../config/version.js';
import { STRINGS_JA } from '../data/strings_ja.js';

/**
 * 起動のプログラムの誤り（guidelines §5.6 の「code を持つ Error の派生クラス」。app/errors.js は後のタスクで作るので、
 * それまではここに置く）。
 */
export class BootError extends Error {
  /**
   * @param {'missing-string' | 'missing-root'} code
   * @param {string} message
   */
  constructor(code, message) {
    super(message);
    this.name = 'BootError';
    this.code = code;
  }
}

/**
 * 文言を ID で引く。無い ID はプログラムの誤りなので投げる。
 * @param {string} id
 * @returns {string}
 */
function textOf(id) {
  const record = STRINGS_JA.find((r) => r.id === id);
  if (!record) throw new BootError('missing-string', `文言が無い: ${id}`);
  return record.text;
}

/**
 * {名前} の差し込みを埋める。
 * @param {string} text
 * @param {Record<string, string>} values
 * @returns {string}
 */
function fill(text, values) {
  return text.replace(/\{(\w+)\}/g, (whole, name) => (Object.hasOwn(values, name) ? values[name] : whole));
}

/**
 * タイトルの仮画面を #app に出す（DOM は textContent だけで組む。guidelines §4.3 D1）。
 * @param {Document} doc
 * @param {HTMLElement} root
 * @returns {void}
 */
function renderTitle(doc, root) {
  const screen = doc.createElement('main');
  screen.className = 'title-screen';
  const name = doc.createElement('h1');
  name.className = 'title-name';
  name.textContent = textOf('app.name');
  const version = doc.createElement('p');
  version.className = 'title-version';
  version.textContent = fill(textOf('title.version'), { version: APP_VERSION });
  screen.append(name, version);
  root.replaceChildren(screen);
}

/**
 * アプリを起動する（03 §5.1 の手順 0 と 12 だけ）。
 * @param {Document} doc 描く先の文書
 * @returns {void}
 */
export function boot(doc) {
  performance.mark('boot:start');
  const root = doc.getElementById('app');
  if (!root) throw new BootError('missing-root', '#app が見つからない');
  renderTitle(doc, root);
  performance.mark('app:ready');
}
