# Matiks — teardown and what PhysIQx can take

*2026-12-21. From six screenshots the owner shared (Arena, Quests, Feed ×2,
Menu, Snac leaderboard) and the Play Store listing. These are notes, not a
plan: every item that changes the UI needs the owner's pick (UI freeze
2026-11-06).*

## 1. What Matiks is

A competitive brain-training app: live 1v1 duels in math, puzzles and memory,
with daily challenges, quests, a social feed and friends' leaderboards.
Think "chess.com for mental math". On Google Play it has **3.7★ from about
63k ratings**, and reviews mention the subscription and a busy UI.

Its core loop is **daily**: open the app, clear daily challenges and quests,
duel, then climb a rating. That works because a brain game costs no recovery.
**Lifting does cost recovery, and that is the main thing to keep in mind when
borrowing from it** (see §4).

## 2. Screen by screen

| Screen | What it does | Why it works | What's weak |
|---|---|---|---|
| **Snac leaderboard** (a friends group) | 4 friends ranked; your row highlighted; gold/silver/bronze rank chips; a **Nudge** button beside each friend; a sticky "Current rank: 1st place" pill | Small, known group = accountability without stranger comparison. Nudge is **one tap, no typing**: the cheapest possible social action | The white "You" row clashes with the dark UI; "Level A9" means nothing without context; you can nudge people who may already be done for the day |
| **Menu hub** | Profile card with a patterned banner and @handle; a bento grid of tiles (Insights with a rating chart, Vs Bots, Practice, Tips, Compete with a scrolling ticker, More) | Each tile **previews real data** (the Insights tile shows your rating line); the ticker shows a live event without opening anything | Six saturated colours fight each other; it's a modal over the app, so it is one more layer to learn |
| **Quests** | A **monthly themed event** ("Great Gingerman Gobble", collectible stamp, 10 days left, a 15-cell progress bar) on top of **today's quests**, each with progress and a **Play Now** button | Two time scales: today's quests feed a monthly collectible, so a missed day still counts toward something. The **segmented bar** makes "15 points" countable at a glance. Every quest links straight to the action | Hour countdowns on daily quests ("9 HR") create pressure |
| **Feed** | Auto-posted milestones ("75 Smart · Day 7 done!") with an **Explore 75 Smart** button; a single positive reaction (**Celebrate**); share; comments; view count; Follow; public "rooms" | The user posts nothing: finishing the day *is* the post. Each milestone advertises the program to friends. The only reaction is positive, so the feed can't turn negative | View counts and open comments add pressure and moderation work |
| **Brand post** | A festival greeting (Diwali) from the official account, with 22k celebrations | Cultural moments drive huge engagement with an Indian audience | Low information; fine occasionally |
| **Arena (home)** | Counters for coins, streak and XP; a **stories-style row** of events and programs ("Mind Snap Showdown starts in 04:02", "Brain Gym Jan 1", "75 Smart", "You"); daily challenges 0/7 with a timer; duel types with ratings; a dismissible **"We have shifted ABILITY from LOGIC to MATH"** notice; floating promos ("Reflect 2026", "100 SEC") | The story row is a compact, familiar way to show what's on now. **"75 Smart" is a named, time-boxed consistency program** with a public day count, which gives the user an identity to carry. The change notice tells users when rules change. "Reflect 2026" is a year-in-review | The floating promo stickers **cover the notice text**; three currencies on the top bar; a 0 streak shown front and centre is discouraging |

## 3. What PhysIQx already has (don't rebuild)

XP, levels and ranks; a 70-item collection; weekly quests (3 a week, an XP
sweep); a streak with personal best; the Compete tab with leaderboard rows,
a "You're climbing" card, an activity feed and a cheer wall (all on fixture
data for now); a workout share card; in-app notifications (streak risk,
reminders, a score recap); "Ready to progress" targets from the progression
engine.

So Matiks mostly confirms the direction. The new ideas are the **social
glue** (nudge, auto-posted milestones, named challenges) and a few
**presentation patterns**.

## 4. Translating to fitness: rules

1. **Weekly, not daily.** Rest days are part of the plan. Daily quests,
   duels and hour timers push people to train when they should recover.
   Keep goals weekly, or relative to the plan ("3 of 4 planned sessions"),
   and **count a planned rest day as a success**.
2. **Friends only, opt-in.** In our survey only 2 of 10 wanted to compare
   themselves with others, and comparison demotivates people who are behind.
   But "no partner" was a top dropout cause. So a small circle of real
   friends: yes. A global leaderboard or Elo: no.
