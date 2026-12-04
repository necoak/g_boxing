export const meta = {
  name: 'gboxing-impl-task',
  description: '実装タスク 1 件（P1 以降）: 開発者 1 名がタスク仕様どおりに実装して npm run check を緑にする → 観点の違うレビュアー 5 名が壊しにいく → レビュアーごとに反証役 1 名が指摘を確かめる（原因が仕様の穴のものは specIssues としてテックリードへ）→ 開発者が確定した指摘を直す → 確認役が直りと完了の申告（guidelines §7.5）をまとめる。最大 14 エージェント（D-054: 15 以内）。コミットはしない（D-064: テックリードのレビューの OK と区切りの連絡の後にサブPM）。同じ作業ツリーで 2 つ同時に回さない（P1-A_tasks §2。並行は repoDir に worktree を渡す）。前提: D-021（ワークフロー統制はサブPM、起動はメイン PM）・D-054（エージェント数）・D-064（コミットの担当）・T-019（dist は追跡しない）・T-020（devDependencies の版）・T-022（P1-A のタスク分割）・T-025（実装は開発者のエージェント）・05 §4（DoR・DoD）・guidelines §7.5・§9・§10',
  phases: [
    { title: 'Implement', detail: '開発者 1 名がタスク仕様の範囲を実装し、npm run check を緑にする（赤なら 1 回だけ直させる）' },
    { title: 'Review', detail: '観点の違うレビュアー 5 名（受け入れ基準・壊し試験・セキュリティ・決定性と移植性・仕様と規約）が、作業用フォルダのコピーで壊しにいく' },
    { title: 'Verify', detail: 'レビュアーごとに反証役 1 名が、指摘を再現して確かめる（再現できなければ落とす。原因が仕様の穴なら specIssues としてテックリードへ）' },
    { title: 'Fix', detail: '開発者が確定した指摘（high・medium は必ず）を直し、npm run check を緑にする' },
    { title: 'Confirm', detail: '確認役が直りを確かめ、完了の申告（guidelines §7.5）と未解決をまとめる' },
  ],
}

// ---------------------------------------------------------------------------
// 起動の args
//   task:         タスク ID（必須。例 'T1a'）
//   taskName:     タスクの名前（例 '開発の道具（ビルド・検査・テストの基盤）'）
//   spec:         タスク仕様の場所（必須。例 'docs/tech/tasks/T1_spec.md の §0 と §1'）。仕様の中身は台本に写さず、ここを読ませる
//   specVersion:  DoR を通った仕様の版とコミット（例 'v1.0（abc1234）'）。レビューの物差しにする
//   allowedPaths: 開発者が作る・直してよいパス（必須。例 ['package.json', 'src/', 'test/', 'tools/build.mjs', ...]）
//   notes:        DoR で決まった補足（文字列。例 lint の対象の範囲、AC の確かめ方の読み替え）
//   date:         今日の日付（YYYY-MM-DD。Date は使えないため args で渡す）
//   workDir:      作業用フォルダ（リポジトリの外。そのセッションのスクラッチ）。07 §3: 台本にスクラッチのパスを固定しない
//   lenses:       レビューの観点のキーの配列（省略時は 5 つ全部）。再実行で一部だけにするとき
//   e2eLens:      E2E を回してよい観点のキー（既定 'AC'）。ポートと test-results がぶつかるので 1 名だけにする
//   lensNotes:    観点ごとの補足（テックリードが仕様から足す。例 { SPEC: '02 §3〜§4 の式と一致', DET: '乱数の引き順・1 tick で引く回数・ゴールデン値' }）
//   checkNoE2E:   E2E を除いた check のコマンド（既定 'npm run check -- --skip=e2e'。AC-T1a-13）。E2E を回さない観点と反証役が使う
//   repoDir:      作業ツリー（既定 'C:\\dev\\g_boxing'）。並行で回すときは、サブPM が作った git worktree を渡す
//   portBase:     サーバーと E2E のポートの基準（既定 5200）。観点ごとに +10 ずつずらして E2E_PORT に渡す
// ---------------------------------------------------------------------------
const A = (typeof args === 'object' && args) ? args : {}
const TASK = A.task || '(task 未指定)'
const TASK_NAME = A.taskName || ''
const SPEC = A.spec || '(spec 未指定)'
const SPEC_VERSION = A.specVersion || '(版の指定なし。リポジトリの HEAD の版)'
const ALLOWED = Array.isArray(A.allowedPaths) ? A.allowedPaths : []
const NOTES = A.notes || 'なし'
const DATE = A.date || '(日付の指定なし)'
const WORK = A.workDir ? `${A.workDir}\\impl_${TASK}` : `OS の一時フォルダ（Windows なら %TEMP%）の下の g_boxing_impl_${TASK}`
const E2E_LENS = A.e2eLens || 'AC'
const LENS_NOTES = (A.lensNotes && typeof A.lensNotes === 'object') ? A.lensNotes : {}
const CHECK_NO_E2E = A.checkNoE2E || 'npm run check -- --skip=e2e'
const PORT_BASE = Number.isFinite(A.portBase) ? A.portBase : 5200

