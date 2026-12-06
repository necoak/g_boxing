# PMO（Project Management Office）

最終更新: 2026-11-07（PM）

## PMO の役割
- 各ステップ（ワークフローの各フェーズ、実装タスク、品質ゲート、ユーザー判断）の **進捗・問題・課題を収集・整理** する。
- **全体工程と現在のステップ** が一目で分かる状態を維持する。
- 課題・リスク・要確認事項を **課題管理表** として一元管理する（起票・重大度・担当・対応・状態）。
- 進捗ダッシュボード（claude.ai の Dashboard。PM が `status.json` を反映）用のデータを **適宜更新** する。
- 遅延・停滞・ゲート未通過・未解決 high 課題があれば PM にエスカレーションする（返答の先頭に「⚠ エスカレーション」）。

## PMO がやらないこと
- 仕様・設計・コードの変更（それぞれのロールの仕事）。
- git commit / push（PM が行う）。
- `docs/00_requirements.md`・`docs/decision_log.md` の編集（PM 専任）。

## 情報源（収集元）
| 情報源 | 何が分かるか |
|---|---|
| `docs/dev_log.md` | 各ロールの作業記録 |
| `docs/decision_log.md` | 決定事項・提案（未判断の提案は課題として扱う） |
| `docs/test_reports/` | テスト・バランス検証・敵対的検証（ゲート）の結果 |
| `git log` | コミット＝完了した区切り |
| ワークフロー journal `C:\Users\necoak\.claude\projects\C--dev-g-boxing\0e70331e-0ae2-41c4-91a9-d76876de09a9\subagents\workflows\<runId>\journal.jsonl` | 実行中ワークフローのどのエージェント（label/phase）が started / result 済みか |
| PM からのメッセージ | ステップ開始・完了、ユーザー判断、新しい課題 |

## 成果物（PMO が書く）
| ファイル | 内容 |
|---|---|
| `docs/pmo/status.json` | ダッシュボードの唯一のデータ源（下記スキーマ厳守） |
| `docs/pmo/issues.md` | 課題管理表（人が読む版。status.json の issues と同内容） |
| `docs/pmo/reports/YYYY-MM-DD_HHMM.md` | 節目ごとの進捗レポート（任意。ゲート通過時・フェーズ完了時は必須） |

## status.json スキーマ（v1）
UTF-8、JSON。日時は JST の ISO 形式（例 `2026-11-07T19:45:00+09:00`）。文字列はすべて日本語でよい。

```jsonc
{
  "schema": 1,
  "meta": {
    "project": "g_boxing",
    "updatedAt": "2026-11-07T19:45:00+09:00",
    "updatedBy": "PMO",
    "currentStepId": "P0-4",          // steps[].id のいずれか（今まさに進行中の主ステップ）
    "headline": "企画書の統合中。次は設計3本と数理モデル検証。",   // 1文のサマリ
    "nextAction": "設計書完成後に G0 敵対的検証",                  // 次にやること 1文
    "waitingOnUser": "なし"                                          // ユーザー判断待ちの事項（なければ「なし」）
  },
  "steps": [                            // 全体工程。order 昇順。未来のステップも含めて全部
    {
      "order": 1,
      "id": "P0-1",                      // フェーズ-連番（P1-A/B/C のステップは旧フェーズ名の P1-n を使う。ID は変えない）
      "phase": "P0",                     // P0 | P1-A | P1-B | P1-C | P2 | P3 | R（07_phase_plan v1.0 のフェーズ。D-052）
      "phaseName": "企画・設計",
      "session": "P0",                   // そのステップを行うセッション（2026-11-07 追加、D-052）。phase と同じ。P1-C だけ「P1-C 前半」「P1-C 後半」に分かれる
      "name": "キックオフ・原作調査",
      "owner": "PM",                     // 担当ロール
      "status": "done",                  // todo | doing | done | blocked | skipped
      "progress": 100,                   // 0..100 の整数
      "startedAt": "2026-11-07T18:05:00+09:00",   // 未着手は ""
      "doneAt": "2026-11-07T18:20:00+09:00",      // 未完了は ""
      "deliverable": "docs/01_original_research.md",
      "note": ""
    }
  ],
  "issues": [                           // 課題・リスク・要確認・バグ
    {
      "id": "I-001",
      "kind": "要確認",                  // 課題 | リスク | 要確認 | バグ
      "severity": "medium",              // high | medium | low
      "status": "open",                  // open | doing | done | hold
      "title": "ゲームタイトルの決定",
      "owner": "ユーザー",
      "stepId": "P0-8",
      "raisedAt": "2026-11-07T19:45:00+09:00",
      "action": "企画書のタイトル候補からユーザーが選ぶ"
    }
  ],
  "gates": [                            // 品質ゲート G0・G1・G1b・G2・G3・G4（docs/05_process.md、G1b は 07 §2 P1-B）
    {
      "id": "G0",
      "name": "設計の敵対的検証",
      "stepId": "P0-7",
      "status": "pending",               // pending | running | passed | failed
      "high": "", "medium": "", "low": "",   // 確定指摘件数（未実施は ""）。数値は整数で
      "report": ""                       // docs/test_reports/adversarial_G0_*.md
    }
  ],
  "activity": [                         // 新しい順。最大 30 件
    { "at": "2026-11-07T19:45:00+09:00", "actor": "PMO", "text": "PMO 起動。工程表と課題表を作成" }
  ]
}
```

### ルール
- `steps` の `status: doing` は原則 1〜2 件。`meta.currentStepId` は doing のうち主たるもの。
- `progress` は done=100、todo=0。doing は根拠のある見積り（ワークフローなら完了エージェント数／総数 等）。
- 課題 ID・ステップ ID は一度振ったら変えない（削除せず status で閉じる）。
- 同じ内容を `docs/pmo/issues.md`（表形式）にも反映する。
- 書き終えたら `node tools/pmo/check_status.cjs` で検証する（スキーマと運用ルールの検査、issues.md の生成）。
- 2026-11-07（D-052）: `phase` を 07 のフェーズ（P0・P1-A・P1-B・P1-C・P2・P3・R）にし、`session` を追加した。各フェーズの末尾に「引継ぎ」ステップを置く。ダッシュボードのページは `phase` の文字列でまとめて表示するので、ページの変更は要らない（`session` は表示に使っていない）。

## 更新のタイミング
- ステップの開始・完了、ワークフローのフェーズ遷移、品質ゲートの開始・結果、ユーザー判断、新規課題の発生時（PM が PMO にメッセージで知らせる）。
- PMO 自身も更新のたびに情報源を見直し、PM が伝え忘れた変化（dev_log 追記、コミット、journal の進行）を拾う。

## ダッシュボード
- claude.ai の Dashboard: https://claude.ai/artifact/9b3Ej18xit1s5SSbidwFsd （PM が status.json をアップロードして反映）

## ダッシュボード同期手順（PM 用）
1. `Artifact` publish（`url`=ダッシュボード、`file_path`=docs/pmo/status.json、`asset: true`）→ 返ってきた `/_blob/<id>` を控える。
2. `node tools/pmo/sync-prep.mjs /_blob/<id> <scratchpad>/sync` で dataset 更新ドキュメント（meta/steps/issues/gates/activity）を生成。
3. `ArtifactData` batch で 5 つの `datasets/<id>` を update（各 `if_version` は前回の版。file_path で上の JSON を渡す）。
4. 古い `/_blob/<id>` を `Artifact` delete（`path`=旧 id）。
- ページ原本は `tools/pmo/dashboard_page.html`（変更したら `files/index.html` の `text` を更新）。