3. **Rank by consistency, not load.** A beginner and an advanced lifter can
   compete on "% of planned sessions done", but not on kilograms.
4. **Honest data.** Matiks fills empty matches with bots. We must never show
   fake people as real; demo data stays labelled (the demo banner does this).
5. **One brand colour.** Take the structures (segmented bars, data-preview
   tiles, story row), not the rainbow palette or the floating stickers.

## 5. Recommendations, ranked

### A. Small and local-only (no backend; fits the closed beta)

| # | Idea | From | PhysIQx version | Effort |
|---|---|---|---|---|
| A1 | **"What changed" notice** | Arena's ABILITY banner | A dismissible card keyed by version ("XP now counts completed sets, not load"). Ten beta testers will meet changing rules; tell them in the app, not on WhatsApp | S |
| A2 | **Month in review** | "Reflect 2026" | "Your December": sessions, total volume, PRs, most-trained muscle, best streak, as one shareable card built from local logs (no AI, works offline). A full year needs a year of data, so start monthly. Could extend the existing `score_recap` | M |
| A3 | **Segmented progress for counts** | Quest points bar | Weekly sessions (●●●○) and quest steps as discrete cells instead of a smooth bar, for any goal under ~20 units | S (UI) |
| A4 | **A direct action on every quest** | "Play Now" | Each weekly quest gets a button to the exact place to do it (Start session, open the lift), if it doesn't already | S |

### B. Needs Supabase and accounts (pairs with the next open item: the live Supabase integration)

| # | Idea | From | PhysIQx version | Effort |
|---|---|---|---|---|
| B1 | **Training circle and Nudge** | Snac leaderboard | Up to ~8 friends by invite link, ranked by this week's plan adherence. **Nudge**: one tap, preset text, at most once a day per friend, only to friends who haven't trained today **and** have a session planned (never on their rest day). In-app first; web push later (iOS needs the PWA installed, iOS 16.4+). Reuses `LeaderboardRow`. **Answers the survey's top fixable dropout cause** | L |
| B2 | **Auto-posted milestones with Cheer** | Feed "Day 7 done" + Celebrate | PRs, streak marks and program weeks post themselves to the circle's "Live from your circle" feed; one reaction, **Cheer**. No comments or view counts in beta. A program milestone carries "Try PhysIQ Split", so friends find the programs | M |

### C. Later and seasonal

| # | Idea | From | PhysIQx version |
|---|---|---|---|
| C1 | **A named consistency challenge** | "75 Smart" | A branded, time-boxed challenge, e.g. 12 weeks counted in planned sessions, rest days included, with a day/week counter, shareable "Week 4 done" cards and a slot in a Home story row. Name to be chosen by the owner |
| C2 | **Monthly stamp from quest points** | Gingerman event | Weekly quest points add up to a limited monthly collectible in the collection; themes can follow Indian festivals (Diwali, Holi) and New Year. Already listed as "limited-edition badges" in GAMIFICATION_STUDY §4 |
| C3 | **Race your past self** | Vs Bots | "Ghost" targets from your own last session on the same day. It's the honest way to get a competitive feeling with no other users; the progression engine already computes the targets |
| C4 | **Tiles that preview real data** | Menu bento | Where a card links somewhere (e.g. Insights), show a tiny live preview, such as a score sparkline, instead of a static label |

### D. Don't copy

- **Daily quests with hour timers, daily duels.** These conflict with recovery (rule 1).
- **Global leaderboards, Elo ratings, strangers.** Survey and rule 2.
- **Coins or other currencies.** A currency needs things to spend it on and a
  balanced economy; XP already does the job.
- **Floating promo stickers over content, the multi-colour bento, the overlay menu.**
- **View counts, open comments** (pressure, moderation) at this stage.
- **Unlimited nudges.** A nudge with no limit is spam.
- **Paywall friction.** The 3.7★ reviews call out the subscription. If PhysIQx
  ever charges, the core loop stays free.

## 6. Suggested order and decisions needed

1. **A1 and A2 now**: local-only and useful to the beta testers. A2 could
   ship as "Your December" before the year ends.
2. **B1, then B2, together with the Supabase work**: friends, invites and
   RLS are needed anyway.
3. **C1 and C2 for a New Year or February launch.**

**Owner decisions:** which items to open (UI freeze); the name of a C1
challenge; whether nudges may speak in Kix's voice (mascots are currently
limited to the tour, celebrations and the intro).
