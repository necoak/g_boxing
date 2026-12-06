// @ts-check
// src/config の雛形（03 §1.3 のファイル分け。T1_spec §2.1 の細目「config/ の雛形」。凍結点 F1。T1b のレビュー F-9・
// AC-06・BREAK-06・DET-07・SPEC-08）。9 つのファイルが、ファイル名を大文字にした名前の export を 1 つだけ持ち、その値が
// 凍結されたオブジェクトであることを見る。中身のキーは見ない（T2a などの持ち主のタスクが入れる。guidelines §5.5）。
// version.js は T1a の持ち物で形が違う（素の値の export が 4 つ）ので、ここでは見ない（config.version.test.js）。
// 一覧は手で書く（ファイルを列挙して作ると、ファイルが消えたり名前が変わったりしても気づけない）。import は静的に書く
// （lint の LINT-07 が esbuild の import のグラフで依存の向きを見るため）。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as audio from '../../src/config/audio.js';
import * as backup from '../../src/config/backup.js';
import * as budget from '../../src/config/budget.js';
import * as career from '../../src/config/career.js';
import * as fight from '../../src/config/fight.js';
import * as portrait from '../../src/config/portrait.js';
import * as storage from '../../src/config/storage.js';
import * as timing from '../../src/config/timing.js';
import * as ui from '../../src/config/ui.js';

/** 03 §1.3 の 9 つのファイル（ファイル名 → その module の名前空間）。順は 03 §1.3 の表のとおり。 */
const SKELETONS = Object.freeze([
  { file: 'fight.js', ns: fight },
  { file: 'career.js', ns: career },
  { file: 'timing.js', ns: timing },
  { file: 'ui.js', ns: ui },
  { file: 'audio.js', ns: audio },
  { file: 'storage.js', ns: storage },
  { file: 'budget.js', ns: budget },
  { file: 'backup.js', ns: backup },
  { file: 'portrait.js', ns: portrait },
]);

test('config の雛形: 03 §1.3 の 9 つのファイルを見る（一覧が欠けていない）', () => {
  assert.deepEqual(
    SKELETONS.map((s) => s.file),
    ['fight.js', 'career.js', 'timing.js', 'ui.js', 'audio.js', 'storage.js', 'budget.js', 'backup.js', 'portrait.js'],
  );
});

for (const { file, ns } of SKELETONS) {
  const name = file.replace(/\.js$/, '').toUpperCase();

  test(`config の雛形: ${file} の export はファイル名を大文字にした ${name} の 1 つだけ`, () => {
    assert.deepEqual(Object.keys(ns), [name]);
  });

  test(`config の雛形: ${file} の ${name} は凍結された素のオブジェクト（書き換えられない）`, () => {
    const value = /** @type {Record<string, unknown>} */ (ns)[name];
    // Object.isFrozen は数や文字列などの素の値にも true を返すので、先にオブジェクトであることを見る
    assert.equal(typeof value, 'object');
    assert.notEqual(value, null);
    assert.equal(Array.isArray(value), false);
    assert.equal(Object.getPrototypeOf(value), Object.prototype);
    assert.ok(Object.isFrozen(value), `${name} が凍結されていない`);
    assert.throws(() => {
      /** @type {Record<string, unknown>} */ (value).__probe = 1;
    }, TypeError);
  });
}
