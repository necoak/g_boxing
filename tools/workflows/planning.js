export const meta = {
  name: 'gboxing-planning',
  description: '企画3案競作→審査→統合GDD→技術/UI設計・数理モデル検証→批評→改訂',
  phases: [
    { title: 'Ideate', detail: '3観点のデザイナーが企画案を独立に作成' },
    { title: 'Judge', detail: '3観点の審査員が比較採点・移植案抽出' },
    { title: 'Synthesize', detail: 'リードデザイナーが docs/02_game_design.md を執筆' },
    { title: 'Specs', detail: '技術設計 / UI設計 / 数理モデル検証 を並行' },
    { title: 'Critique', detail: '整合性・プレイヤー体験の批評' },
    { title: 'Revise', detail: '指摘と検証結果を反映して全設計書を改訂' },
  ],
}

// 2026-11-07 の実行（wf_556a2aa7-131）では、セッション 1 のスクラッチの絶対パスを使った。
// 再利用のため args.workDir で渡す形に改めた（07 §3: 台本にスクラッチのパスを固定しない）。各エージェントの最終回答は docs/pm/archive/wf_556a2aa7-131/ にある
const WORK = (typeof args === 'object' && args && args.workDir) ? args.workDir : 'OS の一時フォルダ（Windows なら %TEMP%）の下の g_boxing_planning'

const COMMON = `あなたはプロジェクト「g_boxing」（C:\\dev\\g_boxing）のチームメンバーです。プロジェクトルールは CLAUDE.md に従ってください。
必ず最初に次を読むこと: docs/00_requirements.md（ユーザー確定要件・変更不可）, docs/01_original_research.md（原作の仕組み）, docs/decision_log.md。
git commit はしないこと（PMが行う）。docs/dev_log.md と docs/decision_log.md は編集しないこと（PMがまとめて記録する）。
今日の日付: 2026-11-07。出力はすべて日本語。`

const DESIGN_LENSES = [
  { id: 'A', key: 'strategy', lens: '戦略・育成のゲーム性。観戦中心でも「試合前の判断」が勝敗を決め、その因果がグラフと数値で読み取れること。育成配分、対戦相手選び（リスクとリターン）、作戦と相性、ケガ・疲労・加齢のリスク管理、情報（スカウティング）の価値。' },
  { id: 'B', key: 'drama', lens: '人生ドラマとリプレイ性。1人のボクサーの人生（出会い、ライバル、家族、挫折、引退後）を短時間で濃く感じさせ、世代継承・殿堂・記録・実績で「もう1回」を誘うこと。ユーモアのあるイベント。プレイ毎に違う人生になる生成ルール。' },
  { id: 'C', key: 'spectacle', lens: '観戦体験とグラフ表現。グラフそのものが見て面白く、何が起きているか一目で分かること（多系列表示、イベントマーカー、ダウン・ラッシュ・逆転の演出、実況テキスト、2Dボクサーとの同期）。緊張と逆転のリズムを生む試合シミュレーションの数理を精緻に設計すること。' },
]

