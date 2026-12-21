import { useSyncExternalStore } from "react";

const KEY = "physiqx:whats-new-dismissed:v1";
const listeners = new Set<() => void>();
const EMPTY: ReadonlySet<string> = new Set();
let cache: { raw: string | null; ids: ReadonlySet<string> } | null = null;

function read(): ReadonlySet<string> {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (cache?.raw === raw) return cache.ids;
  let ids: ReadonlySet<string> = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) ids = new Set(parsed.filter((id): id is string => typeof id === "string"));
  } catch {
    // A corrupt value just means nothing is dismissed.
  }
  cache = { raw, ids };
  return ids;
}

/** Note ids dismissed on this device. Empty on the server. */
export function useDismissedNotes(): ReadonlySet<string> {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    read,
    () => EMPTY,
  );
}

export function dismissNote(id: string): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...read(), id]));
  } catch {
    // Storage full or blocked: the note just shows again next time.
  }
  for (const listener of listeners) listener();
}
