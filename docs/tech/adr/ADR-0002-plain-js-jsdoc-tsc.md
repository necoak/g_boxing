# ADR-0002 素の JavaScript（ESM）＋JSDoc＋tsc による型検査

- 状態: **承認**（2026-11-07）
- 決定者: テックリード（D-007・D-015 を記録し、型検査の設定を決めたもの）
- 関連: CLAUDE.md、D-007、D-015、03 §10.1・§13、guidelines §5.4

## 背景
- ソースは `src/` の ES Modules（素の JavaScript＋JSDoc）と決まっている（D-007）。コアは Node でそのまま動かしたい。
- 型の誤りを早く見つけたい。D-015 で `typescript`（`tsc --noEmit` の型検査だけ）を devDependency に認めた。
- 03 §10.1 は `jsconfig.json` 1 本（lib に DOM を含む）で `src`・`tools`・`test` をまとめて検査する案だが、①core に DOM の型が混ざっても検出できない ②`tools`・`test` は `node:test`・`process` を使うので Node の型が無いと型エラーになる。

## 選択肢
| 案 | 内容 | 評価 |
|---|---|---|
| A. 素の JS＋JSDoc＋`tsc --noEmit --checkJs`（設定を 3 つに分ける） | ビルド不要で Node・ブラウザで動く。型は検査だけ | **採用** |
| B. TypeScript で書いて esbuild で変換 | 型の表現力が高い | Node で直接動かせない（変換が要る）。D-007 と違う |
| C. 型検査なし | 道具が要らない | 規模とエージェント並行開発で誤りが増える |

## 決定
- すべての `.js` に `// @ts-check` と JSDoc。型は `core/types.js` の typedef を import して使う。
- 型検査の設定を 3 つにする（`npm run lint` で 3 つとも実行）:
  - `tsconfig.core.json`: 純粋な層（config・data・core・match・portrait の `render.js` 以外・`*.calc.js`）。`lib: ["ES2022"]`、`types: []`。**DOM の型が無いので、core で DOM を使えば型エラーになる**。
  - `tsconfig.web.json`: `src/**`。`lib: ["ES2022","DOM","DOM.Iterable"]`。
  - `tsconfig.node.json`: `tools/**`・`test/**`。ただし `tools/model_check/`・`tools/workflows/`・`tools/pmo/`・`tools/handover/`（既存の道具。試作・ワークフローの台本・PMO の補助で、規約の対象外）と、lint の規則のテスト用のわざと違反した入力（`test/tools/fixtures/check/**`）を除く（2026-12-04 に足した。P0 の後にできたフォルダで、本番の規約で書かれていないため）。`types: ["node"]`（`@types/node` を足す。ADR-0008）。
- 共通: `strict`、`checkJs`、`allowJs`、`noEmit`、`noImplicitReturns`、`noFallthroughCasesInSwitch`、`module: ESNext`、`moduleResolution: Bundler`、`skipLibCheck`。
- `lib` を `ES2022` に固定するのは、下限のブラウザ（ADR-0007）で使えない新しい組み込み（ES2023 以降）を型の段階で止めるため。
- `@ts-ignore` は禁止、`@ts-expect-error` は理由のコメント付きで可。

## 結果
- 良い点: core の DOM 依存と新しすぎる API が型の段階で見つかる。Node・ブラウザで変換なしに動く。
- 悪い点: JSDoc の型は TypeScript より書きにくい。DOM の新しい API（`navigator.wakeLock` など）は DOM の型に入っているので、下限の判定は `tools/check.mjs` の禁止リストと機能検出（guidelines §2.2・§2.3）で補う。
- 03 との関係: 03 §10.1 の `jsconfig.json` 1 本の案を置き換える（03 は改訂待ち）。
