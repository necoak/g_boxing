// スタイル行列の簡易版（25組×N、v=55、10R）: node style_q.js '<json list>' [N]
import { runSet, mean } from './sets.js';
import { STYLES, styleS } from './engine.js';
import { getParams, defineParams } from './params.js';
const list = JSON.parse(process.argv[2]); const N = +(process.argv[3] || 400); const V = +(process.argv[4] || 55);
for (const [i, over] of list.entries()) {
  defineParams('sq' + i, over); const P = getParams('sq' + i);
  const mat = {};
  for (const a of STYLES) for (const b of STYLES) { const rs = runSet(N, V, 10, P, { styleA: a, styleB: b, seedBase: 50000 + 100000 * (STYLES.indexOf(a) * 5 + STYLES.indexOf(b)) }); mat[a + b] = rs.reduce((x, r) => x + (r.winner === 'A' ? 1 : r.winner === 'D' ? .5 : 0), 0) / N; }
  const per = {}; for (const s of STYLES) { const v = []; for (const o of STYLES) if (o !== s) v.push(mat[s + o], 1 - mat[o + s]); per[s] = (100 * mean(v)).toFixed(1); }
  const plus = [], zero = []; for (const a of STYLES) for (const b of STYLES) { if (a === b) continue; const w = (mat[a + b] + 1 - mat[b + a]) / 2; const s = styleS(a, b); if (s === 1) plus.push(a + '>' + b + ':' + (100 * w).toFixed(1)); else if (s === 0 && a < b) zero.push((100 * w).toFixed(0)); }
  console.log(JSON.stringify(over), JSON.stringify(per), plus.join(' '), 'zero', zero.join(','));
}
