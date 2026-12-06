// @ts-check
// E2E の設定（03 §11.4、guidelines §10、T1_spec AC-T1a-08・09・13）。03 §11.4 の全プロジェクトを定義する
// （npm run check のスモークで回すのは iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium の 4 つ。tools/gate.mjs）。
// http のプロジェクトは tools/serve.mjs で dist/ を配信する。ポートは環境変数 E2E_PORT（既定 4173）。
// reuseExistingServer は false: そのポートに別のサーバーがいたら、古いビルドを試さずに失敗して知らせる（並行の実行。AC-T1a-13）。
// file のプロジェクトは dist/index.html を file:// で直接開く（REQ-045）。
// default export は Playwright の設定ファイルの決まり（このファイルだけの例外）。

import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

/**
 * E2E のサーバーのポート（E2E_PORT。1024〜65535）。
 * @param {string | undefined} raw
 * @returns {number}
 */
function e2ePort(raw) {
  if (raw === undefined || raw === '') return 4173;
  const port = Number(raw);
  if (!/^\d+$/.test(raw) || port < 1024 || port > 65535) throw new Error(`E2E_PORT が正しくない: ${raw}`);
  return port;
}

const PORT = e2ePort(process.env.E2E_PORT);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const FILE_URL = pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href;

/** http のプロジェクトの共通の設定（appUrl は test/e2e/fixtures.mjs の項目）。 */
const HTTP = Object.freeze({ baseURL: BASE_URL, appUrl: '/' });
/**
 * file のプロジェクトの共通の設定。開くのは appUrl の file:// だが、baseURL も渡す（共通フィクスチャの網の試験で、
 * 届く http の宛先〔E2E のサーバー〕として使う。test/e2e/fixtures.spec.mjs。網が通すのは appUrl の文書だけ）。
 */
const FILE = Object.freeze({ baseURL: BASE_URL, appUrl: FILE_URL });

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.mjs',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0, // 不安定なテストは再実行で済ませず、原因を直す（guidelines §7.4、06 §11）
  timeout: 30_000,
  reporter: [['list']],
  use: { trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: `node tools/serve.mjs --port ${PORT} --host 127.0.0.1 --root dist --no-reload`,
    url: `${BASE_URL}/`,
    cwd: ROOT,
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
  projects: [
    { name: 'iphone13-webkit', use: { ...devices['iPhone 13'], ...HTTP, viewport: { width: 390, height: 664 } } },
    { name: 'pixel7-chromium', use: { ...devices['Pixel 7'], ...HTTP, viewport: { width: 412, height: 915 } } },
    {
      name: 'small-chromium',
      use: { ...devices['Pixel 7'], ...HTTP, viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 },
    },
    { name: 'se-webkit', use: { ...devices['iPhone SE (3rd gen)'], ...HTTP, viewport: { width: 375, height: 553 } } },
    { name: 'promax-webkit', use: { ...devices['iPhone 14 Pro Max'], ...HTTP, viewport: { width: 430, height: 932 } } },
    { name: 'tablet-webkit', use: { ...devices['iPad (gen 7)'], ...HTTP, viewport: { width: 768, height: 1024 } } },
    {
      name: 'rotate-webkit',
      use: { ...devices['iPhone 13 landscape'], ...HTTP, viewport: { width: 844, height: 390 } },
    },
    {
      name: 'rotate-chromium',
      use: { ...devices['Pixel 7 landscape'], ...HTTP, viewport: { width: 915, height: 412 } },
    },
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], ...HTTP, viewport: { width: 1366, height: 768 } },
    },
    { name: 'laptop-chromium', use: { ...devices['Desktop Chrome'], ...HTTP, viewport: { width: 1280, height: 600 } } },
    { name: 'desktop-webkit', use: { ...devices['Desktop Safari'], ...HTTP, viewport: { width: 1366, height: 768 } } },
    { name: 'file-chromium', use: { ...devices['Desktop Chrome'], ...FILE, viewport: { width: 1366, height: 768 } } },
    {
      name: 'file-edge',
      use: { ...devices['Desktop Edge'], ...FILE, channel: 'msedge', viewport: { width: 1366, height: 768 } },
    },
  ],
});
