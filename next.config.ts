import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy. The app talks only to itself and Supabase (auth,
 * database, storage, realtime), plus Google's sign-in button
 * (accounts.google.com/gsi); media are blob: object URLs from IndexedDB.
 * 'unsafe-inline' scripts: the App Router streams its payload in inline
 * scripts, and a nonce would force every page to render per request.
 * Dev adds what React Refresh and HMR need.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "frame-src https://accounts.google.com/gsi/",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://accounts.google.com/gsi/${isDev ? " ws:" : ""}`,
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // Browsers only honour this over HTTPS, so it's inert on localhost.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Sharing, clipboard and vibration stay allowed (workout share, haptics).
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const baseConfig: NextConfig = {
  poweredByHeader: false,
  // The invite link preview reads these from disk; public/ isn't in server bundles by default.
  outputFileTracingIncludes: {
    "/add/**/*": ["./public/friends/invite-og.png", "./public/brand/logo-mark.png"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Google's sign-in popup reports back to its opener; same-origin would cut it off.
      ...["/login", "/signup"].map((source) => ({
        source,
        headers: [{ key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }],
      })),
    ];
  },
};

export default withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false, // Write to file, don't auto-open browser
})(baseConfig);
