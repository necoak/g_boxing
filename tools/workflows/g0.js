export const meta = {
  name: 'gboxing-g0',
  description: 'G0 敵対的検証（設計）: 観点別の攻撃者 5 名（SPEC と ORIG は 1 名にまとめる）→ 攻撃者ごとに反証役 2 名（05 §2 の「2〜3 名」の下限）が全指摘を検証 → 確定指摘を返す（レポートは返り値からサブPM が書く）。計 15 エージェント（D-054: おおむね 15 以内）。args で観点のまとめ方と回（再攻撃）を切り替える。前提: D-009（ゲート手順 05 §2）・D-017（時間要件の判定）・D-021（ワークフロー統制）・D-023/D-029/D-042（受け入れ基準）・D-025（GDD v1.2 を攻撃）・D-027（GDD 付録 C 採用）・D-028（対応下限）・D-043（P0-8a のユーザー回答: 時間要件の解釈・オート・男性のみ・実機は iPhone のみ）・D-044/D-045（REQ-029 の上限は演出で収める・早い決着は下限を問わない）・D-046（Android はエミュレーション＋CPU 低速化で判定）・D-053（v1.1 の扱い）・D-054（エージェント数）・D-055（選択肢の効き目の対処）・D-058・D-061（構造は P0・数値は P1-A、B-25 は勝率の差に一本化）',
  phases: [
    { title: 'Attack', detail: '観点別（SPEC+ORIG・REQ・BAL・UX・DATA）の攻撃者 5 名が設計を壊す' },
    { title: 'Verify', detail: '攻撃者ごとにレンズの異なる反証役 2 名が全指摘を独立に検証し、多数決で確定（1 対 1 は「同数」として PM 判断へ）' },
  ],
}

// ---------------------------------------------------------------------------
// 起動の args（すべて省略可）
//   round:        回（1 = 初回、2 以降 = 修正後の再攻撃）。既定 1
//   date:         レポートの日付（YYYY-MM-DD）。既定 '2026-11-07'（Date は使えないため args で渡す）
//   groups:       攻撃者 1 名ごとの観点のまとめ方。既定 [['SPEC','ORIG'],['REQ'],['BAL'],['UX'],['DATA']]（5 名）
//   viewpoints:   groups の代わりに観点の配列で指定すると、観点ごとに 1 名（再攻撃で一部の観点だけを攻めるとき。例 ['UX','BAL']）
//   focusIssues:  再攻撃で重点にする前回の確定指摘 [{ id, viewpoint, claim }]。修正済みと称する箇所を狙う
//   criteriaNote: REQ 観点に渡す受け入れ基準の状態（例: 'PI-006 は PM 承認済み（D-0xx）'）
//   maxIssues:    攻撃者 1 名あたりの指摘の上限。既定 12
//   workDir:      作業用フォルダ（リポジトリの外。例: そのセッションのスクラッチ）。省略時は OS の一時フォルダの下に作るよう指示する
//                 （07 §3: 台本にスクラッチのパスを固定しない）
//   modelCheckDir: BAL が使う試作エンジンの場所。既定 'tools/model_check'（リポジトリ）
// ---------------------------------------------------------------------------
const A = (typeof args === 'object' && args) ? args : {}
const ROUND = A.round || 1
const DATE = A.date || '2026-11-07'
const GROUPS = A.groups || (A.viewpoints ? A.viewpoints.map(v => [v]) : [['SPEC', 'ORIG'], ['REQ'], ['BAL'], ['UX'], ['DATA']])
const VIEWPOINTS = GROUPS.flat()
const FOCUS = A.focusIssues || []
const MAX_ISSUES = A.maxIssues || 12
const CRITERIA_NOTE = A.criteriaNote || '受け入れ基準の状態: docs/06_test_strategy.md §15.2 が確定分の正本（REQ-002・003・004・011・027・029・031・032・033・045・056 など。REQ-004 ④の選択肢の効き目は S-002 の B-25・B-27 と、D-055・D-056 の代替の物差し〔ピンチは KO・TKO 負けの率の差、チャンスは KO・TKO 勝ちの率の差、最良−最悪 ≥6pt・15pt 超は warn〕）。GDD 付録 C-9 のうち #2 B-07（≤6% のまま緩めない。「採点では劣勢」の表示は数値の代わりにならない）・#7 Phase1 のスコープ追加（選手プールを含む）・#8 Phase2 の相手 OVR（暫定値、P2 の冒頭に再校正）・#9 読み込み時の殿堂（Phase1 は置き換え＋確認ダイアログ）は D-057 で決定済み。#10 実況・解説を肖像の対象外にする件と REQ-023（トーンの比率）・REQ-051（絵柄）と PI-010（https の検証環境）は「ユーザー確認待ち」（PI-016・P0-8b）。未確定のものを確定として扱わないこと。ただし、未確定の案がユーザーの言葉（00）と食い違うこと自体は REQ の指摘にしてよい'
// レポートは、返り値からサブPM がこのパスに書く（D-054 でエージェント数を減らすため記録係を置かない）
const REPORT_PATH = ROUND === 1
  ? `docs/test_reports/adversarial_G0_${DATE}.md`
  : `docs/test_reports/adversarial_G0_${DATE}_r${ROUND}.md`

