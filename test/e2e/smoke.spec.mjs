// @ts-check
// E2E スモーク（guidelines §10 の「T1〜T7 の間」、T1_spec AC-T1a-08）: 起動 → タイトルが見える、横にはみ出さない。
// コンソールの error 0・pageerror 0・外部への要求 0・CSP 違反 0・resource に外部の URL なしは、共通フィクスチャが見る。
// npm run check では iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium の 4 つで回す（tools/gate.mjs）。
// 起動の印は関数の述語で待つ（waitForMark。文字列の述語は CSP の下のポーリングで EvalError になる。AC-02）。
// T1c-1: __game v1 の T1 の分（AC-T1c-01。CSP 違反の網は共通フィクスチャが __game.errors() で見る）と、自己診断
// ?selftest=1 の全項目（AC-T1c-02。決定性の代表の点は AC-T1c-19 の自己診断の分）。

import { readFileSync } from 'node:fs';
import { ENGINE_VERSION, PHASE, SAVE_SCHEMA } from '../../src/config/version.js';
import { STRINGS_JA } from '../../src/data/strings_ja.js';
import { expect, test, waitForMark } from './fixtures.mjs';

/** 配布物の版（package.json。期待の文はアプリの差し込みの関数を使わずに組む。BREAK-12）。 */
const PACKAGE_VERSION = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

/** 試験の対象の dist の build-report.json（buildTime は dist に埋めた値と同じはず。AC-T1c-16）。 */
const BUILD_REPORT = JSON.parse(readFileSync(new URL('../../dist/build-report.json', import.meta.url), 'utf8'));

/** @param {string} id @returns {string} */
const textOf = (id) => {
  const record = STRINGS_JA.find((r) => r.id === id);
  if (!record) throw new Error(`文言が無い: ${id}`);
  return record.text;
};

test('スモーク: 起動すると app:ready の印が付き、タイトルにアプリ名と版が見える', async ({ page, appUrl }) => {
  await page.goto(appUrl);
  await waitForMark(page, 'app:ready');
  expect(await page.evaluate("performance.getEntriesByName('app:ready').length"), 'app:ready の印はちょうど 1 つ').toBe(1);
  await expect(page.locator('h1')).toHaveText('リングライン —拳で描く人生曲線—');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.title-version')).toHaveText(`バージョン ${PACKAGE_VERSION}`);
  await expect(page).toHaveTitle(textOf('app.shortName'));
});

test('スモーク: 横スクロールが無い（scrollWidth ≤ clientWidth）', async ({ page, appUrl }) => {
  await page.goto(appUrl);
  await waitForMark(page, 'app:ready');
  /** @type {{scrollWidth: number, clientWidth: number}} */
  const size = await page.evaluate(
    '({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth })',
  );
  expect(size.clientWidth).toBeGreaterThan(0);
  expect(size.scrollWidth).toBeLessThanOrEqual(size.clientWidth);
});

test('スモーク: パースした後も <meta charset> が head の 1 番目、CSP のメタが 2 番目の子（WebKit でも。SEC-02）', async ({
  page,
  appUrl,
}) => {
  await page.goto(appUrl);
  await waitForMark(page, 'app:ready');
  /** @type {{cspParent: string | null, cspIndex: number, firstCharset: string | null}} */
  const position = await page.evaluate(`(() => {
    const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    const first = document.head.firstElementChild;
    return {
      cspParent: csp && csp.parentElement ? csp.parentElement.tagName : null,
      cspIndex: csp ? Array.from(document.head.children).indexOf(csp) : -1,
      firstCharset: first ? first.getAttribute('charset') : null,
    };
  })()`);
  expect(position).toEqual({ cspParent: 'HEAD', cspIndex: 1, firstCharset: 'utf-8' });
});

