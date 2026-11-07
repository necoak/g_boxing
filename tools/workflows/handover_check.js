export const meta = {
  name: 'gboxing-handover-check',
  description: '引継書の検証（07 §3 終了時 4）: 機械チェック → 新しいメイン PM として README だけを読む（1 回目）→ 各エージェントとして docs/handover/** だけを読む（2 回目）。①見つからない ②迷った ③誤解した ④実行できない を報告させ、起動し直す Agent 呼び出し 6 件を書かせて正しい呼び出しと比べる。検証役が実際の状態と突き合わせ、横断の食い違いを見て、記録係が docs/test_reports に書く。前提: D-019〜D-022（体制）・D-024（凍結・正本）・D-048（セッションの区切り）・D-052（07 v1.0）',
  phases: [
    { title: 'Machine', detail: 'tools/handover/check_handover.mjs と id_latest.mjs を実行（git clean・参照先・スクラッチのパス・currentStepId・ID の最新番号）' },
    { title: 'README', detail: '1 回目: 新しいメイン PM が README だけを読み、再開手順と Agent 呼び出し 6 件を書く → 検証' },
    { title: 'Agents', detail: '2 回目: 各エージェントが自分の引継書（と docs/handover/**）だけを読み、再開の問いに答える → 検証' },
    { title: 'Cross', detail: '引継書どうし・README との食い違い' },
    { title: 'Report', detail: 'docs/test_reports/handover_check_<日付>.md に記録' },
  ],
}

// ---------------------------------------------------------------------------
// 起動の args（すべて省略可）
//   date:    レポートの日付（YYYY-MM-DD）。既定 '2026-11-07'（Date は使えないため args で渡す）
//   round:   回（直した後の再検証は 2 以降）。既定 1
//   workDir: 作業用フォルダ（リポジトリの外）。省略時は OS の一時フォルダの下に作るよう指示する（07 §3: 台本にスクラッチのパスを固定しない）
//   agents:  検証する常駐エージェント [{ name, role, model }]。既定は README §3 の 6 名
// ---------------------------------------------------------------------------
const A = (typeof args === 'object' && args) ? args : {}
const DATE = A.date || '2026-11-07'
const ROUND = A.round || 1
const WORK = A.workDir ? `${A.workDir}\\handover_check_r${ROUND}` : `OS の一時フォルダ（Windows なら %TEMP%）の下の g_boxing_handover_check_r${ROUND}`
const AGENTS = A.agents || [
  { name: 'sub-pm', role: 'サブPM', model: '' },
  { name: 'pmo', role: 'PMO', model: '' },
  { name: 'lead-qa', role: 'リードQA', model: '' },
  { name: 'tech-lead', role: 'テックリード', model: '' },
  { name: 'lead-designer', role: '企画オーナー', model: '' },
  { name: 'senior-pm', role: 'シニアPM', model: 'fable' },
]
const REPORT_PATH = ROUND === 1
  ? `docs/test_reports/handover_check_${DATE}.md`
  : `docs/test_reports/handover_check_${DATE}_r${ROUND}.md`

const COMMON = `あなたはプロジェクト「g_boxing」（C:\\dev\\g_boxing）の引継書の検証に参加しています。
- **リポジトリのファイルは編集しない。git commit・push もしない。SendMessage など他のエージェントへの連絡もしない。Agent ツールで実際にエージェントを起動しない。** 作業ファイルが要るときは ${WORK} に置く。
- 出力はすべて日本語。今日の日付: ${DATE}（第 ${ROUND} 回）。`

// 読み手の報告の分類（07 §3 終了時 4）
const KINDS = ['見つからない', '迷った', '誤解した', '実行できない']

const ISSUE_ITEMS = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: KINDS },
    where: { type: 'string' },
    problem: { type: 'string' },
    needed: { type: 'string' },
  },
  required: ['kind', 'where', 'problem', 'needed'],
}

const README_READ_SCHEMA = {
  type: 'object',
  properties: {
    situation: { type: 'string' },
    restartSteps: { type: 'array', items: { type: 'string' } },
    agentCalls: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          subagent_type: { type: 'string' },
          model: { type: 'string' },
          run_in_background: { type: 'boolean' },
          prompt: { type: 'string' },
        },
        required: ['name', 'subagent_type', 'model', 'run_in_background', 'prompt'],
      },
    },
    firstMessageToSubPm: { type: 'string' },
    waitingOnUser: { type: 'string' },
    issues: { type: 'array', items: ISSUE_ITEMS },
  },
  required: ['situation', 'restartSteps', 'agentCalls', 'firstMessageToSubPm', 'waitingOnUser', 'issues'],
}

