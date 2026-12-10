# 09 · Edge cases

Each row says what happens and which module handles it. States and events are from
[04-session-states.md](04-session-states.md); config keys from [05](05-audio-and-detection.md).

## Permissions and capabilities

| Case | Expected behaviour | Owner |
|---|---|---|
| Mic permission never asked | Onboarding explains first, then asks | UI onboarding |
| Permission denied | `failed` with per-platform re-enable steps | supervisor, UI |
| Permission revoked mid-night (settings) | Track `ended` → `interrupted` → recovery fails with NotAllowedError → stays `interrupted`, gap `ended` | supervisor |
| Permission granted but track fails to start (iOS 26 bug) | `ARM_FAILED {code: "trackFailed"}`, suggest restart of the app | supervisor |
| No AudioWorklet / IndexedDB / WASM | `CHECKS_FAILED` → `unsupported` screen | capabilities |
| No Wake Lock API | Warning; instruct Auto-Lock "Never"; optional video fallback flag | keepAwake |
| No OPFS | Use `idbClipStore`; note in diagnostics | platform |
| No Web Locks | BroadcastChannel fallback for single instance | supervisor |
| Private / incognito mode | `persist()` false, small quota: warning "data may be lost when the window closes" | quota |

## Audio

| Case | Expected behaviour | Owner |
|---|---|---|
| Phone call arrives | Track muted / context interrupted → gap `muted`; recover when call ends | supervisor |
| Siri, alarm, timer, another app plays audio | Same as call; if context stays "running" but frames are silent, `WATCHDOG_FLAT` catches it | watchdog |
| Bluetooth headset connects/disconnects | `DEVICE_CHANGED` → rebuild on new default input; sample rate re-read | supervisor, capture |
| Sample rate differs from 48 kHz or changes | Worklet gets new rate in `processorOptions`; resampler state reset; gap during rebuild | capture |
| Worklet drops blocks (`seq` jump) | Count `blocksDropped`; ≥ 2 s missing opens a gap `suspended` | capture |
| AudioContext stuck in `interrupted` | Backoff retries; on next `VISIBLE`/tap, close and recreate the context | supervisor |
| Output silent while state "running" (WebKit bug) | Flat-signal watchdog → recovery | watchdog |
| Clipping / very loud event | Peak at 0 dBFS flagged; band `veryLoud`; no crash | detect |
| Mic covered or phone face-down | Low levels, high floor change; quality note if the floor moves more than `report.floorShiftDb` vs. usual | analytics |
| Constant fan / AC / white-noise machine | Floor rises; SNR gate stops most windows; snore still detected if above floor + 6 dB; report shows floor | noiseFloor |
| White-noise app playing on the same phone | Echo cancellation is off, so it is recorded; checks warn if the page detects other audio playing (best effort) | checks |
| Partner snores | Detected as snore; feedback "Partner" builds negative prototypes (phase 5); report never claims who | feedback |
| Pets, traffic, rain | Mapped to `other` unless they trigger snore; periodicity filter rejects most | episodes |
| User talks to someone before sleeping | Talk events; no clip kept by default; Pause button suggested | UI |
| Music before sleep | `other`/unknown; excluded from snore metrics | labelMap |

## Power and OS

| Case | Expected behaviour | Owner |
|---|---|---|
| Not charging at start | Warning in `ready`; still allowed | checks |
| Charger unplugged at night | Warning; auto stop at `power.stopBelowPct` with `endReason: "battery"` | supervisor |
| Battery dies | Session killed; launch recovery closes it at last heartbeat | launchRecovery |
| Low Power Mode / Battery Saver | Wake lock may be refused → warning; timers may throttle → audio-time cadence unaffected; watchdog catches freezes | keepAwake, watchdog |
| Screen locks anyway | iOS: mic stops → gap `hidden`/`muted`; on unlock, recovery; Android may continue | supervisor |
| User switches app briefly | `HIDDEN` → warning; if audio stops, gap; recover on `VISIBLE` | supervisor |
| OS kills the tab / app (memory) | Launch recovery; resume offer if within window | launchRecovery |
| Page frozen then thawed (Chrome) | Clock-jump check opens a gap for the frozen span | watchdog |
| Thermal throttling | Inference slower: `windowsSkipped` rises; if `ms` > hop for 5 min, log a warning in diagnostics | pipeline |
| Phone restarts for an update overnight | Same as killed | launchRecovery |