const REPO = A.repoDir || 'C:\\dev\\g_boxing'

// 触ってはいけない場所（読むのはよい）。allowedPaths に明示したファイルだけは例外（例: T2d の tools/model_check/career.js。T-023）
const FORBIDDEN_DIRS = ['docs/', 'tools/model_check/', 'tools/workflows/', 'tools/pmo/', 'tools/handover/']
const EXCEPTIONS = ALLOWED.filter(p => FORBIDDEN_DIRS.some(d => p.startsWith(d)))
const FORBIDDEN_TEXT = `${FORBIDDEN_DIRS.join('・')} には触らない（読むのはよい）${EXCEPTIONS.length ? `。**例外**として、次のファイルだけは仕様どおりに直してよい（同じフォルダのほかのファイルは触らない）: ${EXCEPTIONS.join('・')}` : ''}`

// 守ること（全員）。CLAUDE.md は自動で読み込まれるので、ここではこのワークフローに固有の約束だけを書く
const COMMON = `あなたはプロジェクト「g_boxing」（${REPO}。スマホ最優先・単一 HTML のボクシング人生シミュレーション『リングライン』）の実装タスク ${TASK}（${TASK_NAME}）のワークフローのメンバーです。今日の日付: ${DATE}。出力はすべて日本語（コードの識別子は英語、コメントとゲーム内テキストは日本語）。
タスク仕様: ${SPEC}（版: ${SPEC_VERSION}）。受け入れ基準（AC-…）と範囲は必ずこの仕様を読んで確かめる（このプロンプトには写していない）。あわせて docs/tech/guidelines.md（§5 保守性・§7 ユニットテストの充足・§9 レビューのチェックリスト・§10 npm scripts）と docs/03_tech_design.md の該当節を正とする。
DoR で決まった補足: ${NOTES}

【全員が守ること（違反すると、ほかのエージェントの未コミットの作業が消える）】
- ${REPO} に対して、git でツリーや index を変える操作は**一切しない**: commit・add・stash・checkout・switch・restore・reset・clean・worktree・merge・rebase・pull・push・rm・mv。${REPO} で使ってよいのは status・diff・log・show・ls-files・rev-parse だけ。コミットはサブPM が後でする（D-064）。${WORK} の下のコピーの中や、テストのコードが一時フォルダに作る使い捨てのリポジトリ（init・add・commit）で git を使うのはよい（${REPO} には効かない）。worktree と push はどこでも使わない。
- ${REPO} の作業ツリーには、ほかのエージェントの未コミットの変更がある（例: tools/model_check/engine.js、docs/ の文書）。**自分の担当外のファイルを編集・削除・整形しない**。${FORBIDDEN_TEXT}。
- docs/dev_log.md・docs/decision_log.md・docs/pmo/ も編集しない（サブPM がまとめて記録する）。SendMessage で他のエージェントに連絡しない（結果は返り値で返す）。
- 仕様と違う判断が要るときは、勝手に仕様を変えず、返り値の deviations／questions に書く。依存（npm のパッケージ）を足さない（guidelines §8、ADR-0008）。
- 作業用のファイル・コピー・ログは ${WORK} の下に置く（リポジトリの中に置かない）。**あなたがシェルのコマンドで直接ファイルやフォルダを作る場所は、${REPO}（担当のパスだけ）と ${WORK} の下だけ**。それ以外（C:\\dev 直下など）には作らない。
- **あなたがシェルで打つコマンドに、rm・del・Remove-Item・rmdir・rd を使わない**（実行前の承認待ちで止まり、誰も答えられない。2026-12-04 に約 9.5 時間止まった。README §6）。やり直すときは、消す代わりに新しい名前（連番）のフォルダやファイルを使う。間違って作ったファイルは消さずに、返り値（deviations か notChecked）に書く。
- 次は上の 2 つの対象外: 道具やテストの**コード**が Node の fs で作る・消すもの（build の dist の掃除、テストの一時フォルダとその後片付けなど）、npm ci・npm install・Playwright が自分で書くもの（node_modules、npm のキャッシュ、ブラウザの一時プロファイル、test-results）。
- 証明書ストア・レジストリ・ユーザーの設定を変えるコマンドは実行しない（要るなら questions に書く）。`

