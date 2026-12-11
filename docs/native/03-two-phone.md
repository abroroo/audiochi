# 03 · Who snored: attribution and two-phone mode

Three ways to answer "who snored", from cheapest to most exact. They vote; the report shows
the winner and how sure it is.

| Method | Needs | Accuracy (expected) | Ships in |
|---|---|---|---|
| A. Labels → per-person signature | One phone, user labels ~5–10 clips per person | Medium; good when the two snores sound different | v1 |
| B. Stereo direction (one phone, two mics) | One phone in the middle of the bed, stereo-capable mics | Unknown; research spike | Spike in N2, ship if it works |
| C. Two phones, loudness difference | A phone on each side, paired once | High for snores heard on both | v1.1 |

## A. Labels → signature (single phone)

- Each Me/Partner label stores the event's embedding (from the model, 64–256 d).
- Per person and class: a prototype (mean) plus a small logistic head on device once both
  sides have ≥ 10 labels. Runs in Rust (`sleep-couples`).
- New snore events get `attribution(method=signature, confidence)`. Below the confidence
  threshold → "not sure yet" and the event goes into the review strip.
- Retrain the head after every morning review (milliseconds; tiny data).
- Prior art: Sleep Cycle's "Who's Snoring?" does exactly this (label 5–10 snores, ML learns;
  Premium) (06). So A is table stakes, not our edge. B and C are.
