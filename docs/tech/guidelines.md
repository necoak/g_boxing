# 技術指針（テックリード）

- 版: **v1.7**（2026-12-05。T1b のコードレビューから: §4.3 D3・§4.4 V3・§5.6・§7.1。**v1.7 の追補**〔13:55〕: §5.2・§5.6。**追補 2**〔16:41〕: §5.2。**追補 3**〔19:29〕: §4.1 N2 ③・§4.3 D1・§5.2（T1a-3 のレビュー）。**追補 3 の追い**〔12/06 01:28〕: §4.1 N2 ③・§4.3 D1・§5.2（リードQA の T1a-4 の DoR）。**追補 4**〔12/06 05:19〕: §4.9（新設）・§4.1 N2 ③・§4.3 D1・§5.2（T1a-4 のコードレビュー）。**追補 4 の追い**〔12/06 05:35〕: §4.9（類が外すのは道具の網の穴の指摘だけ）。**追補 4 の追い 2**〔12/06 13:50〕: §4.9 の類 F・G、T1a-5 を 5a・5b に（D-071）。**追補 4 の追い 3**〔12/06 15:58〕: §4.9 の類 F・G（T1a-5a のコードレビュー）。**追補 4 の追い 4**〔12/06 16:04〕: §5.2 の LINT-08 に Temporal。変更履歴の最終行）
- 作成: テックリード（`tech-lead`。05 §5 で技術判断を委譲されたロール）
- 参照した版: 00（19:54）、02 GDD v1.0（20:34）、03 技術設計 v1.0（21:03）、04 UI設計 v1.0（21:15）、05（21:17）、06 テスト戦略 v0.9 ドラフト（21:40）、`docs/qa/risk_register.md` v0.9、`docs/pmo/issues.md`（21:09）
- 位置づけ: 開発者・レビュアー・QA が守る**非機能・セキュリティ・保守性・テストのしやすさ・ユニットテストの充足基準**の正。個々の判断の理由は ADR（`docs/tech/adr/`）に書く。
- 他の文書との関係:
  - **03 技術設計**: モジュール・API・データ形式の正。本書と 03 v1.0 が食い違う箇所は、本書を正として 03 を改訂する（改訂待ちの一覧は §11 と `docs/tech/reviews/03_tech_design_review_2026-11-07.md`）。03 は企画ワークフローの改訂中のため、それまで本書と ADR が先行する。
  - **06 テスト戦略**（リードQA）: テスト全体・システム・受け入れ側の正。本書はユニットテストの充足と技術的な非機能・セキュリティの基準を持つ（05 §5.3）。性能予算は 06 §8 の案を本書で数値として確定し、06 と同じ値を使う。
  - **GDD・04**: 数値（ルール）と見た目の正。本書は「どう作り、どう確かめるか」だけを決める。
- 変更の手続き: 数値・規則の変更はテックリードが本書を更新し、理由を ADR か変更履歴に書き、dev_log に記録する。リードQA の文書（06）に関わる変更は、先に lead-qa と合意する。

---

## 0. 要約（主要な数値）

| 区分 | 項目 | 予算・基準 | 確かめ方 |
|---|---|---|---|
| サイズ | `dist/index.html`（生） | Phase1 **1.0MB 以下**（警告 0.8MB）／最終 **1.5MB 以下**（警告 1.2MB） | `npm run lint`（ビルド後の dist 検査） |
| サイズ | 同（gzip -9） | Phase1 **300KB 以下**／最終 **450KB 以下** | 同上（`node:zlib`） |
| 起動 | 読み込み開始 → `app:ready` | PC 1.0 秒、Chromium の CPU 4 倍低速化 **3.0 秒**（Android の実機は無い。D-043） | QE-13、自己診断（iPhone 実機。DEV-11） |
| 描画 | 試合画面 | 中位相当（CPU 4 倍）平均 **45fps 以上**・最悪 1% のフレーム時間（p99）33ms 以内／PC 平均 58fps 以上／低位相当（CPU 6 倍）は軽量モードで平均 30fps 以上 | E2E-11、DEV-11 |
| 応答 | タップ → 画面の変化 | 100ms 以内。長いタスク: 200ms 以上 0 件、50ms 以上は 1 試合 3 件以内 | QE-13（longtask） |
| メモリ | JS ヒープ | 試合中 **40MB 以下**（暫定）、30 分相当の連続プレイで増加 **10MB 以内** | E2E-11・soak（CDP） |
| メモリ | Canvas の裏の画素（全 Canvas の合計） | 常時 **40MB 以下**、画像の取り込み中の一時増加 24MB 以下 | `__game.debug.perf()` |
| 保存 | 肖像画像 1 枚 | 256×256 JPEG、**48KB を目標に圧縮・上限 50KB** | E2E-08（P1-D2） |
| 保存 | 画像の合計 | IndexedDB **100 枚・500 万バイト以下**（80 枚で警告）／localStorage 縮退時 **100 万文字以下** | ユニット（ImageStore）、QE-06 |
| 保存 | セーブ本体 | **40 万文字未満**（警告 30 万）。読み込み時の拒否は 100 万文字超 | ユニット、QS-05 |
| 保存 | 書き出しファイル | 画像 10 枚で 1MB 以下、画像 100 枚で **8MB 以下**。読み込める上限 20MB | export.test、QE-10 |
| 互換 | 下限 | **iOS Safari 16.4**、**Android Chrome 120**、PC Chrome/Edge 120、Firefox 128 ESR、macOS Safari 16.4 | ADR-0007、§2 |
| 通信 | 外部への要求 | **0 件**（CSP＋静的検査＋E2E 監視＋オフライン完走） | §4.1 |
| テスト | ユニットのカバレッジ | core 全体 行 90%・分岐 80% 以上。モジュール別の下限は §7.1 | `npm run check` |

---

## 1. 非機能の予算

数値は Phase1 の T2（試合コア）のベンチと実機 S0・S1（06 §7.3）の結果で見直し、v1.1 で確定する。「暫定」と書いたものは、計測で根拠が得られるまで**超えたら報告**（不合格にしない）とする。それ以外は超えたら不合格。

### 1.1 単一 HTML のサイズ
| 項目 | Phase1 | Phase2 | Phase3（最終） | 超えたら |
|---|---|---|---|---|
| 生のバイト数（1MB = 1,000,000 バイト） | 警告 0.8MB／失敗 1.0MB | 警告 1.0MB／失敗 1.3MB | 警告 1.2MB／失敗 1.5MB | 警告: dev_log に内訳を書く／失敗: `npm run lint` が落ちる |
| gzip（`zlib.gzipSync(level 9)`） | 失敗 300KB | 失敗 380KB | 失敗 450KB | 同上 |
- 根拠: 回線（本番は静的ホスティングで gzip 配信）では gzip の大きさ、解析・コンパイルの時間では生の大きさが効く。内訳の見込みは、コード 250〜400KB、文言・名前 50KB、肖像パーツの SVG 生成関数 100KB、CSS 40KB、アイコン PNG（base64）40KB で Phase1 は 0.5〜0.7MB。
- 内訳の出し方: `tools/build.mjs` は esbuild の `metafile` からモジュールごとの大きさの上位 20 件を表示し、`dist/build-report.json` に書く（コミットしない）。
- 段階（Phase）は `config/version.js` の `PHASE` で切り替える。
- 03 §10.2 の「警告 1.5MB／失敗 3MB」は本表に置き換える（03 は改訂待ち）。

### 1.2 起動から操作できるまで
- 定義: `performance.timeOrigin`（読み込み開始）から、`app/boot.js` が最初のシーン（タイトルまたは試合の再開）を表示して入力を受け付けた時点に打つ `performance.mark('app:ready')` まで。`__game.ready` もこの時点で解決する。
| 環境 | 予算 | 測り方 |
|---|---|---|
| PC（desktop-chromium、低速化なし） | 1.0 秒以内 | E2E。5 回の中央値 |
| 中位スマホ相当（Chromium、CDP `Emulation.setCPUThrottlingRate(4)`） | **3.0 秒以内** | E2E（QE-13）。5 回の中央値 |
| iPhone 実機（ユーザーの端末） | 2.5 秒以内 | 自己診断（`?selftest=1`）に表示（DEV-11）。Android の実機は無い（D-043）ので、中位 Android 相当の判定は CPU 4 倍の Chromium で行う |
- ImageStore のプローブ（IndexedDB の open）は最大 2 秒待つ設計（03 §5.1）なので、**起動を待たせない**: タイトルの表示はプローブの完了を待たず、画像が要る画面に入るときに待つ。

### 1.3 フレームレートと応答
| 項目 | 予算 | 測り方 |
|---|---|---|
| 試合画面（中位相当: CPU 4 倍低速化。pixel7-chromium 412×915・DPR 2.625、12R の試合を ×1 と ×2 で各 30 秒、演出モード自動） | 平均 45fps 以上、最悪 1% のフレーム時間（p99）33ms 以内（02 v1.1 の P1-P1。06 §8）。軽量モードに切り替わった状態で満たせば合格。同じ条件で予報 200 本が 1.5 秒以内 | E2E-11（Chromium のみ。WebKit には低速化の手段が無い） |
| 試合画面（PC、低速化なし） | 平均 58fps 以上 | E2E-11 |
| 試合画面（低位相当: CPU 6 倍） | 軽量モードに自動で切り替わり、平均 30fps 以上 | E2E-11 の追加ケース |
| 中位 Android（GDD P1-P1） | 平均 45fps 以上。**Android の実機は無い（D-043）ので、CPU 4 倍の Chromium の値で判定する**（P1-P1 の書き換えは PM・企画オーナー。ADR-0014） | E2E-11 |
| iPhone 実機 | 平均 45fps 以上（参考値として記録） | DEV-11 |
| 長いタスク（試合中） | 200ms 以上 0 件、50ms 以上は 1 試合 3 件以内 | QE-13（`PerformanceObserver` の `longtask`。Chromium） |
| タップの応答 | 100ms 以内（入力 → 次のフレームで見た目が変わる） | QE-13 |
| シーンの切り替え | 300ms 以内 | QE-13 |
- **CPU 4 倍を中位 Android の代わりにする条件**（ADR-0014 §6）: ①端末のエミュレーションのビューポートと DPR（Pixel 7 なら 2.625）で回す ②PC の速さを毎回記録する（低速化なしの固定シード `simulateFight` 200 本の時間）。基準の PC から ±30% 以上ずれたら倍率をその比で直す ③合格は平均 45fps、目標は 50fps（45〜50 は warn で報告）④iPhone 実機の fps を参考値として残す。CPU の低速化では GPU・メモリ帯域・発熱は再現できない。
- fps は `platform/perf.js` が rAF の間隔から計算する（一時停止中・非表示中のフレームは除く）。`__game.debug.fps()` は `{avg, p95FrameMs, p99FrameMs, frames, mode:'full'|'lite'}` を返す。

### 1.4 計算時間
| 処理 | 予算 | 備考 |
|---|---|---|
| 画面の試合 1 本（12R、record='full'） | 中位で 5ms 以下 | `sim bench` と `__game.debug.bench()` |
| 予報 200 本 | 中位 1.5 秒以内（超えたら 100 本に自動で減らす）、PC 0.5 秒以内 | 時間分割の 1 区切りは 8ms 以内 |
| 答え合わせ 500 本 | 裏の計算で 5 秒以内。計算中のタップの応答 100ms 以内 | 同上 |
| セーブの書き込み（`JSON.stringify`＋チェックサム＋`setItem` 2 回） | Phase1 10ms 以内、Phase3 30ms 以内（中位相当） | ユニットの計時（参考値）と QE-13 |
| 画像の取り込み（4000×3000 → 256×256 JPEG） | 実機 2 秒以内 | DEV-05 |
| 書き出しの準備（画像 100 枚）／読み込み | 2 秒以内／5 秒以内（中位相当） | QE-10 |
| バランスシミュ（Node） | `sim smoke` 30 秒以内、`sim accept --phase 1` 10 分以内（`--workers` 使用） | `npm run check`／`verify` |

### 1.5 メモリ
| 項目 | 予算 | 測り方 |
|---|---|---|
| JS ヒープ（GC 後）: タイトル | 15MB 以下（暫定） | CDP `HeapProfiler.collectGarbage` → `Performance.getMetrics` の `JSHeapUsedSize` |
| JS ヒープ（GC 後）: 試合中 | 40MB 以下（暫定） | 同上 |
| 30 分相当の連続プレイ | JS ヒープの増加 10MB 以内。DOM ノード数・イベントリスナー数の増加 5% 以内。AudioNode が増え続けない | E2E-11 の長時間部分・`npm run soak` |
| DOM ノード数（試合画面） | 2,000 以下 | `Performance.getMetrics` の `Nodes` |
| Canvas の裏の画素の合計（表示・オフスクリーンの全 Canvas の `width×height×4` の和） | 常時 40MB 以下 | `__game.debug.perf().canvasBytes`（`ui/canvas/surface.js` が登録簿を持つ） |
| 画像の取り込み中の一時増加 | 作業 Canvas は長辺 2048（最大 16.8MB）＋出力。終わったら `width=height=0` にして手放す | ユニットでは測れないので DEV-05 とコードレビュー |
| 同時に鳴る声部 | 16 以下（GDD §11.1）。鳴り終わったノードは切り離す | QE-08、UI-S2 |
- iOS Safari は Canvas の合計メモリに上限があり、超えると Canvas が描けなくなる。DPR 上限（標準 2、軽量 1。03 §5.7）と上の 40MB を守る。1 枚の Canvas は 16.7M 画素を超えない。

### 1.6 保存容量
| 項目 | 予算 | 超えたとき | 確かめ方 |
|---|---|---|---|
| 肖像画像 1 枚 | 256×256 の JPEG。品質 0.85 → 0.75 → 0.65 の順に、**48KB 以下**になる最初の品質を使う。上限 50KB（P1-D2） | 0.65 でも 50KB を超えたら取り込みを失敗にする（256×256 では通常起きない） | E2E-08、ユニット（品質の段の選択） |
| 画像の枚数と合計（IndexedDB） | **100 枚以下かつ合計 5,000,000 バイト以下**。80 枚で警告 | `put` の前に `usage()` で検査し、超えるなら保存せず理由を表示 | ユニット（フェイクの ImageStore）、QE-06 |
| 画像（localStorage 縮退時） | 合計 **1,000,000 文字以下**（base64 で約 18〜30 枚）。GDD §10b.4 の「2MB」より厳しい（03 §15 Q-10 の案を正とする） | 同上 | 同上 |
| localStorage の全体 | 2,500,000 文字を安全な予算とする（03 §7.8 の表のとおり） | — | スパイク S-2 で実効の上限を確かめる |
| セーブ本体（`ringline.save.v1` の body） | **400,000 文字未満**（警告 300,000）。控え（`.prev`）を含めて 800,000 文字 | 警告はログ。読み込み時、1,000,000 文字を超えるものは壊れたデータとして扱う | QS-05（10 世代） |
| 書き込みの上限（r2 DATA-01） | **読み込みで拒否する大きさのものは書かない**（上限の値は 1 か所で共有）。殿堂は警告の値を超えたら古いキャリアの縮小図から外して詰め、拒否の値を超えるなら書かずに書き出しを促す | — | ユニット |
| 殿堂（`ringline.hall.v1`） | 200,000 文字未満 | 同上（読み込みの拒否は 500,000 文字超） | ユニット |
| 設定・meta | 各 4,000 文字未満 | 読み込みの拒否は 16,000 文字超 | ユニット |
| 書き出しファイル | 画像 10 枚で 1MB 以下、100 枚で 8MB 以下（base64 で 4/3 倍になる） | — | export.test |
| 読み込むファイル | **20MB 以下**（03 §9.6 のまま） | 開く前に断る | QE-10 |

### 1.7 計測の道具
| 道具 | 中身 |
|---|---|
| `tools/check.mjs`（`npm run lint` の一部） | dist の生・gzip の大きさ、外部 URL、CSP。数値は `dist/build-report.json` |
| `__game.debug.perf()` | `{bootMs, readyMarkMs, fps, longTasks, canvasBytes, saveWriteMs:{last, max}, forecastMs, reviewMs, portraitGenMs}` |
| Playwright＋CDP（Chromium） | `Emulation.setCPUThrottlingRate`、`Performance.getMetrics`、`HeapProfiler.collectGarbage`。WebKit では使えないので、性能の合否は Chromium で決め、WebKit では例外が無いことだけを見る |
| 自己診断 `?selftest=1`（T1 で作る） | 実機で保存・画像・音の解除・決定性のハッシュ・fps・予報の時間・起動時間・`storage.persist()` の結果を調べて 1 画面に出す（スクリーンショットで報告。QR-008） |

---

## 2. 互換性マトリクス

