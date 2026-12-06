// ID ごとの最新番号（最大値）を、それぞれの正本から数えて出す。引継書（docs/handover/README.md §2）の「ID の最新番号表」と、
// 引継書の検証（07 §3 終了時 4 の機械チェック）に使う。
// 使い方（リポジトリのルートで）: node tools/handover/id_latest.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
const listFiles = (dir, re) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)) : []);

// 正本のファイルと、行頭の表のセルなどから番号を拾う正規表現。番号は数値として比べる
const SOURCES = [
  { id: 'D', name: 'メイン PM の決定', src: ['docs/decision_log.md'], re: /^\| D-(\d{3}) \|/gm, pad: 3 },
  { id: 'S', name: 'サブPM の運用判断', src: ['docs/decision_log.md'], re: /^\| S-(\d{3}) \|/gm, pad: 3 },
  { id: 'T', name: 'テックリード決定の転記', src: ['docs/decision_log.md'], re: /^\| T-(\d{3}) \|/gm, pad: 3 },
  { id: 'P-LD', name: '企画オーナーの提案（decision_log 提案欄）', src: ['docs/decision_log.md'], re: /^\| P-LD-(\d{2}) \|/gm, pad: 2 },
  { id: 'PI', name: 'メイン PM への判断依頼', src: ['docs/pmo/pm_inbox.md'], re: /^\| PI-(\d{3}) \|/gm, pad: 3 },
  { id: 'I', name: '課題', src: ['docs/pmo/status.json'], json: (j) => (j.issues || []).map((x) => x.id), re: /^I-(\d{3})$/, pad: 3 },
  { id: 'QR', name: '品質リスク', src: ['docs/qa/risk_register.md'], re: /^\| QR-(\d{3}) \|/gm, pad: 3 },
  { id: 'REQ', name: '要件（トレーサビリティ）', src: ['docs/qa/traceability.md'], re: /^\| REQ-(\d{3}) \|/gm, pad: 3 },
  { id: 'CK', name: 'QA の事前チェック', src: () => listFiles('docs/qa/reviews', /\.md$/), label: 'docs/qa/reviews/*.md', re: /\bCK-(\d{2})\b/g, pad: 2 },
  { id: 'L', name: '企画オーナーへの申し送り', src: ['docs/pmo/subpm_board.md'], re: /^\| L-(\d+) \|/gm, pad: 0 },
  { id: 'ADR', name: '技術判断の記録', src: () => listFiles('docs/tech/adr', /^ADR-\d{4}-/), label: 'docs/tech/adr/ADR-*.md', fileRe: /ADR-(\d{4})-/, pad: 4 },
  { id: 'TR', name: '03 のレビュー指摘（テックリード）', src: () => listFiles('docs/tech/reviews', /^03_tech_design_review_.*\.md$/), label: 'docs/tech/reviews/03_tech_design_review_*.md', re: /\bTR-(\d+)\b/g, pad: 2 },
];

const rows = [];
for (const s of SOURCES) {
  const files = typeof s.src === 'function' ? s.src() : s.src;
  let max = -1;
  let count = 0;
  const seen = new Set();
  for (const f of files) {
    if (s.fileRe) {
      const m = path.basename(f).match(s.fileRe);
      if (m) { const n = Number(m[1]); seen.add(n); max = Math.max(max, n); }
      continue;
    }
    const text = read(f);
    if (text == null) continue;
    if (s.json) {
      for (const v of s.json(JSON.parse(text))) {
        const m = String(v).match(s.re);
        if (m) { const n = Number(m[1]); seen.add(n); max = Math.max(max, n); }
      }
      continue;
    }
    for (const m of text.matchAll(s.re)) { const n = Number(m[1]); seen.add(n); max = Math.max(max, n); }
  }
  count = seen.size;
  const latest = max < 0 ? '（なし）' : `${s.id}-${s.pad ? String(max).padStart(s.pad, '0') : max}`;
  const next = max < 0 ? `${s.id}-${s.pad ? '1'.padStart(s.pad, '0') : 1}` : `${s.id}-${s.pad ? String(max + 1).padStart(s.pad, '0') : max + 1}`;
  rows.push({ id: s.id, name: s.name, latest, next, count, source: s.label || (files.length ? files.map((f) => f.replace(/\\/g, '/')).join('、') : '（ファイルなし）') });
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(rows, null, 1));
} else {
  console.log('| ID | 内容 | 最新 | 次に振る番号 | 件数 | 正本 |');
  console.log('|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.id} | ${r.name} | ${r.latest} | ${r.next} | ${r.count} | ${r.source} |`);
}
