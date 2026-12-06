// @ts-check
// ログ（guidelines §5.7）。log.debug・info・warn・error だけを使い、console を直接呼ばない（LINT-11）。記録は端末内の
// 最新 200 件のリングバッファだけで、外部に送らない。本番の既定は warn 以上、?debug=1 か dev のビルドで debug 以上。
// プログラムの誤り（error）だけは、渡された出力先（boot が window の console を値として渡す）にも出す
// （guidelines §5.6。想定内の失敗は info に記録し、console.error に出さない）。画像のバイト列やセーブの全文は書かない。

/** 持つ件数（guidelines §5.7）。 */
export const LOG_RING_SIZE = 200;

/** 重さの順。 */
const LEVELS = Object.freeze(/** @type {const} */ (['debug', 'info', 'warn', 'error']));

/** @typedef {typeof LEVELS[number]} LogLevel */

/**
 * ログの 1 件。
 * @typedef {object} LogEntry
 * @property {LogLevel} level
 * @property {string} message
 * @property {number} at  performance.now() のミリ秒
 */

/**
 * ログの出力先（console と同じ形の一部。error だけ使う）。
 * @typedef {{error: (...args: unknown[]) => void}} LogSink
 */

/**
 * @typedef {object} Logger
 * @property {(message: string) => void} debug
 * @property {(message: string) => void} info
 * @property {(message: string) => void} warn
 * @property {(message: string, error?: unknown) => void} error
 * @property {() => LogEntry[]} entries  記録の複製（古い順）
 * @property {LogLevel} level
 */

/**
 * ロガーを作る。
 * @param {{level: LogLevel, now: () => number, sink?: LogSink | null, size?: number}} options
 * @returns {Logger}
 */
export function createLogger({ level, now, sink = null, size = LOG_RING_SIZE }) {
  const threshold = LEVELS.indexOf(level);
  /** @type {LogEntry[]} */
  const ring = [];
  /**
   * @param {LogLevel} entryLevel
   * @param {string} message
   * @returns {boolean} 記録したか
   */
  const record = (entryLevel, message) => {
    if (LEVELS.indexOf(entryLevel) < threshold) return false;
    ring.push({ level: entryLevel, message: String(message), at: now() });
    if (ring.length > size) ring.splice(0, ring.length - size);
    return true;
  };
  return {
    debug: (message) => void record('debug', message),
    info: (message) => void record('info', message),
    warn: (message) => void record('warn', message),
    error: (message, error) => {
      if (record('error', message) && sink) sink.error(`[ringline] ${message}`, error);
    },
    entries: () => ring.map((e) => ({ ...e })),
    level,
  };
}
