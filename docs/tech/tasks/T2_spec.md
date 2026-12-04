# T2 試合エンジン（T2a・T2b・T2c・T2d）と B1 の入口のタスク仕様（DoR 用）

- 版: **v0.9.1（案）**／作成: 2026-12-04 07:22・更新: 2026-12-04 17:30（変更履歴）／作成者: テックリード（`tech-lead`）
- 状態: **リードQA の DoR 判定あり**（`docs/qa/reviews/task_T2_2026-12-04.md`、17:22。T2a・T2b・T2c は通過、T2d は条件付き通過〔M-1 と §4.7 の ①〜④〕）。v0.9.1 で M-1・m-1〜m-3 と §4.7 の ①②④ を反映した。**§4.7 ③ の凍結する値は企画オーナーの同意待ち**（AC-T2d-10）。分割の全体と順序は `docs/tech/tasks/P1-A_tasks.md`、実行の順は S-009（T1a-1 → T1a-2 → T1b → T1c-1 → T1c-2 → **T2a → T2b → T2c → T2d** → T3a → B1。同じ作業ツリーで 1 本ずつ）。
- 正の文書: **02 GDD v1.2.1**（§3 試合の計算・§4 選択肢とオート・§5.1〜§5.2・§5.6〜§5.7・§12.1 対戦セットとシード・§12.2 受け入れ・§13 目標値）、03 v1.2（§2.3・§3.1〜§3.4・§4.5・§11.2・§11.3・§12）、`docs/tech/guidelines.md`（§1.3 性能・§5・§6.4 ゴールデン値・§7・§9）、ADR-0003・0012・0014、06（§6・§15.2）、`docs/qa/dor_backlog.md` §1、D-055・D-058・D-060・D-062、S-007。本書は「何を作り、何で完了とするか」だけを書き、式と数値は上の正を参照する（写さない）。
- 書き方: T1_spec と同じ（qa/README §6.1 の 8 項目の順。受け入れ基準の ID は `AC-T2x-nn`）。

## 0. 4 つに共通すること
- **作業の決まり**: T1_spec §0 と同じ（push・コミットしない、コメントは日本語、03 §13 の規約、guidelines §5）。製品コードは開発者のエージェントが書き、テックリードはレビューと充足の判定（P1-A_tasks §1、T-025）。
- **型**: `core/types.js` は F1 で凍結済み。T2 で型の追加・変更が要るときは、作業を止めずに deviations に書き、テックリードが差分を指示して承認する（一度に 1 タスク。T-025）。
- **設定値**: 試合の係数は `src/config/fight.js` の 1 か所（guidelines §5.5）。**初期値は GDD v1.2.1 の値**（G0 の修正の組 ld19。GDD §4.3 の注）。各キーの JSDoc に GDD の節を書く。`core/fight/**` に係数の直書きをしない（レビューで確認。例外は 0・1・−1 と配列の添字）。
- **企画オーナーが直接直してよい値（S-007。T2 で確定）**: `config/fight.js` の数値と、`data/styles.js`・`tactics.js`・`choices.js`・`traits.js` の**効き目の数値**（倍率・加算・確率・持続）。キー・配列の構造・式・コード・`EFFECT_KEYS`・提示の条件の形は変えない（変えるならテックリードへ）。直したら `npm run check` と該当の `sim` を回し、試合のゴールデン値は `node tools/golden.mjs --fight` で作り直して、理由を dev_log に書く。テックリードは「値だけの差分」であることをレビューする。合否の値はリードQA の再現（D-062）。
- **`ENGINE_VERSION`**（`config/version.js`）: P1-A の間は `0.x`。式・乱数の引き順・係数を変えたら上げ、ゴールデン値を作り直す（03 §3.3、guidelines §6.4）。
- **完了の申告**: T1_spec §0 と同じ（guidelines §7.5。check の表・coverage/summary.md・U1〜U8 の対応表・AC ごとの証拠・変えたファイル）。カバレッジの下限は `core/fight/**` 90・85・95、`core/career/**` 90・80・90、`match/**` 80・70・85（guidelines §7.1）。
- **性質ベースの件数**は `TEST_TIER=quick|full`。合否は full（03 §11.2）。試合のファイルを変えたコミットは `check` でも full（guidelines §7.3。T1a の gate が判定）。
- **実装のワークフローの観点の補足（lensNotes の案。サブPM へ）**: SPEC＝GDD §3〜§5 の式・手順と一字一句で照らす（03 だけでなく 02 を読む）。DET＝乱数の引き順（03 §3.1 と `tick.js` の表）、1 tick に引く回数、ゴールデン値、`choices:'off'` の結果が T2b の前後で変わらないこと。BREAK＝`config/fight.js` の係数を 1 つずつ変えてゴールデン値・手計算のテストが落ちるか、`EFFECT_KEYS` の外のキーで throw するか。

