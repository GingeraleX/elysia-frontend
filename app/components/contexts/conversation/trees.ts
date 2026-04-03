/**
 * The saved-conversation list, as the sidebar reads it.
 *
 * `/conversations` returns a tree of `{ title, last_update_time }` per
 * conversation id, and three things have to happen before the list is usable:
 * entries with no title or timestamp are dropped (the backend writes a placeholder
 * entry for a conversation that never saved), duplicate empty conversations are
 * collapsed, and everything is ordered by recency.
 *
 * The deduplication is the one with history: a build that loaded while Weaviate
 * was empty auto-created a new conversation on every boot, so a tenant that left
 * the tab open overnight came back to a list of identical "New Conversation"
 * rows. Keeping the most recent and deleting the rest is a decision about data,
 * not about rendering, so it lives here where it can be asserted.
 */

import { type SavedConversationPayload, type SavedTreeData } from "@/app/types/payloads";

/** A saved conversation as the sidebar needs it. */
export interface TreeEntry {
  title: string;
  last_update_time: string;
}

/** The title of a conversation that has never been named. */
export const UNTITLED = "New Conversation";

export interface CollectedTrees {
  /** The usable entries, after dropping invalid ones and collapsing duplicates. */
  trees: { [key: string]: TreeEntry };
  /** Whether any conversation existed at all — the trigger for auto-create. */
  hasConversations: boolean;
  /** Duplicate empty conversations, oldest first: these are to be deleted. */
  stale: string[];
}

const isEntry = (value: SavedTreeData | null | undefined): value is TreeEntry =>
  !!value && !!value.title && !!value.last_update_time;

/**
 * Read `/conversations` into the entries the sidebar shows.
 *
 * The response is loosely typed because it is persisted JSON: `trees` can be
 * absent on an error payload, and an entry can be `null` when a conversation was
 * created but never saved.
 */
export function collectTrees(payload: SavedConversationPayload | undefined): CollectedTrees {
  const trees: { [key: string]: TreeEntry } = {};
  const raw = payload?.trees;
  const entries = raw && typeof raw === "object" ? Object.entries(raw) : [];

  for (const [id, value] of entries) {
    if (isEntry(value)) trees[id] = value;
  }

  const duplicates = Object.entries(trees)
    .filter(([, entry]) => entry.title === UNTITLED)
    .sort(([, a], [, b]) => time(b.last_update_time) - time(a.last_update_time));

  // Oldest first, so the deletion order is stable and reads as a history.
  const stale = duplicates
    .slice(1)
    .sort(([, a], [, b]) => time(a.last_update_time) - time(b.last_update_time))
    .map(([id]) => id);
  for (const id of stale) delete trees[id];

  return { trees, hasConversations: Object.keys(trees).length > 0, stale };
}

function time(stamp: string): number {
  return new Date(stamp).getTime();
}

/** Newest first; the sidebar and every auto-select use the same order. */
export function byRecency(entries: readonly [string, TreeEntry][]): [string, TreeEntry][] {
  return [...entries].sort(([, a], [, b]) => time(b.last_update_time) - time(a.last_update_time));
}

/**
 * The conversation a bare chat page should open.
 *
 * `null` when there is nothing saved, so the caller can tell "no conversations"
 * from "the first one" — the first case auto-creates, the second only selects.
 */
export function latestPreviewId(previews: { [key: string]: TreeEntry }): string | null {
  const [first] = byRecency(Object.entries(previews));
  return first ? first[0] : null;
}
