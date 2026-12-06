// @ts-check
// core/seeds.js（03 §3.1、GDD §3.10。T1_spec AC-T1b-02・06）。STREAMS の一覧、deriveSeed と dailySeed のゴールデン値、
// seedToCode ⇔ codeToSeed の往復（U8）と、読めないコードが null になること（どんな入力でも投げない）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameError, InvalidDataError, InvariantError } from '../../src/core/errors.js';
import { hash32 } from '../../src/core/hash.js';
import { createRng } from '../../src/core/rng.js';
import { STREAMS, codeToSeed, dailySeed, deriveSeed, seedToCode } from '../../src/core/seeds.js';

const GOLDEN = JSON.parse(readFileSync(new URL('../fixtures/golden_rng.json', import.meta.url), 'utf8'));

/**
 * 型の検査をわざと外して、不正な値を渡す（実行時の検査を確かめるため）。
 * @param {unknown} v
 * @returns {never}
 */
const unchecked = (v) => /** @type {never} */ (v);

/**
 * 決まった型の誤りか。
 * @param {string} code
 * @returns {(e: unknown) => boolean}
 */
const invariant = (code) => (e) =>
  e instanceof InvariantError && e instanceof GameError && !(e instanceof InvalidDataError) && e.code === code;

/** Crockford base32 の正規の 32 文字（添字が値。テストの側の基準）。 */
const CROCKFORD_CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

describe('seeds: STREAMS（03 §3.1・GDD §3.10）', () => {
  test('STREAMS は GDD の 11 種と 03 で足した 5 種の 16 種で、名前と値が同じ。sim 専用の simBot・simFork は入れない', () => {
    assert.deepEqual(Object.entries(STREAMS), [
      ['fight', 'fight'],
      ['fx', 'fx'],
      ['forecast', 'forecast'],
      ['cf', 'cf'],
      ['offer', 'offer'],
      ['npc', 'npc'],
      ['league', 'league'],
      ['camp', 'camp'],
      ['event', 'event'],
      ['face', 'face'],
      ['child', 'child'],
      ['tactic', 'tactic'],
      ['scout', 'scout'],
      ['cap', 'cap'],
      ['name', 'name'],
      ['weigh', 'weigh'],
    ]);
  });

  test('STREAMS は凍結されていて書き換えられない', () => {
    assert.ok(Object.isFrozen(STREAMS));
    assert.throws(() => {
      /** @type {Record<string, string>} */ (/** @type {unknown} */ (STREAMS)).fight = 'x';
    }, TypeError);
  });
});