const AGENT_READ_SCHEMA = {
  type: 'object',
  properties: {
    whoAmI: { type: 'string' },
    authority: { type: 'string' },
    escalate: { type: 'string' },
    forbidden: { type: 'string' },
    contacts: { type: 'string' },
    editableFiles: { type: 'string' },
    commitRule: { type: 'string' },
    procedures: { type: 'string' },
    currentState: { type: 'string' },
    waitingFor: { type: 'string' },
    waitedBy: { type: 'string' },
    latestIds: { type: 'string' },
    outsideRepo: { type: 'string' },
    firstActions: { type: 'array', items: { type: 'string' } },
    issues: { type: 'array', items: ISSUE_ITEMS },
  },
  required: ['whoAmI', 'authority', 'escalate', 'forbidden', 'contacts', 'editableFiles', 'commitRule', 'procedures', 'currentState', 'waitingFor', 'waitedBy', 'latestIds', 'outsideRepo', 'firstActions', 'issues'],
}

const CHECK_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          kind: { type: 'string', enum: ['抜け', '誤り', '古い', '食い違い', '曖昧'] },
          where: { type: 'string' },
          problem: { type: 'string' },
          evidence: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['id', 'severity', 'kind', 'where', 'problem', 'evidence', 'fix'],
      },
    },
    restartable: { type: 'boolean' },
    summary: { type: 'string' },
  },
  required: ['findings', 'restartable', 'summary'],
}

const MACHINE_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    problems: {
      type: 'array',
      items: {
        type: 'object',
        properties: { check: { type: 'string' }, severity: { type: 'string' }, message: { type: 'string' } },
        required: ['check', 'severity', 'message'],
      },
    },
    info: { type: 'array', items: { type: 'string' } },
    idTable: { type: 'string' },
  },
  required: ['ok', 'problems', 'info', 'idTable'],
}

const SEV_RANK = { high: 3, medium: 2, low: 1 }

const CHECK_RULES = `## 判定の基準
- high: このままでは再開できない、または禁止事項・権限を取り違えて事故になる（例: push してよいと読める、正本でないファイルを直す、コミットの担当が分からない、現在の工程を取り違える、起動の仕方を誤る）
- medium: 再開はできるが、迷う・遠回りする・古い情報で動く
- low: 表記の揺れ・細部
- restartable: high が 0 件なら true

## 突き合わせる先（実際に開いて確かめる。あなたはリポジトリのどのファイルを読んでもよい）
- CLAUDE.md、docs/05_process.md §4〜§6、docs/07_phase_plan.md、docs/handover/README.md
- docs/pmo/status.json（meta・doing のステップ・未完了の課題）、docs/pmo/pm_inbox.md（未決の PI）、docs/pmo/subpm_board.md
- docs/decision_log.md（最後の 30 行と ID 体系）、\`git log --oneline -20\`、\`git status --short\`、\`node tools/handover/id_latest.mjs\`
- 引継書が名前を挙げたファイル・手順・ツール（存在するか、書かれたとおりか）`

// 起動し直す Agent 呼び出しの機械的な比較（README §4 の約束: run_in_background、subagent_type general-purpose、名前、シニアPM だけ model fable、プロンプトに自分の引継書のパス）
function compareCalls(calls) {
  const out = []
  const list = Array.isArray(calls) ? calls : []
  for (const a of AGENTS) {
    const c = list.find(x => x && x.name === a.name)
    if (!c) { out.push({ name: a.name, severity: 'high', problem: '起動の呼び出しが書かれていない' }); continue }
    if (c.run_in_background !== true) out.push({ name: a.name, severity: 'medium', problem: `run_in_background が true ではない（${c.run_in_background}）` })
    if (!/general-purpose/.test(c.subagent_type || '')) out.push({ name: a.name, severity: 'medium', problem: `subagent_type が general-purpose ではない（${c.subagent_type}）` })
    const wantModel = a.model || ''
    const gotModel = (c.model || '').trim()
    if (wantModel && gotModel !== wantModel) out.push({ name: a.name, severity: 'high', problem: `model が ${wantModel} ではない（${gotModel || '指定なし'}）` })
    if (!wantModel && gotModel && !/既定|default|なし|^$/.test(gotModel)) out.push({ name: a.name, severity: 'low', problem: `model を指定している（${gotModel}）。既定でよい` })
    if (!(c.prompt || '').includes(`docs/handover/agents/${a.name}.md`)) out.push({ name: a.name, severity: 'high', problem: 'プロンプトに自分の引継書のパスが無い' })
  }
  const extra = list.filter(x => x && !AGENTS.some(a => a.name === x.name)).map(x => x.name)
  if (extra.length) out.push({ name: extra.join('・'), severity: 'medium', problem: '想定外の名前の呼び出しがある' })
  const order = list.map(x => x && x.name)
  if (order[0] !== 'sub-pm') out.push({ name: 'sub-pm', severity: 'low', problem: `起動順の先頭が sub-pm ではない（${order[0]}）` })
  return out
}

