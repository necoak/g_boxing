// @ts-check
// 自己診断（app/selftest.js）の後ろの部品（T1c-1 のレビュー SPEC-10 で selftest.js から移した。振る舞いは変えていない）:
// Canvas の fps の測り（S-7）、スパイク（&spike=1 のときだけ。S-1・S-2・S-4・S-5・S-8）と S-5 の画像の縮め、
// selftest.js と共有する小さな部品（例外と失敗の Result の文、行・ボタン・文脈の型）。selftest.js がここを import する
// （向きはその 1 つだけ。ここから selftest.js は import しない〔型も〕。循環を作らない）。

import { runIdbSpike } from '../platform/images/store.js';

/** fps を測る時間（ミリ秒。T1_spec §3.4 の「3 秒」）と、測りの Canvas の CSS の高さ。 */
const FPS_RUN_MS = 3000;
const FPS_CANVAS_CSS_HEIGHT = 80;

/** @typedef {'ok' | 'ng' | 'info' | 'na' | 'todo' | 'pending'} RowState */
/** @typedef {{set: (state: RowState, text: string) => void}} Row */
/** @typedef {() => Promise<void> | void} OnTap */
/** @typedef {(parent: HTMLElement, action: string, label: string, onTap: OnTap) => HTMLButtonElement} Button */

/**
 * 自己診断に要るもの（boot が渡す）。
 * @typedef {object} SelftestContext
 * @property {Window} win
 * @property {Document} doc
 * @property {HTMLElement} root
 * @property {() => import('../platform/env.js').Env} env
 * @property {import('../platform/kv.js').Kv} kv
 * @property {Promise<import('../platform/images/store.js').ImageProbeResult>} imageProbe
 * @property {import('../platform/viewport.js').Viewport} viewport
 * @property {() => {bootMs: number | null, readyMarkMs: number | null}} perf
 * @property {() => number} now
 * @property {boolean} isSpike  &spike=1
 * @property {(where: string, e: unknown) => void} reportCaught  境界で捕まえたプログラムの誤りを記録する（boot）
 */

/**
 * 例外を短い文にする。
 * @param {unknown} e
 * @returns {string}
 */
export const reasonOf = (e) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

/** 失敗の理由（Result の reason。guidelines §4.6 S1・§5.3）の表示。 */
const REASON_TEXT = Object.freeze({ quota: '容量不足', unavailable: '未対応', timeout: '時間切れ', unknown: '失敗' });

/**
 * 失敗の Result を 1 行の文にする（「時間切れ: open が 2000ms で返らない」など）。
 * @param {{reason: string, detail: string}} failed
 * @returns {string}
 */
export const failText = (failed) => {
  const label = Object.hasOwn(REASON_TEXT, failed.reason)
    ? REASON_TEXT[/** @type {keyof typeof REASON_TEXT} */ (failed.reason)]
    : failed.reason;
  return `${label}: ${failed.detail}`;
};

/**
 * Canvas の簡単なアニメを回して fps を測る（S-7。width は CSS の幅 × 倍率）。rAF が止まる（非表示）ときも時間で終える。
 * @param {Window} win
 * @param {HTMLCanvasElement} canvas
 * @param {number} scale
 * @param {() => number} now
 * @returns {Promise<{fps: number, width: number, height: number}>}
 */
export function measureFps(win, canvas, scale, now) {
  const cssWidth = Math.max(1, Math.round(canvas.getBoundingClientRect().width));
  canvas.width = Math.round(cssWidth * scale);
  canvas.height = Math.round(FPS_CANVAS_CSS_HEIGHT * scale);
  const g = canvas.getContext('2d');
  return new Promise((resolve) => {
    let frames = 0;
    let isRunning = true;
    const start = now();
    /** @param {number} t */
    const tick = (t) => {
      if (!isRunning) return;
      frames++;
      if (g) {
        const w = canvas.width;
        const h = canvas.height;
        g.fillStyle = '#0d1016';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#f2f4f8';
        const x = ((t / 4) % w) | 0;
        g.fillRect(x, h / 4, h / 2, h / 2);
        g.strokeStyle = '#b4bccb';
        g.beginPath();
        for (let i = 0; i <= 32; i++) g.lineTo((w * i) / 32, h / 2 + (h / 3) * Math.sin(i / 3 + t / 300));
        g.stroke();
      }
      win.requestAnimationFrame(tick);
    };
    win.requestAnimationFrame(tick);
    setTimeout(() => {
      isRunning = false;
      const sec = (now() - start) / 1000;
      resolve({ fps: Math.round((frames / sec) * 10) / 10, width: canvas.width, height: canvas.height });
    }, FPS_RUN_MS);
  });
}

/**
 * スパイク（&spike=1 のときだけ。T1_spec §3.4 の S-1・S-2・S-4・S-5・S-8）。押したときだけ動く。
 * @param {SelftestContext} ctx
 * @param {(title: string) => HTMLElement} section
 * @param {(parent: HTMLElement, item: string, label: string) => Row} row
 * @param {Button} button
 */