- Research: snorer diarisation from one smartphone with "snorer embeddings" works on real
  two-snorer nights, but fails more when both heads and the phone are in a line (Romero, Ma,
  Brown, ICASSP 2020: https://eprints.whiterose.ac.uk/161508). Placement advice follows.
- Risk: two similar snorers. The app then says "your snores sound alike, pair a second
  phone for an exact answer" (that is the upgrade moment).

## B. Stereo direction (single phone, research spike)

- iPhones have several mics and iOS supports stereo capture from built-in mics
  (`AVAudioSession` data source with `.stereo` polar pattern, iOS 14+). Some Android phones
  (incl. Samsung flagships) support `CHANNEL_IN_STEREO` *(verify per device)*.
- Phone placed at the headboard centre, top towards one partner. Inter-channel level and
  time difference (GCC-PHAT on 32–48 kHz) hints left vs right.
- Mic spacing ~10–15 cm → max delay ~0.3–0.45 ms. Room reverb will blur this. Unknown if
  it is good enough; spend at most 3 days to find out.
- If it works it is the best UX: exact answer with one phone.

## C. Two phones (the exact answer)

### Principle: record alone, compare in the morning

Each phone records its own night, fully on its own, exactly like single-phone mode. **No live
link at night.** In the morning the phones swap a small encrypted summary and the core
attributes each snore.

Why no live link:
- iOS background apps cannot keep BLE or local network links reliable all night (02).
- An iPhone + Samsung pair has no shared local peer-to-peer API that works in the background.
- A night must never fail because the other phone died, moved or lost Wi-Fi.

### What each phone keeps for the comparison

| Data | Size per night | Use |
|---|---|---|
| 10 Hz level envelope (1 byte, 0.5 dB steps) | ~290 KB | Clock alignment, level comparison for every second |
| Events with start, end, class, peak level over own floor, embedding | ~50 KB | Matching events |
| Device calibration offset (dB) | bytes | Mic gain differences |

The envelope is the key trick: it is small, it says nothing about words, and it lets two
phones line up and compare the whole night after the fact.

### Clock alignment

The OS clock is not good enough on its own:
- Android's default network time can be off by up to ~2.5 s (about one NTP query a day).
  https://source.android.com/docs/core/connect/time/network-time-detection
- Audio sample clocks drift ±20–50 ppm: 0.6–1.4 s apart after 8 h *(estimate)*.

So:
1. **Coarse:** at arm time each phone runs its own app-level NTP query (few ms on Wi-Fi;
   https://arxiv.org/pdf/2501.04886) and stores the offset. Timestamps come from the audio
   sample count, anchored to that corrected time.
2. **Fine:** cross-correlate the two 10 Hz envelopes in 10-minute chunks (any loud shared
   sound: a door, a cough, the alarm). Fit offset + drift as a line over the night.
   Target: ±50 ms after the fit.
3. **Fallback:** if correlation is weak (very quiet night), use step 1 only and lower the
   confidence of close calls.

Sound travel time (3 ms per metre) does not matter at this scale. No chirps or ultrasound
needed: chirp sync reaches ~1 ms (https://kilthub.cmu.edu/articles/journal_contribution/Ultrasonic_Time_Synchronization_and_Ranging_on_Smartphones/6469499)
but we do not need that precision, and audible chirps at bedtime are bad UX.

### Attribution rule

For each snore event seen by either phone:

```
Δ = (level_A − floor_A − cal_A) − (level_B − floor_B − cal_B)      // dB, aligned in time
if Δ ≥ +4 dB  → person near A
if Δ ≤ −4 dB  → person near B
else          → fall back to signature (A), then "not sure"
```

- `cal` comes from a 20-second setup step at pairing: both phones on their nightstands, each
  partner says "testing" from their pillow. Gives per-phone gain offsets and the expected Δ
  for each person.
- The 4 dB threshold is config (`couples.deltaDb`). Learn it per couple from labelled events.
- Inverse-square: a phone 0.5 m from one head and 1.5 m from the other sees ~9.5 dB
  difference in free field; bedrooms give less. Expect 4–8 dB in practice *(measure in N3)*.
- Events heard by only one phone → that phone's person, confidence medium.
- Both partners snoring at once → both get the seconds; report says "duet".
- Two-phone attributions also become training labels for the signature (A), so the single
  phone mode gets better for couples who paired once.

### Pairing

- One-time, in person: phone A shows a QR code; phone B scans it.
- QR carries: couple id, A's public key (X25519), a short-lived relay token.
- Both phones derive a shared key. Shown as 4 emoji on both screens to confirm.
- Works iPhone ↔ Samsung: only a camera and the internet are needed.
- Unpair from either phone deletes the shared key and stops all exchange.

### Morning exchange (transport)

| Option | iPhone ↔ Android | Works in background | Verdict |
|---|---|---|---|
| Relay server (encrypted blob mailbox) | Yes | Yes (push / background fetch) | **Default** |
| Local network (Bonjour/NSD + TCP) | Yes, both apps open on the same Wi-Fi; iOS Local Network prompt; `NSBonjourServices` entry; unicast needs no multicast entitlement ([TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)) | No | Fallback when both apps are open |
| BLE GATT | A backgrounded iPhone hides its services in an "overflow area" only iOS scanners see, so **Android cannot find it** ([forum](https://developer.apple.com/forums/thread/775252)); slow | No | No |
| Google Nearby Connections | Official iOS support, but reliable only on shared Wi-Fi; iOS BLE bugs ([discussion](https://github.com/google/nearby/discussions/2447)) | No | No |
| Multipeer / Quick Share | Not cross-platform | — | No |
| Wi-Fi Aware | **iOS 26 supports it** (iPhone 12+, managed entitlement, EU DMA driven) ([docs](https://developer.apple.com/documentation/wifiaware)); Android interop flaky: Galaxy S25 works, Pixel 9 fails ([forum](https://developer.apple.com/forums/thread/790195)) | Unknown | Watch; maybe v2 offline mode |

Sleep Cycle also links two phones over Wi-Fi (06), which shows the morning-exchange model
is accepted by users.

Relay design:
- The relay stores ciphertext blobs keyed by couple id, deletes them after 48 h or after
  both phones fetch. It never sees audio, levels or labels in plain form.
- Blob = night summary + envelope + events (no audio). ~350 KB compressed to ~150 KB.
- The partner's clip audio moves only when a user taps "Send to Sam" or shares.
- The relay can be a tiny service (Cloudflare Worker + R2, or Supabase storage + row
  security). Cost: cents per thousand couples per month.

### Privacy in two-phone mode

- Each person owns their phone's data. The partner sees **results** (attribution, scoreboard)
  and only the clips explicitly sent.
- Either partner can pause their phone for a night; the report says "Sam's phone was off".
- "Ask before sharing my clips" setting is per person and synced.

## Sleep talk: whose voice?

- Optional voice enrolment: each person reads a sentence for ~20 s while awake.
- A small speaker-embedding model (ECAPA-TDNN class) runs on talk events only.
- Sleep talk is mumbled and quiet, so matching is weaker than awake speech; show it as
  "probably Sam" and let labels correct it.
- Snores are not matched to awake voice (they do not sound alike); snores use A, B, C.
- Licence check needed before shipping a speaker model (04).

## Open questions

1. What Δ do we really see on Adam's iPhone 14 Pro + Samsung at 1 m vs 1.8 m? (N3 test)
2. Does stereo capture give a usable left/right cue on the 14 Pro? (N2 spike)
3. How often are both partners snoring at once (duets)? Matters for the scoreboard maths.
4. Do we need the relay at all in v1.1, or is "open both apps in the morning on the same
   Wi-Fi" acceptable? (Recommendation: relay; mornings are rushed.)
