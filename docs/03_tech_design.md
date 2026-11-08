# 03 技術設計書『リングライン』

- バージョン: v1.1 / 最終更新: 2026-11-07
- 作成: テックリード（v1.1 は企画ワークフローの改訂担当が、設計レビューの指摘のうち 03 にかかわる分と GDD v1.1 との整合を反映した。テックリード自身のレビュー TR-01〜30〔`docs/tech/reviews/03_tech_design_review_2026-11-07.md`〕の反映は、テックリードが続けて行う）
- 入力: `docs/00_requirements.md`（最優先）、`docs/02_game_design.md` v1.0（GDD）、`CLAUDE.md` 技術ベースライン、D-001〜D-013
- 位置づけ: 実装者（開発者・QA・バランス担当）が守る**モジュール境界・インターフェース・データ形式・テスト方針**の正。数値はすべて GDD が正で、本書は「どこに置き、どう計算し、どう検証するか」を決める。GDD と食い違う箇所・GDD の欠落は §15 に列挙し、PM の判断を待つ（本書の該当箇所には暫定の扱いを書く）。
- 並行文書: `04_ui_visual_design.md`（UI担当）とは §6.7 の「契約」で分担する。見た目（配色・線の太さ・パーツの絵柄・アニメの振付）は 04、モジュールと API と計測可能な制約は 03。

---

## 0. 設計の要約（重要判断）

| # | 判断 | 理由（詳細の節） |
|---|---|---|
| 1 | **層は 5 つ**: `core`（ルール・決定的・Node 実行可）／`match`・`portrait` の純粋部分（表示用ロジック・DOM 非依存）／`app`（ストア・シーン・ループ）／`platform`（ブラウザ API の薄い包み）／`ui`・`audio`（DOM・Canvas・WebAudio）。依存は上から下への一方向だけ | テスト容易性とバランス検証（§1） |
| 2 | **試合は「1tick 逐次の状態機械」＋「選択点までの先行計算バッファ」**。コアは選択肢の提示で必ず止まり、UI は計算済みのイベント列を時刻で再生する | 選択肢＝試合途中の入力、予報・答え合わせ・スキップ・中断再開をすべて同じエンジンで満たせる唯一の形（§4） |
| 3 | **結果の確定はリデューサがコアで再計算する**（UI が持つ結果を信じない）。入力は「入場時の MatchInput＋選択ログ」だけ | 再開・不正操作・UI バグで結果がずれない（§3.5, §4.6） |
| 4 | **決定性**: mulberry32＋hash32（FNV-1a×2＋fmix32、§3.1 で厳密定義）。コア内では `Math.exp/log/pow/sin` 等の超越関数を禁止し、`core/math.js` の決定的実装だけを使う | V8（Chrome/Android）と JavaScriptCore（iOS）でビット一致させるため（§3.2） |
| 5 | **保存**: セーブ・殿堂・設定は localStorage（チェックサム＋1世代前の控え）、画像は IndexedDB に **ArrayBuffer** で保存。起動時にプローブし、使えなければ localStorage→メモリの順に縮退 | D-013。Safari の Blob 保存の不具合を避け、file:// でも動かす（§7.7, §9） |
| 6 | **ユーザー画像**: `<img>` でデコード（EXIF 回転をブラウザに任せる）→長辺 2048 の作業 Canvas→トリミング→256×256→**JPEG のみ**（品質 0.85→0.75→0.65 で 48KB 以下になるまで）。WebP は使わない | iOS の巨大画像のメモリ・WebP エンコード非対応を回避（§7.6） |
| 7 | **単一 HTML**: esbuild で IIFE バンドル→Node スクリプトで CSS・JS・アイコン・マニフェストをインライン化。**CSP メタで外部通信を物理的に禁止**（`connect-src 'none'` 等） | 「外部送信なし」をテストだけでなく仕組みで保証（§10） |
| 8 | **時計を注入可能にする**（`TimeSource`）。E2E と P1-T1 は実時間を待たずに早送りで検証する | 1試合 60〜90 秒を待つ E2E は遅く不安定（§5.3, §11） |
| 9 | **描画**: 試合画面の Canvas は「領域ごとに1枚」＋オフスクリーンのレイヤ合成。グラフは確定済み部分をビットマップに焼いて差分だけ描く。DPR 上限 2（軽量モード 1） | 低スペック Android で平均 45fps 以上（§6） |
| 10 | **書き出し**: 2 段階タップ（準備→保存）。iOS は Web Share（ファイル）、Android/PC は `<a download>`。画像は保存済みの JPEG バイト列をそのまま base64 にする（再エンコードしない） | iOS のスタンドアロン表示での download 不具合、ユーザー操作の有効期限、P1-D1 の画素一致（§9.6） |

---

## 1. 全体アーキテクチャ

### 1.1 層と依存方向
```
            ┌──────────────────────────── ブラウザ ────────────────────────────┐
  入力 ───▶ │ ui/ (DOM・Canvas)   audio/ (WebAudio)                              │
            │      │ 読む・購読            ▲ 再生指示                             │
            │      ▼                       │                                     │
            │ app/ (store・router・loop・scheduler・debug=window.__game)         │
            │      │ dispatch(cmd)         │ CoreEvent[] / 状態スナップショット    │
            │      ▼                       │                                     │
            │ match/ (runner・timeline・clock・director)  portrait/ (生成・SVG)   │ ← DOM 非依存（Node でテスト可）
            │      │                                                             │
            │      ▼                                                             │
            │ core/ (試合・キャリア・セーブスキーマ・乱数)  config/  data/         │ ← DOM 非依存・決定的（Node で実行）
            │                                                                    │
            │ platform/ (storage・files・viewport・lifecycle・perf・env)          │ ← ブラウザ API の包み。app/ui/audio からだけ使う
            └────────────────────────────────────────────────────────────────────┘
```

**依存ルール（`npm run check` で機械検査する）**
| モジュール | import してよいもの | 禁止 |
|---|---|---|
| `src/config/` | なし（定数だけ） | すべて |
| `src/data/` | `config/` | 他すべて |
| `src/core/` | `core/`, `config/`, `data/` | DOM・`window`・`document`・`localStorage`・`indexedDB`・`performance`・`Date.now`・`Math.random`・超越関数（§3.2） |
| `src/match/`, `src/portrait/`（`render.js` 以外） | `core/`, `config/`, `data/`, 同じ層 | DOM・ブラウザ API・`Math.random` |
| `src/platform/` | `config/`, `core/`（型・ハッシュのみ） | `ui/`, `app/`, `audio/` |
| `src/app/` | 上記すべて＋`ui/`・`audio/` の公開 API | — |
| `src/ui/`, `src/audio/` | `config/`, `data/`, `core/`（純粋関数・型）, `match/`, `portrait/`, `platform/`, `ui/` 内 | `core` の状態を直接書き換えること（必ず `store.dispatch`） |

### 1.2 データの流れ（1サイクル）
```
ui(シーン) ──tap──▶ store.dispatch({type:'confirmPrep', prep})
                     │
                     ▼ core/career/commands.reduce(save, cmd, ctx)  ← 純粋関数
               {save', events:[{type:'prepConfirmed', fightNo}...]}
                     │ オートセーブ（platform/saveStore）
                     ▼
ui ◀─ subscribe ─ store（状態を読むだけ） ─ on('prepConfirmed') ─▶ router.go('entrance')
                                                       │
match/runner: createMatch(save.career.pending.input) → advance() → MatchEvent[] をバッファ
match/timeline + clock + director: 再生位置までのイベントだけを ui/audio に流す
選択 → store.dispatch({type:'recordChoice', rec}) → 追記セーブ → runner.applyChoice → 続きを計算
決着の再生完了 → store.dispatch({type:'commitFight'}) → core が入力＋選択ログから再計算して結果を確定
```

### 1.3 ディレクトリ構成（ファイル単位）
Phase1 で作るものを実線、Phase2/3 で作る予定地を `(P2)` `(P3)` で示す。

```
g_boxing/
├─ package.json / package-lock.json   依存は devDependencies のみ（§10.1）
├─ jsconfig.json                      checkJs・strict の型検査（tsc --noEmit）
├─ playwright.config.mjs              E2E のプロジェクト定義（§11.4）
├─ .editorconfig
├─ dist/index.html                    成果物（単一HTML）。ゲート通過時にビルドしてコミット
├─ src/
│  ├─ index.html                      HTML テンプレート（<!--HEAD-->, <!--CSS-->, <!--JS--> の差し込み口）
│  ├─ main.js                         エントリ。app/boot.js を呼ぶだけ
│  ├─ config/                         ★マジックナンバーの置き場（§13）
│  │  ├─ version.js                   APP_VERSION, ENGINE_VERSION, SAVE_SCHEMA
│  │  ├─ fight.js                     §3 の係数（命中・ダメージ・ST・M/G・ダウン・採点・選択肢の発火）
│  │  ├─ career.js                    §2・§5〜§7 の係数（成長・加齢・疲労・ケガ・オファー・報酬・クラス・CD・引退）
│  │  ├─ timing.js                    表示テンポ（T(R)・ヒットフレーム・間引き・カウント・スキップ・インターバル）
│  │  ├─ ui.js                        ブレークポイント・タップ最小・DPR 上限・性能モードの閾値
│  │  ├─ audio.js                     音量既定・BPM・声部上限・先読み時間
│  │  ├─ storage.js                   キー名・容量上限・タイムアウト
│  │  └─ portrait.js                  viewBox・出力サイズ・キャッシュ件数・JPEG 品質段
│  ├─ data/                           テキストと表（DOM 非依存。GDD の表をそのままデータ化）
│  │  ├─ styles.js                    スタイル重み・固有補正・初期テンプレート・NPC 偏差（§2.2, §2.3, §7.4）
│  │  ├─ tactics.js                   作戦の係数・5すくみ表・スタイル相性（§2.4, §5.3）
│  │  ├─ choices.js                   ChoiceDef 一覧（§4.3）。Effect 語彙の許可リストを含む
│  │  ├─ menus.js                     練習メニュー（§6.2）
│  │  ├─ classes.js                   クラス表（§7.1）
│  │  ├─ traits.js                    特性タグ（§7.4）
│  │  ├─ strings_ja.js                UI 文言
│  │  ├─ commentary_ja.js             実況テンプレート 120 行以上（§3.9）
│  │  ├─ names_ja.js                  姓80×名80・海外風音節・異名テンプレート（§7.4）
│  │  ├─ tips_ja.js                   段階解放の説明カード（§10.4）
│  │  ├─ blocklist.js                 実在の選手名・団体名のブロックリスト（§7.4, P2-U3）
│  │  ├─ events/ (P2)                 人生イベントのデータ（カテゴリ別ファイル）
│  │  └─ heirlooms.js (P3)            家訓
│  ├─ core/                           ★DOM 非依存・決定的
│  │  ├─ types.js                     JSDoc typedef（凍結対象 F1。§2）
│  │  ├─ rng.js                       mulberry32・Rng（§3.1）
│  │  ├─ hash.js                      fnv1a32・hash32・fmix32・hashBytes（§3.1）
│  │  ├─ seeds.js                     STREAMS 定義・deriveSeed・seedCode（英数8文字）
│  │  ├─ math.js                      clamp・lerp・detExp・logistic・gaussApprox（§3.2）
│  │  ├─ stats.js                     OVR・ランク・実効能力（疲労・減量・ケガの補正）
│  │  ├─ fight/
│  │  │  ├─ api.js                    公開 API（createMatch/advance/applyChoice/simulateFight/replay/hashMatch）
│  │  │  ├─ state.js                  MatchState の生成・FighterState の初期化
│  │  │  ├─ tick.js                   1tick の処理順（§3.2 の 1〜11 を厳密にこの順で）
│  │  │  ├─ actions.js                行動の決定（§3.3）
│  │  │  ├─ combat.js                 命中・ダメージ・カウンター・クリーン（§3.4）
│  │  │  ├─ stamina.js                ST（§3.5）
│  │  │  ├─ flow.js                   M と G・G_hp（§3.6）
│  │  │  ├─ down.js                   ダウン・立ち上がり・KO・TKO・レフェリーストップ・闘志再燃（§3.7）
│  │  │  ├─ scoring.js                採点・判定（§3.8）
│  │  │  ├─ rounds.js                 ラウンド開始・終了・インターバル回復
│  │  │  ├─ choices.js                発火判定・提示内容・成功判定・効果適用・セコンド方針（§4）
│  │  │  ├─ modifiers.js              時限モディファイア（Effect の適用・集計・期限切れ）
│  │  │  ├─ markers.js                マーカー検出（§3.9）
│  │  │  ├─ recorder.js               記録レベル（none/summary/full）に応じたイベント生成
│  │  │  ├─ forecast.js               予報（§5.6。反復子で時間分割可能）
│  │  │  └─ review.js                 答え合わせ（§5.7。反復子）
│  │  ├─ career/
│  │  │  ├─ create.js                 ボクサー作成・才能上限・自由配分の検証（§2.2）
│  │  │  ├─ growth.js                 成長・HRT の試合経験・加齢（§2.5, §2.6）
│  │  │  ├─ camp.js                   準備期間・TP・疲労・ケガ・治療・栄養士（§6）
│  │  │  ├─ minigame.js               ミット・タップの判定と η（純粋関数。§6.4）
│  │  │  ├─ opponents.js              NPC 生成（能力・作戦傾向・特性・名前・異名・肖像パーツ）（§7.4）
│  │  │  ├─ offers.js                 オファー3枚・予想勝率・スカウティングの表示幅（§5.1, §5.2）
│  │  │  ├─ prefight.js               作戦・ペース・計量・読まれ度・相手AIの作戦・MatchInput の組み立て（§5.3〜§5.5）
│  │  │  ├─ postfight.js              結果の反映（CD・疲労・HRT・ケガ・報酬・昇格・記録・FightLog）（§1.5, §7）
│  │  │  ├─ retire.js                 潮時・任意/強制引退・称号・人生グラフ（§7.7）
│  │  │  ├─ unlocks.js                段階解放（§10.4）
│  │  │  ├─ commands.js               reduce(save, cmd, ctx)。キャリアの状態機械（§3.5）
│  │  │  ├─ bots.js                   良い戦略bot・無作為bot（§12.1）
│  │  │  └─ timeModel.js              時間モデル（§12.1）
│  │  ├─ save/
│  │  │  ├─ schema.js                 SaveData/HallData/Settings の生成と検証（validate）
│  │  │  ├─ migrate.js                マイグレーション連鎖（§9.4）
│  │  │  └─ exportFormat.js           書き出しファイルの組み立て・検査（純粋部分）（§9.6）
│  │  ├─ events/ (P2)                 人生イベントの抽選・効果適用・アーク
│  │  ├─ ranking/ (P2)                団体・順位・AIリーグ・王座
│  │  └─ legacy/ (P3)                 継承・殿堂点・記録・実績
│  ├─ match/                          試合の再生ロジック（DOM 非依存）
│  │  ├─ runner.js                    MatchRunner: 選択点までの先行計算・選択・スキップ・再開（§4）
│  │  ├─ timeline.js                  イベント→表示時刻の割り付け（§4.5）
│  │  ├─ clock.js                     PlaybackClock（速度・一時停止・注入可能な時計）
│  │  ├─ director.js                  再生位置を進め、そのフレームで起きる「演技・音・線・文字」の指示を出す
│  │  ├─ commentary.js                実況・理由ティッカーの選択（fx 派生乱数）
│  │  └─ summary.js                   結果画面用の集計（被弾内訳・選択前後の ΔG 等）
│  ├─ portrait/
│  │  ├─ palette.js                   肌8・髪8・服8・トランクス12（リングの色と共通）
│  │  ├─ anchors.js                   輪郭ごとの基準点（目・鼻・口・耳・髪の付け根）
│  │  ├─ parts/                       パーツ定義（1ファイル1パーツ種。§7.2）
│  │  │  ├─ face.js  hair.js  brow.js  eye.js  nose.js  mouth.js  ear.js
│  │  │  ├─ beard.js  mark.js  build.js  age.js  acc.js  cloth.js  bg.js
│  │  │  └─ index.js                  PART_KINDS と各パーツの variants 数
│  │  ├─ build.js                     buildPortraitSvg(parts, opts) → SVG 文字列（純粋）
│  │  ├─ generate.js                  randomParts(rng, role)・役割の重み表
│  │  ├─ presets.js                   プリセット16（P2 で +12）
│  │  ├─ ring.js                      Portrait → 2Dボクサーの配色
│  │  └─ render.js                    [DOM] SVG→<img> URL・ImageBitmap の LRU キャッシュ
│  ├─ platform/
│  │  ├─ env.js                       端末・機能判定（iOS/Android/standalone/touch/file:///secureContext）
│  │  ├─ viewport.js                  --app-h・セーフエリア・レイアウトモード・回転検知・visualViewport
│  │  ├─ lifecycle.js                 visibilitychange・pagehide・freeze・pageshow（bfcache）
│  │  ├─ kv.js                        localStorage の安全な包み（try/catch・メモリ縮退・使用量）
│  │  ├─ saveStore.js                 セーブ・殿堂・設定の読み書き（チェックサム・控え・破損処理）
│  │  ├─ images/
│  │  │  ├─ store.js                  ImageStore の選択（プローブ）と共通 API
│  │  │  ├─ idb.js                    IndexedDB 実装
│  │  │  ├─ ls.js                     localStorage 実装（容量制限つき）
│  │  │  └─ mem.js                    メモリ実装（セッション限り）
│  │  ├─ files.js                     ファイル選択・ダウンロード・Web Share
│  │  ├─ exportImport.js              書き出し/読み込みの手順（§9.6）
│  │  ├─ imagePipeline.js             デコード→作業Canvas→切り出し→縮小→JPEG（§7.6）
│  │  ├─ perf.js                      FPS 計測・演出モードの自動切替（§5.7）
│  │  ├─ wakeLock.js                  試合中の画面スリープ防止（使える環境のみ）
│  │  └─ haptics.js                   振動（Android のみ）
│  ├─ app/
│  │  ├─ boot.js                      起動シーケンス（§5.1）
│  │  ├─ store.js                     Store（状態・dispatch・購読・オートセーブ）
│  │  ├─ router.js                    シーン管理・履歴（Android の戻る）
│  │  ├─ loop.js                      rAF ループ（必要なときだけ回す）
│  │  ├─ scheduler.js                 時間分割の計算（予報・答え合わせ）
│  │  ├─ time.js                      TimeSource（実時間／テスト用の手動時計）
│  │  ├─ settings.js                  設定の適用（音量・速度・演出モード）
│  │  ├─ errors.js                    全体のエラー捕捉・リングバッファ・トースト
│  │  └─ debug.js                     window.__game（§11.5）
│  ├─ audio/
│  │  ├─ engine.js                    AudioContext・バス・解除・suspend/resume・声部制限（§8）
│  │  ├─ voices.js                    VoicePool（最大16）
│  │  ├─ sfx.js                       効果音レシピ（打撃・鐘・歓声・UI 音）
│  │  ├─ crowd.js                     歓声のループ（緊張度で音量）
│  │  ├─ music.js                     BGM シーケンサ（先読みスケジューラ）
│  │  └─ songs.js                     BGM のパターンデータ
│  ├─ ui/
│  │  ├─ dom.js                       h()・text()・clear()・on()（innerHTML 禁止の代替）
│  │  ├─ hit.js                       Canvas のヒット領域レジストリ（P1-M2 の検査対象）
│  │  ├─ components/                  button・bottomBar・sheet・accordion・dialog・toast・tabs・stepper・
│  │  │                               chip・segmented・statBar・radar・gThumb・portraitImg・colorSwatch
│  │  ├─ canvas/
│  │  │  ├─ surface.js                DPR 対応 Canvas（リサイズ・オフスクリーンレイヤ）
│  │  │  ├─ graph.js                  優劣グラフ（§6.3）
│  │  │  ├─ boxers.js                 2Dボクサー描画（§6.4）
│  │  │  ├─ poses.js                  姿勢キーフレームと補間
│  │  │  └─ effects.js                ヒットの閃光・揺れ（軽量モードで削る）
│  │  ├─ match/
│  │  │  ├─ layout.js                 試合画面の領域配分（縦・横・低い画面）
│  │  │  ├─ header.js  panels.js  speedBar.js  choiceSheet.js  overlay.js（実況・ティッカー・カウント）
│  │  ├─ crop/cropper.js              トリミング UI（Pointer Events・ピンチ・スライダー・回転）
│  │  └─ scenes/                      1画面1ファイル（§5.2 の表）
│  │     ├─ title.js  create.js  home.js  offer.js  camp.js  minigame.js  prefight.js  entrance.js
│  │     ├─ match.js  result.js  history.js  statDetail.js  retire.js  records.js  settings.js
│  │     ├─ portraitEditor.js  rotate.js（横向きの案内）
│  │     └─ (P2) event.js ranking.js people.js chapter.js  (P3) legacy.js codex.js
│  └─ styles/
│     ├─ main.css                     @import の集約（esbuild がまとめる）
│     ├─ tokens.css                   色・文字サイズ・余白の CSS 変数（値は 04 が決める）
│     ├─ base.css                     リセット・タッチ設定・セーフエリア・100dvh
│     ├─ layout.css                   縦/横のレイアウト・中央カラム・下部固定バー
│     ├─ components.css  scenes.css  match.css
├─ test/
│  ├─ unit/                           node:test（*.test.js）。core・match・portrait・save を対象
│  ├─ fixtures/                       固定入力・ゴールデン値（rng・hash の既知ベクトル、試合イベントの見本）
│  ├─ helpers/                        フェイクの ImageStore・kv・時計
│  └─ e2e/                            Playwright（*.spec.mjs）
├─ tools/
│  ├─ build.mjs                       esbuild→インライン化→dist/index.html（§10.2）
│  ├─ dev.mjs                         watch ビルド＋serve＋ライブリロード
│  ├─ serve.mjs                       LAN 用静的サーバー（§10.4）
│  ├─ check.mjs                       静的検査（依存方向・禁止 API・外部 URL・サイズ予算）
│  ├─ icon.mjs                        アイコン PNG を Node で生成（自前ラスタライザ＋zlib）
│  ├─ sim.mjs                         バランスシミュ CLI（§11.3）
│  ├─ sim/                            sets.js・metrics.js・targets.js・report.js・worker.js
│  ├─ golden.mjs                      ゴールデン値（乱数・肖像 SVG・試合 fixture のハッシュ）の再生成（意図した変更のときだけ）
│  └─ pmo/                            （既存。PMO 用）
└─ docs/                              （既存）
```

