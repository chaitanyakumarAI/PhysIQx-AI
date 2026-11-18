"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageContainer } from "@/components/layout/PageContainer";

export default function HomeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:home");
  }, [error]);

  return (
    <PageContainer>
      <ErrorState
        title="Couldn't load your home screen"
        description="Something went wrong pulling your score and today's plan."
        onRetry={reset}
      />
    </PageContainer>
  );
}
