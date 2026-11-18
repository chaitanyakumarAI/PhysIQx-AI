import type { MetadataRoute } from "next";

/** Invite-only beta: no crawling until the public launch. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
