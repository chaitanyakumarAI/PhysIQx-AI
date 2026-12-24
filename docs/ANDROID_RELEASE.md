# PhysIQx on Android (Google Play)

*Written 2026-12-24. The Android app is a Trusted Web Activity (TWA): a thin
Play Store wrapper that opens https://phys-iq-x-ai.vercel.app full screen in
Chrome. Every web deploy updates the Android app too; a new Play upload is
only needed to change the wrapper itself (name, icon, colours).*

## Done in code

- **Manifest** (`public/manifest.json`): id, scope, portrait, categories,
  `any` + `maskable` icons, three launcher shortcuts (long-press the icon),
  six 1080×1920 screenshots for Chrome's install sheet.
- **Icons**: rebuilt from the same artwork without the white corners the old
  files had; a full-bleed maskable version for Android launchers.
- **Digital Asset Links** (`/.well-known/assetlinks.json`): served from the
  `ANDROID_PACKAGE_NAME` and `ANDROID_CERT_SHA256` env vars
  (`src/lib/android/assetLinks.ts`). Empty (`[]`) until the fingerprint is set.
- **App feel**: no pull-to-refresh reload and no blue tap flash; long-press
  on a button doesn't select its text.
- **Honesty pass** (Play's deceptive-behaviour policy): the sample crowd
  (2,842 athletes, Top 8%, the fixture leaderboard, cheer wall, seeded
  notifications) shows only in sample-data mode. Real athletes see their own
  week on Volume King and an empty bell until something happens.
- **Privacy policy** updated for friends and Google sign-in (24 Dec 2026).
- **TWA config** `android/twa-manifest.json`, generated and validated with
  Bubblewrap 1.28: package `com.physiqx.app`, launcher name "PhysIQx",
  colours `#0A0D0B`, portrait, notifications off.
- **Store assets** in `android/store/`: 512 px icon, 1024×500 feature
  graphic, six phone screenshots.

## Your steps

### 1. Google Play developer account
play.google.com/console → sign up (one-time USD 25, ID verification). A new
**personal** account must run a **closed test with at least 12 testers for
14 days in a row** before it can publish to production, so start that early.

### 2. Build the app bundle (pick one)

**A. PWABuilder (no Android tools needed, recommended)**
1. pwabuilder.com → enter `https://phys-iq-x-ai.vercel.app` → *Package for
   stores* → **Android** → *Options*.
2. Package ID `com.physiqx.app`, App name `PhysIQx`, Launcher name `PhysIQx`,
   theme/background/nav colour `#0A0D0B`, display standalone, orientation
   portrait, notification delegation off, signing key **New**.
3. Download. Keep the zip's `signing.keystore` and `signing-key-info.txt`
   somewhere safe and private (a password manager): **losing them means you
   can't ship updates under the same listing.** Never commit them.
4. Upload the `.aab` file to Play (step 4).

**B. Bubblewrap (command line)**
```powershell
npm install -g @bubblewrap/cli
```
```powershell
cd "E:\physQIx AI\android"; bubblewrap init --manifest https://phys-iq-x-ai.vercel.app/manifest.json
```
Let it install the JDK and Android SDK it asks for. Answer with the values in
`twa-manifest.json` (package `com.physiqx.app`, key alias `physiqx`, create a
new key and choose its passwords yourself). Then:
```powershell
cd "E:\physQIx AI\android"; bubblewrap build
```
Upload `app-release-bundle.aab`. `android.keystore` and `app/` build output are
git-ignored; back up the keystore and its passwords.

### 3. Link the app and the site (removes the address bar)
1. Get the SHA-256 fingerprints: PWABuilder's `assetlinks.json` / Bubblewrap's
   `bubblewrap fingerprint list`, **and** after the first upload, Play Console
   → *Test and release → App integrity → App signing* (Play re-signs the app
   with its own key; both fingerprints are needed).
2. Vercel → project → *Settings → Environment Variables* (Production):
   - `ANDROID_CERT_SHA256` = the fingerprints, comma separated
   - `ANDROID_PACKAGE_NAME` = `com.physiqx.app` (optional, that's the default)
3. Redeploy, then check
   https://phys-iq-x-ai.vercel.app/.well-known/assetlinks.json shows them.
   If the app still shows a URL bar, the fingerprint doesn't match.

### 4. Play Console: create the app
- App name **PhysIQx: Workout Tracker** (see the naming note below), default
  language English, App, Free.
- **Store listing**: text below; graphics from `android/store/` (icon
  `play-icon-512.png`, feature graphic, the six screenshots).
- **Category** Health & Fitness. Contact email `physiqx.admin@gmail.com`.
- **Privacy policy** https://phys-iq-x-ai.vercel.app/privacy
- **App access**: all features work without an account (guest mode);
  friends need two accounts. No login needed for review.
- **Ads**: no. **Target audience**: 18+ (the policy says not meant for
  children). **Content rating** questionnaire: no violence, gambling, user
  chat or location sharing (friends see only summaries, no free text).
- **Health apps declaration**: fitness / activity tracking; not a medical
  device; no Health Connect access.
- **Account deletion**: in-app at Settings › Privacy › Delete account; web
  URL https://phys-iq-x-ai.vercel.app/privacy ("Your choices and rights" →
  email request).
- **Data safety**: answers below.
- Upload the `.aab` to **Testing → Closed testing**, add your testers' Gmail
  addresses, and run it 14 days.

### 5. Google sign-in for testers
The OAuth consent screen is still in *Testing*: only listed test users can
use **Continue with Google**. Add your testers there, or publish the consent
screen (Google Cloud → APIs & Services → OAuth consent screen → *Publish*).
Email sign-up works for everyone either way.

## Naming note
"AI" in the listing title would describe a feature the app doesn't have
(scores and plans are rule-based), which Play's metadata policy and our own
rule both avoid. The launcher label is "PhysIQx"; the store title suggestion
is **PhysIQx: Workout Tracker**. The web app name stays as is.

## Store listing text

**Short description (80 max)**
> Log lifts and cardio, follow your split and level up your PhysIQ Score.

**Full description**
> PhysIQx turns every set you log into progress you can see.
>
> • Log workouts fast: sets, weights, reps and effort, with rest timers and last time's numbers beside each exercise.
> • Race your last session: beat last week's total and your best set, live as you train.
> • Plans that fit you: pick a split or build your own; days adjust to how many you train.
> • Cardio too: runs, rides, swims and walks, typed in or imported from GPX/TCX files (only the totals are kept, never your route).
> • Your PhysIQ Score: strength, consistency and cardio in one number, with strength standards for your bodyweight.
> • Level up: XP, badges, weekly quests, monthly stamps and Iron 12, a 12-week consistency challenge.
> • Train with friends: add your training partner with an invite link, see each other's week, cheer milestones and share workouts.
> • Works offline. Your log lives on your phone; an account backs it up and syncs it.
>
> No ads, no tracking, nothing sold. Scores and plans are general fitness information, not medical advice.

## Data safety answers
| Data | Collected | Why | Optional |
|---|---|---|---|
| Name, email address | Yes (with an account) | Account management | Yes: guest mode needs none |
| User IDs (account ID) | Yes | Account management, crash reports | With an account |
| Health info (height, weight, body build, birth year, gender) | Yes | App functionality | Yes |
| Fitness info (workouts, cardio, heart rate) | Yes | App functionality | Core, with an account |
| Photos (progress photos) | Yes, only if backup is on | App functionality | Yes |
| Crash logs, diagnostics | Yes | Analytics (fixing bugs) | No |
| Location, contacts, messages, device IDs | No | | |

- Shared with third parties: **No** (Supabase and Vercel are processors; what
  friends see is shared at the user's own choice).
- Encrypted in transit: **Yes**. Users can request deletion: **Yes**.
