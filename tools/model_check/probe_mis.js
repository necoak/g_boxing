import { runSet } from './sets.js';
import { getParams, defineParams } from './params.js';
defineParams('pm', JSON.parse(process.argv[2] || '{}'));
const P = getParams('pm');
const rs = runSet(4000, 50, 10, P).filter((r) => r.method === 'DEC' && Math.abs(r.finalG) >= 10);
const mis = rs.filter((r) => (r.finalG > 0 ? 'A' : 'B') !== r.winner);
const desc = (arr) => {
  const lastDG = arr.map((r) => (r.finalG > 0 ? 1 : -1) * r.roundLog[r.roundLog.length - 1].dG);
  const roundsWonByLine = arr.map((r) => { const s = r.finalG > 0 ? 1 : -1; return r.roundLog.filter((x) => s * x.dG > 0).length; });
  const m = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
  return `n=${arr.length} 最終RのΔG(線の側視点)平均=${m(lastDG)} 線の側がΔG>0のR数平均=${m(roundsWonByLine)} |finalG|平均=${m(arr.map((r) => Math.abs(r.finalG)))}`;
};
console.log('ずれ', desc(mis)); console.log('一致', desc(rs.filter((r) => !mis.includes(r))));
