import { createClient } from "@/lib/supabase/client";

/**
 * Beta crash reporting: error screens and uncaught errors land in the
 * Supabase `client_errors` table (migration 010), write-only from the app,
 * readable only in the dashboard. Free, no third-party service. Best effort
 * by design: a report that can't be sent (offline, not configured) is
 * dropped, never retried, and never throws into the app.
 */

export interface CrashReport {
  message: string;
  stack: string | null;
  source: string;
  path: string | null;
  digest: string | null;
  user_agent: string | null;
  release: string | null;
}

export interface CrashContext {
  /** Where it was caught, e.g. "boundary:home", "window.error". */
  source: string;
  path?: string | null;
  userAgent?: string | null;
  release?: string | null;
}

/** Column limits from migration 010 — over-long values would be rejected. */
const LIMITS = { message: 1000, stack: 4000, source: 60, path: 300, digest: 100, userAgent: 300, release: 64 };
/** A crash loop must not flood the table. */
export const MAX_REPORTS_PER_PAGE = 10;

const clip = (value: string | null | undefined, max: number): string | null =>
  value ? value.slice(0, max) : null;

export function buildCrashReport(error: unknown, context: CrashContext): CrashReport {
  const err = error instanceof Error ? error : null;
  const message = err?.message || (typeof error === "string" ? error : "Unknown error");
  return {
    message: clip(err ? `${err.name}: ${message}` : message, LIMITS.message)!,
    stack: clip(err?.stack, LIMITS.stack),
    source: clip(context.source, LIMITS.source)!,
    // The path only — query strings can carry tokens (auth callbacks).
    path: clip(context.path?.split("?")[0], LIMITS.path),
    digest: clip((error as { digest?: string } | null)?.digest, LIMITS.digest),
    user_agent: clip(context.userAgent, LIMITS.userAgent),
    release: clip(context.release, LIMITS.release),
  };
}

export type CrashSender = (report: CrashReport) => Promise<void>;

/** Dedupes identical reports and caps volume per page load. */
export function createErrorReporter(send: CrashSender) {
  const seen = new Set<string>();
  return (error: unknown, context: CrashContext): void => {
    const report = buildCrashReport(error, context);
    const key = `${report.source}|${report.message}`;
    if (seen.has(key) || seen.size >= MAX_REPORTS_PER_PAGE) return;
    seen.add(key);
    void send(report).catch(() => undefined);
  };
}

const enabled =
  process.env.NODE_ENV === "production" &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const release = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null;

const reporter = createErrorReporter(async (report) => {
  await createClient().from("client_errors").insert(report);
});

/** Report a crash from the browser (no-op in development or without Supabase). */
export function reportError(error: unknown, source: string): void {
  if (process.env.NODE_ENV !== "production") console.error(error);
  if (!enabled || typeof window === "undefined") return;
  reporter(error, {
    source,
    path: window.location.pathname,
    userAgent: navigator.userAgent,
    release,
  });
}

/** Catches what no error screen sees: uncaught errors and rejections. */
export function startCrashListeners(): () => void {
  if (typeof window === "undefined") return () => {};
  const onError = (event: ErrorEvent) => reportError(event.error ?? event.message, "window.error");
  const onRejection = (event: PromiseRejectionEvent) =>
    reportError(event.reason, "unhandledrejection");
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
