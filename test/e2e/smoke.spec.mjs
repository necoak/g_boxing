// @ts-check
// E2E スモーク（guidelines §10 の「T1〜T7 の間」、T1_spec AC-T1a-08）: 起動 → タイトルが見える、横にはみ出さない。
// コンソールの error 0・pageerror 0・外部への要求 0・CSP 違反 0・resource に外部の URL なしは、共通フィクスチャが見る。
// npm run check では iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium の 4 つで回す（tools/gate.mjs）。
// 起動の印は関数の述語で待つ（waitForMark。文字列の述語は CSP の下のポーリングで EvalError になる。AC-02）。

import { readFileSync } from 'node:fs';
import { STRINGS_JA } from '../../src/data/strings_ja.js';
import { expect, test, waitForMark } from './fixtures.mjs';

/** 配布物の版（package.json。期待の文はアプリの差し込みの関数を使わずに組む。BREAK-12）。 */
const PACKAGE_VERSION = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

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