### 1.4 モジュール責務（要点）
| モジュール | 責務 | 公開する主な API | 持たない責務 |
|---|---|---|---|
| core/fight | 1試合の決定的シミュレーション | §3.3 | 表示時刻・音・文言 |
| core/career | キャリアの状態遷移と育成・オファー・結果反映 | `reduce`, 各ルール関数 | 画面遷移・保存の実行 |
| core/save | スキーマ・検証・マイグレーション・書き出し形式 | `newSave`, `validateSave`, `migrate`, `buildExport`, `parseExport` | ストレージ I/O |
| match | 試合の再生（先行計算・時刻割り付け・速度・スキップ） | `MatchRunner`, `buildTimeline`, `PlaybackClock`, `Director` | 描画そのもの |
| portrait | 肖像のパーツ生成と SVG 文字列化（純粋）、表示用キャッシュ（render.js のみ DOM） | `randomParts`, `buildPortraitSvg`, `ringColors`, `portraitURL` | 画像ファイルの保存 |
| platform | 保存・ファイル・ビューポート・ライフサイクル・性能計測 | `saveStore`, `imageStore`, `files`, `viewport`, `lifecycle`, `perf` | ゲームのルール |
| app | 起動・状態の一元管理・シーン管理・ループ・デバッグ API | `store`, `router`, `loop`, `__game` | ルールの計算 |
| ui | 画面と Canvas の描画・入力の受付 | シーン（§5.2） | 状態の直接変更 |
| audio | WebAudio の合成と再生 | `audio.play(name, params, when)`, `audio.music(song)` | ゲームのルール |

---

## 2. 主要データ型（`src/core/types.js`。凍結点 F1）

- すべて **JSON にそのまま直列化できる素のオブジェクト**（クラス・Map・Set・関数・undefined を保存データに入れない）。数値は有限の number（NaN・Infinity 禁止。`validateSave` で検査）。
- GDD §2.7 の `@property {string} name, nickname` のような複数名の書き方は JSDoc として無効なので、1プロパティ1行に直した。
- ID の規約: 自分 `pc_<世代>`（例 `pc_1`）、NPC `npc_<連番>`、人物 `per_<連番>`（P2）、画像 `img_<charId>`、試合は通算試合番号（1 始まりの整数）。

### 2.1 基本型
```js
/** @typedef {'POW'|'SPD'|'TEC'|'DEF'|'STA'|'TGH'|'HRT'} StatKey */
/** @typedef {Record<StatKey, number>} Stats   // 1〜99 の実数。表示は四捨五入 */
/** @typedef {'IN'|'OUT'|'SLG'|'CTR'|'BF'} Style */
/** @typedef {'P'|'O'|'C'|'B'|'K'|'N'} Tactic   // N = おまかせ */
/** @typedef {'fast'|'even'|'late'} Pace         // 序盤勝負／均等／後半勝負 */
/** @typedef {'easy'|'std'|'hard'} WeighPlan     // 余裕／標準／攻めの減量 */
/** @typedef {'attack'|'steady'|'auto'} SecondPolicy // セコンド方針: 攻め／堅実／おまかせ */
/** @typedef {'JAB'|'COMBO'|'POWER'|'COUNTER'|'GUARD'} Action */
/** @typedef {'early'|'normal'|'late'} GrowthType */
/** @typedef {'short'|'std'|'long'} CampPeriod */
/** @typedef {4|6|8|10|12} Rounds */
/** @typedef {0|1} Side   // 0 = 自分(A)、1 = 相手(B)。試合内の配列添字 */
/** @typedef {'C'|'B'|'A'|'MAIN'|'ELITE'} ClassId  // Phase1 クラス制 */
/**
 * @typedef Rng
 * @property {() => number} next                 // [0,1)
 * @property {(lo:number, hi:number) => number} int   // lo〜hi の整数（両端含む）
 * @property {(w:number[]) => number} weighted   // 重みに比例した添字
 * @property {() => number} getState             // mulberry32 の内部状態（uint32）
 */
```

### 2.2 ボクサー・肖像
```js
/**
 * @typedef Portrait          // GDD §10b.6
 * @property {1} v
 * @property {'gen'|'user'} mode
 * @property {PortraitParts} parts         // mode が 'user' でも常に保持（標準絵へ戻す・子へ継ぐため）
 * @property {string|null} imageId         // mode==='user' のとき 'img_<charId>'
 * @property {{skin:number, hair:number|null, trunks:number}} ring  // 2Dボクサーの色（palette の添字）
 */
/**
 * @typedef PortraitParts     // 各値は portrait/parts/index.js の variants 数未満の整数
 * @property {number} face
 * @property {number} skin
 * @property {number} hair
 * @property {number} hairColor
 * @property {number} brow
 * @property {number} eye
 * @property {number} nose
 * @property {number} mouth
 * @property {number} ear
 * @property {number} beard
 * @property {number} mark
 * @property {number} build
 * @property {number} age
 * @property {number} acc
 * @property {number} cloth
 * @property {number} clothColor
 * @property {number} bg
 */
/**
 * @typedef Injury
 * @property {1|2|3} level            // 1軽傷 2中傷 3重傷（Phase1 は 1 のみ）
 * @property {StatKey} stat           // 拳→POW 肋→TGH 膝→SPD まぶた→DEF
 * @property {number} cyclesLeft
 */
/**
 * @typedef Boxer             // GDD §2.7
 * @property {string} id
 * @property {string} name
 * @property {string} nickname
 * @property {Style} style
 * @property {Stats} stats            // 基礎値（実数）
 * @property {Stats} caps             // 才能上限 55〜97（NPC は画面に出さない）
 * @property {GrowthType} growth
 * @property {number} age             // 実数（例 21.5）
 * @property {number} cd              // 蓄積ダメージ 0〜100
 * @property {number} fatigue         // 疲労 0〜100
 * @property {Injury|null} injury
 * @property {{w:number, l:number, d:number, ko:number}} record
 * @property {Record<'P'|'O'|'C'|'B'|'K', number>|null} tacticTendency  // NPC のみ。合計100
 * @property {string[]} traits        // 特性タグ ID（data/traits.js）
 * @property {Portrait} portrait
 * @property {number} ovrTarget       // NPC 生成時の目標 OVR（自分は 0）
 */
```

### 2.3 試合（コアの入出力）
```js
/**
 * @typedef FighterInput      // 試合当日の確定値。これ以降キャリア側の値は参照しない
 * @property {string} id
 * @property {string} name
 * @property {Style} style
 * @property {Stats} eff              // 実効能力（疲労・減量・ケガ・計量失敗・イベント補正を適用済み。§2.1）
 * @property {number} tghEff          // eff.TGH × (1 − CD/250)
 * @property {Tactic} tactic
 * @property {Pace} pace
 * @property {string[]} traits
 * @property {{choiceP:number, pUp:number}} bonus   // イベント等の確率補正（Phase1 は 0）
 */
/**
 * @typedef MatchInput        // これだけで試合が一意に決まる。入場時にセーブへ保存
 * @property {string} engine          // ENGINE_VERSION（再開時の整合確認）
 * @property {number} fightNo
 * @property {number} seed            // 本番の乱数の種 uint32 = deriveSeed(world,'fight',fightNo)。シミュでは 1000+7919·i
 * @property {number} fxSeed          // 演出用 = deriveSeed(world,'fx',fightNo)
 * @property {Rounds} rounds
 * @property {[FighterInput, FighterInput]} f
 * @property {('neutral'|'volume'|'power'|'home')[]} judges  // Phase1 は 3 人とも 'neutral'
 * @property {SecondPolicy} policy
 * @property {Side|null} home         // Phase2（地元びいき）
 */
/**
 * @typedef ChoiceRecord      // 選択ログの1件（入力だけを持つ。成否は再計算で決まる）
 * @property {number} t
 * @property {'pinch'|'chance'|'clutch'} kind
 * @property {string} id
 * @property {'user'|'timeout'|'auto'|'skip'} by   // auto = ×2 で止めない設定による自動選択
 */
/**
 * @typedef ChoiceOption
 * @property {string} id              // 'pinch_clinch' など（data/choices.js）
 * @property {'攻め'|'守り'|'堅実'|'安全'} tag
 * @property {'小'|'中'|'大'} swing
 * @property {number|null} p          // 表示する成功率（null = 成否なし）
 */
/**
 * @typedef ChoicePrompt
 * @property {number} t               // 提示した通算tick（このtickの行動の前）
 * @property {'pinch'|'chance'|'clutch'} kind
 * @property {ChoiceOption[]} options // 3つ
 * @property {boolean} carried        // 前ラウンドからの持ち越しか
 * @property {string} autoId          // セコンド方針で自動選択した場合の ID（決定的。画面には出さない）
 */
/**
 * @typedef Hit
 * @property {Side} by                // 打った側
 * @property {'JAB'|'COMBO'|'POWER'|'CTR'} kind  // CTR = カウンターの反撃
 * @property {number} dmg             // HP ポイント（0 = 外れ。空振りの演技・音に使うので外れも記録）
 * @property {boolean} clean
 * @property {boolean} body
 */
/**
 * @typedef Marker            // GDD §3.9 の記号表
 * @property {'down'|'clean'|'rush'|'swing'|'revival'|'choice'} type
 * @property {Side} who               // 該当した側（down = 倒れた側、clean = 打った側 など）
 * @property {number} [k]             // down: カウント数
 * @property {string} [label]         // choice: 選択肢の短いラベル
 */
/**
 * @typedef TickFrame         // 1tick の記録（GDD §3.9 の形を両者ぶんに拡張）
 * @property {number} t               // 通算tick 0〜30R−1
 * @property {number} r               // ラウンド 1〜R
 * @property {number} rt              // ラウンド内 tick 0〜29
 * @property {[Action, Action]} act   // 両者の行動
 * @property {Side} first             // 先手
 * @property {Hit[]} hits             // 処理順（先手側の攻撃: カウンター反撃→打撃、続いて後手側）
 * @property {[boolean, boolean]} ctr // カウンター成功（添字 = カウンターを取った側）
 * @property {{who:Side, k:number, up:boolean}|null} down  // k = 何カウントで立つか（fx 乱数。表示専用。立てなければ k=10）
 * @property {'KO'|'TKO_3D'|'TKO_RSC'|null} end
 * @property {number} G               // 状態 G（自分視点）
 * @property {number} Ghp
 * @property {number} M               // 自分視点
 * @property {[number, number]} hp    // HP 比 h（0〜1）
 * @property {[number, number]} st    // ST 比 s（0〜1）
 * @property {Marker[]} marks
 * @property {{dGhp:number, dFlow:number, cause:string}|null} reason  // 理由ティッカー用（最大要因1件）
 */
/**
 * @typedef {(
 *   {type:'start', R:Rounds, names:[string,string], styles:[Style,Style]} |
 *   {type:'roundStart', r:number, t:number, revival:[boolean,boolean], G:number} |
 *   {type:'prompt', prompt:ChoicePrompt} |
 *   {type:'choice', t:number, kind:string, id:string, label:string, ok:boolean|null, by:string} |
 *   ({type:'tick'} & TickFrame) |
 *   {type:'roundEnd', r:number, t:number, cards:[number,number][], dG:number} |
 *   {type:'break', r:number, hp:[number,number], st:[number,number], G:number, M:number} |
 *   {type:'end', t:number, result:FightResult}
 * )} MatchEvent
 *  // 順序はコアが出した順が正。UI はこの順で読むだけ。cards は 3 人分の [自分, 相手] の点
 */
/**
 * @typedef Modifier          // 時限モディファイア（Effect をエンジン内で展開したもの）
 * @property {string} key             // data/choices.js の EFFECT_KEYS のいずれか
 * @property {'mul'|'add'} op
 * @property {number} value
 * @property {number} until           // 期限の通算tick（その tick まで有効）。'round' はそのRの最終tick、'fight' は 30R−1
 * @property {string} src             // 由来（選択肢 ID・作戦・ペース・特性）
 */
/**
 * @typedef FighterRuntime    // MatchState 内部（エンジン所有。UI は読まない）
 * @property {number} hp
 * @property {number} hpMax
 * @property {number} st
 * @property {number} stMax
 * @property {number} downs           // この試合の被ダウン数
 * @property {number} downsR          // このラウンドの被ダウン数
 * @property {number} postDown        // ダウン直後の残り tick（3→0）
 * @property {boolean} revivalUsed
 * @property {number} revivalLeft     // 闘志再燃の残り tick
 * @property {number} warns           // クリンチの注意
 * @property {Modifier[]} mods
 * @property {{thrown:number, landed:number, clean:number, body:number, dmgDealt:number, dmgTaken:number,
 *   thrownR:number, cleanR:number, byKind:Record<string, number>}} tally
 */
/**
 * @typedef MatchState        // core/fight/state.js が生成・所有する可変オブジェクト（§3.3 の例外規定）
 * @property {MatchInput} input
 * @property {number} rngState        // 本番の乱数列の内部状態
 * @property {number} t
 * @property {number} r
 * @property {number} rt
 * @property {'run'|'await'|'done'} status
 * @property {number} G
 * @property {number} Ghp
 * @property {number} M               // 自分視点。相手視点は −M
 * @property {number} roundStartG     // 採点の ΔG 用（インターバル回復後の G）
 * @property {[FighterRuntime, FighterRuntime]} f
 * @property {{used:number, lastT:number, armPinch:boolean, armChance:boolean, clutchDone:boolean,
 *   carry:ChoicePrompt|null, prompt:ChoicePrompt|null, log:ChoiceRecord[]}} ch
 * @property {{r:number, cards:[number,number][], dG:number}[]} rounds
 * @property {{extremeT:[number,number], rush:[number,number], minG:number, maxG:number,
 *   leadSign:number, leadChanges:number, lowSt:number}} mk
 * @property {FightResult|null} result
 */
/**
 * @typedef FightResult
 * @property {Side|null} winner       // null = 引き分け
 * @property {'KO'|'TKO_3D'|'TKO_RSC'|'DEC_UD'|'DEC_SD'|'DEC_MD'|'DRAW'} method
 * @property {number} endT            // 決着 tick（判定なら 30R−1）
 * @property {number} endR
 * @property {[number, number][]} totals  // ジャッジ3人の合計点
 * @property {[number, number]} downs
 * @property {[number, number]} damagePct // 被ダメ%（GDD §1.5 の定義）
 * @property {number} minG
 * @property {number} maxG
 * @property {number} leadChanges     // B-03 の定義
 * @property {boolean} comeback       // 勝者が自分視点 G≤−40 を経験（B-04）
 * @property {number} lowSt           // 自分の最低 ST 比（B-13）
 * @property {number} choices         // 選択回数
 * @property {[Record<string, number>, Record<string, number>]} hitsTaken  // 被弾の内訳（答え合わせ）
 * @property {number[]} gThumb        // G を 64 点に間引いた整数列（−100〜100）
 * @property {string} hash            // hashMatch（P1-U1）
 */
/**
 * @typedef ForecastResult
 * @property {number} n
 * @property {number} winP
 * @property {number} koWinP
 * @property {number} koLossP
 * @property {number[]} p25           // tick ごとの G の 25% 点（整数）
 * @property {number[]} p75
 */
/**
 * @typedef ReviewItem
 * @property {'base'|'tN'|'pE'|'wS'|'f0'} id
 * @property {number} winP
 * @property {number} n
 */
```

### 2.4 キャリア
```js
/**
 * @typedef Offer
 * @property {string} id              // 'of_<cycle>_<0..2>'
 * @property {'tuneup'|'even'|'challenge'|'title'} kind
 * @property {string} oppId
 * @property {Rounds} rounds
 * @property {number} purse           // 試合報酬 = 基本報酬×オファー倍率（万円。GDD §7.6）
 * @property {0|1|2} scoutLv
 * @property {Record<StatKey, [number, number]>} ranges   // 表示幅（真値を必ず含む。GDD §5.2）
 * @property {[number, number]} winRange                   // 予想勝率の区間（%）
 * @property {'low'|'mid'|'high'} koLossBand
 * @property {string[]} tags          // ドラマタグ（P2）
 */
/**
 * @typedef CampPlan
 * @property {CampPeriod} period
 * @property {string[]} tp            // メニュー ID を TP の数だけ並べた配列（この順で成長・疲労・ケガを計算）
 * @property {{eta:number, perfect:number, good:number}|null} minigame
 */
/**
 * @typedef Prep
 * @property {Tactic} tactic
 * @property {Pace} pace
 * @property {WeighPlan} weigh
 * @property {SecondPolicy} policy
 */
/**
 * @typedef PendingFight      // 入場〜結果確定までの再開用データ
 * @property {MatchInput} input
 * @property {ChoiceRecord[]} log
 * @property {ForecastResult|null} forecast
 * @property {{weighFailed:boolean, oppTactic:Tactic, readRate:number}} pre
 */
/**
 * @typedef FightLog          // 年表・引退まとめ・記録に使う。1試合 約1.5KB
 * @property {number} no
 * @property {number} cycle
 * @property {number} age
 * @property {string} oppId
 * @property {ClassId} cls
 * @property {Offer['kind']} offerKind
 * @property {Rounds} rounds
 * @property {Prep} prep
 * @property {Tactic} oppTactic
 * @property {boolean} weighFailed
 * @property {{winner:Side|null, method:FightResult['method'], endR:number, endT:number}} res
 * @property {[number, number][]} cards  // ラウンドごとの多数派の点
 * @property {number[]} gThumb
 * @property {{t:number, type:string}[]} marks   // 主要マーカーのみ（ダウン・逆転・選択）
 * @property {number} cdDelta
 * @property {number} damagePct
 * @property {number|null} forecastWinP
 * @property {ReviewItem[]|null} review
 */
/**
 * @typedef Career
 * @property {string} id
 * @property {number} gen                    // 世代（Phase1 は 1）
 * @property {Boxer} boxer
 * @property {'offer'|'camp'|'prefight'|'fight'|'result'|'retireOffer'|'retired'} phase
 * @property {number} cycle
 * @property {ClassId} cls
 * @property {number} clsWins
 * @property {number} money                  // 万円（整数）
 * @property {Offer[]|null} offers
 * @property {string|null} offerId
 * @property {CampPlan|null} camp
 * @property {CampPlan|null} lastCamp
 * @property {Prep|null} lastPrep
 * @property {PendingFight|null} pending
 * @property {FightLog[]} fights
 * @property {number} retireOffers           // 潮時イベントで「まだやれる」を選んだ回数
 * @property {{cycle:number, age:number, ovr:number, health:number, w:boolean|null}[]} lifeGraph
 * @property {{reason:'voluntary'|'offer'|'doctor'|'age'|'debug', title:string|null, at:string}|null} retired
 * @property {Record<string, number|boolean|string>} flags
 */
/**
 * @typedef {(
 *  {type:'newCareer', seed:number, draft:{name:string, nickname:string, style:Style, growth:GrowthType,
 *    alloc:Partial<Stats>, capRoll:number, portrait:Portrait}} |
 *  {type:'chooseOffer', offerId:string} |
 *  {type:'buyScout', offerId:string, lv:1|2, pay:'money'|'tp'} |
 *  {type:'setCamp', plan:CampPlan} |
 *  {type:'treatInjury'} | {type:'hireNutritionist'} |
 *  {type:'confirmPrep', prep:Prep} |
 *  {type:'quickPrep'} |
 *  {type:'recordChoice', rec:ChoiceRecord} |
 *  {type:'attachForecast', forecast:ForecastResult} |
 *  {type:'commitFight'} |
 *  {type:'attachReview', no:number, items:ReviewItem[]} |
 *  {type:'answerRetire', retire:boolean} |
 *  {type:'retire'} |
 *  {type:'setPortrait', charId:string, portrait:Portrait} |
 *  {type:'debug', op:'forceRetire'|'setStat'|'addMoney'|'skipToCycle', args?:any}
 * )} Command
 */
/**
 * @typedef {(
 *  {type:'careerStarted'} | {type:'cycleStarted', cycle:number} | {type:'offersReady'} |
 *  {type:'scoutBought', lv:number} |
 *  {type:'campResolved', gains:Partial<Stats>, fatigue:number, injury:Injury|null} |
 *  {type:'prepConfirmed', fightNo:number, weighFailed:boolean} |
 *  {type:'fightCommitted', no:number, res:FightLog['res']} |
 *  {type:'promoted', from:ClassId, to:ClassId} | {type:'injured', injury:Injury} | {type:'healed'} |
 *  {type:'cdWarning', level:50|75} | {type:'retireOffer', count:number} |
 *  {type:'retired', reason:string, title:string|null} | {type:'aged', age:number, deltas:Partial<Stats>} |
 *  {type:'money', delta:number, reason:string} | {type:'unlock', id:string} |
 *  {type:'rejected', cmd:string, reason:string}
 * )} CoreEvent
 *  // コア → UI の通知。UI は演出（トースト・効果音・画面遷移）に使い、状態はストアから読む
 */
```

