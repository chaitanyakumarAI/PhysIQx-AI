import { describe, expect, it } from "vitest";
import { iron12Headline } from "./iron12ShareImage";

describe("iron12Headline", () => {
  it("names the moment on the share card", () => {
    expect(iron12Headline({ kind: "week", week: 4 })).toBe("Week 4 done");
    expect(iron12Headline({ kind: "finish" })).toBe("Finished");
  });
});