---

## 1. T2a 試合エンジン（選択肢なし）

### 1.1 範囲
- 作るもの: `core/fight/api.js`（03 §3.3 の全関数。`applyChoice`・`autoChoice`・`replay` の選択肢に関わる部分は T2b。T2a では提示が起きない）、`state.js`・`tick.js`・`actions.js`・`combat.js`・`stamina.js`・`flow.js`・`down.js`・`scoring.js`・`rounds.js`（ラウンド間の回復。03 §3.3）・`markers.js`・`recorder.js`（`full`・`summary`・`none`、`gOut`）、`forecast.js`・`review.js` は**シグネチャだけ**（中身は T2c。呼ぶと `InvariantError('未実装: T2c')`）、`choices.js`・`modifiers.js` は**発火しない骨格**（T2a の間は提示を出さない。形は T2b）、`config/fight.js`、`data/styles.js`・`tactics.js`・`traits.js`、`hashMatch`、`app/debug.js` の `hashFights` を試合の計算に差し替え、`test/e2e/determinism.spec.mjs`（E2E-18）、`test/fixtures/match_ko.json`・`match_tko.json`・`match_decision.json`・`match_golden.json`、`tools/golden.mjs --fight`、`test/helpers/builders.js` の `makeBoxer`・`makeMatchInput`。
- 正規分布の近似（GDD §3.1 の U₁+…+U₆−3、§3.8 の (U₁+…+U₄−2)·√3·3）は、使う場所に GDD の式どおりに書く（`math.js` には置かない。T1_spec §2.1）。√3 は定数の値で書き、`Math.sqrt` を呼ばない（03 §3.2）。
- **乱数の引き順**: `tick.js` の先頭のコメントに、GDD §3.2 の手順 1〜11 と、各手順で乱数を引く条件と回数の表を書く（03 §3.1。表が正、コードはその写し）。
- 作らないもの: 選択肢の発火・提示・効果（T2b）、予報・答え合わせの中身・タイムライン（T2c）、`tools/sim.mjs`（T2d）、画面（P1-B）。

### 1.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T2a-01 | **P1-U1（選択なし）**: `fight.determinism.test.js` で、同じ `MatchInput` を ①2 回 ②空のログの `replay` ③`advance` を乱数で決めた区間（maxTicks）に分けて進める、の 3 通りの `hashMatch` が一致。quick 200 シード／full 1,000 シード、R＝4〜12、標準対戦セット（GDD §12.1）の能力から |
| AC-T2a-02 | **P1-U2**: `fight.invariants.test.js` で I1（\|G\|=100 は決着の tick だけ、判定試合は全 tick で \|G\|<100）・I3（相打ちの KO なし）。quick 1,000／full 10,000 |
| AC-T2a-03 | **P1-U4**: `data.tactics.test.js`（5 すくみの 10 組がちょうど一方の勝ち、各作戦 2 勝 2 敗） |
| AC-T2a-04 | **乱数の回数**: 乱数を数える包み（テスト用）で、代表の場面（通常の打ち合い・カウンター・クリーン・ダウンと立ち上がり・ラウンドの終わり・採点）の 1 tick に引く回数が、`tick.js` の表から手で数えた値と一致 |
| AC-T2a-05 | **式の手計算（U6）**: `combat`（命中・ダメージ・カウンター〔TEC 差の項〕・クリーン・作戦の倍率・相性指数）・`stamina`（毎 tick の回復 0.33＋0.008·STA、消費の水準係数〔試合開始時の STmax から 1 回だけ〕）・`flow`（M・G・G_hp）・`down`（ダウン・立ち上がり・KO・TKO・レフェリーストップ・闘志再燃）・`scoring`（10-10 の帯・揺らぎ・ジャッジの合計）・`rounds`（回復の式と順序。最終 R の後は回復しない。`fight.recovery.test.js`）のそれぞれに、GDD の式から手で計算した例を 1 つ以上。期待値は数値で書き、テストの中で同じ式を計算し直さない |
| AC-T2a-06 | **ボディ**: `hits[].body` が GDD §3.5 の条件（打った側の作戦が B、または受けた側に効果が掛かっている間。カウンターの反撃も同じ）のときだけ true（手で作った状態で確かめる） |
| AC-T2a-07 | **設定値**: `config/fight.js` が `Object.freeze` された 1 つの表で、全キーに GDD の節の JSDoc がある。値が GDD v1.2.1 の値と一致する（企画オーナーが表で確認し、確認の記録をレビューに残す）。`core/fight/**` に係数の直書きが無い |
| AC-T2a-08 | **ゴールデン値**: `tools/golden.mjs --fight` が固定シード 50 試合（R＝4・6・8・10・12 の各 10）の `hashMatch` を `test/fixtures/match_golden.json` に書き、テストが一致を確かめる（`choices:'off'`）。`match_ko.json`・`match_tko.json`・`match_decision.json` は `record:'full'` のイベント列（T5 の見本。T2b で選択を含む例を足す） |
| AC-T2a-09 | **E2E-18（QE-04）**: `__game.debug.hashFights({seeds, R})` が試合を計算し、iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium の中の値が `match_golden.json` と一致 |
| AC-T2a-10 | **異常系（U4）**: 範囲外・NaN・未知の作戦やスタイルの `MatchInput` で `InvalidDataError`（`code` つき）。`createMatch` が入力を変えない（凍結した入力で確かめる） |
| AC-T2a-11 | **速さの記録**: Node で 12R・`record:'full'` の 1 試合と `record:'none'` の 1 試合の所要（中央値）を申告に書く（予算の判定は T2d の `bench`。guidelines §1.3: 画面の 1 試合は中位で 5ms 以下） |
| AC-T2a-12 | カバレッジ `core/fight/**` 90・85・95（`forecast.js`・`review.js`・`choices.js` の骨格は T2b・T2c の完了で満たせばよいので、T2a の申告では除外の一覧に書く） |
| AC-T2a-13 | **F2 の凍結**（T2a の完了時。S-009 で順に回すので、着手直後に凍結する必要は無くなった）: 03 §3.3・§3.4 のシグネチャ、MatchEvent・TickFrame・FightResult・ChoicePrompt の形、`test/fixtures/match_*.json` の形。型を変えた場合は、その差分をテックリードが承認してから凍結 |

