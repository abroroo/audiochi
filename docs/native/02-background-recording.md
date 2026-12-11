# 02 · Recording all night in the background

Research date: December 2026. *(uncertain)* = single forum report or unverified.
The N0 spike ([08](08-milestones.md)) must confirm every row on Adam's two phones.

## The rule that shapes everything

**On both platforms, recording must start while the app is on screen.** After that it can
run with the screen locked all night. Starting from the background, a widget, a Lock Screen
button or after a reboot is not reliable or not allowed.

So "one tap" means: one tap **inside the app** (or an intent that opens the app first).

## iOS

### Setup

| Item | Value |
|---|---|
| Background mode | `UIBackgroundModes: audio` |
| Session | `AVAudioSession` category `.record` (or `.playAndRecord` if we play a sound), mode `.measurement` (no system voice processing, main mic) |
| Capture | `AVAudioEngine` input tap, 100 ms buffers → Rust `push_block` |
| Activation | `setActive(true)` while the app is in the foreground, then keep it active all night |
| Purpose string | `NSMicrophoneUsageDescription`: plain words, names the overnight use |

Apple's DTS engineer (May 2026): with the audio background mode and an active session
started in the foreground, the app "is allowed to stay active indefinitely". Avoid
higher-level APIs that toggle the session on their own. CallKit is not allowed for this.
https://developer.apple.com/forums/thread/826462

- Starting a recording from the background fails (`cannotStartRecording`, 561145187), seen
  since iOS 12.4. https://developer.apple.com/forums/thread/120038
- The orange mic indicator shows all night. That is good: it is our visible recording
  indicator for review guideline 2.5.14. https://developer.apple.com/forums/thread/776949
- Swiping the app away in the app switcher ends recording. Onboarding says so.
- `.measurement` docs: https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/measurement

### Interruptions and failures

| Event | What happens | Our handling |
|---|---|---|
| Phone call, FaceTime, Siri | Session interrupted | Gap opens. On end: try `setActive(true)` + restart engine. If it fails → gap stays open, local notification "Tap to keep listening" |
| Call ends while app is in background | `setActive` may fail with `!int` until the app is opened *(uncertain)* https://developer.apple.com/forums/thread/813278 | Same notification; report shows the gap and cause |
| Alarm (Clock app) | Interruption | Usually means morning: offer "Stop night?" when the user opens the app |
| Another app plays audio | Interruption (we are not mixable) | Gap + notification |
| Route change (AirPods connect, Bluetooth) | Input may switch | Force built-in mic (`setPreferredInput`); log; rebuild engine |
| Media services reset | All audio objects invalid; Apple says recording should restart only after user action https://developer.apple.com/documentation/avfaudio/avaudiosession/mediaserviceswereresetnotification | Rebuild objects; notification "Tap to resume" |
| Silent input with no event (overnight power-save "SmartPowerNap" on iPhone 18 Pro / iOS 27.2.1) *(uncertain)* https://developer.apple.com/forums/thread/859006 | Pure zeros, no notice | Flat-signal watchdog (web `watchdog.flatSec`) marks a gap with cause `silentInput` |
| App killed (memory, crash, swipe) | Process gone | Launch recovery offers "Continue last night" (web design); gap with cause `killed` |

- iOS 27 adds interruption notifications that model it as "deactivated / reactivated"; Apple
  says the old begin/end pair can lose the end event. Use the new API on 27+, old on 26.
  https://developer.apple.com/documentation/avfaudio/handling-audio-interruptions

### Live Activity and intents

- A Live Activity can be active for **at most 8 hours**, and stays on the Lock Screen up to
  12 hours total. https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities,
  https://developer.apple.com/forums/thread/797676
  - Plan: start it with the night; at 8 h it ends showing "Still listening · open to see";
    recording does not depend on it. The orange indicator stays.
- `AudioRecordingIntent` can control a session started in the app, but starting from the
  Lock Screen failed on iOS 26 (561015905) *(forum reports)*.
  https://developer.apple.com/documentation/appintents/audiorecordingintent,
  https://developer.apple.com/forums/thread/815725
  - Plan: "Start night" controls, widgets and Siri open the app (`openAppWhenRun`) and start
    there. "Stop" from the Live Activity works in the background.

### App Review

| Guideline | Risk | What we do |
|---|---|---|
| 2.5.4 background modes "for their intended purposes" (recording not in the list) | Reviewers have rejected recording apps using `audio` mode | Review notes + screen video: user starts recording, visible state, Live Activity, stop. Precedent: SnoreLab, Sleep Cycle |
| 2.5.14 consent + clear recording indication | Must show it is recording | Orange dot, night screen, Live Activity |
| 5.1.1 privacy policy, retention, deletion, data minimisation | — | On-device; delete all; retention settings |
| 5.1.2 no sharing personal data without permission | Partner clips | Consent gate on share (07) |
| 1.4.1 health apps: disclose method, "see a doctor" reminder | Snoring is health-adjacent | Methods page; disclaimer; no medical claims |
| 5.1.3 health data: no ads/marketing use, not in iCloud as personal health info | — | No ad SDKs; backup off by default |