test('スモーク: __game v1 の T1 の分（apiVersion・version・ready・scene・errors。debug は ?debug=1 が無いと無い。AC-T1c-01）', async ({
  page,
  appUrl,
}) => {
  await page.goto(appUrl);
  await waitForMark(page, 'app:ready');
  const game = await page.evaluate(`(async () => {
    const g = window.__game;
    await g.ready;
    return { apiVersion: g.apiVersion, version: g.version, scene: g.scene(), errors: g.errors(), hasDebug: 'debug' in g };
  })()`);
  expect(game).toEqual({
    apiVersion: 1,
    version: { app: PACKAGE_VERSION, engine: ENGINE_VERSION, schema: SAVE_SCHEMA, phase: PHASE, build: BUILD_REPORT.buildTime },
    scene: 'title',
    errors: [],
    hasDebug: false,
  });
});

/** 自己診断の行（§3.4 の全項目。&spike=1 の無いとき）。 */
const SELFTEST_ITEMS = [
  ...['app', 'engine', 'schema', 'phase', 'build'].map((k) => `version.${k}`),
  ...['ios', 'webkitItp', 'android', 'standalone', 'inApp', 'touch', 'file', 'secureContext', 'userAgent', 'has'].map(
    (k) => `env.${k}`,
  ),
  ...['inner', 'visualViewport', 'appH', 'safeArea', 'dpr'].map((k) => `screen.${k}`),
  ...['kv', 'images', 'persisted', 'estimate', 'persist'].map((k) => `storage.${k}`),
  'mark.kv',
  'mark.idb',
  'det.rng.1',
  'det.digest.0',
  'det.digest.1',
  'det.digest.2',
  'det.digest.3',
  'det.hash32.0',
  'det.hash32.1',
  'det.hash32.2',
  'det.checksum32.0',
  'det.checksum32.1',
  'det.names.a-d800-feff-b',
  'det.names.a-feff',
  'det.names.sweep.fc00',
  'det.names.sweep.feff',
  'det.names.sweep.ffff',
  'det.fights',
  'audio.state',
  'audio.session',
  'audio.log',
  'audio.result',
  'perf.boot',
  'perf.fpsDpr',
  'perf.fps1',
  'perf.forecast',
  'life.log',
  'life.persistedCount',
];

test('スモーク: ?selftest=1 が例外 0 で表示され、全項目に値か「未対応」「未実装（T○）」が出て、決定性の代表の点が OK（AC-T1c-02・19）', async ({
  page,
  appUrl,
}) => {
  await page.goto(`${appUrl}?selftest=1`);
  await waitForMark(page, 'selftest:done');
  /** @type {{scene: string, rows: {item: string, state: string, text: string}[], exported: string}} */
  const shown = await page.evaluate(`({
    scene: window.__game.scene(),
    rows: Array.from(document.querySelectorAll('.st-row')).map((r) => ({
      item: r.dataset.item,
      state: r.dataset.state,
      text: r.querySelector('.st-value').textContent,
    })),
    exported: document.querySelector('textarea[data-item="export"]').value,
  })`);
  expect(shown.scene).toBe('selftest');
  expect(shown.rows.map((r) => r.item)).toEqual(SELFTEST_ITEMS);
  for (const r of shown.rows) {
    expect(r.state, r.item).not.toBe('pending');
    expect(r.text.trim(), r.item).not.toBe('');
    if (r.state === 'na') expect(r.text, r.item).toMatch(/未対応/);
    if (r.state === 'todo') expect(r.text, r.item).toMatch(/^未実装（T\d[a-z]?）$/);
  }
  const det = shown.rows.filter((r) => r.item.startsWith('det.') && r.item !== 'det.fights');
  expect(det.filter((r) => r.state !== 'ok')).toEqual([]);
  expect(shown.rows.find((r) => r.item === 'det.digest.0')?.text).toBe('OK ed230909');
  expect(shown.rows.find((r) => r.item === 'det.names.sweep.feff')?.text).toBe('OK 0061 0062');
  expect(shown.rows.find((r) => r.item === 'perf.boot')?.text).toMatch(/^\d+\.\dms（読み込みの始まりから \d+\.\dms）$/);
  const exported = JSON.parse(shown.exported);
  expect(Object.keys(exported.items)).toEqual(SELFTEST_ITEMS);
  expect(exported.version.app).toBe(PACKAGE_VERSION);
});