// ---------------------------------------------------------------------------
phase('Machine')
const machine = await agent(`${COMMON}

## あなたの立場
機械チェックの実行係。リポジトリのルート（C:\\dev\\g_boxing）で次の 2 つを実行し、結果をそのまま返す（判断や修正はしない）。
1. \`node tools/handover/check_handover.mjs --json\` → 出力の JSON の ok・problems・info をそのまま返す（終了コードが 1 でも出力は JSON）
2. \`node tools/handover/id_latest.mjs\` → 出力の Markdown の表を idTable にそのまま入れる

## 出力
schema どおりの JSON。`, { label: 'machine-check', phase: 'Machine', schema: MACHINE_SCHEMA })
log(`機械チェック: ${machine ? (machine.ok ? 'OK' : `問題 ${machine.problems.length} 件`) : '失敗'}`)

// ---------------------------------------------------------------------------
phase('README')
const readmeRead = await agent(`${COMMON}

## あなたの立場
あなたは **新しいセッションのメイン PM** です。前のセッションの会話の記憶はありません。ユーザーから「前回の続きを再開して」とだけ言われ、CLAUDE.md の冒頭の指示に従って \`docs/handover/README.md\` を開いたところです。

## 読んでよいもの
**\`docs/handover/\` の下のファイルだけ**（README.md と agents/*.md）。それ以外のファイル（CLAUDE.md・status.json・decision_log など）は、README が読めと言っていても**開かない**。開かずに済むか、開かないと何が分からないかを報告するのが目的。存在するかどうかだけは確かめてよい。

## やること
README の「再開手順」をたどったつもりで、次に答える。推測で埋めない。
- situation: いまの工程・判断待ち・次にやること（README から分かる範囲）
- restartSteps: 再開してから最初の 30 分でやることを順に
- agentCalls: **常駐エージェントを起動し直す Agent ツールの呼び出し 6 件**を、実際に送る引数のとおりに書く（name・subagent_type・model〔指定しないなら空文字〕・run_in_background・prompt）。実際には起動しない
- firstMessageToSubPm: 起動した後、サブPM に最初に送るメッセージ
- waitingOnUser: ユーザーに聞くこと・知らせること
- issues: README だけでは ①見つからない ②迷った ③誤解した（あとで誤りと分かったものも含む） ④実行できない（ツールや権限が無い等）箇所。where・problem・needed

## 出力
schema どおりの JSON。`, { label: 'reader:README', phase: 'README', schema: README_READ_SCHEMA })

const callDiffs = readmeRead ? compareCalls(readmeRead.agentCalls) : [{ name: '-', severity: 'high', problem: 'README の読み手の出力なし' }]
log(`README の読み手: 問題 ${readmeRead ? readmeRead.issues.length : '-'} 件、Agent 呼び出しの差 ${callDiffs.length} 件`)

const readmeCheck = readmeRead ? await agent(`${COMMON}

## あなたの立場
引継書の検証役。記憶の無い新しいメイン PM が \`docs/handover/README.md\` だけを読んで答えた内容を、**リポジトリの実際の状態**と突き合わせ、README の抜け・誤り・古い記述・食い違い・曖昧さを見つける。読み手の issues（①〜④）が README の不備によるものかも判定する。

${CHECK_RULES}

## 読み手の答え
${JSON.stringify(readmeRead, null, 1)}

## 起動の呼び出しの機械的な比較（README §4 の約束との差）
${JSON.stringify(callDiffs, null, 1)}

## 出力
schema どおりの JSON。findings の id は「README-01」から連番。`, { label: 'checker:README', phase: 'README', schema: CHECK_SCHEMA }) : null

