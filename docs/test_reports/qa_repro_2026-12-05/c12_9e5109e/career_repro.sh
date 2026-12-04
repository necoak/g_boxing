#!/bin/bash
# リードQA（記録用の写し。スクラッチから実行した台本）: 企画オーナーの career_c12（9e5109e）を同じコミットで回し直す（同時に 2 本まで。S-013）
set -u
S="$1"; C=9e5109e
SNAP="$S/snap_$C"
if [ ! -d "$SNAP/tools/model_check" ]; then mkdir -p "$SNAP" && git -C /c/dev/g_boxing archive "$C" tools/model_check | tar -x -C "$SNAP" || exit 1; fi
O="$S/c12_repro_${C}_$(date +%H%M%S)"; mkdir -p "$O"
log() { echo "$(date '+%H:%M:%S') $*" >> "$O/progress.log"; }
log "start $C"
cd "$SNAP/tools/model_check" || exit 1
jobs_list=()
for st in off t tt ttp; do for s in IN OUT SLG CTR BF; do jobs_list+=("ld20 good 1000 $st $s 40 ${st}_$s"); done; done
jobs_list+=("ld20 good 1000 off mod5 55 r55_off" "ld20 good 1000 ttp mod5 55 r55_ttp" "ld20 random 1000 off mod5 40 rnd_off" "ld20 random 1000 ttp mod5 40 rnd_ttp")
k=0
for j in "${jobs_list[@]}"; do
  set -- $j
  node career_c12.mjs run "$O" "$@" > "$O/log_$7.txt" 2>&1 &
  k=$((k+1)); if [ $((k % 2)) -eq 0 ]; then wait; log "batch $k"; fi
done
wait
log "runs done ($k)"
node career_c12.mjs report "$O" > "$O/report.txt" 2>&1; log "report rc=$?"
log "ALL DONE"
echo "$O"