// ---------------------------------------------------------------------------
// スキーマ
// ---------------------------------------------------------------------------
const AC_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    pass: { type: 'boolean' },
    evidence: { type: 'string', description: '確かめたコマンドと出力の抜粋' },
  },
  required: ['id', 'pass', 'evidence'],
}
const DEV_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'blocked'] },
    checkGreen: { type: 'boolean', description: 'npm run check が緑か' },
    checkTable: { type: 'string', description: 'npm run check の段ごとの所要時間と合否の表（出力の抜粋）' },
    filesChanged: { type: 'array', items: { type: 'string' }, description: '作った・変えたファイルのパス（リポジトリからの相対）' },
    acEvidence: { type: 'array', items: AC_ITEM },
    viewpoints: { type: 'string', description: 'guidelines §7.2 の観点 U1〜U8 とテストの名前の対応表（該当しない観点は「なし」と理由）' },
    deviations: { type: 'array', items: { type: 'string' }, description: '仕様と違う判断・仕様に無い判断（あれば）' },
    questions: { type: 'array', items: { type: 'string' }, description: 'テックリードに確かめたいこと（あれば）' },
    blockedReason: { type: 'string' },
  },
  required: ['status', 'checkGreen', 'checkTable', 'filesChanged', 'acEvidence', 'viewpoints', 'deviations', 'questions'],
}
const FINDING = {
  type: 'object',
  properties: {
    id: { type: 'string', description: '<観点のキー>-nn（例 AC-01）' },
    severity: { type: 'string', enum: ['high', 'medium', 'low'] },
    title: { type: 'string' },
    where: { type: 'string', description: 'ファイルと行、または受け入れ基準の ID' },
    evidence: { type: 'string', description: '実際に起きたこと（コマンドと出力の抜粋）' },
    repro: { type: 'string', description: '再現の手順（反証役がそのまま使える形）' },
    suggestion: { type: 'string' },
  },
  required: ['id', 'severity', 'title', 'where', 'evidence', 'repro', 'suggestion'],
}
const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: FINDING },
    checked: { type: 'array', items: { type: 'string' }, description: '確かめて問題が無かった項目（範囲の記録）' },
    notChecked: { type: 'array', items: { type: 'string' }, description: '時間や環境の都合で確かめられなかった項目（黙って省かない）' },
  },
  required: ['findings', 'checked', 'notChecked'],
}
const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          refuted: { type: 'boolean', description: '再現できない・仕様の誤読・重大度の誤り（大きく外れる）なら true' },
          specIssue: { type: 'boolean', description: '起きていることは本当だが、原因が仕様（タスク仕様・03・guidelines）の穴や食い違いで、開発者が仕様どおりに作っても直らないなら true（開発者には直させず、テックリードに回す）' },
          severity: { type: 'string', enum: ['high', 'medium', 'low'], description: '確かめた後の重大度' },
          reason: { type: 'string' },
        },
        required: ['id', 'refuted', 'specIssue', 'severity', 'reason'],
      },
    },
  },
  required: ['verdicts'],
}
const FIX_SCHEMA = {
  type: 'object',
  properties: {
    fixed: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, how: { type: 'string' } }, required: ['id', 'how'] } },
    notFixed: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, reason: { type: 'string' } }, required: ['id', 'reason'] } },
    checkGreen: { type: 'boolean' },
    checkTable: { type: 'string' },
    filesChanged: { type: 'array', items: { type: 'string' } },
  },
  required: ['fixed', 'notFixed', 'checkGreen', 'checkTable', 'filesChanged'],
}
const CONFIRM_SCHEMA = {
  type: 'object',
  properties: {
    confirmed: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, ok: { type: 'boolean' }, note: { type: 'string' } }, required: ['id', 'ok', 'note'] } },
    checkGreen: { type: 'boolean' },
    checkTable: { type: 'string' },
    coverageSummary: { type: 'string', description: 'coverage/summary.md の中身（モジュール別の表）' },
    acEvidence: { type: 'array', items: AC_ITEM },
    viewpoints: { type: 'string' },
    filesChanged: { type: 'array', items: { type: 'string' }, description: 'このタスクで作った・変えたファイルの最終の一覧（git status で確かめる。担当外のファイルは含めない）' },
    outOfScopeChanges: { type: 'array', items: { type: 'string' }, description: 'allowedPaths の外で変わっていたファイル（あれば。サブPM が扱いを決める）' },
    unresolved: { type: 'array', items: { type: 'string' } },
    declaration: { type: 'string', description: '完了の申告（guidelines §7.5 の ①〜③と、受け入れ基準ごとの証拠、変えたファイルの一覧）を Markdown で' },
  },
  required: ['confirmed', 'checkGreen', 'checkTable', 'coverageSummary', 'acEvidence', 'viewpoints', 'filesChanged', 'outOfScopeChanges', 'unresolved', 'declaration'],
}

