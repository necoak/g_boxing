// B-10a / B-10c / B-11 の簡易版: node tactic_q.js '<json list>'
import { simulateFight, mulberry32, STYLES, TACTICS, TACTIC_BEATS, tacticR } from './engine.js';
import { flat } from './sets.js';
import { getParams, defineParams } from './params.js';
import { genNPC, pickTendency } from './npc.js';
const list = JSON.parse(process.argv[2]);
for (const [j, over] of list.entries()) {
  defineParams('tq' + j, over); const P = getParams('tq' + j);
  const rnd = mulberry32(777); const rS = () => STYLES[Math.floor(rnd() * 5)];
  const f = (seed, sa, ta, sb, tb) => simulateFight({ R: 10, seed, A: { stats: flat(55), style: sa, tactic: ta }, B: { stats: flat(55), style: sb, tactic: tb }, choiceA: true }, P);
  const sc = (r) => (r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0);
  const a = {}; for (const t of TACTICS) { let s = 0; for (let i = 0; i < 2000; i++) s += sc(f(200000 + 7919 * i, rS(), t, rS(), 'N')); a[t] = (s / 20).toFixed(1); }
  const c = {}; for (const tg of [1, -1]) { let s = 0; for (let i = 0; i < 3000; i++) { let ta, tb; do { ta = TACTICS[Math.floor(rnd() * 5)]; tb = TACTICS[Math.floor(rnd() * 5)]; } while (tacticR(ta, tb) !== tg); s += sc(f(300000 + 7919 * i, rS(), ta, rS(), tb)); } c[tg] = (s / 30).toFixed(1); }
  let l0 = 0, l1 = 0; const N = 5000;
  for (let i = 0; i < N; i++) { const npc = genNPC(55, mulberry32(900000 + i)); const tb = pickTendency(npc.tend, rnd); const sa = rS(); const t0 = TACTICS[Math.floor(rnd() * 5)]; const cs = TACTICS.filter((x) => TACTIC_BEATS[x].includes(npc.tend[0])); const t1 = cs[Math.floor(rnd() * 2)]; l0 += sc(f(500000 + 7919 * i, sa, t0, npc.style, tb)); l1 += sc(f(500000 + 7919 * i, sa, t1, npc.style, tb)); }
  console.log(JSON.stringify(over), 'b10a', JSON.stringify(a), 'b10c +1/-1', c[1], c[-1], 'b11', (100 * l0 / N).toFixed(1), (100 * l1 / N).toFixed(1), 'diff', (100 * (l1 - l0) / N).toFixed(1));
}
