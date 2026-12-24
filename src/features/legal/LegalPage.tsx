import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { iconSize } from "@/constants/icons";

/** Who to contact about data, the terms, or a grievance. */
export const CONTACT_EMAIL = "physiqx.admin@gmail.com";
export const LEGAL_UPDATED = "24 December 2026";

export interface LegalSection {
  heading: string;
  body: React.ReactNode;
}

/** Shared shell for the privacy policy and terms: readable, plain, public. */
export function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <PageContainer withBottomNav={false}>
      <div className="flex items-center gap-3 pt-6">
        <Link
          href="/home"
          aria-label="Back to PhysIQx"
          className="grid size-11 place-items-center rounded-full text-foreground-secondary transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
        >
          <ArrowLeft size={iconSize.sm} aria-hidden />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-bold">{title}</h1>
          <p className="text-xs text-foreground-secondary">Beta · last updated {LEGAL_UPDATED}</p>
        </div>
      </div>

      <div className="text-sm leading-relaxed text-foreground-secondary">{intro}</div>

      {sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-2">
          <h2 className="font-display text-base font-bold text-foreground">{section.heading}</h2>
          <div className="flex flex-col gap-2 text-sm leading-relaxed text-foreground-secondary [&_li]:ml-4 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
            {section.body}
          </div>
        </section>
      ))}

      <p className="pb-10 text-xs text-foreground-secondary">
        Questions: <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand hover:underline">{CONTACT_EMAIL}</a>
      </p>
    </PageContainer>
  );
}