Source: https://developer.apple.com/app-store/review/guidelines/

## Android

### Setup

| Item | Value |
|---|---|
| Service | Foreground service, `foregroundServiceType="microphone"` |
| Permissions | `RECORD_AUDIO`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`, `POST_NOTIFICATIONS` |
| Start | From a visible activity (while-in-use rule, Android 14+) |
| Capture | `AudioRecord` (source `UNPROCESSED` if supported, else `MIC`), 16/32 kHz mono, or Oboe/AAudio |
| Notification | Ongoing: "Listening · 2 h 14 m" with Stop action |

Sources: https://developer.android.com/develop/background-work/services/fgs/service-types,
https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start

### Rules by version

| Version | Rule | Impact |
|---|---|---|
| 14 | Mic FGS needs the type and permission; started from background → no mic | Start in app only |
| 14+ | `BOOT_COMPLETED` cannot start a mic FGS | After a reboot at night, recording cannot resume by itself → notification |
| 15 | `dataSync`/`mediaProcessing` FGS capped at 6 h / 24 h; microphone not capped | Never use those types for the night service. https://developer.android.com/about/versions/15/behavior-changes-15 |
| 16 | Job quotas apply even while an FGS runs | Morning processing runs in the app or the mic service, not WorkManager. https://developer.android.com/about/versions/16/behavior-changes-all |
| 17 | Background audio hardening (playback, focus, volume); target 37 needs while-in-use FGS | Fine for us; re-test. https://developer.android.com/about/versions/17/changes/bg-audio |

### Doze, Play vitals, Samsung

- Doze ignores wake locks and defers jobs/alarms, but a running FGS keeps the process and
  its audio thread alive. Use `setAlarmClock` for a planned wake-up stop.
  https://developer.android.com/training/monitoring-device-state/doze-standby
- Play's wake-lock vitals (from March 2026): >2 h of partial wake lock in >5 % of sessions
  hurts visibility, **but wake locks held by audio APIs are exempt**. Do not take our own
  partial wake lock. https://android-developers.googleblog.com/2026/03/battery-technical-quality-enforcement.html
- Asking for the battery-optimisation exemption (`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`)
  is restricted by Play policy to apps whose core function breaks without it. Overnight
  recording may qualify; ask only after a night was cut, with a reason.
- Samsung puts apps unused for 3 days into "sleeping apps" and may re-add them after
  updates. Samsung says FGS works as intended from One UI 6.0 for apps targeting 14, but
  dontkillmyapp says "no known solution on dev end". Onboarding on Samsung shows a 3-step
  guide to "Never sleeping apps", and the app checks it each night.
  https://dontkillmyapp.com/samsung
- Play Console FGS declaration: describe the task, the impact if interrupted, and a video
  showing the user starting the recording.
  https://support.google.com/googleplay/android-developer/answer/13392821

## Battery budget per night (8 h, unplugged)

No public measurement exists for a phone running a small model every second; this is our
estimate, to be replaced by N0 numbers.

| Part | Estimate | Notes |
|---|---|---|
| Mic + audio session awake | 3–6 % | The always-on audio path keeps the CPU from deep sleep; likely the biggest cost |
| Detection (gated, ~10–30 % of windows classified, ~2–5 ms each) | 0.5–1.5 % | |
| Clip encoding, SQLite batches | < 0.5 % | |
| Screen | 0 % | Off. Live Activity only on wake |
| **Target** | **≤ 10 %** | Unplugged; plugged-in is the recommended mode |

Reference points:
- Sleep Cycle says ~30 % per night and recommends charging.
  https://support.sleepcycle.com/hc/en-us/articles/206704539
- SnoreLab tells users to keep the phone plugged in. https://pmc.ncbi.nlm.nih.gov/articles/PMC8034225
- Low-power always-on listeners in research run at ~1 % per day only on a DSP with a tiny
  first-stage detector (https://arxiv.org/pdf/1712.03603). Phones do not expose that DSP
  to apps, so we cannot copy this.

Measure with Xcode Energy gauge / MetricKit (iOS) and `dumpsys batterystats` + Battery
Historian (Android). Record battery % at start and end on every night (diagnostics).

## Honesty rules (carried from web)

- Every failure above is a **gap with a cause**, shown in the report.
- If coverage < 80 %, the morning answer says "partial night" first.
- Never fake continuity (no silent-audio hacks; no auto-restart that is not allowed).
