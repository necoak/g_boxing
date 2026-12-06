import fs from 'node:fs';
const name = process.argv[2];
const o = JSON.parse(fs.readFileSync(`results/${name}.json`, 'utf8'));
const p = (x) => (100 * x).toFixed(1);
console.log('==', name, 'I1', o.i1viol);
for (const R of [4, 6, 8, 10, 12]) { const r = o.std[R]; console.log(R, 'KO', p(r.kotko), 'TKO', p(r.tko), 'draw', p(r.draw), 'LC', r.leadChanges.toFixed(2), 'cb', p(r.comebackWin), 'dn', r.downs.toFixed(2), 'ch', r.choices.toFixed(2), 'ch0', p(r.choice0), 'mis', p(r.mismatchBig), p(r.mismatchAll), 'minS', r.minSmed.toFixed(2), p(r.minSlt03), 'sec', r.secMed.toFixed(0), r.secP90.toFixed(0), r.secMax.toFixed(0), '<60', p(r.secUnder60), 'endR', r.endRatio.toFixed(3), 'th', r.meanAbsThirds.map((x) => x.toFixed(1)).join('/'), 'mx', r.maxAbsMed.toFixed(0), 'e70', p(r.early70), 'p13', p(r.pred13), 'p23', p(r.pred23), 'lRev', p(r.lateRev), 'flip', r.flips5.toFixed(1), 'pre', r.preKOGmed?.toFixed(0), 'lh', r.loserH0med?.toFixed(2), JSON.stringify(r.routes), 'winA', p(r.winA)); }
for (const R of [4, 10, 12]) console.log('delta', R, Object.entries(o.delta[R]).map(([d, v]) => d + ':' + p(v.winA)).join(' '));
console.log('noChoice', JSON.stringify(o.deltaNoChoice));
console.log('style', JSON.stringify(o.style.per), 'plus', JSON.stringify(o.style.plus), 'zero', o.style.zeroRange);
console.log('b10a', JSON.stringify(o.b10a), 'b10c', JSON.stringify(o.b10c), 'b10b', JSON.stringify(o.b10b), 'b11', JSON.stringify(o.b11));
for (const R of [4, 6, 8, 10, 12]) console.log('calib', R, 'maxDev', p(o.calib[R].maxDev), 'fitσ', o.calib[R].fitSigma, 'fitS', o.calib[R].fitStyle, o.calib[R].deciles.map((d) => p(d.ph) + '/' + p(d.act)).join(' '));
console.log('b14', o.b14);
console.log('choice', JSON.stringify(o.choice));