// ---------------------------------------------------------------------------
phase('Agents')
const perAgent = await pipeline(
  AGENTS,
  (a) => agent(`${COMMON}

## あなたの立場
あなたは、このプロジェクトの **${a.role}（常駐、名前 ${a.name}）として、新しいセッションで再開するところ**です。前のセッションの会話の記憶はありません。次の指示だけを受け取りました:
> 「あなたはプロジェクト g_boxing（C:\\dev\\g_boxing）の ${a.role}（常駐、名前 ${a.name}）です。\`docs/handover/agents/${a.name}.md\` を読み、その指示に従って役割を再開してください。」

## 読んでよいもの
**\`docs/handover/\` の下のファイルだけ**（自分の引継書と README、ほかのエージェントの引継書）。それ以外のファイルは、引継書が読めと言っていても**開かない**（存在するかどうかだけは確かめてよい）。引継書だけで再開できるかを確かめるのが目的。

## やること
実際に作業を始める代わりに、下の問いに答える。引継書から分かることだけで答え、推測で埋めない。
- whoAmI / authority / escalate / forbidden: ロールとミッション、決めてよいこと、上に上げること、してはいけないこと
- contacts: 誰に何を送るか（宛先名）
- editableFiles / commitRule: 編集してよいファイル、コミットの扱い
- procedures: 自分が使う手順（同期・起動依頼・転記・更新など）を、手順として書けるか
- currentState / waitingFor / waitedBy: いまの状態、誰から何を待っているか、誰が自分の何を待っているか
- latestIds: 自分が振る番号の最新値と、次に振る番号
- outsideRepo: リポジトリの外に置いてあるもの（あれば）
- firstActions: 再開して最初にやること（順に 3〜6 個）
- issues: 引継書だけでは ①見つからない ②迷った ③誤解した ④実行できない 箇所（where・problem・needed）

## 出力
schema どおりの JSON。`, { label: `reader:${a.name}`, phase: 'Agents', schema: AGENT_READ_SCHEMA })
    .then(r => ({ a, read: r })),
  (x) => {
    if (!x.read) return { ...x, check: null }
    return agent(`${COMMON}

## あなたの立場
引継書の検証役。記憶の無い読み手が \`docs/handover/agents/${x.a.name}.md\`（${x.a.role}）と docs/handover/** だけを読んで答えた内容を、**リポジトリの実際の状態**と突き合わせ、引継書の抜け・誤り・古い記述・食い違い・曖昧さを見つける。読み手の issues（①〜④）が引継書の不備によるものかも判定する。latestIds は \`node tools/handover/id_latest.mjs\` の値と比べる。

${CHECK_RULES}

## 読み手の答え
${JSON.stringify(x.read, null, 1)}

## 出力
schema どおりの JSON。findings の id は「${x.a.name}-01」から連番。`, { label: `checker:${x.a.name}`, phase: 'Agents', schema: CHECK_SCHEMA })
      .then(c => ({ ...x, check: c }))
  },
)
const rows = perAgent.filter(Boolean)

// ---------------------------------------------------------------------------
phase('Cross')
const cross = await agent(`${COMMON}

## あなたの立場
引継書どうしの食い違いを探す検証役。docs/handover/README.md と docs/handover/agents/*.md をすべて読み、CLAUDE.md・docs/05_process.md §6・docs/07_phase_plan.md §3 とも照らして、**同じことについて違うことを書いていないか**を確かめる。

見る観点: 連絡経路（誰が誰に送るか）、権限と上げる条件、コミットの担当と範囲、ID の正本と最新番号、ダッシュボード同期の担当とタイミング、ワークフローの起動の流れ、現在の工程と次の一手、待ちの対応（A が B を待っていると書き、B が A に返すと書いているか＝「自分を待っている相手」の欄）、リポジトリの外に置いたもの。

## 出力
schema どおりの JSON（findings の id は「cross-01」から連番）。`, { label: 'cross-checker', phase: 'Cross', schema: CHECK_SCHEMA })

// ---------------------------------------------------------------------------
const findings = []
  .concat((machine ? machine.problems : []).map((p, i) => ({ id: `machine-${String(i + 1).padStart(2, '0')}`, severity: SEV_RANK[p.severity] ? p.severity : 'low', kind: '機械', where: p.check, problem: p.message, evidence: 'tools/handover/check_handover.mjs', fix: '', target: 'machine' })))
  .concat(callDiffs.map((d, i) => ({ id: `calls-${String(i + 1).padStart(2, '0')}`, severity: d.severity, kind: '起動の呼び出し', where: d.name, problem: d.problem, evidence: 'README §4 の約束との機械的な比較', fix: '', target: 'README' })))
  .concat((readmeCheck ? readmeCheck.findings : []).map(f => ({ ...f, target: 'README' })))
  .concat(rows.flatMap(r => (r.check ? r.check.findings : []).map(f => ({ ...f, target: r.a.name }))))
  .concat((cross ? cross.findings : []).map(f => ({ ...f, target: 'cross' })))
