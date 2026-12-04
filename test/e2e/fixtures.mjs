// @ts-check
// 全 E2E の共通フィクスチャ（guidelines §4.1 N3、03 §11.4、T1_spec §1.7・AC-T1a-08・09）。どの E2E もここの test を使う。
// 網（自動で全テストにかかる。1 件でも記録があれば、そのテストを終わりで落とす）:
//   ① context.route('**/*') で、配信元の文書（appUrl を baseURL で解いた URL。問い合わせと # は比べない。http も file も
//      その文書 1 つだけ。同じオリジンの別のファイルも外部として数える。AC-05）・data:・blob: 以外の要求を止めて（abort）
//      記録する ② page.on('request')・page.on('websocket')（WebSocket は routeWebSocket で横取りして記録し、つながずに
//      閉じる） ③ console の error・pageerror
//   ④ CSP 違反（T1a は page.addInitScript で securitypolicyviolation を拾う。T1c で __game.errors() に切り替える）
//   ⑤ 終わりに performance.getEntriesByType('resource') に外部の URL が無いこと
// わざと網に掛ける試験（test/e2e/fixtures.spec.mjs）は guard.expectCaught で「この網がこれを捕まえたはず」を宣言する
// （捕まえていなければ落ちる）。guard.tolerate は、その試験の副作用（止めた要求のコンソールの誤りなど）だけを許す。
// page.evaluate に渡すブラウザの中の処理は文字列で書く（tsconfig.node は DOM の型を持たないため。guidelines §5.4）。
// ただし page.waitForFunction には文字列を渡さない: 本番の CSP には 'unsafe-eval' が無いので、述語がすぐに真にならず
// ポーリングになると、ページの中の eval が CSP で止まり EvalError になる（AC-02）。待つ述語は関数で書き（performance・
// globalThis など Node の型にもある名前だけを使う）、印を待つときは waitForMark を使う。

import { test as base, expect } from '@playwright/test';

/** Playwright の expect（spec は test・expect・waitForMark をこのファイルからまとめて import する）。 */
export { expect };

/** 記録の種類（表示の名前）。 */
export const GUARD_CATEGORIES = Object.freeze({
  external: '外部への要求',
  websocket: 'WebSocket',
  console: 'console の error',
  pageerror: 'pageerror（捕まえていない例外）',
  csp: 'CSP 違反',
  resource: 'resource に外部の URL',
});

/** @typedef {keyof typeof GUARD_CATEGORIES} GuardCategory */

/**
 * 網の記録と、わざと掛ける試験の宣言。
 * @typedef {object} Guard
 * @property {Record<GuardCategory, string[]>} records  記録（テストの中から読める）
 * @property {(category: GuardCategory, pattern: RegExp) => void} expectCaught  この網がこれを捕まえたはず（必須）
 * @property {(category: GuardCategory, pattern: RegExp) => void} tolerate      これは許す（無くてもよい）
 */

/** ページの中で CSP 違反を拾う（文書ごとに最初に動く）。 */
const CSP_RECORDER = `(() => {
  const list = [];
  Object.defineProperty(window, '__e2eCspViolations', { value: list });
  document.addEventListener('securitypolicyviolation', (e) => {
    list.push((e.effectiveDirective || e.violatedDirective) + ' ' + (e.blockedURI || ''));
  }, true);
})();`;

/** 終わりに読むページの側の記録。 */
const READ_PAGE_SIDE = `new Promise((resolve) => setTimeout(() => resolve({
  csp: Array.isArray(window.__e2eCspViolations) ? window.__e2eCspViolations.slice() : ['（CSP の記録係が動いていない）'],
  resources: performance.getEntriesByType('resource').map((e) => e.name),
}), 0))`;

/**
 * 止めずに通してよい URL か（配信元の文書・data:・blob: だけ。03 §11.4 ①・guidelines §4.1 N3 ①）。
 * @param {string} url
 * @param {string} documentUrl 配信元の文書の URL（http は appUrl を baseURL で解いたもの、file は dist/index.html の URL）
 * @returns {boolean}
 */
