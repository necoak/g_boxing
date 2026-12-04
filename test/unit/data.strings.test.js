// @ts-check
// src/data/strings_ja.js のスキーマ検査（guidelines §7.1 の data/** と §6.5 T-12 の {id, text, tags, vars} の形）。
// 文言の本格的な静的検査（QU-05）は data.text.test.js（T3 以降）で行う。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS_JA } from '../../src/data/strings_ja.js';

test('strings_ja: どのレコードも id・text・tags・vars だけを持ち、tone を持たない（画面の文言は数えない）', () => {
  for (const r of STRINGS_JA) {
    assert.deepEqual(Object.keys(r).sort(), ['id', 'tags', 'text', 'vars'], r.id);
    assert.equal(typeof r.text, 'string', r.id);
    assert.ok(r.text.length > 0, r.id);
    assert.ok(Array.isArray(r.tags) && r.tags.length > 0, r.id);
  }
});

test('strings_ja: id は重ならない', () => {
  const ids = STRINGS_JA.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('strings_ja: text の差し込み {名前} と vars がちょうど一致する', () => {
  for (const r of STRINGS_JA) {
    const used = [...r.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    assert.deepEqual(used, [...r.vars].sort(), r.id);
  }
});

test('strings_ja: アプリ名は D-063 の正式のタイトルと、03 §5.6 の短い名前', () => {
  const textOf = (/** @type {string} */ id) => STRINGS_JA.find((r) => r.id === id)?.text;
  assert.equal(textOf('app.name'), 'リングライン —拳で描く人生曲線—');
  assert.equal(textOf('app.shortName'), 'リングライン');
});

test('strings_ja: レコードは凍結されていて書き換えられない', () => {
  assert.ok(Object.isFrozen(STRINGS_JA));
  for (const r of STRINGS_JA) assert.ok(Object.isFrozen(r) && Object.isFrozen(r.tags) && Object.isFrozen(r.vars), r.id);
});
