// @ts-check
// ブラウザの基盤の E2E（T1_spec AC-T1c-03・05・06・07・08・19。T1c-1）: 環境の偽装（?debug=1 のときだけ）、kv と ImageStore の
// 縮退（page.addInitScript で障害を注入）、プローブの後片付け、ゴールデン値の突き合わせ（Chromium・WebKit の中の値と
// Node の golden_rng.json・core/text.js）、オフラインの起動版。共通フィクスチャの網（外部要求・console の error・
// pageerror・CSP 違反・WebRTC）は全テストにかかる（例外 0 はそこで見る）。
// このファイルは npm run check の E2E の段（tools/gate.mjs の E2E_SMOKE_SPECS）に入っていないので、
// node tools/build.mjs の後に npx playwright test test/e2e/platform.spec.mjs と 4 つの --project で回す。

import { readFileSync } from 'node:fs';
import { normalizeName } from '../../src/core/text.js';
import { expect, test, waitForMark } from './fixtures.mjs';

/** 正のゴールデン値（node tools/golden.mjs が作る。期待はアプリの関数で作らない）。 */
const GOLDEN = JSON.parse(readFileSync(new URL('../fixtures/golden_rng.json', import.meta.url), 'utf8'));

/** 判定の 8 項目（data-* の dataset のキーと __game.debug.env() のキー）。 */
const FLAGS = ['ios', 'webkitItp', 'android', 'standalone', 'inApp', 'touch', 'file', 'secureContext'];

/** <html> の data-* と、debug.env() があればその値（無ければ null）。 */
const READ_ENV = `({
  dataset: Object.fromEntries(Object.entries(document.documentElement.dataset)),
  debugEnv: window.__game.debug ? window.__game.debug.env() : null,
})`;

/** localStorage の ringline. で始まるキー。 */
const RINGLINE_KEYS = `Object.keys(localStorage).filter((k) => k.startsWith('ringline.')).sort()`;

/** DB ringline の images の件数（無い store は -1、開けなければ -3）。 */
const COUNT_IMAGES = `new Promise((resolve) => {
  const req = indexedDB.open('ringline');
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('images')) { db.close(); resolve(-1); return; }
    const c = db.transaction('images', 'readonly').objectStore('images').count();
    c.onsuccess = () => { db.close(); resolve(c.result); };
    c.onerror = () => { db.close(); resolve(-2); };
  };
  req.onerror = () => resolve(-3);
})`;

/** 障害の注入（addInitScript。文書ごとに最初に動く）。 */
const FAULTS = Object.freeze({
  /** localStorage の setItem が SecurityError（設定で拒まれた形）。 */
  lsBlocked: "Storage.prototype.setItem = function () { throw new DOMException('E2E の障害', 'SecurityError'); };",
  /** window.localStorage を読むと SecurityError（Chrome で cookie を止めた形。guidelines §4.6 S1）。 */
  lsGetterThrows:
    "Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('E2E の障害', 'SecurityError'); } });",
  /** kv のプローブの読み戻しだけが食い違う（プローブは失敗し、その後の書き込みは本物に届く形）。 */
  lsProbeMismatch: `(() => {
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) { return key === 'ringline.probe' ? 'x' : getItem.call(this, key); };
  })();`,
  /** IndexedDB の open が投げる。 */
  idbBlocked: "IDBFactory.prototype.open = function () { throw new DOMException('E2E の障害', 'InvalidStateError'); };",
  /** IndexedDB の open が返らない（iOS の初回の open の形）。 */
  idbHang: 'IDBFactory.prototype.open = function () { return {}; };',
});

/**
 * ImageStore のプローブの put の後の障害（BREAK-01・AC-02・SPEC-01）。window.__e2eFaultOff を true にすると止まる
 * （数える前に外す）。どれも Safari の接続切れ（UnknownError・InvalidStateError。guidelines §4.6 S3）の形。
 */