### 2.5 人生イベント・人物（Phase2 で使う。型だけ先に凍結）
```js
/**
 * @typedef Person            // 人物名鑑（S21）の1人
 * @property {string} id
 * @property {'coach'|'mother'|'father'|'sibling'|'partner'|'rival'|'junior'|'other'} role
 * @property {string} name
 * @property {number} bond            // 0〜100
 * @property {Portrait} portrait
 * @property {number} talent          // パートナー素質 40〜70（P3）
 * @property {Record<string, boolean>} flags
 */
/**
 * @typedef LifeEvent         // GDD §8.2
 * @property {string} id
 * @property {'gym'|'family'|'romance'|'rival'|'work'|'health'|'town'|'turning'} cat
 * @property {1|2|3} phase
 * @property {number} weight
 * @property {boolean} once
 * @property {{id:string, step:number, next?:string, afterCycles?:number}|null} arc
 * @property {{minFight?:number, maxFight?:number, minAge?:number, maxAge?:number, flagsAll?:string[],
 *   flagsNone?:string[], last?:'win'|'loss'|'ko_loss', rankMax?:number, hasBelt?:boolean,
 *   bondMin?:{npc:string, v:number}}} cond
 * @property {string[]} cast
 * @property {string} text
 * @property {string} chapterNoun
 * @property {{label:string, p?:{base:number, stat:StatKey}, ok:Outcome, ng?:Outcome}[]} choices
 */
/**
 * @typedef Outcome
 * @property {EventEffect[]} effects
 * @property {string} text
 * @property {string[]} [flags]
 */
/**
 * @typedef EventEffect       // 語彙は GDD §8.2 の表だけ。G・M・hp を表す op は存在しない（I2 を型で保証）
 * @property {'stat'|'cap'|'fatigue'|'money'|'fame'|'bond'|'flag'|'nextFight'|'campEff'|'tp'|'injury'|'offerTag'|'skipCycle'|'unlock'} op
 * @property {any[]} args
 */
```

### 2.6 保存データ
```js
/**
 * @typedef SaveData          // localStorage 'ringline.save.v1'（§9）
 * @property {'ringline-save'} format
 * @property {number} schema          // SAVE_SCHEMA（整数。Phase1 = 1）
 * @property {string} engine          // 保存時の ENGINE_VERSION
 * @property {string} app             // 保存時の APP_VERSION
 * @property {string} createdAt       // ISO 8601
 * @property {string} updatedAt
 * @property {number} worldSeed       // uint32
 * @property {'normal'|'daily'|'shared'} seedMode
 * @property {{fightNo:number, npcSeq:number, perSeq:number}} seq   // 通し番号（派生シードの ID に使う）
 * @property {Career|null} career
 * @property {Record<string, Boxer>} npcs     // 一度生成した NPC（能力・肖像パーツを固定保存。GDD §7.4, §10b.5）
 * @property {Record<string, Person>} people  // P2
 * @property {{events:string[][]}} seen       // 既読履歴（直近2キャリア。P2）
 * @property {{tipsShown:string[], unlocks:string[]}} meta
 */
/**
 * @typedef HallData          // 'ringline.hall.v1'。セーブを消しても残る
 * @property {'ringline-hall'} format
 * @property {number} schema
 * @property {{id:string, name:string, gen:number, w:number, l:number, d:number, ko:number,
 *   title:string|null, portrait:Portrait, endedAt:string, thumbs:number[][]}[]} careers  // Phase1 の「記録」
 * @property {Record<string, {value:number, careerId:string, at:string}>} records
 * @property {any[]} archive          // P3 名勝負（G 200 点＋マーカー＋実況3行＋engine）
 * @property {string[]} achievements  // P3
 */
/**
 * @typedef Settings          // 'ringline.settings.v1'
 * @property {1} v
 * @property {{master:number, bgm:number, sfx:number}} vol    // 0〜1。既定 0.8/0.5/0.8
 * @property {boolean} mute
 * @property {1|2} speed                  // 既定の速度（既定 1）
 * @property {boolean} stopOnChoice2x     // 既定 true（GDD 付録C-7）
 * @property {boolean} vibrate
 * @property {number} latencyMs           // −150〜+150
 * @property {'auto'|'full'|'lite'} fx    // 演出モード（§5.7）
 * @property {boolean} skipTips
 * @property {boolean} iosPlayback        // iPhone の消音スイッチ中も鳴らす（§8.4。既定 false）
 */
/**
 * @typedef ImageRecord       // IndexedDB 'ringline' / store 'images'（§7.7）
 * @property {string} id              // 'img_<charId>'
 * @property {'image/jpeg'} mime
 * @property {ArrayBuffer} bytes
 * @property {number} w               // 256
 * @property {number} h               // 256
 * @property {string} createdAt
 * @property {string} hash            // hashBytes(bytes) の16進。書き出し・読み込みの一致確認
 */
/**
 * @typedef ExportFile        // ringline_YYYYMMDD.json（§9.6）
 * @property {'ringline-save'} format
 * @property {number} version         // 書き出し形式の版（1）
 * @property {string} exportedAt
 * @property {string} app
 * @property {SaveData|null} save
 * @property {HallData|null} hall
 * @property {Settings|null} settings
 * @property {Record<string, {mime:'image/jpeg', w:number, h:number, hash:string, data:string}>} images
 *   // data = base64（dataURL の接頭辞なし）。保存済みのバイト列をそのまま符号化する（再エンコードしない）
 * @property {string} checksum        // save・hall・settings・images の hash を連結した文字列の hash32（16進）
 */
```

---

## 3. コア API とイベント駆動

### 3.1 乱数・ハッシュ・派生シード（GDD §3.10 が本書に委ねた定義。凍結点 F1）
```js
// core/hash.js —— すべて 32bit 整数演算（Math.imul・ビット演算）だけで書き、エンジン差が出ないようにする
const FNV_OFFSET = 0x811c9dc5, FNV_PRIME = 0x01000193;

/** 文字列を UTF-16 コード単位ごとに「下位8bit → 上位8bit」の順で FNV-1a に入れる */
export function fnv1a32(str, h = FNV_OFFSET) {
  h >>>= 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h = Math.imul(h ^ (c & 0xff), FNV_PRIME) >>> 0;
    h = Math.imul(h ^ (c >>> 8), FNV_PRIME) >>> 0;
  }
  return h;
}
/** murmur3 の最終混合（下位ビットの偏りを消して mulberry32 の種にする） */
export function fmix32(h) {
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16; return h >>> 0;
}
/** 引数の正規化: 安全な整数 → 10進文字列、文字列 → ASCII(0x20〜0x7E) のみ許可、それ以外は throw。区切りは U+001F */
export function hash32(...parts) {
  const s = parts.map(keyOf).join('\u001f');
  const h1 = fnv1a32(s);                          // 1回目
  const h2 = fnv1a32(s, (h1 ^ 0x9e3779b9) >>> 0); // 2回目: 1回目の結果を初期値にかけ直す（GDD「FNV-1a を2回」）
  return fmix32(h2);
}
/** バイト列（画像の一致確認・イベント列ハッシュ用） */
export function hashBytes(u8) { /* FNV-1a を1バイトずつ → fmix32。16進8桁で返す版 hex32() も用意 */ }
```
```js
// core/seeds.js
export const STREAMS = Object.freeze({
  fight: 'fight', fx: 'fx', forecast: 'forecast', cf: 'cf', offer: 'offer', npc: 'npc', league: 'league',
  camp: 'camp', event: 'event', face: 'face', child: 'child',
  // ↓ 本書で追加（GDD §3.10 に無い用途。§15 Q-08）
  tactic: 'tactic',   // (fightNo)         相手AIの作戦選択（読まれ度を含む）
  scout: 'scout',     // (npcId, fightNo)   スカウティング表示幅の中心ずれ e（同じ試合・同じ Lv なら何度描いても同じ幅）
  cap: 'cap',         // (charId, roll)     才能上限（「才能を振り直す」の回数 roll ごと）
  name: 'name',       // (charId)           おまかせ名・NPC の名前と異名
  weigh: 'weigh',     // (fightNo)          計量失敗の判定
});
/** @returns {number} uint32 */
export const deriveSeed = (worldSeed, stream, ...ids) => hash32(worldSeed >>> 0, stream, ...ids);
/** 世界シード ⇔ 英数8文字（Crockford base32 7文字＝35bit に uint32 を入れ、8文字目は検査文字 = 7文字の値の和 mod 32） */
export function seedToCode(seed) {}   export function codeToSeed(code) {}  // 不正なら null
/** 今日の人生（P3）: hash32('daily', 'YYYYMMDD') */
export function dailySeed(yyyymmdd) {}
```
```js
// core/rng.js —— mulberry32
export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    weighted: (w) => { /* 合計→ x=next()*合計 → 先頭から累積して x<累積 の最初の添字。重み0は飛ばす。合計0なら throw */ },
    getState: () => a,
  };
}
export function rngFromState(state) {}  // 再開用（MatchState.rngState から復元）
```
- **ゴールデン値**: T1 で `hash32(1,'fight',1)`・`createRng(1)` の最初の5値などを `test/fixtures/golden_rng.json` に固定する。以後この定義を変えることは禁止（変えると全セーブの NPC・試合が変わる）。
- **乱数を引く順序はエンジン仕様の一部**。`core/fight/tick.js` の冒頭コメントに列挙し、ユニットテストで「1tick で引いた回数」を検査する。G1 通過後に順序を変える場合は `ENGINE_VERSION` を上げる。暫定の順序（T2 が確定させる）:
  1. ラウンド開始tick（2R以降）: 闘志再燃の判定 A → B（条件を満たした側だけ1回）
  2. 選択肢の成否（`applyChoice` の時点。p0 が null の選択肢は引かない）
  3. 行動 A → 行動 B（各1回）
  4. 先手判定 U_A → U_B
  5. 先手側の攻撃: 〔防御側が COUNTER かつ攻撃が JAB/COMBO/POWER なら〕カウンター判定 →〔成功なら〕反撃のクリーン判定 → 発数ぶん「命中判定 →〔命中なら〕クリーン判定」
  6. 後手側の攻撃: 同じ手順（先手の攻撃で決着していたら引かない＝I3）
  7. ダウン判定: 先手の攻撃を受けた側 → 後手の攻撃を受けた側（条件を満たした側だけ。p が 0 でも条件を満たせば1回引く）→〔ダウンなら〕立ち上がり判定
  8. レフェリーストップ判定（条件を満たしたときだけ）
  9. ラウンド終了: ジャッジ1 → 2 → 3 の順に一様乱数4個ずつ
- **確率が 0 でも、判定の条件を満たしたら1回引く**（係数を変えたときに乱数列がずれる範囲を小さくするため）。

### 3.2 決定性のための演算規則（core・match・portrait の純粋部分）
| 規則 | 理由 |
|---|---|
| 使ってよい演算: `+ − × ÷`、`Math.sqrt`、`Math.floor/ceil/round/trunc/abs/min/max/sign`、`Math.imul`、ビット演算 | IEEE 754 で結果が一意に決まる（JS は FMA で縮約しない） |
| 禁止: `Math.exp/log/log10/pow/sin/cos/tan/atan2/hypot/cbrt/expm1/log1p`、`**` 演算子、`Math.random`、`Date.now`、`performance.now`、`new Date()` | 超越関数は仕様上「実装依存の近似」で、V8 と JavaScriptCore で最下位ビットが違いうる。シード共有（P3）とセーブ再開の一致が壊れる |
| `exp` が要る式（予想勝率 §5.2、AIリーグ §7.3、人生曲線の log10 §8.5）は `core/math.js` の `detExp`・`detLog` を使う（範囲縮小＋多項式。ln2 を上位・下位に分割、2^k は指数ビットを直接組み立てる） | 決定的・精度 1e−14 相対で十分 |
| 合計・平均は `STAT_KEYS` 配列の順に足す。オブジェクトのキー列挙順に依存しない | 加算順で丸めが変わる |
| `Array.prototype.sort` は比較関数を全順序にし、同値は ID で決着させる | 安定ソートでも比較が不定だと順序が変わる |
| 二乗は `x * x` と書く | `**` は pow 扱い |

- **純粋関数の例外**: `core/fight` の内部状態（MatchState）だけは、性能のためにエンジンが可変オブジェクトとして書き換える。ただし ①入力（MatchInput）は書き換えない（dev ビルドでは `Object.freeze` して検査）②外部へ渡すイベントは新しいオブジェクト ③同じ入力と選択ログからは同じ状態列になる、の3点を守る。

### 3.3 試合 API（`core/fight/api.js`。凍結点 F2）
```js
/** 試合を作る。乱数・HP・ST・G=0・M=0 を初期化（HP・ST は満タン。§15 Q-02） @param {MatchInput} input @returns {MatchState} */
export function createMatch(input) {}

/**
 * 選択肢の提示・決着・maxTicks のいずれかまで進める。
 * @param {MatchState} st
 * @param {{maxTicks?:number, record?:'full'|'summary'|'none', gOut?:Float32Array}} [opt]
 *   record='full'   : MatchEvent をすべて返す（画面の再生用）
 *   record='summary': イベントは返さず、FightResult 用の集計だけ（結果の確定・シミュ用）
 *   record='none'   : 集計も最小限。gOut を渡せば tick ごとの G をそこに書く（予報用）
 * @returns {MatchEvent[]}  最後が 'prompt' なら st.status==='await'、'end' なら 'done'
 */
export function advance(st, opt) {}

/**
 * 提示中の選択肢に答える。成否判定はここで本番の乱数を消費する（提示した時点ではない）。
 * ログ（st.ch.log）に追記し、効果を Modifier として登録する。G・M・HP には触れない（I2）。
 * @param {MatchState} st @param {string} id @param {ChoiceRecord['by']} by
 * @returns {MatchEvent[]}  'choice' 1件
 */
export function applyChoice(st, id, by) {}

/** セコンド方針による自動選択（純粋・決定的。GDD §4.2） @param {ChoicePrompt} prompt @param {SecondPolicy} policy @returns {string} */
export function autoChoice(prompt, policy) {}

/**
 * 一括実行。ログにある選択はその通りに、ログに無い提示は input.policy で自動選択する（by:'auto' として結果のログに残す）。
 * 予報・答え合わせ・バランスシミュ・結果の確定（commitFight）のすべてがこれを使う。
 * @param {MatchInput} input
 * @param {{log?:ChoiceRecord[], record?:'full'|'summary'|'none', gOut?:Float32Array}} [opt]
 * @returns {{result:FightResult, log:ChoiceRecord[], events?:MatchEvent[]}}
 */
export function simulateFight(input, opt) {}

/**
 * 再開用: ログの最後の選択を適用した直後まで進めた状態とイベント列を返す。
 * 提示の tick・種類・選択肢 ID がログと食い違ったら ReplayMismatchError を投げる（§4.6）。
 */
export function replay(input, log) {}

/** P1-U1 のハッシュ: tick イベントの G・Ghp・M・hp・st と全イベントの type・主要フィールドを正規化して hashBytes。16進 */
export function hashMatch(events) {}
```
- **選択肢の提示位置**: GDD §3.2 の手順1（ラウンド開始の処理）と手順2（発火判定）の後、そのtickの行動（手順3）の前で `advance` は止まる。エンジンは `st.sub = 'pre'|'act'` を持ち、`applyChoice` の後の `advance` は手順3から再開する（手順1を二度実行しない）。
- **I2 のデータ層保証**: `data/choices.js` が `EFFECT_KEYS`（GDD §4.4 の許可リスト）を export し、`core/fight/modifiers.js` は許可リスト外の key を throw する。P1-U5 は「全 ChoiceDef の ok/ng の key ⊂ EFFECT_KEYS、かつ `G`・`M`・`hp` を含まない」をスキーマ検査する。

### 3.4 予報・答え合わせ（`core/fight/forecast.js`・`review.js`）
```js
/**
 * 予報の反復子。1本計算するごとに yield する。ブラウザでは app/scheduler が 8ms ずつ回し、Node では一気に回す。
 * @param {MatchInput} base            // 自分は確定値、相手は「表示幅から抽選」するので相手の eff は使わない
 * @param {{n:number, seedOf:(k:number)=>number, ranges:Record<StatKey,[number,number]>,
 *          tacticDist:Record<string,number>, readRate:number, playerTop:Tactic|null}} opt
 * @returns {Generator<{k:number}, ForecastResult>}
 */
export function* forecastIter(base, opt) {}
/** 答え合わせの反復子。variants は career/prefight.buildReviewInputs() が作る（作戦・ペース・計量・疲労を変えた MatchInput） */
export function* reviewIter(variants /* {id, input}[] */, opt /* {n, seedOf:(vi,k)=>number} */) {}
```
- 予報は `seedOf(k) = deriveSeed(world,'forecast',fightNo,k)`、答え合わせは `deriveSeed(world,'cf',fightNo,variantIndex,k)`（GDD §3.10 どおり。共通乱数にする改善案は §15 Q-09）。どちらも MatchInput を複製してから seed を差し替える（I5: 本番の乱数列に触れない）。
- **本数の自動調整（P1-P1）**: 最初の10本の経過時間から 200 本の所要を見積もり、1.5 秒を超えるなら n=100 に減らす。判定は `app/scheduler.js` が行い、`__game.debug.bench()` で測定値を読める。
- 予報帯（25〜75%）は tick ごとに n 本の G を `Float32Array(n×30R)` に溜めて分位点を取る（200×360 で 288KB。計算後に捨てる）。

