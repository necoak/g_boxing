// @ts-check
// data/selftestGolden.js（T1_spec §3.1・AC-T1c-07・19、guidelines §6.3）。自己診断の期待値が、正の
// test/fixtures/golden_rng.json の同じ項目と一致すること（写し間違いの網）と、名前の正規化の例が Node（V8）の
// core/text.js の出力と一致すること。JSON は node:fs で読む（import で束ねると LINT-07 の誤り）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SELFTEST_GOLDEN } from '../../src/data/selftestGolden.js';
import { isStoredNameValid, normalizeName } from '../../src/core/text.js';

const GOLDEN = JSON.parse(readFileSync(new URL('../fixtures/golden_rng.json', import.meta.url), 'utf8'));

/** @param {readonly number[]} units */
const fromUnits = (units) => String.fromCharCode(...units);
/** @param {string} s */
const toUnits = (s) => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i));

describe('selftestGolden: golden_rng.json との一致（写し間違いの網）', () => {
  test('digest の 4 つは JSON の digest と同じ作り方・同じ hex', () => {
    assert.deepEqual(
      SELFTEST_GOLDEN.digest.map((d) => ({ ...d })),
      GOLDEN.digest,
    );
  });

  test('digest の hex は AC-T1c-19 ③ の 4 つ（手で書いた値）', () => {
    assert.deepEqual(
      SELFTEST_GOLDEN.digest.map((d) => d.hex),
      ['ed230909', 'b5f05b1f', '29186315', '0e3babde'],
    );
  });

  test('hash32 の組は JSON の hash32 にある', () => {
    for (const row of SELFTEST_GOLDEN.hash32) {
      const hit = GOLDEN.hash32.find(
        (/** @type {{args: unknown[], hex: string}} */ g) => JSON.stringify(g.args) === JSON.stringify(row.args),
      );
      assert.ok(hit, JSON.stringify(row.args));
      assert.equal(row.hex, hit.hex);
    }
    assert.equal(SELFTEST_GOLDEN.hash32[0].hex, '68035f28');
  });

  test('checksum32 は JSON の checksum32 にある（repeat 1）', () => {
    for (const row of SELFTEST_GOLDEN.checksum32) {
      const hit = GOLDEN.checksum32.find(
        (/** @type {{input: string, repeat: number}} */ g) => g.input === row.input && g.repeat === row.repeat,
      );
      assert.ok(hit, row.input);
      assert.equal(row.hex, hit.hex);
    }
    assert.equal(SELFTEST_GOLDEN.checksum32[0].hex, 'de25b199');
  });

  test('rng の最初の 5 つは JSON の rng.first5 と同じ', () => {
    for (const row of SELFTEST_GOLDEN.rngFirst5) {
      const hit = GOLDEN.rng.first5.find((/** @type {{seed: number}} */ g) => g.seed === row.seed);
      assert.ok(hit, String(row.seed));
      assert.deepEqual([...row.values], hit.values);
    }
  });

  test('凍結されている（実行時に書き換えない）', () => {
    assert.ok(Object.isFrozen(SELFTEST_GOLDEN));
    assert.ok(Object.isFrozen(SELFTEST_GOLDEN.digest));
    assert.ok(Object.isFrozen(SELFTEST_GOLDEN.digest[0]));
    assert.ok(Object.isFrozen(SELFTEST_GOLDEN.names.points[0].expected));
  });
});

describe('selftestGolden: 名前の正規化の例（AC-T1c-19 ①②。Node〔V8〕の core/text.js と一致）', () => {
  test('① a＋U+D800＋U+FEFF＋b を normalizeName すると ab（手で書いた期待とコード単位の配列が一致）', () => {
    const row = SELFTEST_GOLDEN.names.fixed[0];
    assert.equal(row.fn, 'normalizeName');
    assert.deepEqual([...row.input], [0x61, 0xd800, 0xfeff, 0x62]);
    assert.deepEqual(toUnits(normalizeName(fromUnits(row.input))), [0x61, 0x62]);
    assert.deepEqual(row.expected, [0x61, 0x62]);
  });

  test('① a＋U+FEFF は isStoredNameValid が false', () => {
    const row = SELFTEST_GOLDEN.names.fixed[1];
    assert.equal(row.fn, 'isStoredNameValid');
    assert.equal(isStoredNameValid(fromUnits(row.input)), false);
    assert.equal(row.expected, false);
  });

  test('② の範囲は U+FC00〜U+FFFF の 1,024 通り（a＋U+D800＋x＋b）', () => {
    const { sweep } = SELFTEST_GOLDEN.names;
    assert.deepEqual([...sweep.prefix], [0x61, 0xd800]);
    assert.deepEqual([...sweep.suffix], [0x62]);
    assert.equal(sweep.to - sweep.from + 1, 1024);
  });

  test('② の代表の点（FC00・FEFF・FFFF）の期待は、Node の normalizeName の出力と同じ', () => {
    const { sweep, points } = SELFTEST_GOLDEN.names;
    assert.deepEqual(
      points.map((p) => p.unit),
      [0xfc00, 0xfeff, 0xffff],
    );
    for (const p of points) {
      const out = normalizeName(fromUnits([...sweep.prefix, p.unit, ...sweep.suffix]));
      assert.deepEqual(toUnits(out), [...p.expected], p.unit.toString(16));
    }
  });
});
