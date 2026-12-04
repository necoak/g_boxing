// @ts-check
// src/config/version.js の版の定数（03 §9.4、guidelines §1.1）。npm test の配線を確かめる最小のテストを兼ねる。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION, ENGINE_VERSION, PHASE, SAVE_SCHEMA } from '../../src/config/version.js';

test('version: APP_VERSION は package.json の version と同じ', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(APP_VERSION, pkg.version);
});

test('version: ENGINE_VERSION は P1-A の間 0.x の x.y.z の形', () => {
  assert.match(ENGINE_VERSION, /^0\.\d+\.\d+$/);
});

test('version: SAVE_SCHEMA は Phase1 の 1', () => {
  assert.equal(SAVE_SCHEMA, 1);
});

test('version: PHASE は 1（サイズ予算の段階。guidelines §1.1）', () => {
  assert.equal(PHASE, 1);
});
