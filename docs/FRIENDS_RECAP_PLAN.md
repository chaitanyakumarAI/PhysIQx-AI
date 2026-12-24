# What's new, monthly recap, friends circle — build plan (2026-12-21)

Approved by the owner: items 1–3 of `docs/MATIKS_NOTES.md`, with "the best
logic for making friends" and **sharing your own plans with friends**.
Items 4 (milestone feed) and 5 (named challenge, monthly stamp, ghost race)
come later. Assets come from Gemini models (Nano Banana in Google Flow).

## 1. "What changed" notice

- **Notes** live in `src/features/whats-new/notes.ts`: an id, a publish
  time, a title, two or three short lines, and an optional link.
- **Shown on Home**, as one compact card above the header: the newest note
  this athlete hasn't dismissed. Demo mode never shows it.
- **Shown only to people who were here before the change**, meaning they
  finished onboarding before the note's publish time. A new user has nothing
  to relearn.
- **Dismissed per device**, stored in localStorage.

## 2. Monthly recap ("Your December")

- **Logic:** `lib/recap.ts` is pure and tested. It builds the recap from the
  local ledger (workouts and cardio), so it works offline and needs no AI.
- **Content:**
  - training days, sessions, sets, total volume and time;
  - the change against last month;
  - new records (PR engine);
  - most-trained muscle;
  - best week;
  - most-logged lift.
- **When it's offered:** a Home card from the 20th ("so far") through the
  7th of the next month (the full month). It needs at least one session in
  that month.
- **Page:** `/recap/[yyyy-mm]`.
- **Share:** a 1080×1350 image drawn on a canvas over a Gemini-made
  background. It goes through the share sheet with the file attached; where
  that isn't supported, the image downloads.

## 3. Friends circle

**Connecting (the "best logic"):**
- Every account has a **personal invite link** (`/add/ABCD2345`), also
  shown as a **code** (`ABCD-2345`) to type in person.
- Opening a link and tapping **Add** makes you friends at once, in both
  directions. Sharing the link is the inviter's consent; the tap is yours.
  No pending requests, no search, no strangers.
- **Guests** see who invited them and are asked to sign up or log in. The
  invite is kept on the device and finishes automatically once they're
  signed in.
- **Safety:**
  - Reset your link at any time; old links stop working.
  - Remove a friend at any time.
  - A circle holds at most 30 people.
  - Codes use 8 characters from a 32-letter alphabet, which is about
    10¹² combinations.
- **Link previews:** the invite page has an Open Graph image, so WhatsApp
  shows "Train with {name} on PhysIQx".

**The circle board (Compete, signed in):**
- **Ranking:** by this week's **plan adherence**: training days done ÷ the
  weekly target from onboarding. A beginner can beat an advanced lifter by
  showing up.
- **Each row:** a rank chip, the avatar, the name, a segmented week bar
  (●●●○), a "trained today" dot, and **Nudge**.
- **Other people's privacy:** friends see a name, an avatar preset, the
  weekly target, days trained this week, whether you trained today, and when
  you last trained. They never see weights, volume, body data or photos.
- **Honest data:** signed in, the fixture XP crew and the fixture activity
  feed are replaced by the real circle. Guests and demo mode keep the
  sample, with a sign-in card.

**Nudge:**
- One tap, at most once per 20 hours per friend, and at most 20 a day in
  total.
- Allowed only when the friend **hasn't trained today and still has days
  left this week**. A friend who has hit their week is never nudged on a
  rest day.
- **Delivery in v1 is in-app:** a card on Home and Compete reading "{name}
  nudged you · 2 sessions left this week", plus a start button. Web push
  comes later; it needs VAPID keys, and on iOS the PWA must be installed.

**Sharing plans:**
- From My plans, choose **Share with friends**, pick people, and send.
- They receive **a copy**, not a live link, so later edits can't break
  their copy.
- The receiver previews the days and exercises, then **Saves to my plans**
  (a new plan, not made active) or dismisses it.
- The plan is validated with `userPlanSchema` before sending and again on
  save. Limit: 40 deliveries a day, so one plan can go to a full circle of
  30.

**Data:**
- Migration `011_friends.sql`: tables `friend_invites`, `friendships`,
  `nudges` and `plan_shares`. Row-level security allows reading only your
  own rows; every write goes through `SECURITY DEFINER` RPCs that check
  `auth.uid()`.
- Week boundaries use the viewer's time zone (passed as an IANA name and
  validated).
- Days count as trained the same way the streak counts them: a workout, or
  cardio of 20 minutes or more.

**Offline:** the last circle is cached and shown with a note; buttons are
disabled while offline. The cache is removed on sign-out.

