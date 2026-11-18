import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      intro={
        <p>
          By using PhysIQx you agree to these terms. They&apos;re short because the beta is free and
          invite-only.
        </p>
      }
      sections={[
        {
          heading: "It's a beta",
          body: (
            <p>
              PhysIQx is free, unfinished and provided as-is. Features may change or break, and we may
              pause or end the beta. Data is not backed up during the beta — export it from Settings if
              you want your own copy.
            </p>
          ),
        },
        {
          heading: "Not medical advice",
          body: (
            <p>
              Plans, scores, training-load and recovery estimates are general fitness information
              calculated from what you log. They are not medical advice. Check with a doctor before
              starting a new training programme, especially with an injury or health condition, and
              stop if something hurts.
            </p>
          ),
        },
        {
          heading: "Your account",
          body: (
            <ul>
              <li>Keep your password to yourself; you&apos;re responsible for activity on your account.</li>
              <li>
                If you&apos;re under 18, use PhysIQx only with a parent&apos;s or guardian&apos;s
                permission.
              </li>
              <li>Don&apos;t misuse the app: no attacking, scraping or overloading it.</li>
              <li>
                You can delete your account at any time in Settings › Privacy. We may close accounts
                that break these terms.
              </li>
            </ul>
          ),
        },
        {
          heading: "Your content",
          body: (
            <p>
              What you log and upload stays yours. You let us store and process it only to run the app
              for you, as the{" "}
              <Link href="/privacy" className="font-semibold text-brand hover:underline">
                privacy policy
              </Link>{" "}
              describes.
            </p>
          ),
        },
        {
          heading: "Liability",
          body: (
            <p>
              To the extent the law allows, PhysIQx isn&apos;t liable for injury from exercise, lost data,
              or other loss arising from using the beta. Nothing here limits rights you have under law
              that can&apos;t be excluded.
            </p>
          ),
        },
        {
          heading: "Changes and contact",
          body: (
            <p>
              We may update these terms; the date at the top shows when. Questions or complaints:{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand hover:underline">
                {CONTACT_EMAIL}
              </a>
              . These terms are governed by the laws of India.
            </p>
          ),
        },
      ]}
    />
  );
}