### 3.5 キャリア API（`core/career/commands.js`。凍結点 F3）
```js
/**
 * キャリアの状態機械。純粋関数（入力の save は変更せず、新しい save を返す）。
 * 現在の phase で受け付けないコマンドは save を変えずに {type:'rejected'} イベントを返す（throw しない）。
 * @param {SaveData} save @param {Command} cmd @param {{now:string}} ctx   // now は日時の記録だけに使い、ルールには使わない
 * @returns {{save:SaveData, events:CoreEvent[]}}
 */
export function reduce(save, cmd, ctx) {}
export function newSave(worldSeed, seedMode, now) {}          // 空のセーブ（career=null）

// 画面の表示用の読み取り関数（純粋。UI はこれらを呼んで表示値を得る。式を UI に書かない）
export function effectiveStats(boxer, opts) {}   // 当日の実効値（疲労・減量・ケガ）
export function predictCamp(career, plan) {}    // {gains, fatigueAtFight, injuryRisk}（キャンプ画面の常時表示）
export function predictedWin(save, offer) {}     // 予想勝率の区間（作戦で変わらない。GDD §5.2）
export function readInfo(career, opp) {}        // {k, topTactic, q}（読まれ度）
export function remainingFights(career) {}      // あと約N戦（GDD §7.7）
export function buildReviewInputs(save, fightNo) {} // 答え合わせの5変形
```
**状態遷移（Phase1）**
```
create ─newCareer→ offer ─chooseOffer→ camp ─setCamp→ prefight ─confirmPrep→ fight ─commitFight→ result
  ▲                  │ quickPrep（camp・prefight を前回の内容で確定）──────────────→ fight          │
  │                  └──────────────────────── 次のサイクル（cycleStarted）◀──────────────────────┤
  │                                                       retireOffer ◀─(潮時)──────────────────┘
  │                                                          │ answerRetire(true) / 強制引退
  └──────────────（P1: タイトルへ／P3: 継承）◀───────── retired
```
- `confirmPrep` で: 計量の判定（派生シード `weigh`）、相手AIの作戦（派生シード `tactic`）、実効能力の確定、`MatchInput` の生成、`pending` の作成。ここでオートセーブ（GDD §5.6「確定前に戻れない」）。
- `commitFight` は UI が持っている結果を受け取らない。**`simulateFight(pending.input, {log: pending.log})` をコアで再計算して確定する**。UI 側の再生結果と hash が違えば dev ビルドでエラーを記録する（非決定性のバグ検出）。
- `attachForecast`・`attachReview` は表示用データの添付だけで、ルールに影響しない。

### 3.6 イベント駆動の約束
| 方向 | 手段 | 内容 |
|---|---|---|
| UI → コア | `store.dispatch(Command)` | 唯一の書き込み口。UI が save を直接書き換えることは禁止（dev ビルドでは state を deep freeze して検出） |
| コア → UI（キャリア） | `CoreEvent[]`（dispatch の戻り値と `store.on(type)`） | 演出のきっかけ（トースト・効果音・遷移） |
| コア → UI（試合） | `MatchEvent[]` を `match/director` が再生位置に合わせて `Cue` に変換して配る | UI・audio は Cue を受けて描くだけ |
| UI が読む状態 | `store.getState()`（読み取り専用スナップショット）＋§3.5 の読み取り関数 | 表示値の計算式は core に置く |

### 3.7 ストア（`app/store.js`）
```js
/**
 * @param {{save:SaveData|null, hall:HallData, settings:Settings}} init
 * @param {{persist:(s:SaveData)=>PersistResult, persistHall:(h:HallData)=>PersistResult, now:()=>string}} deps
 */
export function createStore(init, deps) {
  return {
    getState,          // () => Readonly<{save, hall, settings, ui}>
    dispatch,          // (cmd) => CoreEvent[]  reduce → 成功したら毎回同期で保存（localStorage）→ 購読者へ通知 → events を emit
    subscribe,         // (fn:(state, events)=>void) => unsubscribe
    on,                // (type, fn) => unsubscribe
    setUi,             // 画面だけの一時状態（開いているタブなど。保存しない）
    updateSettings,    // 設定の変更と保存
  };
}
```
- **保存は「受理されたコマンドごとに毎回」**。GDD §10.1 のオートセーブ時点（サイクル開始・オファー決定・入場・試合終了・イベント選択・試合中の選択）をすべて含み、取りこぼしがない。1回の書き込みは 100〜400KB の JSON で、スマホでも数 ms〜20ms（タップ時だけなので許容）。
- 保存に失敗したら（容量超過など）コマンドは受理済みのままにし、画面上部に「保存できませんでした。データを書き出してください」を出す（`PersistResult.ok=false`）。
- 殿堂（HallData）の更新は `retired` イベントを受けて `core/save` の `reduceHall(hall, save)`（純粋）で作り、別キーに保存する。

---

## 4. 試合の計算と再生の方式

### 4.1 決定
**コアは「1tick ずつ進む決定的な状態機械」とし、ランナーが「次の選択肢の提示」か「決着」まで一気に先行計算してバッファに積む。UI はバッファのイベント列を表示時刻に割り付けて再生する。**

### 4.2 比較と根拠
| 方式 | 選択肢（試合途中の入力） | 倍速・スキップ | 予報・答え合わせ・シミュ | 中断再開 | 判定 |
|---|---|---|---|---|---|
| A. 試合全体を最初に計算し、タイムラインを再生 | **成り立たない**（選択の結果で以後が変わる。全分岐の事前計算は 3^3 通りで、選択の成否の乱数位置もずれる） | 容易 | 容易 | 容易 | 不採用 |
| B. 表示フレームごとにコアを1tick 進める（逐次） | 自然 | ×2 で 2tick/τ、スキップは別経路が必要。表示の遅延（フレーム落ち）が計算に混ざる | 同じエンジンをループで回せる | ログから再計算 | 一部採用 |
| **C. 逐次の状態機械＋選択点までの先行計算（採用）** | 計算は提示で必ず止まり、答えを受けてから続きを計算 → 乱数の消費順が選ぶまでの時間に依存しない | 計算済みの区間を速く再生するだけ。スキップ＝残りを方針で選びながら計算→1.5 秒で描き切る | `simulateFight` が同じ `advance` を回す | 入場時の MatchInput＋選択ログから `replay` | **採用** |

根拠:
1. **決定性（P1-U1）**: 選択の成否判定は `applyChoice` の時点で本番の乱数を引く。提示から答えるまでの実時間・速度・一時停止は乱数列に入らない。
2. **表示と計算の分離**: 1試合（12R・360tick）の計算は数 ms なので、区間ごとの先行計算は体感に影響しない。表示は時刻だけで決まり、フレーム落ちしてもシミュ結果は変わらない。
3. **1エンジン多用途**: 画面の再生（record='full'）・結果確定（'summary'）・予報と答え合わせとバランスシミュ（'none'）が同じ `advance` を通るので、「画面で見た試合」と「確定した結果」と「統計」の食い違いが原理的に起きない。

### 4.3 ランナーの流れ（`match/runner.js`）
```js
export class MatchRunner {
  /** @param {MatchInput} input @param {{log?:ChoiceRecord[]}} [opt] */
  constructor(input, opt) {}       // log があれば replay して最後の選択の直後から始める
  fill() {}                        // 'prompt' か 'end' まで advance(record:'full') してバッファに追加
  /** @returns {ChoicePrompt|null} */ get awaiting() {}
  /** 記録済み（ストアに保存済み）の選択を適用して続きを計算 */ choose(id, by) {}
  /** 残りを input.policy で自動選択しながら決着まで計算。追加した自動選択のログを返す */ skipToEnd() {}
  get done() {}
}
```
```
[入場] runner = new MatchRunner(pending.input) → fill()            … 決着か最初の提示まで計算
[再生] director が再生位置まで Cue を発行（線・演技・音・実況）
[提示に到達] 再生位置が 'prompt' に達したら clock を止める
   ├ ×1、または ×2 で「止める」設定 ON → 下からのシート（10秒。実時間・一時停止とページ非表示で凍結）
   │     タップ → by='user' ／ 時間切れ → by='timeout'（prompt.autoId）
   └ ×2 で設定 OFF → by='auto'（prompt.autoId）。◆マーカーは立てる
   → store.dispatch({type:'recordChoice', rec}) … ★先に保存（閉じて選び直せない）
   → runner.choose(id, by) → fill() → 再生を再開
[スキップ確定] auto = runner.skipToEnd() → 各 rec を dispatch（by:'skip'）→ director.fastDraw(1.5秒)
[決着の再生完了] store.dispatch({type:'commitFight'}) → 結果画面（答え合わせは裏で計算）
```

### 4.4 速度・一時停止・スキップ
| 操作 | 実装 |
|---|---|
| 一時停止 | `clock.pause('user')`。選択肢タイマーも同じ時計の「実時間」を止める |
| ×1 / ×2 | `clock.speed = 1|2`。計算には影響しない。既定は設定の `speed`（既定 1。自動では変えない＝GDD 付録A-8） |
| スキップ | 1回目で「もう一度タップでスキップ」を 2 秒表示（実時間）、2回目で `runner.skipToEnd()`。残りの tick の G 点を 1.5 秒（実時間）で描き切り、演技・実況・カウントは出さない。最後に決着の演出（KO なら端に触れる演出 0.6 秒）だけ出す |
| ページ非表示・画面ロック・着信 | `lifecycle` の `hidden`/`pagehide`/`freeze` で `clock.pause('hidden')`、選択肢タイマーも凍結。復帰しても `user` の一時停止として残す（GDD §3.11「一時停止のまま戻る」） |
| 間引き | `τ(R)/speed < 0.16 秒` のとき、director は JAB・COMBO の演技 Cue を「小さな閃光＋短い音」に置き換える（GDD §3.9） |

### 4.5 タイムライン（`match/timeline.js`。表示時刻の割り付け。純粋関数）
等速（×1）の「試合時刻」（秒）でイベントに開始時刻と長さを割り付ける。再生は `試合時刻 += 実経過 × speed`。値は `config/timing.js`。

| イベント | 長さ（×1） | 速度で縮むか | T(R) に含むか |
|---|---|---|---|
| tick | τ(R) = (T(R) − (R−1)·1.0) / (30R)、T(R) = 45 + 3.75·R | 縮む | 含む |
| 先手の打撃の瞬間 | tick 開始から 0.40·τ | — | — |
| 後手の打撃の瞬間・G 点の追加 | tick 開始から 0.60·τ（GDD「60%」。§15 Q-05） | — | — |
| ラウンド間インターバル（break） | 1.0 秒 | 縮む | 含む |
| ダウンのカウント | 0.6 + 0.35·k 秒（k=2〜9。平均 k≈5.5 で約 2.5 秒＝GDD 時間モデル）、KO（10カウント）は 4.1 秒 | **縮む（暫定。§15 Q-04）** | 含まない |
| 選択肢 | スロー 0.5 秒（実時間）＋入力待ち（実時間） | 縮まない | 含まない |
| TKO の沈み込み | 0.6 秒（GDD §3.7） | 縮む | 含まない |
| 決着後の余韻 | 1.5 秒 → 結果画面 | 縮む | 含まない |

- **P1-T1 の検査**: 判定まで進んだ試合のタイムラインで「tick と break の長さの合計 = T(R)」（浮動小数の誤差 1ms 未満）をユニットテストし、さらに手動時計で ×1 再生したときの「最初の tick 開始〜最後の tick 終了」から停止（カウント・選択）を除いた時間が T(R)±2 秒であることを E2E で確かめる。
- カウント中の線の表示値 `G_disp`（GDD §3.7）はタイムラインの count 区間の中で director が計算する（I4: 状態 G は変えない）。

### 4.6 中断と再開
| 状況 | 動作 |
|---|---|
| 入場（confirmPrep）〜決着前にアプリが閉じた | 起動時に `career.phase==='fight'` を検出 → `new MatchRunner(input, {log})` が `replay` → グラフは最後の選択の tick までを一度に描いた状態、時計は一時停止で開始（「タップで再開」＝音声の解除も兼ねる） |
| 提示中（未回答）に閉じた | ログに無いので、再開すると同じ提示が同じ内容で出る（まだ選んでいないので問題なし） |
| 選んだ直後に閉じた | 選択は `recordChoice` で先に保存済み。選び直しはできない |
| 決着の再生中に閉じた | 同上（最後の選択の直後から再生。結果は同じ） |
| スキップ確定後に閉じた | 自動選択もログに保存済み → 再開すると最後の自動選択の直後から（=ほぼ決着直前） |
| 更新で ENGINE_VERSION が変わった後の再開 | `replay` を試し、`ReplayMismatchError` なら選択ログを捨てて tick 0 から再生（トースト「更新のため試合を最初から再生します」）。入力（能力・作戦）は入場時のまま |

### 4.7 先の展開を漏らさない
- バッファ（再生位置より先の計算済みイベント）は `MatchRunner` と `director` の内部だけが持つ。シーンには再生位置までの Cue しか渡さない。
- `__game.getMatch()` は再生位置までの要約だけを返す（デバッグ用の `__game.debug.peekBuffer()` は `?debug=1` のときだけ）。

### 4.8 性能見積り（T2 のベンチで実測して更新する）
| 処理 | 本数 | 目標（中位 Android） |
|---|---|---|
| 画面の試合 1本（record='full'、12R） | 1 | 5ms 以下（区間ごとに分かれるのでさらに小さい） |
| 予報 | 200 本（record='none'） | 1.5 秒以内（超えれば 100 本） |
| 答え合わせ | 5×100 本 | 結果画面で裏で時間分割（1フレーム 8ms まで）。目安 4 秒以内 |
| バランスシミュ（Node） | 2,000 試合×5R | 数秒（worker_threads で並列） |
- 内側のループでは配列の再確保をしない（Hit・Modifier はプールを使い回す。record='none' ではイベントを作らない）。

---

## 5. ゲームループ・シーン管理・入力・モバイル対応

### 5.1 起動シーケンス（`app/boot.js`）
```
1. env を判定（iOS/Android/standalone/touch/file:/secureContext）。<html> に data-* 属性で付ける
2. viewport を初期化（--app-h・セーフエリア・レイアウトモード）。回転とリサイズの購読を開始
3. kv（localStorage）をプローブ → 使えなければメモリ縮退し「保存できない環境です」を常時表示
4. 設定を読む（壊れていれば既定値）
5. ImageStore をプローブ（IndexedDB → localStorage → メモリ。§7.7）。※待つのは最大 2 秒、超えたら縮退して後で再試行
6. セーブ・殿堂を読む（§9.3: チェックサム → 移行 → 検証 → 失敗なら控え → それも失敗なら初期化の確認）
7. store・router・loop・audio（未開始）を作る。window.__game を公開
8. 音声の解除待ちを登録（最初の pointerup/touchend/click/keydown で AudioContext を作って resume。§8.2）
9. career.phase==='fight' なら試合の再開へ。そうでなければ S01 タイトルへ
10. navigator.storage.persist() は「はじめる」の初回タップ時に1回だけ要求（I-014。ユーザー操作の中で呼ぶ）
```

### 5.2 シーン（`app/router.js`）
```js
/** @typedef {{ id:string, mount:(root:HTMLElement, ctx:SceneCtx, params:any)=>SceneInstance }} SceneDef */
/** @typedef {{ update?:(state)=>void, frame?:(dtMs:number)=>boolean, resize?:(layout)=>void,
 *             back?:()=>boolean, unmount:()=>void }} SceneInstance
 *  // frame が true を返す間だけ rAF を回し続ける。back が true なら戻る操作を自分で処理した */
/** @typedef {{ store, router, audio, images, layout, time, settings }} SceneCtx */
router.go(id, params, {replace?:boolean})  // history.pushState で積む（Android の戻る・iOS のスワイプ戻る対策）
router.back()                              // popstate で呼ばれる。試合中は一時停止＋「中断しますか」ではなく一時停止だけ（再開できるので）
```
- 画面は1枚ずつ作って捨てる（DOM は `ui/dom.js` の `h()` で組み立て。フレームワークは使わない）。状態が変わったら、そのシーンの `update(state)` が必要な部分だけ作り直す。
- **戻る操作**: シーンの遷移ごとに `history.pushState({scene})` し、`popstate` で `router.back()`。タイトルで戻るとページを離れる（ブラウザの標準動作）。試合・選択肢・エディタは `back()` で横取りして一時停止やダイアログにする。

| ID | 画面 | モジュール | Phase |
|---|---|---|---|
| S01 | タイトル | `ui/scenes/title.js` | 1 |
| S02 | ボクサー作成 | `create.js`（S20 を埋め込む） | 1 |
| S03 | ホーム（タブ） | `home.js` | 1 |
| S04 | オファー | `offer.js` | 1 |
| S05 | キャンプ | `camp.js` | 1 |
| S06 | ミニゲーム | `minigame.js` | 1 |
| S08 | 試合前 | `prefight.js` | 1 |
| S09 | 入場・計量（予報の計算） | `entrance.js` | 1 |
| S10/S11 | 試合・選択肢シート | `match.js`＋`ui/match/*` | 1 |
| S12 | 結果・答え合わせ | `result.js` | 1 |
| S14 | 年表・人生グラフ | `history.js` | 1 |
| S15 | 能力詳細 | `statDetail.js` | 1 |
| S16 | 引退まとめ | `retire.js` | 1 |
| S18 | 記録（P1） | `records.js` | 1 |
| S19 | 設定・データ | `settings.js` | 1 |
| S20 | 肖像エディタ | `portraitEditor.js`＋`ui/crop/cropper.js` | 1 |
| — | 横向きの案内 | `rotate.js`（オーバーレイ） | 1 |
| S07/S13/S21/S22 | 人生イベント・ランキング・名鑑・章扉 | `event.js` `ranking.js` `people.js` `chapter.js` | 2 |
| S17/S23 | 継承・図鑑 | `legacy.js` `codex.js` | 3 |

### 5.3 ループと時計（`app/loop.js`・`app/time.js`）
- `requestAnimationFrame` のループは **1本だけ**。シーンの `frame(dt)` が true を返す間だけ回し、静止画面では止める（電池のため）。
- `dt` は `TimeSource.now()` の差分。1フレームの最大を 100ms に切る（タブ復帰時の大ジャンプ防止）。
- `TimeSource` は注入可能:
  - 本番: `performance.now()`
  - テスト: `ManualTime`（`advance(ms)` で進める）。E2E は `__game.debug.time.fastForward(sec)` で、実時間を待たずに試合を進める（rAF は回したまま、時計だけ速める）。
- 選択肢の10秒・スキップ確認の2秒・ミット・タップの拍は、すべて同じ `TimeSource`（ミニゲームの拍は §8.5 で音声時計に合わせる）。

### 5.4 入力
| 用途 | 方式 | 理由 |
|---|---|---|
| ボタン・カード・チップ・タブ | ネイティブの `<button>` と `click` | タッチ・マウス・キーボード（Enter/Space）を1本で扱え、`touch-action: manipulation` で 300ms 遅延も無い |
| Canvas のタップ（マーカー・採点帯・重ね表示チップ） | Pointer Events（`pointerdown`→`pointerup` が 10px 以内・500ms 以内なら tap）＋ `ui/hit.js` のヒット領域 | Canvas 内の要素は DOM でないため。ヒット領域は見た目が小さくても 44×44px に広げて登録（P1-M2） |
| トリミング（ドラッグ・ピンチ） | Pointer Events＋`setPointerCapture`。アクティブなポインタを Map で持ち、1本＝移動、2本＝拡大縮小（2点間距離の比）＋中点を基準に移動 | iOS Safari 13+ / Android Chrome とも Pointer Events 対応。`gesturestart` 等の独自イベントは使わない |
| ミット・タップ | `pointerdown`（離す前に判定）。`event.timeStamp` を音声時計に換算（§8.5） | 遅延を最小にする |
| PC キーボード（任意） | `keydown`: Space=一時停止、1=×1、2=×2、S=スキップ、選択肢で 1〜3、ミットで D/F/J/K | GDD §3.11・§6.4 |
- ホバーに依存する情報は作らない（`:hover` は見た目の強調だけに使い、`@media (hover:hover)` の中に書く）。
- 長押しは使わない（GDD §10.1）。テキスト選択・長押しメニューは `user-select:none`・`-webkit-touch-callout:none` で抑える（名前入力欄を除く）。

### 5.5 ライフサイクル（`platform/lifecycle.js`）
| イベント | 処理 |
|---|---|
| `visibilitychange`（hidden） | 試合・選択肢・ミニゲームの時計を止める。`audio.suspend()`。ストアは常に保存済みなので追加の保存は不要（念のため設定だけ保存） |
| `visibilitychange`（visible） | `audio.resume()`（解除済みなら）。試合は一時停止のまま |
| `pagehide` / `freeze` | hidden と同じ処理（iOS はタブ切替で visibilitychange が来ないことがあるため両方） |
| `pageshow`（`persisted=true`、bfcache 復帰） | ストアを localStorage から読み直して整合確認（別タブで進めた場合）→ 違えば再起動 |
| `storage` イベント（別タブがセーブを書いた） | 「別の画面で更新されました。再読み込みします」→ 再読み込み（2タブ同時プレイでの上書き事故防止） |