const WORK = A.workDir ? `${A.workDir}\\g0_r${ROUND}` : `OS の一時フォルダ（Windows なら %TEMP%）の下の g_boxing_g0_r${ROUND}`
// 企画ワークフローの数理モデル検証（GDD v1.0 時点）の試作エンジン。リポジトリに置いてある。v1.2 で数値が変わっていれば作業用フォルダにコピーして直して使う
const MODEL_CHECK = A.modelCheckDir || 'tools/model_check'

// 攻撃対象の文書（D-025: 企画オーナーが 03 §15・04 §13 の質問 29 件に回答した v1.2 を攻撃する。2026-11-08 に 02・03・04 とも v1.2 を確認済み）
const DOCS = [
  'docs/00_requirements.md（ユーザー確定要件・変更不可。攻撃の物差し）',
  'docs/01_original_research.md（原作の仕組みの要約。ORIG の物差し）',
  'docs/02_game_design.md（GDD v1.2）',
  'docs/03_tech_design.md（技術設計 v1.2）',
  'docs/04_ui_visual_design.md（UI 設計 v1.2）',
  'docs/05_process.md（プロセス・ゲート）',
  'docs/06_test_strategy.md（テスト戦略）',
  'docs/tech/guidelines.md と docs/tech/adr/（技術指針・ADR）',
  'docs/qa/risk_register.md・docs/qa/traceability.md・docs/qa/reviews/design_v1.1_2026-11-07.md（品質リスク・トレーサビリティ・P0-9 の机上レビュー）',
  'docs/test_reports/model_check_v1.md（数理モデル検証、GDD v1.0 時点）と tools/model_check/（試作エンジン。企画オーナーの v1.2 の試算 ld12〜14 を含む）',
  'docs/pm/archive/wf_556a2aa7-131/critic_*.md（企画ワークフローの批評。v1.2 で手当て済みのはずのもの）',
  'docs/decision_log.md・docs/pmo/issues.md（決定事項・既知の課題）',
]

const COMMON = `あなたはプロジェクト「g_boxing」（C:\\dev\\g_boxing。スマホ最優先・単一 HTML のボクシング人生シミュレーション）の品質ゲート G0（設計の敵対的検証）のメンバーです。
- プロジェクトのルールは CLAUDE.md に従う。ゲートの手順は docs/05_process.md §2。
- **git commit はしない。リポジトリのファイルは編集しない**（作業ファイル・検証用のスクリプトは ${WORK} の下に置く）。
- docs/dev_log.md・docs/decision_log.md・docs/pmo/ も編集しない（サブPM がまとめて記録する）。
- 今日の日付: ${DATE}。今回は G0 の第 ${ROUND} 回。出力はすべて日本語。
対象の文書:
${DOCS.map(d => '- ' + d).join('\n')}`

