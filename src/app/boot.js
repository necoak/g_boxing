// @ts-check
// 起動の手順（03 §5.1）。T1 の分（P1-A_tasks §4 ①、T1_spec §3.1）: 手順 0 の mark → 捕まえる係（app/errors.js）→
// 手順 1 env（?debug=1 のときだけ __GAME_ENV__ を重ねる）→ 手順 2 viewport → 手順 3 kv のプローブ → 手順 5 ImageStore の
// プローブを開始だけ（完了を待たない。guidelines §1.2）→ 手順 9 window.__game → タイトルの仮画面か自己診断（?selftest=1）
// → 手順 12 の mark と __game.ready の解決。meta・bootFail・セーフモード・音の解除待ちは入れない（後のタスク）。
// 画面の作りは仮で、T4 で作り直す。

import { BUILD_INFO } from '../config/build_info.js';
import { APP_VERSION } from '../config/version.js';
import { STRINGS_JA } from '../data/strings_ja.js';
import { probeImageStore } from '../platform/images/store.js';
import { applyEnvOverride, hasQueryFlag } from '../platform/env.calc.js';
import { applyEnvToDocument, readEnv } from '../platform/env.js';
import { estimateStorage, openKv } from '../platform/kv.js';
import { startViewport } from '../platform/viewport.js';
import { createGameApi } from './debug.js';
import { createErrorRing, describeThrown, installErrorHandlers } from './errors.js';
import { createLogger } from './log.js';
import { renderSelftest } from './selftest.js';

/** @typedef {import('./log.js').LogSink} LogSink */

/**
 * 起動のプログラムの誤り（guidelines §5.6 の「code を持つ Error の派生クラス」）。
 */
export class BootError extends Error {
  /**
   * @param {'missing-string' | 'missing-root' | 'missing-window'} code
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
 * 最後に付いた印の時刻（無ければ null）。
 * @param {string} name
 * @returns {number | null}
 */
function markTime(name) {
  const entries = performance.getEntriesByName(name, 'mark');
  return entries.length > 0 ? entries[entries.length - 1].startTime : null;
}

/**
 * アプリを起動する（03 §5.1 の T1 の分）。window.__game を置いて返す。
 * @param {Document} doc 描く先の文書
 * @param {Window | null} [win] 文書の window（既定は doc.defaultView）
 * @returns {object} window.__game
 */
export function boot(doc, win = doc.defaultView) {
  performance.mark('boot:start');
  const root = doc.getElementById('app');
  if (!root) throw new BootError('missing-root', '#app が見つからない');
  if (!win) throw new BootError('missing-window', 'window が無い');
  const now = () => performance.now();

  const errors = createErrorRing();
  installErrorHandlers(win, doc, errors, now);
  const search = win.location ? win.location.search : '';
  // __GAME_ENV__ の偽装は ?debug=1 のときだけ（dev のビルドでも URL に無ければ重ねない。guidelines §6.2）
  const isDebugQuery = hasQueryFlag(search, 'debug');
  const isDebug = isDebugQuery || BUILD_INFO.isDev;
  // console は値として渡すだけ（呼ぶのは log.js の error。LINT-11・guidelines §5.7）
  const sink = /** @type {{console?: LogSink}} */ (/** @type {unknown} */ (win)).console ?? null;
  const log = createLogger({ level: isDebug ? 'debug' : 'warn', now, sink });
  /**
   * 境界で捕まえたプログラムの誤りを記録する（errors に kind 'caught'、log.error で console.error にも。guidelines §5.6）。
   * @param {string} where 捕まえた場所
   * @param {unknown} e
   */
  const reportCaught = (where, e) => {
    const message = `${where}: ${describeThrown(e)}`;
    errors.push({ kind: 'caught', message, at: now() });
    log.error(message, e);
  };

  // 手順 1: env
  let env = readEnv(win, { allowOverride: isDebugQuery });
  applyEnvToDocument(doc, env.flags);
  // 手順 2: viewport（--app-h・安全領域・リサイズの購読）
  const viewport = startViewport(win, doc);
  // 手順 3: kv（使えなければメモリに縮退）
  const kv = openKv(win);
  if (!kv.probe.ok) log.info(`kv はメモリに縮退: ${kv.probe.reason} ${kv.probe.detail}`);
  // 手順 5: ImageStore のプローブを開始だけする（完了を待たない）
  /** @type {'probing' | 'idb' | 'ls' | 'mem'} */
  let imagesMode = 'probing';
  const imageProbe = probeImageStore(win, kv, { now }).then((r) => {
    imagesMode = r.kind;
    performance.mark('images:probed');
    log.info(`ImageStore: ${r.kind}（${Math.round(r.durationMs)}ms・open ${r.attempts} 回）${r.reason} ${r.detail}`);
    return r;
  });
  // 浮いた Promise にしない（自己診断はこの Promise を別に待つ。guidelines §5.6）
  imageProbe.catch((e) => reportCaught('ImageStore のプローブ', e));

  // 手順 9: window.__game
  const isSelftest = hasQueryFlag(search, 'selftest');
  /** @type {() => void} */
  let resolveReady = () => {};
  /** @type {Promise<void>} */
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  const perf = () => {
    const start = markTime('boot:start');
    const readyAt = markTime('app:ready');
    return { bootMs: start !== null && readyAt !== null ? readyAt - start : null, readyMarkMs: readyAt };
  };
  const api = createGameApi({
    isDebug,
    ready,
    scene: () => (isSelftest ? 'selftest' : 'title'),
    errors: () => errors.list(),
    env: (override) => {
      if (override !== undefined) {
        const base = readEnv(win, { allowOverride: isDebugQuery });
        env = { ...base, flags: applyEnvOverride(base.flags, override), isOverridden: true };
        applyEnvToDocument(doc, env.flags);
      }
      return { ...env.flags, has: { ...env.has } };
    },
    storageMode: () => ({ kv: kv.mode, images: imagesMode }),
    estimate: () => estimateStorage(win),
    perf,
  });
  Object.defineProperty(win, '__game', { value: api, configurable: true });

  // 手順 11 の代わり: タイトルの仮画面か、自己診断
  if (isSelftest) {
    renderSelftest({
      win,
      doc,
      root,
      env: () => env,
      kv,
      imageProbe,
      viewport,
      perf,
      now,
      isSpike: hasQueryFlag(search, 'spike'),
      reportCaught,
    }).catch((e) => reportCaught('自己診断の表示', e));
  } else {
    renderTitle(doc, root);
  }

  // 手順 12
  performance.mark('app:ready');
  resolveReady();
  return api;
}
