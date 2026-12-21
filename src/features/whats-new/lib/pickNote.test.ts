import { describe, expect, it } from "vitest";
import type { WhatsNewNote } from "../notes";
import { pickWhatsNewNote } from "./pickNote";

const note = (id: string, publishedAt: string): WhatsNewNote => ({ id, publishedAt, title: id, lines: [] });
const notes = [note("old", "2026-12-01T00:00:00Z"), note("new", "2026-12-20T00:00:00Z")];
const now = new Date("2026-12-21T00:00:00Z");

describe("pickWhatsNewNote", () => {
  it("shows the newest note to someone who onboarded before it", () => {
    expect(pickWhatsNewNote(notes, { onboardedAt: "2026-11-01T00:00:00Z", dismissed: new Set(), now })?.id).toBe("new");
  });
  it("falls back to an older note once the newest is dismissed", () => {
    expect(pickWhatsNewNote(notes, { onboardedAt: "2026-11-01T00:00:00Z", dismissed: new Set(["new"]), now })?.id).toBe("old");
  });
  it("never shows a change to someone who joined after it", () => {
    expect(pickWhatsNewNote(notes, { onboardedAt: "2026-12-20T10:00:00Z", dismissed: new Set(), now })).toBeNull();
  });
  it("hides notes for athletes who haven't onboarded", () => {
    expect(pickWhatsNewNote(notes, { onboardedAt: null, dismissed: new Set(), now })).toBeNull();
  });
  it("skips scheduled and stale notes", () => {
    const later = [note("future", "2026-12-25T00:00:00Z"), note("stale", "2026-10-01T00:00:00Z")];
    expect(pickWhatsNewNote(later, { onboardedAt: "2026-09-01T00:00:00Z", dismissed: new Set(), now })).toBeNull();
  });
});