// ---------------------------------------------------------------------------
// 攻撃観点（05 §2 の観点表）と重点（high 5 件: I-004・I-007・I-014・I-019・I-035。I-010 は medium に下がったが REQ・BAL で引き続き攻撃）
// ---------------------------------------------------------------------------
const LENSES = {
  SPEC: {
    name: '仕様の矛盾・欠落・曖昧さ',
    how: '文書を精読し、具体的なケースを手計算する。02・03・04・06・技術指針の間の食い違い、実装者が迷う箇所、式の値域・単位・0 除算・境界、データ定義の欠落、状態遷移の抜けを探す。審査の致命的指摘（GDD 付録 A の 30 件、I-012）が本当に解消されているかも確かめる。',
    focus: [],
  },
  REQ: {
    name: 'ユーザー要件（00）の違反・未カバー',
    how: '00 の各要件と成果物を突き合わせる。docs/qa/traceability.md（REQ-001〜068）を手がかりに、設計に落ちていない要件、テストで検証できない要件、要件を黙って緩めている箇所を探す。',
    focus: [
      'I-010／QR-031: 「1 キャリア 20〜40 分（目安 15〜25 試合）」は D-043（00「前提確認 P0-8a」）で「倍速・スキップを自由に使った実プレイの目安。全試合等速での超過は許容、既定は等速」と確定した。GDD の時間モデル・受け入れ基準と D-017 の判定方法が、この解釈と合っているか（古い「全等速で 40 分以内」の基準が残っていないか）。「1 試合は等速で 1〜2 分」も合わせて確かめる（BAL と分担。REQ は要件の解釈の側から攻める）',
      'D-043 の追加・変更が設計に落ちているか: 試合中の選択肢の「オート」設定（試合前の作戦に沿って自動で選ぶ、既定は選択肢あり）、男性ボクサーのみ（性別選択なし）、実機確認は iPhone のみで Android はエミュレーション中心',
      'I-019／QR-008: Windows の Playwright WebKit では iOS Safari を再現できない空白が、06 の実機の回（S0〜S5）と自己診断で本当に埋まるか。https が必要な項目（I-025）の扱い。D-043 で実機は iPhone のみと確定し、D-046 で Android は Chromium のモバイルエミュレーション＋CPU 4 倍低速化で判定することになった（GDD の P1-M5・P1-P1 は v1.2 で書き換え）。Android（Chrome）の実機を一度も通さないまま公開することの穴（エミュレーションで拾えない故障。QR-048）が、残存リスクとして正しく扱われているか',
      '肖像の要件（00 キャラクター絵 1〜4）が、全キャラクター・全表示箇所・ユーザー画像・リングの配色まで設計に落ちているか',
    ],
  },
  BAL: {
    name: 'バランスの破綻・必勝法・退屈な最適解・時間目標の逸脱',
    how: `Node で実際にシミュレーションして攻撃する。${MODEL_CHECK} に企画段階の数理モデル検証の実装（engine.js・career.js など。GDD v1.0 時点）がある。リポジトリのファイルは編集せず、${WORK} の下の BAL フォルダにコピーし、GDD v1.1 の式・係数に合わせて直してから使う（直した箇所と、GDD が曖昧で補った箇所を必ず記録する）。各条件 1,000 試合以上。数値の主張には試行数と信頼区間（または P10〜P90）を付ける。`,
    focus: [
      'I-010／QR-031: D-043 で時間要件は「倍速・スキップを自由に使った実プレイで 20〜40 分」と確定した（全試合等速での 40 分超えは許容）。GDD の時間モデルに速度操作の使い方のモデル（例: 序盤の格下戦は ×2、タイトル戦は ×1、決着が見えたらスキップ）を置き、15〜25 試合のキャリアが 20〜40 分に収まるか（下限側: 速度操作を多用すると 20 分を大きく割らないか、上限側: 等速が既定のまま慣れていない人が 40 分を大きく超えないか）を数値で示す。全試合等速の値は参考として併記する',
      'I-007／QR-032: 選択肢が 0 回の試合の割合、1 試合の選択肢の平均（上限 最大 3 回・平均 2.0 回以下＝D-043）、作戦選択の重み（B-10b）と情報の価値（B-11）、支配戦略が無いこと（B-10a）。単純な必勝法（例: 常に同じ作戦、常に格下を選ぶ）が良い戦略の bot を上回らないか。D-043 の「オート」（試合中の選択肢を出さず試合前の作戦に沿って自動で選ぶ）が、選択肢ありに比べて大きく有利・不利にならないか',
      'D-047・D-055・D-058・D-061（既知・対処方針あり）: v1.1 ではピンチの最良−最悪が 0.5pt（目標 ≥6pt）だった。v1.2 の設計（ピンチの発火を G≤−30 に早める〔D-043 の最大 3 回・平均 2 回以下の範囲内〕＋効果を次のラウンドの終わりまで延ばす、勝負どころの支配の解消。GDD §4.1・§4.3）について、**GDD §4.3 の注と §13 に書かれた企画オーナーの最終の試算**（tools/model_check/choice_v11.mjs）を独立に再現する（v1.2 の最終の試算 ld15: B-25 はピンチ 10R 6.1・6R 8.7pt で目標内、勝負どころ 4.6／2.7pt とチャンス 3.5／4.6pt は未達で P1-A の課題〔既知〕。B-27 は勝負どころのガード 53%〔支配は解消〕、ピンチのクリンチ 60.8%〔境界〕、チャンスのラッシュ 38%）。**境界の項目（ピンチの B-27、B-07 の 8R〜10R）が本番の測り方（種類ごとに 5,000 場面以上、対の比較・共通乱数、10R と 6R）で目標を割らないか、未達の項目（勝負どころ・チャンスの B-25）に P1-A で届く手があるか**を攻撃する。B-25 は勝率の差（最良−最悪 ≥6pt）だけで合否を取る（D-061 で D-055・D-056 の代替の物差しは撤回。KO・TKO の率は報告だけ）。目標を緩めずにチャンスの選択を効かせる設計上の手があるかを示す（D-058: 「発火を早める」は D-043 に反するので候補から外し、持続の掃引は P1-A の手）。B-10a は選択なしで合否を取る（D-061）。ピンチの発火を早めたことで、B-06（選択肢の頻度）・1 試合の時間（120 秒）・ピンチの意味（追い込まれた場面）が崩れていないか',
      'I-016・B-07（判定と線の不一致。D-027・D-057 #2 で目標は ≤6%〔|最終 G|≥10 の判定〕、判定全体で 15% 以下。緩めない）: リードQA の確認では、選択肢を入れると 10R で 7.4% に悪化して目標を超える。**選択肢が B-07 を悪化させる仕組み**（どの選択肢の効果が線と採点を食い違わせるか）と、**目標を緩めずに直す手**（効果の配分・採点の係数・選択肢の効果の当て方など）を数値で示す。GDD §3.8 の「採点では劣勢」の表示は見せ方の補いで、数値の代わりにはならない（表示があることを理由に B-07 の超過を許さない）。達成は P1-A のバランス調整（G1 の条件）で確かめる',
      'I-030: 世界王者到達率（model_check_v1 では 0.2%、目標 15〜30%）とキャリア指標が GDD §13 の目標レンジに入るか。I-031: スタイル相性の有利不利が能力の水準で入れ替わらないか。どちらも v1.2 で解消済みとされているはずなので、本当に直っているかを数値で示す',
      'D-044／REQ-029: 判定まで進んだ試合の等速の実時間（選択・カウント・ラウンド間・判定の発表を含む）が 120 秒以内に収まるか。演出の短縮（2 回目以降のダウンのカウント・判定発表。config/timing.js の値）で、選択 3 回・ダウンが多い試合（6 回など）でも超えないか。分布（P50・P90・最大）を出す。KO などの早い決着は下限 1 分を問わない（D-045）',
      'KO 率・判定率・1 試合の時間・キャリア成績の分布が、GDD §13 の目標レンジに入るか。グラフが天井・床に張り付かないか、序盤で決まりすぎないか',
    ],
  },
  UX: {
    name: '分かりにくさ・操作不能・情報過多／不足・「見てるだけ」の退屈',
    how: '04 のワイヤーフレームと px の内訳を、実際の端末の可視領域で検算する。画面ごとにタップ数・文字量・文字サイズ・親指の届く範囲を数える。初めて遊ぶ人の最初の 5 分を、画面遷移どおりに頭の中でたどる。',
    focus: [
      'I-004／QR-001: 縦持ちの試合画面が、Safari をブラウザのまま使ったときの可視領域（390×664、iPhone SE 375×553）と 360×640 で、重なり・はみ出し・横スクロールなしに収まるか。04 §5.1 の tier（N・C・X）の切り替えと省略順で、線が動いた理由が読めるか',
      'I-007／QR-032: 「ほぼ観戦」で退屈しないか。倍速・スキップを常用されたとき（D-043 で時間要件は速度操作を自由に使う前提になった）、グラフのコア体験と判断の手応えが残るか。試合の前後の判断が、試合中の線の動きとして見えるか。「オート」設定（D-043）の切り替えの場所と、オートで観たときに判断の手応えが残るか',
      '片手操作（主要な操作が画面の下 45%）、タップ領域 44px 以上、ホバー依存なし、PC の横長レイアウトへの切り替え',
    ],
  },
  ORIG: {
    name: '原作・実在の作品・実在の団体と人物の複製・類似',
    how: '01 の原作の要約と 02・04 を突き合わせる。タイトル候補・架空団体名・略称・キャラクター名・イベント文・画面構成が、原作や実在のもの（ボクシング団体、選手、商標、他のゲーム）に似ていないかを確かめる。必要なら WebSearch で商標・実在の名称を確認してよい（検索は確認だけ。外部に何かを書き込まない）。',
    focus: [
      'I-015: タイトル候補（GDD §0.1）と架空団体名・ランキング名が、実在の団体・商標と衝突しないか（GDD 付録 C-5 で未確認のまま）',
      '画面レイアウト・演出・イベントの文章が、原作の固有の表現に寄っていないか（仕組みのレベルの借用は可）',
    ],
  },
  DATA: {
    name: 'ユーザー画像・セーブデータの扱い（容量・破損・移行・外部送信なし・file://）',
    how: '03 の保存・書き出し・画像の取り込みの設計と、技術指針・ADR を精読し、壊れ方を具体的な手順で示す。容量は数字で見積もる。',
    focus: [
      'I-014／QR-009: iOS Safari の 7 日削除（ITP）。03・04 の対策（ホーム画面追加の案内、書き出しの促し、navigator.storage.persist()）で、データが消えたことにも気づかない状況を本当に防げるか。残るリスクは何か（メイン PM がこの攻撃の結果を見て受け入れを判断する: pm_inbox PI-008）',
      'I-035／QR-049（high）: iOS ではホーム画面から起動したアプリと Safari のタブで保存領域が分かれる（ADR-0004 追補）。7 日削除の対策として「ホーム画面に追加」を勧める流れで、Safari のセーブがホーム画面のアプリから見えなくなる・二重に進む・どちらが最新か分からなくなる事故を、書き出し → 読み込みの移し方（env.standalone の判定、installFlow=exportFirst・importHint・transferredNotice。設計は docs/tech/reviews/03_tech_design_review_2026-11-07.md の TR-31 と guidelines §4.7、03 v1.2 への反映）で本当に防げるか。ホーム画面のアイコンを消すと保存領域も消える点の案内',
      'セーブの破損・途中で閉じたとき・版の移行・読み込んだセーブや画像の検証と無害化（innerHTML の禁止、名前の入力）、書き出しファイルの肥大（画像込み）、IndexedDB が使えない環境（file://、プライベートブラウズ）での縮退',
      '外部通信ゼロ（CSP、外部の読み込みが無いこと）が設計とテストで担保されているか',
    ],
  },
}

