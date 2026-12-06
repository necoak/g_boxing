// @ts-check
// ページのライフサイクルの購読の口（T1_spec §3.1・§3.4 のライフサイクル、QR-013、06 E2E-23）。visibilitychange・freeze・
// resume（文書）と pagehide・pageshow・storage（window）を 1 つの形の出来事にして知らせる。処理の中身（一時停止・保存）は
// T4・T5。storage の出来事はキーの名前だけを渡す（値は渡さない。ログにセーブの全文を書かない。guidelines §5.7）。

/** 購読する出来事（T1_spec §3.1）。 */
export const LIFECYCLE_EVENTS = Object.freeze(
  /** @type {const} */ (['visibilitychange', 'pagehide', 'pageshow', 'freeze', 'resume', 'storage']),
);

/**
 * ライフサイクルの出来事（JSON にできる素のデータ）。
 * @typedef {object} LifecycleEvent
 * @property {typeof LIFECYCLE_EVENTS[number]} type
 * @property {number} at  performance.now() のミリ秒
 * @property {'visible' | 'hidden'} visibility  出来事の時点の document.visibilityState
 * @property {boolean} [persisted]  pagehide・pageshow の persisted（bfcache に入った・から戻った）
 * @property {string | null} [key]  storage の変わったキー（null は clear）
 */

/**
 * ライフサイクルの出来事を購読する。返す関数で外す。
 * @param {Window} win
 * @param {Document} doc
 * @param {(event: LifecycleEvent) => void} listener
 * @param {() => number} now
 * @returns {() => void}
 */
export function subscribeLifecycle(win, doc, listener, now) {
  const visibility = () => (doc.visibilityState === 'hidden' ? 'hidden' : 'visible');
  /** @type {[EventTarget, string, (e: Event) => void][]} */
  const bindings = [
    [doc, 'visibilitychange', () => listener({ type: 'visibilitychange', at: now(), visibility: visibility() })],
    [doc, 'freeze', () => listener({ type: 'freeze', at: now(), visibility: visibility() })],
    [doc, 'resume', () => listener({ type: 'resume', at: now(), visibility: visibility() })],
    [
      win,
      'pagehide',
      (e) =>
        listener({
          type: 'pagehide',
          at: now(),
          visibility: visibility(),
          persisted: /** @type {PageTransitionEvent} */ (e).persisted === true,
        }),
    ],
    [
      win,
      'pageshow',
      (e) =>
        listener({
          type: 'pageshow',
          at: now(),
          visibility: visibility(),
          persisted: /** @type {PageTransitionEvent} */ (e).persisted === true,
        }),
    ],
    [
      win,
      'storage',
      (e) => {
        const key = /** @type {StorageEvent} */ (e).key;
        listener({ type: 'storage', at: now(), visibility: visibility(), key });
      },
    ],
  ];
  for (const [target, type, handler] of bindings) target.addEventListener(type, handler);
  return () => {
    for (const [target, type, handler] of bindings) target.removeEventListener(type, handler);
  };
}
