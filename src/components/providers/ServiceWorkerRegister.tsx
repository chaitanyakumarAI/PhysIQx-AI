"use client";

import { useEffect } from "react";
import { startCrashListeners } from "@/lib/errorReporting";
import { startBackgroundPull } from "@/lib/sync/pullClient";
import { startBackgroundSync } from "@/lib/sync/syncClient";

/**
 * Registers the PWA Service Worker (/sw.js) in production or offline-capable
 * browser environments, and initializes the background offline sync queue listener.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    // 1. Deliver queued cloud writes now, on reconnect, and periodically —
    //    and, when signed in, restore what other devices recorded.
    const cleanupSync = startBackgroundSync();
    const cleanupPull = startBackgroundPull();
    // Beta crash log: uncaught errors no error screen sees.
    const cleanupCrashes = startCrashListeners();

    // 2. Register Service Worker in production
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          reg.onupdatefound = () => {
            const installing = reg.installing;
            if (installing) {
              installing.onstatechange = () => {
                if (installing.state === "installed" && navigator.serviceWorker.controller) {
                  // Update available in background
                }
              };
            }
          };
        })
        .catch((err) => {
          console.warn("[SW] Registration failed:", err);
        });
    }

    return () => {
      cleanupSync();
      cleanupPull();
      cleanupCrashes();
    };
  }, []);

  return null;
}