// ---------------------------------------------------------------------------
// レビューの観点（テックリードのコードレビュー〔guidelines §9〕と充足の判定〔§7.5〕の前に、壊しにいく）
// ---------------------------------------------------------------------------
const ALL_LENSES = [
  {
    key: 'AC',
    name: '受け入れ基準の独立の確認',
    how: '仕様の受け入れ基準（AC-…）を 1 つずつ、開発者の申告を信じずに自分で確かめる。コマンドを実際に流し、出力で判定する。満たしていない AC、条件の一部しか確かめていない AC、申告と実際の出力が違う AC を指摘する。E2E を回す観点はあなただけ（ほかの観点は回さない）。',
  },
  {
    key: 'BREAK',
    name: '壊し試験（テストが本当に落ちるか）',
    how: '検査・テストの網そのものを壊しにいく。コピーの中で、各規則・判定（検査の規則、サイズ予算、カバレッジの判定、段の判定、パスの正規化など、仕様にあるもの）に違反する入力を作るか、実装の分岐・係数を 1 か所ずつわざと変えて、対応するテストや検査が落ちるかを確かめる。落ちないもの（テストの穴）、テストの中で同じ式を計算し直しているもの、期待値が手計算でないものを指摘する。E2E は回さない。',
  },
  {
    key: 'SEC',
    name: 'セキュリティ・外部通信・CSP',
    how: 'guidelines §4（外部通信ゼロの多層、CSP、ユーザー入力と表示、開発用サーバー）の観点で壊しにいく。成果物に外部 URL・外部へ出る API が入る経路、CSP の文字列とハッシュの食い違い、開発用のビルドの残りが本番に入る経路、開発用サーバーのパスの抜け（..・%2e・%5c・二重エンコード・Windows の区切り・大文字小文字・末尾のドット）、ディレクトリの一覧、メソッドの扱いを探す。E2E は回さない（必要ならサーバーを別のポートで起動して curl などで確かめる）。',
  },
  {
    key: 'DET',
    name: '決定性と移植性（Windows・改行・file://・クリーンな環境）',
    how: '同じ入力から同じ出力が出るか、環境で結果が変わらないかを壊しにいく。ビルドの 2 回一致（時刻・パスの順序・ロケール・改行コード CRLF/LF〔このリポジトリは Windows で git の autocrlf が効いている〕）、Windows のパスの区切り（\\ と /）、空白や日本語を含むパス、node_modules の無いコピーでの npm ci、オブジェクトのキー順・sort の比較関数、file:// で開いたときの違いを確かめる。**コミット前の変更は clone できないので、CRLF の clone の代わりに、コピーの中のテキストファイル（src・test・tools の .js・.mjs・.html・.css・.json）の改行を CRLF に変えてビルドし、dist の SHA-256 を元のコピーのものと比べる**。E2E は回さない。',
  },
  {
    key: 'SPEC',
    name: '仕様・指針との整合と規約',
    how: 'タスク仕様の範囲（作るもの・作らないもの）、03 の該当節、guidelines §5（依存方向・命名・型・設定値の集約・エラー処理・ログ）と §9 の規約（// @ts-check、JSDoc、named export、console の直接呼び出し、空の catch、ファイルの大きさ、日本語のコメント）に照らす。範囲の外を作っていないか（後のタスクのものの先取り）、範囲の中で作っていないものは無いか、仕様と違う判断が deviations に正直に書かれているか、package.json の版・scripts・.gitignore が仕様どおりかを確かめる。E2E は回さない。',
  },
]
const LENSES = Array.isArray(A.lenses) ? ALL_LENSES.filter(l => A.lenses.includes(l.key)) : ALL_LENSES

