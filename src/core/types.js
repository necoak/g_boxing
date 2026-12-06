// @ts-check
// 主要なデータ型の JSDoc typedef（03 §2。凍結点 F1: §2.1 基本型・§2.2 ボクサー・肖像・§2.3 試合〔コアの入出力〕）。
// 03 §2.1〜§2.3 の写し。項目名・型・コメントの節番号まで 03 と同じにする（T1_spec AC-T1b-01）。違いを見つけたら
// 実装で黙って合わせず、テックリードに出して 03 か実装を直す。F1 の後の変更はテックリードの承認制（T1_spec §2.7）。
// §2.4 以降（キャリア・人生イベント・保存データ）は、使うタスクが足す。モジュールの中だけで使う型は各モジュールに置く。
// 実行時の値は持たない（型だけ）。参照は @typedef {import('../core/types.js').Boxer} Boxer の形で（03 §13 規約 1）。

// ---------------------------------------------------------------------------------------------
// §2.1 基本型
// ---------------------------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------------------------
// §2.2 ボクサー・肖像
// ---------------------------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------------------------
// §2.3 試合（コアの入出力）
// ---------------------------------------------------------------------------------------------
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
 * @property {number} until           // 期限の通算tick（その tick まで有効）。'round' はそのRの最終tick、'nextRound' は次のRの最終tick（最終Rなら最終tick）、'fight' は 30R−1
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

// 型だけのファイルを ES のモジュールにする（import('…/types.js') で参照できるように）。実行時の export は無い。
export {};