### 2.1 対象と下限（ADR-0007）
| 区分 | 環境 | 下限 | 主な検証 |
|---|---|---|---|
| **主（保証）** | iPhone の Safari（タブ表示・ホーム画面から起動） | **iOS 16.4**（iPhone 8 以降が上がれる版） | WebKit の E2E（エンジンとして）＋実機（ユーザー。最新の iOS と手元にあれば古い版） |
| **主（保証）** | Android の Chrome | **Chrome 120**（Android 10 以上） | **Chromium のモバイルエミュレーションの E2E と CPU 低速化の計測**。実機は無い（D-043）。**P1-M5・P1-P1 の Android 部分はこの 2 つ（CPU 4 倍）で判定する（D-046）**。Android 固有の挙動（戻る・ツールバー・キーボード・ホーム画面・ダウンロード・振動）は残存リスク。Android Emulator は当面使わない（導入はユーザー判断。P0-8b、PI-012） |
| 副（保証） | PC の Chrome・Edge（Windows・Mac） | 120 | desktop-chromium、file-chromium、file-edge（06 §7.1） |
| 副（保証） | PC の Firefox | 128 ESR | ゲート前に手動スモーク（Playwright の firefox を入れる場合は 06 と相談。npm の依存は増えない） |
| 副（努力） | macOS の Safari | 16.4 | desktop-webkit（参考） |
| 副（努力） | iPad（Safari） | iPadOS 16.4 | tablet-webkit（06 §7.1） |
| 対象外（動けば可） | iOS 16.3 以下、Chrome 119 以下、Samsung Internet など他のブラウザ | — | 検証しない |
| 対象外（案内を出す） | アプリ内ブラウザ（LINE・Instagram・X などの中で開いた場合） | — | §2.5 |
- 00 は OS の下限を定めていない。下限の決定は技術判断として本書と ADR-0007 で行い、PM に報告する（要件に影響するので、PM が 00 に書くかを決める）。
- REQ-031 の受け入れ基準（ADR-0013）: ①`lint` の下限の禁止 API（SC-06）と tsc の `lib: ES2022` が通る ②E2E（WebKit・Chromium）が通る ③ユーザーの手持ちの端末で自己診断（DEV-01）が通る。**ユーザーの iPhone が 16.4 より古いと分かった場合（P0-8）は下限を iOS 15.4 に下げる**（target を `safari15.4` にし、禁止リストに複製版の配列メソッド・コンテナクエリ・`color-mix()` を足す）。15.4 より古ければ PM に上げる。
- 03 の前提（`safari15`・`chrome100`）は ADR-0007 で引き上げた（03 は改訂待ち）。引き上げの理由: iOS 15 までしか上がれない端末は 2015〜2016 年発売の機種だけで、16.4 で `100dvh`・`structuredClone`・`Array.prototype.at`・`navigator.audioSession`（16.4）などがそろい、互換のための分岐と検証の負担が減る。

### 2.2 ビルドのターゲットと API の下限
- esbuild（JS・CSS とも）: `target: ['es2022', 'safari16.4', 'chrome120', 'edge120', 'firefox128']`。
- **esbuild のターゲットは構文しか変換しない**。API（組み込み関数・DOM）は変換されないので、次の 2 つで縛る:
  1. tsc の `lib` を **`ES2022`**（＋web は `DOM`・`DOM.Iterable`）に固定する。ES2023 以降の組み込み（`Promise.withResolvers`・`Object.groupBy`・`Set.prototype.union` など）は型エラーになる。
  2. `tools/check.mjs` の**禁止 API リスト**（下限で使えない DOM・組み込み）。初版:

| 禁止 | 理由（下限で使えない・不安定） |
|---|---|
| `Promise.withResolvers`、`Object.groupBy`、`Map.groupBy`、`Set.prototype.union/intersection/difference` など ES2024 以降 | Safari 17 以降 |
| `requestIdleCallback`、`scheduler.postTask`、`scheduler.yield` | Safari に無い |
| `OffscreenCanvas` | 03 の方針（iOS の版差を避ける） |
| 正規表現の `v` フラグ（Safari 17）、`Iterator` ヘルパー（Safari 18.4） | 下限より新しい |
| `structuredClone` は使ってよい（Safari 15.4） | — |
- CSS: `:has()`（Safari 15.4）・コンテナクエリ（16）・`color-mix()`（16.2）・`dvh`（15.4）は使ってよい。`text-wrap: balance` など 16.4 に無いものは、無くても崩れない装飾だけに使う。CSS のネストは esbuild がターゲットに合わせて展開する。

### 2.3 機能検出してから使う API（無ければ機能を出さない・別経路）
| API | 用途 | 無いとき |
|---|---|---|
| `navigator.share`・`navigator.canShare({files})` | iOS の書き出し（03 §9.6） | `<a download>` |
| `navigator.storage.persist()`・`estimate()` | ITP 対策・端末診断 | 呼ばない（診断に「未対応」） |
| `navigator.wakeLock` | 試合中の画面スリープ防止 | 何もしない |
| `navigator.vibrate` | Android の振動 | 何もしない（iOS には無い） |
| `navigator.audioSession` | iPhone の消音スイッチ中も鳴らす設定 | 設定項目を出さない |
| `createImageBitmap` | デコードの代替経路 | `<img>.decode()` だけ |
| `AudioContext.getOutputTimestamp` | ミット・タップの時刻換算 | `currentTime − baseLatency` |
| `navigator.locks`（Web Locks。安全なコンテキストのみ） | 読み込みと起動の後始末の排他（03 §5.1） | localStorage の貸し出し（`ringline.lock.v1`） |
| `visualViewport` | 高さの計算 | `innerHeight` |
- 機能検出は `platform/env.js` に集め、各所は `env.has.share` などの真偽値だけを見る（UA 文字列での分岐は、iOS の判定などやむを得ないものだけにして `env.js` に閉じ込める）。
- **安全なコンテキスト（https・localhost・file:// の一部）でしか動かない API**（Web Share・`storage.persist`・Wake Lock、ブラウザによっては `audioSession`）は、開発用 LAN（http）では動かない。I-025 の推奨（§11、`docs/tech/reviews/` の課題推奨）を参照。

### 2.4 file:// で動かす場合（PC の副次要件）
| 項目 | 扱い |
|---|---|
| スクリプト | IIFE 1 本をインライン。`<script type="module">`・外部 `src`・Service Worker・Worker は使わない |
| localStorage | Chrome・Edge の file:// は**すべてのローカルファイルで共有**される → キーは必ず `ringline.` で始める |
| IndexedDB | file:// で使えない・不安定なブラウザがある → ImageStore の縮退（idb → ls → mem）。可否はスパイク S-1 で Chrome・Edge・Firefox・Safari（Mac）について確かめる |
| ファイルの場所 | ブラウザによっては HTML を別のフォルダに移すと保存領域が変わり、データが見えなくなる → 設定画面の「データ」欄と手順書に「移す前に書き出す」を書く |
| 保存領域の共有（G0 DATA-02） | **Chrome・Edge の file:// では、すべてのローカル HTML が localStorage と IndexedDB を共有する**。古いコピーを開くと新しいセーブとぶつかり（古い版は読み取り専用になる。§3）、ほかのローカル HTML が `localStorage.clear()` を呼ぶとセーブが消える → 手順書と設定画面で「HTML のコピーは 1 つだけ使う」と案内する |
| ダウンロード | `<a download>` は file:// でも動く（E2E の file-chromium で確認） |
| CSP | メタの CSP は file:// でも効く |
| iPhone・Android | file:// は対象外（I-003） |

**REQ-045 の受け入れ基準（ADR-0013）**
| 環境 | 基準 | 検証 |
|---|---|---|
| Windows の Chrome・Edge | 作成 → 1 試合 → 再読み込みで続きから。外部への要求 0。画像は縮退でよいが、縮退を画面に出す。書き出し・読み込みが動く | E2E の file-chromium（ゲート前）・file-edge（フェーズ完了前） |
| Firefox・Mac の Safari | 起動と 1 試合まで（保存の持続は問わない） | 手動（フェーズ完了前） |
- ユーザーの PC の既定のブラウザが Firefox なら、Firefox を Chrome・Edge と同じ基準に上げる（P0-8 で PM が確認）。

### 2.5 アプリ内ブラウザ
- LINE などのアプリの中で URL を開くと、保存領域が Safari・Chrome と別になり、消えやすく、ダウンロードも失敗しやすい。`env.js` で代表的なアプリ内ブラウザを判定し、タイトルに「Safari／Chrome で開くと、データが消えにくくなります」を 1 行出すことを推奨する（文言と表示条件は 04 が決める。PM 経由で 04 に依頼）。

---

## 3. 信頼性（保存・例外・オフライン）

| 項目 | 規則 |
|---|---|
| 保存の単位 | 受理したコマンドごとに同期で保存（03 §3.7）。`reduce` が例外を投げたコマンドは**保存しない**（前の状態のまま） |
| 保存の控え | `.prev` へのローテーションは、**本体のチェックサムが正しいときだけ**行う（壊れた本体で正常な控えを上書きしない）。容量不足で控えを消すときは警告を出す |
| チェックサム | セーブ・殿堂は `checksum32(str)`（UTF-16 コード単位の FNV-1a→fmix32。ASCII の制限なし）で計算する。**`hash32` は使わない**（03 §3.1 の `hash32` は ASCII 以外を throw するので、日本語の名前を含むセーブで必ず失敗する。03 改訂待ち。ADR-0004） |
| 画像とセーブの順序 | 画像を先に保存し、成功してからセーブを書き換える（03 §7.6）。起動時に参照の整合を確かめ、画像の無い `mode:'user'` は標準絵で描いて印を出し、どこからも参照されない画像は削除する（QU-02）。**削除は次をすべて満たすときだけ**行う（03 §5.1 手順 8 が正）: ①保存の状態が 'normal' ②セーブ・殿堂・設定・meta のどれも broken・future でない ③セーブか殿堂の少なくとも一方がある（どちらも無いのに画像だけがあるときは消さず、端末診断に出す） ④画像の記録の世代（gen）が今の世代と同じ ⑤一時の id（imp_*）と、読み込みの記録 `ringline.import.v1` に載っている id・キーは常に除く。kv がメモリのときも削除しない（読まなかったセーブだけが参照している画像を消さない。G0 DATA-02、r2 DATA-02・08、CK-G0-07 ②） |
| 保存の状態とキーごとの扱い（G0 DATA-02・r2 DATA-01・02・08、ADR-0015） | セーブ・殿堂・設定・meta をキーごとに ok／absent／broken／future に分ける（03 §5.1）。**どれかが未来の版**なら `storageMode='readOnly'` で、設定と meta も含めて何も書かない。**セーブの本体と控えの両方が壊れた**ら 'readOnly'（設定と meta は書ける）。**殿堂だけが壊れた**ら止めずに、殿堂を退避・書き出して「殿堂を初期化してセーブを続ける」を出す（careerNo は使った番号の最大＋1 から。セーブは消さない）。読み込みが完了できなければ `'importPending'`。どの止まる状態でも、生のデータの書き出し `exportRaw()` と、生の書き出しの後の「データを読み込む」は使える。孤児の画像の削除は 'normal' で、どのキーも broken・future でなく、セーブか殿堂の少なくとも一方があり、画像の世代（gen）が同じときだけ。一時の id（imp_*）は常に除く |
| 起動・再開の失敗が続く場合 | 最小の「セーフモード」画面を出す条件（03 §5.1、G0 DATA-10・r2 DATA-06）: ①`bootFail`（起動の開始で +1、`app:ready` で 0）が 2 以上 ②`playFail`（遊び始めた後に `reduce`・再開・再生の**例外を記録したら、その場で +1 して保存**。**0 に戻すのは `commitFight` か `newCareer` の保存の成功だけ**。試合中の `recordChoice`・`recordPlaytime`・`attach*` などでは戻さない。r2 DATA-06 ③）が 2 以上（自動の再開に入らず、タイトルで案内。開いて見るだけでは増えない） ③同じ起動の中で例外が 2 回 ④`?safe=1` か端末診断。案内では**壊さない操作（もう一度起動・生の書き出し・控えと入れ替え）を先に**出し、初期化は最後に確認つきで出す |
| 2 タブ | `storage` イベントで検出して再読み込み（03 §5.5）。IndexedDB は `onversionchange` で閉じる |
| 試合の再開 | 入力（MatchInput）＋選択ログからの再計算（03 §4.6）。`ENGINE_VERSION` が違えばログを捨てて最初から（QU-03） |
| オフライン | 一度読み込んだ後は通信なしで最後まで動く（QE-16・DEV-12）。**読み込み自体のオフライン起動は保証しない**: 単一 HTML の制約で Service Worker を置けない（別ファイルが要る）ため。ホーム画面から開いたときにオフラインだと開けないことがある（ブラウザのキャッシュ次第）。これは既知の制限として PM に報告する |

---

## 4. セキュリティとプライバシーのチェックリスト