### 1.3 トレース
GDD §12.2 P1-U1・U2・U4、§3（試合の計算の全体）。06 §15.2（G1 の条件: P1-U1〜U5・QE-04）。ADR-0012（QE-04＝E2E-18 は T1c が口、T2a が実装と spec。P1-A_tasks §4 ⑤）。D-055（発火の値は T2b）。

### 1.4 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-025（エンジン差で結果がずれる） | 03 §3.2 の演算規則（LINT-08）、正規分布の近似を乱数の和で、√3 は定数、E2E-18 で WebKit と Chromium の値を Node と突き合わせる |
| QR-026（GDD の未定義を推測で埋める） | 推測で埋めない: GDD に書いていない手順・値に当たったら deviations／questions に書き、テックリードが企画オーナーと決める（03 §3.3 の回復の決め方と同じ） |
| QR-029（線は上なのに判定負け） | `scoring` の手計算と、T2d の B-07 で監視 |

### 1.5 テスト観点
U1（R＝4・12、HP 0、G ±100、能力 1・99）、U2（I1・I3）、U3（3 通りの一致・ゴールデン・乱数の回数）、U4（AC-T2a-10）、U6（AC-T2a-05）。U5・U7・U8 は該当なし。

### 1.6 テスト用のフック
`record` の 3 段、`gOut`（予報用）、`hashMatch`、`__game.debug.hashFights`、`test/helpers/builders.js`、乱数を数える包み（テストの中だけ）。

### 1.7 依存・未解決
- 依存: T1b（F1: rng・hash・seeds・math・types・errors）、T1c（`app/debug.js` の口）。
- 未解決: なし。GDD v1.2.1 の値と ld19 の対応は、企画オーナーが AC-T2a-07 で確認する。

---

## 2. T2b 選択肢とオート

### 2.1 範囲
- 作るもの: `core/fight/choices.js`（発火の判定〔レベルの判定・武装と再武装・最小間隔・上限。D-055 の値。03 §3.3〕、持ち越しと勝負どころ〔GDD §4.1〕、提示の中身〔`ChoicePrompt.view`・`scoreState`・`autoId`〕、成否の判定〔`applyChoice` のときに本番の乱数を引く〕）、`modifiers.js`（Effect の展開・集計・期限。`EFFECT_KEYS` の外は throw）、`eligible.js`（名前つきの述語）、`data/choices.js`（GDD §4.3 の ChoiceDef 一覧・`EFFECT_KEYS`・§4.5 のおまかせの規則と欄）、`applyChoice`・`autoChoice`・`replay`（`ReplayMismatchError`）・`choiceMode:'auto'`（`by:'autoMode'`）・`simulateFight` の `log`・`chooser`（sim 用。乱数は sim 専用の派生シード `simBot`）。`match_choice.json`（選択を含むイベント列の見本）。
- 作らないもの: 画面・時計・×2・時間切れの演出（T5）。予報（T2c）。

