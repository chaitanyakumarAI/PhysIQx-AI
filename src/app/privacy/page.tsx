import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = { title: "Privacy policy" };

const mail = (
  <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand hover:underline">
    {CONTACT_EMAIL}
  </a>
);

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          PhysIQx is local-first: everything you log is stored on your device, and nothing leaves it
          unless you create an account. We don&apos;t sell your data, show ads, or use analytics or
          tracking tools.
        </p>
      }
      sections={[
        {
          heading: "Without an account",
          body: (
            <p>
              Your workouts, cardio, weigh-ins, plans, photos and settings stay in this browser&apos;s
              storage. We never receive them. Clearing your browser data, or Privacy › Erase my data,
              removes them.
            </p>
          ),
        },
        {
          heading: "With an account",
          body: (
            <>
              <p>When you sign up we store, so it can be restored on any device you sign in to:</p>
              <ul>
                <li>
                  Your email address and first name, and your password (stored hashed by our auth
                  provider). If you sign in with Google, we get your email address and name from Google
                  instead of a password.
                </li>
                <li>
                  What you enter about yourself: gender, birth year, height, current build, goal,
                  experience, training split and days per week.
                </li>
                <li>
                  Your training: workouts (exercises, sets, weights, reps, effort), cardio sessions
                  (type, time, duration, distance, heart rate, calories), weigh-ins, plans and XP.
                </li>
                <li>Your app settings and uploaded avatar.</li>
                <li>
                  Progress photos — only if you turn on <em>Back up progress photos</em> in Privacy.
                  They stay in a private storage folder only your account can read.
                </li>
              </ul>
              <p>
                Imported GPX/TCX files are read on your device. Only the totals (duration, distance,
                heart rate) are kept — never your GPS route.
              </p>
            </>
          ),
        },
        {
          heading: "What friends see",
          body: (
            <>
              <p>
                Friends are people you add with an invite link or code; nobody can find you by search.
                Each friend sees only:
              </p>
              <ul>
                <li>Your first name and avatar.</li>
                <li>
                  Your weekly goal and how many days you trained this week, unless you hide training
                  days in Privacy.
                </li>
                <li>
                  Milestones that post themselves: new personal records (the lift&apos;s name, not the
                  weight), workout counts, hitting your weekly goal, and Iron 12 weeks.
                </li>
                <li>Nudges and cheers you send them, and workout plans you choose to share with them.</li>
              </ul>
              <p>
                They never see your weights, body details, weigh-ins or photos. Remove a friend and
                they stop seeing any of it.
              </p>
            </>
          ),
        },
        {
          heading: "Crash reports",
          body: (
            <p>
              If the app hits an error, it sends a short report so we can fix it: the error message and
              code location, the page it happened on (without any link parameters), your browser and
              device type, the app version, and your account ID if you&apos;re signed in. Reports never
              include your workouts, photos or body details.
            </p>
          ),
        },
        {
          heading: "Who processes it",
          body: (
            <ul>
              <li>
                <strong className="text-foreground">Supabase</strong> — database, sign-in and photo
                storage, hosted in Seoul, South Korea.
              </li>
              <li>
                <strong className="text-foreground">Vercel</strong> — hosts the app; its servers see
                your IP address when you load it.
              </li>
              <li>
                <strong className="text-foreground">Google</strong> — sends sign-up and
                password-reset emails (Gmail), and handles <em>Continue with Google</em> if you use it.
              </li>
            </ul>
          ),
        },
        {
          heading: "Why we use it",
          body: (
            <p>
              Only to run the app for you: compute your PhysIQ Score, plans and insights, sync your
              devices, show your friends what&apos;s listed above, and fix bugs. Your score and insights
              are calculated by fixed rules, not by an AI model. Nothing is shared with anyone who
              isn&apos;t your friend, and nothing is sold or used for ads.
            </p>
          ),
        },
        {
          heading: "Your choices and rights",
          body: (
            <ul>
              <li>
                <strong className="text-foreground">See and take a copy</strong> — Settings › Export
                downloads your data.
              </li>
              <li>
                <strong className="text-foreground">Correct</strong> — edit your details in Profile.
              </li>
              <li>
                <strong className="text-foreground">Delete</strong> — Settings › Privacy › Delete
                account permanently removes your account, data and photos from our servers and this
                device straight away. During the beta there are no backups, so nothing lingers.
              </li>
              <li>
                <strong className="text-foreground">Withdraw consent or raise a concern</strong> —
                email {mail}. We reply within 30 days.
              </li>
            </ul>
          ),
        },
        {
          heading: "Keeping it safe",
          body: (
            <p>
              Data travels encrypted (HTTPS). Every account can read only its own rows and files,
              enforced by the database itself; friends get only the summaries above, through database
              functions that check you&apos;re friends first. Still, the beta runs on free hosting tiers with no
              backups — keep your own export if your history matters to you.
            </p>
          ),
        },
        {
          heading: "Children",
          body: (
            <p>
              PhysIQx is not meant for children. If you&apos;re under 18, use it only with a parent&apos;s
              or guardian&apos;s permission.
            </p>
          ),
        },
        {
          heading: "Changes",
          body: (
            <p>
              We&apos;ll update this page when what we collect changes and show the date at the top. Also
              see the{" "}
              <Link href="/terms" className="font-semibold text-brand hover:underline">
                terms
              </Link>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
