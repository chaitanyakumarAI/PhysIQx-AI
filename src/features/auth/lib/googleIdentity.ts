/**
 * Google's own sign-in button (Google Identity Services). Signing in through
 * it happens on our site, so Google names PhysIQx's site rather than the
 * Supabase project's domain; the ID token it returns is handed to Supabase
 * with `signInWithIdToken`.
 *
 * Switched on by NEXT_PUBLIC_GOOGLE_CLIENT_ID (the same OAuth client Supabase
 * uses, whose Authorized JavaScript origins must list this site). Without it,
 * sign-in keeps using the Supabase redirect.
 */

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

const GIS_SRC = "https://accounts.google.com/gsi/client";

export interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleButtonOptions {
  type: "standard";
  theme: "outline" | "filled_blue" | "filled_black";
  size: "large" | "medium" | "small";
  shape: "pill" | "rectangular";
  text: "continue_with" | "signin_with";
  logo_alignment: "left" | "center";
  width: number;
  /** Button language; without it Google follows the browser's. */
  locale: string;
}

interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    nonce: string;
    ux_mode: "popup";
    use_fedcm_for_button?: boolean;
    itp_support?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let loading: Promise<GoogleIdApi> | null = null;

/** Loads Google's script once per page. Rejects offline or when it is blocked. */
export function loadGoogleIdentity(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  loading ??= new Promise<GoogleIdApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => {
      const api = window.google?.accounts?.id;
      if (api) resolve(api);
      else reject(new Error("Google sign-in did not load"));
    };
    script.onerror = () => {
      loading = null; // try again next time (e.g. back online)
      script.remove();
      reject(new Error("Google sign-in could not load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * A one-time nonce: Google gets its SHA-256 (hex), Supabase the raw value,
 * so a replayed ID token is refused.
 */
export async function createNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}
