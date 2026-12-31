import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { StoreHydrator } from "@/components/providers/StoreHydrator";
import { ServiceWorkerRegister } from "@/components/providers/ServiceWorkerRegister";
import { LaunchIntro } from "@/features/launch-intro/components/LaunchIntro";
import { INTRO_BOOT } from "@/features/launch-intro/introGate";
import "../styles/globals.css";

// Fonts ship with the app (npm @fontsource-variable/*, OFL), not fetched
// from Google at build time — a failed download there failed a CI build.
const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

// The display face — fills the --font-display slot reserved since Foundation.
// Space Grotesk: technical, confident numerals that separate data moments
// (score, PRs, timers) from prose, which Inter alone couldn't do. The
// variable file (22 KB, latin) covers the semibold and bold the app uses.
const spaceGrotesk = localFont({
  src: "../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  weight: "300 700",
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PhysIQx AI",
    template: "%s · PhysIQx AI",
  },
  description: "Every rep feeds your PhysIQ Score.",
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png",      sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png",      sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: "/favicon.ico",
  },
  manifest: "/manifest.json",
  // Invite-only beta: keep it out of search results until the public launch.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0a0d0b",
  width: "device-width",
  initialScale: 1,
  // An app, not a page: no pinch or double-tap zoom. Text still follows the
  // phone's font-size setting, which the layouts are checked against.
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the intro boot script may add data-intro to
    // <html> before React hydrates.
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`} suppressHydrationWarning>
      <head>
        {/* First-launch intro: decides before the first paint (introGate.ts). */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
      </head>
      <body>
        <StoreHydrator />
        <ServiceWorkerRegister />
        <LaunchIntro />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
