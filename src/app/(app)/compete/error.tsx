"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageContainer } from "@/components/layout/PageContainer";

export default function CompeteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:compete");
  }, [error]);

  return (
    <PageContainer>
      <ErrorState
        title="Couldn't load Compete"
        description="Something went wrong pulling the leaderboard and challenge."
        onRetry={reset}
      />
    </PageContainer>
  );
}