const PROBE_FAULTS = Object.freeze({
  /** get が同期で投げる。 */
  getThrows: `(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (...a) {
      if (window.__e2eFaultOff) return get.apply(this, a);
      throw new DOMException('E2E の障害', 'UnknownError');
    };
  })();`,
  /** get の要求が非同期に onerror になる。 */
  getErrors: `(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (...a) {
      if (window.__e2eFaultOff) return get.apply(this, a);
      const req = { error: new DOMException('E2E の障害', 'UnknownError') };
      setTimeout(() => req.onerror && req.onerror(), 0);
      return req;
    };
  })();`,
  /** 読みのトランザクション（readonly）だけが InvalidStateError（接続が閉じかけ）。 */
  readonlyThrows: `(() => {
    const tx = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (names, mode) {
      if (!window.__e2eFaultOff && mode === 'readonly') throw new DOMException('E2E の障害', 'InvalidStateError');
      return tx.call(this, names, mode);
    };
  })();`,
  /** get が接続を閉じてから投げる（同じ接続では消せない。開き直して消す道）。 */
  getClosesDb: `(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (...a) {
      if (window.__e2eFaultOff) return get.apply(this, a);
      this.transaction.db.close();
      throw new DOMException('E2E の障害', 'InvalidStateError');
    };
  })();`,
});

/**
 * ?debug=1 を付けて開き、起動と ImageStore のプローブの完了を待つ。
 * @param {import('@playwright/test').Page} page
 * @param {string} appUrl
 * @param {string} [extra] 足す問い合わせ（例 '&selftest=1'）
 */
async function openDebug(page, appUrl, extra = '') {
  await page.goto(`${appUrl}?debug=1${extra}`);
  await waitForMark(page, 'app:ready');
  await waitForMark(page, 'images:probed');
}

test.describe('環境の偽装（AC-T1c-03）', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript('window.__GAME_ENV__ = { ios: true, android: true, standalone: true, inApp: true };');
  });

  test('?debug=1 のとき、__GAME_ENV__ が <html> の data-* と debug.env() に重なる', async ({ page, appUrl }) => {
    await page.goto(`${appUrl}?debug=1`);
    await waitForMark(page, 'app:ready');
    /** @type {{dataset: Record<string, string>, debugEnv: Record<string, unknown> | null}} */
    const got = await page.evaluate(READ_ENV);
    for (const name of ['ios', 'android', 'standalone', 'inApp']) expect(got.dataset[name], name).toBe('true');
    expect(got.debugEnv).not.toBeNull();
    for (const name of FLAGS) expect(String(got.debugEnv?.[name]), name).toBe(got.dataset[name]);
  });

  test('?debug=1 が無いと重ならない（standalone・inApp は本物の false のまま。debug も無い）', async ({ page, appUrl }) => {
    await page.goto(appUrl);
    await waitForMark(page, 'app:ready');
    /** @type {{dataset: Record<string, string>, debugEnv: unknown}} */
    const got = await page.evaluate(READ_ENV);
    expect(got.dataset.standalone).toBe('false');
    expect(got.dataset.inApp).toBe('false');
    expect(got.debugEnv).toBeNull();
    expect(Object.keys(got.dataset).sort()).toEqual([...FLAGS].sort());
  });

  test('debug.env({...}) で偽装し直すと data-* も付け直す（真偽値でない値・知らない名前は捨てる）', async ({ page, appUrl }) => {
    await page.goto(`${appUrl}?debug=1`);
    await waitForMark(page, 'app:ready');
    /** @type {Record<string, unknown>} */
    const env = await page.evaluate("window.__game.debug.env({ file: true, standalone: 0, lastExportAt: 1 })");
    expect(env.file).toBe(true);
    expect(env.standalone).toBe(true);
    expect(env).not.toHaveProperty('lastExportAt');
    expect(await page.evaluate('document.documentElement.dataset.file')).toBe('true');
  });
});

