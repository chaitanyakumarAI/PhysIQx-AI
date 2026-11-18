"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import "../styles/globals.css";

/**
 * Last-resort screen when the root layout itself fails (every other crash
 * has a per-section error screen). It replaces the whole document, so it
 * brings its own <html> and keeps to plain markup.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, "boundary:root");
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <main className="flex max-w-sm flex-col items-center gap-4 text-center">
          <h1 className="text-2xl font-bold">Something went wrong</h1>
          <p className="text-sm text-foreground-secondary">
            PhysIQx hit an unexpected error. Your training is saved on this device — try again,
            or reopen the app.
          </p>
          <button
            type="button"
            onClick={reset}
            className="min-h-11 rounded-full bg-brand px-6 text-sm font-semibold text-background"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
