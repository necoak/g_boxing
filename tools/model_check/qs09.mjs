// QS-09（06 §6.3。オートと選択肢ありの勝率の比較）の目安を、最初の選択の場面だけで測る（企画オーナー、P1-A の探索用。合否の正はリードQA の道具）。
// node qs09.mjs <params名> <R> <場面数> [K1=50] [K2=50] [種類=pinch] [shard=s/n]（環境変数 OVR で係数を上書き。QS_TAC で A の作戦を変える〔既定 N＝おまかせ。2026-12-05 追加〕）
//  選択の効きセット（v=55、25 組を i%25、作戦おまかせ、A だけが選ぶ）で、最初の選択が指定の種類の場面を集める。
//  場面ごとに、提示された各選択肢の続きを K1 本（種の組 S1）回して平均の勝率が最も高いものを「最良を選ぶ bot」の選択とする。
//  評価は別の種の組 S2（K2 本）で、①オート（§4.5 のおまかせ）の選択 ②最良を選ぶ bot の選択 ③一様無作為（各選択肢の平均）の勝率を比べる。
//  選ぶのと測るのに別の種を使うのは、最良の選び方の当たりくじ（ノイズで高く見える）を避けるため。2 つ目以降の選択はどれもオート。
//  出力は 1 行の JSON（shard ごとの合計）。足し合わせは呼び出し側で行う。
import { simulateFight, STYLES } from './engine.js';
import { flat } from './sets.js';
import { getParams } from './params.js';
import './fixes.js';
const [name = 'ld19', Rs = '10', Ss = '1000', K1s = '50', K2s = '50', kind = 'pinch', shardS = '0/1'] = process.argv.slice(2);
const P0 = getParams(name); const OV = process.env.OVR ? JSON.parse(process.env.OVR) : {};
const P = { ...P0, ...OV, v11: { ...(P0.v11 || {}), ...(OV.v11 || {}) } };
const R = +Rs, S = +Ss, K1 = +K1s, K2 = +K2s; const [sh, sn] = shardS.split('/').map(Number);
const cfgOf = (i, extra) => {
  const pair = i % 25;
  return { R, seed: 1000 + 7919 * i, A: { stats: flat(55), style: STYLES[Math.floor(pair / 5)], tactic: process.env.QS_TAC || 'N', pace: 'even' }, B: { stats: flat(55), style: STYLES[pair % 5], tactic: 'N', pace: 'even' }, choiceA: true, record: false, ...extra };
};
const win = (r) => (r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0);
const scenes = [];
for (let i = 0; i < 400000 && scenes.length < S; i++) {
  const base = simulateFight(cfgOf(i), P);
  if (!base.choices.length) continue;
  const c0 = base.choices[0];
  if (c0.kind === kind) scenes.push({ i, presented: [...c0.presented].sort(), auto: c0.id });
}
let n = 0, sAuto = 0, sBest = 0, sRand = 0; const bestPick = {}, autoPick = {};
for (const [idx, sc] of scenes.entries()) {
  if (idx % sn !== sh) continue;
  const sel = {}, ev = {};
  for (const id of sc.presented) {
    let a = 0, b = 0;
    for (let j = 0; j < K1; j++) a += win(simulateFight(cfgOf(sc.i, { forceFirst: id, reseedAfterFirst: (sc.i * 1009 + j * 7919 + 12345) >>> 0 }), P));
    for (let j = 0; j < K2; j++) b += win(simulateFight(cfgOf(sc.i, { forceFirst: id, reseedAfterFirst: (sc.i * 2003 + j * 6007 + 777) >>> 0 }), P));
    sel[id] = a / K1; ev[id] = b / K2;
  }
  const best = sc.presented.reduce((x, y) => (sel[y] > sel[x] ? y : x));
  n++; sAuto += ev[sc.auto]; sBest += ev[best]; sRand += sc.presented.reduce((s, id) => s + ev[id], 0) / sc.presented.length;
  bestPick[best] = (bestPick[best] || 0) + 1; autoPick[sc.auto] = (autoPick[sc.auto] || 0) + 1;
}
console.log(JSON.stringify({ name, R, kind, shard: shardS, ovr: OV, n, sAuto, sBest, sRand, bestPick, autoPick }));
