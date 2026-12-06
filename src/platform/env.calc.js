// @ts-check
// 環境の判定の純粋な部分（03 §5.1 手順 1、guidelines §2.3・§2.5・§4.7 の「WebKit の判定」・§6.2 の debug.env、
// T1_spec §3.1・AC-T1c-03・04）。UA などの値は引数で受け取る（ブラウザの名前を読まない。純粋な層。LINT-08・tsc の core）。
// ブラウザから値を集めて <html> に付けるのは platform/env.js。UA 文字列での分岐は、ここに閉じ込める（guidelines §2.3）。

/**
 * 環境の判定の結果（真偽値だけ。<html> の data-* と __game.debug.env() に出す）。
 * @typedef {object} EnvFlags
 * @property {boolean} ios            iPhone・iPod・iPad（iPadOS の Macintosh の UA かつタッチ点が 2 以上も含む）
 * @property {boolean} webkitItp      iOS か iPadOS か macOS の Safari（7 日削除と保存領域の分離の対象。r2 DATA-09）
 * @property {boolean} android
 * @property {boolean} standalone     ホーム画面から開いた（display-mode: standalone か navigator.standalone）
 * @property {boolean} inApp          代表的なアプリ内ブラウザ（LINE・Instagram など。guidelines §2.5）
 * @property {boolean} touch          タッチ点がある、または指の大きさのポインタ
 * @property {boolean} file           file: で開いた
 * @property {boolean} secureContext  安全なコンテキスト（https・localhost など）
 */

/**
 * 判定の材料（platform/env.js がブラウザから集める）。
 * @typedef {object} EnvInput
 * @property {string} userAgent
 * @property {number} maxTouchPoints
 * @property {boolean} isStandaloneDisplay  matchMedia('(display-mode: standalone)').matches
 * @property {boolean} isNavigatorStandalone  iOS の navigator.standalone === true
 * @property {boolean} isCoarsePointer      matchMedia('(pointer: coarse)').matches
 * @property {string} protocol              location.protocol（'https:' など）
 * @property {boolean} isSecureContext
 */

/** 判定の項目（data-* と debug.env の上書きで受け付ける名前。この順に並べる）。 */
export const ENV_FLAG_NAMES = Object.freeze(
  /** @type {const} */ (['ios', 'webkitItp', 'android', 'standalone', 'inApp', 'touch', 'file', 'secureContext']),
);

/**
 * 代表的なアプリ内ブラウザの UA の印（guidelines §2.5。LINE・Instagram・Facebook・X〔Twitter〕・TikTok・WeChat・
 * KakaoTalk と、Android の WebView の "; wv)"）。大文字・小文字を区別する（印の書き方がアプリで決まっているため）。
 */
const IN_APP_MARKERS = Object.freeze([
  /\bLine\/\d/,
  /\bInstagram\b/,
  /\bFBAN\/|\bFBAV\/|\bFB_IAB\b/,
  /\bTwitter(?:Android)?\b/,
  // TikTok の iOS は musical_ly_<版>（"_" が続くので \b で終えない）
  /\bmusical_ly_|\bBytedanceWebview\b|\bTikTok\b/,
  /\bMicroMessenger\//,
  /\bKAKAOTALK\b/,
  /; wv\)/,
]);

/** macOS の Safari でないブラウザの印（Macintosh の UA に Safari/ を含むもの）。 */
const NOT_SAFARI = /\b(?:Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|Firefox|FxiOS)\//;

/**
 * UA とタッチ点から、OS・ブラウザの種類を読む（AC-T1c-04）。
 * @param {string} userAgent
 * @param {number} maxTouchPoints
 * @returns {{ios: boolean, webkitItp: boolean, android: boolean, inApp: boolean}}
 */
export function parseUserAgent(userAgent, maxTouchPoints) {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  const isMacintosh = /\bMacintosh\b/.test(ua);
  // iPadOS 13 以降の Safari は、既定で Macintosh の UA を名乗る。タッチ点が 2 以上なら iPad と読む（guidelines §4.7）
  const isIpadOs = isMacintosh && maxTouchPoints > 1;
  const ios = /\b(?:iPhone|iPad|iPod)\b/.test(ua) || isIpadOs;
  const isMacSafari = isMacintosh && !isIpadOs && /\bVersion\/[\d.]+.*\bSafari\//.test(ua) && !NOT_SAFARI.test(ua);
  return {
    ios,
    webkitItp: ios || isMacSafari,
    android: /\bAndroid\b/.test(ua),
    inApp: IN_APP_MARKERS.some((re) => re.test(ua)),
  };
}

/**
 * 判定の材料から、環境の判定を作る（03 §5.1 手順 1）。
 * @param {EnvInput} input
 * @returns {EnvFlags}
 */
