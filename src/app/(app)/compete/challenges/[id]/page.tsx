import type { Metadata } from "next";

import { ChallengeDetailContent } from "./ChallengeDetailContent";

export const metadata: Metadata = {
  title: "Challenge Details",
  description: "Your weekly challenge: the target, your week so far and how it counts.",
};

// One weekly challenge for now (Volume King); any id shows it, so old links keep working.
export default function ChallengeDetailPage() {
  return <ChallengeDetailContent />;
}
