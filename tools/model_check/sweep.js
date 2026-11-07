// パラメータの当たりを付ける掃引: node sweep.js '<json override list>' [N] [Rlist]
'use strict';
import { runSet, summarize } from './sets.js';
import { getParams, defineParams } from './params.js';

const list = JSON.parse(process.argv[2]);
const N = +(process.argv[3] || 1000);
const Rs = (process.argv[4] || '4,6,8,10,12').split(',').map(Number);
const v = +(process.argv[5] || 50);
const f = (x, d = 1) => (100 * x).toFixed(d);
for (const [idx, over] of list.entries()) {
  defineParams('sw' + idx, over);
  const P = getParams('sw' + idx);
  const parts = [];
  for (const R of Rs) {
    const m = summarize(runSet(N, v, R, P));
    parts.push(`${R}R KO${f(m.kotko, 0)} cb${f(m.comebackWin, 0)} dn${m.downs.toFixed(2)} ch${m.choices.toFixed(2)}/${f(m.choice0, 0)} LC${m.leadChanges.toFixed(2)} mis${f(m.mismatchBig, 1)}/${f(m.mismatchAll, 0)} S${m.minSmed.toFixed(2)}/${f(m.minSlt03, 0)} mx${m.maxAbsMed.toFixed(0)} t${m.secMed.toFixed(0)}/${m.secP90.toFixed(0)} wA${f(m.winA, 1)} pre${m.preKOGmed.toFixed(0)} lh${m.loserH0med.toFixed(2)}`);
  }
  console.log(JSON.stringify(over));
  for (const p of parts) console.log('   ' + p);
}
