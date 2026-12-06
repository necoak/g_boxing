// スタイルの釣り合いの水準依存（v=40/55/70）と原因切り分け: node style_lv.js '<json list>' N v [fixKey=val]
import { runSet, mean, flat } from './sets.js';
import { STYLES, styleS } from './engine.js';
import { getParams, defineParams } from './params.js';
const list = JSON.parse(process.argv[2]); const N = +(process.argv[3] || 400); const V = +(process.argv[4] || 40);
const pin = process.argv[5] ? JSON.parse(process.argv[5]) : null; // 例 {"STA":55}
for (const [i, over] of list.entries()) {
  defineParams('sl' + i, over); const P = getParams('sl' + i);
  const st = () => { const s = flat(V); if (pin) Object.assign(s, pin); return s; };
  const mat = {};
  for (const a of STYLES) for (const b of STYLES) { const rs = runSet(N, V, 10, P, { styleA: a, styleB: b, statsA: st, statsB: st, seedBase: 50000 + 100000 * (STYLES.indexOf(a) * 5 + STYLES.indexOf(b)) }); mat[a + b] = rs.reduce((x, r) => x + (r.winner === 'A' ? 1 : r.winner === 'D' ? .5 : 0), 0) / N; }
  const per = {}; for (const s of STYLES) { const v = []; for (const o of STYLES) if (o !== s) v.push(mat[s + o], 1 - mat[o + s]); per[s] = (100 * mean(v)).toFixed(1); }
  const plus = []; for (const a of STYLES) for (const b of STYLES) { if (a !== b && styleS(a, b) === 1) plus.push(a + '>' + b + ':' + (100 * (mat[a + b] + 1 - mat[b + a]) / 2).toFixed(0)); }
  console.log(`v=${V}`, pin ? JSON.stringify(pin) : '', JSON.stringify(over), JSON.stringify(per), plus.join(' '));
}
