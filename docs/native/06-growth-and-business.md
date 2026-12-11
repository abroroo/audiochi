# 06 · Growth, business model and competitors

## Competitors (Dec 2026)

| App | Price (US, approx.) | Scale | Couples / attribution | Sharing | Notes |
|---|---|---|---|---|---|
| **Sleep Cycle** | ~$30–40/yr *(unconfirmed)* | ~768k paying subs (2025), falling | **"Who's Snoring?"**: label 5–10 snores, ML learns you vs partner, one phone, Premium. Partner linking of two phones over Wi-Fi | Not mentioned | The closest threat. https://www.sleepcycle.com/features/who-is-snoring/, [annual report 2025](https://storage.mfn.se/d5bebf48-cfa5-4ce7-bb55-f23b91e4ea38/sleep-cycle-annual-and-sustainability-report-2025.pdf) |
| **SnoreLab** | IAP $5.99–59.99; annual likely $39.99 | "170M nights", 56k iOS reviews, 4.7★ | None | In-app only | Market leader for snoring. https://www.snorelab.com/ |
| ShutEye | $59.99/yr or $9.99/mo | — | None | — | Snore + sleep talk. https://apps.apple.com/US/app/id1490078804 |
| Pillow | ~$39.99/yr | — | None | — | Recordings are Premium |
| SnoreGym | $9.99 once | small | None | — | Exercises, not logging |
| Samsung Health | Free (Galaxy Watch + phone) | Huge | None found | — | Phone mic records while watch tracks sleep |
| Apple Watch | Free | Huge | — | — | Apnea alerts from the accelerometer, not audio |
| Fitbit / Google | — | — | — | — | Snore & Noise Detect **removed** (May 2026) |
| Sleep as Android | *(not verified)* | — | — | — | — |

What nobody does well:
1. **Exact** attribution (two phones, or stereo on one phone).
2. **Shareable, funny clips** with partner consent.
3. **Couple as the unit**: shared scoreboard, one plan for two, invites.
4. Honest coverage and "not sure yet" instead of a made-up score.

Sleep Cycle having "Who's Snoring?" means **"who snored" alone is not a moat**. The edge is
exactness + the social layer + couple-first design, shipped fast. Fitbit leaving the space
leaves some users looking.

## Positioning

> "The snoring app for two. Find out who really snores, and share the evidence."

- Playful, couple-first, privacy-first. Not a sleep tracker, not a health app.
- Hero moment: the morning verdict + "Caught you" clip.

## Growth loops

```
 Night 1 (one phone) ──▶ Morning verdict "probably Sam" ──▶ "Get the exact answer"
        ▲                                                         │
        │                                               Invite Sam (link/QR)
        │                                                         ▼
 Sam's friends ◀── "Caught you" card (consented) ◀── Two-phone couple ──▶ Weekly scoreboard
                         shared to chats/social                          (habit, both phones)
```

| Loop | Trigger | K-factor lever |
|---|---|---|
| **Partner invite** (core) | Morning 1–3 with "not sure" or a dispute | Invite is free for the partner; couples plan covers both |
| **Share card** (top of funnel) | Funny clip in the morning | Card shows app name + "who snores in your bed?" link (App Clip / Instant App later) |
| **Scoreboard** (retention) | Sunday notification | Shared result on both phones; streaks for the quiet one |
| **Challenges** (later) | "Snore-free week" with a nasal strip / side sleeping | Tag effects from web plan, framed as a game, wellness only |

Metrics to watch: invite rate per active user, invite → paired %, shares per weekly active
couple, D7/D30 retention per couple vs single.

## Business model

| Tier | What | Price (test) |
|---|---|---|
| Free | Unlimited nights, morning verdict (signature method), 3 clips/night, 7 days history, share card with watermark | $0 |
| **Couples Plus** | Two-phone exact mode, full history + trends + tag effects, all clips, card without watermark (or custom), scoreboard history, export | **$29.99/yr or $4.99/mo, covers both paired phones** |
| Later: lifetime | One-time | ~$79 |

Why this shape:
- Free must deliver the magic (verdict + card) or the loop never starts.
- Paid = the exact answer and the history. Priced under SnoreLab/Sleep Cycle but for two.
- One purchase for two phones removes friction from the invite. Implementation: entitlement
  tied to the couple id; StoreKit Family Sharing does not cover cross-platform, so use a
  small server check (RevenueCat or own) at pairing time.
- 7-day free trial of Plus starts when the second phone pairs (the moment of highest intent).
- No ads, ever (Apple 5.1.3 bans health-data use for ads anyway; also brand).

Rough unit economics (to test, not a forecast): servers cost cents per couple per year
(relay only); store fees 15 % (small business programmes) → margin is high; the cost is
acquisition and model data.

## Launch plan

1. Beta: friends' couples (also the volunteer data source, 04).
2. Launch content: staged, consented "Caught you" cards (actors / friends) for TikTok,
   Instagram, Reddit r/snoring, couples subreddits.
3. PR angle: "the app that ends the 'I don't snore' argument". Privacy story: nothing leaves
   the phone.
4. App Store: category Lifestyle (not Health & Fitness/Medical) to match wellness framing;
   decide after review of competitors' categories.

## Open questions

1. Is $29.99/yr for two right? Test $19.99 / $29.99 / $39.99 in the beta paywall.
2. Free tier history: 7 days or 14?
3. Should the share card be free without watermark to maximise spread?
