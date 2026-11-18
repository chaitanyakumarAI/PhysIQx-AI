"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageContainer } from "@/components/layout/PageContainer";

export default function SessionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:session");
  }, [error]);

  return (
    <PageContainer withBottomNav={false}>
      <ErrorState
        title="Couldn't load your session"
        description="Something went wrong setting up your workout."
        onRetry={reset}
      />
    </PageContainer>
  );
}
