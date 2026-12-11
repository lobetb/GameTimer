#!/usr/bin/env bash
# Renders promo/game-timer-promo.mp4 from the animation and the soundtrack.
# Usage: tools/render.sh <work_dir> [workers] [fps]
set -euo pipefail
cd "$(dirname "$0")"
WORK=${1:?work dir}
WORKERS=${2:-4}
FPS=${3:-60}
DURATION=39
TOTAL=$((DURATION * FPS))
mkdir -p "$WORK"

echo "Rendering $TOTAL frames at $FPS fps with $WORKERS workers…"
PER=$(( (TOTAL + WORKERS - 1) / WORKERS ))
pids=()
: > "$WORK/segments.txt"
for ((w = 0; w < WORKERS; w++)); do
  a=$((w * PER)); b=$(((w + 1) * PER)); ((b > TOTAL)) && b=$TOTAL
  node render.js "$WORK/seg$w.mkv" "$FPS" "$a" "$b" &
  pids+=($!)
  echo "file '$WORK/seg$w.mkv'" >> "$WORK/segments.txt"
done
for p in "${pids[@]}"; do wait "$p"; done

echo "Encoding final video…"
AUDIO=../audio/soundtrack.wav
[[ -f $AUDIO ]] || AUDIO=../audio/soundtrack.m4a
ffmpeg -loglevel error -y -f concat -safe 0 -i "$WORK/segments.txt" -i "$AUDIO" \
  -c:v libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p -tune animation \
  -af "loudnorm=I=-14:TP=-1.0:LRA=11" -c:a aac -b:a 256k -ar 48000 \
  -movflags +faststart -shortest ../game-timer-promo.mp4
echo "Done: promo/game-timer-promo.mp4"