### 2.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T2b-01 | **P1-U1（ランダムな選択ログ）**: AC-T2a-01 の 3 通りに、ランダムな選択ログ（提示ごとに提示された ID から無作為）を与えても一致。quick 200／full 1,000 |
| AC-T2b-02 | **選択なしは変わらない**: `choices:'off'` のゴールデン値（AC-T2a-08）が T2b の前後で一致（発火の判定は乱数を引かない） |
| AC-T2b-03 | **P1-U5**: `data.choices.test.js`（GDD §4.3 の全選択肢・§5.3 の作戦・§5.4 のペース・§7.4 の特性が Effect・ChoiceDef・EligibleCond の形で書け、key ⊂ `EFFECT_KEYS`、`G`・`M`・`hp` を含まない。データが JSON にできる） |
| AC-T2b-04 | **I2**: `modifiers.js` が `EFFECT_KEYS` の外の key で throw。どの選択肢の効果も G・M・HP を直接変えない（効果の適用の前後で G・M・HP が同じ。成否の判定の tick を含む） |
| AC-T2b-05 | **P1-U7・QU-09**（`fight.auto.test.js`。03 §11.2 の全項目）: オート ＝ 同じ ID を手で与えた試合 ＝ スキップ・時間切れで同じ ID になった試合（ハッシュ一致）。`autoChoice` が純粋で乱数を引かず、`view`・画面に出す値・自分の作戦と方針だけを読む（相手の作戦・真の能力を変えても結果が同じ）。1 tick に引く乱数の回数が手動と同じ |
| AC-T2b-06 | **SPEC-01**: `autoChoice` は常に提示された 3 つの ID のどれかを返す。全スタイル × TEC 59・60 × 全方針 × 全作戦 × 全種類（ピンチ・チャンス・勝負どころ・持ち越し）× `scoreState` の全通りの性質テスト。当てはまる規則が無い場面（堅実のチャンス、おまかせで作戦 O のチャンスなど）の受け皿のケースを手で書いたものも含める（dor_backlog SPEC-01） |
| AC-T2b-07 | **SPEC-05**: `scoreState` は 2 人以上のジャッジの合計点で決まる。ラウンドごとの多数派と食い違う採点の例を含める |
| AC-T2b-08 | **発火（SPEC-07、D-055）**: 手で作った G の列で、武装中に閾値を越えた tick で発火（越えた瞬間だけでなくレベルで）、最小間隔・上限で出せなかったときは武装を保ち出せる tick で発火、発火で武装を解き、再武装の値で武装し直す。ピンチ G≤−30／再武装 G>−15、チャンス G≥+40／再武装 G<+25 の境界の ±1 |
| AC-T2b-09 | **成否の乱数**: 提示の時点では乱数を引かず、`applyChoice` で引く（提示だけして答えない状態で乱数の状態が変わらない） |
| AC-T2b-10 | **replay**: ログの tick・種類・選択肢 ID のどれかが食い違うと `ReplayMismatchError`（3 通りそれぞれ）。途中まで `replay` してから続けた結果が通しと一致 |
| AC-T2b-11 | カバレッジ `core/fight/**` 90・85・95（`forecast.js`・`review.js` は T2c の完了で） |

### 2.3 トレース
GDD §12.2 P1-U1・U5・U7、§4。ADR-0014（オート）、T-014（EligibleCond・Effect）、T-018（`scoreState`・受け皿）、dor_backlog SPEC-01・SPEC-05、06 §13 QU-09。

### 2.4 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-027（自動選択が見続けた場合と食い違う） | AC-T2b-05 のハッシュの一致（runner の分は T5 の `runner.test`） |
| QR-028（先の展開が漏れる） | `view` は画面に見えている量だけ（AC-T2b-05 で相手の真の値を変えても `autoChoice` が同じ） |
| QR-030（支配戦略） | B-25・B-27 は T2d の sim で計測、B1 で調整 |

### 2.5 テスト観点
U1（閾値の ±1、上限の回数）、U2（I2）、U3（AC-T2b-01・02・05）、U4（AC-T2b-04・10）、U6（成否の確率と効果の値の手計算 1 つ以上）。U5・U7・U8 は該当なし。

