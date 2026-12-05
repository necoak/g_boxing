// @ts-check
// tools/golden.mjs（ゴールデン値を作り直す道具。guidelines §6.4、T1_spec §2.1 の細目「tools/golden.mjs」。T1b のレビュー
// F-10・AC-06・BREAK-06・DET-07・SPEC-08）。①引数の読み方 ②書式（LF だけ・末尾の改行 1 つ）③2 回作って同じ
// ④コミットされた test/fixtures/golden_rng.json が、今の実装で作り直したものとバイト列で同じ ⑤書く先が test/fixtures。
// **ファイルは書かない**（writeGolden は呼ばない。作り直すのは意図した変更のときだけ）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { FIXTURES_DIR, TARGETS, parseGoldenArgs, serializeGolden } from '../../tools/golden.mjs';
import { REPO_ROOT } from './helpers.js';

describe('golden: 引数（①）', () => {
  test('引数なしは rng、--rng も rng（重ねても 1 つ）', () => {
    assert.deepEqual(parseGoldenArgs([]), ['rng']);
    assert.deepEqual(parseGoldenArgs(['--rng']), ['rng']);
    assert.deepEqual(parseGoldenArgs(['--rng', '--rng']), ['rng']);
  });

  test('知らない引数は RangeError（-- の無い名前・空・-- だけ・プロトタイプの名前も）', () => {
    for (const arg of ['--bogus', 'rng', '-rng', '', '--', '--__proto__', '--toString', '--RNG']) {
      assert.throws(() => parseGoldenArgs([arg]), RangeError, JSON.stringify(arg));
    }
    assert.throws(() => parseGoldenArgs(['--rng', '--bogus']), RangeError);
  });
});

describe('golden: 書式（②）', () => {
  test('serializeGolden は 2 スペースの字下げの JSON で、改行は LF だけ、末尾に改行がちょうど 1 つ', () => {
    const text = serializeGolden({ b: 1, a: [1, 'x'], c: { d: null } });
    assert.equal(text, '{\n  "b": 1,\n  "a": [\n    1,\n    "x"\n  ],\n  "c": {\n    "d": null\n  }\n}\n');
    assert.equal(text.includes('\r'), false);
    assert.ok(text.endsWith('}\n') && !text.endsWith('\n\n'));
  });
});

describe('golden: 決定性とコミットされた値（③・④）', () => {
  test('TARGETS.rng.build() を 2 回呼んで、同じ文字列になる', () => {
    const first = serializeGolden(TARGETS.rng.build());
    const second = serializeGolden(TARGETS.rng.build());
    assert.equal(first, second);
  });

  test('コミットされた test/fixtures/golden_rng.json は serializeGolden(TARGETS.rng.build()) とバイト列で同じ（書式・キーの順も）', () => {
    const committed = readFileSync(path.join(REPO_ROOT, 'test', 'fixtures', 'golden_rng.json'));
    const rebuilt = Buffer.from(serializeGolden(TARGETS.rng.build()), 'utf8');
    if (!committed.equals(rebuilt)) {
      let at = 0;
      while (at < committed.length && at < rebuilt.length && committed[at] === rebuilt[at]) at += 1;
      const around = (/** @type {Buffer} */ b) => JSON.stringify(b.subarray(Math.max(0, at - 40), at + 40).toString('utf8'));
      assert.fail(
        `golden_rng.json が作り直したものと違う（${at} バイト目から。長さ ${committed.length} と ${rebuilt.length}）\n` +
          `コミット ${around(committed)}\n作り直し ${around(rebuilt)}`,
      );
    }
    assert.equal(committed[0], 0x7b); // BOM が無く、'{' で始まる
  });
});

describe('golden: 書く先（⑤）', () => {
  test('FIXTURES_DIR はリポジトリの test/fixtures で、TARGETS のファイルはその直下', () => {
    assert.equal(path.resolve(FIXTURES_DIR), path.resolve(REPO_ROOT, 'test', 'fixtures'));
    assert.ok(Object.hasOwn(TARGETS, 'rng')); // T2a が fight を足す（T1_spec §2.1 の細目）ので、ほかの名前は見ない
    for (const [name, target] of Object.entries(TARGETS)) {
      assert.equal(path.basename(target.file), target.file, name);
      assert.equal(path.dirname(path.resolve(FIXTURES_DIR, target.file)), path.resolve(FIXTURES_DIR), name);
    }
    assert.equal(TARGETS.rng.file, 'golden_rng.json');
  });
});
