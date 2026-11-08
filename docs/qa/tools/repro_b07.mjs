// リードQA の独立の再現（D-058(5)）: B-07（線と判定のずれ）を、選択ありの標準対戦セットで測る（D-058(4)）。
// 使い方: node docs/qa/tools/repro_b07.mjs --params ld15 [--N 20000] [--Rs 4,6,8,10,12] [--v 50] [--choice 1|0] [--out f.json]
//  --choice 0 で選択なしのセット（両者とも選択肢を出さない。06 §6.2.1「選択なしの値も報告」）
// 定義: 標準対戦セット(N, v, R)。25 組を i%25 で回し、作戦おまかせ・ペース均等・疲労 0、A だけが §4.5 のおまかせで選ぶ。
//  シード＝1000＋7919·i。判定（DEC）の試合のうち |最終 G|≥10 のものについて、G の符号と勝者が食い違う割合（引き分けも食い違いに数える）。
//  あわせて判定全体の率。95% 区間は二項の正規近似。
import fs from 'node:fs';
import { simulateFight, STYLES } from '../../../tools/model_check/engine.js';
import { flat } from '../../../tools/model_check/sets.js';
import { getParams } from '../../../tools/model_check/params.js';
import '../../../tools/model_check/fixes.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
const name = args.params || 'ld15';
const N = +(args.N || 2000);
const v = +(args.v || 50);
const choiceA = args.choice !== '0';
const Rs = (args.Rs || '4,6,8,10,12').split(',').map(Number);
const OV = process.env.OVR ? JSON.parse(process.env.OVR) : {};
const P0 = getParams(name);
const P = { ...P0, ...OV, v11: { ...(P0.v11 || {}), ...(OV.v11 || {}) } };
const ci = (k, n) => { const p = k / Math.max(1, n); const h = 1.96 * Math.sqrt(p * (1 - p) / Math.max(1, n)); return [p, p - h, p + h]; };
const pct = (x) => (100 * x).toFixed(1);
const out = { meta: { tool: 'docs/qa/tools/repro_b07.mjs', params: name, N, v, choiceA, ovr: OV, date: new Date().toISOString() }, R: {} };
for (const R of Rs) {
  let dec = 0, big = 0, misBig = 0, misAll = 0, ko = 0, nCh = 0;
  for (let i = 0; i < N; i++) {
    const pair = i % 25;
    const r = simulateFight({ R, seed: 1000 + 7919 * i, A: { stats: flat(v), style: STYLES[Math.floor(pair / 5)], tactic: 'N', pace: 'even' }, B: { stats: flat(v), style: STYLES[pair % 5], tactic: 'N', pace: 'even' }, choiceA, record: false }, P);
    nCh += (r.choices || []).length;
    if (r.method !== 'DEC') { ko++; continue; }
    dec++;
    const lineWinner = r.finalG > 0 ? 'A' : r.finalG < 0 ? 'B' : 'X';
    const mis = lineWinner !== r.winner;
    if (mis) misAll++;
    if (Math.abs(r.finalG) >= 10) { big++; if (mis) misBig++; }
  }
  const [pb, lb, ub] = ci(misBig, big), [pa, la, ua] = ci(misAll, dec);
  out.R[R] = { fights: N, koRate: ko / N, decisions: dec, big, b07big: { value: pb, ci95: [lb, ub] }, b07all: { value: pa, ci95: [la, ua] }, choicesPerFight: nCh / N };
  console.log(`R=${R}: KO/TKO ${pct(ko / N)}% 判定 ${dec}（|G|≥10 は ${big}） B-07 ${pct(pb)}% [${pct(lb)}, ${pct(ub)}]（目標 ≤6%） 判定全体 ${pct(pa)}% [${pct(la)}, ${pct(ua)}]（≤15%） 選択 ${(nCh / N).toFixed(2)} 回/試合`);
}
if (args.out) fs.writeFileSync(args.out, JSON.stringify(out, null, 1));