### 5.6 モバイル対応の具体（要件 A）
**(1) HTML の head（`tools/build.mjs` が生成）**
```html
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; worker-src blob:; manifest-src data:; connect-src 'none'; font-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="theme-color" content="（04 の地色）">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="リングライン">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="application-name" content="リングライン">
<meta name="format-detection" content="telephone=no">
<link rel="icon" href="data:image/svg+xml,…">                 <!-- SVG アイコン（手続き生成） -->
<link rel="apple-touch-icon" href="data:image/png;base64,…">  <!-- 180×180 PNG（tools/icon.mjs が Node で生成） -->
<link rel="manifest" href="data:application/manifest+json,…">  <!-- §下記 -->
<title>リングライン</title>
```
- **CSP**: 外部への通信（fetch・画像・フォント・フォーム送信）をブラウザ自体に禁止させる。「外部送信なし」（00・P1-E2・P1-D2）を構造で保証する。インラインの `<script>` と `<style>` だけを許す（`eval` は使わない）。
- **マニフェスト**: `{"name":"リングライン —拳で描く人生曲線—","short_name":"リングライン","display":"standalone","orientation":"portrait","background_color":…,"theme_color":…,"icons":[{"src":"data:image/png;base64,…","sizes":"192x192"},{"src":"…","sizes":"512x512"}]}` を data URI でインライン化。`start_url`・`scope` は書かない（data URI 基準の相対 URL は解決できないため。仕様上、省略すると文書の URL が使われる）。Android Chrome が data URI のマニフェストを受け付けるかは **P1-1 スパイク S-3** で確認し、受け付けない場合も「ホーム画面に追加」（ブラウザのショートカット）は使える。iOS は `apple-*` メタとアイコンで動く。Service Worker は使わない（GDD §10.1）。
- **アイコン**: SVG は data URI にできるが、iOS の `apple-touch-icon` は PNG が必要なので、ビルド時に Node（`tools/icon.mjs`: 自前の簡易ラスタライザで図形を塗り、`node:zlib` で PNG を組み立てる）で 180/192/512px を作る。iOS が data URI のアイコンを使わず画面のスクリーンショットになる場合がある → スパイク S-3 で確認。

**(2) 高さ・セーフエリア・はみ出し**
```css
html, body { height: 100%; margin: 0; overscroll-behavior: none; background: var(--bg); }
#app { position: fixed; inset: 0; height: 100dvh; height: var(--app-h, 100dvh);
       padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
       display: flex; flex-direction: column; overflow: hidden; }
.scroll { flex: 1; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.bottom-bar { padding-bottom: max(8px, env(safe-area-inset-bottom)); }  /* 決定ボタン 56px（GDD §10.1） */
* { -webkit-tap-highlight-color: transparent; }
html { touch-action: manipulation; -webkit-text-size-adjust: 100%; }   /* ダブルタップ拡大を止める（ピンチ拡大は残す） */
canvas, .crop-area, .mitt-pad { touch-action: none; }                     /* ここだけ全ジェスチャーを自前で扱う */
input, select, textarea { font-size: 16px; }                              /* iOS のフォーカス時の自動拡大を防ぐ */
```
- `--app-h` は `visualViewport.height`（無ければ `innerHeight`）から JS で設定する。`100dvh` が無い古い iOS（15.4 未満）と、ソフトキーボード表示中の高さの揺れに対応。
- 画面全体は固定（`position:fixed`）にし、スクロールは `.scroll` の中だけ → iOS のバウンスと Android の引っ張って更新（試合中の誤リロード）を防ぐ。
- 横スクロールの禁止: `#app { overflow-x: hidden }` に頼らず、各画面の幅を `min(100%, 480px)` で組む。E2E の P1-M1 で `scrollWidth ≤ clientWidth` を全シーンで検査。

**(3) レイアウトモードと回転（`platform/viewport.js`）**
| モード | 条件（CSS px） | 内容 |
|---|---|---|
| `portrait` | 既定 | 縦積み（GDD §10.5） |
| `portrait-compact` | 試合画面の残り高さ < 600px | 能力値を4能力＋…、2Dボクサー26%・グラフ48%・能力値26%（GDD §10.5） |
| `wide` | 幅 ≥ 900 かつ 幅/高さ ≥ 1.3 | PC 横長（GDD §10.6）。他の画面は中央 480px カラム |
| `rotate-hint` | 横向き かつ 高さ < 500 かつ タッチ端末 | 「縦向きでどうぞ」オーバーレイ（閉じたら `wide` を高さに合わせて縮小表示） |
- `ResizeObserver(#app)` と `visualViewport.resize`・`orientationchange` を 1 本にまとめ、100ms の間引きで `layout` を更新 → `router` が現在のシーンの `resize(layout)` を呼ぶ。Canvas はその時点で作り直す（§6.2）。
- 画面の向きの固定（Screen Orientation API）は iOS で使えないので使わない。

**(4) その他**
- **画面スリープ防止**: 試合中だけ `navigator.wakeLock.request('screen')`（使える環境のみ。安全なコンテキストが必要なので LAN の http では無効。失敗しても無視）。
- **振動**: `navigator.vibrate`（Android のみ。設定で OFF 可）をダウン・KO で短く。

### 5.7 低スペック端末と演出モード（`platform/perf.js`）
| 項目 | 標準（full） | 軽量（lite） |
|---|---|---|
| Canvas の DPR 上限 | min(devicePixelRatio, 2) | 1 |
| 2Dボクサー | 全関節の補間＋揺れ・残像 | 主要関節のみ、残像なし |
| ヒットの効果 | 閃光＋粒子（最大 12 個）＋画面揺れ | 閃光のみ。揺れなし |
| 線の発光（\|M\|≥20） | 太い半透明の線を下に重ねる（`shadowBlur` は使わない） | 色の変化だけ |
| DOM の数値更新 | 15Hz | 8Hz |
| 画面遷移のアニメ | 120ms のフェード | なし |
- **自動切替（`fx:'auto'`）**: 試合中に 2 秒ごとの平均フレーム時間を測り、22ms 超（約 45fps 未満）が 3 回続けば lite へ。lite でも 33ms 超が続けば 2Dボクサーを 30fps 描画（1 フレームおき）にする。戻すのは次の試合の開始時だけ（ちらつき防止）。
- `prefers-reduced-motion: reduce` なら揺れ・粒子・フェードを常に止める。
- 目標: 平均 60fps、最低 30fps。P1-P1（中位 Android で平均 45fps 以上）を実機で測り、`__game.debug.fps()` で E2E からも読む。

---

## 6. 描画

### 6.1 試合画面の構成（縦持ち）
```
#match（grid。行の高さは ui/match/layout.js が GDD §10.5 の比率で計算して CSS 変数に入れる）
├─ header（DOM 44px）        R・残り時間・名前・ミュート
├─ ring（Canvas 1枚）         背景（オフスクリーンに焼く）＋2人のボクサー＋効果 ／ その上に DOM: 実況テロップ1行・カウント数字
├─ graph（Canvas 1枚）        オフスクリーン3層を合成: static（網掛け・端の帯・ラウンド線・判定線・軸・予報帯）
│                              line（確定済みの G 線・G_hp 帯・HP/ST 線・マーカー）／ live（描画中の区間・発光・カウント中の G_disp）
│                              その上に DOM: 理由ティッカー1行・重ね表示チップ［HP］［ST］［予報］（button）
├─ panels（DOM 2列）          肖像 <img>・名前・HP/ST バー・7能力ミニバー（CSS transform で伸縮）・手数/命中率/ダウン
└─ speedBar（DOM 64px＋下端セーフエリア） ［一時停止］［×1］［×2］［スキップ］
（選択肢シート S11 は panels と speedBar の上に重ねる DOM）
```
- **Canvas は表示領域ごとに1枚**（ring と graph の2枚）。レイヤはオフスクリーン Canvas に描いて `drawImage` で合成する（DOM の合成レイヤを増やさない・DPR を揃える）。
- 文字（実況・ティッカー・数値）は DOM に置く（文字の描画品質・アクセシビリティ・Canvas の負荷のため）。
- PC 横長（`wide`）は同じ部品を別の grid 配置にするだけ（GDD §10.6）。部品の中身は共通。

### 6.2 DPR 対応の Canvas（`ui/canvas/surface.js`）
```js
export class Surface {
  constructor(canvas, {dprCap})          // dprCap は perf のモードから
  resize(cssW, cssH)                     // canvas.width = round(cssW × dpr)。ctx.setTransform(dpr,0,0,dpr,0,0)。レイヤも作り直す
  layer(name) → {canvas, ctx, dirty}     // オフスクリーン（document.createElement('canvas')。OffscreenCanvas は使わない＝iOS 16.4 未満対策）
  compose(names)                         // 表示 Canvas に順に drawImage
}
```
- リサイズ中（100ms の間引きの間）は CSS で引き伸ばしたまま。確定後に作り直し、グラフは**記録済みのイベントから全部描き直す**（line 層を再生成）。
- Canvas の最大画素数（iOS は 1 枚 16.7M 画素）を超えないよう、DPR を下げてでも収める。

### 6.3 優劣グラフ（`ui/canvas/graph.js`）
- 座標: `x = 左余白 + t × (描画幅 / 30R)`、`y = 中央 − G/100 × (描画高/2)`。HP・ST は右軸 0〜100%。
- **差分描画**: G 点が確定するたび（director の `gpoint` Cue）に line 層へ1区間だけ追記する。毎フレームは「static＋line を合成 → live 層に描画中の区間と発光を描く」だけ。
- 本線の色は 0 を境に自分色／相手色（区間が 0 をまたぐときは交点で分割）。G_hp を「ダメージ基準」の帯（線との差＝勢い）として描く。
- マーカー（▼✦≫↕★◆）は line 層に描き、同時に `ui/hit.js` にヒット領域（中心から半径 22px）を登録。一時停止中のタップで最寄りのマーカー説明を出す。
- 採点帯: グラフ下端に R ごとのマス。ラウンド終了の Cue で塗る。マスのヒット領域は 44px 以上（幅が足りない 12R では、帯全体を1つのヒット領域にして、タップ位置から R を決め、シートで3人の採点を出す）。
- 予報帯: 予報の計算が終わった時点で static 層に描き足す（入場演出を飛ばして予報が間に合わなかった場合は、試合中に後から現れる）。
- 縮小図（年表・結果・引退まとめ）は 64 点の `gThumb` を **インライン SVG の polyline** で描く（静止画・数が多い・拡大に強いため。Canvas は使わない）。人生グラフ・能力レーダーも SVG。

### 6.4 2Dボクサー（`ui/canvas/boxers.js`・`poses.js`）
- **骨格**: 腰・胴・頭・肩・上腕・前腕（グローブ）・腿・脛（左右）。2D 横向き、自分は左で右向き、相手は左右反転。
- **姿勢データ**: `poses.js` に関節角度＋重心オフセットのキーフレーム。クリップ = キーフレーム列＋「当たる瞬間」の正規化時刻。
  | クリップ | 用途 |
  |---|---|
  | idle（2拍のゆれ）・guard | 待機・GUARD |
  | jab・straight（POWER）・hook・body・combo（jab→straight→hook） | 攻撃 |
  | slip＋counter | COUNTER の成功 |
  | hitHead・hitBody・stagger | 被弾 |
  | down・rise・koLie | ダウン・立ち上がり・KO |
  | clinch（2人で1つ）・win・lose | 選択肢・決着 |
- **同期**: director が tick ごとに `act` Cue（クリップ名・開始時刻・長さ = τ/speed）を出し、クリップの「当たる瞬間」をヒットフレーム（§4.5）に合わせて時間を伸縮する。被弾クリップはヒットの瞬間に開始。
- **補間**: 関節角度の線形補間＋イージング。呼吸のゆれ・ノックバックの減衰は表示専用の手続き（ここでは `Math.sin` を使ってよい。決定性は不要）。
- **描画**: 太い主線のカプセルと円（`lineCap:'round'`）。肌・髪・トランクスの色は `portrait/ring.js` の `ringColors(portrait)`（ユーザー画像の人物は `portrait.ring` の手動選択）。肖像は貼らない（00 キャラクター絵 4）。
- **間引き**（§4.4）: 演技しない JAB・COMBO は「グローブの位置に小さな閃光」だけ。

### 6.5 DOM のオーバーレイ（`ui/match/overlay.js`）
- 実況テロップ（1行・全角24字・1.6 秒に1行まで）、理由ティッカー（1行）、カウントの大きな数字、ラウンド開始の帯。`textContent` だけで更新（innerHTML 禁止）。
- 実況の選択は `match/commentary.js`（純粋）: `(イベント種別, ΔG 帯, 序盤/中盤/終盤, HP 状態)` でテンプレートを引き、優先度（KO・ダウン ＞ 逆転・ラッシュ・選択 ＞ 強打 ＞ 雑談）で1行に絞る。乱数は `hash32(fxSeed, t, 1)` の派生（本番の乱数は使わない）。

### 6.6 04（UI・ビジュアル設計）との契約
| 03 が決める（本書） | 04 が決める |
|---|---|
| 領域の順序と高さ比率の計算方法（GDD §10.5 の数値を `config/ui.js` に置く） | 色・文字サイズ・余白の値（`styles/tokens.css` の CSS 変数として納品） |
| Canvas の構成・レイヤ・DPR・差分描画・ヒット領域の仕組み | グラフの線の太さ・帯や網掛けの見た目・マーカーの図案 |
| 骨格・クリップの一覧・同期の仕組み（§6.4） | ボクサーの体型・キーフレームの角度値（`poses.js` のデータとして納品）・効果の見た目 |
| 肖像パーツの**データ形式**（§7.2）と組み立ての重ね順（GDD §10b.1） | 各パーツの絵柄（パス）・線の太さ・影とハッチングの型 |
| 効果音・BGM の**レシピ形式**（§8.3） | 音色・旋律・パターンの中身 |
- 04 の値は「データファイル」で受け取り、コードの分岐にしない（例: `tokens.css`・`poses.js`・`portrait/parts/*.js` の variants・`audio/songs.js`）。

---

## 7. 肖像システム（要件 B。GDD §10b）

### 7.1 モジュール構成と流れ
```
                       ┌ presets.js（16種のパーツ値）
NPC/子: rng(face) ──▶ generate.js randomParts(rng, role) ─┐
作成・エディタ: プリセット＋◀▶＋🎲 ────────────────────────┴▶ PortraitParts ──▶ build.js buildPortraitSvg(parts, opts) ──▶ SVG 文字列
                                                                                    （純粋。Node でテスト可）          │
                                                         render.js（DOM）: SVG → data URI の <img> ／ Canvas 用 ImageBitmap ◀┘
ユーザー画像: platform/imagePipeline.js ──▶ ImageStore（IDB）──▶ render.js: objectURL の <img>
                                                         ui/components/portraitImg.js が mode に応じて切り替える
```

### 7.2 パーツ定義のデータ形式（`portrait/parts/*.js`。中身の絵柄は 04 が納品）
```js
/**
 * @typedef PartVariant
 * @property {string} id                 // 'hair_buzz'（ログ・テスト用。保存は添字）
 * @property {string} label              // エディタに出す名前（例「坊主」）
 * @property {number} phase              // 1 | 2（Phase2 で追加するものは 2。phase>現在 なら選べない）
 * @property {Partial<Record<Role, number>>} weight   // 役割ごとの出現の重み（0 = 出さない）。GDD §10b.2 の役割の重み表
 * @property {(ctx:PartCtx) => string} svg            // SVG 要素の文字列を返す純粋関数（下記）
 */
/** @typedef {'boxer'|'coach'|'parent'|'partner'|'child'|'other'} Role */
/**
 * @typedef PartCtx
 * @property {Anchors} a                 // 輪郭ごとの基準点（anchors.js）: 目・眉・鼻・口・耳・髪の付け根・顎・首
 * @property {{skin:string, skinShadow:string, hair:string, cloth:string, line:string}} c  // palette から解決した色
 * @property {string} uid                // SVG 内の id の接頭辞（<pattern> の衝突防止）
 * @property {number} lineW              // 主線の太さ（viewBox 200 に対して 3.5〜4。04 が決める）
 */
```
- 1 ファイル 1 パーツ種（face・hair・brow・eye・nose・mouth・ear・beard・mark・build・age・acc・cloth・bg）。`parts/index.js` が `PART_KINDS` と各 variants 数を export し、`PortraitParts` の値域検査に使う。
- **色は添字で保存**し、描画時に `palette.js` で色に解決する（肌・髪・服・トランクスの色表は2Dボクサーと共通）。
- 輪郭（face）が `Anchors` を決め、他のパーツはその基準点に合わせて描く（顔の形が変わっても目・耳の位置がずれない）。

### 7.3 SVG の組み立て（`portrait/build.js`）
```js
/**
 * @param {PortraitParts} parts
 * @param {{uid?:string, phase?:1|2|3}} [opts]   // uid の既定は hash32 の16進（パーツ値から決定的に作る）
 * @returns {string}  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240">…</svg>'
 */
export function buildPortraitSvg(parts, opts) {}
```
- 重ね順は GDD §10b.1（背景 → 後ろ髪 → 首・肩・服 → 耳 → 輪郭 → 影 → 年齢線 → 傷 → 鼻 → 口 → 目 → 眉 → ヒゲ → 前髪 → アクセサリ → 主線の強調）。髪は「後ろ髪」と「前髪」の2関数を持つ。
- ハッチングの `<pattern>` などの id には `uid` を付ける（同じ文書に複数の SVG を置いても衝突しない。`<img>` 表示なら文書が分かれるので元々衝突しないが、Canvas 合成やインライン利用に備える）。
- **決定性**: 同じ parts → 同じ文字列（数値は小数第2位で丸めて文字列化）。ユニットテストで「全プリセットの SVG 文字列の hash32」をゴールデン値として固定し、意図しない絵柄の変化を検出する（04 の絵柄更新時はゴールデン値を更新）。
- 組み合わせ数の検査: `PART_KINDS` の variants 数から「輪郭×髪型×目×眉×口 ≥ 数千」をテストで確認（GDD C-8 の下限）。

### 7.4 NPC・子の顔の決まり方
- `randomParts(createRng(deriveSeed(world,'face',charId)), role)`: 各パーツを役割の重みで `rng.weighted` で選ぶ（パーツの種類順 = `PART_KINDS` の順に引く）。
- **生成したパーツ値は NPC と一緒にセーブに保存し、以後は再生成しない**（GDD §10b.5。生成器を更新しても既存の顔は変わらない）。P1-D3 は「オファー・試合・年表・再戦で `npcs[id].portrait.parts` が同一で、描画に使われた SVG の hash も同一」を E2E とユニットで検査。
- 子（P3）: 親A 45%・親B 45%・ランダム 10%（派生シード `child`）。親がユーザー画像でも保持している `parts` から継ぐ。

### 7.5 表示とキャッシュ（`portrait/render.js`、`ui/components/portraitImg.js`）
| 用途 | 方式 | キャッシュ |
|---|---|---|
| DOM の肖像（全画面の 20〜160px） | `<img src="data:image/svg+xml;charset=utf-8,…">`（SVG 文字列を `encodeURIComponent`）。ベクターなので1枚の URI を全サイズで使い回す | キー = パーツ値の hash32。LRU 128 件（文字列なので軽い） |
| Canvas に描く肖像（人生グラフのピン 20px など。P2） | 上の `<img>` を `drawImage` → `createImageBitmap` でサイズ別に保持 | キー = hash＋サイズ×DPR。LRU 64 件（GDD §10b.6）。破棄時に `bitmap.close()` |
| ユーザー画像 | ImageStore の `bytes` → `Blob` → `URL.createObjectURL` | id ごとに1つ。差し替え・削除で `revokeObjectURL` |
- GDD §10b.6 の「表示サイズごとに SVG→Canvas→ImageBitmap」は、DOM 表示ではベクターのまま `<img>` に渡す方が軽く鮮明なので、**Canvas に描く用途だけ**に適用する（§15 Q-07）。ランキング13人の一覧も `<img>` 13個で1フレーム以内に出る（SVG のラスタライズはブラウザがスレッド外で行う）。
- `portraitImg(character, size)` は `mode==='user'` で画像が見つからない（削除・別端末・読み込み失敗）とき、標準絵に自動で戻して小さな「!」を出す（壊れたまま表示しない）。

