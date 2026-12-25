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
