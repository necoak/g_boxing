// リードQA の DoR・DoD の独立の試し: lint・import・dist の検査に、手で書いた入力を流す（確認役のテストとは別に書いた）。
// T1a-4・T1a-5a の DoD と T1a-5b の DoR の先取りで使った（もとはスクラッチの dod_t1a5a_probe_d.mjs。2026-12-06 にリポジトリに上げた）。
// 使い方: node docs/qa/tools/lint_probe.mjs <git archive の写しの根> <入力のファイル>（入力の例は docs/qa/tools/inputs/）
// src: lintFile の誤りの規則を見る。hit は規則（/ のどれか。* はどれでも）が当たること、pass は誤りが 1 件も無いこと。
// import: isImportAllowed。hit は false、pass は true。
// dist-*: 根の dist/index.html に入れて checkDistHtml を当て、LINT-01 の誤りの件数を入れる前と比べる。hit は増える、pass は同じ。
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [root, casesPath] = process.argv.slice(2);
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { lintFile } = await imp('tools/check.mjs');
const { isImportAllowed } = await imp('tools/check_graph.mjs');
const { checkDistHtml } = await imp('tools/check_dist.mjs');
const { sizeBudgetFor, SIZE_BUDGETS } = await imp('tools/budget.mjs');
const budget = sizeBudgetFor(Object.keys(SIZE_BUDGETS)[0]);

const cases = [];
let cur = null;
for (const line of readFileSync(casesPath, 'utf8').split(/\r?\n/)) {
  if (line.startsWith('@@@END')) break;
  if (line.startsWith('### ')) {
    const [kind, label, target, rules, want] = line.slice(4).split(' | ').map((s) => s.trim());
    cur = { kind, label, target, rules: rules.includes('&&') ? rules.split('&&') : rules.split('/'), want, body: [] };
    cases.push(cur);
  } else if (cur) cur.body.push(line);
}

let distHtml = null; // dist-both のときだけ一時に差し替える
try { distHtml = readFileSync(path.join(root, 'dist', 'index.html'), 'utf8'); } catch { /* dist が無い */ }
const lint01 = (html) => checkDistHtml(html, { budget }).filter((f) => f.rule === 'LINT-01' && (f.level || 'error') === 'error');
const base01 = distHtml ? lint01(distHtml).length : null;
const inject = (kind, piece) => {
  if (kind === 'dist-both') {
    const [bodyPiece, scriptPiece] = piece.split(/\n@@SCRIPT@@\n/);
    const save = distHtml;
    distHtml = inject('dist-script', scriptPiece);
    const out = inject('dist-html', bodyPiece);
    distHtml = save;
    return out;
  }
  if (kind === 'dist-script') {
    const m = /<script(?![^>]*\ssrc=)[^>]*>/.exec(distHtml);
    return distHtml.slice(0, m.index + m[0].length) + piece + '\n' + distHtml.slice(m.index + m[0].length);
  }
  const re = kind === 'dist-head' ? /<head[^>]*>/ : /<body[^>]*>/;
  const m = re.exec(distHtml);
  return distHtml.slice(0, m.index + m[0].length) + piece + distHtml.slice(m.index + m[0].length);
};

let n = 0, ng = 0;
const out = (ok, c, detail) => { n++; if (!ok) ng++; console.log(`${ok ? 'OK' : 'NG'} | ${c.label} | ${c.target} | 期待 ${c.rules.join('/')} ${c.want === 'hit' ? '落ちる' : '通る'} | ${detail}`); };
for (const c of cases) {
  const body = c.body.join('\n').replace(/\n+$/, '') + '\n';
  try {
    if (c.kind === 'src') {
      const isJs = /\.(?:js|mjs)$/.test(c.target);
      const text = isJs && !body.startsWith('// @ts-check') ? '// @ts-check\n' + body : body;
      const errs = lintFile(c.target, text).filter((f) => (f.level || 'error') === 'error');
      const rs = [...new Set(errs.map((f) => f.rule))].sort();
      const hit = c.rules.includes('*') ? rs.length > 0 : rs.some((r) => c.rules.includes(r));
      const only = c.rules[0].startsWith('=') ? c.rules.map((r) => r.replace(/^=/, '')) : null;
      // 版 d: RULE#N は「その規則の誤りがちょうど N 件で、ほかの規則の誤りは無い」（件数の完全一致。AC-T1a-18）
      const counts = c.rules.every((r) => /^[A-Z]+-\d+#\d+$/.test(r)) ? c.rules.map((r) => r.split('#')) : null;
      const okCount = counts ? errs.length === counts.reduce((n, [, k]) => n + Number(k), 0) && counts.every(([rule, k]) => errs.filter((f) => f.rule === rule).length === Number(k)) : null;
      const ok = counts ? okCount : only ? errs.length === only.length && errs.every((f, i) => `${f.rule}:${f.message}` === only[i]) : c.want === 'hit' ? hit : rs.length === 0;
      const msgs = errs.map((f) => `${f.rule}:${String(f.message).slice(0, 60)}`).join(' ／ ');
      out(ok, c, `実際 [${rs.join(',')}] ${msgs}`);
    } else if (c.kind === 'import') {
      const to = c.body[0].trim();
      const got = isImportAllowed(c.target, to);
      out(c.want === 'hit' ? got === false : got === true, c, `${c.target} → ${to} 実際 ${got}`);
    } else if (c.kind.startsWith('dist-')) {
      if (distHtml === null) { out(false, c, 'dist/index.html が無い'); continue; }
      const after = lint01(inject(c.kind, body.replace(/\n$/, '')));
      // 版 d: dist の LINT-01#N は増えた件数がちょうど N、=LINT-01:文 は増えた誤りの文が並びまで一致
      const dCount = /^LINT-01#\d+$/.test(c.rules[0]) ? Number(c.rules[0].split('#')[1]) : null;
      const dOnly = c.rules[0].startsWith('=') ? c.rules.map((r) => r.replace(/^=LINT-01:/, '')) : null;
      const before = distHtml ? lint01(distHtml).map((f) => f.message) : [];
      const added = after.map((f) => f.message).filter((m) => { const i = before.indexOf(m); if (i >= 0) { before.splice(i, 1); return false; } return true; });
      const ok = dCount !== null ? after.length - base01 === dCount : dOnly ? added.length === dOnly.length && added.every((m, i) => m === dOnly[i]) : c.want === 'hit' ? after.length > base01 : after.length === base01;
      out(ok, c, `LINT-01 の誤り ${base01} → ${after.length} ${after.map((f) => String(f.message).slice(0, 60)).join(' ／ ')}`);
    } else out(false, c, `知らない種類 ${c.kind}`);
  } catch (e) {
    out(false, c, `例外: ${e && e.message}`);
  }
}
console.log(`計 ${n} 件、NG ${ng} 件（dist の基準の LINT-01 の誤り ${base01}）`);
process.exitCode = ng ? 1 : 0;
