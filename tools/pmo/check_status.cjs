// PMO: docs/pmo/status.json の検証（スキーマ v1＋運用ルール）と、docs/pmo/issues.md の生成
// 使い方: リポジトリのルートで `node tools/pmo/check_status.cjs`（別の場所からは `node <このファイル> <repoRoot>`）
// NG ならエラー一覧を出して終了コード 1。OK なら集計を出し、issues.md を status.json から作り直す（issues.md は手で編集しない）。
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || process.cwd();
const p = path.join(root, 'docs/pmo/status.json');
const raw = fs.readFileSync(p, 'utf8');
if (raw.charCodeAt(0) === 0xfeff) throw new Error('BOM あり');
const s = JSON.parse(raw);
const errs = [];
const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/;
const chk = (c, m) => { if (!c) errs.push(m); };
const nowMs = Date.now();

chk(s.schema === 1, 'schema');
for (const k of ['project', 'updatedAt', 'updatedBy', 'currentStepId', 'headline', 'nextAction', 'waitingOnUser']) chk(typeof s.meta[k] === 'string' && s.meta[k] !== '', 'meta.' + k);
chk(iso.test(s.meta.updatedAt), 'meta.updatedAt 形式');
chk(Date.parse(s.meta.updatedAt) <= nowMs + 60 * 1000, 'meta.updatedAt が未来の時刻');

const ids = new Set();
let prev = 0;
const stepKeys = ['order', 'id', 'phase', 'phaseName', 'session', 'name', 'owner', 'status', 'progress', 'startedAt', 'doneAt', 'deliverable', 'note'];
// フェーズ（＝セッション）は 07_phase_plan v1.0（D-052）。session は phase と同じか、P1-C の「前半」「後半」
const PHASES = ['P0', 'P1-A', 'P1-B', 'P1-C', 'P2', 'P3', 'R'];
for (const st of s.steps) {
  for (const k of stepKeys) chk(k in st, `step ${st.id} に ${k} がない`);
  chk(Object.keys(st).length === stepKeys.length, `step ${st.id} に余計なキー`);
  chk(!ids.has(st.id), 'step id 重複 ' + st.id); ids.add(st.id);
  chk(st.order > prev, 'order 昇順でない ' + st.id); prev = st.order;
  chk(PHASES.includes(st.phase), 'phase ' + st.id);
  chk(typeof st.session === 'string' && st.session.startsWith(st.phase), 'session が phase で始まらない ' + st.id);
  chk(['todo', 'doing', 'done', 'blocked', 'skipped'].includes(st.status), 'status ' + st.id);
  chk(Number.isInteger(st.progress) && st.progress >= 0 && st.progress <= 100, 'progress ' + st.id);
  if (st.status === 'done') chk(st.progress === 100 && iso.test(st.doneAt) && iso.test(st.startedAt), 'done の整合 ' + st.id);
  if (st.status === 'todo') chk(st.progress === 0 && st.startedAt === '' && st.doneAt === '', 'todo の整合 ' + st.id);
  if (st.status === 'doing') chk(iso.test(st.startedAt) && st.doneAt === '', 'doing の整合 ' + st.id);
}
const doing = s.steps.filter(x => x.status === 'doing');
chk(doing.length >= 1, 'doing が 0 件');
if (doing.length > 2) console.warn('注意: doing が ' + doing.length + ' 件（原則 1〜2 件）: ' + doing.map(x => x.id).join(', '));
chk(ids.has(s.meta.currentStepId), 'currentStepId が steps にない');
chk(doing.some(x => x.id === s.meta.currentStepId), 'currentStepId が doing でない');

const iids = new Set();
const issueKeys = ['id', 'kind', 'severity', 'status', 'title', 'owner', 'stepId', 'raisedAt', 'action'];
for (const it of s.issues) {
  for (const k of issueKeys) chk(typeof it[k] === 'string' && it[k] !== '', `issue ${it.id} の ${k}`);
  chk(Object.keys(it).length === issueKeys.length, `issue ${it.id} に余計なキー`);
  chk(!iids.has(it.id), 'issue id 重複 ' + it.id); iids.add(it.id);
  chk(/^I-\d{3}$/.test(it.id), 'issue id 形式 ' + it.id);
  chk(['課題', 'リスク', '要確認', 'バグ'].includes(it.kind), 'kind ' + it.id);
  chk(['high', 'medium', 'low'].includes(it.severity), 'severity ' + it.id);
  chk(['open', 'doing', 'done', 'hold'].includes(it.status), 'issue status ' + it.id);
  chk(ids.has(it.stepId), 'issue stepId ' + it.id);
  chk(iso.test(it.raisedAt), 'raisedAt ' + it.id);
}
for (const g of s.gates) {
  chk(ids.has(g.stepId), 'gate stepId ' + g.id);
  chk(['pending', 'running', 'passed', 'failed'].includes(g.status), 'gate status ' + g.id);
  for (const k of ['high', 'medium', 'low']) chk(g[k] === '' || Number.isInteger(g[k]), `gate ${g.id}.${k}`);
  chk(typeof g.report === 'string', 'gate report ' + g.id);
}
chk(s.activity.length <= 30, 'activity 30 件超');
for (let i = 0; i < s.activity.length; i++) {
  const a = s.activity[i];
  chk(iso.test(a.at) && a.actor && a.text, 'activity 形式 ' + i);
  chk(Date.parse(a.at) <= nowMs + 60 * 1000, 'activity が未来の時刻 ' + i);
  if (i > 0) chk(Date.parse(s.activity[i - 1].at) >= Date.parse(a.at), 'activity が新しい順でない ' + i);
}