## Storage

| Case | Expected behaviour | Owner |
|---|---|---|
| Quota exceeded mid-night | `STORAGE_FULL`: clips off for the night, records continue | repos, supervisor |
| Repeated write errors | After `store.maxConsecutiveErrors` → safe stop `endReason: "storage"` | supervisor |
| Storage evicted (not persisted) | Home shows "Your history was cleared by the browser"; explains persistence; offers import | launch |
| Clip file missing for a record | Retention fixes the record; UI shows `missing` | retention |
| Orphan clip files | Deleted by retention | retention |
| DB upgrade blocked by another tab | "Updated in another window — reload" | store |
| Corrupt record (bad shape) | Skipped with a diagnostics entry; never crash the report | repos |
| Import of duplicate data | Skipped by id; counts shown | exportImport |
| Import from a newer format version | Refused with "update the app first" | exportImport |
| Safari tab vs home-screen app storage split | Onboarding: install first; settings explain the split; export/import moves data | UI |

## Time

| Case | Expected behaviour | Owner |
|---|---|---|
| Night crosses midnight | `nightOf` from start time with `session.nightCutHour` | sessions repo |
| DST change during the night | All times stored as UTC epoch; display uses `tz`; hour rows in the report follow local clock (one hour shows 2× or 0×, labelled) | analytics, UI |
| User travels / time zone changes | `tz` stored per session; trends use each night's own local hours | analytics |
| Device clock changed manually | Clock-jump check logs it; durations use monotonic time within a session | watchdog |
| Two sessions in one night (restart) | Same `nightOf`; merged report | nightSummary |
| Afternoon nap | `nightOf` = that day; flagged `nap` if start between `analytics.napStartHour` and `napEndHour` local; excluded from trends by default (toggle) | analytics |
| Session left running all day | Auto stop at `session.maxHours` | supervisor |
| Very short session (< 15 min) | Kept, marked `short`, excluded from trends | analytics |
| Start pressed twice | Ignored outside `ready` | supervisor |
| Stop pressed during `arming` | Goes to `stopping`; empty session deleted | supervisor |

## Model and worker

| Case | Expected behaviour | Owner |
|---|---|---|
| First load offline | Cannot arm: "needs internet once to download the model" | checks |
| Model or wasm missing from cache after an update | Service worker re-fetches on next online load; `checking` verifies the cache before allowing Start | sw, checks |
| Worker crashes | Restart with `worker.restartBackoffMs`; gap `model` meanwhile | supervisor |
| Inference slower than hop | Latest-wins back-pressure; skipped windows counted | worker client |
| Model updated between nights | New `modelVersion`; trends mark the change | analytics |
| Metadata sample rate ≠ `capture.modelRate` | Config validation fails fast at load | config |

## UI and app lifecycle

| Case | Expected behaviour | Owner |
|---|---|---|
| Reload during the night | Launch recovery offers continue | launchRecovery |
| Two tabs open | Second tab cannot record (single-instance lock); can view reports read-only | supervisor |
| New app version deployed mid-night | Service worker waits; banner "applies after this night"; never `skipWaiting` while a session is active | sw |
| Navigating away from `/sleep` while recording | Confirm dialog (`beforeunload` where allowed); recording continues if the app stays open on another sleep route | UI |
| Accidental Stop tap in the dark | Long-press / confirm | UI |
| Screen reader user | Night screen announces state changes | UI |
| Reduced motion | No pulsing or shifting animation | UI |

## Privacy

| Case | Expected behaviour |
|---|---|
| Partner did not consent | Onboarding asks; talk clips off; Pause always visible |
| User wants to delete one clip / night / everything | Immediate delete of files then records; confirm for night/all |
| Export file contains private audio | Export dialog says so; clips included only when chosen |
| Diagnostics log | Contains no audio and no labels' text beyond class names |
