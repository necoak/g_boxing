// @ts-check
// core/types.js（03 §2.1〜§2.3 の typedef の写し。凍結点 F1。T1_spec AC-T1b-01・§2.1 の細目）。
// - 実行時: 読み込めて、export が無いこと（型だけのファイル）。どのテストも import しないとカバレッジの core/** 全体の判定が
//   「テストが import していないファイル」で不合格になるので、ここで import する。
// - 型: 代表の値を typedef の型で書き、tsc（tsconfig.node.json）に検査させる。存在しない項目・違う型には
//   「誤りを期待する」指示（ts-expect-error）を付け、型が any に落ちていない（03 の写しが JSDoc として読めている）ことを確かめる。
//   値は 03 §2 の「JSON にそのまま直列化できる素のオブジェクト」なので、実行時は JSON の往復で変わらないことを見る。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as types from '../../src/core/types.js';
import { createRng } from '../../src/core/rng.js';

/** @typedef {import('../../src/core/types.js').Stats} Stats */
/** @typedef {import('../../src/core/types.js').Boxer} Boxer */
/** @typedef {import('../../src/core/types.js').MatchInput} MatchInput */
/** @typedef {import('../../src/core/types.js').MatchEvent} MatchEvent */
/** @typedef {import('../../src/core/types.js').ChoiceDef} ChoiceDef */
/** @typedef {import('../../src/core/types.js').FightResult} FightResult */
/** @typedef {import('../../src/core/types.js').Modifier} Modifier */
/** @typedef {import('../../src/core/types.js').EffectCond} EffectCond */
/** @typedef {import('../../src/core/types.js').Rng} Rng */

test('types: 読み込めて、実行時の export は無い（型だけ）', () => {
  assert.deepEqual(Object.keys(types), []);
});

test('types: Rng の型に createRng の戻り値が合う（next・int・weighted・getState）', () => {
  /** @type {Rng} */
  const rng = createRng(1);
  assert.deepEqual(Object.keys(rng).sort(), ['getState', 'int', 'next', 'weighted']);
});

test('types: §2.1〜§2.3 の代表の値が型どおりに書け、JSON の往復で変わらない', () => {
  /** @type {Stats} */
  const stats = { POW: 60, SPD: 55.5, TEC: 50, DEF: 48, STA: 70, TGH: 65, HRT: 40 };
  /** @type {Boxer} */
  const boxer = {
    id: 'c1_pc1',
    name: '山田',
    nickname: '',
    style: 'IN',
    stats,
    caps: { ...stats, POW: 90 },
    growth: 'normal',
    age: 21.5,
    cd: 0,
    fatigue: 0,
    injury: { level: 1, stat: 'POW', cyclesLeft: 2 },
    record: { w: 0, l: 0, d: 0, ko: 0 },
    tacticTendency: null,
    traits: [],
    portrait: {
      v: 1,
      mode: 'gen',
      parts: {
        face: 0, skin: 0, hair: 0, hairColor: 0, brow: 0, eye: 0, nose: 0, mouth: 0, ear: 0,
        beard: 0, mark: 0, build: 0, age: 0, acc: 0, cloth: 0, clothColor: 0, bg: 0,
      },
      imageId: null,
      ring: { skin: 0, hair: null, hairShape: null, trunks: 3 },
    },
    ovrTarget: 0,
  };
  /** @type {import('../../src/core/types.js').FighterInput} */
  const fighter = {
    id: boxer.id, name: boxer.name, style: 'CTR', eff: stats, tghEff: 65, tactic: 'N', pace: 'even', traits: [],
    bonus: { choiceP: 0, pUp: 0 },
  };
  /** @type {MatchInput} */
  const input = {
    engine: '0.1.0', fightNo: 1, seed: 1745051432, fxSeed: 1, rounds: 4, f: [fighter, { ...fighter, id: 'c1_npc1' }],
    judges: ['neutral', 'neutral', 'neutral'], policy: 'auto', choiceMode: 'manual', home: null,
  };
  /** @type {EffectCond} */
  const when = {
    stBelow: 0.3, stAbove: 0.1, hpBelow: 0.5, hpAbove: 0, gBelow: 0, gAbove: -50, oppHpBelow: 1, oppStBelow: 1,
  };
  /** @type {ChoiceDef} */
  const choice = {
    id: 'pinch_clinch', kind: 'pinch', tag: '守り', swing: '小', p0: 0.8, stat: 'TEC',
    eligible: { anyOf: [{ minTec: 60 }, { styles: ['CTR'] }], finalRound: false, state: { hpBelow: 0.5 } },
    ok: [{ target: 'self', key: 'dmgTaken', op: 'mul', value: 0.5, dur: { ticks: 3 }, start: { afterTicks: 1 }, when }],
    ng: [{ target: 'opp', key: 'hitAdd', op: 'add', value: 0.1, dur: 'round', cost: true }],
    summary: '組みついて耐える',
  };
  /** @type {Modifier} */
  const mod = { key: 'dmgTaken', op: 'mul', value: 0.5, from: 0, until: 29, side: 0, cost: false, src: 'pinch_clinch' };
  /** @type {FightResult} */
  const result = {
    winner: 0, method: 'DEC_UD', endT: 119, endR: 4, totals: [[40, 36], [39, 37], [40, 36]], downs: [0, 1],
    damagePct: [20, 45], minG: -30, maxG: 60, leadChanges: 1, comeback: false, lowSt: 0.4, choices: 1,
    hitsTaken: [{ JAB: 3 }, { POWER: 2 }], gThumb: [0, 5, 10], hash: '0f3a9c21',
  };
  /** @type {MatchEvent[]} */
  const events = [
    { type: 'start', R: 4, names: ['山田', '相手'], styles: ['IN', 'CTR'] },
    { type: 'roundStart', r: 1, t: 0, revival: [false, false], G: 0 },
    {
      type: 'tick', t: 0, r: 1, rt: 0, act: ['JAB', 'GUARD'], first: 0,
      hits: [{ by: 0, kind: 'JAB', dmg: 2, clean: false, body: false }], ctr: [false, false], down: null, end: null,
      G: 1, Ghp: 1, M: 0, hp: [1, 0.98], st: [0.99, 1],
      marks: [{ type: 'choice', who: 0, label: '耐える' }], reason: null,
    },
    { type: 'end', t: 119, result },
  ];
  const all = { boxer, input, choice, mod, events };
  assert.deepEqual(JSON.parse(JSON.stringify(all)), all);
});

test('types: 存在しない項目と違う型は型の誤りになる（型が any に落ちていない）', () => {
  // @ts-expect-error Stats に無い能力のキー（StatKey は 7 つだけ）
  /** @type {Stats} */ const badStats = { POW: 1, SPD: 1, TEC: 1, DEF: 1, STA: 1, TGH: 1, HRT: 1, LUK: 1 };
  /** @type {EffectCond} */
  // @ts-expect-error EffectCond の stAbove は number（1 行に並んだ @property も読めている）
  const badCond = { stAbove: 'x' };
  /** @type {Modifier} */
  // @ts-expect-error Modifier の op は 'mul'|'add'
  const badMod = { key: 'k', op: 'pow', value: 1, from: 0, until: 0, side: 0, cost: false, src: 's' };
  /** @type {MatchEvent} */
  // @ts-expect-error MatchEvent に無い type
  const badEvent = { type: 'unknown', t: 0 };
  assert.ok(badStats && badCond && badMod && badEvent);
});
