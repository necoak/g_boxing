# ADR-0007 対応ブラウザの下限とビルドのターゲット

- 状態: **承認**（2026-11-07。要件 00 への記載は PM 判断）
- 決定者: テックリード
- 関連: 00「対応端末・配布」、03 §10.2、06 §7・§17 D-6、guidelines §2、QR-016

## 背景
- 00 は iPhone（Safari）と Android（Chrome）の両方を最優先とするが、OS・ブラウザの版の下限を定めていない。
- 03 §10.2 の esbuild のターゲットは `es2020`・`safari15`・`chrome100`。ただし **esbuild のターゲットは構文しか変換しない**ので、`structuredClone`・`Array.prototype.at`・`Object.hasOwn`（Safari 15.4）のような API が混ざると、古い iOS で起動しない（QR-016）。下限を決めないと、検査も判定もできない。
- 端末の事情（2026-11 時点）: iOS 15 までしか上がれない iPhone は 2015〜2016 年発売の機種（6s・7・初代 SE）。iPhone 8・X は iOS 16 が最後。Android の Chrome は自動で更新され、Android 10 以上なら現行の Chrome が入る。

## 選択肢
| 案 | 評価 |
|---|---|
| A. iOS 15.0・Chrome 100（03 の前提） | 対象は広いが、`100dvh`・`structuredClone` などが無い版まで分岐と検証が要る。実機で確かめる手段も無い |
| B. **iOS 16.4・Chrome 120** | **採用**。iPhone 8 以降を含む。16.4 で `dvh`・`structuredClone`・`at()`・`navigator.audioSession` などがそろう |
| C. 最新の 2 版だけ | 検証は楽だが、更新していない利用者を切り捨てる |

## 決定
- 下限: **iOS／iPadOS Safari 16.4**、**Android Chrome 120**、PC の Chrome・Edge 120、Firefox 128 ESR、macOS Safari 16.4。検証の中心は最新版（実機）。区分と検証の仕方は guidelines §2.1。
- esbuild の `target`（JS・CSS）: `['es2022', 'safari16.4', 'chrome120', 'edge120', 'firefox128']`。
- API の下限は、①tsc の `lib: ES2022`（ADR-0002）②`tools/check.mjs` の禁止 API リスト（guidelines §2.2）③機能検出してから使う API の一覧（guidelines §2.3）の 3 つで縛る。
- アプリ内ブラウザ（LINE など）は対象外とし、Safari・Chrome で開くよう案内する（文言は 04）。

## 結果
- 良い点: 下限が数値で決まり、静的検査と型で守れる。互換のための分岐が減る。
- 悪い点: iOS 16.3 以下の端末は保証しない。WebKit の E2E は最新の WebKit なので、下限の版の動作は自動では確かめられない → 手元に古い端末があれば実機で確認する（06 §7.2）。
- PM への報告: 下限は利用者の範囲に関わるので、00 に書くかを PM が決める（guidelines §11.3 U-2、06 §17 D-6）。
- 03 との関係: 03 §10.2 のターゲット（`safari15`・`chrome100`）を置き換える（03 は改訂待ち）。

## 追補（2026-11-07、D-043）
- ユーザーの実機は iPhone（iOS 16.4 以上）だけと確定した。ADR-0013 の「15.4 に下げる」条件には当たらないので、**下限は iOS 16.4 のまま確定**。
- Android は実機が無い。下限（Chrome 120）は変えず、検証は Chromium のモバイルエミュレーションと CPU 4 倍の低速化の計測で行う（D-046。条件は ADR-0014 §6）。Android 固有の挙動は残存リスク（ADR-0014 §2）。Android Emulator は当面使わない（導入はユーザー判断。P0-8b）。
