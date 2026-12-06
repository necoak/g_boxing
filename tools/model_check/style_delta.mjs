// スタイル別の「能力差の効き」: A のスタイルを固定、B は 5 スタイル均等。v=55、Δ=+6（A が強い）、10R。node style_delta.mjs '<json list>' N delta v
import { runSet, flat } from './sets.js';
import { STYLES } from './engine.js';
import { getParams, defineParams } from './params.js';
import './fixes.js';
const list = JSON.parse(process.argv[2]); const N = +(process.argv[3] || 1000); const D = +(process.argv[4] || 6); const V = +(process.argv[5] || 55);
for (const [i, over] of list.entries()) {
  const P = typeof over === 'string' ? getParams(over) : (defineParams('sd' + i, over), getParams('sd' + i));
  const row = {};
  for (const a of STYLES) {
    let w = 0, n = 0;
    for (const b of STYLES) { const rs = runSet(N, V, 10, P, { styleA: a, styleB: b, delta: D, seedBase: 70000 + 1000 * STYLES.indexOf(b) }); for (const r of rs) { w += r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0; n++; } }
    row[a] = (100 * w / n).toFixed(1);
  }
  console.log(typeof over === 'string' ? over : JSON.stringify(over).slice(0, 80), `Δ=${D} v=${V}`, JSON.stringify(row));
}
