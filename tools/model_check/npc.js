// §7.4 対戦相手の生成、§5.2 予想勝率、§5.3 相手AIの作戦
'use strict';
import { STYLES, TACTICS, TACTIC_BEATS, styleS } from './engine.js';
import { KEYS } from './sets.js';

const DEV = { IN: [2, -2, -4, -4, 6, 4, -2], OUT: [-6, 6, 2, 4, 0, -4, -2], SLG: [8, -4, -4, -4, -2, 6, 0], CTR: [0, 2, 6, 2, -4, -4, -2], BF: [0, 0, 0, 0, 0, 0, 0] };
const TEND = { IN: ['P', 'B', 'K'], OUT: ['O', 'C', 'P'], SLG: ['K', 'P', 'B'], CTR: ['C', 'O', 'K'] };
const TRAITS = ['guardDrop', 'staminaPoor', 'bodyWeak', 'glassJaw', 'slow', 'sturdy', 'adversity'];
// GDD v1.2 §7.4 の作戦傾向の重み（P,O,C,B,K の順）。opt.tend12 のときだけ使う（主・副・第三を NPC ごとに抽選し、使う割合は 65／25／10）
export const TEND_W12 = { IN: [30, 15, 10, 25, 20], OUT: [20, 30, 25, 15, 10], SLG: [25, 15, 10, 20, 30], CTR: [15, 25, 30, 10, 20], BF: [20, 20, 20, 20, 20] };

export function gauss(rng) { // Box-Muller
  let u = 0; while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}
export function ovr(st) { let s = 0; for (const k of KEYS) s += st[k]; return s / 7; }

export function genNPC(targetOVR, rng, style, opt = {}) {
  style = style || STYLES[Math.floor(rng() * 5)];
  const st = {};
  KEYS.forEach((k, i) => { st[k] = targetOVR + DEV[style][i] + 4 * gauss(rng); });
  const shift = targetOVR - ovr(st);
  for (const k of KEYS) st[k] += shift;
  const age = 19 + Math.floor(rng() * 16);
  const a = ((age - 26.5) / 7.5) * 3; // 【補】年長ほど TEC+・SPD−（±3）を線形に
  st.TEC += a; st.SPD -= a;
  for (const k of KEYS) st[k] = Math.min(99, Math.max(1, st[k]));
  let tend;
  if (opt.tend12) { // v1.2: 重みで主を選び、残りから副、さらに第三
    const pool = TACTICS.map((t, i) => [t, TEND_W12[style][i]]); tend = [];
    for (let j = 0; j < 3; j++) { const tot = pool.reduce((s, x) => s + x[1], 0); let u = rng() * tot, k = 0; while (k < pool.length - 1 && u >= pool[k][1]) { u -= pool[k][1]; k++; } tend.push(pool.splice(k, 1)[0][0]); }
  } else if (style === 'BF') { const pool = TACTICS.slice(); tend = []; for (let i = 0; i < 3; i++) tend.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]); }
  else tend = TEND[style];
  // 【補】特性タグ数 0/1/2 = 40/40/20%
  const u = rng(); const nT = u < 0.4 ? 0 : u < 0.8 ? 1 : 2;
  const pool = TRAITS.slice(); const traits = [];
  for (let i = 0; i < nT; i++) traits.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return { stats: st, style, tend, traits, age, ...(opt.tend12 ? { tendCum: [0.65, 0.9], tendW: [65, 25, 10] } : {}) };
}

export function pickTendency(tend, rng, cum = [0.5, 0.8]) {
  const u = rng();
  return u < cum[0] ? tend[0] : u < cum[1] ? tend[1] : tend[2];
}

/** 相手AIの作戦（§5.3）。recent: プレイヤーの直近3戦の作戦（N を除いた配列） */
export function aiTactic(npc, recent, rng) {
  const cnt = {}; for (const t of recent) if (t !== 'N') cnt[t] = (cnt[t] || 0) + 1;
  let top = null, k = 0;
  for (const t of TACTICS) if ((cnt[t] || 0) > k) { k = cnt[t]; top = t; }
  const q = (npc.stats.TEC / 200) * (k / 3);
  if (top && rng() < q) {
    const counters = TACTICS.filter((x) => TACTIC_BEATS[x].includes(top));
    const w = (t) => { const i = npc.tend.indexOf(t); return i < 0 ? 0 : (npc.tendW || [50, 30, 20])[i]; };
    counters.sort((a, b) => w(b) - w(a));
    return counters[0];
  }
  return pickTendency(npc.tend, rng, npc.tendCum);
}

/** 予想勝率（§5.2）。estOpp: 表示幅の中心値の能力 */
export function predictWin(selfStats, selfStyle, estOppStats, oppStyle, sigma = 4.0, sCoef = 2.0) {
  const d = ovr(selfStats) - ovr(estOppStats);
  return 1 / (1 + Math.exp(-(d + sCoef * styleS(selfStyle, oppStyle)) / sigma));
}
/** スカウティングの表示中心値: c = 真値 + U[−w/2, w/2] */
export function scoutCenter(stats, lv, rng) {
  const w = [12, 6, 2][lv];
  const c = {}; for (const k of KEYS) c[k] = stats[k] + (rng() - 0.5) * w;
  return c;
}