### 2.6 テスト用のフック
`chooser`、`log`、`autoId`、`view`、`match_choice.json`。

### 2.7 依存・未解決
- 依存: T2a（F2）。
- 未解決: なし（勝負どころの組は ld19。GDD §4.3）。

---

## 3. T2c 予報・答え合わせ・タイムライン

### 3.1 範囲
- 作るもの: `core/fight/forecast.js`（`forecastIter`。種は `deriveSeed(world,'forecast',fightNo,k)`、相手の能力は表示幅から抽選、相手の作戦は分布から、`readRate`。予報帯 25〜75% を `Float32Array` で）、`review.js`（`reviewIter`。共通乱数 `deriveSeed(world,'cf',fightNo,k)`、`diffWithinNoise`）、`match/timeline.js`（`buildTimeline`。03 §4.5）、`config/timing.js`（持ち主。値は GDD §1.2・§12.1・04・ADR-0012 の追補）、`core/career/timeModel.js`（GDD §12.1 の式だけ。03 §11.3 の時間モデル）。
- 作らないもの: 時間分割の実行（`app/scheduler.js`。P1-B）、画面の再生（T5）。

### 3.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T2c-01 | **P1-U3**（`fight.isolation.test.js`）: 予報・答え合わせを 0・1・10 回計算した後の本番の試合のハッシュが一致。`MatchInput`（凍結して渡す）が変わらない（I5） |
| AC-T2c-02 | `review.test.js`: `diffWithinNoise` の SE（N−1 で割る）、2pt の下限（全部の d が同じで SE＝0 のとき）、base と同じ条件の変形を計算すると 95% 以上で「誤差の範囲」（GDD §5.7）。共通乱数: k 本目の種が変形によらず同じ |
| AC-T2c-03 | `forecastIter` が 1 本ごとに yield し、途中で止めて再開しても全部を一気に回した結果と同じ。予報帯の分位点を手で作った小さな例で確かめる |
| AC-T2c-04 | **`timeline.test.js`**（03 §11.2 の全項目。P1-T1 の計算部分・P1-U7）: 判定試合で tick＋break の合計 ＝ T(R)（R＝4〜12）、カウント・選択・判定の発表が合計に入らない、`countSec(k,n)`・`DECISION_SEC`・ヒットフレーム、区間ごとの速度の決まり、`choiceSlowSec`、オートの試合の実時間 |
| AC-T2c-05 | `timeModel` の手計算の例（GDD §12.1。×2 の割合・スキップ率・オートを変えた 3 例以上）。ダウンと判定の秒数は `config/timing.js` を読む（2 か所に書かない） |
| AC-T2c-06 | カバレッジ `core/fight/**` 90・85・95、`match/**` 80・70・85、`core/career/timeModel.js` は `core/career/**` の 90・80・90 |

### 3.3 トレース
GDD §12.2 P1-U3・P1-T1・P1-U7、§5.6・§5.7・§12.1。ADR-0012 の追補（QS-08 を G1 の前に。timeline の持ち主）。dor_backlog SPEC-09（分布の出力は T2d）。

### 3.4 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-031（1 キャリアの時間） | `timeModel` を純粋関数にし、T2d の `sim time` と画面が同じ値を使う |
| QR-040（予報で画面が止まる） | 反復子（AC-T2c-03）。所要は T2d の `bench` |

### 3.5 テスト観点
U1（R＝4・12、n＝1・200）、U2（I5）、U3（共通乱数・止めて再開）、U6（timeline・timeModel の手計算）。U4 は不正な n・範囲で `InvalidDataError`。U5・U7・U8 は該当なし。

### 3.6 テスト用のフック
反復子の `{k}`、`diffWithinNoise` の `{mean, se, within}`。

### 3.7 依存・未解決
- 依存: T2b（選択の秒数・オートの扱いが timeline に入る）。
- 未解決: なし。

---

## 4. T2d sim CLI と指標（＋キャリアのハーネス）