// ---------------------------------------------------------------------------
// プロンプト
// ---------------------------------------------------------------------------
function devPrompt() {
  return `${COMMON}

【あなたの役目: 開発者】タスク ${TASK} を、タスク仕様どおりに実装する。
- 作る・直してよいパス（これ以外は作らない・直さない。.gitignore は追記だけ）:
${ALLOWED.map(p => '  - ' + p).join('\n') || '  - （指定なし。仕様の「作るもの」に限る）'}
- 作業は ${REPO} の作業ツリーで直接行う（ワークフローの中で、あなたが動いている間は、ほかのメンバーはこのツリーを書き換えない）。
- 依存のインストールは npm ci（package-lock.json を作る最初の 1 回だけ npm install でよい）。依存の版は仕様と guidelines §8 のとおり exact で。
- 仕様の受け入れ基準をすべて満たし、**npm run check を緑にする**（guidelines §10。上限 7 分）。テストは guidelines §7 の充足基準（モジュール別のカバレッジ、観点 U1〜U8、期待値は手計算、テストの中で同じ式を計算し直さない）を満たす。
- 終わったら、受け入れ基準ごとの証拠（コマンドと出力の抜粋）、npm run check の段の表、観点の対応表、変えたファイルの一覧を返す。どうしても満たせない基準があれば status を 'blocked' にして理由を書く（黙って範囲を変えない）。
schema どおりの JSON で返す。`
}

function devRetryPrompt(prev) {
  return `${COMMON}

【あなたの役目: 開発者（やり直し）】タスク ${TASK} の実装を引き継ぐ。前の開発者の報告では npm run check が緑になっていない、または報告が得られなかった。
前の報告（無ければ null）:
${JSON.stringify(prev, null, 2)}
- ${REPO} の作業ツリーにある途中の成果（git status で見える ${TASK} の分）を読み、足りないところを直して npm run check を緑にする。作る・直してよいパスは次のとおり:
${ALLOWED.map(p => '  - ' + p).join('\n') || '  - （指定なし。仕様の「作るもの」に限る）'}
- 返り値は前の開発者と同じ形（schema どおりの JSON）。`
}

function lensPort(lens, offset) {
  const i = ALL_LENSES.findIndex(l => l.key === lens.key)
  return PORT_BASE + 10 * (i + 1) + offset
}

