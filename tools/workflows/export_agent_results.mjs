// ワークフローの各エージェントの最終回答を、リポジトリの Markdown に書き出す（07 §3「次のセッションが要るものはリポジトリの外に置かない」）。
// 使い方: node tools/workflows/export_agent_results.mjs <ワークフローの記録のフォルダ> <出力フォルダ> [ラベルの前方一致 ...]
//   例: node tools/workflows/export_agent_results.mjs "C:/Users/<you>/.claude/projects/<proj>/<session>/subagents/workflows/wf_xxx" docs/pm/archive/wf_xxx designer- judge: critic:
// 記録のフォルダには agent-<id>.jsonl（会話の記録）と agent-<id>.meta.json（description＝ラベル、workflowPhase）がある。
// 最終回答は、最後の StructuredOutput ツールの入力（schema 付きのエージェント）か、最後の assistant のテキスト。
import fs from 'node:fs';
import path from 'node:path';

const [dir, outDir, ...prefixes] = process.argv.slice(2);
if (!dir || !outDir) {
  console.error('usage: export_agent_results.mjs <workflowDir> <outDir> [labelPrefix ...]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const metas = fs.readdirSync(dir).filter((f) => /^agent-.*\.meta\.json$/.test(f));
const written = [];
const entries = [];
for (const mf of metas.sort()) {
  const id = mf.replace(/\.meta\.json$/, '');
  const meta = JSON.parse(fs.readFileSync(path.join(dir, mf), 'utf8'));
  const label = meta.description || id;
  if (prefixes.length && !prefixes.some((p) => label.startsWith(p))) continue;
  const lines = fs.readFileSync(path.join(dir, `${id}.jsonl`), 'utf8').split(/\r?\n/).filter(Boolean);
  let lastText = null;
  let lastStructured = null;
  let lastAt = '';
  for (const l of lines) {
    let o;
    try { o = JSON.parse(l); } catch { continue; }
    const msg = o.message;
    if (!msg || msg.role !== 'assistant' || !Array.isArray(msg.content)) continue;
    for (const c of msg.content) {
      if (c.type === 'tool_use' && c.name === 'StructuredOutput') { lastStructured = c.input; lastAt = o.timestamp || lastAt; }
      if (c.type === 'text' && c.text && c.text.trim()) { lastText = c.text; lastAt = o.timestamp || lastAt; }
    }
  }
  const safe = label.replace(/[^A-Za-z0-9_-]+/g, '_');
  entries.push({ id, meta, label, safe, lastText, lastStructured, lastAt });
}
// 同じラベルのエージェントが複数いるとき（利用上限などで再開したワークフロー）は、最終回答の時刻が最も新しいものを <ラベル>.md に、
// それより前のものを <ラベル>__attempt<n>_<id>.md に書く（2026-12-05、wf_965e2c9d-a37 で古い試みが新しい試みを上書きしたため）
const groups = new Map();
for (const e of entries) { if (!groups.has(e.safe)) groups.set(e.safe, []); groups.get(e.safe).push(e); }
for (const [, list] of groups) {
  list.sort((x, y) => (x.lastAt < y.lastAt ? -1 : x.lastAt > y.lastAt ? 1 : 0));
  list.forEach((e, i) => { e.file = path.join(outDir, i === list.length - 1 ? `${e.safe}.md` : `${e.safe}__attempt${i + 1}_${e.id}.md`); e.attempts = list.length; });
}
for (const { id, meta, label, lastText, lastStructured, lastAt, file, attempts } of entries) {
  const head = [
    `# ${label}（ワークフローのエージェントの最終回答）`,
    '',
    `- 記録: ${path.basename(dir)} / ${id}`,
    `- フェーズ: ${meta.workflowPhase || ''}`,
    `- 最終回答の時刻（記録の timestamp、UTC）: ${lastAt}`,
    `- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）`,
    ...(attempts > 1 ? [`- 同じラベルの試み: ${attempts} 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）`] : []),
    '',
  ];
  let body;
  if (lastStructured) {
    body = ['## 構造化された回答（StructuredOutput）', '', '```json', JSON.stringify(lastStructured, null, 2), '```', ''];
    if (lastText) body.push('## 最後のテキスト', '', lastText, '');
  } else if (lastText) {
    body = ['## 最終回答', '', lastText, ''];
  } else {
    body = ['（最終回答が見つからなかった）', ''];
  }
  fs.writeFileSync(file, head.concat(body).join('\n'));
  written.push({ label, file, structured: !!lastStructured, chars: (lastText || '').length });
}
console.log(JSON.stringify(written, null, 1));
