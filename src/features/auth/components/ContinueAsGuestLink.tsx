"use client";

import Link from "next/link";
import { chooseGuest } from "../guestChoice";

/** "Continue as guest": remembered, so the welcome screen doesn't come back. */
export function ContinueAsGuestLink() {
  return (
    <Link
      href="/home"
      onClick={chooseGuest}
      className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-foreground-secondary transition-colors hover:text-brand"
    >
      Continue as guest →
    </Link>
  );
}
