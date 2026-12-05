# 03 技術設計書『リングライン』

- バージョン: **v1.2** / 最終更新: 2026-12-04（P1-A のタスク分割。変更履歴の最終行）
- 作成: テックリード（`tech-lead`）。v1.1 は企画ワークフローの改訂が利用上限で途中終了し、版の表記だけが変わった（D-053）。**v1.2 はテックリードが P0-10 で改訂した版**で、G0 はこの版を攻撃する。
- 入力: `docs/00_requirements.md`（最優先。「前提確認 P0-8a」を含む）、`docs/02_game_design.md` v1.2（GDD。企画オーナーの回答案 `docs/pm/lead_designer_drafts.md` を反映済み）、`docs/04_ui_visual_design.md`、`docs/07_phase_plan.md` v1.0、`docs/tech/guidelines.md`（技術指針）、ADR-0001〜0014、`docs/06_test_strategy.md`、decision_log（D-001〜D-054、T-001〜T-006）、批評（`docs/pm/archive/wf_556a2aa7-131/critic_*.md`）
- 位置づけ: 実装者（開発者・QA・バランス担当）が守る**モジュール境界・インターフェース・データ形式・テストの道具立て**の正。
  - ゲームの数値・式・体験は GDD が正（v1.2 で入る企画オーナーの回答を含む）。本書は「どこに置き、どう計算し、どう検証するか」を決める。
  - **非機能の予算・互換の下限・セキュリティの規則・ユニットテストの充足基準・コードレビューの基準・npm scripts の中身は `docs/tech/guidelines.md` が正**で、本書は参照するだけにする（数値を二重に書かない）。判断の理由は ADR。
  - テストの合否の基準（何をどこまで確かめれば合格か）は 06 が正。本書はテストの道具・ファイル・フックを決める。
  - GDD の欠落と食い違いは §15 に列挙する（v1.2 では、企画オーナーの回答案で決まったものを「決定」として本文に入れた）。
- 並行文書: `04_ui_visual_design.md` とは §6.6 の「契約」で分担する。見た目（配色・線の太さ・パーツの絵柄・アニメの振付）は 04、モジュールと API と計測可能な制約は 03。03 と 04 が食い違うときの裁定は、体験・UI の意図は企画オーナー、技術はテックリード（D-026）。

---

## 0. 設計の要約（重要判断）

| # | 判断 | 理由（詳細の節） |
|---|---|---|
| 1 | **層は 5 つ**: `core`（ルール・決定的・Node 実行可）／`match`・`portrait` の純粋部分（表示用ロジック・DOM 非依存）／`app`（ストア・シーン・ループ）／`platform`（ブラウザ API の薄い包み）／`ui`・`audio`（DOM・Canvas・WebAudio）。依存は上から下への一方向だけ | テスト容易性とバランス検証（§1） |
| 2 | **試合は「1tick 逐次の状態機械」＋「選択点までの先行計算バッファ」**。コアは選択肢の提示で必ず止まり、UI は計算済みのイベント列を時刻で再生する | 選択肢＝試合途中の入力、予報・答え合わせ・スキップ・中断再開をすべて同じエンジンで満たせる唯一の形（§4） |
| 3 | **結果の確定はリデューサがコアで再計算する**（UI が持つ結果を信じない）。入力は「入場時の MatchInput＋選択ログ」だけ | 再開・不正操作・UI バグで結果がずれない（§3.5, §4.6） |
| 4 | **決定性**: mulberry32＋hash32（FNV-1a×2＋fmix32、§3.1 で厳密定義）。コア内では `Math.exp/log/pow/sin` 等の超越関数を禁止し、`core/math.js` の決定的実装だけを使う。`hash32` は乱数の種の派生専用で、任意の文字列のチェックサムは `checksum32` | V8（Chrome/Android）と JavaScriptCore（iOS）でビット一致させるため（§3.2、ADR-0003） |
| 5 | **保存**: セーブ・殿堂・設定は localStorage（`checksum32`＋1世代前の控え）、画像は IndexedDB に **ArrayBuffer** で保存。起動時にプローブし、使えなければ localStorage→メモリの順に縮退。**読み込むデータは許可リスト方式で検証し、検証済みの値で組み立て直す** | D-013、ADR-0004・0009。Safari の Blob 保存の不具合を避け、file:// でも動かす（§7.7, §9） |
| 6 | **ユーザー画像**: 先頭のバイトで形式を判定し、ヘッダーから寸法を読んで上限を確かめてから `<img>` でデコード（EXIF 回転をブラウザに任せる）→長辺 2048 の作業 Canvas→トリミング→256×256→**JPEG のみ**（品質 0.85→0.75→0.65 で 48KB 以下になるまで）。元のバイト列は保存しない | iOS の巨大画像のメモリ・WebP エンコード非対応・位置情報の漏れを避ける（§7.6、ADR-0009） |
| 7 | **単一 HTML**: esbuild で IIFE バンドル→Node スクリプトで CSS・JS・アイコン・マニフェストをインライン化。**CSP メタで外部通信を物理的に禁止し、スクリプトはビルドで計算した SHA-256 だけを許す** | 「外部送信なし」をテストだけでなく仕組みで保証（§10、ADR-0001・0006） |
| 8 | **時計を注入可能にする**（`TimeSource`）。E2E と P1-T1 は実時間を待たずに早送りで検証する | 1試合 60〜120 秒を待つ E2E は遅く不安定（§5.3, §11） |
| 9 | **描画**: 試合画面の Canvas は「領域ごとに1枚」＋オフスクリーンのレイヤ合成。グラフは確定済み部分をビットマップに焼いて差分だけ描く。DPR 上限 2（軽量モード 1） | 中位スマホ相当で平均 45fps 以上（§6、guidelines §1.3） |
| 10 | **書き出し**: 2 段階タップ（準備→保存）。iOS は Web Share（ファイル）、Android/PC は `<a download>`。画像は保存済みの JPEG バイト列をそのまま base64 にする（再エンコードしない） | iOS のスタンドアロン表示での download 不具合、ユーザー操作の有効期限、P1-D1 の画素一致（§9.6） |
| 11 | **オート**: 設定 `choiceMode` を入場時に `MatchInput` へ写し、選択点ではセコンド方針の自動選択（`autoChoice`）を手動と同じ `applyChoice` の経路で適用する | 00 P0-8a・D-043。決定性と再開の仕組みを変えない（§3.3、ADR-0014） |
| 12 | **対応の下限**: iOS Safari 16.4・Android Chrome 120・PC Chrome/Edge 120・Firefox 128・macOS Safari 16.4。esbuild の target・tsc の `lib: ES2022`・禁止 API の検査で守る | ADR-0007・0013、guidelines §2 |

### 0.1 v1.2 の改訂の要点
| 区分 | 改訂 | 出典 |
|---|---|---|
| 技術指針・ADR の反映 | CSP（§5.6）、ビルドの target・サイズ予算（§10.2）、型検査 3 設定（§10.1）、`checksum32` と控えの条件（§9.2）、読み込むデータと画像の検証（§7.6・§9.3・§9.6）、保存の上限（§7.8）、`window.__game` 契約（§11.5）、npm scripts（§10.1）、依存方向（§1.1）、エラー処理・起動のセーフモード（§5.1） | TR-01〜TR-25、ADR-0001〜0013 |
| ユーザー回答（P0-8a） | オート（§2.3・§3.3・§4.3）、Android は実機なしでエミュレーション判定（§11.4・§11.6）、性別の項目を作らない、プレイ時間の記録（§2.4）、時間モデルの引数（§11.3） | D-043・D-046、ADR-0014、TR-26〜28 |
| 演出の時間（D-044） | `countSec(k, n)`・`DECISION_SEC`・`choiceSlowSec(m)`、区間ごとの速度の決まり、ヒットフレーム（§4.5） | TR-29、企画オーナーの回答（T-005・T-006） |
| 企画オーナーの回答案 | ラウンド間の回復（§3.3）、ボディの判定、答え合わせの共通乱数と誤差の範囲（§3.4）、予報の待ち（§4.3）、試合画面の段 tier（§5.6）、実況 20 字（§6.5）、書き出しの促しの受け口（§7.8） | TL-1〜TL-8 |
| iOS の保存 | 7 日削除の対策とホーム画面のアプリへの移し方（§7.8） | I-014・I-035、TR-11・TR-31 |
| 批評（企画ワークフロー） | ID の一意性（§2）、Effect・Modifier の形（§2.3）、肖像の表示区分（§7.3）、Settings の項目とデータ削除の API（§2.6・§9.7）、リングの色の不変条件（§2.2）、書き出しファイルの format（§2.6）、レイアウトの判定順（§5.6）、段階解放は表示だけ（§3.5） | `critic_consistency` [0][1][4][8][9][18][19][23] ほか |
| フェーズ計画 | タスク T1〜T8 を P1-A・P1-B・P1-C に割り当て、凍結点の時期を合わせる（§12） | 07 v1.0（D-052） |
| QA の追加テスト | E2E-15〜E2E-33、ユニット、静的検査 LINT、sim の QS（§11） | ADR-0012・0014、06 §13 |

### 0.2 正の文書の対応表（本書に数値を書かず、こちらを参照するもの）
| 事項 | 正 |
|---|---|
| サイズ・起動・fps・メモリ・計算時間・保存容量の予算 | guidelines §1 |
| 対応ブラウザの下限・機能検出・file:// の範囲 | guidelines §2、ADR-0007・0013 |
| CSP・外部通信ゼロの多層確認・表示の無害化・読み込むデータと画像の検証 | guidelines §4、ADR-0006・0009 |
| iOS の 7 日削除とホーム画面のアプリへの移し方 | guidelines §4.7、ADR-0004 追補 |
| 依存方向・命名・型検査・設定値・エラー処理・ログ | guidelines §5 |
| `window.__game` の契約 | guidelines §6.2（v1）、ADR-0010 |
| ユニットテストの充足基準（カバレッジ・観点・性質ベース・判定手順） | guidelines §7 |
| 依存関係（devDependencies の許可リスト） | guidelines §8、ADR-0008 |
| コードレビューのチェックリスト | guidelines §9 |
| npm scripts（lint／check／verify／soak）の中身 | guidelines §10、ADR-0011 |
| テストの合否の基準・端末マトリクス・性能予算の判定 | 06（§5・§7・§8・§15.2） |
| ゲームの数値・式・演出の時間の値・選択肢の規則 | GDD（v1.2 で入る企画オーナーの回答を含む） |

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

**依存ルール（`npm run lint` で機械検査する。esbuild の `metafile` の import グラフで判定。正は guidelines §5.2）**
| モジュール | import してよいもの | 禁止 |
|---|---|---|
| `src/config/` | なし（定数だけ） | すべて。禁止 API は core と同じ（定数だけの純粋な層。guidelines v1.7 の追補 3 の追い §5.2。T1_spec v0.9.15 の N） |
| `src/data/` | `config/` | 他すべて。禁止 API は core と同じ（config と同じ） |
| `src/core/` | `core/`, `config/`, `data/` | DOM・`window`・`document`・`navigator`・`localStorage`・`indexedDB`・`performance`・`Date.now`・`new Date(`・`new` の無い `Date(`・括弧の無い `new Date`・`Math[`・`Date[` の添字（guidelines v1.6 §5.2）・`Math` を値として使う形と識別子 `Date` のどの使い方も・`?.` の形（guidelines v1.7 の追補 §5.2）・プロパティの位置とキーの `Math`・`Date`・`Intl`、ES の非決定的な `WeakRef`・`FinalizationRegistry`・`SharedArrayBuffer`・`Atomics`、語の `normalize`（`core/text.js` の外）、禁止の名前の添字の文字列のキー（guidelines v1.7 の追補 3 §5.2。T1a-3・T1a-4）・`Math.random`・超越関数と `**`（§3.2）・`localeCompare`・`Intl.`・`toLocaleString` |
| `src/match/`, `src/portrait/`（`render.js` 以外）, `src/**/*.calc.js` | `core/`, `config/`, `data/`, 同じ層（`*.calc.js` は、そのファイルの層の行とこの行の両方が許すものだけ。guidelines v1.6 §5.2） | 上と同じ |
| `src/portrait/render.js` | `core/`, `config/`, `data/`, `portrait/`（純粋な部分） | `ui/`, `app/`, `platform/`, `audio/`, `match/`（guidelines v1.6 §5.2） |
| `src/platform/` | `config/`, `platform/`, core のうち `core/types.js`・`core/hash.js`・`core/save/**`（純粋。ルールを含まない） | `ui/`, `app/`, `audio/`、上記以外の core |
| `src/audio/` | `config/`, `data/`, `audio/`, `platform/`, `core/types.js` | `ui/`, `app/`, `match/runner.js` |
| `src/ui/` | `config/`, `data/`, `core/`（読み取り関数・型）, `match/`（`runner.js` 以外）, `portrait/`, `platform/`, `ui/` 内 | `core` の状態を直接書き換えること（必ず `store.dispatch`）、`match/runner.js`（先行計算のバッファを読まない。T-13） |
| `src/app/` | すべて | — |
| `src/main.js` | `app/boot.js` だけ | — |
| `test/unit/` | 純粋な層（`core/`・`match/`・`portrait/` の `render.js` 以外・`config/`・`data/`・`*.calc.js`）と `test/helpers/`、Node の組み込み（`node:`） | DOM を使うモジュール（jsdom などは入れない）。例外は `test/unit/app.boot.test.js` の 1 本だけ（計算した URL の動的 `import()` で `app/boot.js` を読む。ほかの、文字列のリテラルでない動的 `import()` は誤り。guidelines v1.6 §5.2） |
| `test/helpers/` | `test/unit/` と同じ | `test/unit/` と同じ。`test/unit/` と `test/helpers/` では `createRequire`・`require(` も使わない（guidelines v1.7 の追補 3 §5.2） |
- 循環 import は禁止。DOM に依存しない計算は DOM を触るモジュールから切り出して `*.calc.js` にし、ユニットテストの対象にする（例 `ui/match/layout.calc.js`、`platform/imageSniff.calc.js`）。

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
├─ tsconfig.core.json / tsconfig.web.json / tsconfig.node.json   型検査の 3 設定（tsc --noEmit。§10.1、ADR-0002）
├─ playwright.config.mjs              E2E のプロジェクト定義（§11.4）
├─ .editorconfig
├─ dist/index.html                    成果物（単一HTML）。git では追跡しない（.gitignore）。ビルドは決定的なので、ゲートの記録にそのコミットから作った SHA-256 と大きさを書く（ADR-0001 の追補）
├─ src/
│  ├─ index.html                      HTML テンプレート（<!--HEAD-->, <!--CSS-->, <!--JS--> の差し込み口）
│  ├─ main.js                         エントリ。app/boot.js を呼ぶだけ
│  ├─ config/                         ★マジックナンバーの置き場（§13）
│  │  ├─ version.js                   APP_VERSION, ENGINE_VERSION, SAVE_SCHEMA
│  │  ├─ fight.js                     §3 の係数（命中・ダメージ・ST・M/G・ダウン・採点・選択肢の発火）
│  │  ├─ career.js                    §2・§5〜§7 の係数（成長・加齢・疲労・ケガ・オファー・報酬・クラス・CD・引退）
│  │  ├─ timing.js                    表示テンポ（T(R)・ヒットフレーム・間引き・countSec・DECISION_SEC・choiceSlowSec・CHOICE_DECIDE_SEC・区間の速度の決まり。§4.5。値の正は GDD §1.2）
│  │  ├─ ui.js                        ブレークポイント・タップ最小・DPR 上限・性能モードの閾値
│  │  ├─ audio.js                     音量既定・BPM・声部上限・先読み時間
│  │  ├─ storage.js                   キー名・容量上限・タイムアウト（値は guidelines §1.6）
│  │  ├─ budget.js                    アプリが使う技術の予算（画像の上限・セーブの警告など。guidelines §1）
│  │  ├─ backup.js                    書き出しの促し・ホーム画面の案内のしきい値（値は 04／企画オーナー。§7.8）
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
│  │  ├─ errors.js                    GameError（code つき）と InvariantError・InvalidDataError・ReplayMismatchError（guidelines §5.6。F1）
│  │  ├─ rng.js                       mulberry32・Rng（§3.1）
│  │  ├─ hash.js                      fnv1a32・hash32・fmix32・hashBytes（§3.1）
│  │  ├─ seeds.js                     STREAMS 定義・deriveSeed・seedCode（英数8文字）
│  │  ├─ math.js                      clamp・lerp・detExp・detLog・logistic（§3.2。正規分布の近似は使う場所で乱数の引き順どおりに書く。T1_spec §2.1）
│  │  ├─ text.js                      名前の正規化（NFC・制御文字の除去・書記素の上限。guidelines §4.3 D3）。core で Intl.Segmenter・normalize を使ってよい唯一のファイル。保存の検証用の isStoredNameValid は書記素を見ない（ADR-0009 の追補）
│  │  ├─ format.js                    表示用の丸め・ランク・％（1 か所に集める。T-15、GDD §2.1（表示の丸め））
│  │  ├─ backup.js                    backupAdvice（書き出しの促し・ホーム画面の案内・移し方の判定。§7.8）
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
│  │  │  ├─ exportFormat.js           書き出しファイルの組み立て・検査（純粋部分）（§9.6）
│  │  │  └─ safeJson.js               大きさ・深さ・ノード数の上限つきの JSON.parse（禁止キーの拒否。§9.3）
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
│  │  ├─ env.calc.js                  UA などからの判定の純粋な部分（ユニットの対象）
│  │  ├─ kv.calc.js                   保存のエラーの分類（quota・unavailable など。純粋）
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
│  │  ├─ imageSniff.calc.js           先頭のバイトでの形式の判定・ヘッダーからの寸法の読み取り（純粋。§7.6）
│  │  ├─ perf.js                      FPS 計測・演出モードの自動切替（§5.7）
│  │  ├─ wakeLock.js                  試合中の画面スリープ防止（使える環境のみ）
│  │  └─ haptics.js                   振動（Android のみ）
│  ├─ app/
│  │  ├─ boot.js                      起動シーケンス（§5.1）。restart()（ページを読み直さずに起動の処理をやり直す）
│  │  ├─ boot.calc.js                 保存の状態（storageMode）・セーフモードに入るかの判定（純粋。§5.1）
│  │  ├─ store.js                     Store（状態・dispatch・購読・オートセーブ）
│  │  ├─ router.js                    シーン管理・履歴（Android の戻る）
│  │  ├─ loop.js                      rAF ループ（必要なときだけ回す）
│  │  ├─ scheduler.js                 時間分割の計算（予報・答え合わせ）
│  │  ├─ time.js                      TimeSource（実時間／テスト用の手動時計）
│  │  ├─ settings.js                  設定の適用（音量・速度・演出モード）
│  │  ├─ errors.js                    全体のエラー捕捉・リングバッファ・トースト
│  │  ├─ debug.js                     window.__game（§11.5）
│  │  └─ selftest.js                  自己診断 ?selftest=1（§11.5。スパイクの画面は &spike=1）
│  ├─ audio/
│  │  ├─ engine.js                    AudioContext・バス・解除・suspend/resume・声部制限（§8）
│  │  ├─ voices.js                    VoicePool（最大16）
│  │  ├─ sfx.js                       効果音レシピ（打撃・鐘・歓声・UI 音）
│  │  ├─ crowd.js                     歓声のループ（緊張度で音量）
│  │  ├─ music.js                     BGM シーケンサ（先読みスケジューラ）
│  │  ├─ songs.js                     BGM のパターンデータ
│  │  └─ probe.js                     自己診断用の音の確かめ（AudioContext の作成と resume だけ。T1c）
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
│  │  │  ├─ layout.calc.js            試合画面の段（tier）と高さの計算（純粋。04 §5.1。ユニットテストの対象）
│  │  │  ├─ layout.js                 試合画面の領域配分（layout.calc.js の結果を CSS 変数に入れる）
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
│  ├─ helpers/                        フェイクの ImageStore・kv・時計（障害を起こす版を含む）、builders.js（makeBoxer など）
│  ├─ tools/                          tools/*.mjs のテスト（lint の規則ごとの違反あり・なし、coverage・budget・serve の判定。T1a）
│  └─ e2e/                            Playwright（*.spec.mjs）。fixtures.mjs が全テスト共通のフィクスチャ（§11.4）
├─ tools/
│  ├─ build.mjs                       esbuild→インライン化→dist/index.html（§10.2）
│  ├─ budget.mjs                      ビルド・テストが使う技術の予算（サイズなど。値は guidelines §1）
│  ├─ dev.mjs                         watch ビルド＋serve＋ライブリロード
│  ├─ serve.mjs                       LAN 用静的サーバー（§10.4。--https・--ca）
│  ├─ check.mjs                       静的検査と dist の検査（`npm run lint`。guidelines §10）
│  ├─ coverage.mjs                    lcov をモジュール別に集計し、下限で判定（guidelines §7.1）
│  ├─ replay.mjs                      ジャーナル（受理したコマンドの列）を Node で再現（guidelines §6.3。reduce が要るので T3b）
│  ├─ portraitSheet.mjs               肖像の見本帳の HTML を作る（QS-06・T-11）
│  ├─ devcert.mjs                     開発用のローカル https の証明書（I-025 は案A に決定〔D-063〕。§10.4。Node の crypto だけで、PC の証明書ストアに触れない。T1_spec AC-T1c-13）
│  ├─ icon.mjs                        アイコン PNG を Node で生成（自前ラスタライザ＋zlib）
│  ├─ sim.mjs                         バランスシミュ CLI（§11.3）
│  ├─ sim/                            sets.js・metrics.js・targets.js・report.js・worker.js
│  ├─ golden.mjs                      ゴールデン値（乱数・肖像 SVG・試合 fixture のハッシュ）の再生成（意図した変更のときだけ）
│  ├─ gate.mjs                        npm run check／verify／soak の段階を回し、所要時間と合否の表を出す（§10.1）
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
- **ID の規約（v1.2 で変更。キャリアと殿堂をまたいでも一意にする。批評 consistency [1]）**:
  - キャリア番号 `careerNo`: 新しい人生を始めるたびに `HallData.seq.careerNo` を 1 増やして振る（殿堂はセーブを消しても残るので、番号は再利用されない）。キャリアの ID は `c<careerNo>`（例 `c3`）。
  - 人物: 自分 `c<careerNo>_pc<世代>`（例 `c3_pc1`）、NPC `c<careerNo>_npc<連番>`、人物 `c<careerNo>_per<連番>`（P2）。画像 `img_<人物 ID>`（例 `img_c3_pc1`）。試合は通算試合番号（1 始まりの整数）。
  - 前のキャリアの自分の画像は、次のキャリアで上書きされない。殿堂の銘板の `portrait.imageId` も同じ画像を指し続ける。**画像の削除（標準絵に戻す・孤児の掃除）は、セーブと殿堂の両方からの参照を数えて、どこからも参照されなくなったときだけ行う**（QU-02 の拡張）。
  - 検証の正規表現（guidelines §4.4 V3）: キャリア `^c\d{1,6}$`、人物 `^c\d{1,6}_(pc|npc|per)\d{1,6}$`、画像 `^img_c\d{1,6}_(pc|npc|per)\d{1,6}$`。
  - テスト: キャリア 1 で画像を設定 → 引退 → 新しい人生で画像を設定 → 殿堂（Phase1 は記録 S18）の画像の hash が変わらない。
- **性別の項目は作らない**（男性ボクサーのみ。D-043、ADR-0014 §3）。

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
 * @property {{skin:number, hair:number|null, hairShape:number|null, trunks:number}} ring  // 2Dボクサーの色と髪の形（palette の添字・04 §11.2 の 9 形）
 */
// 不変条件（validateSave で検査。批評 consistency [18]、GDD §10b.4・§10b.6）:
//  - mode==='gen': ring.skin・ring.hair・ring.hairShape は parts から導く（parts.skin・parts.hairColor・04 §11.2 の対応表）。
//    保存するときに導いた値で上書きし、手で別の値を持たない。意味を持つのは ring.trunks だけ。
//  - mode==='user': ring の全項目を手で選んだ値として使う（既定はそれまでの標準絵から導いた値）。
//  - hair が null（髪なし）なら hairShape も null（リングの形 R0）。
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
 * @property {'manual'|'auto'} choiceMode   // 入場（confirmPrep）の時点の設定の写し。試合中に設定を変えても効かない（ADR-0014 A2）
 * @property {Side|null} home         // Phase2（地元びいき）
 */
/**
 * @typedef ChoiceRecord      // 選択ログの1件（入力だけを持つ。成否は再計算で決まる）
 * @property {number} t
 * @property {'pinch'|'chance'|'clutch'} kind
 * @property {string} id
 * @property {'user'|'timeout'|'auto'|'skip'|'autoMode'} by   // auto = ×2 で止めない設定による自動選択、autoMode = オート（ADR-0014 A4）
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
 * @property {string} autoId          // セコンド方針で自動選択した場合の ID（決定的）。時間切れのときに選ばれるものとして画面に出してよい（先の展開ではない。批評 consistency [21]）
 * @property {{hp:[number,number], st:[number,number], r:number, R:number, roundsLeft:number,
 *   scoreState:'ahead'|'behind'|'even'}} view   // 提示の時点で画面に見えている量の写し。autoChoice と sim の chooser はこれだけを読む（§3.3）
 *   // scoreState は GDD §4.5 の「採点の状態」: それまでのラウンドで、2 人以上のジャッジの合計点が自分の上なら 'ahead'、相手の上なら 'behind'、
 *   // それ以外は 'even'。ラウンドごとの多数派（採点帯の色の数）では数えない（§3.8 の「採点では劣勢」と同じ定義。G0 SPEC-05）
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
 * @property {number} from            // 効き始めの通算 tick（Effect.start を展開した値）
 * @property {number} until           // 期限の通算tick（その tick まで有効）。'round' はそのRの最終tick、'nextRound' は次のRの最終tick（最終Rなら最終tick）、'fight' は 30R−1。チャンスの {ticks} は chanceDurRule で置き換えることがある（Effect.dur の注）
 * @property {Side} side              // 効く側（Effect.target を、選んだ側から見て解決した値）
 * @property {boolean} cost           // 代償（「効果は半分」でも半分にしない）
 * @property {string} src             // 由来（選択肢 ID・作戦・ペース・特性）。作戦・ペース・特性も同じ Modifier で表す
 */
