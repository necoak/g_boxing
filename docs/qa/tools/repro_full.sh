#!/bin/bash
# リードQA: バランスの合否の再現を「全部そろえて」回す（P1-A の段階 4 など。README §8・06 §6.2.1）。
#
# 使い方（Git Bash。どこから呼んでもよい。長いので裏で回す）:
#   bash docs/qa/tools/repro_full.sh <組> <選択なしの組> <コミット> <スクラッチの親ディレクトリ（C:/... の形）>
#   例: bash docs/qa/tools/repro_full.sh ld20 ld18n abc1234 C:/Users/.../scratchpad
#   <選択なしの組> は、<組> と選択の外の係数が同じ組を fixes.js から選ぶ（ld19・ld20 は ld18n。選択の係数だけを変えた組のため）。
#   係数を 1 か所だけ戻すときは、環境変数 OVR='{"v11":{...}}' を付けて呼ぶ（子のプロセスに引き継ぐ）。
#   台本の確かめだけをするときは QUICK=1 を付ける（件数を大きく減らす。値は合否に使わない）。
#   B-27 の 16 分割を同時にいくつ回すかは PAR（既定 16）。ほかの重い作業（E2E など）と重なるときは PAR=4 などに下げる。
#   分割は場面の番号で決まるので、PAR を変えても結果は同じ（所要だけが変わる）。
#   B27B=1 を付けると、B-25 の段で B-27b（選択なしとの差）も測る（repro_choice.mjs --b27b。engine.js に cfg.noneFirst が要る。2026-12-05）。
#
# - <コミット> の tools/model_check と docs/qa/tools を git archive で <親>/snap_<コミット>/ に写し、そこで回す。
#   作業ツリーの未コミットの変更（企画オーナーの作業中の engine.js など）を混ぜないため。写しが既にあればそれを使う。
# - 出力は <親>/full_<組>_<コミット>_<時刻>/ に新しく作る（消さない。名前が毎回違う）。進み具合は progress.log。
# - 回すもの: B-01（N=2,000 が合否、20,000 は参考）と B-07（選択あり、各 R 20,000）を 4〜12R、
#   B-25（3 種）を 10R・6R、B-27（3 種、1,000 場面×K=200、16 分割）を 10R・6R、B-10c（選択なしの組、run_all.js tactic）。
# - 結果は docs/test_reports/qa_repro_<日付>.md に表で書き、生の結果を同じ名前のフォルダに写す（07 §3: スクラッチだけに置かない）。
set -u
if [ $# -lt 4 ]; then echo "使い方: bash repro_full.sh <組> <選択なしの組> <コミット> <スクラッチの親>"; exit 1; fi
P="$1"; PN="$2"; C="$3"; BASE="$4"
REPO="$(git rev-parse --show-toplevel)"
SNAP="$BASE/snap_$C"
if [ ! -d "$SNAP/tools/model_check" ]; then
  mkdir -p "$SNAP" && git -C "$REPO" archive "$C" tools/model_check docs/qa/tools | tar -x -C "$SNAP" || { echo "git archive に失敗"; exit 1; }
fi
O="$BASE/full_${P}_${C}_$(date +%H%M%S)"
mkdir -p "$O"
if [ "${QUICK:-0}" = "1" ]; then N1=200; N2=400; B25="--target 50 --minGroup 10"; B27="--scenes 32 --K 10"; else N1=2000; N2=20000; B25=""; B27=""; fi
if [ "${B27B:-0}" = "1" ]; then B25="$B25 --b27b"; fi
log() { echo "$(date '+%H:%M:%S') $*" >> "$O/progress.log"; }
NG=0
# 1 段を回し、終了コードと出力の .json の有無を progress.log に残す（失敗しても先へ進み、最後に NG の数を書く）
step() { local name="$1" json="$2"; shift 2; "$@"; local rc=$?; if [ $rc -ne 0 ] || [ ! -s "$json" ]; then NG=$((NG+1)); log "NG $name（終了コード $rc、出力 $( [ -s "$json" ] && echo あり || echo なし)）"; else log "ok $name"; fi; }
cd "$SNAP" || exit 1
PAR="${PAR:-16}"
log "start $P / $PN（$C）OVR=${OVR:-なし} QUICK=${QUICK:-0} PAR=$PAR B27B=${B27B:-0}"
step "b01 N=$N1" "$O/${P}_b01_N$N1.json" sh -c "node docs/qa/tools/repro_b07.mjs --params '$P' --N $N1 --Rs 4,6,8,10,12 --out '$O/${P}_b01_N$N1.json' > '$O/${P}_b01_N$N1.txt' 2>&1"
step "b07 N=$N2" "$O/${P}_b07_N$N2.json" sh -c "node docs/qa/tools/repro_b07.mjs --params '$P' --N $N2 --Rs 4,6,8,10,12 --out '$O/${P}_b07_N$N2.json' > '$O/${P}_b07_N$N2.txt' 2>&1"
for R in 10 6; do
  step "b25 R$R" "$O/${P}_b25_R$R.json" sh -c "node docs/qa/tools/repro_choice.mjs --params '$P' --R $R --part b25 $B25 --out '$O/${P}_b25_R$R.json' > '$O/${P}_b25_R$R.txt' 2>&1"
done
for R in 10 6; do
  for s in $(seq 0 15); do
    node docs/qa/tools/repro_choice.mjs --params "$P" --R $R --part b27 $B27 --shard $s/16 --out "$O/${P}_b27_R${R}_s$s.json" > "$O/${P}_b27_R${R}_s$s.txt" 2>&1 &
    if [ $(( (s + 1) % PAR )) -eq 0 ]; then wait; fi
  done
  wait
  for s in $(seq 0 15); do [ -s "$O/${P}_b27_R${R}_s$s.json" ] || { NG=$((NG+1)); log "NG b27 R$R 分割 $s の出力なし"; }; done
  IN=$(for s in $(seq 0 15); do printf "%s," "$O/${P}_b27_R${R}_s$s.json"; done | sed 's/,$//')
  step "b27 R$R（16 分割を合算）" "$O/${P}_b27_R$R.json" sh -c "node docs/qa/tools/repro_choice.mjs --part b27merge --in '$IN' --out '$O/${P}_b27_R$R.json' > '$O/${P}_b27_R$R.txt' 2>&1"
done
if [ "${QUICK:-0}" != "1" ]; then
  mkdir -p "$O/b10c"
  step "b10c（$PN tactic）" "$O/b10c/results/${PN}_tactic.json" sh -c "cd '$O/b10c' && node '$SNAP/tools/model_check/run_all.js' '$PN' tactic > '$O/${PN}_tactic.txt' 2>&1"
fi
log "ALL DONE（NG $NG 件）"
echo "$O"
