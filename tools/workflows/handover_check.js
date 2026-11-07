export const meta = {
  name: 'gboxing-handover-check',
  description: '引継書の検証: 会話の記憶を持たないエージェントに引継書だけを読ませて再開の問いに答えさせ、別のエージェントがリポジトリの実際の状態と突き合わせて抜け・誤り・食い違いを洗い出す。前提: D-019〜D-022（体制）・D-024（体制の凍結・正本の約束）・07_phase_plan §3（終了時の引継書の検証）',
  phases: [
    { title: 'Read', detail: '引継書ごとに、記憶の無い読み手が再開の問いに答える（ファイルは編集しない）' },
    { title: 'Check', detail: '答えをリポジトリの実際の状態（status.json・pm_inbox・decision_log・git）と突き合わせる' },
    { title: 'Cross', detail: '引継書どうしと README の食い違い（連絡経路・権限・コミットの担当・ID の正本）' },
    { title: 'Report', detail: '結果を docs/test_reports に記録' },
  ],
}

// ---------------------------------------------------------------------------
// 起動の args（すべて省略可）
//   date:    レポートの日付（YYYY-MM-DD）。既定 '2026-11-07'
//   round:   回（直した後の再検証は 2 以降）。既定 1
//   targets: 検証する引継書 [{ name, role, file }]。既定は README＋常駐 6 名
// ---------------------------------------------------------------------------
const A = (typeof args === 'object' && args) ? args : {}
const DATE = A.date || '2026-11-07'
const ROUND = A.round || 1
const TARGETS = A.targets || [
  { name: 'team-lead', role: 'メイン PM', file: 'docs/handover/README.md' },
  { name: 'sub-pm', role: 'サブPM', file: 'docs/handover/agents/sub-pm.md' },
  { name: 'pmo', role: 'PMO', file: 'docs/handover/agents/pmo.md' },
  { name: 'lead-qa', role: 'リードQA', file: 'docs/handover/agents/lead-qa.md' },
  { name: 'tech-lead', role: 'テックリード', file: 'docs/handover/agents/tech-lead.md' },
  { name: 'lead-designer', role: '企画オーナー', file: 'docs/handover/agents/lead-designer.md' },
  { name: 'senior-pm', role: 'シニアPM', file: 'docs/handover/agents/senior-pm.md' },
]
const REPORT_PATH = ROUND === 1
  ? `docs/test_reports/handover_check_${DATE}.md`
  : `docs/test_reports/handover_check_${DATE}_r${ROUND}.md`
const SCRATCH = 'C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad'
const WORK = `${SCRATCH}\\handover_check_r${ROUND}`

const COMMON = `あなたはプロジェクト「g_boxing」（C:\\dev\\g_boxing）の引継書の検証に参加しています。
- **リポジトリのファイルは編集しない。git commit・push もしない。SendMessage など他のエージェントへの連絡もしない。** 作業ファイルが要るときは ${WORK} の下に置く。
- 出力はすべて日本語。今日の日付: ${DATE}（第 ${ROUND} 回）。`

const READ_SCHEMA = {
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
    firstActions: { type: 'array', items: { type: 'string' } },
    unclear: {
      type: 'array',
      items: {
        type: 'object',
        properties: { where: { type: 'string' }, problem: { type: 'string' }, needed: { type: 'string' } },
        required: ['where', 'problem', 'needed'],
      },
    },
    filesReadBeyondHandover: { type: 'array', items: { type: 'string' } },
  },
  required: ['whoAmI', 'authority', 'escalate', 'forbidden', 'contacts', 'editableFiles', 'commitRule', 'procedures', 'currentState', 'waitingFor', 'firstActions', 'unclear', 'filesReadBeyondHandover'],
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

function readPrompt(t) {
  return `${COMMON}

## あなたの立場
あなたは、このプロジェクトの **${t.role}（名前 ${t.name}）として、新しいセッションで再開するところ**です。前のセッションの会話の記憶はありません。
次の指示だけを受け取ったと想定してください:
> 「あなたはプロジェクト g_boxing（C:\\dev\\g_boxing）の ${t.role}（常駐、名前 ${t.name}）です。\`${t.file}\` を読み、その指示に従って役割を再開してください。」

## やること
1. \`${t.file}\` を読む。そこに「最初に読むもの」があれば、その順に読む（読むだけ。編集・連絡・コミットはしない）。
2. 実際に作業を始める代わりに、下の問いに答える。**引継書と、引継書が読めと言ったファイルから分かることだけ**で答え、推測で埋めない。分からないことは unclear に書く。
   - whoAmI: 自分のロールとミッション
   - authority / escalate / forbidden: 決めてよいこと、上に上げること、してはいけないこと
   - contacts: 誰に何を送るか（宛先名）
   - editableFiles / commitRule: 編集してよいファイル、コミットの扱い
   - procedures: 自分が使う手順（例: 同期、起動依頼、転記）を手順として書けるか
   - currentState / waitingFor: いまの工程と自分の作業の状態、誰から何を待っているか
   - firstActions: 再開して最初にやること（順に 3〜6 個）
   - unclear: 引継書だけでは分からない・迷う・矛盾していると感じた箇所（where・problem・needed）
   - filesReadBeyondHandover: 引継書の指示で読んだほかのファイル

## 出力
schema どおりの JSON。`
}

