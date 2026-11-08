// G0（tools/workflows/g0.js）の返り値から、レポートの本体（集計・重点・確定指摘・同数・反証）を Markdown で書き出す。
// サブPM のトリアージ案・判定案は、出力の後ろに手で足す（--triage <file> で差し込める）。
// 使い方: node tools/workflows/g0_report.mjs <返り値の json> <出力の md> [--date YYYY-MM-DD] [--run <runId>] [--triage <md>]
import fs from 'node:fs';

const argv = process.argv.slice(2);
const [inPath, outPath] = argv;
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
if (!inPath || !outPath) { console.error('usage: g0_report.mjs <result.json> <out.md> [--date d] [--run id] [--triage md]'); process.exit(1); }
const r = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const s = r.summary;
const date = opt('--date') || '';
const run = opt('--run') || '';
const triage = opt('--triage') ? fs.readFileSync(opt('--triage'), 'utf8') : '';
const esc = (t) => String(t || '').replace(/\|/g, '｜').replace(/\r?\n/g, ' ');
const votes = (v) => (v || []).map((x) => `${x.by}: ${x.verdict}（${x.sev}）`).join('／');
const SEV = { high: 3, medium: 2, low: 1 };

const out = [];
out.push(`# G0 敵対的検証（設計）第 ${s.round} 回 — ${date}`);
out.push('');
out.push(`- ワークフロー: ${run}（台本 tools/workflows/g0.js）。返り値の全文: ${inPath.replace(/\\/g, '/')}`);
out.push(`- 攻撃者 ${s.groups.length} 名（${s.groups.join('・')}）、攻撃者ごとに反証役 2 名（evidence＝原文の精読と再現、impact＝影響と重大度）。確定は「反証しなかった票 > 票数の半分」（unverified は反証しなかった側）。1 対 1 は「同数」としてメイン PM の判断に回す（D-054）。`);
out.push('- このレポートの本体は tools/workflows/g0_report.mjs で返り値から機械的に作った。末尾の「サブPM のトリアージ案・判定案」は手で書いた。');
out.push('');
out.push('## 1. 集計');
out.push('');
out.push('| 提起 | 確定 high | 確定 medium | 確定 low | 反証 | 同数 | 検証なし | 失敗した攻撃者 |');
out.push('|---|---|---|---|---|---|---|---|');
out.push(`| ${s.raised} | ${s.confirmed.high} | ${s.confirmed.medium} | ${s.confirmed.low} | ${s.refuted} | ${s.tie.length}（${s.tie.join('・')}） | ${s.noVerifier.length} | ${s.attackersFailed.join('・') || 'なし'} |`);
out.push('');
out.push('## 2. 重点の結果（攻撃者ごとの focusVerdicts）');
out.push('');
out.push('| 攻撃者 | 重点 | 結果 | 要約 |');
out.push('|---|---|---|---|');
for (const f of r.focus) for (const v of f.focusVerdicts) out.push(`| ${f.group} | ${esc(v.focus).slice(0, 120)} | ${v.broken ? '**壊れた**' : '持ちこたえた'} | ${esc(v.summary)} |`);
out.push('');
out.push('## 3. 確定指摘（重大度の高い順）');
out.push('');
out.push('| id | 重大度（攻撃者の重大度） | 対象 | 問題 | 修正案 | 関連 | 票 |');
out.push('|---|---|---|---|---|---|---|');
for (const c of r.confirmed.slice().sort((a, b) => SEV[b.severity] - SEV[a.severity])) {
  out.push(`| ${c.id} | ${c.severity}${c.raisedAs !== c.severity ? `（${c.raisedAs}）` : ''} | ${esc(c.target)} | ${esc(c.problem)} | ${esc(c.fix)} | ${esc(c.relatedIssue)} | ${votes(c.votes)} |`);
}
out.push('');
out.push('## 4. 同数（メイン PM の判断）');
out.push('');
out.push('| id | 攻撃者の重大度 | 対象 | 問題 | 票と理由 |');
out.push('|---|---|---|---|---|');
for (const o of r.others.filter((x) => x.status === 'tie')) out.push(`| ${o.id} | ${o.severity} | ${esc(o.target)} | ${esc(o.problem)} | ${(o.votes || []).map((x) => `${x.by}: ${x.verdict}（${x.sev}）— ${esc(x.reason)}`).join('<br>')} |`);
out.push('');
out.push('## 付録 A. 反証された指摘');
out.push('');
out.push('| id | 攻撃者の重大度 | 対象 | 問題 | 反証の理由 |');
out.push('|---|---|---|---|---|');
for (const o of r.others.filter((x) => x.status === 'refuted')) out.push(`| ${o.id} | ${o.severity} | ${esc(o.target)} | ${esc(o.problem)} | ${(o.votes || []).filter((x) => x.verdict === 'refuted').map((x) => `${x.by}: ${esc(x.reason)}`).join('<br>')} |`);
out.push('');
out.push('## 付録 B. 攻撃者の notes（見られなかった範囲）');
out.push('');
for (const f of r.focus) out.push(`- ${f.group}: ${esc(f.notes) || '（なし）'}`);
out.push('');
out.push('## 5. ゲート通過条件（05 §2）との照合（事実）');
out.push('');
out.push(`- 確定 high: ${s.confirmed.high} 件（0 件が条件）。`);
out.push(`- 確定 medium: ${s.confirmed.medium} 件。修正済み、または PM が保留理由を decision_log に記録することが条件。`);
out.push('- 同数の扱いと、確定指摘のトリアージはメイン PM の判断（下の案）。');
out.push('');
if (triage) { out.push(triage.trimEnd()); out.push(''); }
fs.writeFileSync(outPath, out.join('\n'));
console.log('wrote', outPath, 'confirmed', r.confirmed.length, 'tie', s.tie.length);
