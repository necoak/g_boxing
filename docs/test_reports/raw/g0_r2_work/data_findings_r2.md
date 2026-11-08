# G0 第2回 DATA 攻撃 下書き（作業ファイル。最終は StructuredOutput）

- DATA-01 medium: 読み取り専用の『壊れている』が殿堂（控えなし）と上限超（書き込みは警告だけ・読み込みは拒否）を拾い、出口「初期化（殿堂は残す）」が正しいセーブを消し壊れた殿堂を残す。readOnly では読み込みも止まる（T4 と矛盾）。殿堂 500K は 85〜138 キャリア（size_check.mjs）。relatedIssue DATA-08・I-036
- DATA-02 medium: 2 相の読み込みの記録が守られない（committing の失敗で起動が normal で進む → 孤児の削除が imp_* を消す、遊んだ分を再試行が上書き、S19 の画像削除で一時も消える、別タブの起動が巻き戻す・並行で進める、手順 6 と 5 の順序、ls は非原子、E2E-24 と矛盾）
- DATA-03 medium: 読み込みの画像の山（今＋読み込む分）が上限 100 枚・5MB・ls 100 万文字を put 時に超える。検査の式はどちらの読み方でも山を表さない（今80・読込30 は A・B とも通って b の 21 枚目で落ちる）。画像を除いて読み込むは今の画像を全部消し V3 と矛盾。relatedIssue I-006
- DATA-04 medium: DATA-07 の修正が正の文書（GDD §10.7・04）に未反映。PI-008 の条件①未達。iOS の共有の resolve を成功とみなす。「いいえ」未定義。relatedIssue I-014
- DATA-05 medium: lastExportFightNo が端末ごとの meta の絶対値で、削除・読み込みで小さくなるセーブの試合数とずれ、次のキャリアで 7 日の促し・未保存の表示・最初の 3 試合の促しが効かない。移した直後は逆に未保存 N 試合。relatedIssue I-014
- DATA-06 medium: DATA-10 の修正が狙いの経路を拾わない（phase=fight の起動はタイトルを通らない、bootFail は再開の画面で 0、例外 1 回/起動）。つづきから→閉じる ×2 で誤った案内（初期化を勧める）。E2E-21 と矛盾
- DATA-07 low: 読み込みの e が .prev を扱わず、控えに戻すと読み込む前のセーブ＋読み込んだ殿堂・消えた画像
- DATA-08 low: 孤児の削除の『無い』は安全でない（キーの世代 v2・file:// の他 HTML の clear）。readOnly でも設定・meta を上書き
- DATA-09 low: iPadOS（Mac の UA）・macOS の Safari に ITP の案内が出ない（env.ios が UA 判定）