test.describe('kv と ImageStore の縮退・後片付け（AC-T1c-05・06）', () => {
  test('ふつうに起動すると kv は ls、プローブの後に ringline. のキーが残らず、images は 0 件（Chromium の http は idb）', async ({
    page,
    appUrl,
    browserName,
  }) => {
    await openDebug(page, appUrl);
    /** @type {{kv: string, images: string}} */
    const mode = await page.evaluate('window.__game.debug.storage.mode()');
    expect(mode.kv).toBe('ls');
    if (browserName === 'chromium' && !appUrl.startsWith('file:')) expect(mode.images).toBe('idb');
    expect(await page.evaluate(RINGLINE_KEYS)).toEqual([]);
    if (mode.images === 'idb') expect(await page.evaluate(COUNT_IMAGES)).toBe(0);
  });

  test('localStorage の setItem が投げても例外 0 で起動し、kv はメモリ（mem）に縮退する', async ({ page, appUrl }) => {
    await page.addInitScript(FAULTS.lsBlocked);
    await openDebug(page, appUrl);
    /** @type {{kv: string, images: string}} */
    const mode = await page.evaluate('window.__game.debug.storage.mode()');
    expect(mode.kv).toBe('mem');
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate('window.__game.errors()')).toEqual([]);
  });

  test('IndexedDB を使えなくすると ImageStore は ls になり、ls の試験用のキーは残らない', async ({ page, appUrl }) => {
    await page.addInitScript(FAULTS.idbBlocked);
    await openDebug(page, appUrl);
    /** @type {{kv: string, images: string}} */
    const mode = await page.evaluate('window.__game.debug.storage.mode()');
    expect(mode).toEqual({ kv: 'ls', images: 'ls' });
    expect(await page.evaluate(RINGLINE_KEYS)).toEqual([]);
  });

  test('IndexedDB と localStorage の両方がだめなら ImageStore は mem', async ({ page, appUrl }) => {
    await page.addInitScript(FAULTS.lsBlocked);
    await page.addInitScript(FAULTS.idbBlocked);
    await openDebug(page, appUrl);
    expect(await page.evaluate('window.__game.debug.storage.mode()')).toEqual({ kv: 'mem', images: 'mem' });
  });

  for (const [name, fault] of Object.entries(PROBE_FAULTS)) {
    test(`put の後に読みが失敗しても（${name}）、試験用の記録 __probe__ を残さない（AC-T1c-06「必ず消す」）`, async ({
      page,
      appUrl,
    }) => {
      await page.addInitScript(fault);
      await openDebug(page, appUrl);
      expect(await page.evaluate('window.__game.debug.storage.mode()')).toEqual({ kv: 'ls', images: 'ls' });
      await page.evaluate('window.__e2eFaultOff = true');
      expect(await page.evaluate(COUNT_IMAGES)).toBe(0);
      expect(await page.evaluate(RINGLINE_KEYS)).toEqual([]);
    });
  }

  test('window.localStorage を読むと投げる環境でも例外 0 で起動し、kv は mem に縮退する（guidelines §4.6 S1。BREAK-08）', async ({
    page,
    appUrl,
  }) => {
    await page.addInitScript(FAULTS.lsGetterThrows);
    await openDebug(page, appUrl);
    expect(await page.evaluate('window.__game.debug.storage.mode().kv')).toBe('mem');
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate('window.__game.errors()')).toEqual([]);
  });

  test('kv が mem に縮退した後は、本物の localStorage に ringline. のキーを書かない（「印を書く」も。BREAK-08）', async ({
    page,
    appUrl,
  }) => {
    await page.addInitScript(FAULTS.lsProbeMismatch);
    await openDebug(page, appUrl, '&selftest=1');
    expect(await page.evaluate('window.__game.debug.storage.mode().kv')).toBe('mem');
    await waitForMark(page, 'selftest:done');
    await page.locator('button[data-action="mark-write"]').click();
    await expect
      .poll(() => page.evaluate(`document.querySelector('.st-row[data-item="mark.kv"] .st-value').textContent`))
      .toMatch(/^あり: .*（kv はメモリ: 閉じると消える）$/);
    expect(await page.evaluate(RINGLINE_KEYS)).toEqual([]);
  });

  test('IndexedDB の open が返らなくても起動を待たせず（app:ready が先）、2 秒×2 回で打ち切って ls になる', async ({
    page,
    appUrl,
  }) => {
    await page.addInitScript(FAULTS.idbHang);
    await page.goto(`${appUrl}?debug=1`);
    await waitForMark(page, 'app:ready');
    expect(await page.evaluate('window.__game.debug.storage.mode().images')).toBe('probing');
    await expect(page.locator('h1')).toBeVisible();
    await waitForMark(page, 'images:probed');
    /** @type {{ready: number, probed: number}} */
    const marks = await page.evaluate(`({
      ready: performance.getEntriesByName('app:ready')[0].startTime,
      probed: performance.getEntriesByName('images:probed')[0].startTime,
    })`);
    // 下限は文書の始まりから（プローブは起動の途中で始まるので、app:ready からの差は 4,000ms より短くなりうる）
    expect(marks.probed).toBeGreaterThanOrEqual(3990);
    // 再試行は 1 回だけ（3 回試すと 6,000ms を超える。BREAK-05）
    expect(marks.probed - marks.ready).toBeLessThan(5900);
    expect(await page.evaluate('window.__game.debug.storage.mode()')).toEqual({ kv: 'ls', images: 'ls' });
  });
});