### 4.1 外部通信ゼロ（多層。06 §9 と同じ）
| # | 層 | 規則・検査 | どこで |
|---|---|---|---|
| N1 | CSP | §4.2 のメタを `<head>` の 2 番目（`<meta charset>` の次）、どの `<script>`・`<style>` よりも前に置く | ビルド、`lint`（SC-02） |
| N2 | 静的検査（src と dist） | 禁止: `fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`importScripts`、動的 `import(`、`new Worker(`、`navigator.serviceWorker`、`window.open`、`location.assign/replace` と `location.href =`（`location.reload()` は可）、`<a href="http`、`<form`、`<iframe`、`<link rel="preconnect\|dns-prefetch\|prefetch\|preload\|modulepreload">`、`http://`・`https://`・`ws://`・`wss://`・`//ホスト` の文字列（許可は `http://www.w3.org/2000/svg`・`http://www.w3.org/1999/xlink`・`http://www.w3.org/1999/xhtml` だけ）、本番の dist にライブリロード（`__reload`）が無いこと。**v1.5 で足したもの**（T1a-1 のレビュー SEC-01・SEC-03。DATA-12 の分を含めて 1 つの一覧にし、dist とソースの検査で同じ定数を使う）: ①WebRTC と外部のアプリの入口: `RTCPeerConnection`・`RTCDataChannel`（接頭辞つきの `webkitRTCPeerConnection` なども拾う。先頭に語の区切りを求めない）、`navigator.mediaDevices`、引用符で始まる `'stun:'`・`'stuns:'`・`'turn:'`・`'turns:'`・`'mailto:'`・`'sms:'`・`'tel:'` ②画面の遷移: `location` への直接の代入（`window.`・`document.`・`self.`・`top.`・`parent.`・`globalThis.` の付いたものも）、`open(` の素の呼び出しと `window.`・`self.`・`globalThis.`・`top.`・`parent.` の付いたもの（`indexedDB.open(` などほかのオブジェクトの `open` は対象外）、`<meta http-equiv="refresh"`。**v1.6 で足したもの**（T1a-2 のレビュー SEC-05）: DOM で作る meta refresh。JS の本文（src の JS と dist の script）の `httpEquiv` の語と、引用符で囲んだ `http-equiv`（大文字・小文字を区別しない。属性の名前は区別されないため）を禁止する。テンプレート（HTML）の CSP のメタは JS ではないので当たらない ③URL の形: `http:`・`https:`・`ws:`・`wss:` の後に区切り（空白・引用符・`<`・`>`・`)`）でない文字が 1 つ以上続くもの（`//` の無い形や `\` を使う形も。URL の解析は特別なスキームの `\` を `/` と同じに読む。プロトコルの比較に使う素の `'https:'` は許す）、`//ホスト`・`\\ホスト`（ドットの無いホストも）。`\\ホスト` などのバックスラッシュは**実行時の文字で数える**（v1.6。T1a-2 のレビュー AC-05）。JS の本文（src の .js・.mjs と dist の script）の文字列では、実行時の 1 文字が `\\` の 2 文字で書かれる。そのため、`\\\\ホスト`（実行時の `\\ホスト`）・`/\\ホスト`・`\\/ホスト`（実行時の `/\`・`\/`）を拾い、`\\d` のような 2 文字（実行時の 1 文字。URL では経路になる）は拾わない。実行時の文字で数えるのは、普通の文字列とタグの無いテンプレートの文字の部分である。これらは、エスケープ（`\xHH`・`\uHHHH`・`\u{…}` を含む）を JS の規則どおりに戻してから一覧を当てる。そのため `'\x5c\x5cホスト'` も拾う。`String.raw` などのタグ付きのテンプレートは、書いたとおりの文字で数える（**v1.7 の追補 3 の ⓑ で改めた**。T1a-4）。HTML と CSS の本文（src の .html・.css、dist の script の外）でも、書いたとおりの文字で数える。**既知の見逃し**: 正規表現のリテラル（`.source` で作る形。**v1.7 の追補 3 の ⓐ で、スキームの無い `//ホスト` と `\` の形だけに改めた**。T1a-3・T1a-4）と、文字列の連結で作る形は静的検査の外。レビューと N3 の E2E の網で見る。ソースの検査はコメントを除いてから見る（文字列の中は見る）。**v1.7 の追補 3**（T1a-3 のレビュー `docs/tech/reviews/code_T1a-3_2026-12-05.md` §3 (c)・§5。ⓐ は T1a-3 で実装済み、ⓑ〜ⓔ と ⓐ のスキーム付きの URL は T1a-4。T1_spec §1.1）: ⓐ「正規表現のリテラルは見ない」は、URL の形のうちスキームの無い `//ホスト` と `\` の形だけに当てる。API と入口の行（`fetch(` など）とスキーム付きの URL は、正規表現の中身も見る（正規表現の中の `\/` は `/` と読む）。「}」の後の「/」を正規表現と読み違えても、その範囲のコードを見逃さないため ⓑタグ付きのテンプレートは、タグの種類（`String.raw` を含む）によらず、書いたとおりの形と戻した形の両方で数える（上の「書いたとおりの文字で数える」は、タグの関数が受け取る戻した文字を見逃すので改める）ⓒHTML の本文は、文字参照を戻した形でも数える（数値の参照と、URL に効く名前の参照。それ以外の名前の参照は誤り。一覧は T1_spec の T1a-4 の B。**追補 3 の追い**: 名前の参照は「`&` ＋英字で始まる英数字＋`;`」の字面。`<script>`・`<style>` の中は戻さない。src の .html と dist の両方に当てる）ⓓURL の形は、JS の文字列の戻した値と HTML の属性値から TAB・LF・CR を除いた形でも数える（URL の解析が除くため。**追補 3 の追い**: src と dist の両方）ⓔsrc の JS で、`location` 以外の URL の部品（`.host`・`.hostname`・`.protocol`・`.port`）への代入も禁止する（`.href` は書き出しのダウンロードで使うので許す）。**既知の見逃し（追補 3 で書き足した。レビューでは指摘にしない）**: 文字列の連結と、変数に入れたキーで作る形。CSS のエスケープで書いた URL（url() の読み込みは CSP が止める）。「}」の後を正規表現と読み違えた範囲の中の、エスケープで書いた URL。`Object.assign` などで URL の部品を書き換える形。**追補 4**: 既知の見逃しは §4.9 の類で読む（遷移の添字のキー・`frames`・`document.open(`・`navigation.navigate` は T1a-5b で塞ぐ） | `lint`（SC-01。LINT-01） |
| N3 | E2E の監視 | 全テスト共通のフィクスチャ: ①`context.route('**/*')` で配信元の文書・`data:`・`blob:` 以外の要求を**中止して記録**（記録が 1 件でもあれば失敗）②`page.on('request')`・`page.on('websocket')` ③`securitypolicyviolation` イベントを `__game.errors()` に記録し 0 件 ④終了時に `performance.getEntriesByType('resource')` に外部 URL が無い ⑤`console` の error・`pageerror` が 0 件 ⑥（v1.5。T1c-1 から）`addInitScript` で `RTCPeerConnection`・`webkitRTCPeerConnection`・`RTCDataChannel` を「呼ばれたら記録して投げる」関数に差し替え、記録が 0 件。止め方と WebSocket の扱いは 03 §11.4（`route.abort('failed')`、`routeWebSocket` で全部を横取り） | すべての E2E |
| N4 | オフライン | 読み込んだ後に `context.setOffline(true)` で作成 → 1 試合 → 画像の取り込み → 書き出しまで完走（QE-16） | `verify` |
| N5 | 実機 | 機内モードで同じ流れ（DEV-12） | 実機 S2・S4 |
| N6 | レビュー | 外部へ出る API・URL・外部リンクの追加は差し戻し | コードレビュー |

- **CSP が止めないもの**（v1.5）: CSP の `connect-src` は WebRTC の接続を止めない。画面の遷移（`location` への代入・`open(`・meta refresh）も止めない（`navigate-to` はブラウザに実装されていない）。この 2 つは N2 の静的検査と N3 の網（⑥ と ① の route）で守る。T1a-1 のレビューで、接頭辞つきの WebRTC と `turns:` が CSP・route・resource のどれにも掛からずに外へ TCP でつながることを確かめた（SEC-01）。

### 4.2 CSP（ADR-0006）
本番（`npm run build`）:
```
default-src 'none'; script-src 'sha256-<ビルドで計算>'; style-src 'unsafe-inline'; img-src data: blob:;
font-src 'none'; connect-src 'none'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none';
manifest-src data:; base-uri 'none'; form-action 'none'
```
- `script-src` は `'unsafe-inline'` にせず、**インラインの `<script>` 1 本の SHA-256 をビルドで計算して書く**。万一 HTML が注入されても、インラインのイベント属性（`onerror=` など）と注入された `<script>` は動かない。`eval`・`new Function`・文字列の `setTimeout` も動かない。
- `style-src 'unsafe-inline'` は残す（`style` 属性を使う部品があり、CSS の注入は外部通信が塞がれているので害が小さい）。
- 03 §5.6 の CSP（`script-src 'unsafe-inline'`・`media-src data: blob:`・`worker-src blob:`）は本節に置き換える（03 は改訂待ち）。Worker が必要になったら ADR を改訂して `worker-src blob:` を足す。
- dev ビルド（`--dev`）だけ、ライブリロードのために `connect-src 'self'` とライブリロード用スクリプトのハッシュを足す。`lint` は dist の CSP が本番の文字列と完全に一致することを検査する。
- メタの CSP では `frame-ancestors` を指定できない（他サイトに `<iframe>` で埋め込まれうる）。守るべき操作が無い 1 人用ゲームなので受容する。

### 4.3 ユーザー入力と表示
| # | 規則 |
|---|---|
| D1 | 文字列の表示は `textContent`（`ui/dom.js` の `h()`・`text()`）だけ。`innerHTML`・`outerHTML`・`insertAdjacentHTML`・`document.write`・`Range.createContextualFragment`・`DOMParser` の結果の挿入、`setHTMLUnsafe`・`Document.parseHTMLUnsafe` は**禁止**（`lint` で検査）。`setHTMLUnsafe` と `parseHTMLUnsafe` は v1.6 で足した（T1a-2 のレビュー SEC-08）。Sanitizer の `setHTML` も、使うと決めるまで禁止。固定の文字列でも使わない。**v1.7 の追補 3**（T1a-3 のレビュー §5 の D。網は T1a-4）: 文字列のリテラルの戻した値がこれらの名前と一致するもの（`el['inner\x48TML']`）も禁止。文字列の連結と、変数に入れたキーは既知の見逃し（レビューと N3 の網で見る）。**追補 3 の追い**（T1_spec v0.9.15。リードQA の Q-4）: 語の `document` の直後の添字（`document['write']`・`document?.['write']`）と `document?.write(` の形も禁止（`document.write` で入れた HTML の meta refresh は、CSP が止めない遷移）。`document` を変数に入れてから `write` を呼ぶ形は既知の見逃し。**追補 4**: 既知の見逃しは §4.9 の類 A で読む。`ownerDocument` の直後の `write`（`.`・`?.`・添字）と `Document.prototype.write` は、ふつうに使う別の受け手なので T1a-5b で塞ぐ |
| D2 | SVG は、肖像は**文字列を組み立てて `data:` URI の `<img>`** にする（`<img>` の SVG ではスクリプトが動かない）。インラインの SVG（G 縮小図など）は `createElementNS` で組み立てる。**SVG の文字列に利用者の文字列（名前など）を入れない** |
| D3 | 名前・異名の入力は、`platform` ではなく `core/text.js`（純粋）で正規化する: **入力の先頭の 1,024 単位（UTF-16）だけを見る**（v1.7。T1b のレビュー SEC-02: NFC の正準順序の並べ替えは、結合文字の長い列で入力の長さの 2 乗の時間がかかる。5 万字で 6 秒。切ってから下の手順に通すので、切った所で分かれたサロゲートは次の「除く」で除かれる。1,024 単位より後ろにある文字は使わない〔例: 空白 2,000 個の後ろの名前は空になり、おまかせ名になる〕。名前の入力欄の maxlength〔04・T8a〕と二重の守り）→ 制御文字（Cc）・双方向の制御文字（U+061C〔v1.7。T1b のレビュー SEC-03〕、U+202A〜202E、U+2066〜2069、U+200E・200F。Unicode の Bidi_Control の全部）・U+FEFF・孤立したサロゲートを除く → NFC にする → 前後の空白を除き、連続する空白を 1 つにする → 書記素（`Intl.Segmenter`）で 16 以下・UTF-16 で 64 以下に切る（書記素の境界で切り、切った後の末尾の空白も除く）。空になったら「おまかせ名」。**順序は「除く → NFC」**（v1.5 の追補 2。リードQA の T1b の DoR M-5: NFC の後に除くと、除いた文字が挟まっていた基底の文字と結合文字が合成されないまま残る。2 回目で合成されるので、冪等が崩れる。例 'か'＋U+0001＋U+3099。NFC は除く文字を作らず、空白の処理と書記素の境界で切ることは NFC を崩さない）。細目は T1_spec §2.1。**`core/text.js` は core で `Intl.Segmenter` と `String.prototype.normalize` を使ってよい唯一のファイル**（§5.2 の例外。lint はこのファイルだけ許す）。正規化は入力のとき（画面から dispatch する前）に 1 回だけ行い、`reduce`・試合の計算は結果の文字列をそのまま使う。**保存データの検証（V3）は書記素の数を見ない**（ブラウザの Unicode の版で数が変わりうるので、新しい端末で作ったセーブが古い端末で拒否されないように。`isStoredNameValid`: UTF-16 の長さ 64 以下と、制御文字・双方向の制御文字・U+FEFF が無いこと。ADR-0009 の追補）。**core の正規表現で、サロゲートや U+FEFF を単位で判定するときは `u` フラグを使わない**（v1.7。T1b のレビュー SEC-01: JavaScriptCore の正規表現の JIT は、`u` フラグのとき、孤立した上位のサロゲートの後ろに U+FC00〜U+FFFF が続くと 2 つを 1 つのコードポイントとして読み、除く文字を見逃す。Playwright の WebKit で再現。V8 では起きない。自己診断と WebKit の E2E で固定の例を見る〔T1_spec AC-T1c-19〕）。画面で何字で省略するかは 04 が決める（QU-06） |
| D4 | インラインのイベント属性・`javascript:` URL・`target=_blank` のリンクを使わない |
| D5 | `postMessage`・`message` の受信を使わない（埋め込みも外部連携もしない） |

### 4.4 読み込むデータの検証（localStorage のセーブと書き出しファイル。ADR-0009）
同じ検証を、localStorage からの起動時の読み込みと、書き出しファイルの読み込みの両方に通す（自分で保存したデータでも、別ツールでの編集・ブラウザの不具合・古い版で壊れうる）。
| # | 規則 |
|---|---|
| V1 | **大きさの上限を先に見る**: ファイルは 20MB、各キーは §1.6 の拒否の値。超えたら `JSON.parse` しない |
| V2 | **`JSON.parse` は reviver つき**で行い、キーが `__proto__`・`constructor`・`prototype` なら `InvalidDataError` を投げて**全体を拒否**する（正しいデータには出てこない）。入れ子の深さは 32 まで、ノード数は 200 万まで（解析後に反復で数える） |
| V3 | **スキーマの検証は許可リスト方式**（`core/save/schema.js`）: 型、有限の数（NaN・Infinity なし）、整数であるべき値、列挙値、値域、文字列の長さ（名前は UTF-16 の長さ 64 以下と、制御文字・双方向の制御文字〔U+061C を含む。v1.7〕・U+FEFF が無いことだけ。書記素の数は見ない。D3）、ID の形（03 v1.2 §2 の ID の規約。キャリア `^c\d{1,6}$`、人物 `^c\d{1,6}_(pc\|npc\|per)\d{1,6}$`、画像 `^img_c\d{1,6}_(pc\|npc\|per)\d{1,6}$`）、配列の長さの上限、参照の整合（`oppId` が `npcs` にある、`imageId` が画像にある）。未知のキーは書き出しファイルでは拒否、localStorage では捨てて警告 |
| V4 | **検証済みの値だけで新しいオブジェクトを組み立てる**。読み込んだオブジェクトをそのまま状態に入れない。`Object.assign(既存, 読み込んだもの)` と再帰のマージは禁止（スプレッド `{...x}` は自前のプロパティを作るだけなので可）。ID をキーにする辞書は、キーを V3 の正規表現で検査してから作る |
| V5 | **移行（migrate）**は schema n → n+1 の純粋関数の連鎖。各段の出力を検証する。現行より新しい schema は読み込まず、何も上書きしない（03 §9.3-5） |
| V6 | チェックサムは**偶然の破損の検出用**で、改ざんの防止ではない（書き出しファイルは誰でも計算し直せる）。安全性は V1〜V5 で担保する。書き出しファイルの `checksum` の材料になる save・hall・settings の各ハッシュも `checksum32`（JSON 文字列に対して）で計算する（`hash32` は ASCII 以外で throw するため。ADR-0004） |
| V7 | 読み込みの適用は「全部成功か、何も変えない」。**途中で閉じても混ざらないよう 2 相で行い、保存の排他（`navigator.locks`、無ければ localStorage の貸し出し）の中で行う**（03 §9.6、G0 DATA-01・r2 DATA-02・03・07）: 記録 `ringline.import.v1`（画像の置き場の種類を含む）→ 画像は一時の id、save・hall・settings は一時のキー → committing → 本来のキーへ移し（控え .prev も読み込んだセーブにする）、画像は IndexedDB の 1 つのトランザクションで付け替える（縮退時は冪等に 1 枚ずつ）→ 書き出しの記録を読み込んだファイルの値にする → 記録を消す。起動時に記録があれば、staging は巻き戻し、committing は最後まで進める。完了できなければ 'importPending'（遊ばせない。一時の id とキーは消さない）。容量は確認の前に「途中の山＝今＋読み込む分」と「最終＝今−消える分＋読み込む分」の 2 つで検査し（一時の id はアプリの画像の上限の数え方から外す）、足りなければ「今の画像を先に消してから読み込む」か「画像を除いて読み込む」（今の画像は消さず、user の肖像は hash の一致する画像か標準絵）を選べる。失敗したら理由（形式が違う・新しい版・壊れている・大きすぎる・端末の空きが足りない）を出す |
| V8 | 読み込んだ文字列は D1 のとおり `textContent` でしか表示しない |

### 4.5 画像の検証（ユーザー画像の取り込み・書き出しファイルの画像）
| # | 規則 |
|---|---|
| I1 | ファイルの大きさ 20MB 以下（03 §7.6） |
| I2 | **先頭のバイトで形式を判定**する（`file.type` と拡張子を信じない。一部の Android では `type` が空）: JPEG（FF D8 FF）、PNG（89 50 4E 47）、GIF（47 49 46 38）、WebP（RIFF….WEBP）、BMP（42 4D）、AVIF・HEIC（`ftyp` の brand）。それ以外（SVG・テキスト・不明）は「この画像は読み込めませんでした」 |
| I3 | **デコードの前にヘッダーから寸法を読む**（JPEG の SOF、PNG の IHDR、GIF・WebP・BMP のヘッダー）。幅か高さが 16,384 を超える、または 6,400 万画素を超えるものは断る（4,800 万画素の iPhone の写真は通す）。寸法を読めない形式（HEIC など）はデコードを試し、I4 の時間制限で守る |
| I4 | デコードは `<img>.decode()` を主にし（EXIF の向きをブラウザに任せる。03 §7.6）、10 秒で打ち切る。失敗したら `createImageBitmap` を試す。両方だめなら案内を出して終える。例外を外に漏らさない |
| I5 | **必ず Canvas で描き直して JPEG にする**。元のファイルのバイト列は保存しない（EXIF の位置情報などのメタデータを残さない＝プライバシー）。透過は背景色で塗る |
| I6 | 出力の検査: `blob.type === 'image/jpeg'`、256×256、50KB 以下 |
| I7 | 使い終わったら `URL.revokeObjectURL`、`img.src=''`、作業 Canvas の `width=height=0`、`ImageBitmap.close()` |
| I8 | 書き出しファイルの画像: base64 として正しい、復号後 64KB 以下、先頭が FF D8 FF、`hash` が一致、`<img>.decode()` で 256×256 以下にデコードできる（03 §9.6）。100 枚以下 |
- **REQ-056 の受け入れ基準（ADR-0013）**: PNG・JPEG（EXIF の向きを反映）・WebP・GIF（1 枚目）は全対象端末で取り込める。HEIC は iOS で取り込める（OS が JPEG に変換）。iOS 以外の HEIC・AVIF・BMP は、ブラウザがデコードできれば取り込む。SVG・画像でないファイル・壊れたファイル・I1〜I4 の上限を超えるものは「この画像は読み込めませんでした」（理由つき）を出し、例外 0 件・既存データ不変。検証は QE-05・`*.calc.js` のユニット・DEV-05。

### 4.6 ブラウザ内の保存の上限と失敗時の扱い
| # | 規則 |
|---|---|
| S1 | `localStorage`・`indexedDB` を直接触るのは `platform/kv.js`・`platform/images/*` だけ。すべて try/catch し、`{ok:false, reason:'quota'\|'unavailable'\|'corrupt'\|'timeout'\|'unknown'}` で返す |
| S2 | 容量不足の判定は `name === 'QuotaExceededError'`、`code === 22`、Firefox の `NS_ERROR_DOM_QUOTA_REACHED`（code 1014）をまとめて `quota` にする |
| S3 | IndexedDB の `open` は 2 秒で打ち切って 1 回だけ再試行（03 §7.7）。`onblocked`・`onversionchange` を処理する。Safari で接続が切れる不具合（`UnknownError`・`InvalidStateError`）は 1 回だけ開き直し、だめなら `ls` に縮退する |
| S4 | 縮退（idb → ls → mem、kv のメモリ縮退）したら、画面に常時表示する（03 §5.1・§7.7）。`__game.debug.storage.mode()` で読める |
| S5 | 保存の上限は §1.6。保存する前に検査し、超えるなら保存しないで理由を出す（保存してから失敗させない） |
| S6 | `navigator.storage.estimate()` の値は端末診断に出すだけで、判定には使わない（ブラウザごとに意味が違う） |

### 4.7 iOS の 7 日削除（ITP）への対策（I-014・QR-009）
| # | 対策 |
|---|---|
| T1 | ホーム画面から起動したアプリは Safari とは別に数えられ、使っていれば消されない → ホーム画面への追加を案内する（04 §4.1 の条件） |
| T2 | `navigator.storage.persist()` を 1 回だけ要求する。呼ぶのは**最初の書き出しか最初の画像の保存の操作の中**（04 §4.14 の案に合わせる。03 §5.1 の「はじめる」は改訂待ち）。結果は `meta` に記録し、端末診断に出す。**許可されても削除の対象外になるとは保証されない前提で設計する** |
| T3 | 書き出しの促しは日数（最後の書き出しから 7 日）だけでなく、**出来事を起点**にもする: 初回の 3 試合の後、キャリアの終わり、殿堂入り（QR-009 の提案。表示の文言と条件は 04）。**一度の「あとで」で守りが外れないようにする**（G0 DATA-07）: 一度も書き出していない人は、通算 3 試合以上ならセッションの最初のホームで毎回 1 行出す（閉じても翌日また出す）。ホームに「未保存 N 試合」を常に小さく出す。**`<a download>` の経路でも iOS の共有の経路でも**、「ファイルに保存できましたか」に「はい」と答えたときだけ書き出したと記録する（`navigator.share` の resolve は保存を意味しない。共有先が「ファイル」とは限らず、アプリには分からないため。取り消し〔AbortError〕は何もしない。r2 DATA-04。文言は 02 §10.7・04） |
| T4 | 削除が起きると記録（`lastExportAt` など）も消えるので、アプリからは削除を検出できない → **タイトルに「データを読み込む」を常に置き**、セーブが無いときは「書き出したファイルから戻せます」を出す |
| T5 | 残る危険（書き出さずに 7 日あけた Safari の利用者のデータ消失）は残存リスクとして PM が受容を判断する（06 §17 D-5） |
| T6 | **iOS ではホーム画面のアプリと Safari のタブで保存領域が分かれる前提で設計する**（I-035）。ホーム画面に追加しても、Safari で遊んだセーブは自動では移らない。移す手段は書き出し → 読み込みだけ。詳細は下の「ホーム画面のアプリへの移し方」 |

**技術側の受け口**（03 v1.1 に入れる。文言と出す時機の値は企画オーナーが 04 で決める。申し送り L-15）
| 部品 | 中身 |
|---|---|
| 判定の関数 | `core/backup.js` の純粋関数 `backupAdvice(meta, save, env, nowIso) → {installHint:boolean, installFlow:'exportFirst'\|'direct'\|null, importHint:boolean, transferredNotice:boolean, exportPrompt:null\|{reason:'days'\|'firstFights'\|'careerEnd'\|'hallOfFame'\|'neverExported'}, persistAsk:boolean}`。DOM・時刻を直接読まない（`nowIso` は引数）。ユニットテストの対象 |
| しきい値 | `config/backup.js`（何日で促すか、初回の何試合後か、閉じたら何日出さないか）。04 が決めた値を入れる |
| 記録（端末ごと） | `ringline.meta.v1` に `{lastExportAt, persistAsked, persistResult:'granted'\|'denied'\|'unsupported'\|null, installHintDismissedAt, dismissedAt:Record<reason, string>, promptedReasons:string[], lastExportFightNo:number\|null}`。`lastExportFightNo` は書き出したときの通算試合数（「最後の書き出しから 7 日以上かつその後 3 試合以上」の判定用。企画オーナーの案 04 Q-14）。`dismissedAt` は場面ごとに閉じた日時（同じ場面は 7 日出さない）。meta が無い（削除の後）のは「一度も書き出していない」と同じに扱う |
| 出来事の起点 | `CoreEvent` の `fightCommitted`（初回の 3 試合）、`retired`（キャリアの終わり）、殿堂入り（P3）を `app/` が受けて `backupAdvice` を呼ぶ |
| 環境 | `platform/env.js` の `ios`・`standalone`（`display-mode: standalone` か `navigator.standalone`）・`inApp`。`__game.debug.env()` で偽装できる（QE-12） |
| `persist()` | 最初の書き出しか最初の画像の保存の**操作の中で** 1 回だけ（T2）。結果を meta に書き、端末診断に出す。`navigator.storage` が無い（http・古い版）ときは `'unsupported'` |
| タイトルの「読み込む」 | セーブが無いときも常に表示（T4） |
| ホーム画面のアプリかどうか | `env.standalone` ＝ `matchMedia('(display-mode: standalone)').matches` か `navigator.standalone === true`（iOS）。起動時に 1 回判定し、表示の切り替え（`display-mode` の変化）も購読する |
| WebKit の判定（r2 DATA-09） | `env.webkitItp` ＝ iOS か、iPadOS（UA が Macintosh かつ `navigator.maxTouchPoints > 1`）か、macOS の Safari。7 日削除と保存領域の分離は WebKit の方針なので、ホーム画面への追加の案内・`installFlow`・`transferredNotice`・`importHint` はこれで判定する |
| 記録とセーブの結びつき（r2 DATA-05） | meta の `exportFor` に最後に書き出した（読み込んだ）セーブの `saveId` を持ち、今のセーブと違えば「一度も書き出していない」と扱う。`promptedReasons` はセーブごと。読み込みの完了で書き出しの記録を読み込んだファイルの値にする |

**ホーム画面のアプリへの移し方（I-035。iOS）**
- 事実の整理:

| 項目 | 扱い |
|---|---|
| Safari とホーム画面のアプリの保存領域 | **分かれるものとして扱う**。WebKit の説明ではホーム画面の Web アプリは Safari とは別に扱われ（7 日の数え方も別）、Safari で保存したデータはホーム画面のアプリから見えないことが広く知られている。iOS の版ごとの挙動は実機で確かめる（DEV-13） |
| ホーム画面のアイコンを削除したとき | そのアプリの保存領域も消えると考える（案内に「アイコンを消すとデータも消えます」を入れる。文言は 04） |
| Android（Chrome） | ホーム画面のショートカット・インストールしたアプリは Chrome と同じ保存領域を使うと理解しているが、実機が無いので未確認（D-043）。案内は iOS だけに出す |
| 保証できること | 書き出し → 読み込みで、セーブ・殿堂・設定・画像が完全に移る（P1-D1）。ホーム画面のアプリの中でも、書き出し（Web Share）と読み込み（ファイルの選択）が使える（Web Share は https が必要＝I-025） |
| 保証できないこと | 自動で移すこと（2 つの保存領域の間に通り道が無い。外部通信もしない）。片方から、もう片方にデータがあるかを知ること。移した後に 2 つのセーブが別々に進むのを止めること |

- 流れ（技術の受け口。文言と時機は 04）:
  1. **Safari 側でホーム画面への追加を案内するとき、セーブがあれば先に書き出しを求める**: `backupAdvice` は `installHint` を出す条件で、セーブがあれば `installFlow:'exportFirst'` を返す。案内の中に「書き出す」ボタンを置き、書き出したら `meta.transferExportAt` を記録する。
  2. **ホーム画面のアプリの初回起動**: `env.standalone` かつ セーブが無い かつ 殿堂のキャリアが 0 件 かつ `meta.standaloneIntroAt` が null かつ `meta.lastExportAt` が null のとき（meta そのものが空かどうかは見ない。起動のたびに `bootFail` を書くため。殿堂は最初の新しい人生で初めて作る。G0 DATA-04）、`backupAdvice` は `importHint:true` を返す。タイトルに「Safari で遊んでいたデータは、Safari で書き出したファイルをここで読み込むと移せます」と「データを読み込む」を出す。案内を閉じるか、新しく始めるか、読み込んだら `meta.standaloneIntroAt` を記録して出さない。
  3. **移した後の Safari 側**: `meta.transferExportAt` があり、`env.standalone` でないなら、タイトルに「ホーム画面のアプリに移した場合、ここのデータは更新されません」を出す（`backupAdvice` の `transferredNotice:true`）。Safari 側のデータを消すかは利用者に任せる（既存の「すべてのデータを削除」）。
- テスト: `backupAdvice` のユニット（standalone・空の保存領域・セーブの有無・`transferExportAt` の組み合わせ）、QE-12 に `__game.debug.env({standalone:true})` と空の保存領域での `importHint` を追加。実機（DEV-13: Safari → ホーム画面のアプリの移し替え）: Safari で遊ぶ → 書き出す → ホーム画面に追加 → 開くと空であることを確かめる（保存領域が分かれるかの確認）→ 読み込む → 戻る。書き出しの Web Share は https が要るので、I-025 の案A の環境で行う。

### 4.8 開発用サーバー
- `tools/serve.mjs` は `dist/` だけを配信し、パスを正規化して root の外を読ませない。GET・HEAD だけ。ディレクトリの一覧を出さない。`0.0.0.0` で待ち受けるのは開発中の信頼できる LAN だけ（手順書に書く）。リポジトリのルート（`docs/`・`.git/`）は配信しない。

### 4.9 静的検査の網の物差しと、既知の見逃しの類（v1.7 の追補 4。T1a-4 のコードレビュー §4）
- 静的検査（lint）の網は、実行時の後ろ盾（CSP）が無いものを塞ぐ。何を塞ぐかは T1_spec の T1a-4 の「線」（決定性の網、CSP が止めない画面の遷移、テストの網、仕様の文の誤り）。
- **物差し**: **意図せずに書きうる形は塞ぐ**。普通の API の普通の呼び方、型の誤りを消すための普通の手当て（`/// <reference` の指示など）、ふつうに使う別の受け手（`ownerDocument` など）、文字列のリテラルのキー（添字の定義は T1_spec の T1a-4）。**意図が要る形は、下の類として既知の見逃しに載せる**。これらはレビューと N3 の E2E の網で見る。
- **類が外すのは、静的検査の網（道具）の穴の指摘だけ**（追補 4 の追い。サブPM の指摘）。道具のタスク（T1a-n）のレビューで出た「網がこの形を見ない」という指摘は、まず下の類に入るかで分ける。入れば指摘にしない。入らず CSP の後ろ盾が無ければ指摘にする（T1_spec の線の条件 2）。
- **製品のコード（src）が類の形を使っていたら、その使い方を指摘する**。網が見ない形なので、レビューで見る（例: `const d = document; d.write(s)`、変数のキー `o[k]()` で禁止の API に届く形、`.d.ts` の `declare` で DOM の名前を足す形）。ゲート（G1 など）の攻撃者の観点も、この類では狭めない（観点は 05 が決める）。
- 類を足す・変えるのはテックリードで、リードQA の合意を取る。
- 網を足すときは、仕様に書く時点で、今の src・test・dist に当てて当たりが 0 件か（誤検知が無いか）を確かめる。

| 類 | 中身（例） | 塞がない理由 |
|---|---|---|
| A 遠回りの受け手とキー | 変数・別名に入れた受け手やキー（`o[k]()`・`const d = document; d.write(s)`）、括弧・コンマで包んだ受け手やキー（`(document).write(s)`・`s[('normalize')]`・`s[0, 'x']`）、`Reflect.get` などで文字列のキーを引く形、prototype を経る呼び出し（`Document.prototype.write` は T1a-5b で塞ぐ）、関数を値として渡す形（`const f = open`）、変数を経由して Function に届く形（src の全体。純粋な層は T1a-5b で識別子 `Function` と `.constructor(` を禁止する） | 意図が要る。純粋な層の決定性は、識別子と値の使い方の禁止（`Math`・`Date`・`globalThis`・`Function`）で受け手を閉じている |
| B 分割代入・for-of・まとめて書き換える代入 | `[a.host] = [h]`・`({ x: a.host } = o)`・`for (a.host of hs)`・`Object.assign(a, { host: h })` | 意図が要る |
| C テストの読み込みの別名 | `m['createRequire']`・`Module._load`・`process.getBuiltinModule`・`new Worker(u)` | 意図が要る。test/unit と test/helpers の普通の読み込み（import・`import(`・`createRequire`・`require(`）は塞いでいる |
| D 字句の外の組み立て | 文字列の連結、CSS のエスケープで書いた URL、「}」の後を正規表現と読み違えた範囲の中のエスケープで書いた URL、正規表現のリテラルの中のスキームの無い `//ホスト`・`\` の形 | 意図が要るか、CSP が止める |
| E 木の組み立てで字句の状態が決まる形 | 古いパーサーの select・table・frameset の中の style、iframe の srcdoc、スクリプトを止めたときの noscript の中身 | 今のエンジンではリンクが生きないか、入口（`<iframe`）を N2 で禁止しているか、アプリが動かない状態 |
| F 属性値に `<` を含むタグの、イベント属性と `javascript:` | `<a title="<!--" onclick="x()">`（閉じない `<!--`。src の .html の LINT-09。4833723 から同じ）。属性値の中に**閉じた**コメントがある形（`<a title="x<!--y-->" onclick="x()">`）は T1a-4 で緩んだので、T1a-5a ⓪ で 2 つの読み方の和にして塞ぐ。CSP が止めない meta refresh は、この類に入れない（T1a-5a ⓪ でタグの属性でも見る）。前の属性値に `>` がある link rel・a href http の入口の行（`<link title=">" rel="preconnect" href="#a">`。4833723 から当たらない）は、この類に入れる。外の URL は URL の行が属性値の中でも落とし、同じオリジンの preconnect・a は通信も遷移もしない（追補 4 の追い 3。T1a-5a のコードレビュー §3.5）。改行をまたぐタグのイベント属性は、この類に入れない（T1a-5b ⑧ で塞ぐ） | CSP（`script-src` のハッシュ）が、インラインのハンドラーと `javascript:` を止める |
| G 型の宣言を足す | `.d.ts` の `declare` で DOM・Node の名前を宣言して tsc を黙らせる形 | 意図が要る。`src/types/globals.d.ts` は `declare const` の 3 行だけと決めてある（T1_spec の AC-T1c-16）。`/// <reference` の指示は、src の `.js` では LINT-14 で（T1a-5a ①）、`.d.ts` では tsc の網のテスト（core の `--listFilesOnly` が src の下と、名前が `lib.es`・`lib.decorators` で始まる lib だけ）で塞ぐ。ただし名前の頭で許すので、lib の esnext・es2023 などは通る（T1a-5a のコードレビュー §3.3 の SEC-01）。T1a-5b ⑦ で、基準の実行の lib の集合で許す形にする（追補 4 の追い 3）。src の中の `.d.ts` を指す `reference path` で DOM・Node の名前を `declare` する形は、この類に入る（追補 4 の追い 2。リードQA の m-28 の (b)） |

---

## 5. 保守性

### 5.1 ディレクトリとモジュールの責務
03 §1.3・§1.4 のとおり。追加の規則:
- **DOM に依存しない計算は、DOM を触るモジュールから切り出して純粋なモジュールにし、ユニットテストの対象にする**。例: 試合画面の段（tier）と高さの計算は `ui/match/layout.calc.js`（純粋）と `ui/match/layout.js`（DOM）に分ける。純粋なファイルは名前を `*.calc.js` にし、カバレッジの対象に入る（§7.1）。
- 1 ファイル 400 行を超えたら分割を検討する（`lint` は 600 行で警告）。1 関数 80 行を超えたらレビューで理由を聞く。

### 5.2 依存方向（`lint` で機械検査。esbuild の `metafile` の import グラフで判定）
| モジュール | import してよいもの |
|---|---|
| `src/config/` | なし |
| `src/data/` | `config/` |
| `src/core/` | `core/`、`config/`、`data/` |
| `src/match/`、`src/portrait/`（`render.js` を除く）、`src/**/*.calc.js` | `core/`、`config/`、`data/`、同じ層。**`*.calc.js` は v1.6 で `ui/**` から `src/**` に広げた**（03 §1.2 と同じにした。T1a-2 のレビュー TL-04）。`*.calc.js` が import してよいのは、そのファイルの層の行と、この行の**両方が許すもの**。「同じ層」は、同じフォルダの層の `*.calc.js` を指す。例: `src/platform/x.calc.js` は `core/types.js`・`core/hash.js`・`core/save/**`・`config/` と platform の `*.calc.js`。match と portrait（`render.js` 以外）はもともと純粋な層なので、そこに `*.calc.js` は作らない（作っても、同じ層の calc でない先は import できない。v1.7 の追補 3。T1a-3 のレビュー §3 (a)） |
| `src/portrait/render.js` | `core/`、`config/`、`data/`、`portrait/`（純粋な部分）。ui・app・platform・audio・match は不可（v1.6。T1a-2 のレビュー TL-04） |
| `src/platform/` | `config/`、`platform/`、および core のうち `core/types.js`・`core/hash.js`・`core/save/**`（純粋。ルールを含まない）だけ |
| `src/audio/` | `config/`、`data/`、`audio/`、`platform/`、`core/types.js` |
| `src/ui/` | `config/`、`data/`、`core/`（読み取り関数・型）、`match/`、`portrait/`、`platform/`、`ui/` |
| `src/app/` | すべて |
| `src/main.js` | `app/boot.js` だけ |
| `test/unit/` | `core/`・`match/`・`portrait/`（`render.js` 以外）・`config/`・`data/`・`*.calc.js`・`test/helpers/`、Node の組み込み（`node:` で始まるもの）。DOM を使うモジュールは import しない（jsdom などは入れない）。**例外は `test/unit/app.boot.test.js` の 1 本だけ**（v1.6。T1a-2 のレビュー SPEC-08）。このファイルは、起動の誤りの道を確かめるために、計算した URL の動的 `import()` で `app/boot.js` を読む。例外は `tools/check.mjs` の定数 1 か所に置く。ほかの test/unit で、文字列のリテラルでない引数の動的 `import()` は誤り（静的なグラフに出ない import を通さないため） |
| `test/helpers/` | `test/unit/` と同じ（v1.7 の追補 3。T1a-3 のレビュー SPEC-05。網は T1a-4）。`test/unit/` と `test/helpers/` では、`createRequire` と `require(` も使わない（計算したパスのモジュールを読めるため。SEC-12） |
- 循環 import は禁止（`lint` で検出）。
- `core`・`match`・`portrait`（純粋部分）・`*.calc.js`・`config`・`data`（`config`・`data` は追補 3 の追い。T1_spec v0.9.15 の N。読み込みの時に決まる値も決定性を壊すため）の**禁止 API**（`lint`）: `window`・`document`・`navigator`・`localStorage`・`indexedDB`・`performance`・`Temporal`（`Date` と同じ壁の時計。追補 4 の追い 4。網は T1a-5b ⑦）・`Date.now`・`new Date(`・`new` の無い `Date(`・括弧の無い `new Date`・`Math[`・`Date[` の添字（この 3 つは v1.6）・`Math` を値として使う形（分割代入・別名・引数など。`Math` は直後が `.` か `?.` と許された名前のときだけ使える）・識別子 `Date` のどの使い方も・`?.` の形（`Math?.random` は `Math.random` と同じに扱う）（この 3 つは v1.7 の追補。T1b のレビュー BREAK-09。落ちる入力と通る入力は T1_spec AC-T1a-15）・Math の一覧の外の名前（許すのは 03 §3.2 の演算 10 個（`sqrt`・`floor`・`ceil`・`round`・`trunc`・`abs`・`min`・`max`・`sign`・`imul`）と、Math の定数 8 個（`E`・`LN2`・`LN10`・`LOG2E`・`LOG10E`・`PI`・`SQRT1_2`・`SQRT2`。値が IEEE 754 で一つに決まる）。一覧の外（`Math.fround`・`Math.clz32` なども）は落とす。要るときは 03 §3.2 を直してから足す）・識別子 `globalThis`・`self`・`global`（文字列のキーでグローバルを引く形を塞ぐ）（この 2 つは v1.7 の追補 2。リードQA の DoR m-14・m-15）・`Math.random`・`Math.exp/log/log10/log2/pow/sin/cos/tan/atan/atan2/hypot/cbrt/expm1/log1p/sinh/cosh/tanh`（`asin`・`acos`・`asinh` なども）・`**`・`localeCompare`・`Intl.`・`toLocaleString`（ロケール依存）。03 §3.2 の決定性の規則を正とする。例外は `core/text.js` の `Intl.Segmenter`・`normalize` だけ（§4.3 D3。`.normalize` は呼ばない参照と `?.` を含めて text.js だけ）。**v1.7 の追補 3**（T1a-3 のレビュー §3 (b)・(d)・(f)・§5 の G・H・I・§6）: ①`Math`・`Date`・`Intl` は、プロパティの位置（`o.Math`）とオブジェクトのキー（`{ Date: 1 }`）でも数える（安全の側。T1a-3 で実装済み）②text.js の外では、語の `normalize` をどの形でも使わない（分割代入のキー・略記・別名・自前の関数の名前を含む）③添字の文字列のキー（`o['Math']`・`s['localeCompare']`）も、禁止の名前で数える（**追補 3 の追い**: キーの名前は、点の形でもどの受け手でも禁止になるもの〔`Math`・`Date`・`Intl`・`globalThis`・`self`・`global`・`localeCompare`・`toLocale` で始まる名前、text.js の外の `normalize`・`Segmenter`〕だけ。`random`・`now`・超越関数の名前のキーは、点の形が通るので見ない。データのキー〔`stats['exp']`〕と重なるため。リードQA の Q-3。添字の定義は T1_spec の T1a-4） ④**tsc（`tsconfig.core.json`。lib は ES2022、types は無し）を決定性の網の一部と数える**。DOM と Node の名前（`top`・`crypto`・`process`・`setTimeout` など）は tsc が止める。ES の lib にある非決定的な `WeakRef`・`FinalizationRegistry`・`SharedArrayBuffer`・`Atomics` は lint で禁止する。そのため純粋な層では `@ts-expect-error` を使わない（LINT-14）。`@ts-nocheck` はどこでも使わない。src の下に `.mjs` を置かない（tsc の設定は `.js` だけを見る）。tsc の設定（lib・types・include・exclude）と純粋な層の範囲が一致することは、テストで見る（**追補 3 の追い**。リードQA の M-6）⑤LINT-08 と LINT-10 は、正規表現の中身を残した形にも当てる（「}」の後の「/」の読み違えで見逃さないため）⑥src の JS で `.constructor.constructor` と添字のキー `'constructor'` を禁止する（LINT-10。Function に届くため）。②〜⑥ の網は T1a-4。**既知の見逃し**: 変数に入れたキー（`o[k]()`）と、変数を経由して Function に届く形（純粋な層ではレビューで見る）。`.d.ts` で DOM や Node の名前を宣言して tsc を黙らせる形（追補 3 の追い。レビューで見る）。**追補 4**: 既知の見逃しは §4.9 の類（A・G）で読む。src の `/// <reference` の指示（lib・types・path・no-default-lib）は、型の誤りを消すための普通の手当てとして書きうるうえ、1 行で core の tsc の網を全部の純粋な層で外すので、禁止する（LINT-14。網は T1a-5a。テックリードが、純粋な層の .js の 2 行目の `/// <reference lib="dom" />` で tsc と lint の両方が通るのを確かめた）。純粋な層では、識別子 `Function` のどの使い方も、`.constructor` の直後の `(`・`?.(` も禁止する（LINT-08。T1a-5b）。