// Effect.when は**効き始めの時点で 1 回だけ**判定し、満たさなければ Modifier を作らない（tick ごとには判定しない。GDD §4.4・試作と同じ。G0 SPEC-02）
/**
 * @typedef Effect            // GDD §4.4 の Effect（正は GDD。03 は型と検査を持つ。G0 SPEC-02 で 02 とそろえた）
 * @property {'self'|'opp'} target    // 誰に効くか（選んだ側から見て）
 * @property {string} key             // EFFECT_KEYS（GDD §4.4 の語彙。hitAdd・warn・scoreAdj を含む）。G・M・hp は存在しない（I2）
 * @property {'mul'|'add'} op
 * @property {number} value
 * @property {{ticks:number}|'round'|'nextRound'|'fight'} dur
 *  // GDD v1.2.5 §4.3 の「2ラウンド先の終わりまで」: チャンスの 4 つ（ラッシュ・ボディで削れ・ジャブでポイント・誘ってカウンター）の {ticks} の期限は、config/fight.js の chanceDurRule が
 *  // 'rounds'（既定。D-070 ①）なら、Modifier に展開するときに「今のラウンド r から chanceRounds 先のラウンドの最終 tick」（最終 R を超えない）に
 *  // 置き換える。成功の効果と代償、「効果は半分」の失敗が対象で、失敗の反動・即時・試合終了までの効果と、P2 の弱点を突け（8tick のまま）は変えない。データの {ticks} は変えず、
 *  // 新しい dur の形（{rounds:n} など）は足さない（データが規則によらず同じなので、'ticks' に戻せる。T2_spec AC-T2b-13。D-070 の追記 16:49、d047cf4）
 *  // R ≤ chanceShortMaxR の試合では、chanceRounds の代わりに chanceRoundsShort を使い（null なら chanceRounds）、ボディで削れの代償の value を bodyCostShort で
 *  // 置き換える（どちらも null なら chanceRounds・data の値をそのまま使う）。既定（6・null・null）は今の動きと同じ（B1 の候補の枠。S-017）
 * @property {'now'|'nextRound'|'finalRound'|{afterTicks:number}|{lastRounds:number}} [start]   // 既定 'now'。lastRounds = 最後の n ラウンドの開始（ペース「後半勝負」）
 * @property {EffectCond} [when]      // 効き始めの時点で 1 回だけ判定する条件
 * @property {boolean} [cost]         // 代償。「効果は半分」でも半分にしない
 *  // 「効果は半分」（失敗時など）は mul v → 1+(v−1)/2、add v → v/2、即時の ST 回復（stNow）も半分。cost:true は半分にしない
 */
/**
 * @typedef EffectCond        // 状態の条件（すべて「自分（選んだ側）から見た」値。指定したものをすべて満たすとき真）
 * @property {number} [stBelow]  @property {number} [stAbove]  @property {number} [hpBelow]  @property {number} [hpAbove]
 * @property {number} [gBelow]   @property {number} [gAbove]   @property {number} [oppHpBelow] @property {number} [oppStBelow]
 */
/**
 * @typedef EligibleCond      // 提示する条件（宣言的なデータ。JSON にでき、スキーマで検査できる）。指定した項目はすべて満たす（AND）。OR は anyOf で書く
 * @property {EffectCond} [state]                  // 提示の時点の状態
 * @property {number} [minTec]                     // 自分の TEC（当日の実効値）の下限
 * @property {Style[]} [styles]                    // 自分のスタイルがこのどれか
 * @property {number} [roundsLeftMin] @property {number} [roundsLeftMax]   // 残りのラウンド数
 * @property {boolean} [finalRound]                // 最終ラウンドだけ
 * @property {number} [scoutLvMin]                 // スカウティングの Lv の下限（P2 の「弱点を突け」）
 * @property {{who:string, v:number}} [bondMin]    // 縁の下限（P2）
 * @property {string} [custom]                     // 上で表せない条件だけ: core/fight/eligible.js の名前つきの純粋な述語（例 'weakPointKnown'）
 * @property {EligibleCond[]} [anyOf]              // このうちどれか 1 つを満たす（ほかの項目とは AND）。入れ子の anyOf は不可（スキーマで拒否）。
 *                                                 // 例: 誘ってカウンター（TEC≥60 または CTR）＝ {anyOf:[{minTec:60}, {styles:['CTR']}]}（GDD §4.3・§4.4）
 */
/**
 * @typedef ChoiceDef         // 選択肢 1 つ（GDD §4.3・§4.4。G0 SPEC-02 で 02 とそろえた）
 * @property {string} id
 * @property {'pinch'|'chance'|'clutch'} kind
 * @property {'攻め'|'守り'|'堅実'|'安全'} tag
 * @property {'小'|'中'|'大'} swing
 * @property {number|null} p0          // 基礎成功率（null = 成否なし）
 * @property {StatKey|null} stat       // 成功率に効く能力（null = 能力で変わらない）
 * @property {EligibleCond} [eligible] // 省略 = いつでも提示できる。GDD の eligible(ctx) はこのデータで表す
 * @property {Effect[]} ok
 * @property {Effect[]} [ng]
 * @property {string} summary          // 画面の要約文（全角16字以内。tick・補正値の数字を含めない）
 */
// 「セコンドに任せる」（delegate）は v1.2 の選択肢に無いので、型から消した（G0 SPEC-02）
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
 * @property {string} id                     // c<careerNo>（§2 の ID の規約）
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
 * @property {Playtime} playtime            // 端末内のプレイ時間の記録（guidelines §6.6。外部に送らない）
 * @property {Record<ClassId, string[]>} pools   // 選手プール（クラスごとの NPC の ID。GDD §7.1、§7.4）
 * @property {Record<string, number|boolean|string>} flags
 */
/**
 * @typedef {(
 *  {type:'newCareer', seed:number, careerNo:number,   // careerNo は app が hall.seq.careerNo + 1 を計算して渡す（reduce は hall を受け取らないため。§3.5）
 *     draft:{name:string, nickname:string, style:Style, growth:GrowthType,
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
 *  {type:'recordPlaytime', delta:{offFightMs:number, totalMs:number, fight?:Playtime['fights'][number]}} |
 *     // 計測値は app/ が測り、コマンドのデータとして渡す（reduce は純粋のまま。試合の確定とサイクルの区切りでまとめて）
 *  {type:'debug', op:'forceRetire'|'setStat'|'addMoney'|'skipToCycle', args?:unknown}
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
 * @property {number} schema          // SAVE_SCHEMA（整数。Phase1 = 1。P1-B から付けて保存する＝07 §2）
 * @property {string} saveId          // このセーブの ID（s_<16進 16 桁>）。新しい人生を始めるとき app が crypto.getRandomValues で作って newSave に渡す。書き出しの記録を結びつける（§7.8。r2 DATA-05）
 * @property {string} engine          // 保存時の ENGINE_VERSION
 * @property {string} app             // 保存時の APP_VERSION
 * @property {string} createdAt       // ISO 8601
 * @property {string} updatedAt
 * @property {number} worldSeed       // uint32
 * @property {'normal'|'daily'|'shared'} seedMode
 * @property {{fightNo:number, npcSeq:number, perSeq:number}} seq   // 通し番号（派生シードの ID に使う）
 * @property {Career|null} career
 * @property {Record<string, Boxer>} npcs     // 一度生成した NPC（能力・肖像パーツを固定保存。GDD §7.4, §10b.5）。キーは §2 の ID
 * @property {Record<string, Person>} people  // P2
 * @property {{events:string[][]}} seen       // 既読履歴（直近2キャリア。P2）
 * @property {{tipsShown:string[], unlocks:string[]}} meta
 */
/**
 * @typedef HallData          // 'ringline.hall.v1'。セーブを消しても残る
 * @property {'ringline-hall'} format
 * @property {number} schema
 * @property {{careerNo:number}} seq          // 最後に振ったキャリア番号（§2 の ID の規約）
 * @property {{id:string, name:string, gen:number, w:number, l:number, d:number, ko:number,
 *   title:string|null, portrait:Portrait, endedAt:string, thumbs:number[][]}[]} careers  // Phase1 の「記録」
 * @property {Record<string, {value:number, careerId:string, at:string}>} records
 * @property {unknown[]} archive      // P3 名勝負（G 200 点＋マーカー＋実況3行＋engine）。形は P3 で決める
 * @property {string[]} achievements  // P3
 */
/**
 * @typedef Settings          // 'ringline.settings.v1'（批評 consistency [9]、ADR-0014、GDD §4.1・§11.1）
 * @property {1} v
 * @property {{master:number, bgm:number, sfx:number}} vol    // 0〜1。既定 0.8/0.5/0.8
 * @property {boolean} mute
 * @property {1|2} speed                  // 既定の速度（既定 1）
 * @property {boolean} stopOnChoice2x     // 既定 true（GDD 付録C-7）。choiceMode が 'auto' のときは使わない
 * @property {'manual'|'auto'} choiceMode // 既定 'manual'。S19 と S08 で切り替え、入場時に MatchInput へ写す（ADR-0014）
 * @property {10|20|null} choiceTimeLimit // 選択の制限時間（秒）。null = 止めない。既定 10（04 Q-06）
 * @property {boolean} vibrate
 * @property {number} latencyMs           // −150〜+150
 * @property {'std'|'large'} textSize     // 文字サイズ（04 §2.2）
 * @property {'auto'|'on'|'off'} motion   // 演出を控えめに（auto = prefers-reduced-motion に従う。04 §9.3）
 * @property {boolean} colorAssist        // 色の補助（線種を強調）
 * @property {boolean} skipTips
 * @property {boolean} iosPlayback        // iPhone の消音スイッチ中も鳴らす（§8.4。既定 false。audioSession が無ければ設定を出さない）
 */
// 性能の演出モード fx（'auto'|'full'|'lite'。§5.7）は Settings に入れない。内部の値で、設定画面には出さず、端末診断にだけ表示する
/**
 * @typedef BackupMeta        // 'ringline.meta.v1'。端末ごとの案内の記録（guidelines §4.7。書き出しファイルには入れない）
 * @property {1} v                                  // meta の版。未来の版なら §5.1 の 'readOnly'（r2 DATA-08）
 * @property {string|null} exportFor                // 最後に書き出した（または読み込んだ）セーブの saveId。今のセーブと違えば「一度も書き出していない」
 * @property {string|null} lastExportAt
 * @property {number|null} lastExportFightNo        // 書き出したときの通算試合数
 * @property {boolean} persistAsked
 * @property {'granted'|'denied'|'unsupported'|null} persistResult
 * @property {string|null} installHintDismissedAt
 * @property {Record<string, string>} dismissedAt   // 促しの場面ごとに閉じた日時
 * @property {Record<string, string[]>} promptedReasons   // セーブ（saveId）ごとに、出した促しの理由
 * @property {string|null} transferExportAt         // ホーム画面のアプリへ移すために書き出した日時（I-035）
 * @property {string|null} standaloneIntroAt        // ホーム画面のアプリの初回の案内を出し終えた日時（I-035）
 * @property {number} bootFail                      // 続けて起動に失敗した回数（§5.1 のセーフモード）
 * @property {number} playFail                      // 遊び始めた後に reduce・試合の再開・再生の例外を記録した回数。commitFight か newCareer の保存の成功で 0（§5.1。DATA-10、r2 DATA-06）
 */
/**
 * @typedef Playtime          // Career.playtime（guidelines §6.6）
 * @property {number} totalMs
 * @property {number} offFightMs
 * @property {{no:number, R:number, endR:number, x1Ms:number, x2Ms:number, pausedMs:number, choiceMs:number,
 *   choices:number, timeouts:number, skipped:boolean, skipAtT:number|null, autoMode:boolean}[]} fights
 */
/**
 * @typedef ImageRecord       // IndexedDB 'ringline' / store 'images'（§7.7）
 * @property {string} id              // 'img_<人物 ID>'（§2）
 * @property {'image/jpeg'} mime
 * @property {ArrayBuffer} bytes
 * @property {number} w               // 256
 * @property {number} h               // 256
 * @property {string} createdAt
 * @property {string} hash            // hashBytes(bytes) の16進。書き出し・読み込みの一致確認
 * @property {'v1'} gen              // 保存したときのキーの世代（§9.1）。孤児の削除は同じ世代の画像だけ（r2 DATA-08）
 */
/**
 * @typedef ExportFile        // ringline_YYYYMMDD.json（§9.6）
 * @property {'ringline-export'} format   // セーブ本体（'ringline-save'）と区別する（批評 consistency [19]）
 * @property {number} version         // 書き出し形式の版（1）
 * @property {string} exportedAt
 * @property {string} app
 * @property {SaveData|null} save
 * @property {HallData|null} hall
 * @property {Settings|null} settings
 * @property {Record<string, {mime:'image/jpeg', w:number, h:number, hash:string, data:string}>} images
 *   // data = base64（dataURL の接頭辞なし）。保存済みのバイト列をそのまま符号化する（再エンコードしない）
 * @property {string} checksum        // save・hall・settings の JSON 文字列それぞれの checksum32 と images の hash を順に連結した文字列の checksum32（16進）
 */
