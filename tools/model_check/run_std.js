// 標準対戦セット(N, v, R) を R=4..12 で回し、B-01〜B-07, B-13, 時間, グラフ指標を出す
// 使い方: node run_std.js [paramsName] [N] [v]
'use strict';
import { runSet, summarize, fmtPct } from './sets.js';
import { getParams } from './params.js';

const name = process.argv[2] || 'spec';
const N = +(process.argv[3] || 2000);
const v = +(process.argv[4] || 50);
const P = getParams(name);
const rows = [];
let i1viol = 0, i3viol = 0;
const t0 = Date.now();
for (const R of [4, 6, 8, 10, 12]) {
  const rs = runSet(N, v, R, P);
  for (const r of rs) {
    const fin = r.method === 'KO' || r.method === 'TKO';
    for (let i = 0; i < r.endTick; i++) {
      const a = Math.abs(r.G[i]);
      if (a >= 100 && !(fin && i === r.endTick - 1)) i1viol++;
    }
    if (fin && Math.abs(r.G[r.endTick - 1]) !== 100) i1viol++;
  }
  const m = summarize(rs);
  rows.push({ R, ...m });
}
const out = { name, N, v, ms: Date.now() - t0, i1viol, rows };
console.log(JSON.stringify(out, (k, x) => (typeof x === 'number' ? +x.toFixed(4) : x)));