describe('seeds: deriveSeed・dailySeed（AC-T1b-02）', () => {
  test('deriveSeed・dailySeed の固定値は必須の行を含む（節が空でも素通りしない）', () => {
    const derive = /** @type {{worldSeed: number, stream: string}[]} */ (GOLDEN.deriveSeed);
    assert.ok(derive.some((c) => c.worldSeed === 0xffffffff), '世界シード 0xFFFFFFFF（uint32 の上端）の行');
    assert.ok(derive.some((c) => c.stream === 'simBot'), 'sim 専用の名前の行');
    for (const c of derive) assert.ok(Number.isInteger(c.worldSeed) && c.worldSeed >= 0 && c.worldSeed <= 0xffffffff);
    const dates = GOLDEN.dailySeed.map((/** @type {{date: string}} */ c) => c.date);
    assert.ok(dates.includes('20261205') && dates.length >= 2, 'dailySeed の行');
  });

  test('deriveSeed は固定値と一致する（世界シードの上端 0xFFFFFFFF を含む。sim 専用の名前も渡せる）', () => {
    for (const c of GOLDEN.deriveSeed) {
      assert.equal(deriveSeed(c.worldSeed, c.stream, ...c.ids), Number.parseInt(c.hex, 16), JSON.stringify(c));
    }
    // v0.9.11 までの −1・4294967301 の行を同じ値の uint32 に書き換えた行。16 進の値は書き換えの前と同じ（v0.9.12）
    assert.equal(deriveSeed(0xffffffff, 'fx', 1, 30), 0x736a9315);
  });

  test("deriveSeed(1, 'fight', 1) は hash32(1, 'fight', 1) の固定値 0x68035f28 と同じ", () => {
    assert.equal(deriveSeed(1, STREAMS.fight, 1), 0x68035f28);
  });

  test('世界シードは uint32 の整数だけを受ける（0 と 0xFFFFFFFF は受け、hash32 にその値をそのまま渡す）', () => {
    assert.equal(deriveSeed(0, 'fight', 1), hash32(0, 'fight', 1));
    assert.equal(deriveSeed(0xffffffff, 'fx', 1, 30), hash32(0xffffffff, 'fx', 1, 30));
    assert.equal(deriveSeed(-0, 'fight', 1), hash32(0, 'fight', 1));
  });

  test('ゴールデン値の hash32 の組は STREAMS の全種を含む（AC-T1b-02）', () => {
    const streams = GOLDEN.hash32.map((/** @type {{args: unknown[]}} */ c) => c.args[1]);
    for (const s of Object.values(STREAMS)) assert.ok(streams.includes(s), s);
  });

  test('ストリームが違えば種は違う（STREAMS の 16 種で重ならない）', () => {
    const seeds = Object.values(STREAMS).map((s) => deriveSeed(20261205, s, 7));
    assert.equal(new Set(seeds).size, 16);
  });

  test('deriveSeed は ASCII の外の ID で InvariantError（code hash-key。hash32 の鍵の検査。AC-T1b-04 v0.9.12）', () => {
    assert.throws(() => deriveSeed(1, 'npc', '名前'), invariant('hash-key'));
  });

  test('deriveSeed は世界シードが uint32 の整数でないと InvariantError（code seed-range。−1・2^32・2^32 + 5・NaN・undefined・文字列・小数・Infinity。AC-T1b-04 v0.9.12）', () => {
    // 前は >>> 0 で黙って別の世界の種にしていた（−1 → 0xFFFFFFFF、NaN → 0。T1b のレビュー SEC-05・SPEC-03）
    /** @type {unknown[]} */
    const bad = [-1, 4294967296, 4294967301, NaN, undefined, '1', '0', 1.5, -0.5, Infinity, -Infinity];
    bad.push(Number.MAX_SAFE_INTEGER, 2 ** 53, -(2 ** 31), null, {}, [1], 1n, Symbol('x'));
    for (const w of bad) {
      const label = typeof w === 'number' ? String(w) : typeof w;
      assert.throws(() => deriveSeed(unchecked(w), 'fight', 1), invariant('seed-range'), label);
    }
    // seedToCode と同じ検査と文。誤りの文に値の中身を入れない
    assert.throws(
      () => deriveSeed(unchecked('山田太郎'), 'fight', 1),
      (e) => invariant('seed-range')(e) && !(/** @type {Error} */ (e).message.includes('山田')),
    );
    let message = '';
    try {
      seedToCode(-1);
    } catch (e) {
      message = /** @type {Error} */ (e).message;
    }
    assert.throws(() => deriveSeed(-1, 'fight', 1), (e) => /** @type {Error} */ (e).message === message && message !== '');
  });

  test("dailySeed は固定値と一致し、hash32('daily', 'YYYYMMDD') の固定値と同じ", () => {
    for (const c of GOLDEN.dailySeed) assert.equal(dailySeed(c.date), Number.parseInt(c.hex, 16), c.date);
    const viaHash = GOLDEN.hash32.find((/** @type {{args: unknown[]}} */ c) => c.args[0] === 'daily');
    assert.equal(dailySeed('20261205').toString(16).padStart(8, '0'), viaHash.hex);
    assert.equal(dailySeed('20261205'), hash32('daily', '20261205'));
  });

  test('dailySeed は 8 桁の数字の文字列でないと InvariantError（7 桁・9 桁・区切り入り・数・全角）', () => {
    for (const d of ['2026125', '202612050', '2026-12-05', '', '２０２６１２０５', unchecked(20261205), unchecked(null)]) {
      assert.throws(() => dailySeed(d), invariant('daily-date'), String(d));
    }
  });
});