### 5.3 命名・書式
03 §13 の規約 12・13 のとおり（関数・変数は camelCase、typedef は PascalCase、定数は UPPER_SNAKE、ファイルは camelCase.js〔src/ の JS。言語などの接尾辞は `strings_ja.js` のように下線で付けてよい。tools/・test/ の道具とテストの補助は下線の区切りも許す。v1.6、T1a-2 のレビュー SPEC-09〕、2 スペース、セミコロンあり、シングルクォート、1 行 120 字）。追加:
- 真偽値は `is`・`has`・`can`・`should` で始める。
- 単位を名前に入れる: `durationMs`、`delaySec`、`sizeBytes`、`lenChars`。
- `Result` 型（`{ok:true, value}`／`{ok:false, reason, detail?}`）の `reason` は小文字の英単語の列挙（`'quota'` など）。画面の文言は `data/strings_ja.js` で `reason` から引く。

### 5.4 型（JSDoc＋tsc。ADR-0002）
- すべての `.js` の先頭に `// @ts-check`。export するものには JSDoc（引数・戻り値・意味・単位）。
- 型検査は 3 つの設定で行う（`npm run lint`）:
| 設定 | 対象 | lib | types |
|---|---|---|---|
| `tsconfig.core.json` | `src/config`・`src/data`・`src/core`・`src/match`・`src/portrait`（`render.js` を除く）・`src/**/*.calc.js` | `ES2022` | なし（DOM の型が混ざると型エラーになる） |
| `tsconfig.web.json` | `src/**` | `ES2022`・`DOM`・`DOM.Iterable` | なし |
| `tsconfig.node.json` | `tools/**`・`test/**`（`tools/model_check/`・`tools/workflows/`・`tools/pmo/`・`tools/handover/`（既存の道具。試作・ワークフローの台本・PMO の補助で、規約の対象外）と、lint の規則のテスト用のわざと違反した入力（`test/tools/fixtures/check/**`）を除く。2026-12-04） | `ES2022` | `node`（`@types/node` を devDependency に追加。ADR-0008） |
- 共通: `checkJs`、`allowJs`、`noEmit`、`strict`、`noImplicitReturns`、`noFallthroughCasesInSwitch`、`module: ESNext`、`moduleResolution: Bundler`、`skipLibCheck`。
- `any` は書かない。やむを得ない場合は `/** @type {any} */` に理由のコメントを付ける（レビューで確認）。`@ts-ignore` は禁止、`@ts-expect-error` は理由のコメント付きで可。
- 03 §10.1 の `jsconfig.json` 1 本の案は本節に置き換える（03 は改訂待ち）。

