"use client";

import { useEffect, useState } from "react";
import { Check, Copy, RefreshCw, Share2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { iconSize } from "@/constants/icons";
import { formatInviteCode, inviteUrl, normalizeInviteCode } from "../lib/circle";
import { addFriendByCode, loadInviteCode, renewInviteCode } from "../lib/friendsStore";

const ACCEPT_MESSAGES = {
  added: (name: string) => `You and ${name} are now in each other's circle.`,
  already: (name: string) => `${name} is already in your circle.`,
  self: () => "That's your own code. Send it to a friend instead.",
  not_found: () => "No one has that code. Check it with your friend.",
  full: () => "One of your circles is full (30 people).",
  closed: () => "That link is closed. Ask your friend to turn it on in Profile › Privacy.",
} as const;

/**
 * Bringing a friend in: share your link (or read out your code), or type
 * theirs. A link or code is the inviter's consent, so adding is instant.
 */
export function InviteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [typed, setTyped] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open || code) return;
    setLoadError(false);
    loadInviteCode()
      .then(setCode)
      .catch(() => setLoadError(true));
  }, [open, code]);

  const link = code ? inviteUrl(window.location.origin, code) : null;
  const typedCode = normalizeInviteCode(typed);

  async function share() {
    if (!link) return;
    const text = "Train with me on PhysIQx. We'll see each other's week and keep each other going.";
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Join my training circle", text, url: link });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copy();
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage("Couldn't copy. Press and hold the link to copy it.");
    }
  }

  async function add() {
    if (!typedCode) return;
    setAdding(true);
    setMessage(null);
    try {
      const result = await addFriendByCode(typedCode);
      setMessage(ACCEPT_MESSAGES[result.status](result.name ?? "Your friend"));
      if (result.status === "added" || result.status === "already") setTyped("");
    } catch {
      setMessage("Couldn't add them right now. Check your connection and try again.");
    } finally {
      setAdding(false);
    }
  }

  async function reset() {
    setConfirmReset(false);
    try {
      setCode(await renewInviteCode());
      setMessage("New link ready. Old links no longer work; your friends stay.");
    } catch {
      setMessage("Couldn't reset your link. Try again.");
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Add a friend">
      <div className="flex flex-col gap-5 pb-2">
        <section className="flex flex-col gap-3">
          <p className="text-sm text-foreground-secondary">
            Send your link to a training partner. When they open it and tap Add, you&apos;ll see each other&apos;s
            week here.
          </p>
          {loadError ? (
            <p className="text-sm text-danger">Couldn&apos;t load your link. Check your connection.</p>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-field border border-border bg-surface-elevated px-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm" aria-label="Your invite link">
                  {link ?? "Loading your link…"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={share} disabled={!link}>
                  <Share2 size={iconSize.sm} aria-hidden />
                  Share link
                </Button>
                <Button variant="secondary" onClick={copy} disabled={!link}>
                  {copied ? <Check size={iconSize.sm} aria-hidden /> : <Copy size={iconSize.sm} aria-hidden />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              {code && (
                <p className="text-center text-sm text-foreground-secondary">
                  Together at the gym? Your code is
                  <span className="mt-1 block whitespace-nowrap font-display text-lg font-bold tracking-widest text-foreground">
                    {formatInviteCode(code)}
                  </span>
                </p>
              )}
            </>
          )}
        </section>

        <section className="flex flex-col gap-2 border-t border-border/60 pt-4">
          <Input
            label="Have a friend's code?"
            placeholder="ABCD-2345"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
          />
          <Button variant="secondary" onClick={add} disabled={!typedCode || adding}>
            {adding ? "Adding…" : "Add friend"}
          </Button>
        </section>

        <p role="status" className="min-h-5 text-sm text-foreground">
          {message}
        </p>

        {code && (
          <div className="border-t border-border/60 pt-3">
            {confirmReset ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-foreground-secondary">
                  Your old link and code stop working. Friends already in your circle stay.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                    Keep it
                  </Button>
                  <Button variant="danger" size="sm" onClick={reset}>
                    Reset link
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-11 items-center gap-2 text-sm text-foreground-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
              >
                <RefreshCw size={iconSize.xs} aria-hidden />
                Reset my link
              </button>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
