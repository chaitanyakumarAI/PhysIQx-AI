"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { createNonce, GOOGLE_CLIENT_ID, loadGoogleIdentity } from "../lib/googleIdentity";

export interface GoogleIdentityButtonProps {
  /** Google's script didn't load (offline, blocked): show the redirect button instead. */
  onUnavailable: () => void;
  onError: (message: string) => void;
}

/** Widest button Google renders. */
const MAX_WIDTH = 400;

/**
 * Google's own "Continue with Google" button. The ID token it returns signs
 * in to Supabase directly, so the account picker names our site.
 */
export function GoogleIdentityButton({ onUnavailable, onError }: GoogleIdentityButtonProps) {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [api, nonce] = await Promise.all([loadGoogleIdentity(), createNonce()]);
        const parent = container.current;
        if (!active || !parent) return;
        api.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: nonce.hashed,
          ux_mode: "popup",
          use_fedcm_for_button: true,
          itp_support: true,
          callback: async ({ credential }) => {
            setSigningIn(true);
            const { error } = await createClient().auth.signInWithIdToken({
              provider: "google",
              token: credential,
              nonce: nonce.raw,
            });
            if (error) {
              setSigningIn(false);
              onError(error.message);
              return;
            }
            router.push("/home");
            router.refresh();
          },
        });
        api.renderButton(parent, {
          type: "standard",
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: "continue_with",
          logo_alignment: "center",
          width: Math.min(MAX_WIDTH, Math.round(parent.getBoundingClientRect().width)),
          // Match the app's language, not the phone's.
          locale: document.documentElement.lang || "en",
        });
      } catch {
        if (active) onUnavailable();
      }
    })();
    return () => {
      active = false;
    };
    // Render once per mount; the callbacks are stable enough for a sign-in page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative flex min-h-11 justify-center">
      {/* Google's frame is a light page; on our dark color-scheme the browser
          would paint a white box behind it, so the container matches it. */}
      <div ref={container} className="flex w-full justify-center [color-scheme:light]" aria-busy={signingIn} />
      {signingIn && (
        <p role="status" className="absolute inset-0 grid place-items-center rounded-full bg-background/80 text-sm font-semibold">
          Signing in…
        </p>
      )}
    </div>
  );
}
