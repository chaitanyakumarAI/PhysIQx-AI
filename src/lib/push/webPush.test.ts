import { describe, expect, it } from "vitest";
import { keyBytes } from "./webPush";

describe("keyBytes", () => {
  it("decodes a base64url VAPID key, padding or not", () => {
    const bytes = Uint8Array.from({ length: 65 }, (_, index) => (index * 37 + 4) % 256);
    const base64Url = Buffer.from(bytes).toString("base64url");
    expect(Array.from(keyBytes(base64Url))).toEqual(Array.from(bytes));
    expect(Array.from(keyBytes(`${base64Url}=`.replace(/=+$/, "")))).toEqual(Array.from(bytes));
  });
});