/** navigator.storage.persist の呼び出しを数える（addInitScript。guidelines §4.7 T2: 起動では呼ばない）。 */
const COUNT_PERSIST = `(() => {
  window.__e2ePersistCalls = 0;
  if (typeof StorageManager === 'undefined' || typeof StorageManager.prototype.persist !== 'function') return;
  const persist = StorageManager.prototype.persist;
  StorageManager.prototype.persist = function () {
    window.__e2ePersistCalls++;
    return persist.call(this);
  };
})();`;

test('persist() は、起動でも自己診断を開いただけでも呼ばず、ボタンを押したときだけ 1 回呼ぶ（guidelines §4.7 T2。BREAK-08）', async ({
  page,
  appUrl,
}) => {
  await page.addInitScript(COUNT_PERSIST);
  await openDebug(page, appUrl);
  expect(await page.evaluate('window.__e2ePersistCalls')).toBe(0);
  await page.goto(`${appUrl}?selftest=1`);
  await waitForMark(page, 'selftest:done');
  expect(await page.evaluate('window.__e2ePersistCalls')).toBe(0);
  const hasPersist = await page.evaluate("typeof StorageManager !== 'undefined' && typeof navigator.storage?.persist === 'function'");
  await page.locator('button[data-action="persist"]').click();
  await expect
    .poll(() => page.evaluate(`document.querySelector('.st-row[data-item="storage.persist"] .st-value').textContent`))
    .not.toBe('未実行（ボタンを押したときだけ試す）');
  expect(await page.evaluate('window.__e2ePersistCalls')).toBe(hasPersist ? 1 : 0);
});

test('navigator.storage が無いと、debug.storage.estimate() は reason が列挙の unavailable（文は detail）で、行は「未対応」（SPEC-04）', async ({
  page,
  appUrl,
}) => {
  await page.addInitScript("Object.defineProperty(Navigator.prototype, 'storage', { get: () => undefined, configurable: true });");
  await openDebug(page, appUrl);
  expect(await page.evaluate('window.__game.debug.storage.estimate()')).toEqual({
    ok: false,
    reason: 'unavailable',
    detail: 'navigator.storage.estimate が無い',
  });
  await page.goto(`${appUrl}?selftest=1`);
  await waitForMark(page, 'selftest:done');
  /** @type {[string | undefined, string | null][]} */
  const rows = await page.evaluate(`['storage.persisted', 'storage.estimate'].map((item) => {
    const r = document.querySelector('.st-row[data-item="' + item + '"]');
    return [r.dataset.state, r.querySelector('.st-value').textContent];
  })`);
  expect(rows).toEqual([
    ['na', '未対応（navigator.storage.persisted が無い）'],
    ['na', '未対応（navigator.storage.estimate が無い）'],
  ]);
});

