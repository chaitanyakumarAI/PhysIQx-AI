/**
 * Digital Asset Links for the Android app (a Trusted Web Activity). Google
 * checks this file to confirm the Play Store app and this site belong
 * together; once it matches, the app opens full screen with no address bar.
 *
 * The signing-key fingerprint only exists once the owner creates the key, so
 * it comes from the environment (see docs/ANDROID_RELEASE.md):
 *   ANDROID_PACKAGE_NAME       default "com.physiqx.app"
 *   ANDROID_CERT_SHA256        one or more SHA-256 fingerprints, comma separated
 *                              (the upload key and Play App Signing's key)
 */
export const DEFAULT_ANDROID_PACKAGE = "com.physiqx.app";

export interface AssetLinkStatement {
  relation: string[];
  target: { namespace: "android_app"; package_name: string; sha256_cert_fingerprints: string[] };
}

const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/** Normalises "aa:bb…" or "AABB…" into the colon-separated upper-case form Google expects. */
export function normaliseFingerprint(raw: string): string | null {
  const hex = raw.trim().toUpperCase().replace(/[^0-9A-F]/g, "");
  if (hex.length !== 64) return null;
  const pairs = hex.match(/.{2}/g)!.join(":");
  return FINGERPRINT.test(pairs) ? pairs : null;
}

export function buildAssetLinks(packageName: string | undefined, fingerprints: string | undefined): AssetLinkStatement[] {
  const prints = [...new Set((fingerprints ?? "").split(",").map(normaliseFingerprint).filter((p): p is string => p !== null))];
  if (prints.length === 0) return [];
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName?.trim() || DEFAULT_ANDROID_PACKAGE,
        sha256_cert_fingerprints: prints,
      },
    },
  ];
}