const ideatePrompt = (d) => `${COMMON}

## あなたのロール
ゲームデザイナー（企画案 ${d.id}）。重視する観点: ${d.lens}

## タスク
このゲームの企画案を1本書いてください。他に2名のデザイナーが別の観点で企画案を書き、審査員が比較・統合します。
あなたの観点を最大限に打ち出しつつ、要件(00)はすべて満たしてください。特に:
- 試合中はユーザー要望で「ほぼ観戦」。介入はピンチ／チャンス時の選択肢＋速度操作（倍速・スキップ）程度。ゲーム性は試合「外」の判断（育成・作戦・相手選び）とパラメータ可視化で上げる。
- 1試合は等速1〜2分。1キャリア20〜40分（15〜25試合目安）。
- 原作のコピー禁止（タイトル・画面・文章・キャラ）。仕組みレベルの着想のみ。実在団体名・実在選手名も禁止。
- 単一HTML（素のJS、Canvas、WebAudio）で実装する前提。

## 企画案に必ず含める項目（具体的な数値・式で。「いい感じに」等の曖昧表現は不可）
1. タイトル案（オリジナル3つ以上。原作名と紛らわしくないもの）とコンセプト一文、ターゲット体験
2. コアループ：キャリア全体／ターン（週・月など）／試合 の3階層。20〜40分・15〜25試合に収まる時間設計の根拠（1ターン何秒、何ターン等）
3. ボクサーの能力値一覧（名称・範囲・意味・成長・加齢による増減）、ファイトスタイルと相性
4. 試合シミュレーションの数理モデル：時間刻み（tick）、各tickの行動決定、命中率・ダメージ・スタミナ・ダウン・KO・TKOの式、**グラフ値（優劣値）の定義と更新式**、上端/下端/右端の意味、判定（ジャッジ採点）方式、等速1〜2分に収まる演出テンポ（ラウンド数×tick数×表示速度）
5. 試合中の選択肢イベント（ピンチ／チャンス）：発生条件・1試合あたり頻度・選択肢例3つ以上・効果式
6. 試合前の判断：相手情報の見せ方（スカウティング）、作戦選択、計量／減量など
7. 育成：練習メニュー、疲労・ケガ、ミニゲームを入れるか（入れるなら1〜2個、任意・短時間）
8. キャリア：架空のランキング・団体、タイトル戦、対戦相手の生成、年齢と衰え、引退条件
9. 人生イベント：カテゴリと例（各カテゴリ2例以上、選択肢と効果）。トーンは「人生ドラマ＋少しユーモア」
10. 世代継承・殿堂・記録（Phase3）：何が引き継がれ、何度も遊びたくなる仕掛けは何か
11. 画面一覧と遷移（試合画面はユーザー選択の「中央に優劣グラフ＋HP/スタミナ等の重ね表示、上部に2Dボクサー、左右に能力値パネル」レイアウト）
12. Phase1/2/3 の範囲と、それぞれの受け入れ基準
13. 原作より面白くなる理由／この案のリスク

## 出力
リポジトリにファイルは書かないこと。企画案の全文（Markdown、目安 6,000〜12,000 字）をそのまま最終回答として返すこと。`

const JUDGE_SCHEMA = {
  type: 'object',
  properties: {
    scores: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          proposal: { type: 'string', enum: ['A', 'B', 'C'] },
          fun: { type: 'number' }, depth: { type: 'number' }, feasibility: { type: 'number' },
          requirement_fit: { type: 'number' }, originality: { type: 'number' }, total: { type: 'number' },
          comment: { type: 'string' },
        },
        required: ['proposal', 'fun', 'depth', 'feasibility', 'requirement_fit', 'originality', 'total', 'comment'],
      },
    },
    recommended_base: { type: 'string', enum: ['A', 'B', 'C'] },
    grafts: {
      type: 'array',
      items: { type: 'object', properties: { from: { type: 'string' }, idea: { type: 'string' }, why: { type: 'string' } }, required: ['from', 'idea', 'why'] },
    },
    fatal_issues: { type: 'array', items: { type: 'string' } },
    notes: { type: 'string' },
  },
  required: ['scores', 'recommended_base', 'grafts', 'fatal_issues'],
}

const JUDGE_LENSES = [
  { key: 'player', lens: 'テストプレイヤー（プレイヤー体験）: 実際に20〜40分遊んだときに退屈しないか、何度も遊びたくなるか、試合観戦がワクワクするか、ルールが直感的に分かるか、「ほぼ観戦」でも自分の判断が結果に効いている実感があるか' },
  { key: 'tech', lens: 'テックリード（実装・テスト・バランス）: 単一HTML+素のJSで実装しやすいか、シミュレーションが決定的でテスト可能か、数理モデルが破綻せずバランス調整可能か（式を実際に頭の中で数ケース計算してみること）、Phase分割が現実的か' },
  { key: 'pmqa', lens: 'PM/QA（要件適合・オリジナリティ）: docs/00_requirements.md の各要件（時間・介入度・ビジュアル・トーン・サウンド・Phase）を満たすか、原作の複製になっていないか、仕様の曖昧さ・矛盾がないか' },
]

const CRITIC_SCHEMA = {
  type: 'object',
  properties: {
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          doc: { type: 'string' }, location: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' },
        },
        required: ['severity', 'doc', 'location', 'problem', 'fix'],
      },
    },
    open_questions_for_user: { type: 'array', items: { type: 'string' } },
  },
  required: ['issues', 'open_questions_for_user'],
}

