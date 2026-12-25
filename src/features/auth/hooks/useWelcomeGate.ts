"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { hasChosenGuest } from "../guestChoice";

/**
 * A first launch with no account and no earlier choice to stay a guest goes
 * to the login screen. Returns true once the screen may render (the session
 * check is local: no network, so it works offline too).
 */
export function useWelcomeGate(): boolean {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (hasChosenGuest()) {
      setReady(true);
      return;
    }
    let active = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) setReady(true);
        else router.replace("/login");
      })
      .catch(() => {
        if (active) setReady(true); // auth unavailable: let them in as a guest
      });
    return () => {
      active = false;
    };
  }, [router]);

  return ready;
}