### 5.5 設定値の集約（`src/config/`）
- マジックナンバーは `src/config/*.js` に置き、GDD・04 の節番号をコメントに書く（03 §13 規約 6）。表は `src/data/`。
- 各ファイルは `export const X = Object.freeze({...})`。実行時に書き換えない（テストで差し替えるときは関数の引数で渡す）。
- ファイルの持ち主（03 §12.1）: `version.js`=T1a（`ENGINE_VERSION` は T2a〜T2c・B1 が上げる）、`fight.js`=T2a、`career.js`=T3、`timing.js`=T2c（ADR-0012 の追補。旧 T5）、`ui.js`=T4、`audio.js`=T7、`storage.js`=T4、`budget.js`=T4、`backup.js`=T3b（`core/backup.js` と同じ）、`portrait.js`=T6（v1.5 の追補: 雛形は T1b が 9 つとも作る。export の名前はファイル名を大文字にしたもの〔`FIGHT` など〕）。バランス担当は P1-A の B1 で `fight.js`、P1-C で `fight.js`・`career.js` の係数だけを変える。
- 技術の予算（§1 の数値）は `src/config/budget.js`（アプリが使うもの: 画像の上限、セーブの警告など）と `tools/budget.mjs`（ビルド・テストが使うもの: サイズ、起動時間など）に置き、本書の表と一致させる。
- バランスの目標値は `tools/sim/targets.js` の 1 か所だけ（03 §11.3）。

### 5.6 エラー処理
| 種類 | 例 | 扱い |
|---|---|---|
| 想定内の失敗 | 容量不足、画像が読めない、ファイルの形式違い、IndexedDB が使えない | **例外にしない**。`Result`（`{ok:false, reason}`）で返し、画面は `reason` から文言を引いて出す。`console.error` には出さない（E2E のコンソールエラー 0 件の検査を誤って落とさないため。`log.info` に記録） |
| プログラムの誤り | 不変条件の違反、未知のコマンド、型の食い違い、`ReplayMismatchError` | `Error` の派生クラス（`InvariantError` など。`code` を持つ）を投げる。境界（`store.dispatch`、シーンの `frame`・イベント処理の包み、`boot`）で捕まえて `app/errors.js` に記録し、`console.error` に出し、トースト「問題が起きました」を出して続けられるなら続ける。`reduce` の例外では保存しない（§3） |
| 致命的 | 起動できない | §3 のセーフモード |
- **InvariantError と InvalidDataError の分け方**（v1.7。v1.7 の追補で直した。T1b のレビュー SPEC-07）: `InvalidDataError` を投げるのは**検証の関数だけ**にする: 保存データ・書き出しファイルの検証（§4.4 の V1〜V8）、config の値の検証（T2_spec AC-T2b-13）、シミュレーションの入力 `MatchInput` の検証（AC-T2a-10）。外から来た値と設定の値の形の誤りは、ここで全部見つける。それ以外の core の関数（`hash32` の鍵〔`hash-key`〕・`deriveSeed`・`createRng`・`rngFromState`・`checksum32`・`hashBytes`・`hex32`・`math`・`text`・`seeds` など）は、引数の型・範囲の誤りで `InvariantError` を投げる。保存データから来た値（世界シード・`rngState`・ID）でも、検証の後に渡るので、道具の関数で見つかったら検証の抜け（プログラムの誤り）として扱う。理由: セーブを壊す変異テスト（§7.3 の save の行）は、例外が `InvalidDataError` だけであることを求める。道具の関数が `InvalidDataError` を投げると、検証に抜けがあってもこのテストが通ってしまう。`InvariantError` にしておけば、抜けがテストで見える。code と種類の一覧は `docs/tech/reviews/code_T1b_2026-12-05.md` §4.5。
- `window.onerror`・`unhandledrejection`・`securitypolicyviolation` を `app/errors.js` が捕まえ、最新 100 件をリングバッファに持つ（`__game.errors()`）。外部には送らない。
- 空の `catch` は禁止。意図して無視するときは `// 意図的に無視: <理由>` を書く。
- Promise は必ず `await` するか `.catch` を付ける（浮いた Promise を作らない）。

### 5.7 ログ
- `app/log.js` の `log.debug/info/warn/error` だけを使い、`console.*` を直接呼ばない（`lint` で検査。`tools/`・`test/` は除く）。
- 本番ビルドの既定は `warn` 以上を記録、`?debug=1` か dev ビルドで `debug` 以上。記録は端末内のリングバッファ（200 件）だけで、外部に送らない。端末診断で見られる。
- ログに画像のバイト列やセーブの全文を書かない（大きさ・ID・理由だけ）。

### 5.8 文書化
- 各モジュールの先頭に、責務と根拠の節（GDD §・03 §・04 §）を 1〜3 行で書く。
- インターフェース（03 の凍結点 F1〜F5 のもの）を変えたら、03 を更新し、dev_log に書き、影響する担当に知らせる。テックリードの承認が要る（03 §12.1）。
- 技術判断は ADR に残す（`docs/tech/adr/README.md` の手順）。
- コメントは「なぜ」を書く。「何をしているか」はコードで分かるように書く。

---

## 6. テストのしやすさ

### 6.1 純粋関数と差し替え（注入）
| 差し替えるもの | 仕組み | テストでの使い方 |
|---|---|---|
| 乱数 | core の関数は `Rng` を引数で受け取る。シードは `deriveSeed(world, stream, ...ids)`（03 §3.1） | 固定のシードで決定的に検査。シードを振って性質を検査 |
| 時計 | `TimeSource`（`app/time.js`。本番は `performance.now`、テストは `ManualTime`）。日時は `ctx.now`（`reduce` の第 3 引数） | E2E は `__game.debug.time.fastForward(sec)`。実時間の確認は QE-15 |
| 保存先 | `kv`（localStorage の包み）と `ImageStore` はインターフェースで受け取る。`test/helpers/` にメモリ版と**障害を起こす版**（quota・unavailable・hang・corrupt） | ユニット。E2E は `__game.debug.faults()` |
| 環境 | `platform/env.js` の判定結果を `__game.debug.env()` で上書きできる | QE-12（iOS・非 standalone・最終書き出し日時の偽装） |
| 音 | `audio/engine.js` は `AudioContext` の作り方を引数で受け取る | ユニットではフェイク、E2E では本物 |
- core の関数は**入力を書き換えない**（例外は MatchState。03 §3.2）。dev ビルドではストアの状態と MatchInput を deep freeze して違反を検出する。

### 6.2 `window.__game` の契約（v1。03 §11.5・04 §12・06 §16 を 1 本化。ADR-0010）
- **正はこの表**。03 §11.5 と 04 §12 の `window.__game.ui` は、この表に合わせて改訂する（04 の `__game.ui.tier` などは `layout()` に入れる）。
- 共通の規則: ①返す値は JSON にできる素のデータの**複製**（内部の参照を渡さない）②`apiVersion` を持ち、互換の無い変更をしたら上げて QA に知らせる ③非同期のものは Promise を返す ④本番ビルドにも含める（配布物 1 枚でテストする）。`debug` は URL に `?debug=1` があるときか dev ビルドのときだけ生える ⑤`debug` 以外は副作用を持たない ⑥**再生位置より先の試合の情報を返さない**（`peekBuffer()` を除く。QR-028）。