const ATTACK_SCHEMA = {
  type: 'object',
  properties: {
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          target: { type: 'string' },
          problem: { type: 'string' },
          evidence: { type: 'string' },
          fix: { type: 'string' },
          relatedIssue: { type: 'string' },
        },
        required: ['id', 'severity', 'target', 'problem', 'evidence', 'fix'],
      },
    },
    focusVerdicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: { focus: { type: 'string' }, broken: { type: 'boolean' }, summary: { type: 'string' } },
        required: ['focus', 'broken', 'summary'],
      },
    },
    notes: { type: 'string' },
  },
  required: ['issues', 'focusVerdicts'],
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
          verdict: { type: 'string', enum: ['refuted', 'confirmed', 'unverified'] },
          adjustedSeverity: { type: 'string', enum: ['high', 'medium', 'low'] },
          reason: { type: 'string' },
        },
        required: ['id', 'verdict', 'adjustedSeverity', 'reason'],
      },
    },
  },
  required: ['verdicts'],
}

// 反証役のレンズ（指摘 1 件につき 2 名＝05 §2 の「2〜3 名・観点の異なるレンズ」の下限。D-054 でエージェント数を抑えるため）
const VERIFIERS = [
  { key: 'evidence', lens: '原文の精読と再現: 指摘が引用する文書の該当箇所（file §節）を実際に開き、指摘が文書を正しく読んでいるか、別の節ですでに定義・対処されていないかを確かめる。数値・手順・計算は自分で再現する（手計算、または Node でスクリプトを書いて実行）。再現しなければ反証する' },
  { key: 'impact', lens: '影響と重大度: 実装者・プレイヤー・ユーザー要件（00）の立場で、指摘の影響と重大度が妥当かを判断する。誇張されていれば重大度を下げる。既知の課題（docs/pmo/issues.md、批評の指摘 docs/pm/archive/wf_556a2aa7-131/critic_*.md）の単なる再掲で新しい情報が無ければ、その旨を書く' },
]

