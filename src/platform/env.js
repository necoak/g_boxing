// @ts-check
// 環境の判定と機能検出（03 §5.1 手順 1、guidelines §2.3・§2.5・§4.7・§6.2、T1_spec §3.1・AC-T1c-03）。
// ブラウザから判定の材料を集め、純粋な部分（env.calc.js）で判定して、<html> に data-* で付ける。
// ?debug=1 のときだけ window.__GAME_ENV__ を本物の判定の上に重ねる（本番で偽装できない。E2E 用。guidelines §6.2）。
// 機能検出はここに集め、各所は env.has の真偽値だけを見る（guidelines §2.3）。

import { applyEnvOverride, detectEnv, envDataset } from './env.calc.js';

/** @typedef {import('./env.calc.js').EnvFlags} EnvFlags */

/**
 * 機能検出の結果（guidelines §2.3 の表。無ければ機能を出さない・別経路）。
 * @typedef {object} EnvFeatures
 * @property {boolean} share            navigator.share
 * @property {boolean} canShare         navigator.canShare
 * @property {boolean} storagePersist   navigator.storage.persist
 * @property {boolean} storageEstimate  navigator.storage.estimate
 * @property {boolean} wakeLock
 * @property {boolean} vibrate
 * @property {boolean} audioSession
 * @property {boolean} audioContext     AudioContext か webkitAudioContext
 * @property {boolean} createImageBitmap
 * @property {boolean} locks            Web Locks
 * @property {boolean} visualViewport
 * @property {boolean} indexedDB
 */

/**
 * 環境（判定・機能・UA）。
 * @typedef {object} Env
 * @property {EnvFlags} flags
 * @property {EnvFeatures} has
 * @property {string} userAgent
 * @property {string} protocol
 * @property {boolean} isOverridden  ?debug=1 の __GAME_ENV__ を重ねたか
 */

/**
 * matchMedia の結果（無い・投げる環境では false）。
 * @param {Window} win
 * @param {string} query
 * @returns {boolean}
 */
function mediaMatches(win, query) {
  try {
    return typeof win.matchMedia === 'function' && win.matchMedia(query).matches;
  } catch {
    // 意図的に無視: 読めない環境は「当たらない」として扱う
    return false;
  }
}

/**
 * 名前がオブジェクトにあるか（getter が投げる環境では false）。
 * @param {unknown} target
 * @param {string} name
 * @returns {boolean}
 */
function hasMember(target, name) {
  try {
    if (typeof target !== 'object' || target === null || !(name in target)) return false;
    return Boolean(/** @type {Record<string, unknown>} */ (target)[name]);
  } catch {
    // 意図的に無視: 触ると投げる API は「無い」として扱う（設定で止められた保存領域など）
    return false;
  }
}

/**
 * 機能を検出する（呼び出しはしない。在るかだけ）。
 * @param {Window} win
 * @returns {EnvFeatures}
 */
export function detectFeatures(win) {
  const nav = win.navigator;
  const storage = hasMember(nav, 'storage') ? nav.storage : null;
  return {
    share: hasMember(nav, 'share'),
    canShare: hasMember(nav, 'canShare'),
    storagePersist: hasMember(storage, 'persist'),
    storageEstimate: hasMember(storage, 'estimate'),
    wakeLock: hasMember(nav, 'wakeLock'),
    vibrate: hasMember(nav, 'vibrate'),
    audioSession: hasMember(nav, 'audioSession'),
    audioContext: hasMember(win, 'AudioContext') || hasMember(win, 'webkitAudioContext'),
    createImageBitmap: hasMember(win, 'createImageBitmap'),
    locks: hasMember(nav, 'locks'),
    visualViewport: hasMember(win, 'visualViewport'),
    indexedDB: hasMember(win, 'indexedDB'),
  };
}

/**
 * 判定の材料を集めて、環境を判定する。allowOverride のとき（?debug=1）だけ window.__GAME_ENV__ を重ねる。
 * @param {Window} win
 * @param {{allowOverride: boolean}} options
 * @returns {Env}
 */
export function readEnv(win, { allowOverride }) {
  const nav = win.navigator;
  const userAgent = nav && typeof nav.userAgent === 'string' ? nav.userAgent : '';
  const protocol = win.location ? win.location.protocol : '';
  const real = detectEnv({
    userAgent,
    maxTouchPoints: nav && typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0,
    isStandaloneDisplay: mediaMatches(win, '(display-mode: standalone)'),
    isNavigatorStandalone: Boolean(nav && /** @type {{standalone?: unknown}} */ (nav).standalone === true),
    isCoarsePointer: mediaMatches(win, '(pointer: coarse)'),
    protocol,
    isSecureContext: win.isSecureContext === true,
  });
  const override = allowOverride ? /** @type {{__GAME_ENV__?: unknown}} */ (win).__GAME_ENV__ : undefined;
  return {
    flags: allowOverride ? applyEnvOverride(real, override) : real,
    has: detectFeatures(win),
    userAgent,
    protocol,
    isOverridden: allowOverride && override !== undefined,
  };
}

/**
 * 判定を <html> の data-* に付ける（data-ios="true" など。CSS とテストが読む）。
 * @param {Document} doc
 * @param {EnvFlags} flags
 * @returns {void}
 */
export function applyEnvToDocument(doc, flags) {
  const html = doc.documentElement;
  if (!html) return;
  for (const [key, value] of envDataset(flags)) html.dataset[key] = value;
}