export function detectEnv(input) {
  const os = parseUserAgent(input.userAgent, input.maxTouchPoints);
  return {
    ios: os.ios,
    webkitItp: os.webkitItp,
    android: os.android,
    standalone: input.isStandaloneDisplay || input.isNavigatorStandalone,
    inApp: os.inApp,
    touch: input.maxTouchPoints > 0 || input.isCoarsePointer,
    file: input.protocol === 'file:',
    secureContext: input.isSecureContext,
  };
}

/**
 * 判定に上書きを重ねる（?debug=1 のときの window.__GAME_ENV__ と debug.env(...)。guidelines §6.2）。
 * 受け付けるのは ENV_FLAG_NAMES の名前で、値が真偽値のものだけ（ほかのキー・型は黙って捨てる。外から来た値なので、
 * 知らない名前で判定の形を変えさせない）。元のオブジェクトは書き換えず、新しいオブジェクトを返す。
 * @param {EnvFlags} env
 * @param {unknown} override
 * @returns {EnvFlags}
 */
export function applyEnvOverride(env, override) {
  const out = { ...env };
  if (typeof override !== 'object' || override === null || Array.isArray(override)) return out;
  for (const name of ENV_FLAG_NAMES) {
    if (!Object.hasOwn(override, name)) continue;
    const value = /** @type {Record<string, unknown>} */ (override)[name];
    if (typeof value === 'boolean') out[name] = value;
  }
  return out;
}

/**
 * <html> の data-* に付ける値（dataset のキー → 'true'／'false'。ENV_FLAG_NAMES の順）。
 * dataset のキー inApp は属性 data-in-app、webkitItp は data-webkit-itp、secureContext は data-secure-context になる。
 * @param {EnvFlags} env
 * @returns {[string, string][]}
 */
export function envDataset(env) {
  return ENV_FLAG_NAMES.map((name) => [name, env[name] ? 'true' : 'false']);
}

/**
 * URL の問い合わせ（location.search）に、name=1 があるか（?debug=1・?selftest=1・&spike=1）。値は 1 のときだけ真。
 * @param {string} search 例 '?debug=1&selftest=1'
 * @param {string} name
 * @returns {boolean}
 */
export function hasQueryFlag(search, name) {
  if (typeof search !== 'string') return false;
  const body = search.startsWith('?') ? search.slice(1) : search;
  return body.split('&').some((pair) => {
    const at = pair.indexOf('=');
    if (at === -1) return false;
    return decodePart(pair.slice(0, at)) === name && decodePart(pair.slice(at + 1)) === '1';
  });
}

/**
 * 問い合わせの部分を戻す（"+" は空白。壊れた %xx はそのまま）。
 * @param {string} s
 * @returns {string}
 */
function decodePart(s) {
  const spaced = s.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(spaced);
  } catch {
    // 意図的に無視: 壊れた %xx は戻さずに比べる（一致しないだけ）
    return spaced;
  }
}

/**
 * 保存領域の印の「書いた場所」（AC-T1c-14）。file: が先、次にホーム画面のアプリ、http(s) のタブ、ほかは other。
 * @param {EnvFlags} env
 * @param {string} protocol
 * @returns {'tab' | 'standalone' | 'file' | 'other'}
 */
export function markWhere(env, protocol) {
  if (env.file) return 'file';
  if (env.standalone) return 'standalone';
  return protocol === 'https:' || protocol === 'http:' ? 'tab' : 'other';
}

/** ブラウザの短い名前の判定（上から順に最初に当たったもの。アプリ内ブラウザと Edge・Chrome を Safari より先に見る）。 */
const BROWSER_NAMES = Object.freeze([
  /** @type {[RegExp, string]} */ ([/\bLine\/\d/, 'LINE']),
  /** @type {[RegExp, string]} */ ([/\bInstagram\b/, 'Instagram']),
  /** @type {[RegExp, string]} */ ([/\bFBAN\/|\bFBAV\//, 'Facebook']),
  /** @type {[RegExp, string]} */ ([/\bEdgiOS\/|\bEdgA\/|\bEdg\//, 'Edge']),
  /** @type {[RegExp, string]} */ ([/\bCriOS\//, 'Chrome（iOS）']),
  /** @type {[RegExp, string]} */ ([/\bFxiOS\//, 'Firefox（iOS）']),
  /** @type {[RegExp, string]} */ ([/\bFirefox\//, 'Firefox']),
  /** @type {[RegExp, string]} */ ([/\bOPR\//, 'Opera']),
  /** @type {[RegExp, string]} */ ([/; wv\)/, 'Android WebView']),
  /** @type {[RegExp, string]} */ ([/\b(?:Chrome|Chromium)\//, 'Chrome']),
  /** @type {[RegExp, string]} */ ([/\bSafari\//, 'Safari']),
]);

/**
 * UA から、ブラウザの短い名前を返す（保存領域の印の browser。AC-T1c-14）。分からなければ 'other'。
 * @param {string} userAgent
 * @returns {string}
 */
export function browserShortName(userAgent) {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  const hit = BROWSER_NAMES.find(([re]) => re.test(ua));
  return hit ? hit[1] : 'other';
}
