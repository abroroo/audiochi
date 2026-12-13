#!/usr/bin/env bash
# Renders every composition to a high-quality master in out/, then encodes the web assets
# (sizes tuned for the landing page) and posters into ../public/landing/video/.
# Needs ffmpeg (with libx264 and libvpx-vp9) and the footage in public/footage/ (see README).
set -euo pipefail
cd "$(dirname "$0")"
DEST=../public/landing/video
mkdir -p out "$DEST"
# Remotion downloads its own headless Chrome; set CHROME to use an installed one instead.
BROWSER=()
if [[ -n "${CHROME:-}" ]]; then BROWSER=(--browser-executable="$CHROME" --chrome-mode=chrome-for-testing); fi

npx remotion bundle src/index.js --out-dir out/bundle --log=error
for c in Hero HeroVertical LoopLandscape LoopWrapped LoopCaught LoopTrends; do
  npx remotion render out/bundle "$c" "out/$c.mp4" --codec=h264 --crf=10 --log=error ${BROWSER[@]+"${BROWSER[@]}"}
done

# two-pass H.264 at a target bitrate: in, out, scale, kbps
h264() {
  local p="out/pass-$(basename "$2")"
  ffmpeg -loglevel error -y -i "$1" -vf "scale=$3:flags=lanczos" -c:v libx264 -preset veryslow -tune animation \
    -b:v "$4k" -maxrate "$(( $4 * 2 ))k" -bufsize "$(( $4 * 4 ))k" -pix_fmt yuv420p -an -pass 1 -passlogfile "$p" -f mp4 /dev/null
  ffmpeg -loglevel error -y -i "$1" -vf "scale=$3:flags=lanczos" -c:v libx264 -preset veryslow -tune animation \
    -b:v "$4k" -maxrate "$(( $4 * 2 ))k" -bufsize "$(( $4 * 4 ))k" -pix_fmt yuv420p -an -pass 2 -passlogfile "$p" \
    -movflags +faststart "$2"
  rm -f "$p"*
}
vp9() {
  local p="out/pass-$(basename "$2")"
  ffmpeg -loglevel error -y -i "$1" -vf "scale=$3:flags=lanczos" -c:v libvpx-vp9 -b:v "$4k" -row-mt 1 -deadline good \
    -cpu-used 1 -an -pass 1 -passlogfile "$p" -f webm /dev/null
  ffmpeg -loglevel error -y -i "$1" -vf "scale=$3:flags=lanczos" -c:v libvpx-vp9 -b:v "$4k" -row-mt 1 -deadline good \
    -cpu-used 1 -an -pass 2 -passlogfile "$p" "$2"
  rm -f "$p"*
}
poster() { ffmpeg -loglevel error -y -ss "$2" -i "$1" -frames:v 1 -vf "scale=$3:flags=lanczos" -q:v 4 "$4"; }

h264 out/Hero.mp4 "$DEST/hero.mp4" 1600:900 520
vp9 out/Hero.mp4 "$DEST/hero.webm" 1600:900 430
h264 out/HeroVertical.mp4 "$DEST/hero-vertical.mp4" 720:1280 430
poster out/Hero.mp4 3.4 1600:900 "$DEST/hero.jpg"
poster out/HeroVertical.mp4 3.4 720:1280 "$DEST/hero-vertical.jpg"
for c in Landscape Wrapped Caught Trends; do
  n=$(echo "$c" | tr '[:upper:]' '[:lower:]')
  h264 "out/Loop$c.mp4" "$DEST/loop-$n.mp4" 640:800 900
  poster "out/Loop$c.mp4" 0 640:800 "$DEST/loop-$n.jpg"
done
ls -l "$DEST"