export function renderSpikes(ctx, section, row, button) {
  const { doc, win } = ctx;
  const s = section('スパイク');
  const s1 = row(s, 'spike.s1', 'S-1 IndexedDB に 100 枚（約 5MB）');
  s1.set('info', '未実行');
  button(s, 'spike-s1', 'S-1 を試す', async () => {
    s1.set('pending', '実行中…');
    const r = await runIdbSpike(win, ctx.now);
    const counts = `書いた ${r.written} 枚・読めた ${r.readBack} 枚・${r.totalBytes} バイト`;
    const times = `書き ${Math.round(r.writeMs)}ms・読み ${Math.round(r.readMs)}ms`;
    const failed = r.reason ? ` ${failText({ reason: r.reason, detail: r.detail })}` : '';
    s1.set(r.ok && r.isDeleted ? 'ok' : 'ng', `${counts}・${times}・DB を消した ${r.isDeleted}${failed}`);
  });
  const s2 = row(s, 'spike.s2', 'S-2 localStorage の実効の上限');
  s2.set('info', '未実行');
  button(s, 'spike-s2', 'S-2 を試す', () => {
    const r = ctx.kv.measureSpikeCapacity();
    if (!r) s2.set('na', 'kv がメモリに縮退しているので測らない');
    else {
      const text = `${r.chars} 文字（${r.keys} キー・止まり ${r.stoppedBy}・${r.lastError || '例外なし'}・後片付け ${r.isCleaned}）`;
      s2.set(r.isCleaned ? 'info' : 'ng', text);
    }
  });

  // S-4: JSON のファイルの選択・navigator.share({files})・<a download>
  const s4 = row(s, 'spike.s4', 'S-4 ファイルの選択・共有・ダウンロード');
  s4.set('info', '未実行');
  const json = JSON.stringify({ ringline: 'selftest-s4', v: 1 });
  const jsonInput = doc.createElement('input');
  jsonInput.type = 'file';
  jsonInput.accept = '.json,application/json';
  jsonInput.dataset.action = 'spike-s4-file';
  jsonInput.addEventListener('change', () => {
    const file = jsonInput.files && jsonInput.files[0];
    if (!file) return;
    // ファイルの名前は出さない（書き出しを送ってもらうので、利用者の名前などを入れない。SEC-04）
    file.text().then(
      (text) => s4.set('info', `選んだ: ${file.size} バイト・${text.length} 文字`),
      (e) => s4.set('ng', `読めない: ${reasonOf(e)}`),
    );
  });
  s.append(jsonInput);
  button(s, 'spike-s4-share', 'share({files}) を試す', async () => {
    const file = new File([json], 'ringline-selftest.json', { type: 'application/json' });
    const nav = win.navigator;
    // 機能の有無は env.has（platform/env.js の機能検出。guidelines §2.3）で見る
    const has = ctx.env().has;
    if (!has.share || !has.canShare) return s4.set('na', 'share: 未対応');
    if (!nav.canShare({ files: [file] })) return s4.set('na', 'canShare({files}) が false');
    try {
      await nav.share({ files: [file] });
      s4.set('info', 'share: 解決（保存できたかはアプリには分からない）');
    } catch (e) {
      s4.set('info', `share: ${reasonOf(e)}`);
    }
  });
  button(s, 'spike-s4-download', '<a download> を試す', () => {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = doc.createElement('a');
    a.download = 'ringline-selftest.json';
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    s4.set('info', 'download: クリックした');
  });

  // S-5: 画像を 1 枚選んでデコード・中央 256×256 の JPEG（03 §7.6 手順 7）
  const s5 = row(s, 'spike.s5', 'S-5 画像のデコードと 256×256 の JPEG');
  s5.set('info', '未実行');
  const imageInput = doc.createElement('input');
  imageInput.type = 'file';
  imageInput.accept = 'image/*';
  imageInput.dataset.action = 'spike-s5-file';
  imageInput.addEventListener('change', () => {
    const file = imageInput.files && imageInput.files[0];
    if (!file) return;
    decodeAndShrink(win, doc, file, ctx.now).then(
      (text) => s5.set('info', text),
      (e) => s5.set('ng', reasonOf(e)),
    );
  });
  s.append(imageInput);

  // S-8: 名前の入力欄（キーボードの表示中の --app-h）
  const s8 = row(s, 'spike.s8', 'S-8 入力欄にフォーカスしたときの --app-h');
  const nameInput = doc.createElement('input');
  nameInput.type = 'text';
  nameInput.spellcheck = false;
  nameInput.autocomplete = 'off';
  nameInput.setAttribute('autocapitalize', 'off');
  nameInput.dataset.action = 'spike-s8-input';
  s.append(nameInput);
  const showAppH = () => {
    const v = ctx.viewport.snapshot();
    s8.set('info', `--app-h ${v.appH}px・innerHeight ${v.innerHeight}・フォーカス ${doc.activeElement === nameInput}`);
  };
  showAppH();
  ctx.viewport.subscribe(showAppH);
  nameInput.addEventListener('focus', () => setTimeout(showAppH, 500));
  nameInput.addEventListener('blur', () => setTimeout(showAppH, 500));
}

/**
 * S-5: 画像をデコードし、中央の正方形を 256×256 に縮めて JPEG（品質 0.85）にする。
 * @param {Window} win
 * @param {Document} doc
 * @param {File} file
 * @param {() => number} now
 * @returns {Promise<string>}
 */
async function decodeAndShrink(win, doc, file, now) {
  const t0 = now();
  const bitmap = await win.createImageBitmap(file, { imageOrientation: 'from-image' });
  const decodeMs = now() - t0;
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = doc.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2d の Canvas が無い');
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  const { width, height } = bitmap;
  bitmap.close();
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  const orientation = width === height ? '正方形' : width > height ? '横長' : '縦長';
  const jpeg = blob ? `${blob.size} バイト・${blob.type}` : '作れない';
  const size = `${width}×${height}（${orientation}。EXIF の向きを当てた後）`;
  return `デコード ${Math.round(decodeMs)}ms・${size}・JPEG ${jpeg}・元 ${file.size} バイト`;
}
