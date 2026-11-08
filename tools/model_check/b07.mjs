// B-07（線と判定のずれ）を「選択ありのセット」で速く測る: node b07.mjs <params> <N> [R,R,...]（環境変数 OVR で係数を上書き）
import { runSet } from './sets.js';
import { getParams } from './params.js';
import './fixes.js';
const [name = 'ld15', Ns = '6000', Rs = '6,8,10,12'] = process.argv.slice(2);
const P0 = getParams(name); const OV = process.env.OVR ? JSON.parse(process.env.OVR) : {};
const P = { ...P0, ...OV, v11: { ...(P0.v11 || {}), ...(OV.v11 || {}) } };
const out = [];
for (const R of Rs.split(',').map(Number)) {
  const rs = runSet(+Ns, 50, R, P, { seedBase: 1000, choiceA: !process.env.NOCHOICE });
  const decs = rs.filter((r) => r.method === 'DEC');
  const big = decs.filter((r) => Math.abs(r.finalG) >= 10);
  const mis = (r) => (r.finalG > 0 ? 'A' : r.finalG < 0 ? 'B' : 'X') !== r.winner;
  const p = big.filter(mis).length / Math.max(1, big.length);
  const hw = 1.96 * Math.sqrt(p * (1 - p) / Math.max(1, big.length));
  out.push(`${R}R ${(100 * p).toFixed(2)}%±${(100 * hw).toFixed(2)}（${big.length}件、全体 ${(100 * decs.filter(mis).length / decs.length).toFixed(1)}%）`);
}
console.log('B-07', name, process.env.OVR || '', '|', out.join(' / '));