const SEV_RANK = { high: 3, medium: 2, low: 1 }
const RANK_SEV = { 3: 'high', 2: 'medium', 1: 'low' }

function attackPrompt(group) {
  const focus = group.flatMap(vp => LENSES[vp].focus.map(f => `[${vp}] ${f}`))
    .concat(FOCUS.filter(f => group.includes(f.viewpoint)).map(f => `[${f.viewpoint}] 前回の確定指摘 ${f.id} の再攻撃: ${f.claim}（修正済みとされる箇所が本当に直っているか、直したことで別の箇所が壊れていないか）`))
  return `${COMMON}

## あなたのロール
攻撃者（Red Team）。観点 **${group.map(vp => `${vp}: ${LENSES[vp].name}`).join('／')}**。作った人とは独立に、設計の誤り・抜け・破綻を本気で探す。褒めない・遠慮しない。

## やり方
${group.map(vp => `- ${vp}: ${LENSES[vp].how}`).join('\n')}

## 重点（それぞれ「壊せたか」を focusVerdicts で必ず答える）
${focus.length ? focus.map((f, i) => `${i + 1}. ${f}`).join('\n') : '（観点全体を広く攻撃する）'}

## 受け入れ基準の扱い
${CRITERIA_NOTE}

## 指摘のルール
- id は観点ごとに「${group[0]}-01」のように、その指摘の観点の名前で連番（${group.join('・')}。反証役とレポートが参照する）。
- target には必ず「ファイル §節」を書く。根拠（evidence）には、引用・計算・再現手順・実行ログの要点を書く。根拠の無い指摘は反証される。
- 既知の未決事項（docs/pmo/issues.md の open 課題、03 §15、04 §13）をそのまま再掲しない。再掲するときは、既知の扱いでは足りない理由を書き、relatedIssue に課題 ID を書く。
- 指摘は最大 ${MAX_ISSUES * group.length} 件（観点ごとにおおむね ${MAX_ISSUES} 件）。high（このまま実装すると破綻・要件違反・大きな手戻り）から順に。
- severity: high＝破綻・要件違反・大きな手戻り、medium＝実装者が迷う・体験を損なう、low＝軽微。

## 出力
schema どおりの JSON。issues・focusVerdicts（重点ごとに broken と要約）・notes（攻撃の範囲と、時間の都合で見られなかった所）。`
}

