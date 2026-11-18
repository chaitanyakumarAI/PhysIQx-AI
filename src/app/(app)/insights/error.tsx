"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageContainer } from "@/components/layout/PageContainer";

export default function InsightsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:insights");
  }, [error]);

  return (
    <PageContainer>
      <ErrorState
        title="Couldn't load Insights"
        description="Something went wrong pulling your trends and records."
        onRetry={reset}
      />
    </PageContainer>
  );
}
