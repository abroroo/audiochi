# 01 · Product

## Users and jobs

| User | Job to be done |
|---|---|
| Sleeper (Adam first) | "Tell me whether I snore, how much, and when, without me watching." |
| Sleeper testing a change | "Did the nasal strip / no alcohol / side sleeping make a difference over weeks?" |
| Partner-curious sleeper | "Play me the moments that woke my partner." |
| Developer (portfolio) | Show a real on-device ML product: robust audio, honest stats, privacy. |

## Features

| # | Feature | MVP | Later |
|---|---|---|---|
| F1 | Start a night: checks, placement guide, black night screen | ✓ | |
| F2 | Robust all-night capture with recovery and coverage gaps | ✓ | |
| F3 | Detect snore, cough, talk, breathing, alarm, other/unknown | ✓ | |
| F4 | Events and snore episodes with loudness bands | ✓ | |
| F5 | Short clips with pre-roll, capped per night | ✓ | |
| F6 | Morning report: timeline, hourly bars, clips, data quality | ✓ | |
| F7 | Clip feedback: Me / Partner / Not this sound | ✓ | |
| F8 | Night tags (alcohol, late meal, congestion, side sleeping, …) | ✓ | |
| F9 | Month trends: rolling medians, heatmap | | ✓ (phase 4) |
| F10 | Tag effects with n-gating and confidence intervals | | ✓ (phase 4) |
| F11 | Export / import (JSON + ZIP of clips) | ✓ (JSON) | ZIP |
| F12 | Feedback-driven personalization (positive/negative prototypes) | | ✓ (phase 5) |
| F13 | Optional loudness calibration ("approx. dB") | | ✓ |
| F14 | Teach a custom sound (fan click, partner's alarm) | | ✓ (reuse few-shot) |
| F15 | Capacitor native build for locked-screen recording | | ✓ (phase 6, if needed) |
| F16 | Retrained bedroom model (VocalSound/AudioSet + augmentation) | | ✓ (phase 6) |

## Metric definitions (our names)

All metrics are computed over **covered time**: minutes where the session was really listening
(not in a gap, not paused). The definitions live in [08-analytics.md](08-analytics.md); the
names below are the contract.

| Metric | Definition | Unit |
|---|---|---|
| `coveredMinutes` | Minutes in the session with capture healthy | min |
| `coveragePct` | `coveredMinutes / (end − start)` | % |
| `snoreMinutesPerHour` | Seconds of snore events ÷ 60, per covered hour | min/h |
| `loudSnorePct` | Share of snore seconds in band `loud` or `veryLoud` | % |
| `snoreEpisodes` | Count of snore episodes (see 05) | count |
| `coughCount` | Count of cough bouts | count |
| `talkMinutes` | Minutes of talk events | min |
| `noiseFloorDb` | Median per-minute noise floor | dBFS |
| `unknownPct` | Share of analysed windows flagged unknown (OOD) | % |
| `confirmedPct` | Share of reviewed events the user confirmed as "Me" | % |

Loudness bands are relative to the night's noise floor by default (`quiet`, `light`, `loud`,
`veryLoud`). With calibration they can also show "approx. dB". We do not copy SnoreLab's
"Snore Score" name or formula.

## Wording rules

Wellness framing only (FDA General Wellness guidance, updated Jan 2026:
https://www.fda.gov/media/90652/download; AASM position:
https://aasm.org/advocacy/position-statements/sleep-apps-and-devices-that-self-assess-risk-of-obstructive-sleep-apnea/).

- Never use: apnea, AHI, breathing pauses, oxygen, diagnose, screen for, detect disease.
- Say "associated with", never "causes", for tag effects.
- Say "approx." for any dB value; dBFS values are labelled "relative".

Disclaimer (first run, report footer, settings):

> This app logs sounds for personal insight only. It is not a medical device and cannot
> diagnose or rule out any condition. Loudness is an estimate. If you have loud snoring with
> gasping or choking, or you are very sleepy during the day, talk to a doctor.

(Changed in M3, D29: the screens name no condition.)

## Privacy promises

| Promise | How it is kept |
|---|---|
| Nothing leaves the phone | No network calls after load; model and runtime precached (see 02) |
| You see when it records | Night screen shows a recording dot and elapsed time; pause button |
| Partners are asked | First-run consent step if others sleep in the room (07) |
| Partners are asked about talk clips | `clips.keepTalk` defaults on (D26); onboarding asks about others in the room first and has the switch; Settings too |
| You can delete everything | Per-clip, per-night and "delete all data" in settings |
| Clips expire | `retention.clipDays` (default 30) unless starred |
