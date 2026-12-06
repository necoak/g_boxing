import { runSet, median, mean } from './sets.js';
import { getParams } from './params.js';
import './fixes.js';
const P = getParams(process.argv[2] || 'spec');
for (const R of [4, 10, 12]) {
  const rs = runSet(2000, 50, R, P).filter((r) => r.route);
  const routes = {}; for (const r of rs) routes[r.route] = (routes[r.route] || 0) + 1;
  const lh = rs.map((r) => r.loserH0), wh = rs.map((r) => r.winnerH0);
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))].toFixed(2); };
  console.log(R, 'routes', JSON.stringify(routes), 'loser h0 p10/med/p90', q(lh, .1), q(lh, .5), q(lh, .9), 'winner h0 med', q(wh, .5));
}
