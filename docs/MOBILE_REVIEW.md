# Mobile review: Android app (25 December 2026)

The owner installed the sideloaded Android app (Trusted Web Activity) on their
phone and reported what felt wrong. These notes cover what they saw, what we
checked, the plan, and its status. The screens were checked at 360 and 393 px
wide, at 100% and 115% text size, because many Android phones run with larger
system text.

## Reported by the owner

| # | What they saw | Cause | Plan |
|---|---|---|---|
| 1 | The app opened straight into data ("mock data") instead of a login screen | A fresh install opens on Home's first-run screen. On this phone the app also picked up the data the owner's Chrome already held for the site: the app shares Chrome's storage, so the name, badges and sign-in came along. | A first launch with no account, and no earlier choice to stay a guest, goes to the login screen. "Continue as guest" is remembered on the device. |
| 2 | The login screen looks plain next to the desktop version | On phones the brand panel is hidden; only the form card shows | A phone version of the brand panel: glow, logo, headline and feature list above the form. The form sits on the background instead of in a boxed card. |
| 3 | On Profile the name runs out of its box | The name is 24 px, won't wrap, and sits beside a large avatar | Smaller name on phones, wrapping allowed, smaller avatar on narrow screens |
| 4 | Insights looks cluttered | Stat labels wrap at larger text sizes; boxes inside boxes; the Coach cards repeat the Home prompt | Remove the "What the data says" Coach section for now; keep stat labels on one line and stat boxes the same height |
| 5 | Profile has too many options | Twelve setting rows are listed on Profile itself | One **Settings** row on Profile opens a new Settings page with the rows grouped (Body, Training, App, Account). Sub-pages go back to where you came from. |
| 6 | "Continue with Google" says "to continue to uwslzbfqwfqnawchtnkc.supabase.co" | The redirect sign-in goes through Supabase's own domain | Use Google's own sign-in button (Google Identity Services) and pass the result to Supabase (`signInWithIdToken`). Google then names our site, not Supabase. It's switched on by `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; without that variable the current redirect sign-in stays. Owner steps are below. |
| 7 | The APK is under 5 MB, which looks suspicious | Expected: the APK is a thin Chrome shell that opens the live site, so the quality is the website's. A bigger APK wouldn't look or run any better. | Nothing to change. Offline use comes from the service worker cache, not the APK. |

## Found in our own check

- Stat chips: at 115% text size "Upper/Lower" touches the chip edges and "TOTAL XP" wraps, which makes the chips uneven heights.
- `/profile/settings` was a 404 (only its sub-pages existed). It is now the Settings page.
- On a narrow phone with large text, the Training load badge squeezed its title onto two lines. The badge now drops below the title instead.
- Offline: a new device with no connection would be sent to a login page that wasn't cached. The service worker (v8) now pre-caches `/login` and `/profile/settings`.

## How it was checked