test.describe('捕まえたエラーの記録（app/errors.js。guidelines §5.6。BREAK-06・SEC-04）', () => {
  test('error を 105 件起こすと、最新の 100 件だけを古い順に持ち、errors() は複製を返す', async ({ page, appUrl }) => {
    await openDebug(page, appUrl);
    /** @type {{count: number, first: string, last: string, isCopy: boolean}} */
    const got = await page.evaluate(`(() => {
      for (let i = 0; i < 105; i++) window.dispatchEvent(new ErrorEvent('error', { message: 'e2e-' + i }));
      const list = window.__game.errors();
      list.pop();
      return {
        count: window.__game.errors().length,
        first: list[0].message,
        last: window.__game.errors()[99].message,
        isCopy: window.__game.errors().length === 100,
      };
    })()`);
    expect(got).toEqual({ count: 100, first: 'e2e-5', last: 'e2e-104', isCopy: true });
  });

  test('unhandledrejection を kind rejection で記録する', async ({ page, appUrl }) => {
    await openDebug(page, appUrl);
    /** @type {{kind: string, message: string}[]} */
    const got = await page.evaluate(`(() => {
      const reason = new Error('e2e の reject');
      window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise: Promise.resolve(), reason }));
      return window.__game.errors().map((e) => ({ kind: e.kind, message: e.message }));
    })()`);
    expect(got).toEqual([{ kind: 'rejection', message: 'Error: e2e の reject' }]);
  });

  test('error の場所は、ファイルの名前と行・列だけにする（file:// のフォルダ・問い合わせを入れない。SEC-04）', async ({
    page,
    appUrl,
  }) => {
    await openDebug(page, appUrl);
    /** @type {string[]} */
    const got = await page.evaluate(`(() => {
      for (const filename of ['file:///C:/Users/someone/secret/dist/index.html?selftest=1&who=x', 'http://127.0.0.1:4173/?q=1#h']) {
        window.dispatchEvent(new ErrorEvent('error', { message: 'm', filename, lineno: 22, colno: 7 }));
      }
      return window.__game.errors().map((e) => e.message);
    })()`);
    expect(got).toEqual(['m @ file:…/index.html:22:7', 'm @ http://127.0.0.1:4173/:22:7']);
  });
});

test.describe('画面の大きさ（platform/viewport.js。T1_spec §3.1。BREAK-06）', () => {
  /** 自己診断の screen.inner の行の書き換えを数える（MutationObserver）。 */
  const COUNT_INNER_UPDATES = `(() => {
    const value = document.querySelector('.st-row[data-item="screen.inner"] .st-value');
    window.__e2eInnerUpdates = 0;
    new MutationObserver((list) => { window.__e2eInnerUpdates += list.length; }).observe(value, { childList: true });
  })()`;

  test('リサイズの通知は 100ms で間引く（同じタスクの 3 回は 1 回の通知。1 秒も待たせない）', async ({ page, appUrl }) => {
    await page.goto(`${appUrl}?selftest=1`);
    await waitForMark(page, 'selftest:done');
    await page.evaluate(COUNT_INNER_UPDATES);
    await page.evaluate("for (let i = 0; i < 3; i++) window.dispatchEvent(new Event('resize'));");
    await page.waitForTimeout(400);
    expect(await page.evaluate('window.__e2eInnerUpdates')).toBe(1);
  });

  test('--app-h は visualViewport.height（innerHeight ではない）で、大きさを変えると付け直す', async ({ page, appUrl }) => {
    await page.addInitScript(`(() => {
      if (typeof VisualViewport === 'undefined') return;
      const desc = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height');
      Object.defineProperty(VisualViewport.prototype, 'height', {
        configurable: true,
        get() { return window.__e2eVvHeight ?? desc.get.call(this); },
      });
      window.__e2eVvHeight = 333.5;
    })();`);
    await page.goto(appUrl);
    await waitForMark(page, 'app:ready');
    const appH = () => page.evaluate("document.documentElement.style.getPropertyValue('--app-h')");
    expect(await appH()).toBe('333.5px');
    await page.evaluate('window.__e2eVvHeight = 401');
    const size = page.viewportSize();
    await page.setViewportSize({ width: (size?.width ?? 400) - 10, height: (size?.height ?? 700) - 10 });
    await expect.poll(appH).toBe('401px');
  });
});

