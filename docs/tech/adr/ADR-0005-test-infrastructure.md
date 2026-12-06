# ADR-0005 テスト基盤: node:test（組み込みカバレッジ）＋Playwright（Chromium・WebKit のモバイルエミュレーション）

- 状態: **承認**（2026-11-07）
- 決定者: テックリード（D-015 と 03 §11 の判断を記録し、カバレッジの計測方法を決めたもの）
- 関連: CLAUDE.md、D-015、03 §11、06 §5・§7、guidelines §7・§10、I-019

## 背景
- コアは Node で動く純粋な層（ADR-0003）なので、ユニットと大量シミュは Node で回せる。
- 画面・保存・ライフサイクル・レイアウトはブラウザで確かめる必要がある。最優先は iPhone の Safari と Android の Chrome。開発機は Windows 11。
- ユニットテストの充足をモジュール別のカバレッジで判定したい（05 §5）。

## 選択肢
| 案 | 評価 |
|---|---|
| A. `node:test`＋`node:assert/strict`、カバレッジは Node の組み込み（`--experimental-test-coverage`）、E2E は `@playwright/test` | **採用**。依存が最小（Playwright だけ） |
| B. Vitest・Jest | 依存が大きい。ESM・カバレッジの設定が増える |
| C. c8・nyc でカバレッジ | 依存が増える。Node の組み込みで足りる |
| D. jsdom で DOM のユニットテスト | 依存が増え、本物のブラウザとの差が出る。DOM は E2E で確かめ、DOM に依存しない計算を純粋なモジュール（`*.calc.js`）に切り出す |

## 決定
- ユニット: `node --test`（`test/unit/**/*.test.js`）。性質ベースは依存を足さずシードのループで書く（guidelines §7.3）。段階 quick／full を `TEST_TIER` で切り替える。
- カバレッジ: `--experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/lcov.info` で出し、`tools/coverage.mjs` がモジュール別の下限（guidelines §7.1）で判定する。Node 22.23.4 で次を確認した（2026-11-07）:
  - 全体の閾値フラグ（`--test-coverage-lines` など）は動くが、全体の値しか見ない → モジュール別は lcov を自前で集計する。
  - **テストが import しないファイルは表に出ない** → 対象ファイルを列挙して、無いものは 0% とする。
  - lcov の `SF:` は Windows では `\` 区切り → `/` に直して照合する。
  - `--test-reporter` は複数指定できる（画面用の `spec` と `lcov` を同時に出せる）。
- E2E: `@playwright/test@1.58.2`（手元のブラウザのキャッシュと同じ版）。プロジェクトは 03 §11.4＋06 §7.1（iPhone 相当は WebKit、Android 相当は Chromium、PC、file://）。全テスト共通のフィクスチャで、コンソールエラー・ページの例外・外部への要求・CSP 違反がそれぞれ 0 件であることを確かめる（guidelines §4.1 N3）。
- 性能の合否は Chromium で決める（CDP の CPU 低速化・`Performance.getMetrics` が使える）。WebKit は「エンジンとして例外なく動く」ことの確認に使う。
- **Windows の WebKit は iOS Safari ではない**（I-019）。iOS 固有の挙動（音の解除・消音スイッチ・ITP・ホーム画面・ピンチ・実際の高さ）は実機（ユーザー）と自己診断（`?selftest=1`）で判定する。

## 結果
- 良い点: 依存は Playwright だけ。Node の版を上げればカバレッジも上がる。
- 悪い点: Node の組み込みカバレッジは実験的な機能で、表示や挙動が版で変わりうる → `tools/coverage.mjs` は lcov だけに依存させる。Node の版を上げるときは確認する。
- 03 との関係: 03 §11 と同じ道具。カバレッジの計測と充足の基準は 03 に無いので guidelines §7 で追加した（03 は改訂待ち）。
