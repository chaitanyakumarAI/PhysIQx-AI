"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageContainer } from "@/components/layout/PageContainer";

export default function TrainError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:train");
  }, [error]);

  return (
    <PageContainer>
      <ErrorState
        title="Couldn't load Train"
        description="Something went wrong pulling today's workout and your exercise library."
        onRetry={reset}
      />
    </PageContainer>
  );
}