// ---------------- Ideate ----------------
phase('Ideate')
const proposalsRaw = await parallel(DESIGN_LENSES.map(d => () =>
  agent(ideatePrompt(d), { label: `designer-${d.id}:${d.key}`, phase: 'Ideate' })
    .then(text => ({ id: d.id, key: d.key, text }))
))
const proposals = proposalsRaw.filter(p => p && p.text)
log(`企画案 ${proposals.length}/3 本完成`)
if (proposals.length === 0) return { error: 'no proposals' }

const proposalBlock = proposals.map(p => `<proposal id="${p.id}" lens="${p.key}">\n${p.text}\n</proposal>`).join('\n\n')

// ---------------- Judge ----------------
phase('Judge')
const judgesRaw = await parallel(JUDGE_LENSES.map(j => () =>
  agent(`${COMMON}

## あなたのロール
企画審査員（観点: ${j.lens}）

## タスク
3人のデザイナーが書いた企画案を比較審査してください。統合担当がこの審査結果を使って最終企画書を作ります。
- 採点（各0〜10）: fun（面白さ・遊んだ時の体験）, depth（「ほぼ観戦」でも判断のゲーム性があるか）, feasibility（単一HTML・素のJSで実装/テスト/バランス調整できるか、スコープリスク）, requirement_fit（00の全要件を満たすか）, originality（原作コピーでないか・独自の魅力）。total は5項目の合計。
- recommended_base: 土台にすべき案。
- grafts: 他案から移植すべき具体的アイデア（どの案の何を、なぜ）。5〜12個。具体的に。
- fatal_issues: そのまま採用すると問題になる点（矛盾、要件違反、数理の破綻、実装不能など）。案IDを明記。
あなたの観点に忠実に、厳しく審査すること。

${proposalBlock}`, { label: `judge:${j.key}`, phase: 'Judge', schema: JUDGE_SCHEMA })
    .then(r => r ? { ...r, judge: j.key } : null)
))
const judges = judgesRaw.filter(Boolean)

const votes = { A: 0, B: 0, C: 0 }
const totals = { A: 0, B: 0, C: 0 }
for (const j of judges) {
  votes[j.recommended_base] = (votes[j.recommended_base] || 0) + 1
  for (const s of j.scores) totals[s.proposal] = (totals[s.proposal] || 0) + (s.total || 0)
}
const available = proposals.map(p => p.id)
const base = available.slice().sort((a, b) => (votes[b] - votes[a]) || (totals[b] - totals[a]))[0]
log(`審査集計: 票 ${JSON.stringify(votes)} / 合計点 ${JSON.stringify(totals)} → 土台 ${base}`)

const judgeBlock = judges.map(j => `<judge lens="${j.judge}">\n${JSON.stringify(j, null, 1)}\n</judge>`).join('\n\n')

const ADDENDUM = `
## 【最重要】企画案の作成後に追加・変更されたユーザー要件（企画案・審査結果より優先。docs/00_requirements.md を必ず再読すること）
1. **スマホ最優先**: iPhone(Safari) と Android(Chrome) の両方。**縦持ち・片手・タッチ操作が基本**（基準ビューポート 360〜430 × 640〜932px、主に 390×844 で設計）。PC はレスポンシブで横長レイアウト（中央に優劣グラフ＋上部2Dボクサー＋左右能力値パネル）に自動切替。**単一HTML必須**。本番は静的ホスティングに1枚置いてURLで開く（ホーム画面追加でアプリ風）。PCで file:// ダブルクリックでも動作。タップ領域44px以上、ホバー依存なし、キーボード不要。セーブの書き出し/読み込み（画像込み）機能を付ける。
   - 試合画面（縦持ち）は上から「ラウンド/時間/名前」→「2Dボクサー」→「優劣グラフ（HP・スタミナ等の重ね表示）」→「両者の能力値（肖像付き、左右2列コンパクト）」→「速度ボタン（一時停止/×1/×2/スキップ）」。
   - 企画案に PC 前提の画面・UI・操作・ミニゲームがあれば、すべてスマホ縦持ち・タッチ前提に作り替えること。1画面の情報量はスマホで読める量に絞り、詳細はタップで展開。
2. **キャラクター絵（肖像）**: 全キャラクター（自分のボクサー・子孫、対戦相手・ライバル、人生イベント人物）にバストアップ肖像を付ける。
   - 標準絵＝**劇画寄り**（太めの主線・陰影、スポーツ漫画風、肩から上）の**パーツ組み合わせ自動生成**（SVG/Canvas。輪郭・髪型・髪色・眉・目・鼻・口・耳・ヒゲ・傷・肌色・首肩の太さ・アクセサリ等）。プリセット（良い組み合わせのパターン）を一定数用意し、作成時に選択＋パーツ調整＋ランダム。NPCはシード固定で常に同じ顔。
   - **1人1枚。表情・ケガ・加齢による変化はしない。**
   - **ユーザー画像**: 上記すべてのキャラに、ユーザーが用意した画像を読み込んで設定可（スマホではカメラロールから選択）。トリミング（ドラッグ/ピンチ）→規定サイズへ縮小→ブラウザ内保存（IndexedDB 等、外部送信なし）。標準絵に戻せる。
   - リング上の2Dボクサーには肖像を貼らない。肌色・髪色・トランクス色だけ肖像設定に合わせる（ユーザー画像の場合は色を手動選択）。
3. **品質ゲート**: docs/05_process.md の敵対的検証ゲート（G0〜G4）がプロセスに組み込まれている。受け入れ基準・バランス目標は攻撃者が検証できる具体的な形で書くこと。
`