Playwright on a production build, phone viewport (360, 393 and 412 px; 100% and 115% text):
fresh launch → login; Continue as guest → setup, remembered after reload; Profile gear → Settings →
Avatar → Back → Settings → Back → Profile; offline cold start of a new device → cached login with
guest mode. With the Google button switched on it rendered, and the security headers allowed it
(`/login` sends `Cross-Origin-Opener-Policy: same-origin-allow-popups` for Google's popup). Unit
tests 410/410, type check clean, lint 0 errors.

## Owner steps for the Google sign-in name (item 6)

1. **Google Cloud Console** → APIs & Services → Credentials → the OAuth client used by Supabase
   (`566876403302-nmol…apps.googleusercontent.com`) → **Authorized JavaScript origins**: add
   `https://phys-iq-x-ai.vercel.app` and `http://localhost:3000`. Save.
2. **Google Auth Platform → Branding**: app name `PhysIQx`, and the logo (`android/store/play-icon-512.png`).
3. **Vercel** → Settings → Environment Variables → add `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (Config) with the full
   client ID, Production. Redeploy with *Use existing Build Cache* unticked (`NEXT_PUBLIC_*` values are
   built into the app).

Do step 1 before step 3: with the variable set but the site missing from the origins, Google's button
shows and then refuses to sign in.

## Status

- [x] 1 First launch goes to login
- [x] 2 Phone login screen
- [x] 3 Profile name fits
- [x] 4 Insights tidy, Coach section removed
- [x] 5 Settings page
- [x] 6 Google sign-in button (waiting on the owner steps above)
- [x] 7 APK size explained

---

# Round 2 (31 December 2026)

The owner sent five phone screenshots after the first round went live.

## Reported by the owner

| # | What they saw | Cause | Plan |
|---|---|---|---|
| 1 | Insights still looks messy (Training load, Strength standards) | **Training load** said "Building your baseline — 28 of 28 days logged" above three zeros: it counts days since the first workout, not days logged, so after a five-week break it claims a finished baseline with nothing in it. "Days in a row" wrapped. **Strength standards** repeated its section label, cut "Bench Press" to "Bench Pr…" to fit the ratio, left large holes in unlogged tiles, and gave an "Overall" tier from one lift. | Honest copy for a break ("No lifting logged in the last five weeks"), no row of zeros when there's nothing to compare, "In a row: 0 days". Strength tiles all get the same three rows (name, number, tier); the ratio moves under the number; unlogged lifts are dashed placeholders; "Overall" says how many lifts it comes from. |
| 2 | The app zooms | The viewport allowed pinch zoom | `maximum-scale=1, user-scalable=no`, plus `touch-action: manipulation` for double-tap zoom. Live since `3eb0200`. |
| 3 | Quests, monthly stamp and Iron 12 on Home look cheap | Plain text rows with thin bars, a truncated stamp title, a text-only Iron 12 invite | Redesign (needs approval, see the plan). |
| 4 | "Also today" looks cheap | Coach tips render as a plain list | Redesign with Home's new card style (needs approval). Logic bugs found there are fixed now: "6 sessions left, 4 days to go… on target" promised the impossible, and the quests card said "3 days left" on the same day the tip said "4 days to go". |
| 5 | Notifications need a better design and better logic | **Nothing ever adds a notification for a real athlete.** The rules in `lib/notifications.ts` are never called and the store's `addNotification` has no callers, so the bell is always "all caught up". Only sample-data mode shows four fixed examples, which also make physiology claims ("Systemic recovery is green"). Dismiss only shows on mouse hover, so phones can't dismiss. | New inbox built from what actually happened, offline, from the local data (plan below), and a redesigned sheet. |

Also fixed after round 1: Google's sign-in button followed the visitor's network language (Dutch over a VPN) and sat in a white box on the dark page (`3e869e4`).

## Plan

**A. Fixes (done, waiting to be pushed):** items 1 and 4's logic, as in the table.

**B. Pilot (for approval):** the quests card on Home in the new style. Each quest gets its own icon tile and progress, done quests turn green with their XP, the full stamp name shows, and the XP at stake is visible. Once approved, the same style goes to:

**C. Iron 12 and "Also today":** the Iron 12 invite shows the 12-week grid it promises instead of a paragraph. Tips become compact cards with a label ("Progression", "Weekly goal") and one clear action.

**D. Notifications:**

- *Logic.* Build the inbox from events in the athlete's own data, each with a stable id and the time it happened, so read and dismissed stay put:
  - Training: a workout in progress, today's planned workout still open in the evening (training days only), and weekly-goal pacing (once a week, not daily).
  - Progress: new personal records, quests and clean sweeps, stamps, Iron 12 weeks banked, and streak milestones.
  - Social: friend requests, cheers, and friends' Iron 12 news (from the friends inbox).
  - Housekeeping: keep 30 days. The existing Settings switches control each group; drop the switch that controls nothing ("AI coach"). Sample-data mode uses the same rules on the sample athlete, with no fixed messages.
- *Design.* A taller sheet with a grab handle and items grouped Today / This week / Earlier. Each row is fully tappable, with a tinted icon, a title, one line of text and the time. Dismiss is visible on touch. The tabs become All, Progress, Social, and only appear when there's something to filter. The empty state says what will appear.
- *Not in this round:* phone push notifications outside the app (they need a push service; ask first).

## Status (round 2)

- [x] 1 Insights: Training load and Strength standards
- [x] 2 No zoom (live)
- [x] 3 Quests and stamp (pilot, approved), Iron 12 (numbered 12-week grid; this week as a bar)
- [x] 4 "Also today": tips get a topic label ("Progression", "Weekly goal") instead of "Coach", an icon tile and their action
- [x] 5 Notifications: inbox derived from the athlete's own data (`lib/notifications.ts`) plus friends' cheers, nudges and shares (`features/notifications`); same-day quests merge into one item; a weekly goal that's also an Iron 12 week shows once; events from before a device's first look count as read. New sheet: grab handle, Now / Today / Yesterday / This week / Earlier, whole-row links, visible dismiss. Settings switches now match what the inbox does.

Checked on a production build at 360 and 393 px with a test athlete like the owner's (one bench session five weeks ago, 6 days a week) and one with a trained week, an Iron 12 run and records. Tests 418/418, type check clean, lint 0 errors.