describe('seeds: seedToCode（AC-T1b-02・06）', () => {
  test('手計算: 0 → 00000000、1 → 00000011、31 → 000000ZZ、32 → 00000101、0xFFFFFFFF → 3ZZZZZZX', () => {
    // 7 文字は 35bit を上の桁から 5bit ずつ。8 文字目は 7 文字の値の和 mod 32。
    // 0xFFFFFFFF = 0b00011 + 31 × 6 → '3ZZZZZZ'、和 3 + 186 = 189 → 189 mod 32 = 29 → 'X'
    assert.equal(seedToCode(0), '00000000');
    assert.equal(seedToCode(1), '00000011');
    assert.equal(seedToCode(31), '000000ZZ');
    assert.equal(seedToCode(32), '00000101');
    assert.equal(seedToCode(0xffffffff), '3ZZZZZZX');
  });

  test('seedToCode の例は固定値と一致する（0 と 0xFFFFFFFF の行を含む）', () => {
    const seeds = GOLDEN.seedToCode.map((/** @type {{seed: number}} */ c) => c.seed);
    for (const must of [0, 0xffffffff]) assert.ok(seeds.includes(must), `seedToCode の ${must} の行`);
    for (const c of GOLDEN.seedToCode) assert.equal(seedToCode(c.seed), c.code, String(c.seed));
  });

  test('seedToCode は uint32 の整数でないと InvariantError（−1・2^32・小数・NaN）', () => {
    for (const s of [-1, 4294967296, 1.5, NaN, Infinity, unchecked('1')]) {
      assert.throws(() => seedToCode(s), invariant('seed-range'), String(s));
    }
  });
});