// ---------------- Synthesize ----------------
phase('Synthesize')
const synthSummary = await agent(`${COMMON}
${ADDENDUM}
## あなたのロール
リードゲームデザイナー（企画統合担当）

## タスク
3つの企画案と審査結果を統合し、最終企画書（GDD）を **docs/02_game_design.md** に書いてください（Writeツールで新規作成）。
- 土台: 審査集計で推奨された案 **${base}**（票 ${JSON.stringify(votes)} / 合計点 ${JSON.stringify(totals)}）。審査の grafts を積極的に移植し、fatal_issues はすべて解消すること。
- この文書は開発者・UI・バランス担当がそのまま実装に使う「唯一の正」になる。曖昧さを残さず、数値・式・データ構造（能力値、イベント定義のフィールド等）を具体的に書く。式には単位と値域を書く。
- 必須構成:
  0. 概要（タイトル候補3〜5案＋推奨1案と理由、コンセプト、ターゲット体験、原作からの改善点）
  1. コアループと時間設計（20〜40分・15〜25試合の根拠）
  2. ボクサーデータ（能力値・スタイル・相性・成長・加齢）
  3. 試合シミュレーション仕様（tick・行動決定・命中・ダメージ・スタミナ・ダウン・KO/TKO・優劣値=グラフ値の式・判定採点・演出テンポ・倍速/スキップ）
  4. 試合中の選択肢イベント（ピンチ/チャンス）
  5. 試合前フェーズ（スカウティング・作戦・計量）
  6. 育成（練習・疲労・ケガ・ミニゲーム）
  7. キャリア（架空団体・ランキング・対戦相手生成・タイトル・加齢・引退）
  8. 人生イベント（カテゴリ・データ形式・例。Phase2で本格化。テキストはすべてオリジナル）
  9. 世代継承・殿堂・記録・実績（Phase3）
  10. 画面一覧・遷移（**スマホ縦持ち前提**。各画面で片手・タップで何をするか。試合画面は上記の縦積み構成、PCでは横長構成）
  10b. キャラクター肖像（標準絵の生成パーツと各バリエーション数、プリセット数、作成画面での操作、NPCの顔の決まり方、子の顔の決まり方、ユーザー画像の取り込み〜保存〜差し戻しフロー、表示箇所一覧）
  11. サウンド演出の要求（どの場面で何を鳴らすか）
  12. Phase1/2/3 スコープと受け入れ基準（チェックリスト形式、検証可能な文で）
  13. バランス目標値（KO率、判定率、1試合時間、キャリア成績分布、世界王者到達率など。Nodeシミュで検証する指標として数値レンジで）
  14. 用語集
- 原作の固有テキスト・名称は使わないこと。

最終回答: 採用した土台・主な移植・解消した問題・PMに判断してほしい点（あれば）を箇条書きで簡潔に返す（2,000字以内）。

${proposalBlock}

${judgeBlock}`, { label: 'lead-designer:synthesize', phase: 'Synthesize' })

