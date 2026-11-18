"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageContainer } from "@/components/layout/PageContainer";

export default function ProfileError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:profile");
  }, [error]);

  return (
    <PageContainer>
      <ErrorState
        title="Couldn't load Profile"
        description="Something went wrong pulling your stats and achievements."
        onRetry={reset}
      />
    </PageContainer>
  );
}
