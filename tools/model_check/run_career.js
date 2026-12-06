// node run_career.js <params> <phase> <bot> [N] [sigmaMode]
import fs from 'node:fs';
import { simulateCareer } from './career.js';
import { getParams } from './params.js';
import './fixes.js';
import { median, p90, mean } from './sets.js';
const [name = 'spec', phase = '1', bot = 'good', Ns = '1000', sigmaMode = '', restAtS = ''] = process.argv.slice(2);
const restAt = restAtS ? +restAtS : undefined;
const P = getParams(name); const N = +Ns;
const sigma = sigmaMode === 'R' ? (R) => 3.75 + 10 / R : null;
const L = [];
for (let i = 0; i < N; i++) L.push(simulateCareer(10007 + 31 * i, { P, phase: +phase, bot, sigma, restAt }));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
const fights = L.map((l) => l.fights);
const out = {
  name, phase: +phase, bot, N, sigmaMode,
  fights: { p10: q(fights, 0.1), med: q(fights, 0.5), p90: q(fights, 0.9), max: Math.max(...fights), mean: mean(fights) },
  timeUsedMin: { med: q(L.map((l) => l.timeUsed / 60), 0.5), p90: q(L.map((l) => l.timeUsed / 60), 0.9), max: Math.max(...L.map((l) => l.timeUsed / 60)) },
  timeNewMin: { med: q(L.map((l) => l.timeNew / 60), 0.5), p90: q(L.map((l) => l.timeNew / 60), 0.9) },
  ...(P.timeV12 ? { timeX2Min: { med: q(L.map((l) => l.timeX2 / 60), 0.5), p10: q(L.map((l) => l.timeX2 / 60), 0.1), p90: q(L.map((l) => l.timeX2 / 60), 0.9) }, timeX2NewMin: { med: q(L.map((l) => l.timeX2New / 60), 0.5) }, timeNewMiniMin: { med: q(L.map((l) => (l.timeNew + l.timeMini) / 60), 0.5), p90: q(L.map((l) => (l.timeNew + l.timeMini) / 60), 0.9) }, timeUsedMiniMin: { med: q(L.map((l) => (l.timeUsed + l.timeMini) / 60), 0.5), p90: q(L.map((l) => (l.timeUsed + l.timeMini) / 60), 0.9) } } : {}),
  winRateMed: q(L.map((l) => l.wins / l.fights), 0.5),
  FdayMed: q(L.flatMap((l) => l.Fday), 0.5),
  injuriesMean: mean(L.map((l) => l.injuries)),
  retire: L.reduce((o, l) => ((o[l.retire] = (o[l.retire] || 0) + 1), o), {}),
  ageAtRetireMed: q(L.map((l) => l.age), 0.5),
  cdAtRetireMed: q(L.map((l) => l.cd), 0.5),
  ovrAtRetireMed: q(L.map((l) => l.ovr), 0.5),
  choicesPerFight: mean(L.map((l) => l.choices / l.fights)),
  weighFailsMean: mean(L.map((l) => l.weighFails)),
  moneyMed: q(L.map((l) => l.money), 0.5),
  perR: Object.fromEntries([4, 6, 8, 10, 12].map((R) => { const a = L.flatMap((l) => l.fx).filter((x) => x.R === R); return [R, { n: a.length, dmgPct: mean(a.map((x) => x.dmgPct)), dCD: mean(a.map((x) => x.dCD)), downs: mean(a.map((x) => x.downs)), koLoss: mean(a.map((x) => (x.koLoss ? 1 : 0))), win: mean(a.map((x) => (x.win ? 1 : 0))), ph: mean(a.map((x) => x.ph)) }]; })),
  ovrAt: Object.fromEntries([1, 5, 10, 15, 20].map((n) => [n, q(L.filter((l) => l.fx.length >= n).map((l) => l.fx[n - 1].ovr), 0.5)])),
  peakOvrMed: q(L.map((l) => Math.max(...l.fx.map((x) => x.ovr))), 0.5),
  peakOvrP90: q(L.map((l) => Math.max(...l.fx.map((x) => x.ovr))), 0.9),
  dCDmean: mean(L.flatMap((l) => l.fx.map((x) => x.dCD))),
};
if (+phase === 1) {
  out.reachedElite = mean(L.map((l) => (l.reachedElite ? 1 : 0)));
  out.elite5 = mean(L.map((l) => (l.eliteWins >= 5 ? 1 : 0)));
  out.elite10 = mean(L.map((l) => (l.eliteWins >= 10 ? 1 : 0)));
  out.eliteWinsMed = q(L.map((l) => l.eliteWins), 0.5);
} else {
  out.nichirin = mean(L.map((l) => (l.belts.nichirin ? 1 : 0)));
  out.soukai = mean(L.map((l) => (l.belts.soukai ? 1 : 0)));
  out.worldChallenge = mean(L.map((l) => (l.worldChallenge ? 1 : 0)));
  out.world = mean(L.map((l) => (l.belts.world ? 1 : 0)));
  const ft = L.map((l) => l.firstTitleFight).filter((x) => x !== null);
  out.firstTitleFightMean = mean(ft); out.anyTitleFight = ft.length / N;
}
const byStyle = {}; for (const l of L) { (byStyle[l.style] ||= []).push(l); }
out.byStyle = Object.fromEntries(Object.entries(byStyle).map(([s, a]) => [s, { n: a.length, fightsMed: q(a.map((l) => l.fights), 0.5), winRate: mean(a.map((l) => l.wins / l.fights)), ...(+phase === 2 ? { world: mean(a.map((l) => (l.belts.world ? 1 : 0))) } : { elite5: mean(a.map((l) => (l.eliteWins >= 5 ? 1 : 0))) }) }]));
const byGrowth = {}; for (const l of L) { (byGrowth[l.growth] ||= []).push(l); }
out.byGrowth = Object.fromEntries(Object.entries(byGrowth).map(([s, a]) => [s, { n: a.length, fightsMed: q(a.map((l) => l.fights), 0.5), winRate: mean(a.map((l) => l.wins / l.fights)) }]));
fs.mkdirSync('results', { recursive: true });
fs.writeFileSync(`results/career_${name}_p${phase}_${bot}${sigmaMode ? '_s' + sigmaMode : ''}${restAtS ? '_r' + restAtS : ''}.json`, JSON.stringify(out, (k, x) => (typeof x === 'number' ? +x.toFixed(4) : x), 1));
console.log(JSON.stringify(out, (k, x) => (typeof x === 'number' ? +x.toFixed(3) : x)));
