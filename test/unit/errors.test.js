// @ts-check
// core/errors.js（guidelines §5.6、03 §13 規約 16。凍結点 F1）。プログラムの誤りの型が code・name・message・cause を持ち、
// 派生の関係（GameError の下に 3 つ）が正しいこと。境界で catch して種類を見分けるのに使う。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GameError, InvalidDataError, InvariantError, ReplayMismatchError } from '../../src/core/errors.js';

describe('errors: GameError と派生（guidelines §5.6）', () => {
  test('GameError は Error の派生で、code・name・message を持つ', () => {
    const e = new GameError('some-code', '説明');
    assert.ok(e instanceof Error);
    assert.equal(e.name, 'GameError');
    assert.equal(e.code, 'some-code');
    assert.equal(e.message, '説明');
    assert.equal(e.cause, undefined);
    assert.equal(typeof e.stack, 'string');
  });

  const subclasses = /** @type {const} */ ([
    ['InvariantError', InvariantError],
    ['InvalidDataError', InvalidDataError],
    ['ReplayMismatchError', ReplayMismatchError],
  ]);
  for (const [name, Ctor] of subclasses) {
    test(`${name} は GameError と Error の派生で、name は '${name}'、code と message を持つ`, () => {
      const e = new Ctor('x-code', 'わけ');
      assert.ok(e instanceof Ctor);
      assert.ok(e instanceof GameError);
      assert.ok(e instanceof Error);
      assert.equal(e.name, name);
      assert.equal(e.code, 'x-code');
      assert.equal(e.message, 'わけ');
      assert.equal(String(e), `${name}: わけ`);
    });
  }

  test('3 つの派生は互いの instanceof にならない（catch で種類を見分けられる）', () => {
    const all = [new InvariantError('a', 'a'), new InvalidDataError('b', 'b'), new ReplayMismatchError('c', 'c')];
    const ctors = [InvariantError, InvalidDataError, ReplayMismatchError];
    for (let i = 0; i < all.length; i++) {
      for (let j = 0; j < ctors.length; j++) assert.equal(all[i] instanceof ctors[j], i === j, `${i} instanceof ${j}`);
    }
  });

  test('元の誤りを cause に持てる（どの派生でも）', () => {
    const root = new Error('元');
    for (const e of [
      new GameError('g', 'g', { cause: root }),
      new InvariantError('i', 'i', { cause: root }),
      new InvalidDataError('d', 'd', { cause: root }),
      new ReplayMismatchError('r', 'r', { cause: root }),
    ]) {
      assert.equal(e.cause, root, e.name);
    }
  });

  test('投げて catch すると code で分岐できる', () => {
    assert.throws(
      () => {
        throw new ReplayMismatchError('hash-mismatch', '再現の結果が元と違う');
      },
      (e) => e instanceof GameError && e.code === 'hash-mismatch' && e.name === 'ReplayMismatchError',
    );
  });
});