### 7.6 ユーザー画像の取り込みパイプライン（`platform/imagePipeline.js`＋`ui/crop/cropper.js`）
| 段階 | 実装 | 注意・ブラウザ差 |
|---|---|---|
| 1. 選ぶ | 非表示の `<input type="file" accept="image/*">` を、ボタンの `click` 内で `input.click()`（ユーザー操作の中で開く）。`capture` 属性は付けない（iOS・Android でカメラロール／カメラ／ファイルを選べるように） | iOS は HEIC を JPEG に変換して渡すと GDD にあるが、**スパイク S-5 で実機確認**。Android で HEIC を選ばれて読めない場合は段階2の失敗として扱う |
| 2. 検査 | `file.size > 20MB` → 断る。`file.type` が空でもデコードを試す（一部 Android は type が空） | — |
| 3. デコード | `URL.createObjectURL(file)` → `new Image()` → `await img.decode()`。失敗したら `createImageBitmap(file)` を試す。両方失敗 →「この画像は読み込めませんでした」 | **EXIF の向きは `<img>` に任せる**（現行ブラウザは `image-orientation: from-image` が既定で、`drawImage(img)` も向きを適用する）。`createImageBitmap` の `imageOrientation` オプションはブラウザ差があるので主経路にしない。実機で S-5 確認 |
| 4. 作業用に縮小 | 長辺 2048px 以下の作業 Canvas に1回だけ描き、`img.src=''`・`revokeObjectURL` で元画像を手放す | 4800 万画素の写真をそのまま Canvas に描くと iOS の画素上限（16.7M）とメモリで落ちる。2048 なら 16MB 程度 |
| 5. トリミング | 280×280 の枠に作業 Canvas を CSS transform（`translate`・`scale`・`rotate(90°単位)`）で表示。状態 `{scale, tx, ty, rot}`。1本指で移動、2本指でピンチ（Pointer Events）、スライダー・±ボタン（44px）・90°回転ボタン。拡大率の下限 = 枠を埋める倍率、上限 = 切り出し元が 256px 以上残る倍率。枠の外は暗く | `touch-action:none` を枠に付ける。iOS の Safari で、ピンチがページの拡大に化けないこと（E2E では検査しにくいので実機チェックリストに入れる） |
| 6. 切り出し・縮小 | 256×256 の Canvas に、変換の逆算で作業 Canvas の該当範囲を描く。縮小率が 2 倍を超えるときは半分ずつ段階的に縮める（ギザギザ防止）。`imageSmoothingQuality='high'`。先に背景色で塗る（透過 PNG が黒くならないように） | — |
| 7. エンコード | `canvas.toBlob(cb,'image/jpeg',q)`。q = 0.85 → 48KB を超えたら 0.75 → 0.65。`toBlob` が無い／null なら `toDataURL` から変換。結果の `blob.type` が `image/jpeg` であることを確認 | **WebP は使わない**（Safari は WebP のエンコードに対応していない版があり、PNG が返ってくる）。JPEG は全ブラウザで同じ API で動く。256×256 は通常 15〜35KB で P1-D2（50KB 以下）を満たす |
| 8. 保存 | `ImageRecord{id:'img_<charId>', mime, bytes:ArrayBuffer, w:256, h:256, createdAt, hash}` を ImageStore に put（同じ id は上書き）→ `store.dispatch({type:'setPortrait', charId, portrait:{…mode:'user', imageId}})` | 画像を先に保存し、成功してからセーブを書き換える（逆順だと「画像の無い user モード」が残る） |
| 9. 差し戻し | 確認ダイアログ → `setPortrait`（mode:'gen'、imageId:null）→ ImageStore から delete | パーツは保持しているので元の顔に戻る（P1-D2） |
- リングの色（GDD §10b.4-7）: `mode==='user'` の人物がボクサーなら、エディタで肌・髪（なし含む）・トランクスの色見本（44px）を選ばせる。既定はそれまでの標準絵の設定。
- 外部送信は無い（CSP で `connect-src 'none'`。P1-D2 の E2E は `page.on('request')` で http(s) の要求 0 件を検査）。

### 7.7 ImageStore（`platform/images/*`）
```js
/**
 * @typedef ImageStore
 * @property {'idb'|'ls'|'mem'} kind
 * @property {(rec:ImageRecord) => Promise<void>} put        // 上限超過は QuotaError を投げる
 * @property {(id:string) => Promise<ImageRecord|null>} get
 * @property {(id:string) => Promise<void>} del
 * @property {() => Promise<string[]>} keys
 * @property {() => Promise<{count:number, bytes:number}>} usage
 * @property {() => Promise<void>} clear
 */
export async function openImageStore() {}   // プローブして最初に使えたものを返す
```
| 実装 | 中身 | 使う条件 |
|---|---|---|
| `idb` | DB `ringline`（version 1）、object store `images`（keyPath `id`）。値は `ImageRecord`（**bytes は ArrayBuffer**） | プローブ成功時（通常のブラウザ・ホーム画面のアプリ） |
| `ls` | localStorage `ringline.img.<id>` に `{…, data: base64}` の JSON | IndexedDB が開けない（一部のプライベートモード、file:// で IDB が無効なブラウザ） |
| `mem` | メモリの Map | 両方使えない。画面に「画像はこの画面を閉じると消えます。書き出しで保存してください」 |
- **プローブ**: `indexedDB.open` に 2 秒のタイムアウト（iOS で初回 open が返らないことがある）→ 1 回だけ再試行 → テスト用レコードの put/get/delete → 成功で `idb`。失敗なら `ls` の書き込みテスト → 失敗なら `mem`。結果は `__game.debug.storage.mode()` で読める。
- **Blob ではなく ArrayBuffer で保存する理由**: Safari の一部の版・プライベートモードで Blob の保存が失敗する既知の問題を避ける。ArrayBuffer は構造化複製で確実に保存できる。
- `onversionchange` で DB を閉じる（別タブの更新を妨げない）。トランザクションは1操作1つ（`readwrite` を長く持たない）。

### 7.8 容量の見積りと上限（`config/storage.js`）
| 項目 | 見積り | 上限・扱い |
|---|---|---|
| ユーザー画像 1 枚 | 256×256 JPEG 15〜35KB（最大 48KB に収める） | 50KB（P1-D2） |
| 画像の枚数（idb） | 100 枚 × 最大 48KB ≒ 4.8MB | **100 枚**（GDD）。80 枚で警告。IndexedDB の割り当て（数百 MB 以上）に対して十分小さい |
| localStorage の予算 | ブラウザの上限は約 5MB だが、UTF-16 で数える実装があるため **250 万文字**を安全な予算とする | 下表 |
| セーブ本体 | Phase1: 約 100K 文字（NPC 60人×0.6K、試合 25件×1.5K、他）。Phase3 の3世代で約 300K | 目標 400K 文字未満（GDD「1MB 未満」より厳しく。下の控えと合わせるため） |
| セーブの控え（1世代前） | 本体と同じ | 本体と同じ |
| 殿堂・記録 | Phase1 は数十 KB。P3 のアーカイブ30試合×約3K = 90K | 200K 文字 |
| 設定 | 1K 未満 | — |
| 画像（`ls` 縮退時） | 1 枚 base64 で約 30〜65K 文字 | **合計 100 万文字（約 18〜30 枚）**。GDD §10b.4 の「2MB」は、セーブ＋控え＋殿堂と同じ 250 万文字の予算に収まらないため縮める（§15 Q-10） |
| 合計（最悪） | 400K＋400K＋200K＋1,000K ＝ 2.0M 文字 | 250 万文字に収まる |
- 書き出しファイル: 画像 100 枚 × 48KB × 4/3（base64）＋セーブ等 ≒ 最大 7MB。読み込みの上限は 20MB。
- **iOS の 7 日間の削除（I-014）**: ①「はじめる」の初回に `navigator.storage.persist()` を要求（安全なコンテキストのみ）②ホーム画面に追加していない iOS Safari では、タイトルとホームに「ホーム画面に追加すると、データが消えにくくなります」を1回出す ③最後の書き出しから 7 日以上たっていて、iOS かつ非 standalone なら、ホームに「データを書き出しておきましょう」を出す（最終書き出し日時は端末ごとの記録として `ringline.meta.v1` の `lastExportAt` に持つ。§9.1）。

---

## 8. サウンド（WebAudio 合成。GDD §11）

### 8.1 構成（`src/audio/`）
```
AudioContext（latencyHint:'interactive'）
 ├─ master Gain（全体音量×ミュート）── DynamicsCompressor ── destination
 │    ├─ bgm Gain（BGM 音量）◀── music.js（シーケンサ）
 │    ├─ sfx Gain（効果音音量）◀── sfx.js（VoicePool 経由）
 │    └─ crowd Gain（効果音音量×0.2+0.6τ）◀── crowd.js（ノイズのループ＋帯域通過）
```
| モジュール | 公開 API |
|---|---|
| `engine.js` | `audio.unlock()`（ユーザー操作の中で呼ぶ）、`audio.state`（'locked'/'running'/'suspended'/'interrupted'）、`suspend()`/`resume()`、`setVolumes({master,bgm,sfx})`、`setMute(b)`、`now()`（ctx.currentTime） |
| `voices.js` | `VoicePool(max=16)`: 鳴らすたびに登録、上限を超えたら一番古い声を 5ms で下げて止める |
| `sfx.js` | `sfx.play(name, params?, when?)`。name: `jab` `combo` `power` `counter` `guard` `whiff` `body` `bell1` `bell3` `clapper` `downImpact` `countTick` `crowdSwell` `tap` `card` `step` `confirm` `success` `fail` `heartbeat` `drone` `drumroll` `fanfareWin` `chordLose` `warn` `mitPerfect` `mitGood` など |
| `crowd.js` | `crowd.start()`/`stop()`、`crowd.setTension(τ)`（`setTargetAtTime` で滑らかに） |
| `music.js` | `music.play(songId, {bpm?})`、`music.stop(fadeSec)`、`music.duck(db, sec)`、`music.setBpm(bpm)`（次の拍から反映） |
| `songs.js` | 曲のパターンデータ（04 が中身を決める）: `{bpm, bars, tracks:[{inst, steps:[[step, note, vel, len]...]}]}` |

### 8.2 開始（解除）と停止
- **AudioContext はユーザー操作の中で作る**（起動直後には作らない）。`pointerup`・`touchend`・`click`・`keydown` を capture で1回だけ待ち、`new AudioContext()` → `resume()` → 1 サンプルの無音バッファを再生（iOS の解除の定石）。`state==='running'` になったらリスナーを外す。
- iOS の `'interrupted'`（着信・他のアプリの音声）になったら、次のタップで再び `resume()`。
- `visibilitychange`（hidden）で `suspend()`、visible で `resume()`（ミュート中でも resume はする。音量 0 で管理）。
- ミュートはヘッダーと S19 の両方に置き、`master` の gain を 0 にするだけ（ノードは止めない＝再開が速い）。

### 8.3 合成のレシピ形式（中身は 04）
```js
// 例: 打撃音 = ノイズの短いバースト（帯域通過）＋低いサイン波のピッチ下降
/** @typedef {{ layers: { src:'noise'|'sine'|'square'|'triangle'|'saw', f?:number, fEnd?:number,
 *   filter?:{type:BiquadFilterType, f:number, q?:number}, env:{a:number, d:number, s:number, r:number}, gain:number }[] }} SfxRecipe */
```
- ノイズは起動時に 1 秒のホワイトノイズ `AudioBuffer` を1回だけ作って使い回す。
- 打撃音は director の `hit` Cue と同じフレームで `sfx.play(kind, {strength}, audio.now())` を呼ぶ（GDD §11.1「ヒットフレームと同じ時刻」。描画と音のずれは1フレーム以内）。
- 緊張度 τ（GDD §11.1）は director が tick ごとに計算して `crowd.setTension`・`music.setBpm(100+40τ)` に渡す（試合の状態から計算する純粋関数は `match/summary.js`）。

### 8.4 iPhone の消音スイッチ
- 既定では WebAudio は消音スイッチに従って鳴らない（iOS の標準動作。ユーザーの意図を尊重）。設定 S19 に「iPhone のマナーモード中は音が鳴りません」と1行書く（GDD §11.1）。
- 設定「マナーモードでも鳴らす（iPhone）」（`iosPlayback`、既定 OFF）を ON にしたら、`navigator.audioSession` があれば `type='playback'` にする（Safari 16.4+）。無ければこの設定を出さない。**挙動は実機スパイク S-6 で確認**。

### 8.5 ミット・タップのタイミング（GDD §6.4）
- 拍は `music.js` のスケジューラで音声時計（`ctx.currentTime`）に予約する（100BPM、12 ノーツ）。
- タップの時刻: `pointerdown` の `event.timeStamp`（ms、performance 時計）を、`ctx.getOutputTimestamp()` の `{contextTime, performanceTime}` で音声時計に換算 → さらに設定の補正（`latencyMs`）を引く。`getOutputTimestamp` が無い環境は `ctx.currentTime − ctx.baseLatency` で近似。
- 判定（Perfect ±80ms、Good ±160ms）と η の計算は `core/career/minigame.js` の純粋関数（`judgeTaps(beats, taps, offset) → {perfect, good, eta}`）。η の下限 1.00 をユニットテストで保証（P1-T2）。

### 8.6 スケジューラ
- BGM は「先読みスケジューラ」: 25ms ごとのタイマーで、`ctx.currentTime + 0.12 秒` までの音符を予約する。ページ非表示ではタイマーが間引かれるが、その間は suspend しているので問題ない。
- 効果音・BGM ともに、ノードは鳴り終わったら切り離す（`onended` で disconnect）。長時間プレイでノードが溜まらないことを E2E の長時間テスト（§11.4 E2E-11）で確認。

---

## 9. セーブ（スキーマ・バージョン・マイグレーション）と書き出し・読み込み

### 9.1 保存キー（`config/storage.js`）
| キー | 中身 | 備考 |
|---|---|---|
| `ringline.save.v1` | `{sum, body}`（body = SaveData の JSON 文字列、sum = hash32(body) の16進） | 受理したコマンドごとに保存 |
| `ringline.save.v1.prev` | 1 つ前に正常に保存できた `{sum, body}` | 本体が壊れたときの復旧用 |
| `ringline.hall.v1` | `{sum, body}`（HallData） | セーブを削除しても残す（GDD §9.3） |
| `ringline.settings.v1` | Settings の JSON | 壊れていたら既定値 |
| `ringline.meta.v1` | `{lastExportAt, persistAsked, installHintShown}` | 端末ごとの案内の記録 |
| `ringline.img.<id>` | 画像（`ls` 縮退時のみ） | §7.7 |
| IndexedDB `ringline` / `images` | ImageRecord | §7.7 |
- キー名の `v1` は「キーの世代」で、通常の形式変更は中の `schema` 番号とマイグレーションで扱う。キーの世代を変えるのは、移行できない全面改訂のときだけ。
- file:// の Chrome では localStorage が「すべてのローカルファイルで共有」されるため、キーは必ず `ringline.` で始める。

### 9.2 書き込み（`platform/saveStore.js`）
```
save(saveData):
  body = JSON.stringify(saveData)          // 値の検査（NaN・Infinity・undefined があれば dev では throw、本番はログして続行）
  if body.length > SAVE_MAX_CHARS(400K) → 警告ログ（P3-D1 の監視）
  try: prev = localStorage['ringline.save.v1'] があれば → localStorage['ringline.save.v1.prev'] = prev
       localStorage['ringline.save.v1'] = JSON.stringify({sum: hex(hash32(body)), body})
  catch (QuotaExceededError): .prev を消して再試行 → それでも失敗なら PersistResult{ok:false, reason:'quota'}
```
- `setItem` は同期でキー単位に原子的（途中まで書かれることはない）。チェックサムは「別ツールでの手編集・読み込み途中の破損・ブラウザ不具合」を検出するため。

### 9.3 読み込みと破損の扱い
```
load():
  raw = localStorage['ringline.save.v1']
  1. JSON.parse → {sum, body} → hash32(body) === sum を確認
  2. JSON.parse(body) → migrate(data)（§9.4）→ validateSave(data)（型・値域・参照の整合）
  3. 1〜2 のどこかで失敗 → '.prev' で 1〜2 を試す → 成功なら「直前の状態に戻しました」を表示
  4. 両方失敗 → 壊れた raw を 'ringline.save.v1.broken' に退避（1件だけ）→「セーブが壊れていたため初期化します（殿堂は残ります）」
  5. schema が現行より新しい（新しい版で保存されたデータを古い版で開いた）→ 読み込まずに「新しい版のデータです」を表示し、何も上書きしない
```
- `validateSave` は依存ライブラリを使わない手書きの検査（`core/save/schema.js`）。検査の失敗は文字列の配列で返し、テストで網羅する（P3-D1「破損したセーブは安全に初期化され、殿堂は残る」）。

### 9.4 バージョンとマイグレーション（`core/save/migrate.js`）
| 番号 | 意味 | 上げる条件 |
|---|---|---|
| `SAVE_SCHEMA`（整数） | セーブの形 | フィールドの追加・削除・意味の変更。**上げたら必ず移行関数を足す** |
| `ENGINE_VERSION`（'1.0.0' 形式） | 試合エンジンの式・係数・乱数の引き方 | 同じ入力で結果が変わる変更。セーブには影響しない（進行中の試合の再開だけ影響。§4.6） |
| `APP_VERSION` | 配布物の版 | ビルドごと |
```js
/** MIGRATIONS[n] は schema n → n+1 の純粋関数 */
export const MIGRATIONS = { /* 1: (s) => ({...s, schema: 2, people: s.people ?? {} }) */ };
/** @returns {{ok:true, data:SaveData, from:number}|{ok:false, reason:'future'|'invalid'|'error', detail:string}} */
export function migrate(raw) {}
```
- Phase2・3 で増える項目（people・seen・ランキング・世代）は、Phase1 の時点で**型と空の既定値を置いておく**（`people:{}`、`seen:{events:[]}`）。追加のたびに移行関数を書き、`test/fixtures/saves/schema1_*.json`（各フェーズ完了時点の実セーブ）を読み込めることを回帰テストにする。
- 殿堂（HallData）も同じ方式（`MIGRATIONS_HALL`）。

### 9.5 オートセーブと試合中の追記
- §3.7 のとおり、受理したコマンドごとに保存。試合中の選択（`recordChoice`）も同じ経路で、`pending.log` に1件追記した save を書く（数 ms）。
- 試合の G 列そのものは保存しない（入力＋選択ログから再計算できるため）。保存するのは確定後の `FightLog`（64 点の縮小図など）だけ。

### 9.6 書き出し・読み込み（要件 C。`platform/exportImport.js`、純粋部分は `core/save/exportFormat.js`）
**書き出し**
```
[S19「データを書き出す」タップ①]
  1. save・hall・settings を読む。ImageStore の全レコードを読み、bytes を base64 にする（保存済みの JPEG をそのまま。再エンコードしない）
  2. buildExport() → ExportFile（checksum 付き）→ JSON 文字列 → new Blob([..], {type:'application/json'})
  3. File 'ringline_YYYYMMDD.json' を作って保持し、ボタンを「保存する」に変える（準備に数百 ms かかるため）
[「保存する」タップ②]  ← 新しいユーザー操作の中で実行する（共有・ダウンロードはユーザー操作の直後でないと失敗するため）
  iOS（または standalone 表示）かつ navigator.canShare?.({files:[file]}) → navigator.share({files:[file]})
      … 共有シートの「"ファイル"に保存」で保存できる。AbortError（取り消し）は何もしない
  それ以外（Android・PC、または共有が失敗）→ <a href=objectURL download="ringline_YYYYMMDD.json"> を click
  成功後: meta.lastExportAt を記録
```
- GDD §10.7 は「`<a download>` を先、共有を代替」としているが、**iOS では順序を逆にする**: ホーム画面に追加したスタンドアロン表示の iOS では、`<a download>` の Blob が「戻れない全画面プレビュー」になる・何も起きない等の不具合が報告されているため（§15 Q-11）。Android Chrome は Web Share で共有できるファイルの種類に JSON が含まれないため（`canShare` が false）、自動的に `<a download>` になる。
- Web Share は安全なコンテキスト（https）でのみ動く。開発用の LAN（http）では iOS で共有が使えないので `<a download>` を試す（開発時の制限。§10.4）。

**読み込み**
```
[S19「データを読み込む」] <input type="file" accept=".json,application/json,text/plain">（ボタンの click 内で開く）
  1. file.size ≤ 20MB を確認 → file.text()
  2. JSON.parse → parseExport(): format==='ringline-save'・version ≤ 対応版・checksum 一致を確認
  3. save と hall を migrate → validate。images は {mime:'image/jpeg', base64 として復号可能, 256×256 以下, 1枚 64KB 以下, 100枚以下} を確認し、
     実際に <img>.decode() でデコードできるかを全数確認（壊れた画像を混ぜない）
  4. 「現在のデータを上書きします」の確認ダイアログ（現在と読み込むデータの名前・戦績・画像枚数を並べて表示）
  5. 適用（取り消し可能な順序）:
     a. 現在の save・hall・settings・画像の id 一覧を退避（メモリ）
     b. 画像を ImageStore に put（hash を検証）→ 失敗したら書いた分を消して中止
     c. save・hall・settings を書く → 失敗したら a の退避から戻して中止
     d. 読み込んだデータに無い画像 id を削除
     e. 再起動（boot からやり直す）
  2〜3 で失敗 → 理由（「形式が違います」「新しい版のデータです」「ファイルが壊れています」）を出し、既存のデータは一切変えない
```
- P1-D1 の検査: 書き出し → 全削除 → 読み込みで、save・hall の JSON が一致、各画像の `hash`（バイト列の hash）が一致 → デコードした画素の hash も一致（同じバイト列なので必ず一致する）。
- iOS の file input に `accept=".json"` を付けると「ファイル」アプリで JSON が灰色になる端末がある、Android の一部ピッカーで JSON が出ない、という報告があるため `text/plain` を併記する。**実機スパイク S-4** で確認し、だめなら accept を外して中身で判定する。
- 読み込んだ文字列（名前など）は画面に `textContent` でしか出さない（不正なファイルによる HTML 注入を防ぐ。§13）。

