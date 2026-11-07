// QA 文書の整合チェック（リードQA 用。依存なし。リポジトリのルートで `node docs/qa/tools/verify_qa_docs.mjs`）
// 1. traceability §2 の REQ が 001 から連番で、状態の内訳を数える（§1 の集計表と手で突き合わせる）
// 2. risk_register の一覧（15 列の行）で、値 = I×L×D と優先度の規則（high: 値≥45 または I=5 かつ L≥3／medium: 20〜44／low: <20）が合うか
//    → 優先度ごとの件数を出す（§1 の集計表と突き合わせる）
// 3. QA 文書が参照するテスト ID（QE・QS・QU・SC・DEV・AUD・PT・T）が 06 の表で定義されているか
import fs from 'node:fs';

const read = (p) => fs.readFileSync(p, 'utf8');
let problems = 0;

// 1. traceability
const tr = read('docs/qa/traceability.md');
const sec2 = tr.split('## 3.')[0];
const states = {};
const ids = [];
for (const l of sec2.split('\n')) {
  if (!/^\| REQ-\d{3} \|/.test(l)) continue;
  ids.push(Number(l.slice(6, 9)));
  const c = l.split('|').map((x) => x.trim());
  const st = c[c.length - 2].replace(/\*/g, '').replace(/（.*$/, '');
  states[st] = (states[st] || 0) + 1;
}
const contiguous = ids.every((n, i) => n === i + 1);
if (!contiguous) { problems++; console.log('NG traceability: REQ の番号が連番でない'); }
console.log('traceability: REQ', ids.length, '件', JSON.stringify(states));

// 2. risk register
const rr = read('docs/qa/risk_register.md');
const by = {};
for (const l of rr.split('\n')) {
  if (!/^\| QR-\d{3} \| /.test(l) || l.split('|').length !== 15) continue;
  const c = l.split('|').map((x) => x.trim());
  const [id, I, L, D, v] = [c[1], +c[4], +c[5], +c[6], +c[7]];
  const pr = c[8].replace(/\*/g, '').split('（')[0];
  const calc = I * L * D;
  const exp = calc >= 45 || (I === 5 && L >= 3) ? 'high' : calc >= 20 ? 'medium' : 'low';
  if (calc !== v || exp !== pr) { problems++; console.log('NG risk', id, `I${I}×L${L}×D${D}=${calc} 記載${v} 優先度${pr} 規則では${exp}`); }
  (by[pr] = by[pr] || []).push(id);
}
for (const k of Object.keys(by)) console.log('risk', k, by[k].length, '件:', by[k].join(' '));

// 3. テスト ID の参照
const strat = read('docs/06_test_strategy.md');
const defined = new Set();
for (const l of strat.split('\n')) {
  const m = l.match(/^\| ((?:QE|QS|QU|SC|DEV|AUD|PT|T)-[0-9A-Z]+) \|/);
  if (m) defined.add(m[1]);
}
const re = /(?<![A-Za-z0-9])(QE|QS|QU|SC|DEV|AUD|PT|T)-([0-9A-Z]+)/g;
for (const f of ['docs/qa/traceability.md', 'docs/qa/risk_register.md', 'docs/qa/README.md', 'docs/06_test_strategy.md']) {
  // T-xxx（3 桁）は decision_log のテックリード決定の転記 ID なので除外する（テスト可能性の要求は T-01〜T-15 の 2 桁）
  const used = new Set([...read(f).matchAll(re)].map((m) => m[0]).filter((x) => !/^T-\d{3,}$/.test(x)));
  const missing = [...used].filter((x) => !defined.has(x));
  if (missing.length) { problems++; console.log('NG', f, '06 に定義の無い ID:', missing.join(' ')); }
}
console.log(problems ? `問題 ${problems} 件` : 'OK（集計表の数字は上の件数と手で突き合わせること）');
process.exitCode = problems ? 1 : 0;