```
- 画像 1 枚の大きさの上限は役割で書き分ける（批評 consistency [19]）: **保存の目標 48KB**（エンコードの品質の段を選ぶ基準）、**受け入れ基準 50KB**（P1-D2）、**読み込み時の許容 64KB**（書き出しファイルの検査。guidelines §4.5 I8）。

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
/**
 * 任意の文字列のチェックサム（セーブ・殿堂・書き出しファイル。§9）。UTF-16 コード単位ごとに「下位8bit → 上位8bit」で FNV-1a → fmix32。
 * ASCII の制限は無い。16進8桁で返す。※hash32 は乱数の種の派生専用で、ASCII 以外を throw するので、チェックサムには使わない（ADR-0004）
 */
export function checksum32(str) {}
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
// sim 専用（ゲームの STREAMS には入れない。tools/sim だけが使う）:
//   'simBot'  (fightNo)      QS-09 の無作為の bot の選択
//   'simFork' (fightNo, situation, k)   B-25・B-27 の「提示から選択肢ごとに続きを回す」ときの続きの種。
//             **選択肢の間で共有する**（同じ situation・k ならどの選択肢でも同じ種＝共通乱数。差の誤差を小さくする）
/** @returns {number} uint32 */
export const deriveSeed = (worldSeed, stream, ...ids) => hash32(worldSeed >>> 0, stream, ...ids);
// ↑ 実装は先に世界シードを検査する（uint32 の整数でなければ InvariantError。下の「引数の検査」）
/** 世界シード ⇔ 英数8文字（Crockford base32 7文字＝35bit に uint32 を入れ、8文字目は検査文字 = 7文字の値の和 mod 32） */
export function seedToCode(seed) {}   export function codeToSeed(code) {}  // 不正なら null
/** 今日の人生（P3）: hash32('daily', 'YYYYMMDD') */
export function dailySeed(yyyymmdd) {}
```
```js
// core/rng.js —— mulberry32
export function createRng(seed) {
  // 実装は先に種を検査する（uint32 の整数でなければ InvariantError。下の「引数の検査」）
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
- **引数の検査**（T1b のレビュー SEC-05・SPEC-03・AC-03。F1 で凍結。guidelines v1.7 の追補 §5.6 の分け方）: `deriveSeed` の世界シードと `createRng` の種は、**uint32 の整数（0〜0xFFFFFFFF）でなければ `InvariantError` を投げる**（`seed-range`・`rng-seed`）。−1 や 2^32+5 も受けない（`>>> 0` で黙って別の世界の種にしないため。`seedToCode`・`rngFromState` と同じ範囲）。上のコードの `>>> 0` は残るが、検査の後では値を変えない。`hash32` の鍵の誤り（`hash-key`）も `InvariantError`（`InvalidDataError` は検証の関数だけが投げる）。前は NaN・undefined・文字列・小数を黙って 0 などの種にしていて、壊れたセーブがどれも同じ世界になりえた。`rngFromState` は 0〜0xFFFFFFFF の整数だけを受ける。`seedToCode` は uint32 の整数でなければ `InvariantError`、`codeToSeed` はどの入力でも投げずに null。シードのコードの検査文字（7 文字の値の和 mod 32）は **1 文字の打ち間違いを見つけるが、文字の入れ替えは見つけない**（見つけられなくても、別の正しい世界になるだけで壊れない）。`dailySeed` の入力は 8 桁の数字の文字列 `'YYYYMMDD'` だけ（数は受けない。日付の正しさは呼ぶ側が見る）。`hash32` では、数と、同じ値の 10 進の文字列が同じ鍵になる（`hash32(1)` と `hash32('1')`。種の鍵は型の決まった ID だけを渡す）。
- **演出の種 fx**: GDD §3.10 の「(fightNo, tick)」は、本書では `fxSeed = deriveSeed(world, 'fx', fightNo)` を作り、tick ごとの値は `hash32(fxSeed, t, …)` で引く（§6.5）。`STREAMS` の fx の鍵は fightNo だけ（T1b のレビュー SPEC-04）。
- **ゴールデン値**: T1 で `hash32(1,'fight',1)`・`createRng(1)` の最初の5値・`checksum32` の既知ベクトル（日本語を含む文字列を含める）などを `test/fixtures/golden_rng.json` に固定する。以後この定義を変えることは禁止（変えると全セーブの NPC・試合が変わる）。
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
| 使ってよい演算: `+ − × ÷`、`Math.sqrt`、`Math.floor/ceil/round/trunc/abs/min/max/sign`、`Math.imul`、ビット演算。Math の定数（`E`・`LN2`・`LN10`・`LOG2E`・`LOG10E`・`PI`・`SQRT1_2`・`SQRT2`）。**Math はこの一覧の名前だけ**（一覧の外は LINT-08 が落とす。guidelines v1.7 の追補 2） | IEEE 754 で結果が一意に決まる（JS は FMA で縮約しない） |
| 禁止: `Math.exp/log/log10/pow/sin/cos/tan/atan2/hypot/cbrt/expm1/log1p`、`**` 演算子、`Math.random`、`Date.now`、`performance.now`、`new Date()`（括弧の無い `new Date`、`new` の無い `Date()`、`Math[`・`Date[` の添字、`Math` を値として使う形〔分割代入・別名・引数〕、識別子 `Date` のどの使い方も、`Math?.random` のような `?.` の形も、プロパティの位置〔`o.Math`〕とオブジェクトのキーの `Math`・`Date`・`Intl` も、ES の lib の非決定的な `WeakRef`・`FinalizationRegistry`・`SharedArrayBuffer`・`Atomics` も〔guidelines v1.7 の追補 3〕。LINT-08） | 超越関数は仕様上「実装依存の近似」で、V8 と JavaScriptCore で最下位ビットが違いうる。シード共有（P3）とセーブ再開の一致が壊れる |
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

/**
 * セコンド方針による自動選択（純粋・決定的・乱数なし。GDD §4.2、GDD §4.5 の状況の規則）。
 * 読んでよいのは prompt.view・prompt.options の画面に出す値（成功率・タグ・振れ幅）・自分の作戦とセコンド方針だけ（ADR-0014 §1）。
 * 相手の作戦・真の能力・先の展開は読まない。作戦ごとの好みの表は data/ に置く。
 * 時間切れ・×2 で止めない場合・スキップ・オートのすべてがこれを使う（ChoicePrompt.autoId はこの結果）。
 * **必ず prompt.options の ID のどれかを返す**（GDD §4.5 の受け皿。G0 SPEC-01）: 規則で選んだものが提示されていなければ同じ欄の次の候補、
 * 欄の候補がどれも提示されていなければ、提示された 3 つのうち GDD §4.3 の表で上にあるもの。規則と欄は data/ に置く。
 * ピンチの状況の規則は config/fight.js の autoPinchRule で選ぶ（D-068）: 既定 'loseHalf' ＝ ① s<0.3 → 呼吸 ② scoreState が 'behind' で、
 * 残りのラウンド（今のラウンドを含む R−rd+1）が R/2 以下 → 打ち返せ ③ それ以外 → クリンチ（'even' はクリンチ）。
 * 'v12' ＝ ① s<0.3 → 呼吸 ② 'ahead' → クリンチ ③ それ以外 → 打ち返せ（前の規則。T2_spec AC-T2d-08 の ld19 の再現だけに使う）。
 * 読むのは view の st（自分の s）・scoreState・r・R だけ（残りは R−r+1 で数え、view.roundsLeft の定義に頼らない）。
 * チャンスの状況の規則は config/fight.js の autoChanceRule で選ぶ（D-070 ②。T2_spec AC-T2b-13）: 既定 'jabNB' ＝ GDD §4.5 のチャンスの規則の
 * ①（相手の h<0.35 → ラッシュ）と ②（自分の s<0.4 → ジャブでポイント）、作戦 P・K・O・C の行は変えず、作戦 B・N の行を
 * 「3 つ目の枠（ジャブでポイントか誘ってカウンターの、提示されているほう）」にする（GDD v1.2.5 §4.5）。'v12' ＝ GDD v1.2.4 §4.5 のまま（作戦 B・N → ボディで削れ。
 * T2_spec AC-T2d-08 の ld19 の再現と、B1 の候補のために残す）。D-070 の追記 16:49、d047cf4。
 * 規則を変えるのは値の変更と分ける（T-029: 提案 → PM → ENGINE_VERSION とゴールデン値）。
 * @param {ChoicePrompt} prompt @param {{tactic:Tactic, policy:SecondPolicy}} own @returns {string}
 */
export function autoChoice(prompt, own) {}

/**
 * 一括実行。ログにある選択はその通りに、ログに無い提示は autoChoice（自分の作戦と input.policy）で自動選択する
 * （input.choiceMode が 'auto' なら by:'autoMode'、それ以外は by:'auto' として結果のログに残す）。
 * 予報・答え合わせ・バランスシミュ・結果の確定（commitFight）のすべてがこれを使う。
 * @param {MatchInput} input
 * @param {{log?:ChoiceRecord[], record?:'full'|'summary'|'none', gOut?:Float32Array,
 *   chooser?:(prompt:ChoicePrompt, own:{tactic:Tactic, policy:SecondPolicy}, rng:Rng|null)=>string,
 *   choices?:'on'|'off'}} [opt]
 *   chooser: sim の bot 用（QS-09）。提示の時点の情報だけを受け取る純粋関数。rng は sim 専用の派生シード 'simBot' から作る（本番の乱数列に触れない）
 *   choices:'off': 検証専用（B-08・B-09 を「選択肢なし」で測る。GDD §12.1（選択肢なしの対戦セット））。src/app・src/ui からの使用は lint で禁止。MatchInput には入れない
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
- **I2 のデータ層保証**: `data/choices.js` が `EFFECT_KEYS`（GDD §4.4 の許可リスト。v1.2 で `hitAdd` を追加）を export し、`core/fight/modifiers.js` は許可リスト外の key を throw する。P1-U5 は「GDD §4.3 の全選択肢・§5.3 の作戦・§5.4 のペース・§7.4 の特性が §2.3 の Effect・ChoiceDef（提示の条件は EligibleCond）の形で表現でき、ok/ng の key ⊂ EFFECT_KEYS、かつ `G`・`M`・`hp` を含まない」をスキーマ検査する（データは関数を持たず JSON にできる。表せない提示の条件だけ `core/fight/eligible.js` の名前つきの述語を参照する）。
- **発火の条件の値**（ピンチ・チャンスの G の閾値・最小間隔など）は `config/fight.js` に置く。D-055 の値（GDD §4.1）: ピンチは G≤−30 で発火・G>−15 で再武装、チャンスは G≥+40 で発火・G<+25 で再武装。**発火はレベルの判定**（G0 SPEC-07）: 武装中で、その tick の G が閾値を越えていれば発火する（越えた瞬間だけを見ない）。最小間隔・上限で出せなかったときは武装を保ち、出せるようになった tick で G がまだ閾値を越えていれば発火する。発火したら武装を解き、再武装の値を越えて戻ったら武装する。値だけで受ける（最大 3 回・平均 2 回以下は B-06 で監視）。
- **採点や KO の起こりやすさに効く効果**（D-055）も、Effect の key（GDD §4.4 の EFFECT_KEYS）で表し、G・M・hp には触れない（I2）。採点に直接足す `scoreAdj` は語彙にあるが、v1.2 のデータでは使わない（B-07 が 6R・10R で 8〜9% に悪化するため。代償は手数の減少で表し、採点には ΔG を通して効く）。効いている間は、理由ティッカーとマーカーで「何が効いているか」を画面に出せるよう、TickFrame の `reason` に効果の由来（`src`）を載せる（REQ-003）。線と判定のずれは B-07 で監視する。
- **提示の時点の写し**: 提示を作るとき、`ChoicePrompt.view`（自分と相手の HP・ST の比、ラウンド、残りのラウンド、採点の状態 `scoreState`）と `autoId`（`autoChoice` の結果）を一緒に作る。`view` は画面に見えている量だけで、先の展開を含まない。
- **オート（ADR-0014）**: `input.choiceMode === 'auto'` の試合では、ランナーは提示で時計を止めず、`prompt.autoId` を `recordChoice`（`by:'autoMode'`）で先に保存してから、手動と同じ `applyChoice` で適用する（成否の判定で本番の乱数を同じ順に引く）。そのため「オートで X を選んだ試合」「手で X を選んだ試合」「スキップ・時間切れで X になった試合」のハッシュは一致する（E2E-33・QU-09）。発火の条件・回数・効果は手動と同じ。
- **ラウンド間の回復（GDD §3.2。TL-1）**: ラウンドの終わりの処理を次の順にする（最終 R の後は ① だけ）: ①採点（回復の前の G で ΔG_R）②回復 `HP ← min(HPmax, HP + HPmax×(BREAK_HP_BASE + BREAK_HP_HRT·HRT))`、`ST ← min(STmax, ST + STmax×(BREAK_ST_BASE + BREAK_ST_STA·STA))`（HRT・STA は当日の実効値。係数は `config/fight.js` に `BREAK_HP_BASE=0.01`・`BREAK_HP_HRT=0.0002`・`BREAK_ST_BASE=0.20`・`BREAK_ST_STA=0.002`）③期間が「そのラウンド」の効果を終える（`'nextRound'` の効果は次のラウンドの終わりまで残す。tick で数える効果とダウン直後はインターバルで減らさない）④`M ← 0.5·M` ⑤G を計算し直して次のラウンドの開始の G（`roundStartG`）にする。毎 tick の ST 回復に掛かる倍率（序盤勝負・`stRegen`〔呼吸の ×1.3 など〕。v1.2 で勝負どころの「温存」は外れた）はラウンド間の回復には掛けない。「後半勝負」の ST +10% は、回復の後、次のラウンドの開始 tick で加える。回復後の値は `break` イベントに載せ、director がインターバルの間に線と HP 線を 0.3 秒で動かし、理由ティッカーに「インターバル: 回復」を出す。
- **ボディの打撃（GDD §3.5）**: `hits[].body = true` は、打った側のボディ係数が 1 より大きい間の打撃（打った側の作戦が B のとき、または受けた側に「ボディで削れ」などの効果が掛かっている間。カウンターの反撃も同じ）。判定は `core/fight/combat.js` が Modifier の集計から行う。
- **試合の係数（GDD §2.3 の注・§3.4・§3.5・§5.3。I-031）**: 値はすべて `config/fight.js`（バランス担当が調整）。構造に関わるもの: ①ST 消費の水準係数 `(STmax_A0 + STmax_B0) / 208` は、両者の**試合開始時の STmax（選択肢などの補正の前）**から `createMatch` で 1 回だけ計算し、`MatchState` に持つ（試合中に変えない。乱数を使わない）②毎 tick の ST 回復 `0.33 + 0.008·STA` ③カウンター成功率に `−0.002·(TEC_X − 50)` を足す ④ダメージの係数・作戦の倍率（一発狙い POWER×1.5・クリーン×1.25、プレッシャー ST 消費×0.95、ボディ攻め 相手のボディ係数×1.85）・相性指数 `m = 0.7·s + 1.35·r` は定数。式を変えたら `ENGINE_VERSION` とゴールデン値を更新する（P1-A の係数調整の間は ENGINE_VERSION を 0.x のまま上げてよい）。
- **持ち越しと勝負どころ（GDD §4.1）**: 持ち越しの選択肢を優先して提示し、勝負どころは出さない。提示する 3 つの中身は、提示の時点（回復の後）の状態で決める。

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
export function* reviewIter(variants /* {id, input}[] */, opt /* {n, seedOf:(k)=>number} */) {}
/** 答え合わせの差の判定（GDD §5.7）。d = 変形の勝ち − base の勝ち（勝ち 1・負け 0・引き分け 0.5）の k ごとの列 */
export function diffWithinNoise(d /* number[] */) {} // → {mean, se, within:boolean}。se = 標本標準偏差（N−1）/√N、within = |mean| < max(2·se, 0.02)
```
- 予報は `seedOf(k) = deriveSeed(world,'forecast',fightNo,k)`。答え合わせは**共通乱数**: k 本目はどの変形でも同じ種 `deriveSeed(world,'cf',fightNo,k)`（変形の番号を入れない。GDD §5.7）。どちらも MatchInput を複製してから seed を差し替える（I5: 本番の乱数列に触れない）。
- **誤差の範囲（GDD §5.7）**: 変形ごとに、対の差 d_k の平均 d̄ と SE（標本標準偏差〔N−1 で割る〕／√N）を出し、|d̄| < max(2·SE, 2pt) なら「誤差の範囲」と表示する（`diffWithinNoise`。全部の d_k が同じで SE=0 のときは 2pt の下限が効く）。ユニットテスト: base と同じ条件の変形を計算すると 95% 以上で「誤差の範囲」になる。
- **本数の自動調整（P1-P1）**: 最初の10本の経過時間から 200 本の所要を見積もり、1.5 秒を超えるなら n=100 に減らす。判定は `app/scheduler.js` が行い、`__game.debug.bench()` で測定値を読める。時間分割の 1 区切りは、入場（S09）の間は 8ms、試合が始まった後も計算が残っていれば **4ms** にする（試合画面の fps を守る。guidelines §1.3）。
- **予報の待ち（GDD §5.6。TL-4）**: 入場の演出の間に計算し、演出をタップで飛ばしても予報が終わるまでは「予報を計算中…」の進捗線で待つ。**入場の開始から 3.0 秒**で待つのをやめて試合を始め、予報帯は計算が終わった時点で 0.3 秒のフェードで現れる（値は `config/timing.js`）。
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
export function newSave(worldSeed, seedMode, now, saveId) {}  // 空のセーブ（career=null）。saveId は app が作って渡す（§2.6）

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
- `attachForecast`・`attachReview` は表示用データの添付だけで、ルールに影響しない。`recordPlaytime` も記録だけで、ルールに影響しない（§2.4）。
- `newCareer` のキャリア番号は**コマンドのデータ**（`careerNo`）で渡す。`reduce(save, cmd, ctx)` は殿堂を受け取らないので、`app/` が `hall.seq.careerNo + 1` を計算して入れる（ジャーナルからの再現でも同じ番号になる）。`reduce` は正の整数であることを検証し、その番号で `career.id`・人物の ID を作る（§2 の ID の規約）。殿堂は `careerStarted` イベントを受けて `reduceHall`（純粋）で `seq.careerNo` を更新し、セーブと同じ操作の中で保存する。
- **段階解放（GDD §10.4）は UI の表示だけ**で、core のコマンドは段階によらず受け付ける（bot は初戦からスカウティング・作戦・計量を使う。批評 consistency [23]。GDD 側の明記は企画オーナー）。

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
- **`storageMode` が `'readOnly'` のとき（§5.1）**、store は設定の変更以外のコマンドを受理せず `{type:'rejected', reason:'readOnly'}` を返す（G0 DATA-02）。
- **`reduce` が例外を投げたコマンドは保存しない**（状態は前のまま）。例外は `app/errors.js` に記録してトーストを出し、`console.error` にも出す（プログラムの誤り。guidelines §5.6）。dev ビルドでは state を deep freeze して、UI からの直接の書き換えを検出する。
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
[提示に到達]
   ├ input.choiceMode==='auto'（オート）→ 時計は止めない。by='autoMode'（prompt.autoId）。◆旗とラベル・ティッカーは 04
   ├ ×1、または ×2 で「止める」設定 ON → clock を止め、スロー choiceSlowSec(m) → 下からのシート
   │     制限時間は settings.choiceTimeLimit 秒（null なら時間切れなし）。実時間で数え、一時停止とページ非表示で凍結する。
   │     シートの中に一時停止のボタンを置く（シートが速度ボタンを覆うため。配置は 04。批評 consistency [10]）
   │     タップ → by='user' ／ 時間切れ → by='timeout'（prompt.autoId。時間切れで選ばれるものはシートに出してよい）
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
| ×1 / ×2 | `clock.speed = 1\|2`。計算には影響しない。既定は設定の `speed`（既定 1。自動では変えない＝GDD 付録A-8）。区間ごとに縮むか・下限があるかは §4.5 の決まりに従う |
| スキップ | 1回目で「もう一度タップでスキップ」を 2 秒表示（実時間）、2回目で `runner.skipToEnd()`。残りの tick の G 点を 1.5 秒（実時間）で描き切り、演技・実況・カウントは出さない。最後に決着の演出（KO なら端に触れる演出 0.6 秒）だけ出す |
| ページ非表示・画面ロック・着信 | `lifecycle` の `hidden`/`pagehide`/`freeze` で `clock.pause('hidden')`、選択肢タイマーも凍結。復帰しても `user` の一時停止として残す（GDD §3.11「一時停止のまま戻る」） |
| 間引き | GDD §3.9: `τ(R)/speed ≥ THIN_TAU_SEC`（0.10 秒）なら JAB・ストレートを演技し、COMBO は最後の 1 発で代表させる。未満のときだけ JAB・COMBO の演技 Cue を「小さな閃光＋短い音」に置き換える。POWER・カウンター・クリーンヒット・ダウンは常に演技（§4.5） |

### 4.5 タイムライン（`match/timeline.js`。表示時刻の割り付け。純粋関数。持ち主は T2）
等速（×1）の「試合時刻」（秒）でイベントに開始時刻と長さを割り付ける。値はすべて `config/timing.js` に置き、GDD（v1.2 で入る企画オーナーの回答。演出の時間の表）が正。**タイムラインには ×1 の長さだけを持たせる**（速度は試合の途中で変わるので、倍率は再生の時計が決める）。

**区間ごとの速度の決まり（GDD §1.2・TL-2）**: タイムラインの各区間は `{scale:'full'|'none', minIntervalSec?:number}` を持つ。`PlaybackClock` は今いる区間の決まりで進める: `full` なら speed 倍、`none` なら 1 倍、`minIntervalSec` があれば、その区間の中の刻み（カウントの間隔など）が下限を割らない倍率（`min(speed, 刻み/下限)`）にする。

| イベント | 長さ（×1） | 速度で縮むか | T(R) に含むか |
|---|---|---|---|
| tick | τ(R) = (T(R) − (R−1)·1.0) / (30R)、T(R) = 45 + 3.75·R | 縮む（full） | 含む |
| 打撃の瞬間（ヒットフレーム） | 1 tick に両者が打つとき: 先手 **0.40·τ**、後手 **0.60·τ**。片方だけ・決着の打撃は 0.60·τ。2 つの間が実時間で `HIT_MIN_GAP_MS=60` ms 未満なら先手を前にずらし、`HIT_FIRST_MIN_FRAC=0.15`（15%）より前にはしない | — | — |
| G 点の追加・線の先端 | 線の先端は先手のインパクトで動き始め、後手のインパクトでその tick の G に着く（間は直線で補う。表示だけで状態 G は変えない＝I4）。G 点の確定は 0.60·τ | — | — |
| ラウンド間インターバル（break） | 1.0 秒（回復の線の動き 0.3 秒を含む） | 縮む（full） | 含む |
| ダウンのカウント | `countSec(k, n)`（k＝何カウントで立つか、n＝その試合で何回目のダウンか）: n=1 は **1.2 + 0.26·k**、n=2 は **0.8 + 0.16·k**、n≥3 は **0.6 + 0.13·k** 秒 | 縮む（下限あり: カウントの間隔が n=1 は 0.13 秒、n≥2 は 0.10 秒を割らない） | 含まない |
| KO（10 カウント） | **3.2 秒**（n によらない）→ スタンプ | 縮む（スタンプは縮めない＝none） | 含まない |
| TKO の沈み込み | 0.6 秒 | 縮む | 含まない |
| 判定の発表 | `DECISION_SEC` = **2.4 秒**（判定の試合だけ） | **縮まない（none）**。タップで飛ばせる | 含まない |
| 決着後の余韻 → 結果画面 | 1.2 秒 | 縮む | 含まない |
| 選択肢（手動） | スロー `choiceSlowSec(m)`（m＝その試合で何回目の選択か。1 回目 0.5 秒、2 回目以降 0.3 秒）＋入力待ち（実時間）＋**決定の演出 `CHOICE_DECIDE_SEC`（0.3 秒＝押したボタンが光る 0.12＋シートが下がる 0.18。GDD §1.2・04 §6.6）**。成否の札（0.6 秒）は再生を再開してから◆旗の横に重ねて出す（**止めない**。director の表示だけ）。GDD §1.2、04 §6.6 | スローと入力は縮まない。決定の演出は ×2 で 0.15 秒 | 含まない |
| 選択肢（オート） | 止めない（◆旗とラベル、ティッカー 1.6 秒。04） | — | 含まない（停止 0 秒） |
- 値の出典: **GDD §1.2「停止と演出の時間」の表**（値の正。T-005・T-006 の値を含む）。04 の演出表（§6.2〜§6.4・§6.6）はこの値に合わせる（UI-M5 は 1 回目のダウンに限る形に直す。L-14）。
- **REQ-029（判定試合の演出の時間 120 秒以内。D-044・D-059）**: **考える時間（選択肢の入力の待ち時間）を除いて数える**（G0 REQ-02、D-059）。演出の時間 ＝ T(R) ＋ 選択の停止のうちスロー（`choiceSlowSec(m)`: 1 回目 0.5・2 回目以降 0.3 秒）と決定の演出（0.3 秒）だけ（入力待ちは含めない。成否の札とオートは 0）＋ カウント ＋ 判定の発表。目安は 12R・選択 3 回・ダウン 6 回・すべて k=7 で約 105.4 秒。`sim accept` の QS-08 が `buildTimeline` そのもので R ごとの分布（P95・P99・最大・120 秒超の件数）を出す（sim の中に別の式を書かない。タイムラインの選択の区間は「スロー」「入力待ち」「決定の演出」に分けて持ち、QS-08 は入力待ちを除いて合計する）。超えた試合はシードと内訳を出す。**120 秒を超える試合が出たら、D-044 のとおり演出の側で収める**（値は企画オーナーが決める）。`config/timing.js` の値だけで変えられる。KO などの早い決着は 1 分を下回ってよい（D-045）。
- **時間モデル（P1-T3・REQ-027、`sim time`）は REQ-029 と別**で、選択の停止に入力の平均を含める（手動の 1 回目 **5.6 秒**＝スロー 0.5＋入力 4.8＋決定の演出 0.3、2 回目以降 **5.4 秒**、オートは 0 秒。GDD §1.2）。
- **オートの試合の実時間**（P1-U7）＝ T(R)＋ダウンの演出＋判定の発表（選択の停止 0 秒）。`timeline.test.js` で確かめる。
- **P1-T1 の検査**: 判定まで進んだ試合のタイムラインで「tick と break の長さの合計 = T(R)」（浮動小数の誤差 1ms 未満）をユニットテストし、さらに手動時計で ×1 再生したときの「最初の tick 開始〜最後の tick 終了」から停止（カウント・選択・判定の発表）を除いた時間が T(R)±2 秒であることを E2E で確かめる（E2E-14）。区間ごとの速度の決まりは、×2 で再生したときの各区間の実時間が表のとおりになることをユニットで確かめる。
- カウント中の線の表示値 `G_disp`（GDD §3.7）はタイムラインの count 区間の中で director が計算する（I4: 状態 G は変えない）。
- **間引き（GDD §3.9）**: 演技できるかを、各クリップの下限の長さ（04 §5.3.3: ジャブ 0.10 秒、ストレート 0.12 秒、フック・ボディ・アッパー 0.13 秒）で決める。実効の tick 表示時間 τ_eff（τ(R)÷速度）が `THIN_TAU_SEC`（0.10 秒）以上なら JAB・ストレートは演技し、COMBO は 3 発を最後の 1 発で代表させて演技する。POWER・カウンター・クリーンヒット・ダウンは常に演技する。0.10 秒未満（スキップの描き切りなど）だけ JAB・COMBO を小さな閃光にする。値は `config/timing.js`（クリップの下限は 04 が `poses.js` と一緒に納品）。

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

### 4.8 性能見積り（T2 のベンチで実測して更新する。予算の正は guidelines §1）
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
0. performance.mark('boot:start')。meta（ringline.meta.v1）を読み、bootFail を +1（meta が未来の版なら書かずにメモリだけで数える）
   → bootFail が 2 以上（2 回続けて起動に失敗）、または URL に ?safe=1 があればセーフモード（下記）へ
1. env を判定（iOS/iPadOS/macOS Safari〔webkitItp〕/Android/standalone/inApp/touch/file:/secureContext）。<html> に data-* 属性で付ける
   - standalone ＝ matchMedia('(display-mode: standalone)').matches か navigator.standalone === true
   - webkitItp ＝ iOS か、iPadOS（UA が Macintosh かつ navigator.maxTouchPoints > 1）か、macOS の Safari（G0 r2 DATA-09）
   - ?debug=1 のときだけ window.__GAME_ENV__ を本物の判定の上に重ねる（E2E 用。guidelines §6.2）
2. viewport を初期化（--app-h・セーフエリア・レイアウトモード・tier）。回転とリサイズの購読を開始
3. kv（localStorage）をプローブ → 使えなければメモリ縮退し「保存できない環境です」を常時表示
4. 設定・meta を読む（§9.3 の検証。未来の版なら下の 'readOnly' の判定に入れる。壊れていれば既定値）
5. ImageStore のプローブを**開始だけ**する（IndexedDB → localStorage → メモリ。§7.7）。**完了を待たない**
   （タイトルは画像を使わない。画像が要る画面に入るときに完了を待つ。起動の予算 guidelines §1.2）
6. 読み込みの途中の記録（ringline.import.v1。§9.6）が残っていれば、**このときだけ** ImageStore のプローブの完了を待ち、
   保存の排他（下記）を取ってから、staging なら巻き戻し、committing なら最後まで進める。完了できなければ storageMode = 'importPending'
7. セーブ・殿堂を読む（§9.3: 大きさ → checksum32 → 安全な JSON.parse → 移行 → 検証 → セーブは失敗なら控え）
   → キーごとの状態（ok／absent／broken／future）から保存の状態（storageMode）を決める（下の表。判定は app/boot.calc.js）
8. 画像との参照の整合（QU-02）は、ImageStore のプローブの完了後に裏で確かめる。**孤児の画像の削除は、次をすべて満たすときだけ**:
   storageMode が 'normal'／セーブ・殿堂・設定・meta のどれも broken・future でない／セーブか殿堂の少なくとも一方がある
   （どちらも無いのに画像だけがあるときは消さず、端末診断に「画像だけが残っています」と出す）／画像の記録のキーの世代（gen）が
   今の世代と同じ／一時の id（imp_*）と、読み込みの記録 `ringline.import.v1` に載っている id・キーは常に除く（G0 DATA-02 ②、r2 DATA-02・08）
9. store・router・loop・audio（未開始）を作る。window.__game を公開
10. 音声の解除待ちを登録（最初の pointerup/touchend/click/keydown で AudioContext を作って resume。§8.2）
11. storageMode が 'normal' 以外、または殿堂が broken なら S01 タイトルへ（下の表の出口を出す。試合の再開も「つづきから」も出さない）。
    meta.playFail が 2 以上なら、自動の再開に入らず S01 タイトルでセーフモードを案内する（CK-G0-01）。
    そうでなく career.phase==='fight' なら試合の再開へ。それ以外は S01 タイトルへ。backupAdvice を計算して案内を出す（§7.8）
12. 最初のシーンが入力を受け付けたら performance.mark('app:ready')、__game.ready を解決、meta.bootFail を 0 に戻す
```
- **実装の順序（P1-A のタスク分割。`docs/tech/tasks/P1-A_tasks.md` §4 ①）**: T1 の `boot.js` は手順 0 の mark、手順 1〜3・5・9 と、手順 12 の mark と `__game.ready` の解決だけで、**meta を読まず書かない**（手順 0・12 の bootFail、手順 4・6・7・8・11、セーフモードは入れない。手順 10 の音の解除待ちは T7a）。G0 第 3 回の r3 DATA-01（未来の版の readOnly で meta を書かない決まりと、手順 0 の bootFail の保存の食い違い）を直してから、保存を実装するタスク（T4a か T4b）で作る。
**保存の状態 `storageMode` とキーごとの状態（G0 DATA-02、r2 DATA-01・02・08。`store.getState().storageMode`、`__game.state()` で読める）**
| 状態 | なる条件 | 止めるもの | 出口（タイトルに出すもの） |
|---|---|---|---|
| `'normal'` | 下のどれでもない | — | — |
| `'readOnly'`（未来の版） | セーブ・殿堂・設定・meta の**どれかが未来の版**（schema・v が現行より新しい） | **すべての書き込み**（設定と meta も書かない。bootFail はメモリだけで数える）、ローテーション、新しい人生、試合の再開と「つづきから」、画像の取り込みと削除、孤児の画像の削除 | 「このデータは新しい版で作られました。新しい版で開くか、書き出してください」。生のデータの書き出し `exportRaw()`（§9.6）。「データを読み込む」（生の書き出しを済ませた確認の後。読み込むと今のデータは置き換わる） |
| `'readOnly'`（セーブが壊れた） | セーブの**本体と控えの両方**が読めない | 同上（設定と meta は書いてよい） | 「セーブが壊れています」。生のデータの書き出し、「データを読み込む」、生の書き出しの後に「セーブを初期化する（殿堂は残す）」（P3-D1） |
| `'importPending'` | 読み込みの途中の記録が残り、完了できなかった（§9.6） | 同上。一時の id・一時のキーは消さない（S19 の画像の削除・全削除も止める） | 「読み込みが完了していません」。「もう一度試す」、「画像を除いて完了する」（読み込んだセーブの user の肖像は標準絵に戻し、一時の画像を捨てる。空きができる）、生のデータの書き出し |
| `'memory'` | kv がメモリに縮退（localStorage が使えない） | 孤児の画像の削除（IndexedDB に前の画像が残っていても、メモリのセーブが参照していないだけのため） | 「保存できない環境です」（常時） |
| （殿堂だけが壊れた） | セーブは読めたが、殿堂が読めない（殿堂には控えが無い。§9.1） | storageMode は 'normal' のまま。ただし出口を選ぶまで殿堂への書き込み（引退・新しい人生）と「つづきから」を止める | 「殿堂（記録）が読めません」。殿堂の生の文字列を `ringline.hall.v1.broken` に退避して書き出し、「**殿堂を初期化してセーブを続ける**」（セーブは消さない。r2 DATA-01）。初期化のときの `seq.careerNo` は、セーブの career.id・ImageStore の画像の id（img_c<N>_…）・退避した殿堂から読める番号の最大値＋1 にする（番号を 1 に戻して画像を上書きしない。第 1 回 DATA-08） |
- 未来の版の 'readOnly' は、配信を前の版に戻したとき・PC の file:// で古いコピーを開いたときに起きる（DATA-02 の経路）。新しい版のセーブを失う事故を防ぐ。キーの世代が違う（新しい版が ringline.save.v2 に保存した）場合も、古い版から見ると v1 のキーは「無い」だけなので、画像の記録の世代（`ImageRecord.gen`）を見て、ほかの世代の画像は消さない（r2 DATA-08）。
- **保存の排他**（r2 DATA-02 ⑥）: 読み込み（§9.6）と、起動の手順 6 の後始末は、`navigator.locks.request('ringline-storage', …)` で排他にする。`navigator.locks` が無い環境（http など）では、localStorage の貸し出し（`ringline.lock.v1 = {tabId, until}`。10 秒ごとに延長）で代える。排他を取れない起動は、「別の画面で読み込み中です」と出して待つ。
- **セーフモード**（起動・再開の失敗が続くとき。TR-13、DATA-10、r2 DATA-06、guidelines §3）: 最小の画面（DOM だけ。Canvas・音・ImageStore を使わない）で「起動に問題があります」と、**壊さない操作を先に**出す: ①もう一度起動する ②生のセーブを書き出す ③控え（`.prev`）と入れ替える（本体は消さずに入れ替える。§9.7）。壊す操作（④セーブを初期化する。殿堂は残す）は最後に、確認つきで出す。どれかを選んだら bootFail・playFail を 0 に戻す。入る条件:
  1. `bootFail` が 2 以上（起動の処理そのものが続けて落ちる）。
  2. **`playFail` が 2 以上**（DATA-10 ①、r2 DATA-06）: セーブを使って遊び始めた後に、`app/errors.js` が `reduce`・試合の再開・再生の**例外を記録したら、その場で meta へ +1 して保存**する（例外の無い「開いて見るだけ」では増えない）。**0 に戻すのは `commitFight` か `newCareer` が受理されて保存に成功したときだけ**（とセーフモードの出口を選んだとき）。試合中の `recordChoice`・`recordPlaytime`・`attachForecast`・`attachReview`・そのほかのコマンドの保存の成功では戻さない（`commitFight` の `reduce` で例外になるセーブでも、選択のたびに 0 に戻って 2 に届かない、を防ぐ。r2 DATA-06 ③）。2 以上なら、試合の自動の再開に入らず、タイトルでセーフモードを案内する（強制はしない。手順 11）。
  3. 同じ起動の中で `reduce` か試合の再開の例外を 2 回記録したら、トーストでセーフモードを案内する。試合の再開の画面でも、例外を記録したらセーフモードへの導線を出す。
  4. URL に `?safe=1`、または S19 の端末診断の「セーフモードで開く」。端末診断には「控えと入れ替える」「生のセーブを書き出す」を常に置く。
- `navigator.storage.persist()` は起動では呼ばない。**最初の書き出しか最初の画像の保存の操作の中で** 1 回だけ要求する（§7.8、guidelines §4.7 T2）。
- テスト（P1 の DoR に入れる。DATA-02 ⑤・DATA-10 ④・r2）: ユニット（`save.test.js`・`boot.calc.test.js`）と E2E（E2E-20・21・24）に次を足す。①schema+1 のセーブ・殿堂・設定・meta で起動しても、画像が消えず、どのキーも書き換わらず、「はじめる」も出ない ②本体と控えの両方が壊れたセーブで 'readOnly'、生の書き出しの後にだけ初期化・読み込みができる ③殿堂だけが壊れたとき、セーブを消さずに「殿堂を初期化してセーブを続ける」に進め、careerNo が戻らない ④kv がメモリ・セーブも殿堂も無いのに画像だけある・ほかの世代の画像があるときに、孤児の削除が起きない ⑤再開の直後・commitFight で例外になるセーブを注入すると、**その間に `recordChoice` の保存が何度成功しても** 2 回目でセーフモードが案内され、開いて閉じるだけでは案内されない ⑥読み込みの記録が残ったまま完了できないと 'importPending' になり、一時の画像が消えない。保存の状態の決め方は `app/boot.calc.js`（純粋）に置く。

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
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-<ビルドで計算>'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; connect-src 'none'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; manifest-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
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
- **CSP（ADR-0006、guidelines §4.2 が正）**: 外部への通信（fetch・画像・フォント・フォーム送信）をブラウザ自体に禁止させる。「外部送信なし」（00・P1-E2・P1-D2）を構造で保証する。`<meta charset>` を head の最初、CSP メタをその次に置き、どの script・style・link よりも前にする。**スクリプトは `'unsafe-inline'` にせず、インラインの `<script>` 1 本の SHA-256 をビルドで計算して書く**（注入された `<script>`・インラインのイベント属性・`eval`・`new Function` は動かない）。`style-src` は `'unsafe-inline'` のまま。音は WebAudio の合成だけなので `media-src 'none'`、Worker は使わないので `worker-src 'none'`。dev ビルド（`--dev`）だけ、ライブリロードのために `connect-src 'self'` とライブリロード用スクリプトのハッシュを足す（本番の dist には入らないことを `lint` で検査）。
- **マニフェスト**: `{"name":"リングライン —拳で描く人生曲線—","short_name":"リングライン","display":"standalone","orientation":"portrait","background_color":…,"theme_color":…,"icons":[{"src":"data:image/png;base64,…","sizes":"192x192"},{"src":"…","sizes":"512x512"}]}` を data URI でインライン化。`start_url`・`scope` は書かない（data URI 基準の相対 URL は解決できないため。仕様上、省略すると文書の URL が使われる）。Android Chrome が data URI のマニフェストを受け付けるかは、Android の実機が無いので確かめない（D-043。Chromium のエミュレーションで読み込みのエラーが無いことだけを見る）。受け付けない場合も「ホーム画面に追加」（ブラウザのショートカット）は使える。iOS は `apple-*` メタとアイコンで動く。Service Worker は使わない（GDD §10.1）。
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

**(3) レイアウトモードと回転（`platform/viewport.js`。計算は `ui/match/layout.calc.js`）**
判定の正は **GDD §10.1「向き・レイアウトの判定」の行**（3 文書の正。批評 consistency [0]）。上から順に判定し、最初に当てはまったものにする。
| 順 | モード | 条件（CSS px） | 内容 |
|---|---|---|---|
| ① | `rotate-hint` | タッチ端末（`pointer: coarse`）かつ 横向き（幅＞高さ）かつ 高さ < 500 | 「縦向きでどうぞ」の案内（閉じるボタンあり）。幅が 900 以上の横向きスマホ（915×412 など）もここ |
| ② | `wide` | 幅 ≥ 900 かつ 幅/高さ ≥ 1.3 かつ 高さ ≥ 600 | PC 横長（GDD §10.6、04 §4.7.4）。高さ 600〜719 も縮小せず、下の高さの配分の式で収める（多くのノート PC の実効の高さ。G0 UX-02）。タッチの iPad 横 1180×820 もここ。他の画面は中央 480px カラム |
| ③ | `wide-scaled` | 幅 ≥ 900 かつ 幅/高さ ≥ 1.3 かつ 高さ < 600（PC の小さいウィンドウ） | 横長レイアウトを **1024×600** を基準に等倍率で縮小（倍率 = min(幅/1024, 高さ/600)。G0 UX-02） |
| ④ | `portrait` | 上のどれでもない | 縦レイアウト（幅 480px〔試合は 560px〕を超える分は中央に寄せる。820×1180 など）。見えている高さが 500 未満のマウス端末は tier X を高さに合わせて縮小 |
- **案内を閉じた後**（①）: 試合画面は横長レイアウトを高さに合わせて縮小（③と同じ）、ほかの画面は 480px の中央カラム（縦スクロール）で表示する。案内は回転し直せば再び出る（GDD §10.1。03 v1.2 の R-1 は解決）。
- **横長の試合画面の高さの配分**（`ui/match/layout.calc.js`。04 §4.7.4 と同じ式。G0 UX-02）: H は見えている高さ（③では 600）。ボクサー＝clamp(0.25H, 120, 180)、下部（チップ・速度・ミュート）＝64、中央の固定部＝120（ティッカー 24・採点帯 24・実況 2 行 56・余白 16）、グラフ＝H − ボクサー − 120 − 64（最小 260）。H ≥ 600 ならグラフは 266 以上（H=600 でボクサー 150・中央 386・下部 64）で、速度ボタンの帯ははみ出さない。左右パネルの高さは中央（固定部＋グラフ）と同じ。
- 縮小表示（③と、案内を閉じた後）は、タップ領域 44px の検査（P1-M2・04 UI-T1）の対象外（`__game.hitRegions()` は縮小中であることを返す）。
- **試合画面の段（tier）**は 04 §5.1 が正（GDD §10.5、TL-3）: `H_avail = visualViewport.height − safe-top − safe-bottom` で、N（≥760）／C（600〜759）／X（500〜599）。各領域の高さの式は 04 §5.1 の表、±8px のヒステリシス、tier の切り替えは 200ms のフェード。tier C を主な形として扱う（Safari のタブ表示。GDD §10.1・§10.5）。03 v1.0 の `portrait-compact`（残り < 600px）は廃止。
- `ResizeObserver(#app)` と `visualViewport.resize`・`orientationchange` を 1 本にまとめ、100ms の間引きで `layout` を更新 → `router` が現在のシーンの `resize(layout)` を呼ぶ。Canvas はその時点で作り直す（§6.2）。
- 画面の向きの固定（Screen Orientation API）は iOS で使えないので使わない。
- E2E の検査サイズ（P1-M6・E2E-12。GDD v1.2 §12.2）: タッチの横向き 844×390・915×412・932×430・926×428（→ ①）、マウスの 1366×768・1366×640・1280×600・1024×640（→ ②。速度ボタンの帯を含めてはみ出さない）、マウスの 1100×560（→ ③）、タッチの 1180×820（→ ②）、820×1180（→ ④ 中央寄せ）。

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
- 目標と測り方は guidelines §1.3（中位相当＝Chromium の CPU 4 倍で平均 45fps 以上・最悪 1% のフレーム時間（p99）33ms 以内、目標 50fps、低位相当＝CPU 6 倍の軽量モードで 30fps 以上）。Android の実機は無いので、P1-P1 は CPU 低速化の値で判定する（D-046、ADR-0014 §6）。`__game.debug.fps()` で E2E からも読む。
- 試合が始まった後も予報・答え合わせの計算が残っているときは、時間分割の 1 区切りを 4ms にする（§3.4）。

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
- 実況テロップ（**1行・全角20字**・1.6 秒に1行まで。帯は常に 1 行で折り返さない。GDD §3.9、TL-3）、理由ティッカー（1行。tier X でも実況と別の行。**直近の実時間 2 秒に再生した tick の `TickFrame.reason` を cause ごとに |dGhp|＋|dFlow| で合計し、最大の要因を出す**。出したら実時間で 2.2 秒以上保つ〔×1・×2 とも〕。選ぶのは `match/commentary.js`、時刻は PlaybackClock の実時間。GDD §3.9・§10.5、04 §5.5、G0 UX-01）、カウントの大きな数字、ラウンド開始の帯。`textContent` だけで更新（innerHTML 禁止）。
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
 * @param {{sizeClass:'L'|'M'|'S'|'XS', uid?:string, phase?:1|2|3}} opts
 *   // sizeClass は 04 §10.9 の表示サイズ区分（viewBox の切り出し・線の倍率・XS で省くパーツ）。uid の既定はパーツ値と区分の hash32 の16進
 * @returns {string}  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="…">…</svg>'（正方形。04 §10.9）
 */
export function buildPortraitSvg(parts, opts) {}
```
- 重ね順は GDD §10b.1（背景 → 後ろ髪 → 首・肩・服 → 耳 → 輪郭 → 影 → 年齢線 → 傷 → 鼻 → 口 → 目 → 眉 → ヒゲ → 前髪 → アクセサリ → 主線の強調）。髪は「後ろ髪」と「前髪」の2関数を持つ。
- ハッチングの `<pattern>` などの id には `uid` を付ける（同じ文書に複数の SVG を置いても衝突しない。`<img>` 表示なら文書が分かれるので元々衝突しないが、Canvas 合成やインライン利用に備える）。
- **表示区分（批評 consistency [8]。テックリードの決定）**: 04 §10.9 のとおり、表示サイズの区分（L／M／S／XS）ごとに別の SVG を作る（区分ごとに viewBox の切り出し・線の倍率・省くパーツが違う）。DOM の表示は §7.5 の data URI の `<img>` を使い、04 §10.10 の Canvas の手順は Canvas に描く用途だけにする。
- **決定性**: 同じ parts・同じ区分 → 同じ文字列（数値は小数第2位で丸めて文字列化）。ユニットテストで「全プリセット × 全区分の SVG 文字列の hash32」をゴールデン値として固定し、意図しない絵柄の変化を検出する（04 の絵柄更新時はゴールデン値を更新）。1 枚の SVG 文字列は 12KB 以下（UI-P3）。
- 組み合わせ数の検査: `PART_KINDS` の variants 数から「輪郭×髪型×目×眉×口 ≥ 数千」をテストで確認（GDD C-8 の下限）。

### 7.4 NPC・子の顔の決まり方
- `randomParts(createRng(deriveSeed(world,'face',charId)), role)`: 各パーツを役割の重みで `rng.weighted` で選ぶ（パーツの種類順 = `PART_KINDS` の順に引く）。
- **生成したパーツ値は NPC と一緒にセーブに保存し、以後は再生成しない**（GDD §10b.5。生成器を更新しても既存の顔は変わらない）。P1-D3 は「オファー・試合・年表・再戦で `npcs[id].portrait.parts` が同一で、**同じ表示区分なら** SVG の hash も同一」を E2E（E2E-09）とユニットで検査。
- NPC のパーツは編集できない（エディタにパーツの欄を出さない。ユーザー画像の設定と「標準絵に戻す」だけ）。対戦相手への設定の導線は GDD §10b.4-8（オファーの詳細 S04・結果 S12・年表の試合の行）、受け入れ基準は P1-D4（E2E-32）。技術は `setPortrait`（§2.4）で受ける（批評 consistency [15]。03 v1.2 の R-3 は解決）。
- **選手プール（GDD §7.1）**: クラスごとに 8 人の NPC を保持し、オファーの相手はプールから引く（条件から ±3 を超えて離れる者しかいなければ新しく生成）。勝ち越した NPC は上のクラスへ移り、空いた枠は派生シード `npc` で補充する。リベンジ（負けた相手が 2〜3 サイクル以内に確率 0.5 で再び出る）と同期（デビュー戦の相手）は `Offer.tags`（`'revenge'`・`'peer'`。Phase1 から使う）で表す。実装は `core/career/opponents.js`、プールの状態は `Career.pools`（§2.4）に保存する。B-29 で監視。**Phase1 の範囲に入れる（D-057）**。P1-C の前半が膨らんだ場合の削る順は、会長のひとこと → 称号（D-057）で、選手プールは削らない。
- 子（P3）: 親A 45%・親B 45%・ランダム 10%（派生シード `child`）。親がユーザー画像でも保持している `parts` から継ぐ。

### 7.5 表示とキャッシュ（`portrait/render.js`、`ui/components/portraitImg.js`）
| 用途 | 方式 | キャッシュ |
|---|---|---|
| DOM の肖像（全画面の 20〜160px） | `<img src="data:image/svg+xml;charset=utf-8,…">`（SVG 文字列を `encodeURIComponent`）。区分（§7.3）ごとに 1 枚の URI を作り、同じ区分のサイズで使い回す | キー = パーツ値の hash32＋区分。LRU 128 件（文字列なので軽い） |
| Canvas に描く肖像（人生グラフのピン 20px など。P2） | 上の `<img>` を `drawImage` → `createImageBitmap` でサイズ別に保持 | キー = hash＋サイズ×DPR。LRU 64 件（GDD §10b.6）。破棄時に `bitmap.close()` |
| ユーザー画像 | ImageStore の `bytes` → `Blob` → `URL.createObjectURL` | id ごとに1つ。差し替え・削除で `revokeObjectURL` |
- GDD §10b.6 の「表示サイズごとに SVG→Canvas→ImageBitmap」は、DOM 表示ではベクターのまま `<img>` に渡す方が軽く鮮明なので、**Canvas に描く用途だけ**に適用する（§15 Q-07）。ランキング13人の一覧も `<img>` 13個で1フレーム以内に出る（SVG のラスタライズはブラウザがスレッド外で行う）。
- `portraitImg(character, size)` は `mode==='user'` で画像が見つからない（削除・別端末・読み込み失敗）とき、標準絵に自動で戻して小さな「!」を出す（壊れたまま表示しない）。

### 7.6 ユーザー画像の取り込みパイプライン（`platform/imagePipeline.js`＋`ui/crop/cropper.js`）
| 段階 | 実装 | 注意・ブラウザ差 |
|---|---|---|
| 1. 選ぶ | 非表示の `<input type="file" accept="image/*">` を、ボタンの `click` 内で `input.click()`（ユーザー操作の中で開く）。`capture` 属性は付けない（iOS・Android でカメラロール／カメラ／ファイルを選べるように） | iOS は HEIC を JPEG に変換して渡すと GDD にあるが、**スパイク S-5 で実機確認**。Android で HEIC を選ばれて読めない場合は段階2の失敗として扱う |
| 2. 検査（guidelines §4.5 I1〜I3、ADR-0009） | `file.size > 20MB` → 断る。**先頭のバイトで形式を判定**（JPEG・PNG・GIF・WebP・BMP・AVIF・HEIC。`file.type` と拡張子は信じない。SVG・テキスト・不明は断る）。**ヘッダーから寸法を読み**、幅か高さが 16,384px 超、または 6,400 万画素超なら断る（読めない形式はデコードを試す）。判定とヘッダーの読み取りは `platform/imageSniff.calc.js`（純粋。ユニットテスト） | 受け入れ基準は GDD・06 §15.2 の REQ-056（ADR-0013）: PNG・JPEG・WebP・GIF（1 枚目）は全端末、HEIC は iOS で保証 |
| 3. デコード | `URL.createObjectURL(file)` → `new Image()` → `await img.decode()`（**10 秒で打ち切る**）。失敗したら `createImageBitmap(file)` を試す。両方失敗 →「この画像は読み込めませんでした」（理由つき。例外を外に漏らさない） | **EXIF の向きは `<img>` に任せる**（現行ブラウザは `image-orientation: from-image` が既定で、`drawImage(img)` も向きを適用する）。`createImageBitmap` の `imageOrientation` オプションはブラウザ差があるので主経路にしない。実機で S-5 確認 |
| 4. 作業用に縮小 | 長辺 2048px 以下の作業 Canvas に1回だけ描き、`img.src=''`・`revokeObjectURL` で元画像を手放す | 4800 万画素の写真をそのまま Canvas に描くと iOS の画素上限（16.7M）とメモリで落ちる。2048 なら 16MB 程度 |
| 5. トリミング | 280×280 の枠に作業 Canvas を CSS transform（`translate`・`scale`・`rotate(90°単位)`）で表示。状態 `{scale, tx, ty, rot}`。1本指で移動、2本指でピンチ（Pointer Events）、スライダー・±ボタン（44px）・90°回転ボタン。拡大率の下限 = 枠を埋める倍率、上限 = 切り出し元が 256px 以上残る倍率。枠の外は暗く | `touch-action:none` を枠に付ける。iOS の Safari で、ピンチがページの拡大に化けないこと（E2E では検査しにくいので実機チェックリストに入れる） |
| 6. 切り出し・縮小 | 256×256 の Canvas に、変換の逆算で作業 Canvas の該当範囲を描く。縮小率が 2 倍を超えるときは半分ずつ段階的に縮める（ギザギザ防止）。`imageSmoothingQuality='high'`。先に背景色で塗る（透過 PNG が黒くならないように） | — |
| 7. エンコード | `canvas.toBlob(cb,'image/jpeg',q)`。q = 0.85 → 48KB を超えたら 0.75 → 0.65。`toBlob` が無い／null なら `toDataURL` から変換。結果の `blob.type` が `image/jpeg` であることを確認 | **WebP は使わない**（Safari は WebP のエンコードに対応していない版があり、PNG が返ってくる）。JPEG は全ブラウザで同じ API で動く。256×256 は通常 15〜35KB で P1-D2（50KB 以下）を満たす |
| 8. 保存 | `ImageRecord{id:'img_<人物 ID>', mime, bytes:ArrayBuffer, w:256, h:256, createdAt, hash}` を ImageStore に put（上限の検査を先に。同じ id は上書き）→ `store.dispatch({type:'setPortrait', charId, portrait:{…mode:'user', imageId}})` | 画像を先に保存し、成功してからセーブを書き換える（逆順だと「画像の無い user モード」が残る）。**元のファイルのバイト列は保存しない**（必ず Canvas で描き直した JPEG だけ。EXIF の位置情報などを残さない＝I5） |
| 9. 差し戻し | 確認ダイアログ → `setPortrait`（mode:'gen'、imageId:null）→ セーブと殿堂のどこからも参照されなくなった画像だけ ImageStore から delete（§2 の ID の規約） | パーツは保持しているので元の顔に戻る（P1-D2） |
- リングの色（GDD §10b.4-7）: `mode==='user'` の人物がボクサーなら、エディタで肌・髪（なし含む）・トランクスの色見本（44px）と、**髪の形（9 種。GDD §10b.4）**を選ばせる。既定はそれまでの標準絵から導いた値（§2.2 の不変条件）。
- トリミングの拡大率の上限は「切り出し元が 256px 以上残る倍率」（03 の式。小さい画像を引き伸ばしてぼやけさせない。批評 consistency [11]。04 §4.15 の「×4」はこれに合わせる）。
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

### 7.8 容量の上限と、iOS の保存の削除・ホーム画面のアプリへの移し方
**容量の上限**（正は guidelines §1.6。値は `config/storage.js`・`config/budget.js`）
| 項目 | 上限・扱い |
|---|---|
| ユーザー画像 1 枚 | 256×256 の JPEG。保存の目標 48KB、受け入れ基準 50KB（P1-D2）、書き出しファイルの読み込みでの許容 64KB |
| 画像（IndexedDB） | **100 枚以下かつ合計 5,000,000 バイト以下**（80 枚で警告）。`put` の前に `usage()` で検査し、超えるなら保存せず `{ok:false, reason:'limit'}` を返す。画面は「あと 0 枚」を出し、標準絵のまま続けられる（GDD §10b.4） |
| 画像（localStorage 縮退時） | 合計 1,000,000 文字以下（GDD §10b.4 の「2MB」は使わない。GDD §10b.4） |
| localStorage の全体 | 2,500,000 文字を安全な予算とする（実効の上限はスパイク S-2） |
| セーブ本体 | 400,000 文字未満（警告 300,000）。控え（`.prev`）を含めて 800,000 文字。読み込み時に 1,000,000 文字を超えるものは壊れたデータとして扱う |
| 殿堂 | 200,000 文字未満（読み込み時の拒否は 500,000 文字超） |
| 設定・meta | 各 4,000 文字未満（拒否は 16,000 文字超） |
| 書き出しファイル | 画像 10 枚で 1MB 以下、100 枚で 8MB 以下。読み込める上限 20MB |
- 見積り（03 v1.0）: Phase1 のセーブは約 100K 文字（NPC 60人×0.6K、試合 25件×1.5K、他）、Phase3 の 3 世代で約 300K。10 世代の大きさは QS-05 で測る。

**iOS の 7 日削除（I-014・QR-009）とホーム画面のアプリへの移し方（I-035・QR-049）**: 方針と受け口の正は guidelines §4.7（T1〜T6 と「技術側の受け口」「ホーム画面のアプリへの移し方」）、ADR-0004 の追補。文言と出す時機は企画オーナーが 04 で決める（GDD §10.7、申し送り L-15）。実装の要点:
- 判定は純粋関数 `core/backup.js` の `backupAdvice(meta, save, env, nowIso)`。返す値: `installHint`（ホーム画面への追加の案内）、`installFlow`（`'exportFirst'`＝セーブがあれば先に書き出しを求める／`'direct'`）、`importHint`（ホーム画面のアプリの初回起動で、読み込みを案内。**条件は「standalone かつ セーブが無い かつ 殿堂のキャリアが 0 件 かつ `meta.standaloneIntroAt` が null かつ `meta.lastExportAt` が null」**。meta そのものが空かどうかは見ない〔起動の手順 0 で bootFail を書くため〕。殿堂は最初の `newCareer` で初めて作って保存し、起動では作らない〔無い＝0 件〕。DATA-04）、`transferredNotice`（移した後の Safari 側に「ここのデータは更新されません」）、`exportPrompt`（書き出しの促し。理由: 初回の 3 試合の後・キャリアの終わり・殿堂入り・最後の書き出しから 7 日以上かつその後 3 試合以上・**一度も書き出していない（通算 3 試合以上なら、セッションの最初のホームで毎回 1 行出し、閉じても翌日また出す。DATA-07 ①）**）、`unsavedFights`（最後の書き出しから進んだ試合数。一度も書き出していなければ通算の試合数。ホームに常に小さく「未保存 8 試合」のように出す。DATA-07 ②）、`persistAsk`。しきい値は `config/backup.js`。
- 記録は `ringline.meta.v1`（§2.6 `BackupMeta`）。meta が無い（削除の後）のは「一度も書き出していない」と同じに扱う。タイトルには「データを読み込む」を常に置く。
- **記録はセーブに結びつける**（r2 DATA-05）: meta の `exportFor` に、最後に書き出したセーブの `saveId`（§2.6。新しい人生ごとに作る）を持つ。`exportFor` が今のセーブの `saveId` と違えば（削除の後の新しいセーブ・古いファイルの読み込みの後など）「このセーブは一度も書き出していない」と扱う。`promptedReasons` もセーブごと（`{[saveId]: string[]}`）にし、「最初の 3 試合の後」はセーブごとに 1 回。読み込みが完了したら、`lastExportAt`・`lastExportFightNo`・`exportFor` を読み込んだファイルの値にする（§9.6 g。移したばかりのデータに「未保存」と出さない）。
- `navigator.storage.persist()` は、最初の書き出しか最初の画像の保存の**操作の中で** 1 回だけ要求し、結果を meta と端末診断に出す（許可されても削除の対象外になるとは保証されない前提で設計する）。`navigator.storage` が無い（http・古い版）ときは `'unsupported'`。
- WebKit（iOS・iPadOS・macOS の Safari。`env.webkitItp`）ではホーム画面のアプリと Safari の保存領域が**分かれるものとして扱う**。移す手段は書き出し → 読み込みだけ。ホーム画面のアイコンを消すと、そのアプリのデータも消えると考えて案内する。7 日削除も同じく WebKit の方針なので、ホーム画面への追加の案内・`installFlow:'exportFirst'`・`transferredNotice`・`importHint` の条件は `env.webkitItp` で判定する（iPadOS 13 以降の Safari は Mac の UA を名乗るので、UA が Macintosh かつ `navigator.maxTouchPoints > 1` を iPadOS とみなす。macOS 向けの文言は 04。r2 DATA-09）。Android は同じ保存領域と理解しているが未確認（実機なし）なので、移し方の案内は出さない。
- テスト: `backupAdvice` のユニット（環境・保存領域・記録の組み合わせ）、E2E-26（QE-12。起動前の環境の偽装は `window.__GAME_ENV__`）、実機 DEV-06（ホーム画面から起動・persist の結果）と DEV-13（Safari → ホーム画面のアプリの移し替え。Web Share に https が要るので I-025 の環境で）。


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
- 設定「マナーモードでも鳴らす（iPhone）」（`iosPlayback`、既定 OFF。GDD §11.1）を ON にしたら、`navigator.audioSession` があれば `type='playback'` にする（Safari 16.4+）。**`'audioSession' in navigator` で機能検出し、無ければこの設定を出さない**（http で使えない場合も、これで自然に隠れる）。挙動と https の要否は実機スパイク S-6 で確かめる（I-025 の環境。TL-7）。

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
| `ringline.save.v1` | `{sum, body}`（body = SaveData の JSON 文字列、sum = checksum32(body) の16進。§9.2） | 受理したコマンドごとに保存 |
| `ringline.save.v1.prev` | 1 つ前に正常に保存できた `{sum, body}` | 本体が壊れたときの復旧用 |
| `ringline.hall.v1` | `{sum, body}`（HallData） | セーブを削除しても残す（GDD §9.3） |
| `ringline.settings.v1` | Settings の JSON | 壊れていたら既定値 |
| `ringline.meta.v1` | `BackupMeta`（§2.6） | 端末ごとの案内の記録と起動の失敗の回数。書き出しファイルには入れない |
| `ringline.img.<id>` | 画像（`ls` 縮退時のみ） | §7.7 |
| IndexedDB `ringline` / `images` | ImageRecord | §7.7 |
- キー名の `v1` は「キーの世代」で、通常の形式変更は中の `schema` 番号とマイグレーションで扱う。キーの世代を変えるのは、移行できない全面改訂のときだけ。
- file:// の Chrome では localStorage が「すべてのローカルファイルで共有」されるため、キーは必ず `ringline.` で始める。

### 9.2 書き込み（`platform/saveStore.js`）
```
save(saveData):
  storageMode が 'normal'・'memory' 以外なら何も書かない（{ok:false, reason:storageMode}。§5.1。未来の版の 'readOnly' では設定と meta も書かない）
  body = JSON.stringify(saveData)          // 値の検査（NaN・Infinity・undefined があれば dev では throw、本番はログして続行）
  if body.length > SAVE_WARN_CHARS(300K) → 警告ログ。> SAVE_MAX_CHARS(400K) → 警告を画面にも（guidelines §1.6）
  if body.length > SAVE_REJECT_CHARS(1,000,000) → 書かない（{ok:false, reason:'tooLarge'}。読み込みで拒否する大きさのものは書かない。r2 DATA-01 ④）
  try: cur = localStorage['ringline.save.v1']
       cur があり、checksum32(cur.body) === cur.sum（本体が正しい）、かつ cur の schema が現行以下のときだけ → localStorage['ringline.save.v1.prev'] = cur
       localStorage['ringline.save.v1'] = JSON.stringify({sum: checksum32(body), body})
  catch (quota): .prev を消して再試行し、「控えを消しました」を警告 → それでも失敗なら PersistResult{ok:false, reason:'quota'}
```
- `setItem` は同期でキー単位に原子的（途中まで書かれることはない）。チェックサムは「別ツールでの手編集・読み込み途中の破損・ブラウザ不具合」を検出するため（改ざんの防止ではない。guidelines §4.4 V6）。
- **`checksum32` を使う**（`hash32` は ASCII 以外を throw するので、日本語の名前を含むセーブでは使えない。ADR-0004、TR-03）。殿堂（`ringline.hall.v1`）も同じ。
- 壊れた本体で正常な控えを上書きしないため、ローテーションは本体のチェックサムが正しいときだけ行う（TR-14）。
- 容量不足の判定は `name === 'QuotaExceededError'`・`code === 22`・Firefox の `NS_ERROR_DOM_QUOTA_REACHED`（1014）をまとめて `quota` にする（guidelines §4.6 S2）。
- 書き込みの時間の予算は guidelines §1.4（Phase1 10ms、Phase3 30ms）。
- **書き込みの上限は読み込みの拒否の上限と同じ値**にする（`config/storage.js` の 1 か所。読めなくなるものを書かない）。殿堂は、書く前に警告の値（200,000 文字）を超えたら、古いキャリアから順に `thumbs`（縮小図）を外して詰める。それでも拒否の値（500,000 文字）を超えるなら書かず、書き出しを促す（r2 DATA-01 ④）。

### 9.3 読み込みと破損の扱い（検証の規則の正は guidelines §4.4 V1〜V8、ADR-0009）
```
load():
  raw = localStorage['ringline.save.v1']
  0. raw の長さが上限（1,000,000 文字）を超える → 壊れたデータとして 3 へ
  （キーごとに状態を ok／absent／broken／future に分ける。どの状態から storageMode をどう決めるかは §5.1 の表）
  1. safeJsonParse(raw) → {sum, body} → checksum32(body) === sum を確認
  2. safeJsonParse(body) → migrate(data)（§9.4。各段の出力を検証）→ validateSave(data)（許可リスト方式。型・有限の数・整数・列挙・値域・
     文字列の長さ・ID の正規表現〔§2〕・配列の長さ・参照の整合・リングの色の不変条件〔§2.2〕）→ 検証済みの値だけで新しいオブジェクトを組み立てる
  3. 1〜2 のどこかで失敗 → '.prev' で 0〜2 を試す → 成功なら「直前の状態に戻しました」を表示
  4. 両方失敗 → セーブは broken。壊れた raw を 'ringline.save.v1.broken' に退避（1件だけ。容量が足りなければ退避しない）→ storageMode = 'readOnly'。
     出口は §5.1 の表（生の書き出し、読み込み、生の書き出しの後の「セーブを初期化する（殿堂は残す）」。P3-D1）
  5. schema が現行より新しい（新しい版で保存されたデータを古い版で開いた）→ 読み込まず、storageMode = 'readOnly'。
     「新しい版のデータです」と生のデータの書き出しだけを出し、何も上書きしない（ローテーション・孤児の画像の削除・新しい人生の開始も止める。DATA-02）
```
- `safeJsonParse`（`core/save/safeJson.js`）: reviver で `__proto__`・`constructor`・`prototype` のキーを見つけたら `InvalidDataError` を投げて全体を拒否し、解析後に入れ子の深さ（32 まで）とノード数（200 万まで）を数える（V2）。
- `validateSave` は依存ライブラリを使わない手書きの検査（`core/save/schema.js`）。検査の失敗は文字列の配列で返し、テストで網羅する（P3-D1「破損したセーブは安全に初期化され、殿堂は残る」、性質ベースの変異テスト guidelines §7.3）。localStorage の未知のキーは捨てて警告、書き出しファイルの未知のキーは拒否する（V3）。
- 読み込んだオブジェクトをそのまま状態に入れない。`Object.assign(既存, 読み込んだもの)` と再帰のマージは禁止（V4）。
- **殿堂・設定・meta はキーごとに扱う**（r2 DATA-01・08）: 殿堂には控えが無い（§9.1）ので、殿堂が読めなければ broken（セーブは止めず、§5.1 の「殿堂を初期化してセーブを続ける」へ）。設定と meta は、壊れていれば既定値に戻す（broken でも止めない）。**未来の版（設定の `v`・meta の `v` を含む）は、どのキーでも future で、§5.1 の 'readOnly'（未来の版）にする**（既定値で上書きしない）。それぞれの上限は §7.8。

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
  0. （最初の書き出しなら）この操作の中で navigator.storage.persist() を 1 回だけ要求する（§7.8）
  1. save・hall・settings を読む。ImageStore の全レコードを読み、bytes を base64 にする（保存済みの JPEG をそのまま。再エンコードしない）
  2. buildExport() → ExportFile（checksum 付き）→ JSON 文字列 → new Blob([..], {type:'application/json'})
  3. File 'ringline_YYYYMMDD.json' を作って保持し、ボタンを「保存する」に変える（準備に数百 ms かかるため）
[「保存する」タップ②]  ← 新しいユーザー操作の中で実行する（共有・ダウンロードはユーザー操作の直後でないと失敗するため）
  iOS（または standalone 表示）かつ navigator.canShare?.({files:[file]}) → navigator.share({files:[file]})
      … 共有シートの「"ファイル"に保存」で保存できる。AbortError（取り消し）は何もしない
  それ以外（Android・PC、または共有が失敗）→ <a href=objectURL download="ringline_YYYYMMDD.json"> を click
  成功後（<a download> の経路では、アプリに分かるのはクリックしたことだけなので、「ファイルに保存できましたか」で「はい」を押したときを成功とする。
          iOS の共有も、共有先が「ファイル」とは限らないので、resolve の後に同じ確認をする〔G0 r2 DATA-04 の 03 側。文言は 04〕。DATA-07 ③）:
          meta.lastExportAt・meta.lastExportFightNo・meta.exportFor（今のセーブの saveId）を記録。ホーム画面への追加の案内（installFlow:'exportFirst'）から来た書き出しなら meta.transferExportAt も記録（§7.8）
  ボタンの名前: 共有が使えるなら「共有して保存」、それ以外は「ファイルに保存」（文言は data。GDD §10.7）
```
- GDD §10.7 は「`<a download>` を先、共有を代替」としているが、**iOS では順序を逆にする**: ホーム画面に追加したスタンドアロン表示の iOS では、`<a download>` の Blob が「戻れない全画面プレビュー」になる・何も起きない等の不具合が報告されているため（§15 Q-11）。Android Chrome は Web Share で共有できるファイルの種類に JSON が含まれないため（`canShare` が false）、自動的に `<a download>` になる。
- Web Share は安全なコンテキスト（https）でのみ動く。開発用の LAN（http）では iOS で共有が使えないので `<a download>` を試す（開発時の制限。§10.4）。

**読み込み**
```
[S19「データを読み込む」] <input type="file" accept=".json,application/json,text/plain">（ボタンの click 内で開く）
  1. file.size ≤ 20MB を確認 → file.text()
  2. safeJsonParse（§9.3）→ parseExport(): format==='ringline-export'・version ≤ 対応版・checksum 一致を確認（未知のキーは拒否）
  3. save と hall を migrate → validate。images は {mime:'image/jpeg', base64 として復号可能, 256×256 以下, 1枚 64KB 以下, 100枚以下} を確認し、
     実際に <img>.decode() でデコードできるかを全数確認（壊れた画像を混ぜない）
  4. 「現在のデータを上書きします」の確認ダイアログ（現在と読み込むデータの名前・戦績・画像枚数・殿堂の件数を並べて表示）。
     ダイアログの中に「先に今のデータを書き出す」を置く（読み込みの前に今のデータの書き出しを促す。D-057）
  （storageMode が 'readOnly' のときも、生のデータの書き出しを済ませた確認の後なら読み込める〔手元の正しいファイルで戻すのが最も自然な回復のため。
   r2 DATA-01 ③〕。'importPending' のときは新しい読み込みを始めない。§5.1）
  容量の検査は 4 の確認ダイアログの前に、2 つ行う（r2 DATA-03）:
     ・途中の山 ＝ 今 ＋ 読み込む分（画像は枚数とバイト、localStorage は一時のキーを含む文字数）。端末の空き（IndexedDB の割り当て、
       localStorage の 250 万文字の予算、縮退時の画像 100 万文字）に収まるか。一時の id（imp_*）は、アプリの画像の上限（100 枚・500 万バイト）の
       数え方から外す（読み込みの間だけ上限を超えてよい）
     ・最終 ＝ 今 − 読み込みで消える分 ＋ 読み込む分。アプリの画像の上限に収まるか
     足りないときの選択肢: ①「今の画像を先に消してから読み込む」（全部か無しにならないことを確認してから）②「画像を除いて読み込む」
     （今の画像は消さない。読み込むセーブの user の肖像は、hash が一致する今の画像があればそれを使い、無ければ標準絵〔mode:'gen'〕に
     戻してから検証する〔V3 の参照の検査を通るように〕）
  5. 適用（2 相。途中で閉じても「全部か無し」になる。DATA-01、guidelines §4.4 V7）。全体を保存の排他（§5.1）の中で行う:
     a. 記録 ringline.import.v1 = {stage:'staging', importId, ids, imageStore:'idb'|'ls'|'mem', file:{exportedAt, saveId, fights}} を書く
     b. 画像を一時の id（imp_<importId>_<id>）で ImageStore に put（hash を検証）。今の画像には触れない。上限・容量で落ちたら
        「端末の空きが足りません（今の画像 N 枚）。画像を除いて読み込めます」を出す
     c. save・hall・settings を一時のキー（ringline.save.v1.import など）に書く
     d. 記録を {stage:'committing'} にする（ここから先は、途中で閉じても起動時に最後まで進める）
     e. 一時のキー → 本来のキー（save・hall・settings）に移す（setItem → removeItem）。**控え（.prev）も読み込んだ save で置き換える**
        （読み込む前のセーブが控えから戻ってこないように。r2 DATA-07）。殿堂は丸ごと置き換える（D-057。確認ダイアログに
        「殿堂 現在 N件 → 読み込み後 M件」を出す。careerId での統合は殿堂を作る P3 で決める。批評 consistency [20]）
     f. IndexedDB の 1 つの readwrite トランザクションで、一時の id → 本来の id に移し（put と delete）、読み込んだデータに無い画像を削除する
        （トランザクションなので画像は全部か無し）。ImageStore が localStorage・メモリに縮退しているときは 1 枚ずつ移すので、**f は冪等にする**:
        一時の id が残っているものだけを付け替え、付け替え済み（一時の id が無い）ものは飛ばす。再試行で同じ結果になる（CK-G0-05）
     g. meta を更新する: lastExportAt ＝ ファイルの exportedAt、lastExportFightNo ＝ ファイルのセーブの通算試合数、exportFor ＝ ファイルの saveId
        （その時点の内容は利用者がファイルで持っているため。r2 DATA-05）
     h. 記録を消す → 再起動（boot からやり直す。kv がメモリのときはページを読み直さず、app/boot.js の restart() で起動の処理をやり直す）
  起動時に記録が残っていたら（§5.1 手順 6。ImageStore のプローブの完了を待ち、排他を取ってから）: stage が 'staging' なら一時の id とキーを
     消して巻き戻す（今のデータはそのまま）、'committing' なら e〜g を最後まで進める。記録の imageStore と今の置き場が違う（IndexedDB が今回は
     開けない など）ときは進めず 'importPending' にする
  b・c で失敗 → 一時の id とキーを消して中止（今のデータは変わらない）
  e・f で失敗（容量不足など。committing の後）→ 巻き戻さない（1 キーでも本来のキーへ移した後は、進めるしかないため）。一時のキーと記録を残し、
     storageMode を 'importPending' にする（遊ばせない。孤児の削除・画像の削除・全削除も一時の id とキーには触れない。CK-G0-04、r2 DATA-02）。
     出口は §5.1 の表（もう一度試す／画像を除いて完了する／生の書き出し）
  2〜3 で失敗 → 理由（「形式が違います」「新しい版のデータです」「ファイルが壊れています」）を出し、既存のデータは一切変えない
```
- P1-D1 の検査: 書き出し → 全削除 → 読み込みで、save・hall の JSON が一致、各画像の `hash`（バイト列の hash）が一致 → デコードした画素の hash も一致（同じバイト列なので必ず一致する）。
- iOS の file input に `accept=".json"` を付けると「ファイル」アプリで JSON が灰色になる端末がある、Android の一部ピッカーで JSON が出ない、という報告があるため `text/plain` を併記する。**実機スパイク S-4** で確認し、だめなら accept を外して中身で判定する。
- 読み込んだ文字列（名前など）は画面に `textContent` でしか出さない（不正なファイルによる HTML 注入を防ぐ。§13）。
- **生のデータの書き出し `exportRaw()`**（G0 DATA-02。読み取り専用・セーフモードで使う）: `ringline.*` のキーの文字列をそのまま（検証も解析もしない）と、ImageStore の画像（読めるものだけ）を `{format:'ringline-raw', version:1, exportedAt, app, keys:{<キー>:<文字列>}, images:{…}}` に包んで書き出す。通常の書き出し（`buildExport`）は検証済みのデータで組み立てるので、未来の版や壊れたデータでは使えない。
  読み込み側は `'ringline-raw'` も受け付ける: 中の各キーの文字列を、§9.3 の読み込みと同じ手順（大きさ → checksum32 → safeJsonParse → 移行 → 検証）に通し、読めたものだけを取り込む（未来の版なら「新しい版のデータです」で断る）。これで、新しい版で開き直したときに、古い版が書き出した生のデータを取り込める。
- 書き出しファイルの画像の検査は guidelines §4.5 I8（base64 として正しい、復号後 64KB 以下、先頭が FF D8 FF、`hash` が一致、デコードできる、100 枚以下）。

### 9.7 データの削除（S19。批評 consistency [9]）
| 操作 | API | 扱い |
|---|---|---|
| すべてのデータを削除 | `saveStore.clear({keepHall:boolean})`＋`imageStore.clear()`（殿堂を残すなら、殿堂が参照する画像は残す） | 確認ダイアログの後。殿堂を残すかを選ぶ（04 §4.14） |
| 画像をすべて削除（標準絵に戻す） | すべての人物を `mode:'gen'` にする `setPortrait` を順に dispatch → `imageStore.clear()` | セーブを先に直してから画像を消す（画像の無い user モードを作らない） |
| 端末ごとの記録 | `ringline.meta.v1` は「すべてのデータを削除」でも消さない（書き出しの記録・案内を閉じた記録を残す。記録はセーブの saveId に結びついているので、新しいセーブには効かない。§7.8） | — |
| 控え（.prev）と入れ替える（端末診断・セーフモード） | 本体と控えを**入れ替える**（本体は消さない）。控えが殿堂・画像と整合しない（参照する画像が無い、careerNo が殿堂の seq を超える）なら、入れ替える前に警告する（r2 DATA-07） | — |
- どれも `platform/` の関数で、失敗は `{ok:false, reason}` で返す（guidelines §4.6 S1）。

---

## 10. ビルド・開発環境

### 10.1 package.json（npm scripts の中身の正は guidelines §10、ADR-0011。依存の正は guidelines §8、ADR-0008）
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
    "devcert": "node tools/devcert.mjs",
    "lint": "node tools/check.mjs && tsc -p tsconfig.core.json && tsc -p tsconfig.web.json && tsc -p tsconfig.node.json && node tools/build.mjs --check-dist",
    "test": "node --test --test-reporter=spec \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"",
    "check": "node tools/gate.mjs check",
    "verify": "node tools/gate.mjs verify",
    "soak": "node tools/gate.mjs soak",
    "sim": "node tools/sim.mjs",
    "e2e": "node tools/build.mjs && playwright test"
  },
  "devDependencies": {
    "esbuild": "（最新安定版を exact で固定）",
    "typescript": "（最新安定版を exact で固定。型検査だけに使い、出力はしない）",
    "@playwright/test": "1.58.2",
    "@types/node": "（22 系の最新を exact で固定）"
  }
}
```
| コマンド | 中身（guidelines §10） |
|---|---|
| `npm run lint` | 静的検査（依存方向・循環・禁止 API・下限の API・`innerHTML` 等・`eval`・外部通信・default export・`console.*`・行数・`:hover` だけの規則）、tsc 3 設定、ビルドして dist を検査（1 ファイル・サイズ予算〔生・gzip〕・外部 URL・CSP の位置と文字列とハッシュ・ホーム画面の meta・音声と画像のファイルが無い・ライブリロードが無い）。60 秒以内 |
| `npm run check` | コミット前ゲート（05 §4.6）: `lint`＋ユニット quick＋モジュール別カバレッジ（`tools/coverage.mjs`）＋`sim smoke`（T2 完了後）＋E2E スモーク（iphone13-webkit 390×664・pixel7-chromium・desktop-chromium・file-chromium）。目標 5 分・上限 7 分。各段の所要時間を表示。試合エンジンを変えたときは試合のテストを full |
| `npm run verify` | `check`（ユニット full）＋`sim accept --phase N`＋E2E 全部＋性能の計測＋オフライン完走。ゲート前 |
| `npm run soak` | 30 分相当の連続プレイ、QS-05。フェーズの完了前 |
- `tools/gate.mjs` は段階（lint → ユニット → sim → E2E）を順と並列で回し、各段の所要時間と合否の表を出す（コマンドの中身を 1 か所にまとめるため。scripts に長い `&&` を書かない）。
- 実行時の依存（dependencies）は **0**。版は完全に固定（`^`・`~` なし）。`package-lock.json` をコミットし、`npm ci` で入れる。
- `@playwright/test` はグローバルの Playwright 1.58.2 と同じ版に固定する（ブラウザのキャッシュ `%LOCALAPPDATA%\ms-playwright` を共有するため。Chromium と WebKit は導入済み）。
- Windows の npm scripts は cmd.exe で動くため、glob はダブルクォートをエスケープして渡す（Node 22 の `--test` は glob を自分で展開する）。
- **作業フォルダのパスに `&` を含めない**。npm の .cmd の shim を cmd.exe が起動するとき、`&` をコマンドの区切りと読む。そのため `npm run lint` の tsc が起動できず、`check` の ① が赤になる。T1a-1 以前からの制約で、コードでは直さない（T1a-2 のレビュー DET-03）。
- **型検査は 3 つの設定**（ADR-0002、guidelines §5.4）: `tsconfig.core.json`（純粋な層。`lib: ["ES2022"]`、`types: []`）、`tsconfig.web.json`（`src/**`。`lib: ["ES2022","DOM","DOM.Iterable"]`）、`tsconfig.node.json`（`tools/**`・`test/**`。`tools/model_check/`・`tools/workflows/`・`tools/pmo/`・`tools/handover/`（既存の道具。試作・ワークフローの台本・PMO の補助で、規約の対象外）と、lint の規則のテスト用のわざと違反した入力（`test/tools/fixtures/check/**`）を除く。`types: ["node"]`）。共通: `checkJs`・`allowJs`・`noEmit`・`strict`・`noImplicitReturns`・`noFallthroughCasesInSwitch`・`module: ESNext`・`moduleResolution: Bundler`・`skipLibCheck`。

### 10.2 ビルド（`tools/build.mjs`）
```js
import * as esbuild from 'esbuild';
const dev = process.argv.includes('--dev');
const TARGET = ['es2022', 'safari16.4', 'chrome120', 'edge120', 'firefox128'];   // ADR-0007
const js = await esbuild.build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', platform: 'browser', target: TARGET,
  minify: !dev, sourcemap: dev ? 'inline' : false, legalComments: 'none', charset: 'utf8', write: false, metafile: true,
  define: { __DEV__: String(dev), __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_TIME__: JSON.stringify(buildTime) },
});
const css = await esbuild.build({ entryPoints: ['src/styles/main.css'], bundle: true, minify: !dev, write: false, target: TARGET });
// 1. アイコン（tools/icon.mjs）: 180/192/512 の PNG と SVG を data URI に
// 2. マニフェスト JSON を data URI に（encodeURIComponent）
// 3. JS 内の "</script" を "<\/script" に置換（HTML パーサの誤認識防止）。"<!--" は置換しない: JS に残っていれば BuildError で止める
//    （"<\!--" への置換は u・v フラグの正規表現を構文の誤りにするため。T1a-1 のレビュー AC-06・BREAK-10・SEC-05）
// 4. 置換後のスクリプト本文の SHA-256（node:crypto）を計算し、CSP の script-src に 'sha256-…' として書く（§5.6、ADR-0006）
//    dev ビルドだけ connect-src 'self' とライブリロード用スクリプトのハッシュを足す
// 5. src/index.html の <!--HEAD--> <!--CSS--> <!--JS--> を置換（<meta charset> → CSP の順で head の先頭）→ dist/index.html を書く
// 6. metafile からモジュール別の大きさの上位 20 件と import グラフを dist/build-report.json に書く（コミットしない）
// --check-dist: dist の検査（guidelines §10 の lint ③）。サイズ予算は guidelines §1.1（Phase1: 生 警告 0.8MB／失敗 1.0MB、gzip 失敗 300KB）
```
- `buildTime` は `SOURCE_DATE_EPOCH`（無ければ最後のコミットの時刻）から作り、同じソースから同じ dist ができるようにする（TR-22）。**最後のコミットの時刻**は、根で実行した `git log -1 --format=%ct -- .`（根の下を変えた最後のコミット。外側のリポジトリの時刻を拾わない）。どちらも無いときは今の時刻を使わず、0（1970-01-01T00:00:00Z）にして `build-report.json` の `buildTimeSource` を `'none'` にし、警告を出す（T1_spec AC-T1c-16。T1a の間は `BuildError` で止める）。
- 引数: `--dev`（開発のビルド。**既定の出力先は `out/dev/`**。dist に書かない）、`--check-dist`（本番をビルドしてから dist を検査）、`--no-build`（`--check-dist` と一緒に使い、今の dist をビルドし直さずに検査する。網の壊し試験に使う）、`--out <dir>`（出力先。リポジトリの根・その上・`package.json` か `.git` のあるフォルダ、ビルドが作る 2 つのファイル以外がある既存のフォルダには書かない）。
- **配置の手順**（R で使う。T1a-1 のレビュー SEC-07）: 本番に置くのは、`npm run build` で作り `npm run lint` の dist の検査が緑の `dist/index.html` だけ。置く前に `dist/build-report.json` の `dev` が false、`buildTimeSource` が `'none'` でない、`dist.sha256` が置くファイルの SHA-256 と一致することを確かめる。
- `--dev` ビルドは、ライブリロード用の小さなスクリプト（`/__reload` の Server-Sent Events を購読して `location.reload()`）を差し込む。本番ビルドには入れない。
- `__DEV__` が false のとき、esbuild の定数畳み込みで dev 専用コード（deep freeze・追加検査）は消える。
- esbuild の target は構文しか変換しないので、下限で使えない API は tsc の `lib: ES2022` と `tools/check.mjs` の禁止リスト（guidelines §2.2）で止める。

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
| ファイルの場所 | HTML を別のフォルダに移すと保存領域が変わり、データが見えなくなるブラウザがある → 設定画面と手順書に「移す前に書き出す」を書く |
| オフライン | 一度読み込んだ後は通信なしで最後まで動く（E2E-30・DEV-12）。**読み込み自体のオフライン起動は保証しない**: 単一 HTML の制約で Service Worker を置けないため、ホーム画面から開いたときにオフラインだと開けないことがある（ブラウザのキャッシュ次第。guidelines §3、ADR-0001、TR-21）。既知の制限として、ユーザーの承認の説明（承認用サマリー §6。P0-8b、D-063）で伝えた |
| 保存領域の共有（DATA-02 ④） | **Chrome・Edge の file:// では、すべてのローカル HTML が localStorage と IndexedDB を共有する**。古いコピーを開くと新しいセーブとぶつかり（古い版は §5.1 の読み取り専用になる）、ほかのローカル HTML が `localStorage.clear()` を呼ぶとセーブが消える。手順書と設定画面で「HTML のコピーは 1 つだけ使う」「ほかのローカル HTML と同じブラウザで開くときは先に書き出す」と案内する |

**受け入れ基準（REQ-045。ADR-0013、guidelines §2.4）**: Windows の Chrome・Edge の file:// で「作成 → 1 試合 → 再読み込みで続きから」、外部への要求 0、画像は縮退でよいが画面に出す、書き出し・読み込みが動く（E2E: file-chromium・file-edge）。Firefox と Mac の Safari は起動と 1 試合まで（手動）。ユーザーの PC の既定のブラウザは Chrome（PI-011、D-063）なので、Firefox は上の範囲のまま。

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
- `0.0.0.0` で待ち受けるのは開発中だけ。信頼できる LAN でのみ使う（手順書に明記）。配信するのは `dist/` だけで、パスを正規化して root の外を読ませない。GET・HEAD だけ、ディレクトリの一覧は出さない（guidelines §4.8）。
- **ローカル https（I-025 は案A に決定。PI-010、D-063）**: `tools/devcert.mjs`（`npm run devcert`。Node 標準の `node:crypto` だけで X.509 を組み立てる。npm の依存は増えない。**PC の証明書ストアにも OS の設定にも触れない**）で開発用のルート証明書とサーバー証明書（SAN に `localhost`・PC の LAN の IP と `<PC名>.local`、用途 serverAuth、有効期間 90 日、鍵は ECDSA P-256〔`--key rsa` で RSA 2048〕）を作り、**CA の秘密鍵はメモリの中だけに置いてサーバー証明書に署名したら捨てる**（この CA でほかの証明書は作れない。LAN の IP が変わったら作り直して iPhone に入れ直す）。`npm run serve -- --https` で `node:https` から配信する。CA の証明書（公開部分）は LAN の http から iPhone の Safari で開いて（`npm run serve -- --ca <パス>` でその 1 ファイルだけを配信する）プロファイルとして入れ、「設定 > 一般 > 情報 > 証明書信頼設定」で信頼する。証明書とサーバーの鍵は `.devcert/`（`.gitignore`）に置いてコミットしない。リポジトリの中に書くだけなので、実行にユーザーの手は要らない（CA を iPhone で信頼するのはユーザーの判断なので、指紋を見せる）。ワークフローの中では本物の `.devcert/` を作らない（テストは `out/` の下）。手順は `docs/tech/device_setup.md`（T1c-2）。鍵は PC から出さず、プロジェクトが終わったら端末から CA を消す（手順書）。v1.2 までの `devcert.ps1`（`New-SelfSignedCertificate`）は、リードQA の T1 DoR M-4（ユーザーが実行するまで一度も動かない、CA の鍵の扱い）を受けて置き換えた。これで Web Share・`storage.persist()`・Wake Lock・ホーム画面のアプリ（DEV-06・DEV-13）を実機で確かめられる。案C になった場合は、https が要る確認を公開直前の回（06 §7.3 S5）にまとめる。

---

## 11. テストの道具立て
- 本章は「どのモジュールを、どの道具・ファイル・フックで検査するか」を決める。**何をどこまで確かめれば合格かは 06**（テスト戦略・§15.2 の確定した受け入れ基準）、**ユニットテストの充足基準（モジュール別のカバレッジ・観点 U1〜U8・性質ベースの quick／full・判定の手順）は guidelines §7** が正。
- QA の追加テスト（06 §13）は ADR-0012・0014 で全部採用し、本書の番号に付け替えた: QE-nn → **E2E-(14+nn)**（QE-01 → E2E-15 … QE-19 → E2E-33）、SC-nn → **LINT-nn**、QU-nn → 下の表のユニットのファイル。旧番号は traceability に併記される。**式で付け替えるのは取り込み済みの分（QE-01〜19・SC-01〜06）まで**。QE-20 以降・SC-07 以降は、取り込むときに E2E・LINT の空いている次の番号をテックリードが振り、旧番号との対応を 06 §13 の各行と本節に書く（式のままだと QE-20 が既存の E2E-34 とぶつかるため。lead-qa と合意、2026-12-04）。**DEV-nn（実機の確認）はリードQA が振り、正本は 06 §13.4・`docs/qa/device_checklist.md`**（本書は引用だけ）。

### 11.1 層ごとの方針
| 層 | 手段 | 主な対象 |
|---|---|---|
| 静的（`npm run lint`） | `tools/check.mjs`＋tsc 3 設定＋dist の検査（LINT-01〜06 ほか。guidelines §10） | 依存方向・禁止 API・下限の API・外部通信・CSP・サイズ予算・規約 |
| ユニット（`npm test`） | `node:test`＋`node:assert/strict`。DOM 不要のものすべて。カバレッジは Node 組み込み＋`tools/coverage.mjs` | core・match・portrait の純粋部分・core/save・`*.calc.js` |
| 統計（`npm run sim`） | Node で大量シミュ。目標値の表（GDD §13）と自動比較 | B-01〜B-26、P1-S1〜S3、QS-01〜09 |
| E2E（`npm run e2e`） | Playwright。**モバイルのエミュレーションが主、PC は副** | 画面遷移・レイアウト・タップ領域・保存・入出力・ライフサイクル・file:// |
| 実機（手動） | LAN サーバー（開発中）と https の環境（I-025）と本番 URL（公開前） | iOS 固有の挙動（音・保存・ホーム画面・ピンチ・性能）。実機は iPhone だけ（D-043）。DEV-01〜13（06 §13.4） |

### 11.2 ユニットテスト（`test/unit/`）
| ファイル | 内容 | 受け入れ・出典 |
|---|---|---|
| `rng.test.js` `hash.test.js` `math.test.js` | ゴールデン値の一致、`int` の範囲、`weighted` の分布、ASCII 以外の ID の拒否（`hash32`）、`checksum32` が日本語を含む文字列で動き既知ベクトルと一致、`detExp` の精度（全域で相対 1e−13）と固定出力 | 決定性の土台 |
| `fight.determinism.test.js` | 2回実行・`replay` 経由・区間ごとの `advance` 経由のハッシュが一致（選択なし・ランダムな選択ログ）。quick 200 シード／full 1,000 シード | **P1-U1**（合否は full） |
| `fight.invariants.test.js` | 標準対戦(N, 50, R)×5R で、\|G\|=100 は決着 tick だけ・判定試合は全 tick で \|G\|<100・相打ち KO なし（I1・I3）。quick 1,000／full 10,000 | **P1-U2**（合否は full） |
| `fight.isolation.test.js` | 予報・答え合わせを 0/1/10 回計算した後の本番の結果ハッシュが一致。MatchInput が変更されていない（I5） | **P1-U3** |
| `fight.auto.test.js` | オートの試合のハッシュ ＝ 同じ選択 ID を手で与えた試合 ＝ スキップ・時間切れで同じ選択になった試合。`autoChoice` が純粋で乱数を引かず、`view`・選択肢の表示値・自分の作戦と方針だけを読む。1 tick に引く乱数の回数が手動と同じ。入場時の設定が `MatchInput.choiceMode` に入る。同じ入力（提示・見えている情報・作戦・方針）なら同じ選択肢。**`autoChoice` は常に提示された 3 つの ID のどれかを返す**（受け皿。GDD §4.3 の提示の組み合わせ × 作戦 × 方針 × `scoreState` の全通りで性質テスト。G0 SPEC-01）。`scoreState` は 2 人以上のジャッジの合計点で決まる（ラウンドごとの多数派と食い違う採点の例を含める。SPEC-05） | **P1-U7**・**QU-09**、ADR-0014 |
| `fight.recovery.test.js` | ラウンド間の回復の式と順序（採点 → 回復 → 効果の終了 → M 半減 → G の再計算）を手計算の例で。最終 R の後は回復しない | GDD §3.2 |
| `data.tactics.test.js` | 5すくみの 10 組がちょうど一方の勝ち、各作戦 2勝2敗 | **P1-U4** |
| `data.choices.test.js` | GDD §4.3 の全選択肢が §2.3 の Effect・ChoiceDef の形で表現でき、key ⊂ `EFFECT_KEYS`、`G`・`M`・`hp` を含まない。イベントの EventEffect の op も同様（P2-U1 の土台） | **P1-U5** |
| `data.text.test.js` | テキストの静的検査: 実況 20 字（v1.2 で確定）・本文 120 字・選択肢 16 字、差し込み変数がすべて解決できる、禁止語、重複、`{id,text,tags,vars,tone?}` の形（T-12。`tone` は人生イベントの本文のレコードに必須で `'humor'\|'serious'\|'light'`、実況の雑談のレコード〔`tags` に `'chatter'`〕と会長のひとことのレコード〔`tags` に `'chairman'`〕に必須で `'humor'\|'serious'`、ほかのレコードには付けない）、ユーモア・軽い一言・笑いのある件の割合（S-008・D-066）、実況の雑談と会長のひとことのユーモアの割合（それぞれ 5〜15%。REQ-023） | **QU-05** |
| `career.caps.test.js` | 才能上限の合計 560±7、各値 55〜97。quick 2,000／full 10,000 人 | **P1-U6**（合否は full） |
| `career.*.test.js` | GDD の式の手計算例（例: 普通型 31 歳は年 d=2.6 → SPD・STA −2.6、POW −1.04）、疲労の流れ、ケガ率（F80 で 6.3%）、計量失敗率、報酬、昇格、CD、潮時、あと約N戦 | 式の写し間違い防止 |
| `career.commands.test.js` | 全コマンド × 全 phase の受理／拒否表、quickPrep、commitFight がコアで再計算すること、`reduce` が入力を変えないこと、段階解放によらず受け付けること、`recordPlaytime` | 状態遷移 |
| `career.ids.test.js` | キャリア番号・人物 ID・画像 ID の規約（§2）。キャリア 1 の画像 → 引退 → 新しい人生の画像で、殿堂の画像の参照が変わらない。参照を数えた画像の削除 | 批評 consistency [1]、**QU-02** |
| `minigame.test.js` | 判定窓の境界、η の範囲 1.00〜1.30、スキップで 1.00、η が成長を下げないこと | **P1-T2** |
| `timeline.test.js` | 判定試合で tick＋break の合計 = T(R)（R=4〜12）、カウント・選択・判定の発表が合計に入らないこと、`countSec(k, n)`・`DECISION_SEC`・ヒットフレーム（40%／60%、60ms・15%）、区間ごとの速度の決まり（×2 で縮む・縮まない・下限）、`choiceSlowSec(m)`（1 回目 0.5・2 回目以降 0.3）と決定の演出（×2 で 0.15 秒）、成否の札が停止に入らないこと、オートの試合の実時間＝T(R)＋ダウンの演出＋判定の発表（選択の停止 0 秒） | **P1-T1**（計算部分）・**P1-U7**、§4.5 |
| `runner.test.js` | 選択の記録→適用→続きの計算、×2 自動選択・時間切れ・スキップ・オートのログ、`replay` で途中から再開した続きが通しと一致、`ENGINE_VERSION` が違う試合途中のセーブの再開（§4.6） | 再開・スキップ、**QU-03** |
| `review.test.js` | 共通乱数の種、`diffWithinNoise`（SE の計算、2pt の下限、base と同じ条件の変形が 95% 以上で「誤差の範囲」） | GDD §5.7 |
| `portrait.test.js` | 同じパーツ・同じ区分 → 同じ SVG（プリセット × 区分のゴールデン hash）、1 枚 12KB 以下、パーツ値の値域、同じシード → 同じ NPC の顔、組み合わせ数 ≥ 数千、パーツの外接矩形の干渉（QU-04）、識別性（ランダム 1,000 体の顔のパーツの組の重複 1% 以下。QU-07）、リングの色の不変条件（§2.2。QU-08）、両者のトランクスが同じ番号のとき、**色は替えず**（両者とも肖像の `ring.trunks` の色）、相手のトランクスの両脇に腰ゴムと同じ色の縦の線を足して描き、保存データは変わらない（UI-R2。04 v1.2.1 §11.4、G0 の REQ-09） | **P1-D3**（生成部分）、UI-P1・P3・R2 |
| `save.test.js` | migrate（各版のフィクスチャ）・validate（壊したデータ。性質ベースの変異 quick 200／full 2,000）・`safeJsonParse`（`__proto__`・深さ・ノード数）・checksum32・控えのローテーションの条件・控えからの復旧・未来の版の拒否・未知のキーの扱い | P3-D1 の土台、guidelines §4.4 |
| `export.test.js` | フェイクの kv・ImageStore で 書き出し → 全削除 → 読み込み の一致（画像 0・1・100 枚）、`format:'ringline-export'`、壊れたファイルで既存データ不変、殿堂の件数の確認用の値 | **P1-D1**（論理部分） |
| `text.test.js` | 名前の正規化（制御文字・双方向の制御文字の除去、書記素 16・UTF-16 64 の上限、冪等）。性質ベース quick 2,000／full 20,000 | **QU-06**、guidelines §4.3 D3 |
| `format.test.js` | 表示の丸め（ランクは表示の整数、幅は外向き、疲労・CD は切り捨て、HP% は切り上げ、28.5 が 28.4999… にならない） | **QU-01**、GDD §2.1（表示の丸め） |
| `backup.test.js` | `backupAdvice` の全組み合わせ（iOS／他、standalone／タブ、セーブの有無、meta の有無、`transferExportAt`、日数と試合数、閉じた日時） | guidelines §4.7、I-035 |
| `layout.calc.test.js` | 04 §5.1 の「実例（計算値）」の表の全行で tier と各領域の高さが ±1px、±8px のヒステリシスの境界値、レイアウトモードの判定順（§5.6(3)） | UI-L2、QR-001・002 |
| `imageSniff.calc.test.js` | 先頭のバイトでの形式の判定（偽装・SVG・0 バイト）、ヘッダーからの寸法の読み取り（JPEG の SOF・PNG の IHDR・GIF・WebP・BMP）、上限 | guidelines §4.5、REQ-056 |
- 乱数のゴールデン値・プリセットの SVG hash・試合の fixture のハッシュは、意図して変えるとき（`ENGINE_VERSION` を上げるとき）だけ `tools/golden.mjs` で更新し、差分を dev_log に書く（guidelines §6.4）。
- 性質ベースのテストは `TEST_TIER=quick|full` で件数を切り替える。試合エンジンを変えたコミットは `check` でも試合のテストを full で回す（guidelines §7.3）。

### 11.3 バランスシミュ CLI（`tools/sim.mjs`）
```
node tools/sim.mjs <command> [options]

commands
  fights    標準対戦セット(N, v, R)                    --n 2000 --v 50 --R 4,6,8,10,12
  diff      能力差セット(N, Δ)（選択肢なし）             --n 10000 --delta 0,5,10
  styles    スタイル総当たり（B-09。選択肢なし）          --n 1200 --v 40,55,70
  tactics   作戦（B-10a/b/c。B-10a は選択肢なし〔choices:'off'〕で合否、選択ありは報告だけ。D-061）  --mode vsN|context|rfix --n 3000
  info      情報の価値（B-11）                          --n 5000
  calib     予想勝率の較正（B-12）                      --n 10000
  stamina   スタミナ（B-13/B-14）                       --n 2000
  choices   選択の重み（B-25。合否）・おまかせの偏り（B-26・B-26b。報告だけ）・KO・TKO の率の差（報告だけ。D-061）  --situations 5000 --R 10,6 --cont 200
  dominance 支配的な選択肢がない（B-27。合否。S-002）  --situations 1000 --cont 200
  auto      オートと選択肢ありの勝率の比較（QS-09。S-002）  --n 10000
  seeds     E2E 用のシードを探して test/fixtures/e2e_seeds.json に書く（例: デビュー戦で試合中の選択が出る。P1-E3）
  duration  判定試合の等速の実時間の分布（QS-08）        --n 2000
  names     生成した名前・異名とブロックリストの照合（QS-07）  --n 100000
  careers   キャリア（B-15〜B-21・B-28・B-29、P1-S2/S3）  --bot good|random --n 1000 --phase 1
  time      時間モデル（P1-S3・GDD §12.2 P1-T3 ①）       --x2Share 0,0.5,1 --skipRate 0,0.3 --auto
  smoke     コミット前の粗い網（guidelines §10）
  accept    フェーズの受け入れ判定を一括で              --phase 1
  bench     速度（1試合・予報200本・答え合わせ500本）＋PC の速さの基準値（guidelines §1.3）
  one       1試合の詳細（攻撃者の再現用）              --seed 1234 --R 10 --a <json> --b <json> --log <json> [--svg <path>]
options
  --seed-base 1000 --seed-step 7919   GDD §12.1 の i 番目のシード = base + step·i
  --workers <n>                       worker_threads で並列（結果は n に依存しない。集計は i の順）
  --json <path>  --md <path>          結果の書き出し（md は docs/test_reports/ に置く想定）
  --quiet
```
- **`sim one --svg <path>`**: 1 試合の G 線・HP・ST・マーカー・採点を 1 枚の SVG に描く（P1-A の「試合の手触り」の確認用。07 §2 の試合ビューアの代わり）。依存なし（文字列で SVG を組み立てる）。
- **`smoke`**（`npm run check`。30 秒以内）: 標準対戦セットを各 R で 400 試合。①I1・I3 ②固定シード 50 試合のハッシュがゴールデン値と一致 ③B-01〜B-07・B-13 が「目標範囲 ± 2×標準誤差」に入る ④QS-08 の値を出す（合否には使わない）。
- **`accept`**（`npm run verify`）: P(N)-S と B-xx（Phase1 は GDD P1-S1 の B-01〜B-16・B-21・B-25〜B-29）と QS（QS-01〜09 のうち該当するもの）を一括で回す。判定は 06 §6.2（pass／warn／fail、95% 区間、前回比のドリフト。T-10）。
- **検証専用の引数**: `diff`・`styles` は `simulateFight(input, {choices:'off'})`（選択肢なし。GDD §12.1（選択肢なしの対戦セット））。`auto` の bot は `chooser`（提示の時点の情報だけを受け取る純粋関数）、無作為の bot の乱数は sim 専用の派生シード `simBot`（§3.1）。`choices`（B-25）と `dominance`（B-27）は、提示まで進めた状態を複製し、選択肢ごとに `applyChoice` して、続きを派生シード `simFork` で N 本回す。**続きの種は選択肢の間で共有する**（同じ場面・同じ k ならどの選択肢も同じ種＝共通乱数）。B-25 は種類（ピンチ・チャンス・勝負どころ）ごとに 5,000 場面以上・10R と 6R で、最良−最悪 ≥6pt（15pt 超は warn）。B-27 は種類ごとに 1,000 場面・各選択肢の続き **K=200 本**（凍結。本数を減らす分岐は作らない）で、どの選択肢も最良になる場面が 60% 以下。**B-25・B-26・B-27・B-07 の測り方の正は 06 §6.2.1（＝02 §12.1）**（場面は最初の選択、割合の分母はその選択肢が提示された場面の数。T2_spec AC-T2d-01）。B-26・B-26b は報告だけ（S-002）。**B-25・B-27 の物差しは勝率の差に一本化する（D-061 ①。D-055・D-056 の代替の物差しは撤回）**。ピンチの続きの KO・TKO 負けの率と、チャンスの続きの KO・TKO 勝ちの率の、選択肢の間の差は**報告だけ**として出す。
- **QS-09**（`auto`。S-002）: ①オート（セコンド方針 3 種）②場面ごとに最良を選ぶ bot（`dominance` と同じ分岐で求めた最良）③無作為に選ぶ bot を、標準対戦セット（10R、v=55）1 万試合で比べる。合否は「②−① ＝ 0〜5pt」と「③ ≤ ①＋2pt」。
- **時間モデル**（`core/career/timeModel.js`。純粋）: GDD §12.1 の式に、×2 の割合（`x2Share`）・スキップ率（`skipRate`）・選択の秒数（手動の 1 回目 5.6 秒・2 回目以降 5.4 秒。GDD §1.2）・試合外の秒数・オート（選択 0 秒）を引数で足す（ADR-0014 §4）。ダウンと判定の秒数は `config/timing.js` を読む（2 か所に書かない）。合否の組み合わせは GDD §12.2 P1-T3 ①（全試合 ×1 慣れ 中央値 37 分以下・全試合 ×1 初見 42 分以下・全試合 ×2 慣れ 中央値 20 分以上）と 06。
- 出力（JSON）:
```json
{
  "meta": {"command": "accept", "phase": 1, "engine": "1.0.0", "app": "0.1.0", "node": "22.x", "date": "2026-11-07T12:00:00Z", "args": {}, "hostBenchMs": 812},
  "metrics": [
    {"id": "B-01", "label": "KO/TKO率", "set": "standard(2000,50,4)", "value": 0.212, "ci95": [0.194, 0.230], "target": [0.15, 0.30], "verdict": "pass", "prev": 0.208},
    {"id": "P1-S2", "label": "試合数", "set": "careers(good,1000,P1)", "value": {"p10": 15, "median": 17, "p90": 20, "max": 24},
     "target": {"p10": [15, null], "median": [16, 19], "p90": [null, 22], "max": [null, 25]}, "verdict": "pass"}
  ],
  "summary": {"pass": 41, "warn": 2, "fail": 0}
}
```
- 標準出力には同じ内容を表で出す（ID・指標・値・95% 区間・目標・判定・前回比）。終了コード: 0 = fail なし、1 = fail あり（`accept`・`smoke` のとき）、2 = 引数の誤り。
- 目標値は `tools/sim/targets.js` に GDD §13 を写した1か所だけに置く（変更は decision_log 経由。GDD の注記どおり「目標は変えず係数を直す」）。
- 指標の定義（B-03 のリード交代、B-04 の逆転、B-07 のずれ等）は FightResult のフィールドとして core が計算する（シミュと画面で定義が食い違わないように）。
- `careers` の bot は GDD §12.1 の決定的なルールを `core/career/bots.js` で実装し、`reduce` に Command を流して進める（画面と同じ経路）。試合は `simulateFight`（選択はセコンド方針）。

### 11.4 E2E（Playwright。`playwright.config.mjs`）
**プロジェクト（端末の組み合わせ。頻度と全体の表は 06 §7.1）**
| プロジェクト | ビューポート（CSS px） | ブラウザ | 位置づけ |
|---|---|---|---|
| `iphone13-webkit` | **390×664**（Safari のタブ表示＝tier C。コミットごとのスモーク）／390×844（ホーム画面から起動＝tier N） | webkit | 主 |
| `pixel7-chromium` | 412×915（DPR 2.625）／412×839 | chromium | 主（Android は実機が無いので、これと CPU 低速化で判定。D-046） |
| `small-chromium` | 360×640、`isMobile`・`hasTouch`、DPR 2 | chromium | 主（tier C） |
| `se-webkit` | 375×553（tier X）／375×667 | webkit | 主 |
| `promax-webkit` | 430×932 | webkit | 主 |
| `tablet-webkit` | 768×1024／1024×768／**1180×820（→ 横長）／820×1180（→ 中央寄せの縦）**（タッチ） | webkit | 副（P1-M6） |
| `rotate-webkit`・`rotate-chromium` | タッチの横向き 844×390・915×412・932×430・926×428（→ 縦向きの案内）。マウスの 1024×640（→ 横長）は desktop-chromium のビューポートを変えて確かめる | webkit・chromium | 主（P1-M6。06 §7.1 の rotate） |
| `desktop-chromium` | 1366×768、マウス | chromium | 副（PC 横長。コミットごとのスモーク） |
| `laptop-chromium` | 1280×600・1366×640（→ 横長。高さの配分の式で収める。G0 UX-02）／900×700（→ 縦） | chromium | 副（P1-M6） |
| `desktop-webkit` | 1366×768 | webkit | 副（任意） |
| `file-chromium`・`file-edge` | 1366×768、`file:///…/dist/index.html` を直接開く（edge は `channel:'msedge'`） | chromium | REQ-045 |
- http のプロジェクトは `webServer: { command: 'node tools/serve.mjs --port <E2E_PORT> --host 127.0.0.1 --root dist --no-reload', reuseExistingServer: false }` で配信（ポートは環境変数 `E2E_PORT`、既定 4173。並行の実行のため。T1_spec AC-T1a-13）。`appUrl` は http が `'/'`、file が `dist/index.html` の `file://` の URL。`__game.debug` が要るテスト（T1c 以降）は URL に `?debug=1` を付ける。
- **全テスト共通のフィクスチャ**（guidelines §4.1 N3。`test/e2e/fixtures.mjs`）: ①`context.route('**/*')` で配信元の文書（`appUrl` を baseURL で解いた URL。問い合わせと # は比べない。同じオリジンの別のファイルも外部として数える）・`data:`・`blob:` 以外の要求を `route.abort('failed')` で中止して記録（1 件でもあれば失敗。`'blockedbyclient'` だと WebKit で `<img>` の error が来ない）②`page.on('request')`、WebSocket は `context.routeWebSocket(/.*/)` で全部を横取りして記録し、つながずに閉じる（Chromium は名前を引けない宛先で `page.on('websocket')` を出さないため。`page.on('websocket')` も残す）③`page.on('console')` の error 0 件、`page.on('pageerror')` 0 件 ④CSP 違反（`securitypolicyviolation`）0 件（T1a は `page.addInitScript` で拾い、T1c-1 で `__game.errors()` に切り替える）⑤終了時に `performance.getEntriesByType('resource')` に外部 URL が無い ⑥（T1c-1 から）`RTCPeerConnection`・`webkitRTCPeerConnection`・`RTCDataChannel` を記録して投げる関数に差し替え、記録 0 件（CSP は WebRTC を止めないため。T1_spec AC-T1c-17）。わざと網に掛ける試験は `guard.expectCaught`（捕まえたはず）と `guard.tolerate`（その試験の副作用だけ許す）で宣言する。待ちの述語は関数で書く（文字列の述語は本番の CSP の下のポーリングで EvalError になる）。
- 操作は原則 `page.tap()`（hasTouch のプロジェクト）。待ち時間は `__game.debug.time.fastForward()` で短縮（実時間を待たない。実時間の確認は E2E-29）。
- 性能の計測は Chromium で行う（CDP の `Emulation.setCPUThrottlingRate`・`Performance.getMetrics`）。CPU 4 倍を中位スマホの代わりにするときの条件（端末の DPR で回す・PC の速さを `sim bench` の基準値で記録して倍率を補正・目標 50fps／合格 45fps）は guidelines §1.3、ADR-0014 §6。
- **Windows の WebKit は iOS Safari ではない**（I-019）。E2E の WebKit 合格は「WebKit エンジンでエラーなく動く」ことを意味し、iOS 固有の挙動は実機（DEV）と自己診断 `?selftest=1` で判定する。

**シナリオ**
| ID | 内容 | 受け入れ・旧番号 |
|---|---|---|
| E2E-01 | 作成（プリセット選択・名前は「おまかせ名」）→ 3 試合（1 試合目は ×1 で選択肢に答える、2 試合目は ×2、3 試合目はスキップ）→ デバッグの強制引退 → 引退まとめ → タイトル | **P1-E1** |
| E2E-02 | file:// で作成 → 1 試合 → 再読み込みで続き → 書き出し・読み込み。外部要求 0 | **P1-E2**、REQ-045 |
| E2E-03 | 全シーンを `__game.debug.goto(scene, fixture)` で巡回し、`scrollWidth ≤ clientWidth`（各スクロール領域も） | **P1-M1** |
| E2E-04 | 全シーンで `__game.hitRegions()` の全要素が 44×44 以上。隣接 8px も確認 | **P1-M2** |
| E2E-05 | 試合画面の領域が header→ring→graph→panels→speed の順に重ならない。1280×720・1366×768 では左右パネル＋中央グラフで、左右の幅が各 20%±2%・中央 60%±2%・ボクサー領域の高さ 25%±3%（UI-L4） | **P1-M3**、UI-L3・L4 |
| E2E-06 | 試合中・選択肢表示中に `visibilitychange`（hidden）→ 一時停止・タイマー停止 → visible でも一時停止のまま。**選択肢シートの中の一時停止ボタンでタイマーが止まる** | **P1-M4** |
| E2E-07 | 書き出し → `__game.debug.storage.clearAll()` → 読み込みで save・hall の一致、画像の `imageHash` 一致。壊れた JSON（切り詰め・checksum 不一致・未来の版）で既存データが不変 | **P1-D1** |
| E2E-08 | 4000×3000 の JPEG を取り込み → 256×256・50KB 以下 →「標準絵に戻す」で元のパーツの SVG hash に戻る。外部要求 0 | **P1-D2** |
| E2E-09 | 同じ NPC がオファー・試合・年表・再戦で同じパーツ値、同じ表示区分なら同じ SVG hash | **P1-D3** |
| E2E-10 | 試合の途中（選択の後）で再読み込み → 最後の選択の直後から一時停止で再開、選択ログ不変、結果のハッシュが通しと一致 | 中断再開 |
| E2E-11 | GDD P1-P1 の測り方: pixel7-chromium（412×915・DPR 2.625）に CPU 4 倍の低速化をかけ、12R の試合を ×1 と ×2 で各 30 秒（実時間）再生、演出モード自動（fx=auto）で**平均 45fps 以上かつ最悪 1% のフレーム時間（p99）33ms 以下**（目標 50fps。45〜50 は warn。軽量モードに切り替わった状態で満たせば合格）。同じ条件で予報 200 本が 1.5 秒以内（超えたら 100 本に減る）。CPU 6 倍で軽量モード 30fps 以上。PC の速さ（`sim bench`）を記録して倍率を補正。30 分相当の早送りで AudioNode・DOM ノード数・リスナーが増え続けない | **P1-P1**（D-046）・長時間 |
| E2E-12 | 向きとレイアウトの判定（02 v1.1 P1-M6。06 §7.1 の rotate・tablet-webkit）: タッチの横向き 844×390・915×412・932×430・926×428 で「縦向きでどうぞ」→ 閉じると縮小表示。マウスの 1366×768・1366×640・1280×720・1280×600・1024×640 は横長で、速度ボタンの帯と左右パネルを含めてはみ出さない（高さの配分の式。G0 UX-02）。1100×560 は縮小表示。iPad の 1180×820（タッチ）は横長、820×1180 は中央寄せの縦 | **P1-M6**、§5.6(3) |
| E2E-13 | Android の戻る（`page.goBack()`）でシーンが1つ戻る。試合中は一時停止になる | 戻る操作 |
| E2E-14 | ×1 の判定試合を手動時計で再生し、停止を除く表示時間が T(R)±2 秒 | **P1-T1** |
| E2E-15 | 拡張ビューポートと tier（安全領域の値あり。`debug.safeArea`）で全シーンの重なり・横スクロールなし。決定・次へ・速度・選択肢が画面の下 45%。最下部までスクロールしたとき、最後の要素の下端 ≤ 主ボタンの上端 − 8（UI-L6）。スクリーンショットを保存して前回と比べる | QE-01、UI-L1・L6・T4 |
| E2E-16 | 文字のはみ出し（全シーン × 全 tier × 文字サイズ「大」× 広いフォント。`debug.display`）。表示中の全テキストの計算後の `font-size` が 12px 以上・本文 15px 以上、Canvas の `ctx.font` が 12×dpr px 以上（`debug.drawLog`）（UI-X1） | QE-02、UI-X1・X2 |
| E2E-17 | 試合中に高さを 664⇄844 で 10 回変える。速度ボタンが表示領域の中、線の形が不変、例外 0 | QE-03 |
| E2E-18 | Chromium と WebKit の中で固定シード 200 試合（`debug.hashFights`）のハッシュが Node のゴールデン値と一致 | QE-04（G1 の条件） |
| E2E-19 | 画像の入力セット（EXIF 1〜8、透過 PNG、WebP、アニメ GIF、CMYK、0 バイト、途中で切れた JPEG、偽装、1×1、10000×500、8000×6000、SVG、寸法の上限超え）→ 取り込めるか理由つきの案内、例外 0 | QE-05、REQ-056 |
| E2E-20 | 保存の障害注入（`debug.faults`: IDB 無し・open が返らない・put で quota、localStorage の quota）→ 縮退と表示、起動の予算内、セーブが壊れない。**未来の版のセーブ・本体と控えの両方が壊れたセーブ・kv がメモリのとき**: 読み取り専用（またはメモリ）になり、画像が消えず、「はじめる」でも上書きされず、ローテーションが起きない（DATA-02 ⑤） | QE-06、DATA-02 |
| E2E-21 | モンキー再読み込み（1 キャリアの間に 30 回）→ 試合数 ＝ 戦績の合計、資金の収支、選択ログ不変、例外 0。**再開の直後に例外になるセーブを注入すると、2 回目でセーフモードが案内される**（DATA-10 ④） | QE-07、DATA-10 |
| E2E-22 | 音の状態（最初のタップの前は locked、後は running、非表示で suspended、復帰で running、ミュートで master が 0、設定の保存）。12R を ×2 で再生する間、同時に鳴る効果音が常に 16 以下（`debug.audio.voices`。UI-S2） | QE-08、UI-S1〜S4 |
| E2E-23 | ライフサイクル（pagehide・freeze・bfcache の pageshow、storage イベント） | QE-09 |
| E2E-24 | 読み込みのファズ（壊れた書き出しファイル 50 種、名前のファズ）→ 既存データ不変、例外 0、HTML が実行されない。**同じ id の画像を含むファイルを読み込み、途中で失敗させる・途中でページを閉じる**（各段階）→ 再起動の後、今のデータのまま（staging）か読み込んだデータ（committing）のどちらかに必ずなり、混ざらない（DATA-01 ⑤）。容量が足りないときは「画像を除いて読み込む」と「今の画像を先に消してから読み込む」が出る。（今 60・読込 60）（今 80・読込 30）（今 0・読込 100）の組み合わせで、検査と実際の結果が合う（r2 DATA-03）。committing の後に失敗すると 'importPending' になり、一時の画像が消えず、もう一度試すか画像を除いて完了できる（r2 DATA-02）。読み込みの直後に控えに戻しても、読み込む前のセーブが戻らない（r2 DATA-07） | QE-10、DATA-01 |
| E2E-25 | 表示値と内部値の一致（`core/format.js` の規則どおり）、再生位置より先の情報が DOM と `__game.match()` に無い、試合中に有効な操作の一覧 | QE-11 |
| E2E-26 | WebKit 向けの案内（`installFlow`・`importHint`・`transferredNotice`・書き出しの促し）の表示条件。起動前の環境は `window.__GAME_ENV__`（guidelines §6.2）。iOS・**iPadOS の UA（Macintosh かつタッチ）**・macOS の Safari で出て、Android・Chromium では出ない（r2 DATA-09）。削除の後の新しいセーブ・古いファイルの読み込みの後・移した直後の standalone で、促しと「未保存 N 試合」が正しく出る（r2 DATA-05） | QE-12、I-014・I-035 |
| E2E-27 | 性能（起動〔`app:ready`〕・長いタスク・タップの応答・シーンの切り替え・答え合わせの計算中の応答）。肖像: キャッシュ済みの 13 枚を 1 フレーム（16.7ms）以内に描き、キャッシュなしの 13 枚の生成が CPU 4 倍で合計 150ms 以内（`debug.perf().portraitGenMs`。UI-P2） | QE-13、guidelines §1、UI-P2 |
| E2E-28 | アクセシビリティ（文字サイズ「大」、`prefers-reduced-motion`、グレースケール、コントラスト）。色以外の手がかり: 相手の HP 線が破線（`setLineDash` が空でない）・ゾーンのハッチの角度が自分と相手で違う・採点帯のマスに文字がある（`debug.drawLog`。UI-A1）。読み上げ: ダウン・KO・ラウンド終了で `aria-live` の領域に文が入る、選択肢シートが `role=dialog` で開くと最初の選択肢にフォーカス（UI-A4） | QE-14、UI-A1・A4・M1 |
| E2E-29 | 実時間のスモーク（早送りなし、×2 で 4R を 1 試合、選択 1 回） | QE-15 |
| E2E-30 | オフラインでの完走（読み込んだ後に `setOffline(true)` → 作成 → 1 試合 → 画像の取り込み → 書き出し） | QE-16 |
| E2E-31 | ホバー無し・PC のキーボード | QE-17 |
| E2E-32 | 肖像の網羅（全画面・全人物、変化しない、ユーザー画像の対象、エディタの全操作、リングの色）。同じ表示区分では生成絵とユーザー画像に同じマスク（角丸／円）と枠（UI-P5） | QE-18、UI-P5 |
| E2E-33 | オート: シートが一度も出ず時計が止まらない、設定の保存、試合中に設定を変えても結果が変わらない、ハッシュが手で同じ選択を与えた試合・スキップの試合・Node と一致 | QE-19、ADR-0014 |
| E2E-34 | 新規作成 → デビュー戦 1 試合で、作戦の選択（3 択）と試合中の選択（勝負どころを含む）のログが各 1 件以上ある。試合中の選択が必ず出るシードを `sim seeds` で探して `test/fixtures/e2e_seeds.json` に固定する（デビュー戦が 2R 以降に入るもの。RV-GDD-02） | **P1-E3** |
| E2E-35 | 演出の安全と同期（ダウンの多い試合を固定シードで再生。`debug.fxLog`）: ①どの設定でも、任意の 1 秒の窓の中の閃光（白い閃光・端の帯の点滅・フラッシュ）が 3 回以下（UI-M2。光過敏への配慮）②各打撃で、音の予約時刻と描画のインパクトの時刻の差が 16.7ms 以内（UI-M3）③k＝5 のダウン演出と、ラウンド間の時間が演出表どおり（UI-M5） | UI-M2・M3・M5 |

**静的検査（`npm run lint`。旧 SC）**: LINT-01 出力が 1 ファイル・外部 URL と外部へ出る API が無い／LINT-02 CSP の位置と文字列とハッシュ／LINT-03 ホーム画面用の meta・アイコン・マニフェスト／LINT-04 音声・画像ファイルが無い（アイコンの PNG を除く）／LINT-05 `:hover` だけで表示が変わる CSS の規則が無い、長押し・ダブルタップの処理が無い（`dblclick` の購読、`contextmenu` を使う処理。長押しメニューを止める `preventDefault` だけは許す。UI-T3）／LINT-06 下限で使えない API が無い。**LINT-07〜15（T1a で足した。中身は `docs/tech/tasks/T1_spec.md` §1.4）**: LINT-07 依存方向と循環／LINT-08 core などの決定性の禁止 API（`core/text.js` の `Intl.Segmenter`・`normalize` だけ例外）／LINT-09 DOM への文字列の差し込み・インラインのイベント属性・`postMessage`／LINT-10 `eval` 類／LINT-11 規約（default export・`console` の直接呼び出し・行数）／LINT-12 `match/runner.js` の import・`choices:'off'` の場所／LINT-13 名前の入力欄の属性（DATA-12）／LINT-14 `// @ts-check`・`@ts-ignore`／LINT-15 サイズ予算と本番のビルドに開発用の物が無い。LINT-01 にはソースの外部通信の検査と DATA-12 の追加の禁止リストも含む。

### 11.5 `window.__game`
- 契約の正は **guidelines §6.2（v1。ADR-0010）**。`apiVersion: 1`、返す値は JSON にできる複製、`debug` は `?debug=1` か dev ビルドのときだけ、再生位置より先の試合の情報を返さない（`debug.peekBuffer()` を除く）。04 §12 の `window.__game.ui` は `layout()`・`debug.fxLog()`・`debug.audio.voices()`・`debug.perf()` に統合する。
- 実装は `app/debug.js`。本番ビルドにも含める（配布物 1 枚でテストする）。チートの防止は目的にしない（1 人用ゲーム）。
- 自己診断 `?selftest=1`（T1 で作る）: 実機で保存・画像・音の解除・決定性のハッシュ・fps・予報の時間・起動時間・`persist()` の結果・ビューポートの高さと安全領域を調べて 1 画面に出す（スクリーンショットで報告）。

### 11.6 受け入れ基準と検証手段の対応（Phase1。基準の正は GDD §12.2 と 06 §15.2）
| ID | 手段 |
|---|---|
| P1-U1〜U6 | ユニット（§11.2）。合否は full |
| P1-S1〜S3 | `npm run sim -- accept --phase 1`（P1-S1 は B-01〜B-16・B-21・B-25〜B-29） |
| P1-U7 | ユニット（`fight.auto.test.js`＋`timeline.test.js`） |
| P1-E1・E2 | E2E-01・E2E-02 |
| P1-E3 | E2E-34 |
| P1-M1〜M4 | E2E-03〜E2E-06（＋E2E-15〜17） |
| P1-M6 | E2E-12（rotate・tablet-webkit のプロジェクト。02 v1.1 で追加された向きとレイアウトの判定） |
| P1-M5 | 実機（iPhone のみ。D-043）: 1 キャリアの完走・音・ホーム画面からの起動（https の方法は I-025 の判断）。Android は E2E の全プロジェクトで判定し、実機での確認ができないことは残存リスク（D-046）。基準は GDD §12.2（v1.2 で書き換え済み） |
| P1-D1〜D3 | E2E-07〜E2E-09＋ユニット |
| P1-D4 | E2E-32（対戦相手へのユーザー画像。GDD v1.1 で追加） |
| P1-P1 | E2E-11（CPU 4 倍の Chromium。D-046・ADR-0014 §6）。iPhone 実機の fps は自己診断で参考値として記録 |
| P1-T1 | ユニット（timeline）＋E2E-14 |
| P1-T2 | ユニット（minigame・成長） |
| P1-T3 | GDD §12.2 P1-T3: ①時間モデル（`sim time`。主）②ペルソナ・テストプレイの推定時間（端末内の記録 `career.playtime` から）③ユーザー本人の実機 1 キャリア（任意）④線の理由の説明。判定は 06 §15.2 |


---

## 12. Phase1 の作業分割（07 v1.0 のフェーズ P1-A・P1-B・P1-C に割り当てる）
07 v1.0（D-052）で Phase1 は 3 つのフェーズ（＝セッション）に分かれた。03 v1.0 のタスク T1〜T8 を次のように割り当て直す。各タスクは DoR（qa/README §6.1。受け入れ基準・関連リスク・テスト観点・テスト用フック）を満たしてから着手し、DoD（§6.2。ユニットテストの充足の判定は guidelines §7.5、コードレビューは §9）で閉じる。

### 12.1 フェーズとタスク・凍結点
```
P1-A 開発基盤と試合エンジン ─────────────────────▶ 企画受け入れ（軽量）→ G1
  T1a 開発の道具 ─┬─ T1b 決定性の土台 ─F1─▶ T2a 試合エンジン ─F2（T2a の完了時）─▶ T2b 選択肢とオート・T2c 予報とタイムライン・T2d sim CLI
                  └─ T1c ブラウザの基盤と実機の準備（T2a と並行してよい）
  T3a 型の前倒し（SaveData・Command・Settings・ID の規約）─F3 ・ B1 バランス調整（config/fight.js の値だけ）
       ※区切りの点: T1a・T1b・T1c の完了後（07 §4）。分割の詳細と理由は docs/tech/tasks/P1-A_tasks.md
P1-B 試合画面と肖像（縦切り）──────────────────────▶ 企画受け入れ → G1b
  T4a アプリの殻（シーン・ストア・設定・保存の最小限）─F4（初日）
  T5 試合画面 ・ T6 肖像（生成器から。F5 は初日）・ T7a サウンド ・ T8a ボクサー作成の画面
       ※区切りの点: 肖像の見本帳の承認の後
P1-C 育成・キャリア・セーブ（Phase1 完成）─────────▶ 実機確認 → 企画受け入れ → G2
  T3b キャリアのルール・bot・sim accept ・ T4b 書き出し・読み込み・障害注入・iOS の案内
  T7b ミニゲーム ・ T8b キャリア画面と統合 E2E
       ※既定の区切り: セーブ・書き出しの完成の後（前半＝T3b・T4b、後半＝T7b・T8b・テストプレイ・バランス・実機・受け入れ）
```
| 凍結点 | 時期 | 凍結するもの | 変更の手続き |
|---|---|---|---|
| F1 | P1-A の T1b 完了時 | `core/types.js` の基本型（§2.1〜§2.3）、`core/errors.js`、rng・hash（`checksum32` を含む）・seeds の定義と API、`config/` のファイル分け、ディレクトリ構成、§13 の規約 | テックリードの承認＋本書の更新＋dev_log |
| F2 | P1-A の T2a の完了時（S-009 で順に回すので、着手直後に凍結する必要が無くなった。`T2_spec.md` AC-T2a-13） | §3.3・§3.4 の関数シグネチャ、MatchEvent・TickFrame・FightResult・ChoicePrompt（`view`）の形、`test/fixtures/match_*.json` | 同上。形の変更は T5 の担当に通知 |
| **F3** | **P1-A の末（T3a）**。03 v1.0 の「T3 の前半」から前倒し | Command・CoreEvent・SaveData・HallData・Settings・Playtime の形、§2 の ID の規約、§3.5 の読み取り関数のシグネチャ（**BackupMeta は外す**。下の F3m） | 同上。**SaveData の変更は以後マイグレーション必須**（P1-B から `SAVE_SCHEMA` を付けて保存するため。07 §2 P1-B） |
| F3m | G0 第 3 回の r3 DATA-01（bootFail・playFail の置き場）と r3 DATA-03・09（meta の記録の表・promptedReasons の増え方）の設計を直したとき（推奨は P1-B の冒頭＝T4a の DoR の前。D-062 は P1-C の冒頭） | BackupMeta（`ringline.meta.v1`）の形 | 同上。P1-B までに meta を書くタスクは無い（T1 の boot は meta を触らない。§5.1） |
| F4 | P1-B の初日 | SceneDef/SceneCtx、store の API、`ui/components` の関数名と引数、`tokens.css` の変数名、`window.__game` v1 の骨格 | 同上 |
| F5 | P1-B の初日 | Portrait・PortraitParts、`buildPortraitSvg` の引数（`sizeClass`）、`portraitImg(character, size)` | 同上 |
- 共有ファイルの扱い: `core/types.js` は F1 以降**テックリードの承認制**（変更はテックリードが差分を指示し、依頼したタスクの開発者が入れる。並行するタスクのうち型を変えてよいのは一度に 1 つ。テックリードは製品コードを書かない。`docs/tech/tasks/P1-A_tasks.md` §1）。`config/*.js` はファイルごとに持ち主を決める（version.js = T1a〔`ENGINE_VERSION` は T2a〜T2c と B1 が上げる〕、fight.js = T2a〔B1 は値だけ〕、**timing.js = T2c**〔QS-08 を G1 の前に回すため。ADR-0012 追補〕、career.js = T3、ui.js = T4、storage.js・budget.js・backup.js = T4〔雛形は T1b・T1c〕、audio.js = T7、portrait.js = T6）。`data/*` の文言は GD の納品物で、開発者は仮データで進める（形は §6.5 T-12 の `{id,text,tags,vars}`）。

### 12.2 タスク
| タスク | フェーズ | 範囲 | 完了条件 |
|---|---|---|---|
| **T1a 開発の道具** | P1-A | package.json（guidelines §8 の devDependencies を exact で固定）・tsconfig 3 設定・playwright.config（全プロジェクトを定義）、`tools/` の build（CSP ハッシュ・metafile・サイズ予算）・check（LINT-01〜06 と guidelines §10 の lint。DATA-12 の追加）・coverage・gate・budget・icon・serve（http）、`src/index.html`・`main.js`・`app/boot.js`（最小の骨格。**meta・bootFail・セーフモードは入れない**。§5.1）、`config/version.js`、`styles/base.css`、E2E の共通フィクスチャとスモーク | `npm run build` で `dist/index.html` 1 枚（2 回のビルドで一致）／`npm run lint`・`npm test`・`npm run check` がグリーン（sim の段は T2d まで省略）、カバレッジの集計が動く／E2E スモーク（起動・横スクロールなし・外部要求0・コンソールエラー0・CSP 違反0）が iphone13-webkit（390×664）・pixel7-chromium・desktop-chromium・file-chromium で通る／lint の規則と共通フィクスチャに壊し試験。詳細は `docs/tech/tasks/T1_spec.md` §1 |
| **T1b 決定性の土台** | P1-A | `core/types.js`（F1 分）・`errors.js`・rng・hash（checksum32）・seeds・math・text、`config/` の雛形、`tools/golden.mjs`・`test/fixtures/golden_rng.json`、`test/helpers/builders.js` の骨格 | rng・hash・checksum32・detExp・detLog のゴールデン値を 16 進で固定（標準の FNV-1a の値との突き合わせを含む）／カバレッジ 100・95・100／**F1 の凍結**。詳細は `T1_spec.md` §2 |
| **T1c ブラウザの基盤と実機の準備** | P1-A | `platform/` の env（`__GAME_ENV__`。`env.calc.js`）・viewport・kv（`kv.calc.js`）・lifecycle・images（プローブだけ）、`app/debug.js`（`__game` v1 の version・ready・scene・errors と `debug.hashFights` の口）・`errors.js`・`log.js`、自己診断 `?selftest=1`（スパイクの画面は `&spike=1`）・`audio/probe.js`、`tools/dev.mjs`・`serve --https`・`--ca`・`devcert.mjs`、`docs/test_reports/spike_P1-A.md`・`docs/tech/device_setup.md` | E2E スモークに `__game` と自己診断を足してグリーン／`__GAME_ENV__` の偽装は `?debug=1` のときだけ／kv・ImageStore の縮退／ゴールデン値が Chromium・WebKit の中で Node と一致／スパイクの PC の分の結果と手順書。file:// と LAN のスマホの起動画面の確認は DR-0（ユーザー）。詳細は `T1_spec.md` §3 |
| **T2a 試合エンジン（選択肢なし）** | P1-A | `core/fight/api.js`（03 §3.3。予報・答え合わせはシグネチャだけ）・`test/fixtures/match_*.json` と `core/fight/*`（state・tick・actions・combat・stamina・flow・down・scoring・rounds・markers・recorder。回復・ボディを含む）、`config/fight.js`、`data/styles・tactics・traits`、`simulateFight`（`choices:'off'`）・`hashMatch`、`debug.hashFights` の本実装 | P1-U1（選択なし）・P1-U2・P1-U4・回復のユニット（full）／乱数の引き順を `tick.js` に明記し 1 tick の回数をテスト／試合のゴールデン値／**E2E-18**（Chromium・WebKit の中のハッシュ ＝ Node） |
| **T2b 選択肢とオート** | P1-A | `core/fight/choices.js`・`modifiers.js`・`eligible.js`（Effect の形）、`data/choices.js`（`EFFECT_KEYS`）、`applyChoice`・`autoChoice`・`replay`（`ReplayMismatchError`）、`choiceMode:'auto'` | P1-U5・P1-U7（QU-09。SPEC-01・05 の性質テスト）・P1-U1（ランダムな選択ログ、full） |
| **T2c 予報・答え合わせ・タイムライン** | P1-A | `core/fight/forecast.js`・`review.js`（共通乱数・`diffWithinNoise`）、`match/timeline.js`・`config/timing.js`（持ち主）、`core/career/timeModel.js`（式） | P1-U3・`timeline.test`（P1-T1 の計算部分）・`review.test` |
| **T2d sim CLI と指標** | P1-A | `tools/sim.mjs`・`tools/sim/*` の fights・diff・styles・tactics・info・calib・stamina・choices・dominance・auto・duration・seeds・smoke・bench・one（`--svg`）、キャリアのハーネス（`tools/sim/careerHarness.js`＋`sim careers --harness`・`sim time --harness`。試作のキャリア層に本番の試合エンジンを差し込む。`P1-A_tasks.md` §7）、T-10、`gate.mjs` の sim の段、予想勝率とスカウティングの幅の純粋関数（`core/career/offers.js` の一部を前倒し） | B-01〜B-14・B-09b・B-25〜B-27・QS-08・QS-09 が sim で計測・出力される（係数調整は B1）／`sim smoke` 30 秒以内／bench で予報 200 本の所要と PC の速さの基準値を報告／**ld19 の基準値の再現**（qa_repro_2026-11-09 §2.3。外れたら原因を切り分けて記録。B1 の入口）／キャリアのハーネスで B-30（G1 の条件。D-060）・B-28・B-17 ほかを計測／G1 の対象として提出 |
| **T3a 型の前倒し** | P1-A の末 | `core/types.js` の F3 分（Command・CoreEvent・SaveData・HallData・Settings・Playtime・ID の規約。BackupMeta は F3m）、`core/save/schema.js`・`migrate.js`（schema 1）・`safeJson.js`・`exportFormat.js` の骨格 | F3 の凍結／save・export のユニットの骨格（validate・safeJson・checksum・ID の規約）がグリーン |
| **T4a アプリの殻** | P1-B | `app/*`（store・router・loop・scheduler・time・settings・errors・log・debug）、`platform/saveStore`（書き込み・読み込み・控え）、`ui/dom・hit・components`、`styles/tokens・layout・components`、シーン title・settings（最小）・rotate、`ui/match/layout.calc.js` | E2E-03・04 の巡回の仕組みが動く／破損セーブの復旧（ユニット＋E2E）／戻る操作（E2E-13）／保存できない環境の表示／`SAVE_SCHEMA` を付けて保存する |
| **T5 試合画面** | P1-B | `match/*`（runner・clock〔区間ごとの速度の決まり〕・director・commentary・summary）、`ui/canvas/surface・graph・boxers・poses・effects`、`ui/match/*`（選択肢シートの一時停止、オート、予報の待ち）、シーン entrance（予報）・match・result（答え合わせ） | P1-T1（ユニット＋E2E-14）、P1-M3・M4（E2E-05・06）、中断再開（E2E-10）、×2 の自動選択・時間切れ・スキップ・オート（E2E-33）、E2E-11（CPU 4 倍で平均 45fps 以上）、E2E-15〜17・25・29 の試合画面の分 |
| **T6 肖像システム** | P1-B | `portrait/*`（`sizeClass`）、`ui/components/portraitImg`、シーン portraitEditor、`ui/crop/cropper`、`platform/imagePipeline`・`imageSniff.calc.js`・`images/*`、プリセット16（絵柄は UI 担当と協働）、`tools/portraitSheet.mjs` | P1-D2（E2E-08）、P1-D3（E2E-09＋ユニット）、E2E-19、プリセット×区分のゴールデン値・組み合わせ数・QU-04・07・08、エディタの全操作が 44px 以上、実機で 4000×3000 の取り込みが 2 秒以内、見本帳をユーザー確認に出せる（I-005） |
| **T7a サウンド** | P1-B | `audio/*`（engine・voices・sfx・crowd・music・songs）、試合と director への効果音・BGM の配線、`iosPlayback`（audioSession の機能検出） | 解除前の再生要求が例外にならない／最初のタップ後に `audio.state==='running'`（E2E-22）／一時停止・×2・スキップ・非表示で BGM と歓声が正しく止まる・変わる／30 分相当で AudioNode が増え続けない |
| **T8a ボクサー作成の画面** | P1-B | シーン create（S20 を埋め込む。名前の正規化 `core/text.js`）、作成 → 1 試合 → 結果の通し（P1-B の縦切り） | 縦切りの通しの E2E（作成 → 1 試合 → 結果）が全プロジェクトでグリーン／QU-06 |
| **T3b キャリアのルールと bot** | P1-C 前半 | `core/career/*`（create・growth・camp・minigame の判定・opponents・offers・prefight・postfight・retire・unlocks・commands・bots）、`core/format.js`、`core/backup.js`、`data/menus・classes・names・blocklist`（仮データ可）、`tools/sim` の careers・names・accept | P1-U6（full）・P1-T2・QU-01・QS-07 合格／P1-S2・S3・B-15〜B-21 が計測される／`reduce` の受理・拒否表のテスト／bot で 1,000 キャリアが例外なく完走 |
| **T4b 書き出し・読み込み・障害・iOS の案内** | P1-C 前半 | `platform/exportImport`・`files`・`perf`・`wakeLock`・`haptics`、データの削除（§9.7）、`backupAdvice` の画面への配線（タイトル・設定・ホーム画面の案内・移し方。文言は 04）、シーン records・settings（全部） | P1-D1（E2E-07）、E2E-20・23・24・26、`persist()` の時点、データ削除の E2E |
| **T7b ミニゲーム** | P1-C 後半 | シーン minigame、ミット・タップの判定の配線 | ミット・タップの判定ユニット・実機で補正の既定値（DEV-07） |
| **T8b キャリア画面と統合 E2E** | P1-C 後半 | シーン home・offer・camp・prefight（オートの切り替えを含む）・history・statDetail・retire、段階解放、§11.4 の全シナリオの実装と全プロジェクトでの実行、プレイ時間の記録の配線 | P1-E1・E2・M1・M2 が全プロジェクトでグリーン／E2E-21・27・28・30〜32／クイック進行で必須タップ3〜4回／debug 早送りで1キャリア完走／コンソールエラー0 |
- 開発以外の並行作業: GD（実況・名前・異名・説明カード・ブロックリストを `src/data/*_ja.js` の形式で納品）、UI（`tokens.css`・`poses.js` の角度値・肖像パーツの絵柄・`songs.js`）、バランス担当（P1-A の後半で `config/fight.js`、P1-C で `config/career.js` の係数だけを調整）。
- 各タスクの担当は自分の範囲外のファイルを大きく変えない。範囲外の修正が必要なら、その持ち主のタスクに依頼するか、テックリードに提案する（CLAUDE.md のロール規定）。

---

## 13. コーディング規約
| # | 規約 |
|---|---|
| 1 | すべての `.js` の先頭に `// @ts-check`。export するものには JSDoc（引数・戻り値・意味）。型は `core/types.js` の typedef を `@typedef {import('../core/types.js').Boxer} Boxer` で参照する |
| 2 | ES Modules。import の拡張子 `.js` を省略しない（Node でそのまま動かすため）。**named export のみ**（default export 禁止。例外は `playwright.config.mjs` だけ〔Playwright が default export を読むため。T1_spec §1.4 LINT-11〕） |
| 3 | `core`・`match`・`portrait`（render.js 以外）は DOM と時刻と `Math.random` を使わない。乱数は**必ず `rng` 引数（Rng）経由**で受け取る。モジュールの最上位に乱数や可変の状態を置かない |
| 4 | 決定性の演算規則（§3.2）。超越関数・`**` 禁止、`core/math.js` を使う。合計の順序は `STAT_KEYS` の順 |
| 5 | **純粋関数**を基本とし、入力を書き換えない（新しいオブジェクトを返す）。例外は `core/fight` の MatchState（§3.2）だけ。dev ビルドではストアの状態と MatchInput を deep freeze して違反を検出 |
| 6 | **マジックナンバーは `src/config/` に集約**し、GDD の節番号をコメントに書く（例 `JAB_BASE_HIT: 0.45, // §3.4`）。コード中に書いてよい数値は 0・1・−1・2（半分）・100（百分率）と配列の添字だけ。表は `src/data/` |
| 7 | 文言は `src/data/*_ja.js` に置き、コードに日本語の表示文字列を書かない（デバッグ表示を除く）。コメント・ドキュメントは日本語、識別子は英語 |
| 8 | DOM は `ui/dom.js` の `h()`・`textContent` で組む。**`innerHTML`・`insertAdjacentHTML`・`outerHTML` に動的な文字列を入れない**（読み込んだセーブの名前などによる注入防止）。インラインのイベント属性も使わない（CSP） |
| 9 | 保存・ファイル・画像・音声の API は `platform/`・`audio/` の包みだけから呼ぶ。直接 `localStorage`・`indexedDB` を触らない。すべて try/catch し、失敗は結果オブジェクト（`{ok:false, reason}`）で返す（想定内の失敗は例外にしない。guidelines §5.6） |
| 10 | イベントリスナーはシーンの `unmount` で必ず外す（`ui/dom.js` の `on()` が解除関数を返す）。タイマーも同様 |
| 11 | rAF の中で配列・オブジェクトを毎フレーム作らない。Canvas の `shadowBlur`・`filter` は使わない（低スペック端末で重い） |
| 12 | 名前: 関数・変数は camelCase、型（typedef）は PascalCase、定数は UPPER_SNAKE、ファイルは camelCase.js（src/ の JS。言語などの接尾辞は `strings_ja.js` のように下線で付けてよい。tools/・test/ の道具とテストの補助は `check_dist.mjs` のような下線の区切りも許す。T1a-2 のレビュー SPEC-09）、シーン ID は小文字 |
| 13 | 書式: 2 スペース、セミコロンあり、シングルクォート、1 行 120 字以内（`.editorconfig`）。フォーマッタの依存は入れない |
| 14 | テスト: 新しい純粋関数にはユニットテストを付ける。GDD の式は「手計算した具体例」をテストにする。バグを直すときは再現テストを先に書く |
| 15 | `npm run lint` が検査するもの: guidelines §10（層の依存方向と循環〔§1.1〕、core 等での禁止 API、下限で使えない API、`innerHTML` 等、`eval`・`new Function`、外部通信の API と URL、default export、`console.*` の直接呼び出し、ファイルの行数、`:hover` だけの規則、型検査 3 設定、dist の検査） |
| 16 | エラー処理: 想定内の失敗は `Result`、プログラムの誤りは `Error` の派生クラス（`code` つき）を投げて境界で捕まえる。空の `catch` は禁止（意図して無視するときは理由のコメント）。浮いた Promise を作らない（guidelines §5.6） |
| 17 | ログは `app/log.js` だけ（`console.*` を直接呼ばない。想定内の失敗を `console.error` に出さない）。外部に送らない（guidelines §5.7） |
| 18 | 画面に出す数値の丸め・ランク・％は `core/format.js` の関数だけで作る（UI で丸めない。T-15） |
| 19 | 時刻・乱数・保存先・環境・音声の生成は注入する（`TimeSource`・`Rng`・`kv`・`ImageStore`・`env`・`AudioContext` の生成。guidelines §6.1）。`reduce` は `(save, cmd, ctx)` 以外に依存しない |
| 20 | 名前・型・JSDoc・`any` の扱い・設定値の置き場所の細則は guidelines §5.3〜§5.5、レビューの観点は §9 |

---

## 14. P1-A で行うスパイク（推測で断定せず、実機・実ブラウザで確かめる項目。結果は `docs/test_reports/spike_P1-A.md`）
| ID | 確かめること | 環境 | 決めること（結果が悪い場合の代替） |
|---|---|---|---|
| S-1 | IndexedDB が開けるか・初回 open が返らないことがあるか・100 枚（約 5MB）保存できるか。**Safari のタブとホーム画面のアプリで保存領域が分かれるか**（DEV-13。I-035） | iOS Safari（タブ／ホーム画面／プライベート）、PC の Chrome・Edge・Firefox の https と file://（Android は実機なし。D-043） | §7.7 のプローブのタイムアウト値。使えない環境では `ls`→`mem`。§7.8 の移し方の前提 |
| S-2 | localStorage の実効上限（文字数）と超過時の例外 | 同上 | §7.8 の 250 万文字の予算の妥当性 |
| S-3 | data URI の apple-touch-icon を iOS が使うか、standalone で起動するか、`black-translucent` とセーフエリア（Android の data URI のマニフェストは実機が無いので確かめない） | iPhone 実機（https の環境は I-025 の判断。案A ならローカル https、案C なら公開直前の回） | 代替: iOS は画面のスクリーンショットのアイコンを許容 |
| S-4 | `<input accept=".json,application/json,text/plain">` で JSON が選べるか、iOS standalone での `navigator.share({files})` と `<a download>`、Android の download | 実機 | accept を外す、共有と download の順序 |
| S-5 | HEIC の扱い（iOS の変換、Android）、縦撮り写真の EXIF 回転、4800 万画素の写真で落ちないか、256×256 JPEG のサイズ | 実機 | デコード経路（`<img>` か `createImageBitmap`）、作業 Canvas の長辺 |
| S-6 | 音の解除、消音スイッチ、`navigator.audioSession.type='playback'`（https の要否を含む）、着信後（interrupted）の復帰、Bluetooth イヤホンの遅れ | iPhone 実機（http と、I-025 の https の環境） | §8.2・§8.4 の手順、`iosPlayback` を出すか、ミット・タップの補正の既定値 |
| S-7 | 試合画面の fps、予報 200 本の時間、DPR3 端末の Canvas の負荷（Android の実機は無いので、CPU 4 倍の Chromium の値で判定し、iPhone の値は参考。D-046） | iPhone 実機（LAN）、Chromium の CPU 低速化 | 演出モードの閾値、DPR 上限、予報の本数、PC の速さの基準値（guidelines §1.3） |
| S-8 | iOS Safari のツールバーの出入り・ソフトキーボード表示（名前入力）での `--app-h`、bfcache 復帰 | 実機 | §5.6 のレイアウトの調整 |
- 実機の確認はユーザーに依頼する場合がある（I-019）。手順書（LAN の URL の開き方・確認項目・`__game.debug` の値の読み方）を T1 で用意する。設定画面に「端末診断」（保存方式・容量・fps・予報時間・音声の状態を表示）を置き、実機確認を数値で報告できるようにする。

---

## 15. GDD への疑問点・提案の状態（v1.2 の時点）
03 v1.0 の Q-01〜Q-17 は、企画オーナーの回答案（`docs/pm/lead_designer_drafts.md`、テックリードの技術レビュー `docs/tech/reviews/lead_designer_drafts_review_2026-11-07.md`）と PM の決定で、すべて扱いが決まった。回答は GDD v1.2 に入ったので、本書は GDD の節番号で参照する。
| ID | 内容 | 状態 | 本書の反映先 |
|---|---|---|---|
| Q-01 | ラウンド間の回復の式 | 決定（企画オーナー。式と順序） | §3.3 |
| Q-02 | 試合開始時の HP・ST・M・G | 決定（03 のとおり） | §3.3 |
| Q-03 | ボディの打撃の判定 | 決定（ボディ係数 > 1 の間の打撃） | §3.3 |
| Q-04 | 演出が ×2 で縮むか | 決定（縮む。判定の発表・KO のスタンプ・選択の入力は縮めない。下限あり） | §4.5 |
| Q-05 | ヒットフレーム | 決定（先手 40%・後手 60%、60ms・15%） | §4.5 |
| Q-06 | 持ち越しと勝負どころ | 決定（持ち越しを優先） | §3.3 |
| Q-07 | 肖像のキャッシュ | 決定（03 の案。DOM は SVG の `<img>`） | §7.5 |
| Q-08 | 派生シードの追加 | 決定（03 の案） | §3.1 |
| Q-09 | 答え合わせの共通乱数・誤差の範囲 | 決定（共通乱数、対の差の SE） | §3.4 |
| Q-10 | localStorage 縮退時の画像の上限 | 決定（100 万文字。ADR-0004） | §7.8 |
| Q-11 | 書き出しの順序 | 決定（2 段階のタップ、iOS は Web Share が先） | §9.6 |
| Q-12 | 試合画面の基準の高さ | 決定（tier C を主な形） | §5.6 |
| Q-13 | 予報の待ち | 決定（入場の開始から 3.0 秒で打ち切り） | §3.4 |
| Q-14 | WebKit の E2E の意味 | 決定（エンジンとしての確認） | §11.4 |
| Q-15 | GDD §2.7 の JSDoc | 決定（型の正は 03 §2） | §2 |
| Q-16 | devDependency の追加 | 決定（D-015、ADR-0008。`@types/node` も追加） | §10.1 |
| Q-17 | https が要る実機確認 | **決定（D-063）**: 案A（PC のローカル https。外部に公開しない）。道具は T1c-2（`tools/devcert.mjs`・`serve --https`。T1_spec v0.9.5 で ps1 から置き換え）、手順は `docs/tech/device_setup.md` | §10.4 |

**v1.2 で挙げた判断待ち（R-1〜R-6）の状態**
| # | 事項 | 状態 | 本書の反映先 |
|---|---|---|---|
| R-1 | 横向きの案内を閉じた後の表示 | **決定（GDD §10.1）**: 試合画面は横長レイアウトを高さに合わせて縮小、ほかの画面は 480px の中央カラム | §5.6(3) |
| R-2 | 書き出しファイルの読み込みで、殿堂を置き換えるか統合するか | **決定（D-057）**: Phase1 は置き換え＋確認ダイアログに件数。読み込みの前に今のデータの書き出しを促す。careerId での統合は P3 で決める | §9.6 |
| R-3 | 対戦相手へのユーザー画像の設定の導線と P1-D4 | **決定（GDD §10b.4-8・P1-D4）** | §7.4、E2E-32 |
| R-4 | 間引きで演技させる条件 | **決定（GDD §3.9）**: τ_eff ≥ 0.10 秒なら JAB・ストレートは演技、COMBO は最後の 1 発で代表 | §4.4・§4.5 |
| R-5 | Phase1 の選手プール・再戦の規則 | **規則は決定（GDD §7.1）**: クラスごとに 8 人、リベンジ、同期。**Phase1 に入れる（D-057）** | §7.4、§2.4 の `Career.pools` |
| R-6 | 選択の重み・支配的な選択肢・オートの質の目標 | **決定（S-002）**: B-25 ≥6pt（合否）、B-26 は報告だけ、B-27 どの選択肢も最良が 60% 以下（合否）、QS-09。おまかせ方針の状況の規則の中身は GDD §4.5 | §11.3、§3.3 |

---

## 16. 主なリスク
| リスク | 影響 | 対策 |
|---|---|---|
| 劇画風の標準絵の品質（I-005） | ユーザーの満足度 | T6 の初期に見本帳（`tools/portraitSheet.mjs`）を作りユーザー確認。パーツは差し替え可能なデータ |
| iOS 固有の挙動（音・保存・ホーム画面）を Windows で再現できない（I-019・QR-008） | 実機で初めて見つかる不具合 | スパイク S-1〜S-8 を P1-A で前倒し。自己診断 `?selftest=1`。実機の回を分ける（06 §7.3）。https の環境は I-025 |
| iOS の 7 日削除（I-014・QR-009）とホーム画面のアプリの保存領域の分離（I-035・QR-049） | データの消失・「データが消えた」という誤解 | §7.8・guidelines §4.7（出来事を起点にした書き出しの促し、タイトルに常に「読み込む」、移し方の案内）。残存リスクの受け入れは PM（PI-008） |
| Android の実機が無い（D-043・D-046） | Android 固有の挙動（戻る・ツールバー・キーボード・ホーム画面・ダウンロード）が確かめられない | Chromium のエミュレーションと CPU 低速化で判定。残存リスクとして周知。Android Emulator の導入はユーザー判断（PI-012） |
| 決定性の破れ（JS エンジン差・乱数の引き順の変更） | 再開・シード共有の不一致、ゴールデン値の崩れ | §3.2 の演算規則を lint で機械検査。ENGINE_VERSION とゴールデン値の運用。E2E-18 と自己診断で Node・Chromium・WebKit・iPhone のハッシュを突き合わせる |
| 試合画面の性能（低スペック端末） | P1-P1 不合格 | 差分描画・DPR 上限・演出モードの自動切替・試合中の計算の 4ms 分割。E2E-11（CPU 4 倍・6 倍）で継続監視 |
| 判定試合の時間（REQ-029。D-044） | 120 秒を超える試合 | `config/timing.js` の値だけで縮められる作り（§4.5）。QS-08 で分布を監視 |
| 単一 HTML の肥大（実況・名前・パーツ・イベント文） | 初回読み込みの遅さ | サイズ予算（生・gzip。guidelines §1.1）を lint で検査。内訳を build-report に出す |
| 読み込むデータ・画像の悪用・破損（QR-018・QR-022） | 起動不能・データの破損・注入 | 許可リスト方式の検証と組み立て直し（§9.3）、形式と寸法の事前検査（§7.6）、CSP のハッシュ（§5.6）、ファズ（E2E-19・24） |
| 2 タブ同時プレイ・別端末との上書き | セーブの巻き戻り | `storage` イベントで検出して再読み込み。書き出し・読み込みは上書き確認つき |

---

## 変更履歴
| 日付 | 版 | 内容 |
|---|---|---|
| 2026-11-07 | v1.0 | 初版（企画ワークフローのテックリード役） |
| 2026-11-07 | v1.1 | 版の表記だけ（改訂が利用上限で途中終了。D-053） |
| 2026-11-08 | v1.2 | テックリードが P0-10 で改訂: 技術指針と ADR-0001〜0014 の反映（TR-01〜31）、企画オーナーの回答案（TL-1〜8）、批評の 03 の分、07 のフェーズへのタスクの割り当て、QA の追加テストの取り込み（§0.1） |
| 2026-11-09 | v1.2（G0 の修正） | 版の番号は上げない。G0 第 1 回（DATA-02・01・04・07・08・10、SPEC-02〔D-061〕）、リードQA の確認 CK-G0-01〜06、第 2 回（r2 DATA-01〜03・05〜09）、その残り（r2 DATA-06 ③ の playFail を 0 に戻す条件を commitFight・newCareer に限定、DATA-02 の孤児の削除から読み込みの記録の id を除く）を反映。判断の理由は ADR-0015 |
| 2026-11-09 | v1.2（G0 の修正 2） | 企画オーナーの G0 修正（02・04）に追従: `ChoicePrompt.view` の採点帯の多数派を `scoreState`（2 人以上のジャッジの合計点。SPEC-05）に、`autoChoice` の受け皿（必ず提示された ID。SPEC-01）、`EligibleCond.anyOf`（OR。SPEC-02 の「TEC≥60 または CTR」）、発火はレベルの判定（SPEC-07）、理由ティッカーの選び方と保つ時間（UX-01）、横長の試合画面の高さの配分の式（境は高さ 600 のまま、縮小の基準は 1024×600）と E2E の寸法（UX-02）。勝負どころの組から「温存」を外した GDD の変更（ld19）に、ラウンド間の回復の注記を合わせた |
| 2026-12-04 | v1.2（P1-A のタスク分割） | 版の番号は上げない。P1-A の開始に合わせて、§12 の T1 を T1a・T1b・T1c に、T2 を T2a〜T2d に分け、B1（バランス調整）を足した（`docs/tech/tasks/P1-A_tasks.md`。キャリアの指標の扱いは同 §7 で判断待ち）。T1 の `boot.js` は meta・bootFail・セーフモードを入れない（§5.1。r3 DATA-01 の後）。F3 から BackupMeta を外して F3m に。`core/errors.js`・`platform/env.calc.js`・`kv.calc.js`・`app/selftest.js`・`audio/probe.js`・`tools/budget.mjs`・`test/tools/` を §1.3 に足した。`dist/` は追跡しない（ADR-0001 の追補）。`core/text.js` だけ `Intl.Segmenter` を使ってよく、保存の検証は書記素を見ない（ADR-0009 の追補）。D-063 で決まった事項（I-025 は案A、PC は Chrome）に §10.3・§10.4・§15 Q-17 を合わせた |
| 2026-12-04 | v1.2（P1-A のタスク分割の 2） | テストの番号の振り方（§11.1。QE-20・SC-07 以降は空いている次の番号、DEV はリードQA）、LINT-07〜15（§11.4）、`core/types.js` は F1 以降テックリードの承認制（§12.1）、T2d にキャリアのハーネスと ld19 の再現（§12.2。`P1-A_tasks.md` §7 の決定） |
| 2026-12-04 | v1.2（P1-A のタスク分割の 3） | §10.1 の `tsconfig.node.json` の対象から既存の道具とわざと違反した入力を除く。T1a は 2 回のワークフロー（T1a-1・T1a-2）で実装（`T1_spec.md` v0.9.2） |
| 2026-12-04 | v1.2（P1-A のタスク分割の 4） | F2 の凍結を T2a の完了時に（S-009 で順に回すため）。§1.3 の math.js から gaussApprox を外した（T1_spec §2.1）。T2 のタスク仕様 `docs/tech/tasks/T2_spec.md` v0.9 |
| 2026-12-04 | v1.2（文言のトーン） | §11.2 の `data.text.test.js`: 文言データに `tone`（`'humor'\|'serious'\|'light'`）を足した（guidelines T-12、TL-9） |
| 2026-12-04 17:23 | v1.2（ローカル https の道具） | 版の番号は上げない。リードQA の T1 DoR M-4 を受けて、§1.3・§10.1・§10.4・§12.2 の T1c・§15 Q-17 の `tools/devcert.ps1` を `tools/devcert.mjs`（Node の crypto だけ。PC の証明書ストアに触れず、CA の秘密鍵はファイルに書かない）に置き換え、scripts に `devcert` を足した。詳細は T1_spec v0.9.5 AC-T1c-13。あわせて `test` の script に道具のテスト（`test/tools/**`）を足した（T1_spec AC-T1a-06） |
| 2026-12-04 17:30 | v1.2（B-27 の本数） | 版の番号は上げない。§11.3 の B-27 の「重ければ 100 本」を消し、K=200 の凍結と、測り方の正が 06 §6.2.1 であることを書いた（リードQA の T2 DoR M-1） |
| 2026-12-04 17:33 | v1.2（実況の雑談のトーン） | 版の番号は上げない。§11.2 の `data.text.test.js` に、実況の雑談のレコードの `tone`（humor・serious）と雑談のユーモアの割合を足した（guidelines T-12 の追記 5） |
| 2026-12-04 20:17 | v1.2（会長のひとこと・トランクス） | 版の番号は上げない。§11.2 の `data.text.test.js` に会長のひとことの `tone` とユーモアの割合（guidelines 追記 6）、`portrait.test.js` の UI-R2 を 04 v1.2.1 に合わせた（トランクスの色は替えず、相手の両脇に腰ゴムの色の縦の線。REQ-09） |
| 2026-12-05 04:54 | v1.2（T1a-1 のレビュー） | 版の番号は上げない。T1a-1 のコードレビュー（`docs/tech/reviews/code_T1a-1_2026-12-05.md`）から: §10.1 の check の E2E スモークに file-chromium（4 プロジェクト。guidelines §10 とそろえた）。§10.2 の手順 3: `<!--` は置換せず、JS に残っていれば BuildError（AC-06・BREAK-10・SEC-05）。buildTime の「最後のコミットの時刻」の定義（`git log -1 --format=%ct -- .`）と、どちらも無いときの 0・`'none'`（T1c-1 から）。build.mjs の引数（`--dev` の出力先 `out/dev/`・`--check-dist`・`--no-build`・`--out`）。配置の手順（SEC-07）。§11.4 の webServer（`E2E_PORT`・`--host 127.0.0.1`）と共通フィクスチャ（`route.abort('failed')`・`routeWebSocket`・T1a の CSP 違反の拾い方・WebRTC の網）。§13 規約 2 の default export の例外（`playwright.config.mjs`） |
| 2026-12-05 06:36 | v1.2（おまかせのピンチ） | 版の番号は上げない。D-068（P-LD-05 の採用。条件の QS-09 は合格）: §3.3 の `autoChoice` の注に、ピンチの状況の規則を `config/fight.js` の `autoPinchRule` で選ぶこと（既定 `'loseHalf'`、前の規則 `'v12'` は ld19 の再現用）と、残りのラウンドを R−r+1 で数えることを書いた（T2_spec v0.9.8 AC-T2b-12）。チャンスの P-LD-07 はメイン PM の判断待ち |
| 2026-12-05 09:54 | v1.2（T1a-2 のレビュー） | 版の番号は上げない。T1a-2 のコードレビュー（`docs/tech/reviews/code_T1a-2_2026-12-05.md` §5.2）から直した: §1.2 の依存方向の表に `portrait/render.js` の行を足し、`*.calc.js` は層の行と両方が許すものだけとした（TL-04、guidelines v1.6 §5.2）。§10.1 に「作業フォルダのパスに `&` を含めない」を足した（DET-03）。§13 規約 12 に、ファイル名の下線の扱いを足した（src/ の言語の接尾辞、tools/・test/ の補助。SPEC-09）。§1.2 の core の禁止 API・test/unit の行と §3.2 の禁止の行を guidelines v1.6 §5.2 にそろえた（10:03） |
| 2026-12-05 13:43 | v1.2（T1b のレビュー） | 版の番号は上げない。T1b のコードレビュー（`docs/tech/reviews/code_T1b_2026-12-05.md`）から、§3.1 に引数の検査（deriveSeed の世界シードと createRng の種は安全な整数でなければ投げる、安全な整数は >>> 0）、シードのコードの検査文字が入れ替えを見つけないこと、dailySeed の入力の形、hash32 の数と 10 進の文字列が同じ鍵になること、fx の種の作り方（GDD の (fightNo, tick) との対応）を書いた。F1 で凍結 |
| 2026-12-05 13:55 | v1.2（T1b のレビューの追補） | 版の番号は上げない。§3.1 の引数の検査を直した: 世界シードと createRng の種は uint32 の整数だけ（13:43 の版の「安全な整数は >>> 0」をやめた）、例外は InvariantError（hash32 の鍵も）。§1.2 の core の行と §3.2 の禁止の欄に、LINT-08 の網（Math を値として使う形・識別子 Date・?. の形）を足した（guidelines v1.7 の追補） |
| 2026-12-05 14:28 | v1.2（T1b の承認） | 版の番号は上げない。§3.1 のコードの deriveSeed と createRng に、「実装は先に検査する（下の引数の検査）」の注を 1 行ずつ足した（コードの塊だけを読んで検査が無いと誤解しないように） |
| 2026-12-05 16:41 | v1.2（T1a-3 の DoR） | 版の番号は上げない。§3.2 の使ってよい演算に Math の定数 8 個を足し、「Math はこの一覧の名前だけ」と書いた（リードQA の DoR m-14） |
| 2026-12-05 16:53 | v1.2（D-070 の既定） | 版の番号は上げない。D-070 の追記 16:49、d047cf4（規則の形は採用、値は ld24 を暫定）を受けて、§2.3 の Effect.dur と Modifier.until の注に、チャンスの期限を chanceDurRule（既定 'rounds'）で置き換えることを書いた。新しい dur の形は足さない。§3.3 の autoChoice の注に、チャンスの規則を autoChanceRule（既定 'jabNB'）で選ぶことを書いた（T2_spec v0.9.14 AC-T2b-13）。16:55: Effect.dur の注に、6R 以下の試合の枠（chanceShortMaxR・chanceRoundsShort・bodyCostShort。S-017。既定は今の動きと同じ）を足した |
| 2026-12-05 17:03 | v1.2（GDD v1.2.5） | 版の番号は上げない。企画オーナーの GDD v1.2.5（49406ac）にそろえた: Effect.dur の注に GDD §4.3 の「2ラウンド先の終わりまで」と、P2 の弱点を突けは 8tick のままであることを書いた。autoChoice の 'jabNB' の作戦 B・N の行を、GDD §4.5 の書き方（3 つ目の枠の、提示されているほう）にした。値は 03 に写していない |
| 2026-12-05 19:29 | v1.2（T1a-3 のレビュー） | 版の番号は上げない。T1a-3 のコードレビュー（`docs/tech/reviews/code_T1a-3_2026-12-05.md`）から、§1.2 の core の行の禁止と test/helpers の行、§3.2 の禁止の行を guidelines v1.7 の追補 3 にそろえた（プロパティの位置とキーの Math・Date・Intl、WeakRef など、語の normalize、添字のキー） |
| 2026-12-06 01:28 | v1.2（T1a-4 の DoR） | 版の番号は上げない。リードQA の T1a-4 の DoR から、§1.2 の config・data の行に「禁止 API は core と同じ」を足した（guidelines v1.7 の追補 3 の追い §5.2。T1_spec v0.9.15 の N。HEAD の LINT-08 は config・data に当てておらず、config の `Date.now()` が通るため） |