// ---------------- Specs (parallel) ----------------
phase('Specs')
const [techSummary, uiSummary, modelSummary] = await parallel([
  () => agent(`${COMMON}
${ADDENDUM}
## ロール: テックリード
docs/02_game_design.md（最終企画書）を読み、技術設計書 **docs/03_tech_design.md** を書いてください。CLAUDE.md の技術ベースライン（単一HTML、src/ ESM+JSDoc、esbuildでバンドル→インライン化、core は DOM 非依存・シード乱数・Node実行可能、node:test、Playwright E2E、window.__game、ブラウザ内保存）に従うこと。
環境: Windows 11, Node 22.23, npm 10.9, Playwright 1.58.2 がグローバルに利用可能（chromium はインストール済み。webkit は未インストールなので必要なら npx playwright install webkit を手順に書く）。
**スマホ最優先**のため、以下も必須で設計すること:
- A. モバイル対応: viewport/meta（ホーム画面追加用 apple-mobile-web-app-* 等、マニフェストをインライン化できるか）、100dvh・セーフエリア(env(safe-area-inset-*))、Pointer Events によるタッチ/マウス統一、ダブルタップズーム・スクロールバウンス抑止、iOS Safari の AudioContext 解除とサイレントスイッチ、画面回転/リサイズ、低スペック端末での描画負荷（目標 60fps、最低 30fps、演出軽減モード）、Canvas の DPR 上限
- B. 肖像システム: 標準絵ジェネレータのモジュール構成（パーツ定義データ → SVG/Canvas 描画、シードから決定的生成、キャッシュ）、ユーザー画像の取り込みパイプライン（input type=file accept=image/* → デコード → EXIF回転 → トリミングUI → 規定サイズへ縮小 → JPEG/WebP エンコードのブラウザ差異とフォールバック → IndexedDB 保存 → 参照ID）、容量見積りと上限、IndexedDB が使えない環境（file:// 等）でのフォールバック
- C. セーブの書き出し/読み込み（画像込み、JSONファイルのダウンロード/選択。iOS Safari での挙動）
- D. 開発用 LAN サーバー（npm run serve で 0.0.0.0 にバインドし PC の IP を表示、スマホ実機確認用）
- E. E2E はモバイル端末エミュレーション（iPhone 系・Pixel 系ビューポート、タッチ）を主、PC ビューポートを副とする
必須内容:
1. ディレクトリ構成（ファイル単位まで）とモジュール責務
2. 主要データ型（JSDoc typedef で：Boxer, Stats, MatchState, MatchEvent, Career, LifeEvent, SaveData 等）
3. コアAPI（関数シグネチャ）とイベント駆動（コア→UIはイベント列、UIは状態を読むだけ）
4. 試合の計算と再生の方式（コアで試合全体を先に計算しタイムライン再生するか、逐次ステップか。選択肢イベント・倍速・スキップとの整合を含めて決定し根拠を書く）
5. ゲームループ・画面遷移（シーン管理）・入力
6. 描画（Canvas レイヤー構成、グラフ描画、2Dボクサーの手続きアニメ、DPI対応、リサイズ）
7. サウンド（WebAudio 合成エンジン構成、ユーザー操作後の AudioContext 開始、ミュート）
8. セーブ（スキーマ・バージョン・マイグレーション）
9. ビルド（package.json scripts: build / test / sim / e2e / check、esbuild設定、インライン化スクリプト、file:// 動作の注意点）
10. テスト戦略（ユニット対象、バランスシミュの CLI 仕様と出力、E2E シナリオ、window.__game のAPI）
11. 複数開発エージェントで並行実装するための作業分割（モジュール毎のタスク、依存順、インターフェース凍結点）。Phase1を5〜8タスク程度に分割し、各タスクの完了条件を書く
12. コーディング規約（JSDoc、純粋関数、乱数は必ず rng 引数経由、マジックナンバーは src/config/ に集約、など）
最終回答: 重要な設計判断とGDDへの疑問点を簡潔に（1,500字以内）。`, { label: 'tech-lead:tech-design', phase: 'Specs' }),

  () => agent(`${COMMON}
${ADDENDUM}
## ロール: UI/ビジュアル/サウンドデザイナー
docs/02_game_design.md を読み、**docs/04_ui_visual_design.md** を書いてください。
ユーザー選択のビジュアル方向は「グラフ主役＋ボクサー演出」: スポーツ中継風、優劣グラフ（HP・スタミナ・手数等の重ね表示）が主役、2Dボクサーのパンチ/被弾アニメ、能力値パネル（肖像付き）、速度コントロール。外部画像・フォント不使用（Canvas/CSS/SVGで手続き生成、システムフォント）。原作の画面に似せない。
**対象: スマホ縦持ち最優先（主に 390×844 で設計し、360〜430 幅で崩れないこと、セーフエリア考慮）。PC はレスポンシブで横長レイアウト（1280×720 基準：中央グラフ＋上部ボクサー＋左右能力値パネル）。** 片手の親指で届く下部に主要操作を置く。
必須内容:
1. デザインコンセプトとムード（言葉で）、配色トークン（HEX、ダーク基調でよいがコントラスト確保）、タイポグラフィ（スマホでの最小文字サイズ）、余白・グリッド、ブレークポイント
2. 全画面のワイヤーフレーム（ASCII、**スマホ縦持ち版を必須**、試合画面・ホーム・スカウティングはPC版も）と各要素の仕様：タイトル、新規作成（ボクサー作成＋肖像作成）、ホーム（ジム/カレンダー）、練習、対戦相手選択/スカウティング、試合前（作戦）、試合、選択肢イベント、試合結果、ランキング、人生イベント、引退/人生のまとめ、殿堂、設定（セーブ書き出し/読み込み含む）、肖像編集（標準絵パーツ調整・ユーザー画像トリミング）
3. 試合画面の詳細: グラフ（軸、ゾーン色、上端KO/下端KO負け/右端判定ライン、ラウンド区切り、イベントマーカー、重ね系列の表現）、2Dボクサー（体型パラメータから手続き生成、ポーズ一覧：構え/ジャブ/ストレート/フック/アッパー/ボディ/ガード/被弾/ダウン/KO/勝利、フレーム数・イージング）、ヒットエフェクト、実況テキスト帯、速度ボタン
4. アニメーション・演出のタイミング表（ダウン、KO、ラウンド終了、ゴング、判定発表、逆転時のグラフ演出）
5. 能力値の見せ方（レーダーチャート、比較バー、成長差分表示、相性表示）
6. サウンド設計：効果音リスト（パンチ軽/重、ガード、ダウン、ゴング、歓声、UIクリック等）を WebAudio 合成パラメータ（波形・周波数・エンベロープ・ノイズ）で。BGM（タイトル/ジム/試合前/勝利/敗北）の簡単なコード進行・テンポ・音色
7. アクセシビリティ（色だけに頼らない、文字サイズ、タッチ領域、PCのキーボード操作、ミュート、演出軽減）
8. **肖像（劇画寄りバストアップ）のアートディレクション**: 描画スタイル（主線の太さ、陰影の付け方＝ベタ影/ハッチング等、ハイライト、配色）、キャンバスサイズと縦横比、パーツ一覧と各パーツのバリエーション（数と見た目の言語化、SVGパスの作り方の指針、レイヤー順）、肌色・髪色パレット、プリセット 12〜20 種の定義（パーツ番号の組み合わせ＋キャラ付けの一言）、表示サイズ別の見せ方（大: 作成/結果、中: スカウティング、小: 試合パネル・ランキング行）、ユーザー画像トリミングUI（ドラッグ/ピンチ/スライダー、円形/角丸マスク）
9. リング上の2Dボクサーと肖像の配色連動（肌・髪・トランクス）
最終回答: 主要デザイン判断とGDDへの疑問点を簡潔に（1,500字以内）。`, { label: 'ui-designer:ui-design', phase: 'Specs' }),

  () => agent(`${COMMON}

## ロール: バランス担当（数理モデル検証）
docs/02_game_design.md の試合シミュレーション仕様とキャリア関連の数値を、**仕様書どおりに**スクラッチ実装して統計検証してください。
- 作業場所: ${WORK} の下の model_check フォルダ（リポジトリには実装を置かない）。Node 22 で実行。
- 検証項目（各1,000試合以上、能力差パターン別: 同格 / 小差 / 大差 / スタイル相性別）:
  - 決着分布（KO/TKO/判定/引き分け）と、能力差による勝率曲線（なだらかか、番狂わせが適度にあるか）
  - 1試合のtick数→等速での所要時間が1〜2分に収まるか
  - グラフ値の推移: 上下に振れて見ていて面白いか（振幅・反転回数・終盤の逆転頻度）、天井/床に張り付かないか、序盤で決まりすぎないか
  - 選択肢イベントの発生頻度（1試合あたり）
  - 可能なら、キャリア（育成→試合）を簡易シミュして試合数・世界王者到達率・プレイ時間見積り
- 仕様の曖昧・欠落箇所は自分で合理的に補って実装し、どこを補ったか記録する。
- 問題があれば具体的な修正案（式・係数）を出し、修正版で再シミュして改善を確認する。
レポートを **docs/test_reports/model_check_v1.md** に書く（スクリプトの要点・結果表・問題点・推奨修正値・補った仕様）。
最終回答: 推奨修正点（式/係数の具体値）と結果の要約を箇条書きで（2,000字以内）。`, { label: 'balance:model-check', phase: 'Specs' }),
])