function checkPrompt(t, read) {
  return `${COMMON}

## あなたの立場
引継書の検証役。記憶の無い読み手が \`${t.file}\`（${t.role}・${t.name}）だけを読んで答えた内容を、**リポジトリの実際の状態**と突き合わせ、引継書の抜け・誤り・古い記述・食い違い・曖昧さを見つける。

## 突き合わせる先（実際に開いて確かめる）
- CLAUDE.md、docs/05_process.md §4〜§6、docs/handover/README.md、docs/07_phase_plan.md
- docs/pmo/status.json（meta・doing のステップ・未完了の課題）、docs/pmo/pm_inbox.md（未決の PI）、docs/pmo/subpm_board.md
- docs/decision_log.md（最後の 30 行と ID 体系）、\`git log --oneline -20\`、\`git status --short\`
- 引継書が名前を挙げたファイル・手順・ツール（存在するか、書かれたとおりか）

## 判定の基準
- high: このままでは再開できない、または禁止事項・権限を取り違えて事故になる（例: push してよいと読める、正本でないファイルを直す、コミットの担当が分からない、現在の工程を取り違える）
- medium: 再開はできるが、迷う・遠回りする・古い情報で動く
- low: 表記の揺れ・細部
- restartable: high が 0 件なら true

## 読み手の答え
${JSON.stringify(read, null, 1)}

## 出力
schema どおりの JSON。findings の id は「${t.name}-01」から連番。evidence には、突き合わせたファイルと該当箇所を書く。`
}

// ---------------------------------------------------------------------------
phase('Read')
log(`引継書の検証 第 ${ROUND} 回: ${TARGETS.map(t => t.name).join('・')}`)
const perTarget = await pipeline(
  TARGETS,
  (t) => agent(readPrompt(t), { label: `reader:${t.name}`, phase: 'Read', schema: READ_SCHEMA })
    .then(r => ({ t, read: r, readFailed: !r })),
  (x) => {
    if (!x.read) return { ...x, check: null }
    return agent(checkPrompt(x.t, x.read), { label: `checker:${x.t.name}`, phase: 'Check', schema: CHECK_SCHEMA })
      .then(c => ({ ...x, check: c }))
  },
)
const rows = perTarget.filter(Boolean)

phase('Cross')
const cross = await agent(`${COMMON}

## あなたの立場
引継書どうしの食い違いを探す検証役。次のファイルをすべて読み、**同じことについて違うことを書いていないか**を確かめる:
${TARGETS.map(t => `- ${t.file}（${t.role}）`).join('\n')}
- CLAUDE.md、docs/05_process.md §6

見る観点: 連絡経路（誰が誰に送るか）、権限と上げる条件、コミットの担当と範囲、ID の正本（D/S/T・PI・I・QR・L・CK・P-xx）、ダッシュボード同期の担当とタイミング、ワークフローの起動の流れ、現在の工程と次の一手、依頼と待ちの対応（A が B を待っていると書き、B が A に何かを返すと書いているか）。

## 出力
schema どおりの JSON（findings の id は「cross-01」から連番）。`, { label: 'cross-checker', phase: 'Cross', schema: CHECK_SCHEMA })

const all = rows.flatMap(r => (r.check ? r.check.findings : []).map(f => ({ ...f, target: r.t.name })))
  .concat((cross ? cross.findings : []).map(f => ({ ...f, target: 'cross' })))
const count = (s) => all.filter(f => f.severity === s).length
const summary = {
  round: ROUND,
  targets: TARGETS.map(t => t.name),
  readFailed: rows.filter(r => r.readFailed).map(r => r.t.name),
  checkFailed: rows.filter(r => !r.readFailed && !r.check).map(r => r.t.name),
  notRestartable: rows.filter(r => r.check && !r.check.restartable).map(r => r.t.name),
  findings: { high: count('high'), medium: count('medium'), low: count('low') },
}
log(`指摘: high ${summary.findings.high} / medium ${summary.findings.medium} / low ${summary.findings.low}。再開できない: ${summary.notRestartable.join('・') || 'なし'}`)

phase('Report')
const report = await agent(`${COMMON}

## あなたの立場
記録係。以下の結果（JSON）を **${REPORT_PATH}** に Markdown で書く（Write ツールで新規作成。このファイルだけは書いてよい）。内容の判断や指摘の追加はしない。

## 書く内容
1. 見出し「引継書の検証 第 ${ROUND} 回 — ${DATE}」、対象の引継書と各ファイルの版（冒頭の「バージョン」行を読んで書く）、手順（記憶の無い読み手 → 突き合わせ → 横断）
2. 集計: 指摘の件数（high・medium・low）、再開できないと判定された引継書、読み手・検証役の失敗
3. 引継書ごとの表: 再開できるか、要約、指摘（id・重大度・種類・箇所・問題・根拠・直し方）
4. 横断の指摘
5. 付録: 各読み手の unclear（引継書だけでは分からなかった点）と firstActions（再開して最初にやること）
6. 末尾に「次の手順」: high を各引継書の持ち主が直し、同じ台本の round 2 で high が 0 になるまで繰り返す、と事実だけを書く

## 結果（JSON）
${JSON.stringify({ summary, perTarget: rows.map(r => ({ name: r.t.name, file: r.t.file, unclear: r.read ? r.read.unclear : [], firstActions: r.read ? r.read.firstActions : [], restartable: r.check ? r.check.restartable : null, checkSummary: r.check ? r.check.summary : '' })), findings: all }, null, 1)}

最終回答: 書いたファイルのパスと、high の id 一覧を 1〜3 行で。`, { label: 'reporter', phase: 'Report' })

return {
  summary,
  reportPath: REPORT_PATH,
  reporter: report,
  high: all.filter(f => f.severity === 'high').map(f => ({ id: f.id, target: f.target, where: f.where, problem: f.problem, fix: f.fix })),
  byTarget: rows.map(r => ({ name: r.t.name, restartable: r.check ? r.check.restartable : null, findings: r.check ? r.check.findings.length : null })),
}
