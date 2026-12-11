# 04 · Model

## Today

- `public/models/audiochi-esc50.int8.onnx` (1.3 MB, 50 ESC-50 classes, 256-d embedding).
- Trained on ESC-50, which is **CC BY-NC 3.0**: fine for the free prototype, **not usable in
  a paid app**. The model weights inherit that problem. Replace before any paid launch.

## Target model (v2)

| Property | Target |
|---|---|
| Classes | snore, breathing (loud), cough, sneeze, talk, laugh, alarm, door/knock, pet, fan/hum, other |
| Input | 16 kHz mono, 2 s window, 1 s hop, 64-bin log-mel (same front end as today, in Rust) |
| Outputs | class logits + 128-d embedding (for signatures, open-set score, custom sounds) |
| Size | ≤ 3 MB on disk |
| Cost | ≤ 5 ms per window on an iPhone 14 Pro CPU (one core); ≤ 15 ms on a mid Android |
| Runtime | `tract` (pure Rust) on iOS, Android, WASM. ONNX Runtime only if tract lacks an op |
| Architecture | Small CNN (MobileNetV3-ish or EfficientAT-style mn04/mn10) or a CRNN; distilled from a big teacher |

Runtime landscape (Dec 2026), for when the trait needs another backend:
- ONNX Runtime 1.32; Android deprecated NNAPI in Android 15
  (https://developer.android.com/ndk/guides/neuralnetworks/migration-guide); Qualcomm QNN now
  ships as an ORT plugin EP.
- LiteRT 2.x with the CompiledModel API; NPU support for Qualcomm and MediaTek, API 31+
  arm64 (https://developers.google.com/edge/litert/next/npu).
- ExecuTorch 1.x (GA Oct 2025) with Core ML, Vulkan and QNN backends.
- `tract` (Sonos, pure Rust) is not covered by this research: **verify op coverage and speed
  in N1** before committing.

Why CPU and not the NPU: one 2-s window per second, and most windows are skipped by the SNR
gate. Waking an NPU costs more fixed overhead than a 2 ms CPU run *(verify in N0/N1 with
Instruments Energy Log and Android `dumpsys batterystats`)*. Keep the `Classifier` trait so a
Core ML or LiteRT backend can be added if numbers say so.

## Training data: licence rules

Rule: **every clip in the training set has a known licence that allows commercial use**,
recorded in a manifest (`dataset_manifest.csv`: source, file, licence, attribution).
Unknown or NC → out. The manifest ships with the model version.

| Source | Licence | Use? |
|---|---|---|
| ESC-50 | CC BY-NC 3.0 | **No** |
| FSD50K | Per clip: CC0 19,873 · CC BY 23,506 · CC BY-NC 6,041 · Sampling+ 1,777 ([Zenodo](https://zenodo.org/records/4060432)) | **Only CC0 + CC BY (~43k clips)**, filtered by the per-clip JSON; keep an attribution list |
| Freesound (direct) | Per sound: CC0 / BY / BY-NC | CC0 and BY only, with attribution list |
| AudioSet | CSVs and features CC BY 4.0; page is silent on the YouTube audio ([download page](https://research.google.com/audioset/download.html)); Google did not answer a 2022 commercial question | **No raw audio.** Grey zone |
| VGGSound | Annotations CC BY 4.0; "copyright in videos remains with owners" | No |
| VocalSound | CC BY-SA 4.0 *(verify)* | Usable after legal check (share-alike vs model weights) |
| COUGHVID v3 | CC BY 4.0, 30k+ clips ([Zenodo](https://zenodo.org/records/7024894)) | Coughs: yes |
| Coswara | CC BY 4.0 ([GitHub](https://github.com/iiscleap/Coswara-Data)) | Breathing, cough: yes |
| MPSSC (Munich-Passau snore) | No licence found; challenge distribution → assume research only | No |
| Kaggle "snoring dataset" | No licence; scraped "from various online sources" | No |
| Own recordings | Our consent form, commercial rights | **Main source for bedroom realism and the only good snore source** |

Note: there is **no commercially licensed bedroom snore dataset**. Snore data must come
from FSD50K CC0/BY clips (a few hundred) plus our own volunteer nights. Budget for that.

Pretrained teachers and backbones:

| Model | Weights licence | Trained on | Use? |
|---|---|---|---|
| YAMNet | Apache 2.0 | AudioSet | Code/weights permissive; data provenance grey. OK as a **teacher for pseudo-labels** only after legal review |
| PANNs | MIT | AudioSet | Same as YAMNet |
| BEATs | MIT | AudioSet | Same |
| AST | BSD-3 | AudioSet | Same |
| EfficientAT | MIT | AudioSet | Same; good mobile architecture to copy (train from scratch on our data) |
| LAION-CLAP | Code CC0, weights Apache 2.0 | Mixed, incl. NC and YouTube | Zero-shot labelling of our own data, after legal review |
| Google HeAR (health sounds) | HAI-DEF terms, not open source; terms pass on | Health audio | No (terms follow the product) |
| Perch | Apache 2.0 | Birds | Not relevant |

A permissive licence on weights does not clear rights in the training audio. Many shipping
apps use YAMNet anyway; we choose not to depend on that.

Patents: a USPTO family "Detecting and measuring snoring" exists (e.g. US 11229369,
US 12201442; assignee unconfirmed). Run a freedom-to-operate check before launch.

Safest path: **train from scratch (or from a self-supervised model trained only on our clean
data) on the licensed set**, and use the AudioSet-trained teachers only to pre-label our own
recordings, which humans then check. Get a short legal opinion on teacher use before launch.

## Bedroom realism (the real win)

The ESC-50 model hears close, clean, studio-ish clips. Bedrooms are far, reverberant and full
of fans. Fix it with data:

1. **Own bedroom recordings.** Adam's nights plus 20–50 volunteer couples (paid, consented,
   commercial rights). Only event clips + 10 Hz envelopes, not whole nights.
2. **Augmentation**: convolve clean clips with room impulse responses (licensed RIR sets
   or own measured RIRs), add fan/AC/white-noise/street noise at 0–20 dB SNR, simulate
   distance (0.3–2 m), phone mic frequency responses (measure iPhone 14 Pro and Samsung).
3. **Hard negatives**: partner talking, TV, cars, pets, bedding rustle, phone vibration,
   pillow scratching on the phone.
4. **Eval set fixed early**: 30+ labelled nights from ≥ 10 rooms, never trained on.
   Every model version is reported on it (snore F1, false snore minutes per night).

## On-device learning (per person)

No weights are updated on device. Learning is small heads on top of the frozen embedding:

| Feature | How | Data needed |
|---|---|---|
| Me vs Partner snore signature | Prototype per person + logistic head (03) | ~10 labels each |
| "Not this sound" suppression | Negative prototypes per class (web D-feedback design) | 5 labels |
| Teach a custom sound ("fan click", "cat") | Few-shot prototype, open-set threshold | 3–5 examples |
| Personal threshold tuning | Per-user `onP` nudged from label precision | 20 labels |

All in Rust (`sleep-couples`, `sleep-detect`), saved in the `signature` table, exported with
user data, reset with one button.

## Speaker embeddings for sleep talk

- Use only on talk events (rare), so cost does not matter much.
- Candidate: ECAPA-TDNN-class model, 5–20 MB. SpeechBrain `spkrec-ecapa-voxceleb`: code and
  weights Apache 2.0, but trained on VoxCeleb (YouTube) → **same grey zone as AudioSet**.
  WeSpeaker weights "follow the dataset licence" (VoxCeleb CC BY 4.0, YouTube source).
  NVIDIA TitaNet: CC BY 4.0. Resemblyzer: Apache 2.0, inactive since 2023.
  https://github.com/wenet-e2e/wespeaker/blob/master/docs/pretrained.md
- Options: (a) train a small speaker model on commercially licensed speech (LibriSpeech is
  CC BY 4.0; Common Voice is CC0); (b) skip speaker ID in v1 and use labels only.
- Recommendation: (b) for launch, (a) as a v1.x feature.

## Versioning and updates

- Model ships inside the app (no download at night). Version + hash stored per session.
- New model → reports from older nights keep their numbers; trends draw a "detection
  updated" line (web honesty rule 3).
- Optional later: download new models in the background with signature checks.

## Open questions

1. Legal opinion: may AudioSet/VoxCeleb-trained teachers label our data for a paid model?
2. How many volunteer nights can we collect before launch (target 300 labelled hours)?
3. Does tract run the int8 QDQ graph fast enough, or do we ship fp16/fp32 (still < 5 MB)?