export function isAllowedUrl(url, documentUrl) {
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  const strip = (/** @type {string} */ u) => u.replace(/[?#].*$/, '');
  return strip(url) === strip(documentUrl);
}

/**
 * 配信元の文書の URL（appUrl が相対なら baseURL で解く）。
 * @param {string} appUrl
 * @param {string | undefined} baseURL
 * @returns {string}
 */
export function documentUrlOf(appUrl, baseURL) {
  return baseURL ? new URL(appUrl, baseURL).href : new URL(appUrl).href;
}

/**
 * performance の印（mark）が付くまで待つ。述語は関数で渡す（文字列にすると CSP の下のポーリングで EvalError。AC-02）。
 * @param {import('@playwright/test').Page} page
 * @param {string} name 例 'app:ready'
 * @returns {Promise<void>}
 */
export async function waitForMark(page, name) {
  await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, name);
}

/**
 * @typedef {import('@playwright/test').PlaywrightTestArgs
 *   & import('@playwright/test').PlaywrightTestOptions} BuiltinTestArgs
 * @typedef {import('@playwright/test').PlaywrightWorkerArgs
 *   & import('@playwright/test').PlaywrightWorkerOptions} BuiltinWorkerArgs
 * @typedef {{appUrl: string, guard: Guard}} AppFixtures
 */

/** @type {import('@playwright/test').Fixtures<AppFixtures, {}, BuiltinTestArgs, BuiltinWorkerArgs>} */
const fixtures = {
  // 開く URL（http は '/'、file は dist/index.html の file:// の URL。playwright.config.mjs の各プロジェクトで決める）
  appUrl: ['/', { option: true }],

  guard: [
    async ({ page, baseURL, appUrl }, use) => {
      /** @type {Record<GuardCategory, string[]>} */
      const records = { external: [], websocket: [], console: [], pageerror: [], csp: [], resource: [] };
      /** @type {{category: GuardCategory, pattern: RegExp, required: boolean}[]} */
      const declared = [];
      const documentUrl = documentUrlOf(appUrl, baseURL);
      const allowed = (/** @type {string} */ url) => isAllowedUrl(url, documentUrl);

      await page.context().route('**/*', async (route) => {
        const url = route.request().url();
        if (allowed(url)) {
          await route.fallback();
          return;
        }
        if (!records.external.includes(url)) records.external.push(url);
        // 'failed' で止める（WebKit は 'blockedbyclient' だと <img> の error が来ず、待つ側が止まる）
        await route.abort('failed');
      });
      // WebSocket は route では止まらないので、routeWebSocket で全部を横取りし、記録してつながずに閉じる
      // （Chromium は名前を引けない宛先で page.on('websocket') を出さないため、こちらで確実に拾う）
      await page.context().routeWebSocket(/.*/, (ws) => {
        const url = ws.url();
        if (!records.websocket.includes(url)) records.websocket.push(url);
        ws.close();
      });
      page.on('request', (req) => {
        const url = req.url();
        if (!allowed(url) && !records.external.includes(url)) records.external.push(url);
      });
      page.on('websocket', (ws) => {
        if (!records.websocket.includes(ws.url())) records.websocket.push(ws.url());
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') records.console.push(`${msg.text()} @ ${msg.location().url}`);
      });
      page.on('pageerror', (err) => records.pageerror.push(err.message));
      await page.addInitScript(CSP_RECORDER);

      await use({
        records,
        expectCaught: (category, pattern) => declared.push({ category, pattern, required: true }),
        tolerate: (category, pattern) => declared.push({ category, pattern, required: false }),
      });

      // 終わりの検査: ページの側の記録（CSP 違反・resource）を読む。about:blank のままなら読まない
      if (!page.isClosed() && page.url() !== 'about:blank') {
        /** @type {{csp: string[], resources: string[]}} */
        const side = await page.evaluate(READ_PAGE_SIDE);
        records.csp.push(...side.csp);
        records.resource.push(...side.resources.filter((u) => !allowed(u)));
      }
      /** @type {string[]} */
      const problems = [];
      for (const d of declared) {
        const list = records[d.category];
        const hits = list.filter((x) => d.pattern.test(x));
        if (d.required && hits.length === 0) {
          problems.push(`網が捕まえなかった: ${GUARD_CATEGORIES[d.category]} に ${d.pattern} が無い`);
        }
        records[d.category] = list.filter((x) => !d.pattern.test(x));
      }
      for (const key of /** @type {GuardCategory[]} */ (Object.keys(records))) {
        for (const item of records[key]) problems.push(`${GUARD_CATEGORIES[key]}: ${item}`);
      }
      expect(problems, '共通フィクスチャの網（外部要求・WebSocket・console の error・pageerror・CSP 違反・外部の resource は 0 件）').toEqual(
        [],
      );
    },
    { auto: true },
  ],
};

/** 全 E2E が使う test（共通フィクスチャつき）。 */
export const test = base.extend(fixtures);
