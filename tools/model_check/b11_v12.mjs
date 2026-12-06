// B-11（情報の価値）を GDD v1.2 の定義で測る試作（P1-A、企画オーナー、2026-12-05）。run_all.js の b11 は旧定義のまま（Lv0＝作戦無作為、作戦傾向 50／30／20）なので、こちらを使う。
//   相手: genNPC(55, 種, 無作為のスタイル, { tend12:true }) … 主・副・第三をスタイル別の重み（§7.4 の表、TEND_W12）で抽選し、使う割合は 65／25／10。読まれ度は 0（毎試合、傾向どおりに抽選）
//   Lv0: 相手のスタイルの「よくある作戦」（§7.4 の重みが最大の作戦）に勝つ作戦（2 つのうち無作為）。BF は重みが全部同じで「よくある作戦」が無いので、5 作戦から無作為（GDD v1.2.3 の明確化）
//   Lv1: その選手の主作戦に勝つ作戦（2 つのうち無作為）
//   自分: 全能力 55、スタイル無作為。同格 10R。選択なしのセット（noChoiceTactic。06 §6.2 の表）。Lv0 と Lv1 は同じ試合の種（対の比較）
// 使い方: node b11_v12.mjs <params> [N=6000]   （環境変数 OVR〔JSON〕で係数を上書き。結果は標準出力だけ）
'use strict';
import { simulateFight, mulberry32, STYLES, TACTICS, TACTIC_BEATS } from './engine.js';
import { flat } from './sets.js';
import { getParams } from './params.js';
import './fixes.js';
import { genNPC, pickTendency, TEND_W12 } from './npc.js';

const name = process.argv[2] || 'ld20';
const N = +(process.argv[3] || 6000);
const deep = (t, s) => { for (const [k, v] of Object.entries(s)) { if (v && typeof v === 'object' && !Array.isArray(v) && t[k] && typeof t[k] === 'object') deep(t[k], v); else t[k] = v; } return t; };
const P = deep({ ...getParams(name), noChoiceTactic: true }, process.env.OVR ? JSON.parse(process.env.OVR) : {});
const rnd = mulberry32(778);
const sc = (r) => (r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0);
const beat = (t) => TACTICS.filter((x) => TACTIC_BEATS[x].includes(t));
const common = (style) => { const w = TEND_W12[style]; const m = Math.max(...w); const ix = w.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0); return ix.length === 1 ? TACTICS[ix[0]] : null; };
let s0 = 0, s1 = 0, sd = 0, sd2 = 0, same = 0, bf = 0;
for (let i = 0; i < N; i++) {
  const npc = genNPC(55, mulberry32(900000 + i), undefined, { tend12: true });
  const tb = pickTendency(npc.tend, rnd, npc.tendCum);
  const sa = STYLES[Math.floor(rnd() * 5)];
  const c = common(npc.style);
  if (!c) bf++;
  const c0 = c ? beat(c) : TACTICS;
  const t0 = c0[Math.floor(rnd() * c0.length)];
  const c1 = beat(npc.tend[0]);
  const t1 = c1[Math.floor(rnd() * 2)];
  if (t0 === t1) same++;
  const B = { stats: flat(55), style: npc.style, tactic: tb };
  const seed = 500000 + 7919 * i;
  const a = sc(simulateFight({ R: 10, seed, A: { stats: flat(55), style: sa, tactic: t0 }, B, choiceA: false }, P));
  const b = sc(simulateFight({ R: 10, seed, A: { stats: flat(55), style: sa, tactic: t1 }, B, choiceA: false }, P));
  s0 += a; s1 += b; sd += b - a; sd2 += (b - a) ** 2;
}
const m = sd / N, se = Math.sqrt((sd2 / N - m * m) / (N - 1));
const f = (x) => (100 * x).toFixed(1);
console.log(`B-11 v1.2 定義 ${name} OVR=${process.env.OVR || 'なし'} N=${N}: Lv0 ${f(s0 / N)}% Lv1 ${f(s1 / N)}% 差 ${f(m)}pt [${f(m - 1.96 * se)}, ${f(m + 1.96 * se)}]（目標 ≥+8pt） Lv0 と Lv1 が同じ作戦 ${f(same / N)}%・相手が BF ${f(bf / N)}%`);
