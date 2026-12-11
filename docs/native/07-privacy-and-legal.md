# 07 · Privacy, consent and legal

Not legal advice. Book 2–4 hours with a privacy lawyer before the beta (09, question 6).

## Promises (product)

| Promise | How |
|---|---|
| Audio never leaves the phone unless you send it | No upload code path for audio except Share and "Send to partner" |
| The server sees nothing readable | Relay stores end-to-end encrypted blobs only, deleted after 48 h (03) |
| Both sleepers agree | Consent step at setup; partner can pause, see, and delete their data |
| You always know it is listening | Orange dot (iOS), FGS notification (Android), night screen, Live Activity |
| You can delete everything | Per clip, per night, all data; unpair deletes shared keys |
| No medical claims | Wording rules (below) |

## Recording a partner

| Place | Rule | What it means for us |
|---|---|---|
| US federal (Wiretap Act) | One-party consent; most federal appeals courts reject a spousal exception | Get the partner's consent, do not rely on being married |
| US all-party states (CA, DE, FL, IL, MD, MA, MT, NH, PA, WA; MI unclear) | e.g. California PC 632: "confidential communication" needs all parties' consent; home talk is usually confidential | Snoring is likely not a "communication"; **sleep talk or a bedroom conversation may be** https://law.justia.com/codes/california/code-pen/part-1/title-15/chapter-1-5/section-632 |
| Germany § 201 StGB | Recording the non-public spoken word without authorisation: up to 3 years; **passing it on is a separate offence** | Talk clips: explicit partner consent; never shareable by default https://www.gesetze-im-internet.de/stgb/__201.html |
| EU GDPR household exemption, Art. 2(2)(c) | Covers the user, narrowly (CJEU Ryneš). Recital 18: GDPR still applies to those who "provide the means" | On-device only keeps us mostly outside; any cloud processing makes us controller/processor https://gdpr-info.eu/recitals/no-18/ |
| EU GDPR Art. 9 | Health data includes data that reveals health indirectly (CJEU Lindenapotheke, C-21/23, 2024) | Snoring data is probably health data → **explicit consent from both sleepers** before any server processing; DPIA before sync/backup |
| UK | ICO weighs purpose more | Same design satisfies it |

Design consequences:
1. **Talk is the legal hot spot, not snoring.** Talk clips: kept only with consent from the
   partner (two-phone: partner's own toggle); never in share cards by default; option to
   keep talk as "event only, no audio".
2. **Partner consent is recorded**: who agreed, when, to what (record, keep talk, share).
   With one phone, the user confirms "my partner agreed" (honest attestation, like SnoreLab:
   https://www.snorelab.com/snorelab-app-privacy-policy).
3. **Share gate**: sharing a clip attributed to the partner requires their consent setting;
   with two phones, an "ask me first" request to their phone.
4. **Option to share snores without voice**: card uses a band-limited snore-only version or
   the envelope animation with a synthetic sound *(UX test)*.

## App stores

| Store item | Our answer |
|---|---|
| Apple privacy label | On-device processing is not "collected" (https://developer.apple.com/app-store/app-privacy-details/). Collected: purchase info, maybe crash data. Relay blobs are encrypted; declare "User Content – Other" if counsel says so. Audio Data only if backup ships |
| Apple 1.4.1 | Methods page ("how detection works, how accurate it is") + "see a doctor" line |
| Apple 2.5.14 | Explicit consent + visible recording indicator |
| Apple 5.1.2 | No sharing someone's data without permission → share gate |
| Apple 5.1.3 | No ads/marketing use of health data; no personal health info in iCloud → backup off by default, encrypted if on |
| Google Play Data safety | "Voice or sound recordings" and "Health info": on-device only = not collected; the E2E exemption covers collection, **not sharing** https://support.google.com/googleplay/android-developer/answer/10787469 |
| Google Play Health apps declaration | Required for all apps; declare wellness, no medical features https://support.google.com/googleplay/android-developer/answer/14738291 |
| Google Play FGS declaration | Microphone, with video of user starting recording (02) |
| Google Play new personal accounts | Closed test with ≥ 12 testers for 14 days before production *(verify current rule)*; organisation accounts are exempt |

## No medical claims

- FDA General Wellness guidance reissued 6 Jan 2026; two-part test unchanged (wellness use,
  low risk). https://www.fda.gov/media/90652/download
- "Track your snoring", "who snores more", "did side sleeping help" = wellness.
- "Detects / screens for sleep apnea", "breathing pauses", "oxygen" = medical device.
- EU MDR: intended purpose decides; software informing diagnosis = Rule 11, class IIa+.
  https://openregulatory.com/mdcg/mdcg-2019-11
- Keep the web rules: banned words list, "associated with", "approx.", disclaimer that names
  no condition (web D29). Add: **marketing, store listing and ads go through the same word
  check** (CI test over store metadata files).

## Security

- SQLite file and clips in the app sandbox with OS file protection (iOS
  `completeUntilFirstUserAuthentication`, so recording works while locked; Android
  credential-encrypted storage).
- Relay: X25519 key agreement at pairing; XChaCha20-Poly1305 per blob; keys in
  Keychain / Android Keystore; no plaintext logs server-side.
- Crash reports: no audio, no event content; opt-in in the EU.
- Export files are plaintext by design; warn when exporting.

## Data subject rights (if sync/backup ever ships)

- Each person is a data subject: partner can request deletion of data about them even if
  stored by the user's account → design rows with `person_id` so per-person deletion works.
- DPA with the hosting provider; EU region for EU users.