function verifyPrompt(groupLabel, v, attack) {
  const vp = groupLabel
  return `${COMMON}

## あなたのロール
反証役（Verifier）。レンズ: **${v.lens}**
攻撃者（観点 ${vp}）の指摘を 1 件ずつ独立に検証し、誤り・誇張・再現しないものを反証する。攻撃者に同調しない。確証がなければ「unverified」とする。

## 判定
- refuted: 指摘が誤り、誇張で問題にならない、文書の別の箇所で既に対処済み、または再現しない（reason に根拠の箇所・計算を書く）
- confirmed: 自分のレンズで確かめて、指摘が正しい
- unverified: 確かめきれない
- adjustedSeverity: あなたが妥当と考える重大度（refuted でも書く）

## 検証する指摘（${attack.issues.length} 件。すべてに verdict を返す）
${JSON.stringify(attack.issues, null, 1)}

## 出力
schema どおりの JSON（verdicts に全 id）。`
}

function median(nums) {
  const s = nums.slice().sort((a, b) => a - b)
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0
}

// 確定の規則（05 §2）: 過半数の反証役が「反証できなかった」指摘だけを確定とする。
// unverified は「反証できなかった」側に数える。反証役の返事が 1 件も無い指摘は「検証なし」、
// 票が同数（反証役 2 名で 1 対 1、または欠けて割れた）の指摘は「同数」として別扱い（サブPM が判定案で扱いを提案し、PM が判断）。
function decide(issue, votes) {
  const n = votes.length
  const refuted = votes.filter(x => x.verdict === 'refuted').length
  const notRefuted = n - refuted
  let status
  if (n === 0) status = 'no-verifier'
  else if (notRefuted > n / 2) status = 'confirmed'
  else if (notRefuted * 2 === n) status = 'tie' // 同数。黙って反証にしない
  else status = 'refuted'
  const keep = votes.filter(x => x.verdict !== 'refuted').map(x => SEV_RANK[x.adjustedSeverity] || SEV_RANK[issue.severity])
  const finalSeverity = status === 'confirmed' && keep.length ? RANK_SEV[median(keep)] : issue.severity
  return { ...issue, status, finalSeverity, votes: votes.map(x => ({ by: x.by, verdict: x.verdict, sev: x.adjustedSeverity, reason: x.reason })) }
}

