// 引継書の機械チェック（07 §3 終了時 4）。リポジトリのルートで実行する。
// 使い方: node tools/handover/check_handover.mjs [--json]
// 確かめること:
//   1. git clean: 未コミットの変更・未追跡のファイルが無い
//   2. 参照先の存在: docs/handover/** に書かれた docs/・tools/ などのパスが存在する
//      （<...> や * を含むもの、同じ行に「未作成・予定・作る」などがある＝これから作るファイルは除く）
//   3. スクラッチのパスが無い: docs/handover/**・tools/** に、リポジトリ外の絶対パス（ユーザーの AppData の下・Temp の claude の下）が無い
//   4. currentStepId の一致: status.json の meta.currentStepId が steps に存在し doing であり、README が触れている
//   5. ID の最新番号: 引継書の「番号の最新値」の行に書かれた ID が、正本の最大値（tools/handover/id_latest.mjs と同じ数え方）と合う
//      （1 文字の接頭辞 D・S・T・I は 3 桁だけを数える。06 §16 の T-01〜15 などとは別物。「次は …」＝最大＋1 は許す）
// 終了コード: high か medium の問題があれば 1
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const SELF = 'tools/handover/check_handover.mjs';
const problems = [];
const info = [];
const add = (check, severity, message) => problems.push({ check, severity, message });

const walk = (dir, re) => {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') out.push(...walk(p, re)); } else if (re.test(e.name)) out.push(p);
  }
  return out;
};
const norm = (p) => p.replace(/\\/g, '/');

// 1. git clean
try {
  const st = execSync('git status --porcelain', { encoding: 'utf8' }).trim();
  if (st) add('git-clean', 'high', `未コミット・未追跡がある:\n${st}`);
  else info.push('git-clean: OK');
} catch (e) { add('git-clean', 'high', `git status に失敗: ${e.message}`); }

// 2. 参照先の存在
const handoverFiles = walk('docs/handover', /\.md$/);
const refRe = /`((?:docs|tools|src|test|dist)\/[^`\s]+?)`/g;
const futureRe = /未作成|予定|作る|作成する|これから|新設|できたら/;
let refCount = 0;
for (const f of handoverFiles) {
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (futureRe.test(line)) continue;
    for (const m of line.matchAll(refRe)) {
      let ref = m[1].replace(/[)（、。]+$/, '');
      if (/[<>*{}]/.test(ref) || ref.includes('YYYY') || ref.includes('xxxx')) continue;
      ref = ref.replace(/#.*$/, '').replace(/:\d+$/, '');
      refCount++;
      if (!fs.existsSync(ref)) add('ref-exists', 'medium', `${norm(f)}: 参照先が無い → ${ref}`);
    }
  }
}
info.push(`ref-exists: ${refCount} 件を確認`);

// 3. スクラッチ（リポジトリ外の絶対パス）
const absRe = /([A-Za-z]:\\{1,2}Users\\{1,2}[A-Za-z0-9._-]+\\{1,2}AppData|\/c\/Users\/[A-Za-z0-9._-]+\/AppData|\\{1,2}Temp\\{1,2}claude\\{1,2}|\/Temp\/claude\/)/;
const scanFiles = [...handoverFiles, ...walk('tools', /\.(m?js|cjs|json|md|html)$/)].filter((x) => norm(x) !== SELF);
for (const f of scanFiles) {
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((l, i) => {
    if (absRe.test(l)) add('no-scratch', 'high', `${norm(f)}:${i + 1}: リポジトリ外の絶対パス → ${l.trim().slice(0, 160)}`);
  });
}
info.push(`no-scratch: ${scanFiles.length} ファイルを確認`);

// 4. currentStepId
try {
  const status = JSON.parse(fs.readFileSync('docs/pmo/status.json', 'utf8'));
  const cur = status.meta && status.meta.currentStepId;
  const step = (status.steps || []).find((s) => s.id === cur);
  if (!cur) add('current-step', 'high', 'status.json の meta.currentStepId が無い');
  else if (!step) add('current-step', 'high', `currentStepId ${cur} が steps に無い`);
  else {
    if (step.status !== 'doing') add('current-step', 'medium', `currentStepId ${cur} の status が doing ではない（${step.status}）`);
    const readme = fs.existsSync('docs/handover/README.md') ? fs.readFileSync('docs/handover/README.md', 'utf8') : '';
    if (!readme.includes(cur)) add('current-step', 'medium', `README が現在のステップ ${cur}（${step.name}）に触れていない`);
    info.push(`current-step: ${cur}（${step.name}、${step.status}、${step.progress}%）`);
  }
} catch (e) { add('current-step', 'high', `status.json を読めない: ${e.message}`); }

// 5. ID の最新番号
let latest = [];
try {
  latest = JSON.parse(execSync('node tools/handover/id_latest.mjs --json', { encoding: 'utf8' }));
} catch (e) { add('id-latest', 'high', `id_latest.mjs に失敗: ${e.message}`); }
const latestById = Object.fromEntries(latest.map((r) => [r.id, r.latest]));
const idRe = /\b(P-LD|ADR|REQ|QR|PI|CK|TR|[DSTIL])-(\d+)\b/g;
for (const f of walk('docs/handover/agents', /\.md$/)) {
  if (path.basename(f) === 'TEMPLATE.md') continue;
  const line = fs.readFileSync(f, 'utf8').split(/\r?\n/).find((l) => l.includes('番号の最新値') && !l.startsWith('|'));
  if (!line) { add('id-latest', 'low', `${norm(f)}: 「番号の最新値」の行が無い（TEMPLATE §3）`); continue; }
  for (const m of line.matchAll(idRe)) {
    const id = m[1];
    if (['D', 'S', 'T', 'I'].includes(id) && m[2].length !== 3) continue;
    const actual = latestById[id];
    if (!actual || actual === '（なし）') continue;
    const claimed = Number(m[2]);
    const max = Number(actual.split('-').pop());
    if (claimed === max || claimed === max + 1) continue;
    if (claimed > max) add('id-latest', 'high', `${norm(f)}: ${m[0]} は正本の最大 ${actual} より大きい`);
    else add('id-latest', 'medium', `${norm(f)}: ${m[0]} は古い（正本の最大 ${actual}）`);
  }
}

const result = { ok: problems.filter((p) => p.severity !== 'low').length === 0, problems, info, latest };
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 1));
else {
  console.log(result.ok ? '引継書の機械チェック: OK' : '引継書の機械チェック: 問題あり');
  for (const i of info) console.log('  - ' + i);
  for (const p of problems) console.log(`  [${p.severity}] ${p.check}: ${p.message}`);
}
process.exit(result.ok ? 0 : 1);