function runRule(lens, offset) {
  const port = lensPort(lens, offset)
  return lens.key === E2E_LENS
    ? `npm run check（E2E を含む）を回してよいのはこの観点だけ。E2E とサーバーは環境変数 E2E_PORT=${port} で、このポートを使う（ほかのメンバーとぶつけない）。`
    : `check は \`${CHECK_NO_E2E}\` で流す（E2E は回さない。ポートと test-results がほかのメンバーとぶつかる）。サーバーを起動して確かめるときは、ポート ${port} を使う。`
}

function lensNote(lens) {
  const n = LENS_NOTES[lens.key]
  return n ? `\n- この観点の補足（テックリード）: ${n}` : ''
}

function reviewPrompt(lens, dev) {
  return `${COMMON}

【あなたの役目: レビュアー（観点 ${lens.key}: ${lens.name}）】開発者がタスク ${TASK} を実装した。あなたの観点で、壊しにいく（粗探しが仕事。問題が無いと言うのは、確かめた後だけ）。
- 観点: ${lens.how}${lensNote(lens)}
- **${REPO} の作業ツリーは読むだけ**。ビルド・テスト・壊し試験は、ツリーを ${WORK}\\${lens.key}\\repo にコピーして、そのコピーの中で行う（node_modules はコピーせず、コピーの中で npm ci する。.git はコピーしてよい）。${runRule(lens, 0)}
- 原因が開発者の実装ではなく仕様（タスク仕様・03・guidelines）の穴や食い違いに見えるものも、指摘として挙げてよい（suggestion に「仕様の直し」と書く。反証役が仕分ける）。
- 開発者の報告（申告。鵜呑みにしない）:
${JSON.stringify(dev, null, 2)}
- 重大度の目安: high＝受け入れ基準を満たさない・セキュリティ・外部通信・データ消失・決定性が壊れる・後のタスクが前提を失う。medium＝テストの穴（壊しても落ちない）・基準の一部だけ・仕様との食い違い（実害が小さい）。low＝規約・書き方・軽い改善。
- 指摘の id は ${lens.key}-01 からの連番。各指摘に、反証役がそのまま再現できる手順（repro）を必ず付ける。指摘は最大 12 件（重いものから）。確かめて問題が無かった項目は checked に、確かめられなかった項目は notChecked に書く。
schema どおりの JSON で返す。`
}

function verifyPrompt(lens, review) {
  return `${COMMON}

【あなたの役目: 反証役（観点 ${lens.key} の指摘を確かめる）】レビュアーの指摘を、1 件ずつ再現して確かめる。**疑ってかかる**: 再現できない、仕様の誤読、重大度が大きく外れている、のどれかなら refuted=true。再現できたら refuted=false で、確かめた後の重大度を付ける。
- **specIssue**: 起きていることは本当（再現できた）だが、原因が仕様（タスク仕様・03・guidelines）の穴や食い違いで、開発者が仕様どおりに作っても直らない指摘は、specIssue=true・refuted=false にする（開発者には直させず、テックリードに回す。「開発者の担当外だから」という理由だけで refuted にしない）。それ以外は specIssue=false。
- ${REPO} の作業ツリーは読むだけ。再現は ${WORK}\\${lens.key}_verify\\repo にコピーして行う（node_modules はコピーの中で npm ci）。${runRule(lens, 5)}${lens.key === E2E_LENS ? 'E2E の再現が要る指摘は、1 回に 1 つのプロジェクトだけを回す。' : ''}${lensNote(lens)}
- 指摘:
${JSON.stringify(review.findings, null, 2)}
schema どおりの JSON（verdicts にすべての id）で返す。`
}

function fixPrompt(confirmed, dev) {
  return `${COMMON}

【あなたの役目: 開発者（直し）】レビューで確定した指摘を、${REPO} の作業ツリーで直す。
- high と medium はすべて直す。low は手間が小さければ直し、直さないものは notFixed に理由を書く。
- 直した欠陥には、再現のテスト（直す前は落ち、直した後は通る）を足す（guidelines §9 テスト）。
- 作る・直してよいパス:
${ALLOWED.map(p => '  - ' + p).join('\n') || '  - （指定なし。仕様の「作るもの」に限る）'}
- 終わったら npm run check を緑にする。
- 確定した指摘:
${JSON.stringify(confirmed, null, 2)}
- 最初の実装の報告（参考）:
${JSON.stringify({ filesChanged: dev.filesChanged, deviations: dev.deviations, questions: dev.questions }, null, 2)}
schema どおりの JSON で返す。`
}