| 名前 | 返すもの・すること | 使う検査 |
|---|---|---|
| `apiVersion` | `1` | — |
| `version` | `{app, engine, schema, phase, build}` | 全 E2E |
| `ready` | 起動完了（`app:ready`）で解決する Promise | 全 E2E |
| `scene()` | 現在のシーン ID | 全 E2E |
| `state()` | `{save, hall, settings, ui}` の複製 | QE-11 |
| `match()` | `null` か `{status, t, r, G, speed, paused, pauseReasons, prompt, result}`（再生位置まで） | E2E-06・10、QE-11 |
| `layout()` | `{mode, tier, appH, safeArea:{top,right,bottom,left}, regions:{header, ring, graph, panels, speed}, graph:{ticker, scoreBand, chips, markers}}`（矩形は DOMRect 相当の素のデータ） | P1-M3、UI-L2、QE-01・03（T-01） |
| `hitRegions()` | `{source:'dom'\|'canvas', id, x, y, w, h}[]` | P1-M2、UI-T1・T2 |
| `errors()` | 捕まえたエラー・CSP 違反（最新 100 件） | 全 E2E |
| `debug.newCareer({seed, preset, style, name})`・`dispatch(cmd)`・`goto(sceneId, fixture?)` | 状態を作る・シーンへ直行（T-09 の Phase2・3 のフィクスチャを含む） | E2E 全般 |
| `debug.time.fastForward(sec)`・`setScale(k)`・`mode('real'\|'manual')` | 時計の操作（T-14） | E2E、QE-15 |
| `debug.speed(1\|2)`・`pause()`・`resume()`・`choose(i)`・`skip()`・`forceRetire()`・`advanceCycles(n, bot)`・`setStat(k, v)` | 操作の近道 | E2E |
| `debug.fps()`・`debug.perf()`・`debug.bench()` | §1 の計測値 | E2E-11、QE-13 |
| `debug.audio.state()`・`debug.audio.voices()` | 音の状態・鳴っている声部の数 | QE-08、UI-S2 |
| `debug.fxLog()` | 演出のログ（閃光・揺れ・インパクト・音の予約時刻）の最新 500 件 | UI-M1〜M5 |
| `debug.drawLog({on})` | Canvas の描画の記録（`on:true` の間、`setLineDash`・`fillStyle` のパターン・`font`・`fillText` などの呼び出しを最新 2,000 件まで記録して返す。`?debug=1` のときだけ ctx を包む） | UI-A1・UI-X1（E2E-16・28） |
| `debug.storage.mode()`・`usage()`・`estimate()`・`clearAll()` | 保存方式・使用量 | QE-06、E2E-07 |
| `debug.imageHash(id)` | 画像のバイト列の hash | P1-D1・D2 |
| `debug.hashMatch()`・`debug.hashFights({seeds, R})` | 現在の試合のハッシュ／ブラウザの中で N 試合を計算したハッシュ（T-07） | QE-04 |
| `debug.journal()` | §6.3 のコマンドの記録 | 欠陥の再現 |
| `debug.safeArea({top, right, bottom, left})` | 安全領域の値の上書き（T-02） | QE-01 |
| `debug.faults({idb, ls, imageDecode, share})` | 障害の注入（T-03）: `idb: 'unavailable'\|'hang'\|'quota'`、`ls: 'quota'`、`imageDecode: 'fail'`、`share: 'unsupported'` | QE-06 |
| `debug.env({ios, standalone, inApp, lastExportAt, persist})` | 環境の偽装（T-04）。呼ぶと `backupAdvice` を計算し直し、案内の表示を更新する。**起動の時点の判定（standalone の初回起動など。I-035）を偽装するとき**は、読み込みの前に Playwright の `page.addInitScript(() => { window.__GAME_ENV__ = {standalone:true, ios:true} })` で値を置き、`?debug=1` を付けて開く。`platform/env.js` は `?debug=1` のときだけ `window.__GAME_ENV__` を読み、本物の判定の上に重ねる（本番では読まない）。保存領域が空の初回起動は、`debug.storage.clearAll()` の後に再読み込みして作る | QE-12（QR-009・QR-049） |
| `debug.metrics()` | 端末内の計測（§6.6 の `playtime`＋重ね表示の切り替え。T-05） | DEV-09、PT |
| `debug.display({fontScale:'large', wideFont:true})` | 文字サイズ「大」・広いフォントの強制（T-08） | QE-02・14 |
| `debug.peekBuffer()` | 先行計算のバッファ（デバッグ専用。先の展開が見える） | 開発のみ |
- 自己診断は `?selftest=1` で開く別の画面（T-06）。`__game` とは別に、画面に結果を出す。

### 6.3 決定的なリプレイ
| 単位 | 入力 | 再現の仕方 |
|---|---|---|
| 試合 | `MatchInput`＋`ChoiceRecord[]` | `simulateFight(input, {log})`・`replay(input, log)`（03 §3.3）、`node tools/sim.mjs one --seed --a --b --log`。ハッシュは `hashMatch` |
| キャリア | 開始時のセーブ（または `null`）＋受理したコマンドの列（`{cmd, now}`） | `__game.debug.journal()` が `{v:1, engine, schema, initial, cmds}` を返す。`node tools/replay.mjs <journal.json>` が Node で `reduce` を順に適用し、最後のセーブのハッシュを出す。ブラウザのセーブのハッシュと一致すること |
| エンジン間 | 固定シードの N 試合 | Node のゴールデン値と、Chromium・WebKit の中で計算したハッシュが一致（QE-04）。実機でも自己診断で同じハッシュ（DEV-01） |
- `reduce` は `(save, cmd, ctx)` 以外の何にも依存しない。予報の本数のように端末の速さで変わる値は、`attachForecast` のようにコマンドの**データとして**記録されるので、記録からは同じ結果になる。
- 欠陥の起票（`docs/qa/defects.md`）には、可能ならジャーナル（または `sim one` の引数）を付ける。

### 6.4 ゴールデン値
- 乱数・ハッシュの既知ベクトル（`test/fixtures/golden_rng.json`）、プリセットの SVG のハッシュ、試合の fixture のハッシュを固定する（03 §11.2）。
- 変えてよいのは意図した変更のときだけ。`node tools/golden.mjs` で更新し、`ENGINE_VERSION` を上げ（試合の結果が変わる場合）、差分を dev_log に書く。レビューではゴールデン値の差分を必ず確認する。

### 6.5 テスト可能性の規則（06 §16 の T-10〜T-13・T-15。ADR-0012）
| # | 規則 | 担当 |
|---|---|---|
| T-10 | `tools/sim.mjs` の出力の各指標に、95% 区間（割合は 1.96·√(p(1−p)/N)、平均は 1.96·s/√N）と、前回の結果（`docs/test_reports/sim/` の最新）との差を付ける。判定は 06 §6.2 の pass／warn／fail | T2・T3 |
| T-11 | 肖像の見本帳を作る道具 `tools/portraitSheet.mjs`（全プリセット＋ランダム 200 体 × 各表示サイズを 1 枚の HTML に並べる。QS-06）。出力はコミットしない | T6 |
| T-12 | 文言データ（`src/data/*_ja.js`）は 1 件を `{id, text, tags, vars, tone?}` の形にする。`tags` は**カテゴリだけ**（トーンを入れない）、`vars` は差し込み変数の名前の配列。**`tone` は `'humor'\|'serious'\|'light'` のちょうど 1 つ**（2026-12-04、TL-9）: `'light'` は「シリアスの件で、選択肢か結果の文に軽い一言を入れたもの」で、数えるときはシリアスの件に含め、「笑いのある件」（humor＋light）にも含める。`tone` は数える対象のレコードにだけ**必須**で、ほかのレコード（選択肢・結果・雑談以外の実況など）には**付けない**（二重に数えないため）。対象は 3 つ: ①GDD §8.1 が数える人生イベントの**本文のレコード**（単発の件とアークの段のそれぞれ。S-008 ①。3 値のどれか）②**実況の雑談のレコード**（`tags` に `'chatter'` があるもの。GDD §3.9 の「雑談の 1 割はユーモア」、REQ-023 の実況 5〜15%。値は `'humor'`・`'serious'` のどちらかで、`'light'` は使わない〔選択肢・結果の文が無いため〕。2026-12-04、リードQA の問いへの答え）③**会長のひとことのレコード**（`tags` に `'chairman'` があるもの。GDD v1.2.2 §7.1・§8.1 の「ユーモア 1 割」、件数で 5〜15%。値は ② と同じく `'humor'`・`'serious'` で、`'light'` は使わない。企画オーナーの答え、2026-12-04）。QU-05 はこの形と、人生イベントのユーモアの割合・軽い一言の割合・笑いのある件の割合、**実況の雑談のユーモアの割合**（雑談の件のうち `tone` が humor の件の数 ÷ 雑談の件の数）、**会長のひとことのユーモアの割合**（同じ数え方）を、それぞれ別に数える（上限の値は GDD §8.1・S-008・PI-026 の結論。検査の値は 1 か所の定数）。納品する GD・企画オーナーに PM 経由で伝える | T3（形式）・GD（中身） |
| T-13 | UI・音は、`match/director` が出す「再生位置までの Cue」だけを読み、`MatchRunner` の先行計算のバッファを直接読まない（03 §4.7 を UI にも広げる）。`lint` で `ui/`・`audio/` から `match/runner.js` の import を禁止する（`app/` だけが持つ） | T5 |
| T-15 | 画面に出す数値の丸め・ランク・％表示・「あと約 N 戦」などは、`core/format.js`（純粋）の関数 1 か所で作る。UI は自分で丸めない。丸めとランク判定の規則そのものは GDD に書く（企画オーナー。G0 の修正ラウンド） | T3（関数）・T5・T8（使う側） |

### 6.6 端末内のプレイ時間の記録（D-017・D-043。ADR-0014）
- 目的: 時間要件「速度操作を自由にした実プレイで 20〜40 分」（00 P0-8a）の実測と、退屈の目安（QR-032）。**外部には送らない**。
- 置き場所: `SaveData.career.playtime`（キャリアに付いて回り、引退まとめと端末診断に出す。書き出しファイルにも入る）。1 試合あたり 100 バイト程度。
- 形:
```js
/** @typedef Playtime
 * @property {number} totalMs        // 画面が見えていた時間の合計（非表示の時間は数えない）
 * @property {number} offFightMs     // 試合の外（オファー・キャンプ・試合前・結果など）
 * @property {{no:number, R:number, endR:number, x1Ms:number, x2Ms:number, pausedMs:number,
 *   choiceMs:number, choices:number, timeouts:number, skipped:boolean, skipAtT:number|null,
 *   autoMode:boolean}[]} fights      // 試合ごと。x1Ms・x2Ms は各速度で再生していた実時間
 */
```
- 計り方: 実時間（`TimeSource`）で、`visibilityState==='visible'` の間だけ数える。`reduce` は純粋なので、計測値は `app/` が測り、コマンド（`{type:'recordPlaytime', ...}`）の**データとして**渡す（ジャーナルから再現しても同じ値になる）。保存の回数を増やさないよう、試合の確定（`commitFight`）とサイクルの区切りでまとめて渡す。
- 出すところ: `__game.debug.metrics()`、引退まとめ、端末診断（自己診断）。時間モデル（`timeModel`）の引数（×2 の割合・スキップ率）と突き合わせる。

---

## 7. ユニットテストの充足基準

DoD（qa/README §6.2）の「ユニットテストがある」を、テックリードが次の基準で判定する（05 §5.3）。**基準を満たさないタスクは未完了**。

