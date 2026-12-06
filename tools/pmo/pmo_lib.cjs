// PMO 共通ライブラリ: docs/pmo/status.json の読み書きと編集の補助（PMO 専用。製品コードではない）
// 使い方（更新スクリプトの例）:
//   const L = require('C:/dev/g_boxing/tools/pmo/pmo_lib.cjs');
//   const p = 'C:/dev/g_boxing/docs/pmo/status.json';
//   const s = L.load(p); const T = L.nowJst();
//   s.meta.updatedAt = T; L.step(s, 'P0-6').progress = 80; L.issue(s, 'I-034').action = '...';
//   L.addActivity(s, [{ at: T, actor: 'PMO', text: '...' }]); L.save(p, s);
// その後 `node tools/pmo/check_status.cjs` で検証し、issues.md を作り直す。
const fs = require('fs');

exports.load = p => JSON.parse(fs.readFileSync(p, 'utf8'));

// activity は 1 件 1 行、それ以外は 2 スペースのインデントで保存する（差分を読みやすくするため）
exports.save = (p, s) => {
  const act = s.activity;
  const body = JSON.stringify({ ...s, activity: '__ACT__' }, null, 2);
  const actTxt = '[\n' + act.map(a => '    ' + JSON.stringify(a).replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/","/g, '", "').replace(/":"/g, '": "')).join(',\n') + '\n  ]';
  fs.writeFileSync(p, body.replace('"__ACT__"', actTxt) + '\n', 'utf8');
};

// 現在時刻（JST、秒まで）。未来の時刻を書かないため、時刻は必ずこれか、ファイル・コミット・journal の実時刻を使う
exports.nowJst = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 19) + '+09:00';
};

exports.step = (s, id) => { const x = s.steps.find(t => t.id === id); if (!x) throw new Error('no step ' + id); return x; };
exports.issue = (s, id) => { const x = s.issues.find(t => t.id === id); if (!x) throw new Error('no issue ' + id); return x; };

// steps の並びを ID の配列で指定し、order を 1 から振り直す（全 ID を漏れなく渡すこと）
exports.reorder = (s, ids) => {
  if (ids.length !== s.steps.length || new Set(ids).size !== ids.length) throw new Error('reorder: 件数不一致 ' + ids.length + ' vs ' + s.steps.length);
  s.steps = ids.map((id, i) => { const x = exports.step(s, id); x.order = i + 1; return x; });
};

// 新しいステップ（order は後で reorder で振る）。session は既定で phase と同じ（P1-C は extra で「P1-C 前半／後半」を渡す）
exports.mkStep = (id, phase, phaseName, name, owner, extra = {}) => Object.assign({
  order: 0, id, phase, phaseName, session: phase, name, owner, status: 'todo', progress: 0, startedAt: '', doneAt: '', deliverable: '', note: ''
}, extra);

// activity を足して新しい順に並べ直し、30 件に切る（同時刻は渡した順を保つ）
exports.addActivity = (s, entries) => {
  s.activity = entries.concat(s.activity)
    .map((x, i) => [x, i])
    .sort((u, v) => Date.parse(v[0].at) - Date.parse(u[0].at) || u[1] - v[1])
    .map(u => u[0])
    .slice(0, 30);
};
