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
- devDependencies の許可リスト: `esbuild`、`typescript`、`@playwright/test`（1.58.2）、**`@types/node`（22 系。Node の主版と合わせる）**。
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