### 7.1 カバレッジ（モジュール別の下限）
計測: `node --test --experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/lcov.info`（＋画面用の `spec`）。Node の `--test-coverage-lines` などの閾値は全体の値しか見ないので、`tools/coverage.mjs` が lcov を読んでモジュール別に判定する。
- **テストが一度も import しないファイルは、カバレッジの表に出てこない**（0% ではなく「見えない」。2026-11-07 に Node 22.23.4 で確認）。そこで `tools/coverage.mjs` は下表の対象ファイルを列挙し、lcov に無いものは 0% として不合格にする。
- lcov の `SF:` は Windows では `\` 区切りになるので、`/` に直してから照合する。
- 1 行に収まる関数は、呼ばれなくても「行」は通ったことになる（宣言の行が実行されるため）。**関数のカバレッジも必ず見る**。

| 対象 | 行 | 分岐 | 関数 |
|---|---|---|---|
| `core/rng.js`・`hash.js`・`seeds.js`・`math.js`・`text.js`・`errors.js`（`errors.js` は v1.7。T1_spec AC-T1b-09） | 100 | 95 | 100 |
| `core/save/**`（schema・migrate・exportFormat） | 95 | 90 | 100 |
| `core/fight/**` | 90 | 85 | 95 |
| `core/stats.js`・`core/career/**` | 90 | 80 | 90 |
| `match/**`、`portrait/**`（`render.js` を除く）、`src/**/*.calc.js` | 80 | 70 | 85 |
| `core/**` 全体（06 §1 Q11 の目標と同じ） | 90 | 80 | — |
| `data/**` | 閾値なし。**スキーマ検査のテストが必須**（P1-U4・U5、QU-05） | | |
| `platform/**`・`app/**`・`ui/**`（`*.calc.js` 以外）・`audio/**` | ユニットの閾値なし。E2E で確かめる。ただし `platform/` の中の純粋な関数（形式の判定・寸法の読み取り・base64・チェックサムなど）は `*.calc.js` か `core/` に置いてユニットの対象にする | | |
- 除外してよいのは、dev 専用の分岐（`__DEV__`）と、到達しないことを型で保証した `default` だけ。除外は `/* node:coverage ignore next */` に理由のコメントを付け、レビューで確認する。
- 下限は「最低限」。下限を満たしても §7.2 の観点が欠けていれば不足とする。

### 7.2 必須の観点
| # | 観点 | 中身 | 特に必要なモジュール |
|---|---|---|---|
| U1 | 境界値 | 0・1・上限・上限+1・空・最大数。能力 1/99、才能上限 55/97、HP 0、G ±100、R=4/12、TP 0、疲労 0/100、画像 100 枚目と 101 枚目、セーブ 40 万文字 | core 全体、save、ImageStore の上限 |
| U2 | 不変条件 | GDD §3.1 の I1〜I5、η ≥ 1.00（P1-T2）、才能上限の合計 560±7（P1-U6）、`reduce` が入力を変えない、受理しないコマンドで save が変わらない | fight、career |
| U3 | 決定性 | 同じシード・入力 → 同じハッシュ（2 回実行・`replay`・区間ごとの `advance` で一致。P1-U1）。乱数を引く回数（03 §3.1）。ゴールデン値 | rng、hash、fight、portrait（SVG のハッシュ） |
| U4 | 異常系 | 不正な入力（範囲外、NaN、未知の列挙値、ASCII 以外を `hash32` に渡す）で、決められた型の例外か `Result` が返る。部分的に壊れた状態が残らない | 全モジュール |
| U5 | 移行 | `SAVE_SCHEMA` の各版のフィクスチャ（`test/fixtures/saves/schema<n>_*.json`）が読み込める。未来の版を拒否する。移行の後に検証を通る | save |
| U6 | 式の手計算 | GDD の式は手で計算した具体例を 1 つ以上（例: 普通型 31 歳の加齢）。数値は期待値をそのまま書き、テストの中で同じ式を計算し直さない | career、fight、stats |
| U7 | 検証と無害化 | §4.4 V1〜V5 と §4.5 の各規則に、拒否されるケースが 1 つ以上（`__proto__`、深すぎる入れ子、長すぎる名前、SVG の画像、寸法の上限超え） | save、text、画像の判定 |
| U8 | 往復 | 書き出し → 読み込みで一致（P1-D1 の論理部分）、`seedToCode` ⇔ `codeToSeed`、JSON の往復で数値が変わらない | save、seeds |

- タスクの完了を申告するときは、上の U1〜U8 のうち該当するものを、テストの名前と対応づけた表で示す（§7.5）。
- モジュール別の追加の必須項目（lead-qa と合意）:
  - **試合画面の段（tier）の計算**（`ui/match/layout.calc.js`）: 04 §5.1 の「実例（計算値）」の表の全行をそのままフィクスチャにして、tier と各領域の高さが ±1px で一致すること（UI-L2）。±8px のヒステリシスを境界値（例 H_avail 752・759・760・768 を上下から近づける）で検査すること（QR-001・002）。
  - **`data/**`**: スキーマ検査に、テキストの静的検査（QU-05: 実況 20 字〔04 Q-02・GDD v1.2 で確定〕・本文 120 字・選択肢 16 字、差し込み変数がすべて解決できる、禁止語、重複、§6.5 T-12 の形）を含める。文言の納品のたびに `check` で回る。

### 7.3 性質ベースのテスト（シードを振る大量実行）
- 依存を足さず、`for (let i = 0; i < N; i++) { const seed = base + step * i; … }` で書く。**失敗したら、そのシードと入力を表示する**（そのまま `sim one` で再現できる形）。
- 段階: **quick**（`npm run check`。1 本のテストファイルは 10 秒以内。**この 10 秒は `test/unit` のテストに当てる**。道具のテスト〔`test/tools`〕は check の ② の合計の目安〔`tools/budget.mjs` の `DURATION_BUDGETS`〕で見て、1 本がカバレッジ付きで 30 秒を超えたら分ける。v1.5、T1a-1 のレビュー SPEC-06）と **full**（`npm run verify`・ゲート前。GDD どおりの件数）。環境変数 `TEST_TIER=full` で切り替える。GDD の受け入れ基準（P1-U1・U2・U6）の**合否は full で判定**する（lead-qa と合意）。
- **試合エンジンを変えたコミットは、`check` でも試合のテストを full で回す**: `check` はリポジトリの根で `git diff --name-only HEAD`（ステージ済み・未ステージを含む）と `git ls-files --others --exclude-standard`（**追跡していない新しいファイル**。S-009 ではタスクの間、新しいファイルは未コミットのまま残るため。リードQA の T1 DoR M-1）を合わせて見て、`src/core/fight/**`・`src/core/rng.js`・`hash.js`・`seeds.js`・`math.js`・`src/config/fight.js`・`src/data/styles.js`・`tactics.js`・`choices.js` のどれかが変わっていたら、`test/unit/fight.*.test.js` を `TEST_TIER=full` で実行する（lead-qa と合意。ゲートの前は常に full）。git が使えない・リポジトリの中でないときは full に倒し、段の表に理由を出す（T1_spec AC-T1a-07）。

| 場所 | 性質 | quick | full |
|---|---|---|---|
| fight（P1-U1） | 2 回実行・`replay`・区間ごとの `advance` でハッシュが一致（選択なし／ランダムな選択ログ） | 200 シード | 1,000 シード |
| fight（P1-U2） | I1・I3: \|G\|=100 は決着の tick だけ、判定の試合は全 tick で \|G\|<100、相打ち KO なし | 1,000 試合 × R=4〜12 | 10,000 試合 × R=4〜12 |
| fight（P1-U3） | 予報・答え合わせの回数で本番の結果が変わらない | 50 シード | 500 シード |
| career（P1-U6） | 才能上限の合計 560±7、各値 55〜97 | 2,000 人 | 10,000 人 |
| career | bot で 1 キャリアが例外なく完走し、不変条件（試合数 ＝ 戦績の合計、資金の収支、年齢が増えるだけ）が成り立つ | 20 キャリア | 1,000 キャリア（`sim` 側） |
| rng | `int(lo, hi)` が範囲内、`int(0, 9)`・`weighted([1, 2, 3, 4])` の分布の χ² 統計量が有意水準 0.001 の臨界値（自由度 9 は 27.877、自由度 3 は 16.266）未満（T1_spec AC-T1b-05） | 10 万回 | 100 万回 |
| save | 正しいセーブを 1 か所ずつ壊した変異（型・範囲・キー・`__proto__`・切り詰め）がすべて拒否され、例外が `InvalidDataError` だけ | 200 変異 | 2,000 変異 |
| save | 書き出し → 読み込みの往復（画像 0・1・100 枚） | 3 ケース | 同じ |
| portrait | 任意のシードの `randomParts` が値域内、SVG が決定的、12KB 以下（UI-P3） | 1,000 体 | 10,000 体 |
| text（名前の正規化） | ランダムな Unicode 列で、出力が D3 の上限に収まり、制御文字が無い。2 回かけても変わらない（冪等） | 2,000 件 | 20,000 件 |

### 7.4 書き方の規則
- `node:test` と `node:assert/strict` だけを使う。テストの名前は「何をすると・どうなる」（例 `reduce: phase が camp でない時の setCamp は rejected を返し save を変えない`）。
- 1 つのテストは 1 つの性質を見る。アサーションの無いテスト、スナップショットだけのテストは不可（ゴールデン値は §6.4 の対象に限る）。
- 実装の内部（非公開の関数・内部状態）ではなく、公開の API で確かめる。
- `setTimeout`・実時間を待たない。時計は `ManualTime`。
- テストの間で状態を共有しない（モジュールの最上位に可変の状態を置かない。03 §13 規約 3）。
- 不安定なテスト（実行ごとに結果が変わる）は 0 件。出たら原因を直す（再実行で済ませない。06 §11）。
- 入力データは `test/helpers/builders.js`（`makeBoxer()`・`makeMatchInput()` など。既定値に上書きする形）で作り、巨大な固定ファイルに頼らない。
- 欠陥を直すときは、再現テストを先に書く（03 §13 規約 14）。

### 7.5 充足の判定の手順（DoD の技術項目）
1. 担当が完了を申告するときに、次の 3 つを出す: ①`npm run check` の結果（緑）②`coverage/summary.md`（`tools/coverage.mjs` がモジュール別の表を出す）③観点の対応表（§7.2 の U1〜U8 × テストの名前。該当しない観点は「なし」と理由）。
2. テックリードがレビューする:
   - 下限（§7.1）を満たすか
   - 観点（§7.2）に抜けが無いか。GDD の式・受け入れ基準（P1-Ux・Tx・Dx）に対応するテストがあるか
   - アサーションの中身（期待値が手計算か、テストの中で同じ式を計算し直していないか）
   - **抜き取りの壊し試験**: 重要な分岐か係数を 1〜2 か所わざと変えて（ローカルだけ。コミットしない）、テストが落ちることを確かめる。落ちなければ「不足」
3. 判定: **充足**／**条件付き充足**（軽い不足があり、期限と担当を決めて次のタスクで補う）／**不足**（未完了。差し戻す）。
4. 記録: `docs/tech/reviews/code_<タスク>_<日付>.md` に、判定・カバレッジの表・指摘を書く。リードQA が DoD の確認で参照する。

---

## 8. 依存関係の方針（ADR-0008）
| # | 規則 |
|---|---|
| P1 | **実行時の依存（dependencies）は 0**。成果物（`dist/index.html`）にはこのリポジトリのコードだけが入る |
| P2 | devDependencies は許可リストのものだけ: `esbuild`、`typescript`、`@playwright/test`（1.58.2）、`@types/node`（22 系）。**P1-A の版（2026-12-04 に npm で確認）: `esbuild` 0.28.2、`typescript` 7.0.2、`@playwright/test` 1.58.2、`@types/node` 22.20.7**（TypeScript 7 で JSDoc の検査に差が出たら 6.0.3 に戻す。ADR-0008 の追補）。それ以外を足すときは ADR を書き、テックリードが承認する（費用・外部サービスが関わるものは PM に上げる） |
| P3 | 版は**完全に固定**（`^`・`~` を使わない）。`package-lock.json` をコミットし、インストールは `npm ci` |
| P4 | 足す前に確かめる: 自前で数十行で書けないか、メンテナンスされているか、ライセンス（MIT・Apache-2.0・BSD・ISC）、推移的な依存の数、インストール時のスクリプトの有無 |
| P5 | 版を上げるのは、フェーズの開始時か、必要な修正があるときだけ。上げたら `npm run verify` を通し、dev_log に書く。`@playwright/test` は手元のブラウザのキャッシュと同じ版にそろえる（03 §10.1） |
| P6 | `npm audit` の結果は版を上げるときに確認し、開発用の依存の脆弱性でも成果物に入らないことを確かめる（dist の静的検査 N2 が最後の網） |
| P7 | 外部のサービス（CDN・解析・フォント・エラー収集）は使わない |

---

## 9. コードレビューのチェックリスト
すべてのタスクで、作者以外が確認する（05 §4.6）。テックリードが承認する。記録は `docs/tech/reviews/code_<タスク>_<日付>.md`（§7.5 と同じファイル）。
| 区分 | 確かめること |
|---|---|
| 仕様整合 | GDD・03・04 の該当節（番号）と一致するか。数値は `config/`・`data/` にあり、節番号のコメントがあるか。仕様と違う判断をした箇所は decision_log の提案欄か ADR に出ているか |
| 設計 | 依存方向（§5.2）を守るか。core に DOM・時刻・`Math.random`・超越関数が無いか。入力を書き換えていないか。DOM に依存しない計算は純粋なモジュールに切り出したか |
| 規約 | `// @ts-check`・JSDoc・named export・命名・ファイルの大きさ。`console.*` を直接呼んでいないか。空の `catch` が無いか |
| テスト | §7 の充足基準。直した欠陥の再現テスト。ゴールデン値の差分に理由があるか。E2E が要る変更なら E2E があるか |
| 決定性 | 乱数を引く順序を変えていないか（変えたなら `ENGINE_VERSION` とゴールデン値）。`sort` の比較関数が全順序か。オブジェクトのキー順に依存していないか |
| データ | `SaveData` の形を変えたら `SAVE_SCHEMA`・移行関数・フィクスチャがあるか。保存の上限（§1.6）を守るか。画像とセーブの書く順序 |
| 性能 | rAF の中で毎フレーム配列・オブジェクトを作っていないか。`shadowBlur`・`filter` を使っていないか。Canvas の DPR 上限。長い計算の時間分割（8ms）。リスナー・タイマー・AudioNode・objectURL の後始末 |
| セキュリティ・プライバシー | §4 のチェックリスト: 外部通信の API・URL が無い、`innerHTML` 等が無い、読み込むデータを §4.4 の手順で検証、画像を §4.5 の手順で扱う、ログに個人のデータを書かない |
| 互換 | 下限（§2）で使えない API を使っていないか。機能検出（§2.3）。iOS・Android・PC・file:// の分岐が `env.js` に閉じているか |
| アクセシビリティ | タップ領域 44px、ホバーに頼らない、色だけに頼らない（04 §9）、`aria-live`・`role=dialog`（UI-A4）、`prefers-reduced-motion`、文字は 12px 以上 |
| テストのしやすさ | 新しい画面・状態に `__game` から到達できるか（`goto` のフィクスチャ）。検査に必要な値を `layout()` などで出しているか |
| 文書 | 03・04・dev_log の更新。インターフェースを変えたら 03 と担当への連絡 |
- 判定: 承認／条件付き承認（軽微な指摘を次のコミットで直す）／差し戻し。セキュリティ・データ消失・決定性に関わる指摘は条件付きにしない（直してから承認）。

---

## 10. npm scripts と `npm run check`
06 §5.3 の案 1（03 の `check` を `lint` に改名し、`check` を 05 §4.6 のコミット前ゲートにする）を採る。中身は lead-qa と合意済み（2026-11-07）で、06 §5 と同じ値を使う。03 §10.1 の scripts は本節に置き換える（03 は改訂待ち。ADR-0011）。

| コマンド | 中身 | 時間の目安 | いつ |
|---|---|---|---|
| `npm run lint` | ①`tools/check.mjs`: 依存方向・循環、core の禁止 API、下限で使えない API（SC-06）、`innerHTML` 等、`eval`・`new Function`、外部通信の API と URL、default export、`console.*`、ファイルの行数、`ui/`・`audio/` から `match/runner.js` の import（§6.5 T-13）、`:hover` だけで表示が変わる CSS の規則（SC-05）②tsc（core・web・node の 3 設定）③ビルドして dist を検査: 出力が 1 ファイル（SC-01）、生・gzip のサイズ予算（§1.1）、外部 URL・外部へ出る API（§4.1 N2）、`<meta charset>` が最初・CSP メタがその次でどの script・style・link よりも前、CSP が本番の文字列と一致しスクリプトのハッシュが合う（SC-02）、ホーム画面用の meta・アイコン・マニフェストがある（SC-03）、音声・画像ファイルが無い（SC-04）、ライブリロード（`__reload`・`EventSource`）が無い | 60 秒以内 | 保存のたび（任意）、`check` の最初 |
| `npm run check` | ①`lint` ②ユニット quick＋モジュール別カバレッジ（§7.1）。試合エンジンを変えたときは試合のテストを full（§7.3）③`sim smoke`（T2 の完了までは省略）④E2E スモーク（下記）。②と③は並列、④はプロジェクトを並列に回す。**各段の所要時間を表示する** | **目標 5 分、上限 7 分** | **コミットの前に必ず**（DoD） |
| `npm run verify` | `check`（ユニットは full）＋`sim accept --phase N`＋E2E の全プロジェクト・全シナリオ＋性能の計測（§1。CPU 4 倍・6 倍）＋オフライン完走（QE-16） | 30〜60 分 | ゲートの前、バランスの変更の後、1 日 1 回 |
| `npm run soak` | 30 分相当の連続プレイ（メモリ・ノード・リスナー・AudioNode の増加）、QS-05 | 30 分 | フェーズの完了前 |
| `npm test` | ユニットと道具のテスト（`test/unit/**`・`test/tools/**`。quick）。開発中の繰り返し用 | 60 秒以内 | 任意 |
| `npm run build`・`build:dev`・`dev`・`serve`・`sim`・`e2e` | 03 §10.1 のとおり | — | — |

**`sim smoke`**（30 秒以内。06 §5.3）
- 標準対戦セットを各 R（4・6・8・10・12）で 400 試合ずつ回す。
- ①不変条件 I1・I3（P1-U2 の縮小版）②固定シード 50 試合のハッシュがゴールデン値と一致（`ENGINE_VERSION` を上げずに結果が変わったら失敗）③**B-01・B-02・B-03・B-04・B-05・B-06・B-07・B-13** が「目標範囲 ± 2×標準誤差」に入る（どれも同じ試合の集計で、追加の計算は要らない）。
- B-07 は N=400 だと判定の試合が少なく網として粗い（上限が約 9% まで広がる）。回帰の網としてだけ使い、合否は `sim accept`（full）で決める。
- QS-08（判定試合の実時間。REQ-029 の 120 秒以内）は `sim smoke` では値を出すだけで、合否は `sim accept`（full）で決める。時間は画面と同じ `match/timeline.js` で計算する（ADR-0012 追補）。

**E2E スモーク**（プロジェクト: iphone13-webkit **390×664**（Safari のタブ表示＝tier C）・pixel7-chromium 412×915・desktop-chromium 1366×768・**file-chromium 1366×768**（`file://` で dist を開く。REQ-045。リードQA の T1 DoR m-2 で 4 つにそろえた。T1_spec AC-T1a-08））
| 時期 | 流れ |
|---|---|
| T1〜T7 の間 | 起動 → タイトル。コンソールエラー 0・例外 0・外部要求 0・CSP 違反 0・横スクロール 0 |
| T8 以降 | 作成 → 1 試合（早送り）→ 結果 → 再読み込みで続きから（E2E-01 の縮小版）。上と同じ 0 件の検査 |

- `check` が上限の 7 分を超えたら、テックリードとリードQA で相談して、遅いものを `verify` に移す。

---

## 11. 03・04・06 との対応と未決事項

### 11.1 03 v1.0 から変える点（03 の改訂待ち。詳細は `docs/tech/reviews/03_tech_design_review_2026-11-07.md`）
| 本書 | 03 v1.0 | ADR |
|---|---|---|
| 下限 iOS 16.4・Chrome 120、esbuild の target | `safari15`・`chrome100` | ADR-0007 |
| CSP の `script-src` はハッシュ、`media-src`・`worker-src` は `'none'`、dev 用の別 CSP | `'unsafe-inline'`、`data: blob:` | ADR-0006 |
| セーブのチェックサムは `checksum32`（ASCII の制限なし） | `hash32(body)`（ASCII 以外で throw） | ADR-0004 |
| `.prev` へのローテーションは本体が正しいときだけ | 無条件にローテーション | ADR-0004 |
| 型検査は 3 設定＋`@types/node` | `jsconfig.json` 1 本 | ADR-0002・0008 |
| `lint`／`check`／`verify`／`soak` | `check` ＝ 静的検査＋tsc | ADR-0011 |
| サイズ予算（生・gzip、Phase 別） | 警告 1.5MB・失敗 3MB | — |
| `platform/` は `core/save/**` も import してよい | 「型・ハッシュのみ」（`saveStore`・`exportImport` と矛盾） | — |
| `__game` の契約 v1（§6.2） | §11.5（04 §12 の `__game.ui` と二重） | ADR-0010 |
| `persist()` を呼ぶ時点は最初の書き出し・画像の保存 | 「はじめる」の初回 | — |
| 読み込むデータの検証 V1〜V8、画像の検証 I1〜I8 | 一部（`__proto__`・深さ・形式の判定・寸法の上限が無い） | ADR-0009 |
| 起動の失敗が続くときのセーフモード | 無い | — |

### 11.2 04 への依頼（PM 経由）
- §12 の `window.__game.ui` を本書 §6.2 の `layout()`・`debug.fxLog()`・`debug.audio.voices()` に合わせる。
- アプリ内ブラウザの案内（§2.5）と、出来事を起点にした書き出しの促し（§4.7 T3）の文言と表示条件。

### 11.3 未決（合意・判断待ち）
| # | 事項 | 相手 | 状態 |
|---|---|---|---|
| U-1 | `sim smoke` の指標・カバレッジの下限・full の運用・E2E スモークの段階・`check` の時間 | lead-qa | **合意済み**（2026-11-07。§7・§10 に反映。06 にも同じ値を書く） |
| U-2 | 対応 OS の下限（本書の案を 00 に書くか） | PM | 報告（06 §17 D-6） |
| U-3 | I-025（https の検証環境） | PM・ユーザー | **決定（D-063）**: 案A（PC のローカル https）。道具は T1c-2（`tools/devcert.mjs`・`serve --https`・`--ca`。Node の crypto だけで、PC の証明書ストアに触れない。T1_spec v0.9.5）、手順は `docs/tech/device_setup.md` |
| U-4 | オフラインでの起動を保証しないこと（§3） | PM | 報告 |
| U-5 | REQ-031 の下限の条件（ユーザーの iPhone の OS 版）→ **iOS 16.4 以上で確定（D-043）。下限は 16.4 のまま**。REQ-045 の範囲をユーザーに一言添えることと PC の既定のブラウザ（ADR-0013） | PM（P0-8） | 下限は確定。**PC の既定のブラウザは Chrome（PI-011、D-063）**なので、Firefox は §2.4 の「起動と 1 試合まで」のまま |
| U-7 | Android Emulator を使うか、P1-M5・P1-P1 の Android 部分の代わりの判定と残存リスクの受容（ADR-0014） | PM | **決定（D-046）**: 当面 Emulator は使わず、Chromium のエミュレーション＋CPU 4 倍で判定。導入はユーザー判断（P0-8b、PI-012） |
| U-6 | 06 §8 の dist のサイズ（「警告 1.5MB・失敗 3MB は 03」）と gzip（当面は報告だけ）を、本書 §1.1 の値（Phase1 警告 0.8MB・失敗 1.0MB、gzip 失敗 300KB）にそろえる | lead-qa | 依頼済み |

---

## 変更履歴
| 日付 | 版 | 内容 |
|---|---|---|
| 2026-11-07 | v1.0 | 初版。非機能の予算、互換、信頼性、セキュリティ、保守性、テストのしやすさ、ユニットテストの充足基準、依存、レビュー、npm scripts |
| 2026-11-07 | v1.1 | lead-qa との合意（§7.2 の tier 計算・data のテキスト検査、§7.3 の full の運用、§10 の `sim smoke` の指標・E2E スモークの段階・時間の上限・静的検査の追加）。I-029 の判断（§6.5 T-10〜T-15、ADR-0012）。I-028 の技術 3 件（§2.1 REQ-031、§2.4 REQ-045、§4.5 REQ-056、ADR-0013） |
| 2026-11-07 | v1.2 | D-043（ユーザー回答 P0-8a）を反映: Android は実機なしでエミュレーションと CPU 低速化で判定（§1.2・§1.3・§2.1）、端末内のプレイ時間の記録（§6.6）、下限 iOS 16.4 の確定（§11.3）。オートの技術の約束は ADR-0014 |
| 2026-11-07 | v1.2（追補） | D-046 を反映（§2.1 の Android の検証、§11.3 U-7）。CPU 4 倍を中位 Android の代わりにする条件（§1.3、ADR-0014 §6） |
| 2026-11-08 | v1.2（追補 2） | P1-P1 のフレーム時間を p95 から最悪 1%（p99）に（02 v1.1・06 §8 に合わせる）。§4.4 V3 の ID の正規表現を 03 v1.2 の規約に。§6.2 `debug.env` の起動前の偽装の口 |
| 2026-11-09 | v1.3 | G0 の修正（DATA-01・02・04・07・10）: 読み取り専用の状態、孤児の画像の削除の条件、2 相の読み込み、セーフモードに入る条件、書き出しの促しの強化、importHint の条件、file:// の保存領域の共有（§2.4・§3・§4.4 V7・§4.7）。ADR-0015 |
| 2026-11-09 | v1.3（追補） | G0 第 2 回（r2 DATA-01〜03・05〜09）: キーごとの状態と殿堂だけが壊れたときの出口、importPending、保存の排他（Web Locks）、容量の 2 段の検査、書き込みの上限、playFail を例外で数える、記録とセーブの結びつき、WebKit の判定（§2.3・§1.6・§3・§4.4 V7・§4.7） |
| 2026-11-09 | v1.3（追補 2） | r2 の残り: playFail を 0 に戻すのは commitFight・newCareer の保存の成功だけ（§3、r2 DATA-06 ③）。iOS の共有の resolve を書き出しの成功とみなさない（§4.7 T3、r2 DATA-04）。ADR-0015 追補 3 |
| 2026-12-04 | v1.4 | P1-A の開始（`docs/tech/tasks/P1-A_tasks.md` §8）: devDependencies の版を固定（§8 P2。ADR-0008 の追補）、名前の正規化だけ `Intl.Segmenter` を許し保存の検証は書記素を見ない（§4.3 D3・§4.4 V3・§5.2。ADR-0009 の追補）、config の持ち主を P1-A の分割に（§5.5。timing.js は T2c）、D-063 の決定を §11.3 U-3・U-5 に |
| 2026-12-04 | v1.4（追記） | §5.4 の `tsconfig.node.json` の対象から、既存の道具（`tools/model_check/`・`workflows/`・`pmo/`・`handover/`）と lint のテスト用の違反の入力を除く（ADR-0002 の本文に足した） |
| 2026-12-04 | v1.4（追記 2） | §6.5 T-12: 文言データにトーンの欄 `tone: 'humor'\|'serious'\|'light'` を足し、`tags` はカテゴリだけに（企画オーナーの TL-9。S-008・PI-026 の数え方を機械で確かめるため）。§9 の QU-05 の実況の字数を 20 字に直した（04 Q-02・GDD v1.2） |
| 2026-12-04 17:14 | v1.4（追記 3） | リードQA の T1 DoR（task_T1_2026-12-04）から: §7.3 の full への切り替えの判定に追跡していない新しいファイルを足し、git が使えないときは full に倒す（M-1）。§10 の E2E スモークに file-chromium を足して 4 プロジェクトに（m-2。T1_spec AC-T1a-08 とそろえる） |
| 2026-12-04 17:23 | v1.4（追記 4） | リードQA の T1 DoR から: §7.3 の rng の χ² に閾値（m-6）、§11.3 U-3 の道具を `devcert.mjs` に（M-4。ps1 を置き換え）。§10 の `npm test` に道具のテストを含める（T1_spec AC-T1a-06 の抜けを埋めた） |
| 2026-12-04 17:33 | v1.4（追記 5） | §6.5 T-12: `tone` を実況の雑談のレコード（`tags` に `'chatter'`）にも必須にした（`'humor'`・`'serious'` のどちらか、`'light'` は使わない）。QU-05 で実況の雑談のユーモアの割合（REQ-023 の 5〜15%）を人生イベントと別に数える（リードQA の問い。T5 の DoR の前に決めた） |
| 2026-12-04 20:17 | v1.4（追記 6） | §6.5 T-12: `tone` を会長のひとことのレコード（`tags` に `'chairman'`）にも必須にした（humor・serious、light は使わない）。QU-05 で雑談・人生イベントと別に数える（5〜15%。企画オーナーの答え、GDD v1.2.2 §7.1・§8.1） |
| 2026-12-05 04:54 | v1.5 | T1a-1 のコードレビュー（`docs/tech/reviews/code_T1a-1_2026-12-05.md`）から: §4.1 N2 の一覧を広げた（接頭辞つきの WebRTC、`'stuns:'`・`'turns:'`、`location` への直接の代入・`open(`・meta refresh、`//` の無い URL・`\` を使う URL、ドットの無い `//ホスト`。DATA-12 の分も含めて 1 つの一覧にし、dist とソースで同じ定数を使う。SEC-01・SEC-03）。N3 に ⑤ console・pageerror と ⑥ WebRTC の差し替え（T1c-1 から）。「CSP が止めないもの」の注。§7.3 の「1 本 10 秒」は `test/unit` に当て、道具のテストは ② の合計で見る（SPEC-06） |
| 2026-12-05 07:17 | v1.5（追補） | T1b の args の確かめから: §5.5 の持ち主に、抜けていた `budget.js`（T4）と `backup.js`（T3b）を足した。雛形は T1b が 9 つとも作り、export の名前はファイル名を大文字にしたもの（`FIGHT` など）とした |
| 2026-12-05 07:26 | v1.5（追補 2） | リードQA の T1b の DoR（0778b97）の M-5: §4.3 D3 の順序を「除く → NFC → 空白 → 切る」に直した（NFC の後に除くと冪等が崩れる。6 例と、除く文字・結合文字を多めに混ぜた 20 万件で確かめた。D3 の順では 18,794 件で崩れ、新しい順では 0 件で、出力はすべて NFC）。除く文字に孤立したサロゲートを足し、書記素の境界で切ることと、切った後の末尾の空白を除くことを書いた（T1_spec §2.1 の細目と同じ） |
| 2026-12-05 09:54 | v1.6 | T1a-2 のコードレビュー（`docs/tech/reviews/code_T1a-2_2026-12-05.md` §4・§5.1）から直した（網の実装は T1a-3。T1_spec §1.1）: §4.1 N2 ② に DOM で作る meta refresh（JS の本文の `httpEquiv` と `'http-equiv'`。SEC-05）、N2 ③ にバックスラッシュは実行時の文字で数えること（JS の本文では `\\` の 2 文字が実行時の 1 文字。AC-05）、§4.3 D1 に `setHTMLUnsafe`・`parseHTMLUnsafe`（SEC-08）。§5.2 の依存方向: `*.calc.js` の行を `src/**` に広げて 03 §1.2 と同じにし、層の行と両方が許すものだけを許す（TL-04）、`portrait/render.js` の行、test/unit の `node:` の組み込みと `app.boot.test.js` の例外、それ以外の非リテラルの動的 `import()` の禁止（SPEC-08）。§5.3 にファイル名の下線の扱い（SPEC-09）。10:03 に追いの直し: N2 ② の http-equiv は大文字・小文字を区別しない、N2 ③ のタグ付きのテンプレートは書いたとおりに数える、§5.2 の禁止 API に new の無い Date(・括弧の無い new Date・Math[・Date[ の添字・asin などを書き、対象に *.calc.js を足した（T1_spec §1.4 と 03 にそろえた）。10:07 に追い 2（リードQA の T1a-3 の DoR m-12 ③）: N2 ③ の文字列はエスケープを実行時の文字に戻してから当てること、既知の見逃し（正規表現のリテラル・文字列の連結）を書いた |
| 2026-12-05 13:43 | v1.7 | T1b のコードレビュー（`docs/tech/reviews/code_T1b_2026-12-05.md`）から直した。D3: 入力の先頭の 1,024 単位だけを見る（SEC-02。結合文字の長い列で NFC が 2 乗の時間）、双方向の制御文字に U+061C を足した（SEC-03。Bidi_Control の全部）、core の正規表現でサロゲート・U+FEFF を u フラグで判定しない（SEC-01。JavaScriptCore の誤り）。V3 にも U+061C。§5.6 に InvariantError と InvalidDataError の分け方（SPEC-07）。§7.1 の core の行に errors.js（SPEC-10） |
| 2026-12-05 13:55 | v1.7 の追補 | 版の番号は上げない。T1b のレビューの見直しから。§5.6: `InvalidDataError` を投げるのは検証の関数（保存データ・書き出しファイル・config の値・MatchInput）だけにした。`hash32` の鍵の誤りも `InvariantError` にする（13:43 の版では InvalidDataError だった）。理由は、セーブの変異テストが検証の抜けを見つけられるようにするため。§5.2: LINT-08 の網（Math を値として使う形・識別子 Date・?. の形・.normalize の参照）を T1_spec と 03 にそろえた（BREAK-09） |
| 2026-12-05 16:41 | v1.7 の追補 2 | 版の番号は上げない。§5.2 の LINT-08: Math は許すものを並べる方式にした（03 §3.2 の演算 10 個と定数 8 個。リードQA の DoR m-14）。識別子 globalThis・self・global を純粋な層で禁止（m-15）。T1_spec v0.9.13 の AC-T1a-15 と同じ |
| 2026-12-05 19:29 | v1.7 の追補 3 | 版の番号は上げない。T1a-3 のコードレビュー（`docs/tech/reviews/code_T1a-3_2026-12-05.md`）から。§4.1 N2 ③: 正規表現の中身を見ないのはスキームの無い URL の形だけ（API の行は見る。T1a-3 で実装済み）、タグ付きのテンプレートは両方の形で数える、HTML の文字参照・TAB などを除いた形でも数える、URL の部品への代入、既知の見逃しの一覧。§4.3 D1: 名前と一致する文字列のキー。§5.2: calc の行の注（match・portrait に calc を作らない）、test/helpers の行、LINT-08 の ①〜⑥（プロパティの位置〔T1a-3 で実装済み〕、語の normalize、添字のキー、tsc を網の一部と数える、正規表現の中身、constructor）と既知の見逃し。網の実装は T1a-4（T1_spec v0.9.14） |
| 2026-12-06 01:28 | v1.7 の追補 3 の追い | 版の番号は上げない。リードQA の T1a-4 の DoR（`docs/qa/reviews/task_T1_2026-12-04.md` の 01:14）から。§4.1 N2 ③: 追補 3 で改めた 2 つの文（タグ付きは書いたとおり、正規表現のリテラルは見ない）に印を付けた（m-25）。ⓒ に名前の参照の字面と、script・style の中は戻さないこと、ⓒ ⓓ を dist にも当てることを書いた（m-18・m-20）。§4.3 D1: `document` の直後の添字と `document?.write(` を禁止にした（Q-4）。§5.2: LINT-08 の範囲に config・data を足した（テックリードの確かめ。HEAD で config の `Date.now()` が通る）。③ のキーの名前を、点の形でも禁止のものだけに狭めた（Q-3）。④ に tsc の設定のテスト（M-6）。既知の見逃しに `.d.ts` で tsc を黙らせる形を足した。T1_spec v0.9.15 |
| 2026-12-06 05:19 | v1.7 の追補 4 | 版の番号は上げない。T1a-4 のコードレビュー（`docs/tech/reviews/code_T1a-4_2026-12-06.md` §4・§5）から。§4.9 を新設: 静的検査の網の物差し（意図せずに書きうる形は塞ぎ、意図が要る形は類として既知の見逃しに載せる）と、既知の見逃しの類 A〜G。T1a-4 の specIssues 19 件の多くが、足した網の「もう 1 つの形」だったため、形を並べる書き方をやめた。§4.1 N2 ③・§4.3 D1・§5.2 の既知の見逃しから §4.9 を指した。類 F の閉じたコメントの形と meta refresh は T1a-5 ⓪ で塞ぐ（T1a-4 のレビュー §2.3。メイン PM の条件への答えで見つけた緩み）。§5.2: src の `/// <reference` の指示を禁止（LINT-14）、純粋な層で識別子 `Function` と `.constructor(` を禁止（LINT-08）。§4.3 D1: `ownerDocument` の write と `Document.prototype.write` を塞ぐ。網は T1a-5（T1_spec v0.9.16） |
| 2026-12-06 05:35 | v1.7 の追補 4 の追い | 版の番号は上げない。サブPM の指摘から、§4.9 に「類が外すのは、静的検査の網（道具）の穴の指摘だけ。製品のコードが類の形を使っていたら、その使い方を指摘する。ゲートの攻撃者の観点も狭めない」を書いた。追補 4 のままでは、製品のコードの類の形がレビューで指摘されなくなり、リードQA の線の条件 1（線は道具のタスクのレビューに限る）を越えるため。T1_spec v0.9.16 の追いの線と、impl_T1c-1.json の SEC の観点の注も同じ文にした |
| 2026-12-06 13:50 | v1.7 の追補 4 の追い 2 | 版の番号は上げない。D-071（T1a-5 を 5a・5b に分けた）とリードQA の m-28 の (b) から。本文の「T1a-5」を、塞ぐ形に合わせて T1a-5a（⓪ 閉じたコメントの形と meta refresh、① reference の指示）と T1a-5b（遷移の添字・`Document.prototype.write`・純粋な層の Function）に分けた。§4.9 の類 G に、.d.ts の reference は tsc の網のテストで塞ぐことと、src の中の .d.ts を指す `reference path` で declare する形は類 G に入ることを書いた |
| 2026-12-06 15:58 | v1.7 の追補 4 の追い 3 | 版の番号は上げない。T1a-5a のコードレビュー（`docs/tech/reviews/code_T1a-5a_2026-12-06.md` §3.3〜§3.5）から。§4.9 の類 G に、.d.ts の tsc の網は lib を名前の頭で許すので esnext などが通ること（T1a-5b ⑦ で塞ぐ）を書いた。類 F に、前の属性値に `>` がある link rel・a href http の入口の行を足し、改行をまたぐタグのイベント属性は類に入れない（T1a-5b ⑧ で塞ぐ）と書いた |
| 2026-12-06 16:04 | v1.7 の追補 4 の追い 4 | 版の番号は上げない。リードQA の SEC-01 の実測と勧め（task_T1 の 15:46）から、§5.2 の純粋な層の禁止 API に `Temporal` を足した（`Temporal.Now` は `Date.now` と同じ壁の時計。tsc の lib に頼らない守り。T1a-4 の決定 (f) は DOM・Node の名前についての決まりで、ES の lib に入っていく名前には当てない）。網は T1a-5b ⑦ |
