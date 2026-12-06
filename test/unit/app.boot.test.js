// @ts-check
// src/app/boot.js の最小の配線（SPEC-10: 誤りは code を持つ BootError）。DOM は使わず、偽の文書で確かめる。
// 画面の中身（タイトル・版）は E2E のスモーク（test/e2e/smoke.spec.mjs）が本物のブラウザで見る。
// boot.js は DOM の型（Document・HTMLElement）を使い、tsconfig.node は DOM の型を持たない（guidelines §5.4）ので、
// 計算した URL で import して node の型検査に boot.js を引き込まない（boot.js の型は tsconfig.web が見る）。
// T1c-1 で boot(doc, win) になった（env・viewport・kv・ImageStore のプローブ・__game）。偽の window は機能の無い環境の
// 形（localStorage・indexedDB・matchMedia が無い）で、boot がそれでも投げずに起動することも見る。

import { test } from 'node:test';
import assert from 'node:assert/strict';

const BOOT_URL = new URL('../../src/app/boot.js', import.meta.url).href;
/** @type {{boot: (doc: unknown, win?: unknown) => unknown, BootError: new (...args: never[]) => Error & {code: string}}} */
const { boot, BootError } = await import(BOOT_URL);

const noop = () => {};
/** 偽の style（setProperty だけ）。 */
const fakeStyle = () => ({ setProperty: noop });

/**
 * 偽の文書（boot が使う getElementById・createElement・documentElement・body・addEventListener だけ）。
 * @param {boolean} hasRoot #app があるか
 */
function fakeDocument(hasRoot) {
  /** @type {{tag: string, className: string, textContent: string, children: unknown[]}[]} */
  const placed = [];
  const element = (/** @type {string} */ tag) => {
    const node = { tag, className: '', textContent: '', children: /** @type {unknown[]} */ ([]) };
    return Object.assign(node, {
      style: fakeStyle(),
      dataset: {},
      setAttribute: noop,
      remove: noop,
      append: (/** @type {unknown[]} */ ...kids) => node.children.push(...kids),
      replaceChildren: (/** @type {unknown[]} */ ...kids) => placed.push(.../** @type {typeof placed} */ (kids)),
    });
  };
  const doc = {
    getElementById: () => (hasRoot ? element('div') : null),
    createElement: element,
    documentElement: { dataset: /** @type {Record<string, string>} */ ({}), style: fakeStyle() },
    body: { append: noop },
    addEventListener: noop,
    removeEventListener: noop,
  };
  return { doc, placed };
}

/** 偽の window（機能の無い環境: localStorage・indexedDB・matchMedia・visualViewport が無い）。 */
const fakeWindow = () => ({
  location: { search: '', protocol: 'http:' },
  navigator: { userAgent: 'node-test', maxTouchPoints: 0 },
  innerWidth: 390,
  innerHeight: 664,
  devicePixelRatio: 1,
  isSecureContext: false,
  addEventListener: noop,
  removeEventListener: noop,
});

test('boot: #app が無ければ code が missing-root の BootError を投げる', () => {
  const { doc } = fakeDocument(false);
  assert.throws(
    () => boot(doc, fakeWindow()),
    (e) => e instanceof BootError && e instanceof Error && e.code === 'missing-root' && e.message === '#app が見つからない',
  );
});

test('boot: #app があれば、タイトルの仮画面を 1 つ置き、app:ready の印を付ける', () => {
  performance.clearMarks('app:ready');
  const { doc, placed } = fakeDocument(true);
  boot(doc, fakeWindow());
  assert.deepEqual(
    placed.map((n) => [n.tag, n.className]),
    [['main', 'title-screen']],
  );
  assert.equal(performance.getEntriesByName('app:ready').length, 1);
});