---

## 10. ビルド・開発環境

### 10.1 package.json
```json
{
  "name": "ringline",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "build": "node tools/build.mjs",
    "build:dev": "node tools/build.mjs --dev",
    "dev": "node tools/dev.mjs",
    "serve": "node tools/serve.mjs",
    "test": "node --test --test-reporter=spec \"test/unit/**/*.test.js\"",
    "sim": "node tools/sim.mjs",
    "e2e": "node tools/build.mjs && playwright test",
    "e2e:mobile": "node tools/build.mjs && playwright test --project=iphone13-webkit --project=iphone13-webkit-tab --project=pixel7-chromium --project=pixel7-chromium-tab --project=small-chromium",
    "e2e:install": "playwright install webkit",
    "check": "node tools/check.mjs && tsc -p jsconfig.json",
    "verify": "npm run check && npm test && npm run e2e"
  },
  "devDependencies": {
    "esbuild": "（最新安定版を exact で固定）",
    "typescript": "（最新安定版を exact で固定。型検査だけに使い、出力はしない）",
    "@playwright/test": "1.58.2"
  }
}
```
- 実行時の依存（dependencies）は **0**。`package-lock.json` をコミットする。
- `@playwright/test` はグローバルの Playwright 1.58.2 と同じ版に固定する（ブラウザのキャッシュ `%LOCALAPPDATA%\ms-playwright` を共有するため）。WebKit は未導入なので、初回に `npm run e2e:install`（= `npx playwright install webkit`）。
- Windows の npm scripts は cmd.exe で動くため、glob はダブルクォートをエスケープして渡す（Node 22 の `--test` は glob を自分で展開する）。
- `jsconfig.json`: `{"compilerOptions":{"checkJs":true,"allowJs":true,"noEmit":true,"strict":true,"target":"ES2020","module":"ESNext","moduleResolution":"Bundler","lib":["ES2020","DOM","DOM.Iterable"],"types":[]},"include":["src","tools","test"]}`。core は `"lib":["ES2020"]` だけで通ることを `check.mjs` の別設定で確認する（DOM 型が core に混ざるのを防ぐ）。

### 10.2 ビルド（`tools/build.mjs`）
```js
import * as esbuild from 'esbuild';
const dev = process.argv.includes('--dev');
const js = await esbuild.build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', platform: 'browser',
  target: ['es2020', 'safari15', 'chrome100'],   // iOS 15 以降・Android Chrome 100 以降
  minify: !dev, sourcemap: dev ? 'inline' : false, legalComments: 'none', charset: 'utf8', write: false,
  define: { __DEV__: String(dev), __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_TIME__: JSON.stringify(now) },
});
const css = await esbuild.build({ entryPoints: ['src/styles/main.css'], bundle: true, minify: !dev, write: false,
  target: ['safari15', 'chrome100'] });
// 1. アイコン（tools/icon.mjs）: 180/192/512 の PNG と SVG を data URI に
// 2. マニフェスト JSON を data URI に（encodeURIComponent）
// 3. src/index.html の <!--HEAD--> <!--CSS--> <!--JS--> を置換
//    - JS 内の "</script" を "<\/script" に、"<!--" を "<\!--" に置換（HTML パーサの誤認識防止）
// 4. dist/index.html を書く。サイズを表示し、予算（警告 1.5MB／失敗 3MB）を超えたら失敗
// 5. 検査: http:// https:// を含む文字列が SVG の名前空間（http://www.w3.org/2000/svg 等）以外に無いこと
```
- `--dev` ビルドは、ライブリロード用の小さなスクリプト（`/__reload` の Server-Sent Events を購読して `location.reload()`）を差し込む。本番ビルドには入れない。
- `__DEV__` が false のとき、esbuild の定数畳み込みで dev 専用コード（deep freeze・追加検査）は消える。

### 10.3 file:// で動かすための注意
| 項目 | 対応 |
|---|---|
| `<script type="module">`・外部 `src` | 使わない。IIFE を1本インライン（file:// の外部モジュールは CORS で読めない） |
| `fetch`・XHR・外部の画像/フォント | 使わない（CSP でも禁止） |
| Service Worker | 使わない（file:// では動かない。GDD でも不使用） |
| Web Worker | Phase1 は使わない（予報は main スレッドで時間分割）。将来使うなら Blob URL から作る（file:// でも可） |
| localStorage | Chrome の file:// では全ローカルファイルで共有 → キーの接頭辞で分離 |
| IndexedDB | file:// で使えないブラウザがある → §7.7 の縮退。**スパイク S-1** で Chrome・Edge・Firefox・Safari(Mac) を確認 |
| 安全なコンテキスト | Chrome は file:// を安全なコンテキストとして扱う（Web Share・persist は端末次第で動く） |

### 10.4 開発用 LAN サーバー（要件 D。`tools/serve.mjs`）
```
npm run serve            → dist/ を 0.0.0.0:5173 で配信
npm run dev              → esbuild の watch ＋ serve ＋ ライブリロード（src を保存するとスマホの画面も再読み込み）
オプション: --port 5173 --host 0.0.0.0 --root dist --no-reload
```
- 実装: `node:http` だけ（依存なし）。MIME（.html/.js/.css/.json/.png/.svg）、`Cache-Control: no-store`、パスの正規化（root の外を読ませない）、`/__reload`（SSE、dev のみ）。
- 起動時の表示:
```
リングライン 開発サーバー
  PC:      http://localhost:5173/
  スマホ:  http://192.168.1.23:5173/   （同じ Wi-Fi に接続して開く）
           http://172.20.10.2:5173/
  ※ Windows のファイアウォールの確認が出たら「プライベート ネットワーク」を許可してください
```
  IP は `os.networkInterfaces()` の IPv4・非内部アドレスを全部出す（仮想アダプタも出るので、Wi-Fi のものを選ぶよう注記）。
- Windows の注意（手順書に書く）: ①Wi-Fi のネットワークプロファイルを「プライベート」にする ②初回の Node の通信許可ダイアログで許可（出なかった場合は管理者 PowerShell で `New-NetFirewallRule -DisplayName "ringline-dev" -Direction Inbound -Protocol TCP -LocalPort 5173 -Profile Private -Action Allow`）。
- **LAN の http は安全なコンテキストではない**: スマホから `http://192.168…` で開くと、Web Share・`storage.persist()`・Wake Lock・（ブラウザによっては）`navigator.audioSession` が使えない。これらは本番（https の静的ホスティング）で最終確認する。Android は `chrome://flags/#unsafely-treat-insecure-origin-as-secure` に開発用 URL を入れれば確認できる（手順書に記載）。iOS には同等の手段が無いので、公開前の確認項目に入れる。
- `0.0.0.0` で待ち受けるのは開発中だけ。信頼できる LAN でのみ使う（手順書に明記）。

---

## 11. テスト戦略

### 11.1 層ごとの方針
| 層 | 手段 | 主な対象 |
|---|---|---|
| ユニット（`npm test`） | `node:test`＋`node:assert/strict`。DOM 不要のものすべて | core・match・portrait の純粋部分・core/save・minigame 判定 |
| 統計（`npm run sim`） | Node で大量シミュ。目標値の表（GDD §13）と自動比較 | B-01〜B-21、P1-S1〜S3 |
| E2E（`npm run e2e`） | Playwright。**モバイルのエミュレーションが主、PC は副** | 画面遷移・レイアウト・タップ領域・保存・入出力・ライフサイクル・file:// |
| 実機（手動） | LAN サーバー（開発中）と本番 URL（公開前） | iOS/Android 固有の挙動（音・保存・ホーム画面・ピンチ・性能）。P1-M5、スパイク §14 |

### 11.2 ユニットテスト（`test/unit/`）
| ファイル | 内容 | 受け入れ |
|---|---|---|
| `rng.test.js` `hash.test.js` `math.test.js` | ゴールデン値の一致、`int` の範囲、`weighted` の分布、ASCII 以外の ID の拒否、`detExp` の精度（全域で相対 1e−13）と固定出力 | 決定性の土台 |
| `fight.determinism.test.js` | 1,000 シード × {選択なし, ランダムな選択ログ} で、2回実行・`replay` 経由・区間ごとの `advance` 経由のハッシュがすべて一致 | **P1-U1** |
| `fight.invariants.test.js` | 標準対戦(10,000, 50, R)×5R で、\|G\|=100 は決着 tick だけ・判定試合は全 tick で \|G\|<100・相打ち KO なし（I1・I3） | **P1-U2** |
| `fight.isolation.test.js` | 予報・答え合わせを 0/1/10 回計算した後の本番の結果ハッシュが一致。MatchInput が変更されていない（I5） | **P1-U3** |
| `data.tactics.test.js` | 5すくみの 10 組がちょうど一方の勝ち、各作戦 2勝2敗 | **P1-U4** |
| `data.choices.test.js` | 全 ChoiceDef の効果の key ⊂ `EFFECT_KEYS`、`G`・`M`・`hp` を含まない。イベントの EventEffect の op も同様（P2-U1 の土台） | **P1-U5** |
| `career.caps.test.js` | 10,000 人で合計 560±7、各値 55〜97 | **P1-U6** |
| `career.*.test.js` | GDD の式の手計算例（例: 普通型 31 歳は年 d=2.6 → SPD・STA −2.6、POW −1.04）、疲労の流れ、ケガ率（F80 で 6.3%）、計量失敗率、報酬、昇格、CD、潮時、あと約N戦 | 式の写し間違い防止 |
| `career.commands.test.js` | 全コマンド × 全 phase の受理／拒否表、quickPrep、commitFight がコアで再計算すること | 状態遷移 |
| `minigame.test.js` | 判定窓の境界、η の範囲 1.00〜1.30、スキップで 1.00、ηが成長を下げないこと | **P1-T2** |
| `timeline.test.js` | 判定試合で tick＋break の合計 = T(R)（R=4〜12）、カウント・選択が合計に入らないこと | **P1-T1**（計算部分） |
| `runner.test.js` | 選択の記録→適用→続きの計算、×2 自動選択・時間切れ・スキップのログ、`replay` で途中から再開した続きが通しと一致 | 再開・スキップ |
| `portrait.test.js` | 同じパーツ → 同じ SVG（プリセット16のゴールデン hash）、パーツ値の値域、同じシード → 同じ NPC の顔、組み合わせ数 ≥ 数千 | **P1-D3**（生成部分） |
| `save.test.js` | migrate（各版のフィクスチャ）・validate（壊したデータ50種）・チェックサム・控えからの復旧・未来の版の拒否 | P3-D1 の土台 |
| `export.test.js` | フェイクの kv・ImageStore で 書き出し → 全削除 → 読み込み の一致、壊れたファイルで既存データ不変 | **P1-D1**（論理部分） |
- 乱数のゴールデン値・プリセットの SVG hash・試合の fixture のハッシュは、意図して変えるとき（`ENGINE_VERSION` を上げるとき）だけ `npm test -- --update-golden` 相当のスクリプト（`tools/golden.mjs`）で更新し、差分を dev_log に書く。

### 11.3 バランスシミュ CLI（`tools/sim.mjs`）
```
node tools/sim.mjs <command> [options]

commands
  fights    標準対戦セット(N, v, R)                    --n 2000 --v 50 --R 4,6,8,10,12
  diff      能力差セット(N, Δ)                          --n 2000 --delta 0,5,10
  styles    スタイル総当たり（B-09）                    --n 1200 --v 55
  tactics   作戦（B-10a/b/c）                            --mode vsN|context|rfix --n 3000
  info      情報の価値（B-11）                          --n 5000
  calib     予想勝率の較正（B-12）                      --n 10000
  stamina   スタミナ（B-13/B-14）                       --n 2000
  careers   キャリア（B-15〜B-21、P1-S2/S3）             --bot good|random --n 1000 --phase 1
  accept    フェーズの受け入れ判定を一括で              --phase 1        （P1-S1〜S3 に必要なものを全部回す）
  bench     速度（1試合・予報200本・答え合わせ500本）
  one       1試合の詳細（攻撃者の再現用）              --seed 1234 --R 10 --a <json> --b <json> --log <json>
options
  --seed-base 1000 --seed-step 7919   GDD §12.1 の i 番目のシード = base + step·i
  --workers <n>                       worker_threads で並列（結果は n に依存しない。集計は i の順）
  --json <path>  --md <path>          結果の書き出し（md は docs/test_reports/ に置く想定）
  --quiet
```
- 出力（JSON）:
```json
{
  "meta": {"command": "accept", "phase": 1, "engine": "1.0.0", "app": "0.1.0", "node": "22.x", "date": "2026-11-07T12:00:00Z", "args": {}},
  "metrics": [
    {"id": "B-01", "label": "KO/TKO率", "set": "standard(2000,50,4)", "value": 0.212, "target": [0.15, 0.30], "pass": true},
    {"id": "P1-S2", "label": "試合数", "set": "careers(good,1000,P1)", "value": {"p10": 15, "median": 17, "p90": 20, "max": 24},
     "target": {"p10": [15, null], "median": [16, 19], "p90": [null, 22], "max": [null, 25]}, "pass": true}
  ],
  "summary": {"pass": 41, "fail": 1}
}
```
- 標準出力には同じ内容を表で出す（ID・指標・値・目標・合否）。終了コード: 0 = 全合格、1 = 不合格あり（`accept` のとき）、2 = 引数の誤り。
- 目標値は `tools/sim/targets.js` に GDD §13 を写した1か所だけに置く（変更は decision_log 経由。GDD の注記どおり「目標は変えず係数を直す」）。
- 指標の定義（B-03 のリード交代、B-04 の逆転、B-07 のずれ等）は FightResult のフィールドとして core が計算する（シミュと画面で定義が食い違わないように）。
- `careers` の bot は GDD §12.1 の決定的なルールを `core/career/bots.js` で実装し、`reduce` に Command を流して進める（画面と同じ経路）。試合は `simulateFight`（選択はセコンド方針）。時間モデルは `timeModel.js`。

### 11.4 E2E（Playwright。`playwright.config.mjs`）
**プロジェクト（端末の組み合わせ）**
| プロジェクト | 端末エミュレーション | ブラウザ | 位置づけ |
|---|---|---|---|
| `iphone13-webkit` | `devices['iPhone 13']`（タッチ・isMobile・DPR3）、viewport **390×844**（ホーム画面から起動した高さ） | webkit | 主 |
| `iphone13-webkit-tab` | 同上、viewport **390×664**（Safari のツールバー表示。Playwright の既定値） | webkit | 主 |
| `pixel7-chromium` | `devices['Pixel 7']`、viewport 412×915 | chromium | 主 |
| `pixel7-chromium-tab` | 同上、viewport 412×839（Chrome のツールバー表示） | chromium | 主 |
| `small-chromium` | 360×640、`isMobile:true`、`hasTouch:true`、DPR 2 | chromium | 主（低い画面・compact） |
| `desktop-chromium` | 1366×768、マウス | chromium | 副（PC 横長） |
| `desktop-webkit` | 1366×768 | webkit | 副（任意） |
| `file-chromium` | 1366×768、`file:///…/dist/index.html` を直接開く | chromium | P1-E2 |
- http のプロジェクトは `webServer: { command: 'node tools/serve.mjs --port 4173 --root dist --no-reload', port: 4173 }` で配信。URL に `?debug=1` を付けて `__game.debug` を有効にする。
- 全テスト共通のフック: `page.on('console')` で error を集め 0 件を確認、`page.on('request')` で `http:`/`https:` の要求（配信元の dist/index.html 自体を除く）が 0 件を確認、`page.on('pageerror')` で例外 0 件。
- 操作は原則 `page.tap()`（hasTouch のプロジェクト）。待ち時間は `__game.debug.time.fastForward()` で短縮（実時間を待たない）。

**シナリオ**
| ID | 内容 | 受け入れ |
|---|---|---|
| E2E-01 | 作成（プリセット選択・名前は「おまかせ名」）→ 3 試合（1 試合目は ×1 で選択肢に答える、2 試合目は ×2、3 試合目はスキップ）→ デバッグの強制引退 → 引退まとめ → タイトル | **P1-E1** |
| E2E-02 | file:// で作成 → 1 試合 → 結果。外部要求 0 | **P1-E2** |
| E2E-03 | 全シーンを `__game.debug.goto(scene, fixture)` で巡回し、`document.scrollingElement.scrollWidth ≤ clientWidth`（各スクロール領域も） | **P1-M1** |
| E2E-04 | 全シーンで `__game.hitRegions()` の全要素が 44×44 以上（DOM は `getBoundingClientRect`、Canvas は登録済みヒット領域）。隣接 8px も確認 | **P1-M2** |
| E2E-05 | 試合画面の領域の bounding box が header→ring→graph→panels→speed の順に上から重ならない。1366 では左右パネル＋中央グラフ | **P1-M3** |
| E2E-06 | 試合中・選択肢表示中に `visibilityState='hidden'`＋`visibilitychange` を発火 → 一時停止・タイマー停止 → visible に戻しても一時停止のまま | **P1-M4** |
| E2E-07 | 書き出し（`page.waitForEvent('download')`）→ `__game.debug.storage.clearAll()` → 読み込み（`setInputFiles`）→ save・hall の一致、画像の `imageHash` 一致。壊れた JSON（切り詰め・checksum 不一致・未来の版）で既存データが不変 | **P1-D1** |
| E2E-08 | 4000×3000 の JPEG（テスト中にブラウザの Canvas で生成して `setInputFiles` に渡す）を取り込み → 保存が 256×256・50KB 以下 →「標準絵に戻す」で元のパーツの SVG hash に戻る。外部要求 0 | **P1-D2** |
| E2E-09 | 同じ NPC がオファー・試合・年表・再戦で同じパーツ値・同じ SVG hash | **P1-D3** |
| E2E-10 | 試合の途中（選択の後）で再読み込み → 最後の選択の直後から一時停止で再開、選択ログ不変、結果のハッシュが通しで見た場合と一致 | 中断再開 |
| E2E-11 | Chromium で CDP の `Emulation.setCPUThrottlingRate(4)` をかけ、×1 の試合を 20 秒（実時間）再生 → `__game.debug.fps().avg ≥ 45`。30 分相当の早送りで AudioNode・DOM ノード数が増え続けない | **P1-P1** の代替指標・長時間 |
| E2E-12 | 横向き 844×390（タッチ）で「縦向きでどうぞ」が出て、閉じると縮小表示 | §10.1 向き |
| E2E-13 | Android の戻る（`page.goBack()`）でシーンが1つ戻る。試合中は一時停止になる | 戻る操作 |
| E2E-14 | ×1 の判定試合を手動時計で再生し、停止を除く表示時間が T(R)±2 秒 | **P1-T1** |
- Windows の WebKit は iOS Safari そのものではない（I-019）。E2E の WebKit 合格は「WebKit エンジンでエラーなく動く」ことを意味し、iOS 固有の挙動（音の解除・消音スイッチ・ホーム画面・ITP・ピンチ）は §14 のスパイクと P1-M5 の実機チェックリストで判定する。

### 11.5 `window.__game`（`app/debug.js`）
```js
window.__game = {
  version: { app, engine, schema },
  ready,                       // Promise<void>: 起動完了
  scene(),                     // 現在のシーン ID（'title' 'match' …）
  state(),                     // {save, settings, ui} のディープコピー（読み取り専用）
  match(),                     // null | {status, t, r, G, speed, paused, pauseReasons, prompt, result}  ※再生位置までの情報だけ
  layout(),                    // {mode, regions:{header, ring, graph, panels, speed}: DOMRect}（P1-M3）
  hitRegions(),                // {source:'dom'|'canvas', id, x, y, w, h}[]（P1-M2）
  errors(),                    // 捕捉したエラー（最新100件）
  // ↓ URL に ?debug=1 があるとき、または dev ビルドのときだけ
  debug: {
    newCareer({seed, preset, style, name}), dispatch(cmd), goto(sceneId, fixtureName?),
    time: { fastForward(sec), setScale(k) },
    speed(1|2), pause(), resume(), choose(index), skip(), forceRetire(), advanceCycles(n, bot),
    setStat(key, value), fps(), bench(), audio: { state() },
    storage: { mode(), usage(), clearAll() }, imageHash(id),
    peekBuffer(), hashMatch(),
  },
};
```
- 本番ビルドにも含める（ファイル1枚の配布で、別ビルドを作らないため）。`debug` は `?debug=1` のときだけ生える。チートの防止は目的にしない（1人用ゲーム）。

