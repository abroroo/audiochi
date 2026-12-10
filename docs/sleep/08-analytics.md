# 08 · Analytics

All analytics are pure functions over records (`src/sleep/analytics/`), tested with fixtures.
They never touch audio. Metric names are defined in [01-product.md](01-product.md).

## Covered time

`covered(session) = (end − start) − Σ overlap(gaps)`, where overlapping gaps are merged first.
Every per-hour metric divides by covered hours, never by wall time. A minute's `coveredSec`
already excludes gap seconds, so most metrics sum minutes.

## Night summary (`analytics/nightSummary.js`)

Computed at `stopped` and stored on the session (`summary`), recomputable at any time (the
report recomputes if `configHash` or the analytics version changed).

| Field | Computation |
|---|---|
| `coveredMinutes` | Σ `coveredSec` / 60 |
| `coveragePct` | covered ÷ (end − start) |
| `snoreMinutesPerHour` | Σ snore seconds (episode-member events only when `metrics.snoreRequiresEpisode`) ÷ 60 ÷ covered hours |
| `loudSnorePct` | (loud + veryLoud snore seconds) ÷ snore seconds |
| `snoreEpisodes` | count of episodes |
| `longestEpisodeMin` | max episode duration |
| `coughCount` | count of cough events (bouts) |
| `talkMinutes` | Σ talk seconds ÷ 60 |
| `alarmCount` | count of alarm events |
| `noiseFloorDb` | median of minute `floorDb` over covered minutes |
| `unknownPct` | Σ `windowsUnknown` ÷ Σ `windowsClassified` |
| `confirmedPct` | labels `me` ÷ labelled events (null when none) |
| `suppressedCount` | events suppressed by feedback |
| `firstSnoreAt`, `snorePeakHour` | timeline facts for the text summary |
| `quality` | `good` (coverage ≥ 90 %, unknown < 30 %), `fair` (≥ `report.lowCoveragePct`), `poor` |

Several sessions with the same `nightOf` are merged: sum seconds and counts, sum covered time,
median of floors weighted by covered minutes; the timeline shows each session.

## Night report contents

- Summary tiles with the night's values and the 7-night median for context ("2.1 min/h ·
  usual 3.4").
- Timeline: per hour, events (coloured by class), episodes, gaps (hatched).
- Hourly bars: snore minutes per hour, stacked by loudness band.
- Clips: sorted by time; filter by class; unlabelled first in "Review" mode.
- Data quality box (always visible): coverage and gap list with causes, noise floor, unknown %,
  confirmed %, config version. If quality is `poor`, the summary text says so first.
- Text summary built from templates, e.g. "Snoring started around 01:20 and was most frequent
  between 03:00 and 04:00." No adjectives about health.

## Trends (`analytics/trends.js`)

Inputs: night summaries for the chosen range (`trends.rangeDays`, default 30; options 14, 30, 90).

- **Per metric:** nightly dots; a rolling median over `trends.rollingNights` (7) nights with an
  interquartile band. Rolling statistics use only nights with `quality ≠ poor` (toggle shows
  all).
- **Hour-of-night heatmap** (`analytics/heatmap.js`): rows = nights, columns = hours since
  `trends.heatmapStartHour` (21:00) to `trends.heatmapEndHour` (09:00); cell = snore minutes in
  that hour ÷ covered minutes in that hour; uncovered cells hatched.
- **Week view:** median per weekday once ≥ 2 nights per weekday exist.
- **Noise floor trend:** shown next to snoring, so a new fan or open window is visible.

## Tag effects (`analytics/tagEffects.js`)

For each tag T and metric M:
- Arms: nights with T vs nights without T, within the range, `quality ≠ poor`.
- Gate: both arms need ≥ `trends.minNightsPerArm` (5) nights, else "needs more nights".
- Effect: difference of medians `median(M | T) − median(M | ¬T)`.
- Uncertainty: bootstrap 95 % interval of that difference (`analytics/bootstrap.js`,
  `trends.bootstrapIters` = 2000 resamples, seeded RNG so the numbers are stable between
  renders).
- Display: "Nights with *alcohol*: +1.8 min/h snoring (95 % range +0.4 to +3.1, 6 vs 11
  nights). Associated, not proven." When the interval crosses 0: "no clear difference".
- No p-values, no multiple-testing theatre; at most 10 tags shown, ordered by n.

## Honesty rules

1. Every number is computed over covered time and shows its coverage.
2. Nights of poor quality are visible but excluded from medians by default.
3. Values from different config versions are comparable only if their detection config hash
   matches; otherwise the chart marks the change with a vertical line "detection updated".
4. Placement changes break loudness comparisons; the night record stores an optional
   `placement` note, and loudness bands are relative to each night's floor by default.
5. Never show a single composite score with false precision. Round displayed values
   (min/h to 0.1, % to whole numbers).
6. Wording from [01-product.md](01-product.md): "associated with", "approx.", no medical terms.

## Performance

- Trends read session summaries only (one record per night), never minutes, except the heatmap,
  which reads minutes for the range via the `byTime` index (30 nights × 720 rows ≈ 22k rows,
  fine; computed once per open and cached in memory keyed by range).
- Night summaries are recomputed lazily in a `requestIdleCallback` when stale.