### 4.1 範囲
- 作るもの: `tools/sim.mjs`・`tools/sim/{sets,metrics,targets,report,worker}.js`、コマンド fights・diff・styles・tactics・info・calib・stamina・choices・dominance・auto・seeds・duration・smoke・bench・one（`--svg`）（03 §11.3）、T-10（95% 区間・前回比）、`--workers`、**`--fight-config <json>`**（`config/fight.js` の値を上書きする。**存在しないキーはエラー**。B1 の掃引と ld19 の再現に使う。本番のコードは変えない）、`gate.mjs` の sim の段を有効にする、**予想勝率とスカウティングの幅の純粋関数**（`core/career/offers.js` の一部。GDD §5.1・§5.2。B-11・B-12 に要る）、**キャリアのハーネス**（`tools/sim/careerHarness.js`、`sim careers --harness`・`sim time --harness`。P1-A_tasks §7、T-023）。
- **ハーネスのために `tools/model_check/career.js` に足すもの**: 試合の関数を差し込む口（例 `opt.fight`）だけ。**既定の結果は変えない**。持ち主は企画オーナー（S-010 で同意済み。口を足すのは T2d の開発者）。この 1 ファイルだけを allowedPaths の例外にする。T2d の着手の前に、企画オーナーの model_check の作業（今の作業ツリーの engine.js・fixes.js など）がコミットされていること。
- 作らないもの: `careers`・`time` の本番のキャリアのルールでの版・`names`・`accept` の全部（T3b。P1-C）。