### 11.6 受け入れ基準と検証手段の対応（Phase1）
| ID | 手段 |
|---|---|
| P1-U1〜U6 | ユニット（§11.2） |
| P1-S1〜S3 | `npm run sim -- accept --phase 1` |
| P1-E1・E2 | E2E-01・E2E-02 |
| P1-M1〜M4 | E2E-03〜E2E-06 |
| P1-M5 | 実機チェックリスト（§14 の項目＋1キャリア完走・音・ホーム画面起動） |
| P1-D1〜D3 | E2E-07〜E2E-09＋ユニット |
| P1-P1 | 実機計測（`__game.debug.fps()`・`bench()` を設定画面の「端末診断」に表示）＋E2E-11 |
| P1-T1 | ユニット（timeline）＋E2E-14 |
| P1-T2 | ユニット（minigame・成長） |
| P1-T3 | テストプレイヤー（人）。計測を助けるため、`career.flags` にキャリアの実プレイ時間（試合中・試合外）を記録し、引退まとめに表示する |

---

## 12. Phase1 の作業分割（複数の開発エージェントで並行実装）

### 12.1 依存関係と凍結点
```
T1 基盤 ─F1─┬──────────▶ T2 試合コア ─F2(着手直後にスタブ)─┬─▶ T5 試合画面 ─┐
            ├──────────▶ T3 キャリアコア＋セーブ形式 ─F3─────┼─▶ T8 キャリア画面＋統合E2E ─┤
            ├──────────▶ T4 アプリ殻・保存・入出力 ─F4(初日にAPI)┼─▶ T5 / T6(エディタ) / T7 / T8 ─┤
            ├─▶ T6 肖像（生成器から着手）─F5(初日)──────────┘                              │
            └─▶ T7 サウンド（engine から着手）                                               ▼
                                    T2 完了 → G1（試合シム）      全完了 → P1-7（バランス・QA・テストプレイ）→ G2
```
| 凍結点 | 時期 | 凍結するもの | 変更の手続き |
|---|---|---|---|
| F1 | T1 完了時 | `core/types.js`（§2）、rng・hash・seeds の定義と API、`config/` のファイル分け、ディレクトリ構成、§13 の規約 | テックリードの承認＋本書の更新＋dev_log |
| F2 | T2 着手直後（API とスタブ＋fixtures） | §3.3・§3.4 の関数シグネチャ、MatchEvent・TickFrame・FightResult の形、`test/fixtures/match_*.json` | 同上。形の変更は T5 の担当に通知 |
| F3 | T3 の前半 | Command・CoreEvent・SaveData の形、§3.5 の読み取り関数 | 同上。SaveData の変更は以後マイグレーション必須 |
| F4 | T4 の初日 | SceneDef/SceneCtx、store の API、`ui/components` の関数名と引数、`tokens.css` の変数名 | 同上 |
| F5 | T6 の初日 | Portrait・PortraitParts、`portraitImg(character, size)` | 同上 |
- 共有ファイルの扱い: `core/types.js` は F1 以降テックリードだけが編集。`config/*.js` はファイルごとに持ち主を決める（fight.js = T2、career.js = T3、timing.js = T5、ui.js = T4、audio.js = T7、storage.js = T4、portrait.js = T6）。`data/*` の文言は GD の納品物で、開発者は仮データで進める。

### 12.2 タスク
| タスク | 範囲 | 完了条件 |
|---|---|---|
| **T1 基盤・決定性の土台**（PMO: P1-1） | package.json・jsconfig・playwright.config、`tools/` の build・dev・serve・check・icon、`src/index.html`・`main.js`・`app/boot.js`（骨格）、`config/` の雛形、`core/types.js`・rng・hash・seeds・math、`platform/` の env・viewport・kv・lifecycle・images（プローブ）、`app/debug.js`（version・ready・scene・errors）、`styles/base.css`、スパイク用のデバッグ画面 | `npm run build` で `dist/index.html` 1 枚ができ、file:// と LAN のスマホで起動画面がセーフエリア内に出る／`npm test`・`npm run check` がグリーン／rng・hash のゴールデン値を固定／E2E スモーク（起動・横スクロールなし・外部要求0・コンソールエラー0）が iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium で通る／スパイク S-1〜S-8 のうち PC で確認できるものの結果と、実機確認の手順書を `docs/test_reports/spike_P1-1.md` に記録 |
| **T2 試合コア**（P1-2） | `core/fight/*`、`data/styles・tactics・choices・traits`、予報・答え合わせの反復子、`hashMatch`、`tools/sim` の fights・diff・styles・tactics・info・calib・stamina・bench・one | P1-U1〜U5 合格／B-01〜B-14 が sim で計測・出力される（範囲外でも可。係数調整は P1-7）／bench で予報 200 本の所要を報告／乱数の引き順を `tick.js` に明記／G1 の対象として提出 |
| **T3 キャリアコア＋セーブ形式**（P1-6 前半） | `core/career/*`、`core/save/*`、`data/menus・classes・names・blocklist`（仮データ可）、`tools/sim` の careers・accept | P1-U6・P1-T2 合格／P1-S2・S3・B-15〜B-21 が計測される／`reduce` の受理・拒否表のテスト／migrate・validate のテスト／bot で 1,000 キャリアが例外なく完走 |
| **T4 アプリ殻・保存・入出力・共通部品**（P1-6 後半） | `app/*`、`platform/` の saveStore・exportImport・files・perf・wakeLock・haptics・images、`ui/dom・hit・components`、`styles/tokens・layout・components`、シーン title・home・settings・records・rotate | P1-D1 合格（E2E-07）／E2E-03・04 の巡回の仕組みが動く／破損セーブの復旧（ユニット＋E2E）／戻る操作（E2E-13）／保存できない環境の表示 |
| **T5 試合画面**（P1-4） | `match/*`、`ui/canvas/surface・graph・boxers・poses・effects`、`ui/match/*`、シーン entrance（予報）・match・result（答え合わせ） | P1-T1（ユニット＋E2E-14）、P1-M3・M4（E2E-05・06）、中断再開（E2E-10）、×2 の自動選択・時間切れ・スキップの E2E、E2E-11（CPU 4 倍低速化で平均 45fps 以上） |
| **T6 肖像システム**（P1-5） | `portrait/*`、`ui/components/portraitImg`、シーン portraitEditor、`ui/crop/cropper`、`platform/imagePipeline`、プリセット16（絵柄は UI 担当と協働） | P1-D2（E2E-08）、P1-D3（ユニット）、プリセットのゴールデン値・組み合わせ数の検査、エディタの全操作が 44px 以上、実機で 4000×3000 の取り込みが 2 秒以内、絵柄の見本をユーザー確認に出せる（I-005） |
| **T7 サウンドとミニゲーム** | `audio/*`、シーン minigame、全シーンと director への効果音・BGM の配線 | 解除前の再生要求が例外にならない／最初のタップ後に `audio.state==='running'`（E2E）／一時停止・×2・スキップ・非表示で BGM と歓声が正しく止まる・変わる／ミット・タップの判定ユニット／30 分相当で AudioNode が増え続けない／実機で iOS・Android とも鳴る |
| **T8 キャリア画面と統合 E2E** | シーン create（S20 埋め込み）・offer・camp・prefight・history・statDetail・retire、段階解放、§11.4 の全シナリオの実装と全プロジェクトでの実行 | P1-E1・E2・M1・M2 が全プロジェクトでグリーン／クイック進行で必須タップ3〜4回／debug 早送りで1キャリア完走／コンソールエラー0 |
- 開発以外の並行作業: GD（実況120行・名前・異名・説明カード・ブロックリストを `src/data/*_ja.js` の形式で納品）、UI（`tokens.css`・`poses.js` の角度値・肖像パーツの絵柄・`songs.js`）、バランス担当（P1-7 で `config/fight.js`・`config/career.js` の係数だけを調整）。
- 各タスクの担当は自分の範囲外のファイルを大きく変えない。範囲外の修正が必要なら、その持ち主のタスクに依頼するか、テックリードに提案する（CLAUDE.md のロール規定）。

---

## 13. コーディング規約
| # | 規約 |
|---|---|
| 1 | すべての `.js` の先頭に `// @ts-check`。export するものには JSDoc（引数・戻り値・意味）。型は `core/types.js` の typedef を `@typedef {import('../core/types.js').Boxer} Boxer` で参照する |
| 2 | ES Modules。import の拡張子 `.js` を省略しない（Node でそのまま動かすため）。**named export のみ**（default export 禁止） |
| 3 | `core`・`match`・`portrait`（render.js 以外）は DOM と時刻と `Math.random` を使わない。乱数は**必ず `rng` 引数（Rng）経由**で受け取る。モジュールの最上位に乱数や可変の状態を置かない |
| 4 | 決定性の演算規則（§3.2）。超越関数・`**` 禁止、`core/math.js` を使う。合計の順序は `STAT_KEYS` の順 |
| 5 | **純粋関数**を基本とし、入力を書き換えない（新しいオブジェクトを返す）。例外は `core/fight` の MatchState（§3.2）だけ。dev ビルドではストアの状態と MatchInput を deep freeze して違反を検出 |
| 6 | **マジックナンバーは `src/config/` に集約**し、GDD の節番号をコメントに書く（例 `JAB_BASE_HIT: 0.45, // §3.4`）。コード中に書いてよい数値は 0・1・−1・2（半分）・100（百分率）と配列の添字だけ。表は `src/data/` |
| 7 | 文言は `src/data/*_ja.js` に置き、コードに日本語の表示文字列を書かない（デバッグ表示を除く）。コメント・ドキュメントは日本語、識別子は英語 |
| 8 | DOM は `ui/dom.js` の `h()`・`textContent` で組む。**`innerHTML`・`insertAdjacentHTML`・`outerHTML` に動的な文字列を入れない**（読み込んだセーブの名前などによる注入防止）。インラインのイベント属性も使わない（CSP） |
| 9 | 保存・ファイル・画像・音声の API は `platform/`・`audio/` の包みだけから呼ぶ。直接 `localStorage`・`indexedDB` を触らない。すべて try/catch し、失敗は結果オブジェクト（`{ok:false, reason}`）で返す |
| 10 | イベントリスナーはシーンの `unmount` で必ず外す（`ui/dom.js` の `on()` が解除関数を返す）。タイマーも同様 |
| 11 | rAF の中で配列・オブジェクトを毎フレーム作らない。Canvas の `shadowBlur`・`filter` は使わない（低スペック端末で重い） |
| 12 | 名前: 関数・変数は camelCase、型（typedef）は PascalCase、定数は UPPER_SNAKE、ファイルは camelCase.js、シーン ID は小文字 |
| 13 | 書式: 2 スペース、セミコロンあり、シングルクォート、1 行 120 字以内（`.editorconfig`）。フォーマッタの依存は入れない |
| 14 | テスト: 新しい純粋関数にはユニットテストを付ける。GDD の式は「手計算した具体例」をテストにする。バグを直すときは再現テストを先に書く |
| 15 | `npm run check` が検査するもの: 層の依存方向（§1.1）、core 等での禁止 API（`Math.random`・`Date.now`・`document`・`window`・超越関数・`**`）、default export、`innerHTML` への代入、dist 内の外部 URL、dist のサイズ予算、型検査（tsc） |

---

## 14. P1-1 で行うスパイク（推測で断定せず、実機・実ブラウザで確かめる項目）
| ID | 確かめること | 環境 | 決めること（結果が悪い場合の代替） |
|---|---|---|---|
| S-1 | IndexedDB が開けるか・初回 open が返らないことがあるか・100 枚（約 5MB）保存できるか | iOS Safari（タブ／ホーム画面／プライベート）、Android Chrome、PC の Chrome・Edge・Firefox の https と file:// | §7.7 のプローブのタイムアウト値。使えない環境では `ls`→`mem` |
| S-2 | localStorage の実効上限（文字数）と超過時の例外 | 同上 | §7.8 の 250 万文字の予算の妥当性 |
| S-3 | data URI のマニフェストを Android Chrome が受け付けるか、data URI の apple-touch-icon を iOS が使うか、standalone で起動するか、`black-translucent` とセーフエリア | iPhone・Android 実機（https が必要なので、本番相当の静的ホスティングに一時的に置く必要がある → 公開の判断と関わるため PM に相談） | 代替: Android はショートカット追加のみ、iOS は画面のスクリーンショットのアイコンを許容 |
| S-4 | `<input accept=".json,application/json,text/plain">` で JSON が選べるか、iOS standalone での `navigator.share({files})` と `<a download>`、Android の download | 実機 | accept を外す、共有と download の順序 |
| S-5 | HEIC の扱い（iOS の変換、Android）、縦撮り写真の EXIF 回転、4800 万画素の写真で落ちないか、256×256 JPEG のサイズ | 実機 | デコード経路（`<img>` か `createImageBitmap`）、作業 Canvas の長辺 |
| S-6 | 音の解除、消音スイッチ、`navigator.audioSession.type='playback'`、着信後（interrupted）の復帰、Bluetooth イヤホンの遅れ | iPhone・Android 実機 | §8.2・§8.4 の手順、ミット・タップの補正の既定値 |
| S-7 | 中位 Android（2022 年発売）での試合画面の fps、予報 200 本の時間、DPR3 端末の Canvas の負荷 | 実機（LAN） | 演出モードの閾値、DPR 上限、予報の本数 |
| S-8 | iOS Safari のツールバーの出入り・ソフトキーボード表示（名前入力）での `--app-h`、bfcache 復帰 | 実機 | §5.6 のレイアウトの調整 |
- 実機の確認はユーザーに依頼する場合がある（I-019）。手順書（LAN の URL の開き方・確認項目・`__game.debug` の値の読み方）を T1 で用意する。設定画面に「端末診断」（保存方式・容量・fps・予報時間・音声の状態を表示）を置き、実機確認を数値で報告できるようにする。

---

## 15. GDD への疑問点・提案（PM の判断待ち。本書では暫定の扱いで設計した）
| ID | 区分 | 内容 | 暫定の扱い |
|---|---|---|---|
| Q-01 | **欠落（T2 の係数調整を止める）** | ラウンド間の回復量（HP・ST）の式が無い。§2.1（STA の「R間回復」、HRT の「R間HP回復」）・§3.2・§3.8・I2 で参照されているが、値が定義されていない。B-01・B-05・B-13 などに直接効く | `config/fight.js` に `BREAK_HP(hrt)`・`BREAK_ST(sta)` の枠だけ置き、GD が式を決めるまで仮の値で実装する。付録B の試作で使った式があれば、それを正とする |
| Q-02 | 確認 | 試合開始時の HP・ST は満タン、M=0、G=0 でよいか | そのとおりに実装 |
| Q-03 | 欠落 | 「ボディ」の打撃（`hits[].body`）が何で決まるか不明（ボディ攻め作戦の打撃だけか、打撃ごとの確率か）。ST の減り（ボディ係数）、効果音、答え合わせの被弾内訳、弱点「腹が弱い」に影響 | 攻撃側の作戦が B のときの打撃をすべて body とし、それ以外は body=false |
| Q-04 | 欠落 | ダウンのカウント・TKO の沈み込み・決着後の余韻が ×2 で縮むか（時間モデルは ×1 の 2.5 秒だけ） | 縮む（×2 で半分）。選択肢の待ちは実時間 |
| Q-05 | 欠落 | 1tick に両者が打つときのヒットフレーム（GDD は「60%」の1点） | 先手 40%・後手 60%。G の点は 60% で追加（線の動きと最後の打撃が同じフレーム） |
| Q-06 | 欠落 | 持ち越しの選択肢と勝負どころが同じラウンド開始に重なったとき | 持ち越しを優先し、提示済みになるので勝負どころは出さない |
| Q-07 | 変更提案 | 肖像のキャッシュ（§10b.6）: DOM 表示は SVG の `<img>`（ベクター）にし、ImageBitmap の LRU64 は Canvas に描く用途だけにする | §7.5 のとおり |
| Q-08 | 追加 | 派生シードの用途を追加: `tactic`（相手AIの作戦）・`scout`（表示幅の中心ずれ）・`cap`（才能上限の振り直し）・`name`（名前）・`weigh`（計量失敗）。`fx` の ID に slot（0=カウント、1=実況）を追加 | §3.1 のとおり |
| Q-09 | 改善提案 | 答え合わせ（§5.7）の乱数を、変形ごとに別の種ではなく**共通乱数**（同じ k なら同じ種）にすると、変形間の差の誤差が大きく減り、「誤差の範囲」の判定がより正確になる | GDD どおり（別の種）で実装し、設定値1つで切り替えられるようにする |
| Q-10 | 変更提案 | localStorage 縮退時の画像の上限「2MB」は、セーブ＋控え＋殿堂と合わせると localStorage の安全な予算（250 万文字）を超えうる | 100 万文字（約 18〜30 枚）に縮める（§7.8） |
| Q-11 | 変更提案 | 書き出し（§10.7）は「2 段階タップ（準備→保存）」とし、iOS では Web Share を先、`<a download>` を代替にする（GDD と逆順） | §9.6 のとおり |
| Q-12 | 確認 | 試合画面の基準 390×844 はホーム画面から起動した場合の高さ。Safari のタブ表示では約 390×660〜750 になり、多くの場面で compact 配置（残り <600px）になる | 04 で compact 配置を主要な配置として扱うよう依頼。E2E は両方の高さで検査 |
| Q-13 | 欠落 | 入場演出（タップで飛ばせる）が予報の計算より先に終わった場合 | 試合を始め、予報帯は計算が終わった時点でグラフに現れる |
| Q-14 | 確認 | P1-E1 の WebKit は Windows の Playwright WebKit で、iOS Safari そのものではない（I-019） | E2E の WebKit 合格は「エンジンとしてエラー無し」、iOS 固有の挙動は実機チェックリストで判定する、と読む |
| Q-15 | 報告 | §2.7 の typedef の `@property {string} name, nickname` 形式は JSDoc として無効 | §2.2 で1プロパティ1行に修正 |
| Q-16 | 技術ベースラインへの追加（PM の判断・decision_log 記録が必要） | CLAUDE.md の devDependency は esbuild のみだが、JSDoc の型検査のために `typescript`（出力はしない、`tsc --noEmit` だけ）と、E2E のために `@playwright/test@1.58.2` を devDependency に加える。実行時の依存は 0 のまま | 承認を前提に §10.1 に記載 |
| Q-17 | PM 相談 | スパイク S-3（ホーム画面追加: data URI のマニフェスト・アイコン、standalone 起動）と Web Share・`storage.persist()` の実機確認は https が必要で、LAN の http では確かめられない。一時的な https の置き場所が要り、公開の判断（I-009・push 禁止）と関わる | P1-1 では PC と LAN で確かめられる範囲だけ行い、https が要る項目は PM の判断を待つ |

---

## 16. 主なリスク
| リスク | 影響 | 対策 |
|---|---|---|
| 劇画風の標準絵の品質（I-005） | ユーザーの満足度 | T6 の初期に見本を作りユーザー確認。パーツは差し替え可能なデータ |
| iOS 固有の挙動（音・保存・ホーム画面）を Windows で再現できない（I-019） | 実機で初めて見つかる不具合 | スパイク S-1〜S-8 を P1-1 で前倒し。端末診断画面で数値報告 |
| 決定性の破れ（JS エンジン差・乱数の引き順の変更） | 再開・シード共有の不一致、ゴールデン値の崩れ | §3.2 の演算規則を check で機械検査。ENGINE_VERSION とゴールデン値の運用 |
| 試合画面の性能（低スペック Android） | P1-P1 不合格 | 差分描画・DPR 上限・演出モードの自動切替。E2E-11 で CPU 低速化して継続監視 |
| 単一 HTML の肥大（実況・名前・パーツ・イベント文） | 初回読み込みの遅さ | サイズ予算（警告 1.5MB）をビルドで検査。Phase2 のイベント文も文字列のみなので数百 KB の見込み |
| 2 タブ同時プレイ・別端末との上書き | セーブの巻き戻り | `storage` イベントで検出して再読み込み。書き出し・読み込みは上書き確認つき |