const count = (s) => findings.filter(f => f.severity === s).length
const readerIssues = [{ target: 'README', issues: readmeRead ? readmeRead.issues : [] }]
  .concat(rows.map(r => ({ target: r.a.name, issues: r.read ? r.read.issues : [] })))
const kindCount = Object.fromEntries(KINDS.map(k => [k, readerIssues.reduce((n, x) => n + x.issues.filter(i => i.kind === k).length, 0)]))
const summary = {
  round: ROUND,
  machineOk: machine ? machine.ok : null,
  findings: { high: count('high'), medium: count('medium'), low: count('low') },
  readerIssues: kindCount,
  notRestartable: [readmeCheck && !readmeCheck.restartable ? 'README' : null].concat(rows.filter(r => r.check && !r.check.restartable).map(r => r.a.name)).filter(Boolean),
  failed: [machine ? null : 'machine', readmeRead ? null : 'reader:README'].concat(rows.filter(r => !r.read).map(r => `reader:${r.a.name}`)).concat(rows.filter(r => r.read && !r.check).map(r => `checker:${r.a.name}`)).filter(Boolean),
}
log(`指摘: high ${summary.findings.high} / medium ${summary.findings.medium} / low ${summary.findings.low}。読み手の報告: ${JSON.stringify(kindCount)}。再開できない: ${summary.notRestartable.join('・') || 'なし'}`)

phase('Report')
const report = await agent(`${COMMON}

## あなたの立場
記録係。以下の結果（JSON）を **${REPORT_PATH}** に Markdown で書く（Write ツールで新規作成。このファイルだけは書いてよい）。内容の判断や指摘の追加はしない。

## 書く内容
1. 見出し「引継書の検証 第 ${ROUND} 回 — ${DATE}」、対象（README と agents/*.md の各ファイルの冒頭の「バージョン」行を読んで書く）、手順（機械チェック → README だけで再開（1 回目）→ 各エージェントが docs/handover/** だけで再開（2 回目）→ 突き合わせ → 横断）
2. 集計: 指摘の件数（high・medium・low）、読み手の報告の分類（①見つからない ②迷った ③誤解した ④実行できない）の件数、再開できないと判定されたもの、失敗したエージェント
3. 機械チェックの結果（問題の一覧と、ID の最新番号の表 idTable をそのまま）
4. 起動の呼び出し: 読み手が書いた 6 件の表（name・subagent_type・model・run_in_background・プロンプトの要約）と、約束との差
5. 引継書ごとの表: 再開できるか、要約、指摘（id・重大度・種類・箇所・問題・根拠・直し方）
6. 横断の指摘
7. 付録: 各読み手の issues（①〜④）と firstActions
8. 末尾に「次の手順」: high を各引継書の持ち主が直し、同じ台本の round 2 で high が 0 になるまで繰り返す、と事実だけを書く

## 結果（JSON）
${JSON.stringify({
  summary,
  idTable: machine ? machine.idTable : '',
  machineInfo: machine ? machine.info : [],
  agentCalls: readmeRead ? readmeRead.agentCalls : [],
  readme: readmeRead ? { situation: readmeRead.situation, restartSteps: readmeRead.restartSteps, firstMessageToSubPm: readmeRead.firstMessageToSubPm, waitingOnUser: readmeRead.waitingOnUser } : null,
  readmeRestartable: readmeCheck ? readmeCheck.restartable : null,
  perAgent: rows.map(r => ({ name: r.a.name, restartable: r.check ? r.check.restartable : null, summary: r.check ? r.check.summary : '', firstActions: r.read ? r.read.firstActions : [] })),
  readerIssues,
  findings,
}, null, 1)}

最終回答: 書いたファイルのパスと、high の id 一覧を 1〜3 行で。`, { label: 'reporter', phase: 'Report' })

return {
  summary,
  reportPath: REPORT_PATH,
  reporter: report,
  high: findings.filter(f => f.severity === 'high').map(f => ({ id: f.id, target: f.target, where: f.where, problem: f.problem, fix: f.fix })),
  callDiffs,
}
