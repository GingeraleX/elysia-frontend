/**
 * Which preset a conversation runs.
 *
 * The choice is a UI preference, not server state: the backend authorizes the
 * id on every turn, so a stale or hand-edited value can never grant anything —
 * it just falls back to the canonical preset and says so.
 *
 * Stored per conversation so switching threads does not silently change the
 * tree a later question runs on. The fallback key covers a brand-new chat,
 * whose conversation id does not exist yet at the moment the user picks.
 */

import { CANONICAL_PRESET_ID } from "@/app/api/presets";

const PREFIX = "enviria.preset.";
const FALLBACK_KEY = `${PREFIX}new`;

function storage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    // Private mode / disabled storage: the picker still works for this render.
    return null;
  }
}

export function getSelectedPreset(conversationId?: string | null): string | null {
  const store = storage();
  if (!store) return null;
  const key = conversationId ? `${PREFIX}${conversationId}` : FALLBACK_KEY;
  return store.getItem(key);
}

export function setSelectedPreset(
  conversationId: string | null | undefined,
  presetId: string,
): void {
  const store = storage();
  if (!store) return;
  const key = conversationId ? `${PREFIX}${conversationId}` : FALLBACK_KEY;
  if (!presetId || presetId === CANONICAL_PRESET_ID) store.removeItem(key);
  else store.setItem(key, presetId);
}

export function clearSelectedPreset(conversationId?: string | null): void {
  const store = storage();
  if (!store) return;
  store.removeItem(conversationId ? `${PREFIX}${conversationId}` : FALLBACK_KEY);
}
