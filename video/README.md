# audiochi product videos

The landing page films (`public/landing/video/` in the app) are made here with
[Remotion](https://www.remotion.dev) from real screen footage of the app. This folder is its
own package; nothing here is part of the app's build or dependencies.

**Licence note.** Remotion is free for individuals and companies of up to three people
(<https://www.remotion.dev/license>); larger teams need a company licence. The films are
silent on purpose (no music licensing).

## Compositions

| id | size | length | used for |
| --- | --- | --- | --- |
| `Hero` | 1920×1080 | 33 s loop | landing hero (≥ 640 px wide) |
| `HeroVertical` | 1080×1920 | 33 s loop | landing hero on phones, social |
| `LoopLandscape`, `LoopWrapped`, `LoopCaught`, `LoopTrends` | 800×1000 (4:5) | 6.5–7.5 s, seamless | feature sections |

Source: `src/Hero.jsx` (beats and which footage plays when), `src/Loop.jsx` (camera keyframes
in `src/Root.jsx`), `src/Phone.jsx` (a generic device drawn in CSS), `src/Footage.jsx`
(footage plus the recorded taps and drags drawn as a fingertip), `src/Kinetic.jsx` (type).
Palette and fonts (Inter, JetBrains Mono) match the app.

## 1. Shoot the footage

The footage is not committed. It is the real app, in headless Chrome at 390×844 @2x, on a
seeded month of nights; every frame is stepped on a paused page clock (1/30 s), so 3D and
canvas animation is smooth. Only the "Caught you" card is shot in real time (it records
audio), and `encode.py` holds those frames for their real durations.

```sh
# from the repo root: a production server on :3160
npm run build && npx next start -p 3160 &
cd video/capture
node export-fixture.mjs        # the app's 45-night test fixture as an export file
node fixture.mjs               # + two rich last nights: spectra, labels → fixture.json
PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core node capture.mjs   # or: capture.mjs tour landscape …
python3 encode.py ../public/footage                                      # mp4s + ../src/footage.json
```

Segments: `tour` (home → report → who snored → landscape), `landscape` (orbit, scrub),
`clips` (label Partner, share a Caught you card), `wrapped` (story tapped through), `trends`.

## 2. Render

```sh
cd video
npm install
npm run studio               # preview
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ./render.sh
```

`render.sh` renders lossless-ish masters into `out/`, then encodes the web files into
`../public/landing/video/`: `hero.mp4` + `hero.webm` (1600×900), `hero-vertical.mp4`
(720×1280), `loop-*.mp4` (640×800) and a JPEG poster for each. Two-pass bitrates keep the
hero near 2 MB per file and each loop under 1.2 MB. `CHROME` is optional: without it Remotion
downloads its own headless Chrome into `node_modules/.remotion`.

## 3. Clean up

```sh
rm -rf node_modules out public/footage capture/frames capture/seq capture/fixture*.json
```
