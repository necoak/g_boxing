// @ts-check
// 捕まえたエラーの記録（guidelines §5.6、03 §5.1 手順 9、T1_spec §3.1・§3.7・AC-T1c-01）。window の error・
// unhandledrejection と、文書の securitypolicyviolation（CSP 違反）を最新 100 件のリングバッファに持ち、
// __game.errors() が複製を返す。外部には送らない。ここは記録だけで、preventDefault も console への出し直しもしない
// （ブラウザの既定の表示と E2E の pageerror・console の網をそのまま効かせるため）。境界（ボタンの処理の包み・boot）で
// 捕まえたプログラムの誤りは、boot が kind 'caught' で入れる（guidelines §5.6）。
// URL は問い合わせと # を外し、file: はファイルの名前だけにする（フォルダに OS の利用者の名前が入るため。SEC-04）。

/** 持つ件数（guidelines §5.6）。 */
export const ERROR_RING_SIZE = 100;

/**
 * 記録の 1 件（JSON にできる素のデータ）。CSP 違反の message は「<effectiveDirective> <blockedURI>」
 * （E2E の共通フィクスチャがこの形で読む。T1a の記録係と同じ形）。
 * @typedef {object} ErrorEntry
 * @property {'error' | 'rejection' | 'csp' | 'caught'} kind
 * @property {string} message
 * @property {number} at  performance.now() のミリ秒（読み込みの始まりから）
 */

/**
 * リングバッファを作る。
 * @param {number} [size]
 * @returns {{push: (entry: ErrorEntry) => void, list: () => ErrorEntry[]}}
 */
export function createErrorRing(size = ERROR_RING_SIZE) {
  /** @type {ErrorEntry[]} */
  const entries = [];
  return {
    push(entry) {
      entries.push({ kind: entry.kind, message: String(entry.message), at: entry.at });
      if (entries.length > size) entries.splice(0, entries.length - size);
    },
    list: () => entries.map((e) => ({ ...e })),
  };
}

/**
 * 例外や reject の値を短い文にする（toString が投げる値でも投げない）。
 * @param {unknown} value
 * @returns {string}
 */
export function describeThrown(value) {
  try {
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    return String(value);
  } catch {
    // 意図的に無視: 文にできない値（toString が投げる）は種類だけを残す
    return `（文にできない値: ${typeof value}）`;
  }
}

/**
 * 記録に入れる URL を短くする（問い合わせと # を外し、file: はファイルの名前だけ。'inline' などの語はそのまま）。
 * @param {string} url
 * @returns {string}
 */
export function shortenUrl(url) {
  const bare = String(url).replace(/[?#].*$/, '');
  if (!bare.startsWith('file:')) return bare;
  return `file:…/${bare.slice(bare.lastIndexOf('/') + 1)}`;
}

/**
 * window と文書に、捕まえる係を付ける。返す関数で外す。
 * @param {Window} win
 * @param {Document} doc
 * @param {{push: (entry: ErrorEntry) => void}} ring
 * @param {() => number} now
 * @returns {() => void}
 */
export function installErrorHandlers(win, doc, ring, now) {
  /** @param {ErrorEvent} e */
  const onError = (e) => {
    const where = e.filename ? ` @ ${shortenUrl(e.filename)}:${e.lineno}:${e.colno}` : '';
    ring.push({ kind: 'error', message: `${e.error ? describeThrown(e.error) : e.message}${where}`, at: now() });
  };
  /** @param {PromiseRejectionEvent} e */
  const onRejection = (e) => {
    ring.push({ kind: 'rejection', message: describeThrown(e.reason), at: now() });
  };
  /** @param {SecurityPolicyViolationEvent} e */
  const onCsp = (e) => {
    const directive = e.effectiveDirective || e.violatedDirective;
    ring.push({ kind: 'csp', message: `${directive} ${shortenUrl(e.blockedURI || '')}`, at: now() });
  };
  win.addEventListener('error', onError);
  win.addEventListener('unhandledrejection', onRejection);
  doc.addEventListener('securitypolicyviolation', onCsp, true);
  return () => {
    win.removeEventListener('error', onError);
    win.removeEventListener('unhandledrejection', onRejection);
    doc.removeEventListener('securitypolicyviolation', onCsp, true);
  };
}