function confirmPrompt(confirmed, fix, dev, specIssues) {
  return `${COMMON}

【あなたの役目: 確認役】直しが終わった。次の 3 つをする。
1. 確定した指摘が本当に直ったかを 1 件ずつ確かめる（${REPO} の作業ツリーは読むだけ。コマンドは作業ツリーで流してよい。ほかのメンバーはもう動いていない）。
2. npm run check を作業ツリーで流し、段の表と coverage/summary.md の中身を取る。受け入れ基準ごとの証拠を取り直す。
3. guidelines §7.5 の完了の申告（①npm run check の結果 ②coverage/summary.md ③観点 U1〜U8 の対応表、受け入れ基準ごとの証拠、変えたファイルの一覧）を Markdown にまとめる。変えたファイルの一覧は git status で確かめ、作る・直してよいパス（下）の中のものだけを filesChanged に、その外で変わっていたものを outOfScopeChanges に分ける（ほかのエージェントの未コミットの作業が混ざっているので、外のものは消さずに書くだけ）。直っていない指摘（high・medium）・未確認のことは unresolved に書く（黙って省かない）。直しの報告で notFixed にした low は、confirmed に ok=false で載せるだけで unresolved には入れない（テックリードが別に判断する）。
- 作る・直してよいパス:
${ALLOWED.map(p => '  - ' + p).join('\n') || '  - （指定なし）'}
- 確定した指摘: ${JSON.stringify(confirmed, null, 2)}
- 直しの報告: ${JSON.stringify(fix, null, 2)}
- 仕様の穴としてテックリードに回した指摘（開発者は直さない。申告の末尾に一覧だけ載せる）: ${JSON.stringify((specIssues || []).map(s => ({ id: s.id, severity: s.severity, title: s.title })), null, 2)}
- 最初の実装の報告の deviations と questions（申告にそのまま載せる）: ${JSON.stringify({ deviations: dev.deviations, questions: dev.questions }, null, 2)}
schema どおりの JSON で返す。`
}

// ---------------------------------------------------------------------------
// 実行
// ---------------------------------------------------------------------------
if (!A.task || !A.spec || ALLOWED.length === 0) {
  return { task: TASK, status: 'aborted', reason: 'args の task・spec・allowedPaths のどれかが無い' }
}

phase('Implement')
let dev = await agent(devPrompt(), { label: `dev:${TASK}`, phase: 'Implement', schema: DEV_SCHEMA })
if (!dev || dev.status !== 'done' || !dev.checkGreen) {
  log(`開発者の報告が ${!dev ? '無い' : (dev.status !== 'done' ? '「blocked」' : 'check が赤')} ので、1 回だけやり直させる`)
  const prev = dev
  dev = await agent(devRetryPrompt(prev), { label: `dev-retry:${TASK}`, phase: 'Implement', schema: DEV_SCHEMA })
  if (!dev || dev.status !== 'done' || !dev.checkGreen) {
    return {
      task: TASK, status: 'stopped-at-implement',
      reason: !dev ? '開発者（やり直し）の報告が無い' : (dev.status !== 'done' ? `blocked: ${dev.blockedReason || ''}` : 'npm run check が赤のまま'),
      dev, firstAttempt: prev,
    }
  }
}

phase('Review')
// レビュー → 反証は観点ごとに独立（ほかの観点の結果を待たない）
const lensResults = await pipeline(
  LENSES,
  (lens) => agent(reviewPrompt(lens, dev), { label: `review:${lens.key}`, phase: 'Review', schema: REVIEW_SCHEMA }),
  async (review, lens) => {
    if (!review) return { lens: lens.key, review: null, verify: null }
    if (!review.findings || review.findings.length === 0) return { lens: lens.key, review, verify: { verdicts: [] } }
    const verify = await agent(verifyPrompt(lens, review), { label: `verify:${lens.key}`, phase: 'Verify', schema: VERIFY_SCHEMA })
    return { lens: lens.key, review, verify }
  },
)