describe('seeds: codeToSeed（AC-T1b-06。U8 往復）', () => {
  test('ランダムな 1 万個の uint32 と 0・0xFFFFFFFF で seedToCode → codeToSeed が元に戻り、コードは Crockford の 8 文字', () => {
    const rng = createRng(0x5eed5eed);
    const seeds = [0, 0xffffffff, ...Array.from({ length: 10000 }, () => rng.int(0, 0xffffffff))];
    for (const seed of seeds) {
      const code = seedToCode(seed);
      assert.match(code, /^[0-9A-HJKMNP-TV-Z]{8}$/, String(seed));
      assert.equal(codeToSeed(code), seed, `${seed} → ${code}`);
    }
  });

  test('小文字と Crockford の読み替え（O → 0、I・L → 1。小文字も）を受ける', () => {
    assert.equal(codeToSeed('3zzzzzzx'), 0xffffffff);
    assert.equal(codeToSeed('OOOOOOOO'), 0);
    assert.equal(codeToSeed('oooooooo'), 0);
    assert.equal(codeToSeed('OOOOOOIL'), 1); // 0000001 と検査文字 1
    assert.equal(codeToSeed('0000001l'), 1);
    assert.equal(codeToSeed('00000i0i'), 32);
  });

  test('検査文字は 1 文字の打ち間違い（値の 7 文字か検査文字の 1 文字を、別の正規の文字に）を見つけて null にする（03 §3.1。AC-T1b-06 v0.9.11）', () => {
    // 値の 1 文字が d から d' に変わると、和は d' − d（−31〜31 で 0 でない）だけ変わるので、mod 32 で検査文字と合わない。
    // 検査文字が変われば和と合わない。読み替え（O・I・L・小文字）は同じ値なので打ち間違いではない（正規の 32 文字で見る）
    const rng = createRng(0x7e5c0de0);
    const seeds = [0, 1, 32, 0xffffffff, ...Array.from({ length: 20 }, () => rng.int(0, 0xffffffff))];
    let checked = 0;
    for (const seed of seeds) {
      const code = seedToCode(seed);
      for (let pos = 0; pos < 8; pos++) {
        for (const ch of CROCKFORD_CHARS) {
          if (ch === code[pos]) continue;
          const typo = code.slice(0, pos) + ch + code.slice(pos + 1);
          if (codeToSeed(typo) !== null) assert.fail(`${seed}: ${code} → ${typo} を読んだ`);
          checked += 1;
        }
      }
    }
    assert.equal(checked, seeds.length * 8 * 31);
    assert.equal(codeToSeed('3ZZZZZZW'), null); // 0xFFFFFFFF（3ZZZZZZX）の検査文字 X → W
    assert.equal(codeToSeed('00000012'), null); // 1（00000011）の検査文字 1 → 2
  });

  test('検査文字は文字の入れ替えを見つけない（値の 2 文字の入れ替えは和が同じなので、別の正しい世界のコードとして読む。03 §3.1）', () => {
    // 入れ替えで読めても、別の正しい世界になるだけで何も壊れない（T1b のレビュー AC-03・BREAK-11）。null になるのは、
    // 入れ替えた値が uint32 を超えるときだけ
    assert.equal(codeToSeed('00001001'), 1024); // 32（00000101）の 5・6 文字目を入れ替え
    assert.equal(seedToCode(1024), '00001001');
    // 検査文字との入れ替えも、見つけないことがある: 512（00000G0G）の 7・8 文字目 → 528（和 32 で検査文字 0）
    assert.equal(seedToCode(512), '00000G0G');
    assert.equal(codeToSeed('00000GG0'), 528);
    const rng = createRng(0x5a4a1101);
    const seeds = [32, 12345, 123456789, ...Array.from({ length: 50 }, () => rng.int(0, 0xffffffff))];
    let readAsOther = 0;
    for (const seed of seeds) {
      const code = seedToCode(seed);
      for (let i = 0; i < 7; i++) {
        for (let j = i + 1; j < 7; j++) {
          if (code[i] === code[j]) continue;
          const swapped = [...code];
          [swapped[i], swapped[j]] = [swapped[j], code[i]];
          let value = 0;
          for (let k = 0; k < 7; k++) value = value * 32 + CROCKFORD_CHARS.indexOf(swapped[k]);
          const want = value <= 0xffffffff ? value : null;
          assert.equal(codeToSeed(swapped.join('')), want, `${seed}: ${code} → ${swapped.join('')}`);
          if (want !== null) readAsOther += 1;
        }
      }
    }
    assert.ok(readAsOther > 500, `別の世界として読んだ入れ替えの数 ${readAsOther}`);
  });

  test('長さが 8 でないと null（空・7 文字・9 文字・長い文字列）', () => {
    for (const code of ['', '0000000', '000000000', '0'.repeat(100000)]) {
      assert.equal(codeToSeed(code), null, String(code.length));
    }
  });

  test('受けない文字は null（U・ハイフン・空白・記号・全角英数・ı など toUpperCase で英字になる文字）', () => {
    const bad = ['0000000U', '0000-000', ' 0000000', '0000000 ', '0000000*', '００００００００', '0000000ı', '0000000ſ'];
    for (const code of bad) assert.equal(codeToSeed(code), null, code);
  });

  test('受けない文字は、値の位置にあって検査文字が合っていても null（読み替えて受ける実装を見分ける）', () => {
    // 上の例は検査文字の不一致や長さでも null になるので、受けてしまう実装を見分けられない（T1b のレビュー BREAK-03）。
    // ここでは、受けない文字を仮に読んだときの値に検査文字を合わせる: U を 27 と読むと 27（検査文字 V）、
    // ı・ſ を toUpperCase して I・S と読むと 1・25（検査文字 1・S）。ハイフン・空白は除くと '00000000' の 0 になる 9 文字。
    for (const code of ['000000UV', '000000uV', '000000ı1', '000000ſS', '0000-0000', ' 00000000', '00000000 ']) {
      assert.equal(codeToSeed(code), null, code);
    }
    assert.equal(codeToSeed('000000SS'), 25); // 比べるための、受ける文字の同じ形
    assert.equal(codeToSeed('000000I1'), 1);
  });

  test('35bit の値が uint32 を超えると null（検査文字が合っていても）', () => {
    // '4000000' は 4 × 32^6 = 2^32（検査文字 4）、'7ZZZZZZ' は 2^35 − 1（検査文字 7 + 186 = 193 → 1）
    assert.equal(codeToSeed('40000004'), null);
    assert.equal(codeToSeed('7ZZZZZZ1'), null);
  });

  test('文字列でない入力は投げずに null（null・undefined・数・オブジェクト・配列・BigInt・Symbol・String オブジェクト）', () => {
    const values = [null, undefined, 12345678, 0, {}, ['00000000'], 1n, Symbol('x')];
    values.push(new String('00000000'), () => '00000000');
    for (const v of values) assert.equal(codeToSeed(v), null, typeof v);
  });
});
