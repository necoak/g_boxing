# ADR-0008 依存関係の方針と許可リスト（@types/node の追加）

- 状態: **承認**（2026-11-07）
- 決定者: テックリード（05 §5.1 で依存関係の方針を委譲されている）
- 関連: CLAUDE.md、D-015、03 §10.1、guidelines §8

## 背景
- 成果物は単一 HTML で、外部依存を持たない（00）。開発用の道具だけを devDependencies に入れる。
- D-015 で `typescript` と `@playwright/test@1.58.2` が認められた。
- ADR-0002 の型検査（`tools/`・`test/` を Node の型で検査）には `@types/node` が要る（無いと `node:test`・`process`・`node:fs` の import が型エラーになる）。

## 選択肢
| 案 | 評価 |
|---|---|
| A. `@types/node` を devDependency に足す | **採用**。型の定義だけで、実行時のコードは無い |
| B. `tools/`・`test/` を型検査から外す | テストと道具の誤り（引数の取り違えなど）を見逃す |
| C. Node の型を手書きの `.d.ts` で用意 | 保守の手間が大きい |

## 決定
- 実行時の依存（dependencies）は **0**。
- devDependencies の許可リスト: `esbuild`、`typescript`、`@playwright/test`（1.58.2）、**`@types/node`（22 系。Node の主版と合わせる）**。P1-A で固定した版は `esbuild` 0.28.2・`typescript` 7.0.2・`@playwright/test` 1.58.2・`@types/node` 22.20.7（追補 1。guidelines §8 P2）。
- 版は完全に固定（`^`・`~` なし）。`package-lock.json` をコミットし、`npm ci` で入れる。
- 追加の手続き: 本 ADR の許可リストを改訂する ADR を書き、テックリードが承認する。費用・外部サービス・公開が関わるものは PM に上げる。足す前に、自前で書けないか・メンテナンス・ライセンス（MIT・Apache-2.0・BSD・ISC）・推移的な依存・インストール時のスクリプトを確かめる（guidelines §8 P4）。
- 版を上げるのはフェーズの開始時か必要な修正があるときだけ。`npm run verify` を通し、dev_log に書く。
- 外部のサービス（CDN・解析・フォント・エラー収集）は使わない。
- Playwright のブラウザ（Chromium・WebKit、必要なら Firefox）は npm の依存ではなく、`@playwright/test` の機能で入れる。入れるブラウザを増やすのはテックリードと lead-qa で決める。

## 結果
- 良い点: 依存の追加が記録に残り、成果物に第三者のコードが入らない。
- 悪い点: 便利なライブラリ（性質ベースのテスト、スキーマ検証など）を使わず自前で書く手間 → 規模が小さいので許容する。
- PM への報告: `@types/node` の追加を TL 決定として decision_log に転記してほしい（D-015 の追補）。
- 03 との関係: 03 §10.1 の devDependencies に `@types/node` を足す（03 は改訂待ち）。

## 追補 1（2026-12-04、P1-A の開始。版の固定）
- 2026-12-04 に npm で確かめた最新の安定版で固定する: `esbuild` **0.28.2**、`typescript` **7.0.2**、`@types/node` **22.20.7**（22 系の最新）。`@playwright/test` は手元のブラウザのキャッシュ（`%LOCALAPPDATA%\ms-playwright`）と同じ **1.58.2** のまま（最新は 1.65.2 だが、上げるとブラウザを入れ直すことになる。上げるのはフェーズの開始時に `verify` を通してから）。
- **TypeScript 7（ネイティブ版）を選んだ理由と確かめたこと**: 型検査だけに使う（出力しない）。スクラッチで、ESM＋JSDoc の typedef（`import()` の型・`Record`・関数型）を `checkJs`・`strict`・`noImplicitReturns`・`lib: ["ES2022"]`・`types: []` で検査し、6.0.3 と同じ 5 つの誤り（存在しないプロパティ・引数の型・ES2024 の `Promise.withResolvers`・DOM の `document`・戻り値の抜け）を同じ位置で出すことを確かめた（終了コードは 7 が 1、6 が 2。どちらも 0 以外）。
- 戻す条件: T1a・T1b で JSDoc の書き方の差（6 では通る正しいコードが 7 で誤りになる、またはその逆）が出て、書き方で避けられないときは、テックリードの判断で `typescript` 6.0.3 に戻す（ほかの決定は変わらない）。
- 結果: guidelines §8 P2・03 §10.1 の「最新安定版」を上の値で読む。
