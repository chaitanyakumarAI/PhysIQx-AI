import { describe, expect, it, vi } from "vitest";
import {
  buildCrashReport,
  createErrorReporter,
  MAX_REPORTS_PER_PAGE,
  type CrashReport,
} from "./errorReporting";

describe("buildCrashReport", () => {
  it("captures name, message, stack, digest and context", () => {
    const error = Object.assign(new TypeError("x is undefined"), { digest: "abc123" });
    const report = buildCrashReport(error, {
      source: "boundary:home",
      path: "/home",
      userAgent: "UA",
      release: "eed1f21",
    });
    expect(report).toMatchObject({
      message: "TypeError: x is undefined",
      source: "boundary:home",
      path: "/home",
      digest: "abc123",
      user_agent: "UA",
      release: "eed1f21",
    });
    expect(report.stack).toContain("x is undefined");
  });

  it("drops query strings from the path (auth links carry tokens)", () => {
    const report = buildCrashReport(new Error("boom"), {
      source: "window.error",
      path: "/auth/callback?code=secret",
    });
    expect(report.path).toBe("/auth/callback");
  });

  it("accepts thrown strings and unknown values", () => {
    expect(buildCrashReport("plain", { source: "s" }).message).toBe("plain");
    expect(buildCrashReport(undefined, { source: "s" }).message).toBe("Unknown error");
  });

  it("clips every field to the table's limits", () => {
    const error = new Error("m".repeat(5000));
    error.stack = "s".repeat(10_000);
    const report = buildCrashReport(error, { source: "x".repeat(200), path: `/${"p".repeat(500)}` });
    expect(report.message.length).toBe(1000);
    expect(report.stack!.length).toBe(4000);
    expect(report.source.length).toBe(60);
    expect(report.path!.length).toBe(300);
  });
});

describe("createErrorReporter", () => {
  it("sends each distinct crash once", () => {
    const send = vi.fn<(report: CrashReport) => Promise<void>>().mockResolvedValue();
    const report = createErrorReporter(send);
    report(new Error("a"), { source: "boundary:home" });
    report(new Error("a"), { source: "boundary:home" });
    report(new Error("a"), { source: "boundary:train" });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("stops after the per-page cap", () => {
    const send = vi.fn<(report: CrashReport) => Promise<void>>().mockResolvedValue();
    const report = createErrorReporter(send);
    for (let index = 0; index < MAX_REPORTS_PER_PAGE + 5; index++) {
      report(new Error(`e${index}`), { source: "loop" });
    }
    expect(send).toHaveBeenCalledTimes(MAX_REPORTS_PER_PAGE);
  });

  it("never throws when sending fails", async () => {
    const send = vi.fn<(report: CrashReport) => Promise<void>>().mockRejectedValue(new Error("offline"));
    const report = createErrorReporter(send);
    expect(() => report(new Error("a"), { source: "s" })).not.toThrow();
    await Promise.resolve();
  });
});