const confirmed = []
const refuted = []
const unverified = []
const specIssues = []
const lostLenses = []
for (let i = 0; i < lensResults.length; i++) {
  const r = lensResults[i]
  if (!r || !r.review) { lostLenses.push(LENSES[i].key); continue }
  const verdicts = (r.verify && r.verify.verdicts) || null
  for (const f of r.review.findings || []) {
    const v = verdicts ? verdicts.find(x => x.id === f.id) : null
    if (!verdicts || !v) {
      // 反証役が欠けた・判定が無い指摘は、反証されなかった側に数える（g0 と同じ）。未確認として印を付ける
      confirmed.push(Object.assign({}, f, { verified: false }))
      unverified.push(f.id)
    } else if (v.specIssue) {
      // 本当だが原因は仕様: 開発者には直させず、テックリードに回す
      specIssues.push(Object.assign({}, f, { severity: v.severity || f.severity, verdict: v.reason }))
    } else if (v.refuted) {
      refuted.push(Object.assign({}, f, { verdict: v.reason }))
    } else {
      confirmed.push(Object.assign({}, f, { severity: v.severity || f.severity, verified: true, verdict: v.reason }))
    }
  }
}
if (lostLenses.length) log(`レビューの報告が無い観点: ${lostLenses.join('・')}（その観点は確かめていない）`)
log(`確定 ${confirmed.length} 件（うち反証役の判定なし ${unverified.length} 件）、仕様の穴 ${specIssues.length} 件（テックリードへ）、反証で落ちた ${refuted.length} 件`)

let fix = null
if (confirmed.length > 0) {
  phase('Fix')
  fix = await agent(fixPrompt(confirmed, dev), { label: `fix:${TASK}`, phase: 'Fix', schema: FIX_SCHEMA })
  if (!fix) log('直しの報告が無い。確認役が今の状態を確かめる')
}

phase('Confirm')
const confirm = await agent(confirmPrompt(confirmed, fix, dev, specIssues), { label: `confirm:${TASK}`, phase: 'Confirm', schema: CONFIRM_SCHEMA })

const unresolved = []
const lowDeclined = []
const sevOf = (id) => { const f = confirmed.find(x => x.id === id); return f ? f.severity : null }
if (!confirm) unresolved.push('確認役の報告が無い（直りと完了の申告は未確認）')
else {
  // 直さなかった low（確認役が ok=false にしたものを含む）は lowDeclined に回す（テックリードが判断する）
  for (const c of confirm.confirmed || []) {
    if (c.ok) continue
    if (sevOf(c.id) === 'low') continue
    unresolved.push(`${c.id}: ${c.note}`)
  }
  for (const u of confirm.unresolved || []) unresolved.push(u)
}
if (fix) {
  for (const n of fix.notFixed || []) {
    if (sevOf(n.id) === 'low') lowDeclined.push(Object.assign({}, confirmed.find(x => x.id === n.id), { reason: n.reason }))
    else unresolved.push(`${n.id}（直さなかった）: ${n.reason}`)
  }
}
for (const l of lostLenses) unresolved.push(`観点 ${l} のレビューの報告が無い（確かめていない）`)
if (lowDeclined.length) log(`直さなかった low ${lowDeclined.length} 件（lowDeclined。テックリードが判断）`)

return {
  task: TASK,
  status: confirm && confirm.checkGreen && unresolved.length === 0 ? 'ready-for-tl-review' : 'needs-attention',
  checkGreen: confirm ? confirm.checkGreen : (fix ? fix.checkGreen : dev.checkGreen),
  filesChanged: confirm ? confirm.filesChanged : ((fix && fix.filesChanged) || dev.filesChanged),
  outOfScopeChanges: confirm ? confirm.outOfScopeChanges : [],
  confirmed, refuted, unverified, specIssues, lowDeclined, lostLenses, unresolved,
  declaration: confirm ? confirm.declaration : null,
  dev, fix, confirm,
  reviews: lensResults,
}