// ---------------- Critique ----------------
phase('Critique')
const CRITIC_LENSES = [
  { key: 'consistency', lens: '整合性・網羅性: docs/02, 03, 04, test_reports/model_check_v1.md の間の矛盾、要件00の未カバー（特にスマホ最優先・縦持ち・単一HTML・肖像システム・ユーザー画像・セーブ書き出し）、実装者が迷う曖昧箇所、データ定義の欠落、Phase受け入れ基準が検証可能か、model_check の推奨修正が未反映の箇所' },
  { key: 'experience', lens: 'プレイヤー体験: スマホ縦持ち・片手で快適か（文字の読みやすさ、情報量、タップ数）、「ほぼ観戦」でも退屈しないか、20〜40分に収まるか、最初の5分で面白さが伝わるか、パラメータが見えることで判断が楽しくなっているか、肖像がキャラへの愛着を生むか、何度も遊びたくなるか、ユーモアとドラマ、原作に似すぎていないか' },
]
const critiquesRaw = await parallel(CRITIC_LENSES.map(c => () =>
  agent(`${COMMON}
${ADDENDUM}
## ロール: 設計レビュアー（観点: ${c.lens}）
docs/02_game_design.md, docs/03_tech_design.md, docs/04_ui_visual_design.md, docs/test_reports/model_check_v1.md をすべて読み、問題点を洗い出してください。
- 各 issue は具体的に（doc・該当箇所・問題・修正案）。high は「このまま実装すると破綻/要件違反/大きな手戻り」。
- open_questions_for_user: PMではなくユーザー本人の好みでしか決められない事項だけ（例: タイトル選択）。最大5個。PM/チームで決められることは issue の fix に書く。
ファイルは編集しないこと。`, { label: `critic:${c.key}`, phase: 'Critique', schema: CRITIC_SCHEMA })
))
const critiques = critiquesRaw.filter(Boolean)
const issues = critiques.flatMap(c => c.issues)
const userQs = critiques.flatMap(c => c.open_questions_for_user)
log(`批評: issue ${issues.length} 件（high ${issues.filter(i => i.severity === 'high').length}）`)

