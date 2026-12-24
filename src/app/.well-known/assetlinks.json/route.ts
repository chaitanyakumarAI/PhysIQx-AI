import { buildAssetLinks } from "@/lib/android/assetLinks";

// Built once per deploy: set the env vars in Vercel, then redeploy.
export const dynamic = "force-static";

export function GET() {
  const statements = buildAssetLinks(process.env.ANDROID_PACKAGE_NAME, process.env.ANDROID_CERT_SHA256);
  return Response.json(statements, { headers: { "Cache-Control": "public, max-age=3600" } });
}
