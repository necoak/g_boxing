// @ts-check
// config/storage.js の保存のキー・DB の名前・待ち時間（T1_spec §3.1・AC-T1c-05・06・14、§3.4 の S-1・S-2、03 §7.7、
// guidelines §2.4・§4.6 S3）。名前を取り違えると、スパイクが印や製品の DB を消したり、試験の記録が残ったりするので、
// 決めた値を手で書いて固定する（BREAK-03・BREAK-05）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE } from '../../src/config/storage.js';

describe('config/storage: kv のキー', () => {
  test('キーの値は決めた名前（AC-T1c-05・06・14、§3.4 の S-2）', () => {
    assert.deepEqual(
      { ...STORAGE.kvKeys },
      {
        probe: 'ringline.probe',
        mark: 'ringline.mark',
        imageProbe: 'ringline.img.__probe__',
        spikePrefix: 'ringline.spike.',
      },
    );
  });

  test('どのキーも "ringline." で始まる（file:// では保存領域がほかの HTML と共通。guidelines §2.4）', () => {
    for (const [name, key] of Object.entries(STORAGE.kvKeys)) assert.ok(key.startsWith('ringline.'), `${name}: ${key}`);
  });

  test('印のキーは S-2 の接頭辞の外（S-2 の後片付けに巻き込まない。AC-T1c-14）', () => {
    assert.ok(!STORAGE.kvKeys.mark.startsWith(STORAGE.kvKeys.spikePrefix));
    assert.ok(!STORAGE.kvKeys.probe.startsWith(STORAGE.kvKeys.spikePrefix));
  });
});

describe('config/storage: IndexedDB の DB と待ち時間', () => {
  test('製品の DB は ringline の images（id __probe__ が試験の記録）、印は ringline-mark、S-1 は ringline-spike', () => {
    assert.deepEqual(
      { ...STORAGE.imageDb },
      { name: 'ringline', version: 1, store: 'images', keyPath: 'id', probeId: '__probe__' },
    );
    assert.deepEqual(
      { ...STORAGE.markDb },
      { name: 'ringline-mark', version: 1, store: 'mark', keyPath: 'id', recordId: 'mark' },
    );
    assert.deepEqual({ ...STORAGE.spikeDb }, { name: 'ringline-spike', version: 1, store: 'images', keyPath: 'id' });
  });

  test('3 つの DB の名前は互いに違う（スパイクが印と製品の DB を消さない。AC-T1c-14）', () => {
    const names = [STORAGE.imageDb.name, STORAGE.markDb.name, STORAGE.spikeDb.name];
    assert.equal(new Set(names).size, 3);
  });

  test('open は 2,000ms で打ち切り、再試行は 1 回（03 §7.7、guidelines §4.6 S3）', () => {
    assert.equal(STORAGE.idbOpenTimeoutMs, 2000);
    assert.equal(STORAGE.idbOpenRetries, 1);
  });

  test('凍結されていて、実行時に書き換えられない（guidelines §5.5）', () => {
    for (const part of [STORAGE, STORAGE.kvKeys, STORAGE.imageDb, STORAGE.markDb, STORAGE.spikeDb]) {
      assert.ok(Object.isFrozen(part));
    }
  });
});
