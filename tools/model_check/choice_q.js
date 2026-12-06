// 選択肢の価値（最初の選択の種類ごとの条件付き勝率）: node choice_q.js '<json list>' [N] [R]
import { runSet } from './sets.js';
import { getParams, defineParams } from './params.js';
const list = JSON.parse(process.argv[2]); const N = +(process.argv[3] || 6000); const R = +(process.argv[4] || 10);
const V = { pinch: ['clinch', 'footwork', 'breathe', 'hitback'], chance: ['rush', 'body', 'jabpoint', 'bait'], clutch: ['spurt', 'save', 'second'] };
for (const [j, over] of list.entries()) {
  defineParams('cq' + j, over); const P = getParams('cq' + j);
  const base = runSet(N, 55, R, P, { seedBase: 800000 }); const off = runSet(N, 55, R, P, { seedBase: 800000, choiceA: false });
  const sc = (r) => (r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0);
  let line = `${JSON.stringify(over)} 全体: おまかせ${(100 * base.reduce((x, r) => x + sc(r), 0) / N).toFixed(1)} 選択なし${(100 * off.reduce((x, r) => x + sc(r), 0) / N).toFixed(1)}`;
  for (const [k, ids] of Object.entries(V)) {
    const idx = []; base.forEach((r, i) => { if (r.choices.length && r.choices[0].kind === k) idx.push(i); });
    const w = (rs) => (100 * idx.reduce((x, i) => x + sc(rs[i]), 0) / idx.length).toFixed(1);
    const parts = [`n${idx.length}`, `なし${w(off)}`, `おまかせ${w(base)}`];
    for (const id of ids) parts.push(`${id}${w(runSet(N, 55, R, P, { seedBase: 800000, force: { [k]: id } }))}`);
    line += `\n   ${k}: ${parts.join(' ')}`;
  }
  console.log(line);
}