// D-024: action 欄は次の一手だけ（長いものは警告）
for (const it of s.issues) if ([...it.action].length > 120) console.warn('注意: action が長い（D-024 は次の一手だけ）: ' + it.id + ' ' + [...it.action].length + '字');
if (errs.length) { console.error('NG\n' + errs.join('\n')); process.exit(1); }

// 集計（全体進捗 = 全ステップの progress の単純平均。ステップを足すと値は下がる）
const done = s.steps.filter(x => x.status === 'done').length;
const overall = s.steps.reduce((a, x) => a + x.progress, 0) / s.steps.length;
const byPhase = [...new Set(s.steps.map(x => x.phase))].map(ph => {
  const xs = s.steps.filter(x => x.phase === ph);
  return xs.length ? `${ph}=${(xs.reduce((a, x) => a + x.progress, 0) / xs.length).toFixed(1)}%` : '';
}).filter(Boolean).join(' ');
const unresolved = s.issues.filter(x => x.status !== 'done');
const cnt = st => ['high', 'medium', 'low'].map(sv => unresolved.filter(x => (st ? x.status === st : true) && x.severity === sv).length);
console.log('OK steps=%d done=%d overall=%s%% %s', s.steps.length, done, overall.toFixed(1), byPhase);
console.log('未完了(open+doing+hold) H/M/L =', cnt(null).join('/'), ' open のみ =', cnt('open').join('/'), ' doing =', cnt('doing').join('/'), ' hold =', cnt('hold').join('/'));
console.log('high:', unresolved.filter(x => x.severity === 'high').map(x => x.id).join(', ') || 'なし');

// issues.md 生成
const esc = t => String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const hhmm = t => t.slice(5, 10).replace('-', '/') + ' ' + t.slice(11, 16);
const stName = Object.fromEntries(s.steps.map(x => [x.id, x.name]));
const sevOrder = { high: 0, medium: 1, low: 2 };
const stOrder = { open: 0, doing: 1, hold: 2, done: 3 };
const lines = [];
lines.push('# 課題管理表（PMO）');
lines.push('');
lines.push(`最終更新: ${s.meta.updatedAt.replace('T', ' ').slice(0, 16)}（PMO）　※ \`docs/pmo/status.json\` の issues から生成した写し（正本は status.json。D-024）。ID は固定で、閉じた課題も削除しない。対応欄は次の一手だけを書く。`);
lines.push('');
lines.push('品質リスク（QR-xxx）の正本はリードQA の `docs/qa/risk_register.md`。high の品質リスクは必ず本表の課題に連携し、件名に QR ID を書く（登録簿側にも I-xxx を書く）。medium でも対応する課題があれば件名に併記する。');
lines.push('');
lines.push('## 集計');
lines.push('');
lines.push('| 状態 | high | medium | low | 計 |');
lines.push('|---|---|---|---|---|');
for (const st of ['open', 'doing', 'hold', 'done']) {
  const c = ['high', 'medium', 'low'].map(sv => s.issues.filter(x => x.status === st && x.severity === sv).length);
  lines.push(`| ${st} | ${c.join(' | ')} | ${c.reduce((a, b) => a + b, 0)} |`);
}
lines.push('');
lines.push('凡例: 種別＝課題／リスク／要確認／バグ、重大度＝high／medium／low、状態＝open（未着手）／doing（対応中）／hold（保留・後で判断）／done（完了）');
lines.push('');
lines.push('## 一覧（ID 順）');
lines.push('');
lines.push('| ID | 種別 | 重大度 | 状態 | 件名 | 担当 | ステップ | 起票 | 対応（次の一手） |');
lines.push('|---|---|---|---|---|---|---|---|---|');
for (const it of s.issues) {
  lines.push(`| ${it.id} | ${it.kind} | ${it.severity} | ${it.status} | ${esc(it.title)} | ${esc(it.owner)} | ${it.stepId} ${esc(stName[it.stepId])} | ${hhmm(it.raisedAt)} | ${esc(it.action)} |`);
}
lines.push('');
lines.push('## 未完了を重大度順に');
lines.push('');
const sorted = unresolved.slice().sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity] || stOrder[a.status] - stOrder[b.status] || a.id.localeCompare(b.id));
for (const it of sorted) lines.push(`- **${it.id}**（${it.severity}／${it.status}／${it.owner}）${it.title}`);
lines.push('');
fs.writeFileSync(path.join(root, 'docs/pmo/issues.md'), lines.join('\n'), 'utf8');
console.log('issues.md written:', lines.length, 'lines');