// ---------------------------------------------------------------------------
// Attack → Verify（攻撃者ごとに、その指摘を反証役 2 名へ流す）
// ---------------------------------------------------------------------------
phase('Attack')
log(`G0 第 ${ROUND} 回: 攻撃者 ${GROUPS.length} 名（${GROUPS.map(g => g.join('+')).join('・')}）、反証役 ${GROUPS.length * VERIFIERS.length} 名、再攻撃の重点 ${FOCUS.length} 件`)

const results = await pipeline(
  GROUPS,
  (group) => agent(attackPrompt(group), { label: `attacker:${group.join('+')}`, phase: 'Attack', schema: ATTACK_SCHEMA })
    .then(r => ({ vp: group.join('+'), attack: r || { issues: [], focusVerdicts: [], notes: '攻撃者の出力なし（失敗）' }, failed: !r })),
  async (x) => {
    if (!x.attack.issues.length) return { ...x, decided: [] }
    const vr = await parallel(VERIFIERS.map(v => () =>
      agent(verifyPrompt(x.vp, v, x.attack), { label: `verifier:${x.vp}:${v.key}`, phase: 'Verify', schema: VERIFY_SCHEMA })
        .then(r => r ? r.verdicts.map(d => ({ ...d, by: v.key })) : [])
    ))
    const all = vr.flat()
    const decided = x.attack.issues.map(iss => decide(iss, all.filter(d => d.id === iss.id)))
    return { ...x, decided }
  },
)

const rows = results.filter(Boolean)
const decided = rows.flatMap(r => r.decided)
const confirmed = decided.filter(d => d.status === 'confirmed')
const count = (sev) => confirmed.filter(d => d.finalSeverity === sev).length
const summary = {
  round: ROUND,
  viewpoints: VIEWPOINTS,
  groups: GROUPS.map(g => g.join('+')),
  attackersFailed: rows.filter(r => r.failed).map(r => r.vp),
  raised: decided.length,
  confirmed: { high: count('high'), medium: count('medium'), low: count('low') },
  refuted: decided.filter(d => d.status === 'refuted').length,
  noVerifier: decided.filter(d => d.status === 'no-verifier').map(d => d.id),
  tie: decided.filter(d => d.status === 'tie').map(d => d.id),
}
log(`確定: high ${summary.confirmed.high} / medium ${summary.confirmed.medium} / low ${summary.confirmed.low}（指摘 ${summary.raised}、反証 ${summary.refuted}、同数 ${summary.tie.length}）`)

// レポートはサブPM が返り値から REPORT_PATH に書く（記録係のエージェントは置かない。D-054）。
// レポートに書くこと: 対象の文書と版、手順（攻撃者と反証役の数、unverified は反証できなかった側、同数は PM 判断）、集計、
// 重点の結果（focusVerdicts。I-004・I-007・I-014・I-019・I-035 と I-010 との対応）、確定指摘（重大度順、票）、付録（反証・同数・検証なし・notes）、
// ゲート通過条件（05 §2）との照合（事実だけ。合否の判定案はサブPM、承認はメイン PM）
return {
  summary,
  reportPath: REPORT_PATH,
  confirmed: confirmed
    .sort((a, b) => SEV_RANK[b.finalSeverity] - SEV_RANK[a.finalSeverity])
    .map(d => ({ id: d.id, severity: d.finalSeverity, raisedAs: d.severity, target: d.target, problem: d.problem, evidence: d.evidence, fix: d.fix, relatedIssue: d.relatedIssue || '', votes: d.votes })),
  others: decided.filter(d => d.status !== 'confirmed').map(d => ({ id: d.id, status: d.status, severity: d.severity, target: d.target, problem: d.problem, votes: d.votes })),
  focus: rows.map(r => ({ group: r.vp, failed: r.failed, focusVerdicts: r.attack.focusVerdicts, notes: r.attack.notes || '' })),
}
