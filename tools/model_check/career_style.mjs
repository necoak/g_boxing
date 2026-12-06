// キャリア内の試合をスタイル別に集計: node career_style.mjs <params> <phase> <bot> <N> [restAt]
import { simulateCareer } from './career.js';
import { getParams } from './params.js';
import './fixes.js';
const [name = 'ld4', phase = '2', bot = 'good', Ns = '1000', restAtS = '40'] = process.argv.slice(2);
const P = getParams(name); const N = +Ns; const restAt = restAtS ? +restAtS : undefined;
const by = {};
for (let i = 0; i < N; i++) {
  const l = simulateCareer(10007 + 31 * i, { P, phase: +phase, bot, restAt });
  const o = (by[l.style] ||= { n: 0, fights: 0, wins: 0, dmg: 0, dcd: 0, koL: 0, koW: 0, ph: 0, ovrPeak: 0 });
  o.n++; o.fights += l.fights; o.wins += l.wins; o.ovrPeak += Math.max(...l.fx.map((x) => x.ovr));
  for (const x of l.fx) { o.dmg += x.dmgPct; o.dcd += x.dCD; o.koL += x.koLoss ? 1 : 0; o.koW += x.koWin ? 1 : 0; o.ph += x.ph; }
}
for (const [s, o] of Object.entries(by)) console.log(s, JSON.stringify({ n: o.n, fights: (o.fights / o.n).toFixed(1), win: (o.wins / o.fights).toFixed(3), ph: (o.ph / o.fights).toFixed(3), dmgPct: (o.dmg / o.fights).toFixed(1), dCD: (o.dcd / o.fights).toFixed(2), koLoss: (o.koL / o.fights).toFixed(3), peakOvr: (o.ovrPeak / o.n).toFixed(1) }));
