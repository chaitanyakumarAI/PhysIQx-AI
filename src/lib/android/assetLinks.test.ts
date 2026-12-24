import { describe, expect, it } from "vitest";
import { buildAssetLinks, normaliseFingerprint } from "./assetLinks";

const PRINT = "14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5";

describe("assetLinks", () => {
  it("is empty until a fingerprint is set", () => {
    expect(buildAssetLinks(undefined, undefined)).toEqual([]);
    expect(buildAssetLinks("com.physiqx.app", " , not-a-print")).toEqual([]);
  });

  it("normalises fingerprints and dedupes them", () => {
    expect(normaliseFingerprint(PRINT.toLowerCase().replace(/:/g, ""))).toBe(PRINT);
    const statement = buildAssetLinks("", `${PRINT}, ${PRINT.toLowerCase()}`)[0]!;
    expect(statement.target.package_name).toBe("com.physiqx.app");
    expect(statement.target.sha256_cert_fingerprints).toEqual([PRINT]);
    expect(statement.relation).toEqual(["delegate_permission/common.handle_all_urls"]);
  });
});