### 4.2 受け入れ基準
| ID | 基準 |
|---|---|
| AC-T2d-01 | 03 §11.3 の T2d のコマンドがすべて動き、GDD §13 の目標値と 95% 区間・pass／warn／fail（06 §6.2）・前回比を出す。B-01〜B-14・B-09b・B-25〜B-27・QS-02・QS-08・QS-09 を含む。**B-25・B-26・B-27・B-07 の測り方は 06 §6.2.1（＝02 §12.1）の凍結した定義どおり**（リードQA M-1。03 §11.3 より 06 §6.2.1 を正とする）: 場面は各試合の**最初の選択**。B-25 は「種類×提示された 3 つの組」ごとに、同じシードで選択の直前まで進めて選択肢だけを変える対の比較。B-27 は各選択肢の続きを **K=200 本**、選択肢の間で種を共有して（共通乱数）回し、**本数を減らす分岐は作らない**。割合の分母は**その選択肢が提示された場面の数**。シードは 1000＋7919·i。セットは選択の効きセット（B-25・B-27）と選択ありのセット（B-07。各 R 20,000 試合）。定義の参考の実装は `docs/qa/tools/repro_choice.mjs`・`repro_b07.mjs`（AC-T2d-08 で同じ値が出ることを確かめる） |
| AC-T2d-02 | `--workers 1` と `--workers 4` で結果の JSON が一致（集計は i の順）。シードは GDD §12.1（base＋step·i） |
| AC-T2d-03 | **`sim smoke`** が 30 秒以内（PC）で、03 §11.3 の ①〜④（I1・I3、ゴールデン 50 試合、B-01〜B-07・B-13 が目標 ± 2×SE、QS-08 の値）。`npm run check` の sim の段が「省略」から有効になる。**smoke は回帰の網で、指標の合否は `sim accept`（full）で決める**（guidelines §10 の B-07 の注と同じ。リードQA m-2） |
| AC-T2d-04 | **`sim bench`**: 1 試合（12R・full）・予報 200 本・答え合わせ 500 本の所要と PC の速さの基準値（guidelines §1.3。予報 200 本は PC 0.5 秒以内）を出す |
| AC-T2d-05 | **`sim one --svg`**: 1 試合の G 線・HP・ST・マーカー・採点の SVG（企画受け入れの軽量版の見本） |
| AC-T2d-06 | **`--fight-config`**: 存在しないキー・型の違う値でエラー（終了コード 1）。上書きした値が結果に効くこと（係数を 1 つ変えて B-01 が動く）と、上書きしないときの結果が既定と一致 |
| AC-T2d-07 | **REQ-08（試合ごとの分）**: 標準対戦セットで、R ごとの 1 試合あたりの選択の回数の平均と最大を報告に出す（B-06）。**1 試合で 4 回目の選択が出ないことは不変条件**（ユニットと `smoke`）。キャリアの分の合否は AC-T2d-10 |
| AC-T2d-08 | **ld19 の基準値の再現**（企画オーナーの提案、B1 の入口）: `qa_repro_2026-11-09.md` §2.3 の指標（B-25・B-27 の 3 種 × 10R・6R、B-07 の 4〜12R、B-01 の 4〜12R）を、ld19 と同じ係数（GDD v1.2.1 の初期値。違うキーがあれば `--fight-config` で ld19 に合わせる）・同じセット・同じ N で出し、`docs/test_reports/sim_ld19_repro_<日付>.md` に比べた表を書く。**許容と外れの扱い（リードQA と合意。§4.7 ①・m-1）**: ①2 標本の 95% の幅 1.96·√(SE₁²＋SE₂²) に入れば一致 ②**B-01 と B-07 は各 R 20,000 試合で比べる**（qa_repro_2026-11-09 §2.3 の 20,000 の参考値と。N=2,000 では幅が約 ±3pt で、上限の付近〔例 10R の B-01 が 50.4、上限 50〕が隠れる。目標の合否は従来どおり）③**B-27 は最大の割合だけでなく、提示された選択肢ごとの割合も比べる**（最大が一致しても 2 位以下の順が入れ替わればエンジンの差が隠れている）④指標は 22 個あり、違いが無くても 1 個前後は外れるので、外れた指標は N を 4 倍で測り直す。表には**最初の値と測り直しの値の両方**を残す ⑤それでも外れたら原因（試作と GDD の差か実装の誤りか）を切り分けて記録する。実装の誤りは T2d の完了の前に直す。試作が GDD と違う場合は本番が正で、その外れを受け入れるか B1 で直すかを企画オーナーが決める ⑥外れが目標の合否の線をまたぐもの（例: 6R の B-27 が 60% を下回る）は、B1 の入口でリードQA の再現の対象にする。基準の model_check はコミット 635be08 の中身 |
| AC-T2d-09 | **ハーネスの結線**: ①`career.js` の口を足した後も、既定で `node tools/model_check/run_career.js` の出力が、口を足す前の出力と一致（同じ引数で前後を比べる） ②差し込む関数に model_check の `engine.js` の `simulateFight` を渡したとき、既定と同じ結果 ③本番のエンジンを差し込んで 1,000 キャリアが例外なく完走。**使った model_check のコミットを報告に書く**（リードQA の §4.7 ② の条件 1） |
| AC-T2d-10 | **ハーネスの計測**: `sim careers --harness` が B-28・B-17・B-18・B-30・REQ-07・REQ-08 のキャリア分を、`sim time --harness` が P1-S3・P1-T3 ① を出す。報告には「キャリアの規則は試作（model_check）」と明記する。**測り方を凍結する**（BAL-09。リードQA の §4.7 ③。**値は企画オーナーの同意待ち**）: キャリアのシードは 10007＋31·i（試作と同じ。G0 の値と比べられる）、キャリアの数は B-30 がスタイルごとに 1,000（計 5,000）で、B-28・B-17・時間・REQ-08 は 1,000 キャリア（スタイル 5 種を等分。GDD §13 B-28・§12.2 P1-S2・P1-S3 の指定で、N は GDD の値に固定する）、良い戦略 bot の休む閾値は F>40（S-004）を合否に使い F>55 は参考に並べて出す、初見の 75 秒を当てるのは**最初の 5 試合**（×1・×2・オートのどれでも同じ。試作の ×2・初見の 4 試合を 5 にそろえる）。値は `tools/sim/sets.js` の定数の 1 か所に置く。**REQ-08 の合否の定義**（リードQA。06 §15.2）: 全キャリアの全試合を合わせて、選択の提示の総数÷試合の総数 ≤ 2.0 を、良い戦略 bot と無作為 bot の両方で判定する。キャリアごとの平均の中央値と P90 も報告に出す。**G1 での扱い**（リードQA の §4.7 ②）: ハーネスの B-30・B-17・B-28・P1-S3・P1-T3 ① と REQ-08 を G1 の合否に使う。企画オーナーが「試作のキャリア層と GDD v1.2.1 のキャリアの規則の違いの一覧」を出し、違いが効く指標を G1 で参考に落とすなら、**D-060 の G1 の条件の変更になるのでサブPM 経由で PI にする**（落とす指標が無ければ PI は要らない）。**G2 で本番のキャリア（T3b）で測り直し、G2 の値を正とする**（G1 と G2 で合否が分かれたら G2 で判定し、差の原因を記録） |
| AC-T2d-11 | 予想勝率とスカウティングの幅の関数に、GDD §5.1・§5.2 の手計算の例と、B-12（較正）で使う性質（予想 p の帯ごとの実際の勝率）のテスト。カバレッジ `core/career/**` 90・80・90 |
| AC-T2d-12 | `tools/sim/**` のテスト（集計・区間・pass／warn／fail の判定・前回比）が `test/tools/` にある。判定の境界（目標の端・区間が目標をまたぐ）を手で作った値で確かめる |

