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

import { type SavedConversationPayload, type SavedTreeData } from "@/domain/payloads";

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
 * The entries a list can render: a row needs a title and a timestamp.
 *
 * Split out from the deduplication below because a page of history has to be
 * filtered before it is merged with the pages already read, and deduplicating
 * one page on its own would call a row a duplicate of nothing.
 */
export function readableTrees(payload: SavedConversationPayload | undefined): {
  [key: string]: TreeEntry;
} {
  const trees: { [key: string]: TreeEntry } = {};
  const raw = payload?.trees;
  const entries = raw && typeof raw === "object" ? Object.entries(raw) : [];
  for (const [id, value] of entries) {
    if (isEntry(value)) trees[id] = value;
  }
  return trees;
}

/**
 * Read `/conversations` into the entries the sidebar shows.
 *
 * The response is loosely typed because it is persisted JSON: `trees` can be
 * absent on an error payload, and an entry can be `null` when a conversation was
 * created but never saved.
 */
export function collectTrees(payload: SavedConversationPayload | undefined): CollectedTrees {
  const trees = readableTrees(payload);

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

/** One page of history, folded into what the sidebar already shows. */
export interface PreviewPage {
  /** The rows this read returned, after deduplication. */
  trees: { [key: string]: TreeEntry };
  /** What the server had returned before this read, across every page. */
  previouslyRead: { [key: string]: TreeEntry };
  /** Whether this read is the first page, which replaces rather than extends. */
  replacing: boolean;
  /** Duplicates to drop from the screen as well as from the store. */
  doomed: readonly string[];
}

/**
 * Fold a page into the sidebar's previews.
 *
 * A later page extends the list; the first page replaces it, because the count
 * of what is left to load is measured from the first page onwards. Keeping rows
 * a later page had added would leave the sidebar showing more history than its
 * own "load more" row says there is.
 *
 * A conversation made in this tab and not yet saved is in the previews but was
 * never read from the server, so it is the one row a replace has to keep.
 */
export function mergePreviews(
  previews: { [key: string]: TreeEntry },
  page: PreviewPage,
): { [key: string]: TreeEntry } {
  const kept = page.replacing
    ? Object.fromEntries(Object.entries(previews).filter(([id]) => !(id in page.previouslyRead)))
    : previews;
  const next = { ...kept, ...page.trees };
  for (const id of page.doomed) delete next[id];
  return next;
}