**Review fixes (migration `012_friends_fixes.sql`):**
- Days count exactly like the streak (a workout with a logged set, finished
  or ended early, or 20+ minutes of cardio; deleted cardio doesn't count).
- Each athlete's own time zone decides their "today" and week (remembered
  when they open their circle; the viewer's zone is the fallback).
- Privacy switches are enforced: "Share my training days with friends" off
  shows you as private (unranked, still nudgeable, nudge results never
  reveal training); "Let people add me with my link" off closes the link.
- Inbox capped at 20 nudges and 20 plans; limits hold under parallel calls.
- A shared plan saves as a copy that is never made active, and saving the
  same share twice replaces the copy.

**Art (Gemini, Nano Banana 3 in Flow, in place):**
`public/recap/recap-bg.webp` (`RECAP_BACKGROUND` in
`features/recap/lib/shareImage.ts`), `public/friends/circle-empty.webp`
(`CIRCLE_EMPTY_ART` in `features/friends/components/CircleSection.tsx`) and
`public/friends/invite-og.png` for the invite link preview. Each slot can be
set back to null (or the file removed) and the screens still work.

## Definition of done

- `tsc`, eslint, vitest and `npm run build` pass, with tests for the recap,
  the notes rules and the circle ranking.
- 011 is applied by the owner, the RLS checks pass, and two test accounts
  have connected, nudged and shared a plan in the preview.
- Everything is checked on a 375 px screen, with no console errors.

## Milestone feed and Cheer (item 4, shipped 2026-12-22)

- **Migration 013** adds `cheers` and `get_circle_feed`, `toggle_cheer`,
  `mark_cheers_seen`, and puts cheers in `get_friends_inbox`.
- **Posts are derived, not stored.** The server works them out from the
  workout ledger each time, so nobody can post a fake PR and there is no
  backfill. Kinds:
  - `pr`: beat an earlier best e1RM on a lift (Epley, reps capped at 10, the
    app's PR rule; a first log is a baseline). Lift names only, never weights.
  - `workouts`: the 1st, 5th, 10th, 25th, then every 50th workout.
  - `week`: the day an athlete reached their weekly target.
- Last 7 days, newest 30, from you and friends who share their training
  (the "Share my training with friends" switch now covers milestones too).
- **Cheer** is the only reaction, one per person per post, and it can be taken
  back. 200 cheers a day each. Nobody can cheer their own posts or a
  private friend's.
- You see who cheered: up to 3 names under your own posts, plus one
  "X and N others cheered you on" line in the inbox until you tap Nice.
- Checks: `supabase/tests/feed_check.sql` (behaviour) and section 7b of
  `rls_check.sql` (access). Both passed on the live project; nothing was left behind.
- Not in beta: comments, view counts, "Try this program" on program posts.

## Item 5: Iron 12, monthly stamp, ghost race (owner decisions 2026-12-22)

Built in this order, each shown to the owner before the next.

1. **Ghost race** (shipped first). Repeating a workout races your newest
   finished run of the same workout (same missionId): a bar under the
   timer fills toward last run's volume (or sets, for bodyweight days);
   "Last time" lines get a "Beaten" tick when a set tops last time's top
   set on estimated 1RM; the finish screen says "You beat last time by
   N kg" or "N kg short of last time. Still counts." Local only
   (`features/session/lib/ghostRace.ts`), switch "Race Last Time" in
   Preferences (on by default).
2. **Monthly stamp.** Each calendar month has a themed stamp, earned by
   completing **8 weekly quests** whose done date falls in that month.
   Derived from the ledger like quests; a missed month stays sealed.
   Art from Gemini as PNG: December and January first for approval.
3. **Iron 12** (the owner named it). Opt-in, 12 weeks from the Monday you
   join. A week counts when you hit your weekly training goal (same rule
   as the feed's full-week post). Finish by completing **10 of the 12
   weeks**. Home card, a shareable "Week N done" card, and feed posts
   for friends (needs migration 014).

### Stamp art (Gemini, Nano Banana 3 in Flow: 1:1, 2K, transparent)

December and January are in `public/stamps/12.webp` and `01.webp`. The
other ten use the same template with only the emblem line changed, so the
set matches. Cut out with the largest-blob script (it drops the
generator's corner sparkle), trimmed, 512 px WebP.

> Collectible monthly stamp badge for a dark premium fitness app, game-UI
> collectible render, perfectly centered, front-facing, filling about 85% of
> the square frame. Shape: a round medallion with a scalloped, perforated
> postage-stamp edge all the way around, made of brushed dark gunmetal with
> crisp bevels, a raised polished inner rim, and a bold embossed central
> emblem in glowing translucent enamel. Emblem: **[month emblem and
> colours]**. Theme: **[name]**. Soft studio lighting, sharp detail, clean
> silhouette. Transparent background, no shadow, no floor, no gradient. No
> text, no letters, no numbers, no watermark, no logo.

### Iron 12 as built (2026-12-24)

- Joining Monday–Wednesday starts this week; Thursday–Sunday starts next
  Monday. Only the runs (start Monday, day left) are stored, in
  `profiles.settings.iron12Runs`, synced with the profile; leaving before
  week 1 removes the run.
- States: upcoming, active, completed (10th week banked, +500 XP, Iron 12
  XP source), out (a 3rd week missed), ended, left. Engine:
  `lib/gamification/iron12.ts`. Home card with a 12-cell grid, an image share card (2026-12-24)
  of a banked week, a Challenges tile in the collection.
- Migration 014: feed posts "started Iron 12", "banked week N", "finished
  Iron 12" (cheerable); a banked Iron 12 week replaces the plain full-week
  post. Check: `supabase/tests/iron12_check.sql`.
- Badge art for the finisher's tile still to come (Gemini).