### 4.3 トレース
GDD §12.1・§12.2（P1-S1 の試合の指標）・§13。06 §6.2・§6.3（QS-02・QS-08・QS-09・B-30）・§15.2。dor_backlog BAL-02（チャンスの B-25 を達成が危ない目標として扱う。リードQA m-3）・BAL-07（B-09b・B-30）・BAL-06・BAL-04 の P1 分・BAL-09 の P1 分・REQ-07・REQ-08・SPEC-09。D-060（本番のエンジンで P1-A に測る）、T-023（ハーネス）。

### 4.4 関連する品質リスクと対処
| QR | 対処 |
|---|---|
| QR-030（目標の外れ・支配戦略・bot が代表にならない） | 全指標を 95% 区間で出し、B1 で係数を調整。ハーネスで B-30 を P1-A のうちに測る |
| QR-031（時間） | `sim time --harness` と QS-08（`duration`）を G1 の前に |
| QR-045（回帰） | 前回比（T-10）と `smoke` を check に入れる |

### 4.5 テスト観点
U1（目標の端、区間が端をまたぐ）、U3（`--workers` によらず同じ、ハーネスの既定の不変）、U4（`--fight-config` の不正）、U6（予想勝率・スカウティングの手計算）。U2・U5・U7・U8 は該当なし（不変条件は `smoke` の ① で見る）。

### 4.6 テスト用のフック
`--json`・`--md` の出力、`--fight-config`、`sim one --svg`。

### 4.7 依存・未解決
- 依存: T2a・T2b（choices・dominance・auto・ハーネス）、T2c（duration・time）。
- **DoR で決めたこと**（リードQA の判定 task_T2_2026-12-04 の「未解決への回答」）: ①AC-T2d-08 の許容 → 決定（AC-T2d-08）②ハーネスを G1 の物差しに使えるか → 条件つきで使える。D-060 は変えず、PI も要らない（AC-T2d-09・10）④REQ-08 の定義 → 決定（AC-T2d-10。06 §15.2 にはリードQA が書く）⑤`career.js` に口を足すこと → 企画オーナーが同意（S-010）。
- **残り（T2d の起動の前に）**: ③AC-T2d-10 の凍結する値への企画オーナーの同意、②の条件 2 の「試作のキャリア層と GDD v1.2.1 の違いの一覧」（企画オーナー）、④の REQ-07（オートと ×2 の併用の扱い。企画オーナー）。

---

## 5. B1 バランス調整の入口（実装のタスクではない。参考）
- 入口: T2d の完了（AC-T2d-08 の ld19 の再現が済み、外れの原因が記録されている）。
- 進め方: S-007（つまみと係数の値は企画オーナー、合否はリードQA、バランス担当は常駐しない）。値の直し方は §0 の「企画オーナーが直接直してよい値」。掃引は `--fight-config` で、本番のファイルを書き換えずに回せる。
- **規則の変更は値の変更と分ける**: おまかせの選び方（T2b の `autoChoice`。P-LD-05）など**規則を変えるのは S-007 の「直接直してよい値」の外**（リードQA の根の実測〔`qa_repro_2026-12-04.md`〕で、おまかせの規則を戻すと B-01 が全 R で 6.5〜8.7pt 下がると分かった）。変えるなら decision_log の提案欄 → テックリードのレビュー → T2b のコードの変更（`ENGINE_VERSION` を上げ、ゴールデン値を作り直す）。
- 対象: D-062 の「達成が危ない目標」5 つ、BAL-07 の B-09b と B-30（ハーネス）、BAL-02、ld18 の測り直し、B-01 のつまみ（規則を変えるなら提案欄）、SPEC-09（QS-08 が 120 秒を超えたら演出の値で詰める。D-044）。

## 6. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-12-04 07:22 | v0.9 | 初版（リードQA の机上レビュー待ち） |
| 2026-12-04 17:30 | v0.9.1 | リードQA の DoR 判定（task_T2_2026-12-04、17:22）を反映。**M-1**: AC-T2d-01 に 06 §6.2.1 の凍結した測り方（最初の選択・対の比較・K=200 で本数を減らさない・分母・シード・セット）を書いた（03 §11.3 の「重ければ 100 本」も消した）。**m-1**: AC-T2d-08 に B-01・B-07 を 20,000 で比べる・B-27 は選択肢ごと・最初の値と測り直しの値・線をまたぐ外れは B1 の入口で再現。**m-2**: AC-T2d-03 に smoke は回帰の網。**m-3**: §4.3 に BAL-02。§4.7 の ①②④⑤ を決定に（AC-T2d-08〜10）、③ は企画オーナーの同意待ち。§5 に規則の変更は値の変更と分けることを足した。S-009 の順に T1c-1・T1c-2 |