test.describe('決定性: ブラウザの中の値と Node のゴールデン値（AC-T1c-07・19）', () => {
  test('hashFights の乱数・digest・hash32・checksum32 が golden_rng.json と一致する', async ({ page, appUrl }) => {
    await openDebug(page, appUrl);
    const seeds = GOLDEN.rng.first5.map((/** @type {{seed: number}} */ r) => r.seed);
    /** @type {any} ブラウザの中の計算結果（下で 1 項目ずつ比べる） */
    const got = await page.evaluate(`window.__game.debug.hashFights({ seeds: ${JSON.stringify(seeds)}, R: 12 })`);
    expect(got.kind).toBe('golden-t1');
    expect(got.R).toBe(12);
    expect(got.rng).toEqual(GOLDEN.rng.first5);
    expect(got.digest).toEqual(GOLDEN.digest);
    expect(got.digest.map((/** @type {{hex: string}} */ d) => d.hex)).toEqual(['ed230909', 'b5f05b1f', '29186315', '0e3babde']);
    // 返りが空でも下のループは合格してしまうので、行の数の下限を先に見る（hash32 は 3、checksum32 は 2。AC-05）
    expect(got.hash32.length).toBeGreaterThanOrEqual(3);
    for (const row of got.hash32) {
      const hit = GOLDEN.hash32.find((/** @type {{args: unknown[]}} */ g) => JSON.stringify(g.args) === JSON.stringify(row.args));
      expect(row.hex, JSON.stringify(row.args)).toBe(hit.hex);
    }
    expect(got.checksum32.length).toBeGreaterThanOrEqual(2);
    for (const row of got.checksum32) {
      const hit = GOLDEN.checksum32.find(
        (/** @type {{input: string, repeat: number}} */ g) => g.input === row.input && g.repeat === row.repeat,
      );
      expect(row.hex, row.input).toBe(hit.hex);
    }
  });

  test('名前の正規化: ① の 2 つの例と、② U+D800 の後ろに U+FC00〜U+FFFF の 1,024 通りが Node と同じで、孤立したサロゲートと U+FEFF が残らない', async ({
    page,
    appUrl,
  }) => {
    await openDebug(page, appUrl);
    /** @type {{fixed: {id: string, output: number[] | boolean}[], sweep: {unit: number, output: number[]}[]}} */
    const names = await page.evaluate('window.__game.debug.hashFights({}).then((r) => r.names)');
    expect(names.fixed).toEqual([
      { id: 'a-d800-feff-b', output: [0x61, 0x62] },
      { id: 'a-feff', output: false },
    ]);
    expect(names.sweep.map((s) => s.unit)).toEqual(Array.from({ length: 1024 }, (_, i) => 0xfc00 + i));
    const mismatches = [];
    const leftovers = [];
    for (const { unit, output } of names.sweep) {
      const node = normalizeName(String.fromCharCode(0x61, 0xd800, unit, 0x62));
      const nodeUnits = Array.from({ length: node.length }, (_, i) => node.charCodeAt(i));
      if (JSON.stringify(nodeUnits) !== JSON.stringify(output)) mismatches.push(unit.toString(16));
      if (output.some((u) => u === 0xfeff || (u >= 0xd800 && u <= 0xdfff))) leftovers.push(unit.toString(16));
    }
    expect(mismatches).toEqual([]);
    expect(leftovers).toEqual([]);
  });
});

test('オフラインの起動版: 読み込んだ後に setOffline(true) にしても hashFights とタイトルが動き、外部への要求 0（AC-T1c-08）', async ({
  page,
  appUrl,
  context,
}) => {
  await openDebug(page, appUrl);
  await context.setOffline(true);
  /** @type {{digest: {hex: string}[]}} */
  const got = await page.evaluate('window.__game.debug.hashFights({ seeds: [1] })');
  expect(got.digest[0].hex).toBe('ed230909');
  await expect(page.locator('h1')).toHaveText('リングライン —拳で描く人生曲線—');
  expect(await page.evaluate('window.__game.scene()')).toBe('title');
  await context.setOffline(false);
});
