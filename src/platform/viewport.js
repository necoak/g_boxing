// @ts-check
// 画面の大きさと安全領域（03 §5.1 手順 2・§5.6(2)、guidelines §2.3、T1_spec §3.1、REQ-033）。
// --app-h を visualViewport.height（無ければ innerHeight）で <html> に付け、安全領域の 4 値を読み、リサイズ・回転・
// visualViewport の変化を 100ms で間引いて購読者に知らせる。レイアウトモードと tier の計算は T4a（ui/match/layout.calc.js）。

/** リサイズ・回転の通知を間引く間隔（ミリ秒。T1_spec §3.1）。 */
export const VIEWPORT_THROTTLE_MS = 100;

/**
 * 画面の大きさの記録（JSON にできる素のデータ。自己診断と後の __game.layout() の土台）。
 * @typedef {object} ViewportSnapshot
 * @property {number} innerWidth
 * @property {number} innerHeight
 * @property {{width: number, height: number, scale: number, offsetTop: number} | null} visualViewport
 * @property {number} appH  --app-h に付けた値（CSS px）
 * @property {{top: number, right: number, bottom: number, left: number}} safeArea  CSS px
 * @property {number} dpr
 */

/**
 * @typedef {object} Viewport
 * @property {() => ViewportSnapshot} snapshot  今の値（複製）
 * @property {(listener: (snap: ViewportSnapshot) => void) => () => void} subscribe  変化を知らせる（返す関数で外す）
 * @property {() => void} dispose  購読と安全領域の測り用の要素を外す
 */

/**
 * CSS の長さ（'12px'）を数にする（読めなければ 0）。
 * @param {string} value
 * @returns {number}
 */
function px(value) {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * 画面の大きさの購読を始める（--app-h を付けてから返す）。
 * @param {Window} win
 * @param {Document} doc
 * @returns {Viewport}
 */
export function startViewport(win, doc) {
  // 安全領域は env() を padding に入れた見えない要素で読む（JavaScript から env() を直接読む API が無いため）
  const probe = doc.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  for (const [name, value] of [
    ['position', 'fixed'],
    ['visibility', 'hidden'],
    ['pointer-events', 'none'],
    ['inset', '0 auto auto 0'],
    ['width', '0'],
    ['height', '0'],
    [
      'padding',
      'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)',
    ],
  ]) {
    probe.style.setProperty(name, value);
  }
  if (doc.body) doc.body.append(probe);

  /** @type {Set<(snap: ViewportSnapshot) => void>} */
  const listeners = new Set();
  /** @type {ViewportSnapshot} */
  let current = measure();
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  /** @returns {ViewportSnapshot} */
  function measure() {
    const vv = win.visualViewport ?? null;
    const appH = vv ? vv.height : win.innerHeight;
    doc.documentElement.style.setProperty('--app-h', `${appH}px`);
    const style = typeof win.getComputedStyle === 'function' ? win.getComputedStyle(probe) : null;
    return {
      innerWidth: win.innerWidth,
      innerHeight: win.innerHeight,
      visualViewport: vv ? { width: vv.width, height: vv.height, scale: vv.scale, offsetTop: vv.offsetTop } : null,
      appH,
      safeArea: {
        top: style ? px(style.paddingTop) : 0,
        right: style ? px(style.paddingRight) : 0,
        bottom: style ? px(style.paddingBottom) : 0,
        left: style ? px(style.paddingLeft) : 0,
      },
      dpr: typeof win.devicePixelRatio === 'number' ? win.devicePixelRatio : 1,
    };
  }

  const onChange = () => {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      current = measure();
      for (const listener of listeners) listener(copy(current));
    }, VIEWPORT_THROTTLE_MS);
  };

  win.addEventListener('resize', onChange);
  win.addEventListener('orientationchange', onChange);
  if (win.visualViewport) win.visualViewport.addEventListener('resize', onChange);

  return {
    snapshot: () => copy(current),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      if (timer !== null) clearTimeout(timer);
      win.removeEventListener('resize', onChange);
      win.removeEventListener('orientationchange', onChange);
      if (win.visualViewport) win.visualViewport.removeEventListener('resize', onChange);
      listeners.clear();
      probe.remove();
    },
  };
}

/**
 * 記録の複製（購読者が書き換えても中身が変わらない）。
 * @param {ViewportSnapshot} s
 * @returns {ViewportSnapshot}
 */
function copy(s) {
  return { ...s, visualViewport: s.visualViewport ? { ...s.visualViewport } : null, safeArea: { ...s.safeArea } };
}