// ---------------- Revise ----------------
phase('Revise')
const reviseSummary = await agent(`${COMMON}
${ADDENDUM}
## ロール: リードゲームデザイナー兼ドキュメント統括（改訂担当）
以下の (1) 数理モデル検証の推奨修正、(2) レビュー指摘 を、docs/02_game_design.md, docs/03_tech_design.md, docs/04_ui_visual_design.md に反映して、3文書を相互に矛盾のない状態にしてください。
- high/medium はすべて対応。low は妥当なものを対応。対応しないものは理由を記録。
- model_check の推奨修正値は、レポートの再シミュ結果で改善が確認されたものを採用し、02 の数値を更新する。
- 02 の末尾に「改訂履歴」節を作り、v1.1 として主な変更点を箇条書き。
- 各文書の冒頭に「バージョン: v1.1 / 最終更新: 2026-11-07」を書く。

### (1) 数理モデル検証の要約
${modelSummary}

### (2) レビュー指摘（JSON）
${JSON.stringify(issues, null, 1)}

最終回答: 反映内容の要約、未対応とその理由、PMがユーザーに確認すべき事項（最大5個）を簡潔に（2,000字以内）。`, { label: 'lead-designer:revise', phase: 'Revise' })

return { base, votes, totals, synthSummary, techSummary, uiSummary, modelSummary, issueCount: issues.length, highIssues: issues.filter(i => i.severity === 'high'), userQs, reviseSummary }
