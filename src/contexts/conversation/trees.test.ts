/**
 * trees.test.ts — the saved-conversation list.
 *
 * Two rules decide what the sidebar shows, and both were written in the provider
 * as a nested loop:
 *
 *  - an entry with no title or timestamp is not a conversation (the backend
 *    writes a placeholder for one that never saved);
 *  - duplicate untitled conversations collapse to the newest, and the rest are
 *    deleted. A build that loaded against an empty Weaviate auto-created one per
 *    boot, so this is not a rare case.
 */

import { describe, expect, it } from "bun:test";
import { CONVERSATION_PAGE_SIZE } from "@enviria/contracts";
import { type SavedConversationPayload } from "@/domain/payloads";
import {
  byRecency,
  collectTrees,
  latestPreviewId,
  mergePreviews,
  readableTrees,
  UNTITLED,
  type TreeEntry,
} from "./trees";

const at = (iso: string) => new Date(iso).toISOString();

const payload = (trees: SavedConversationPayload["trees"]): SavedConversationPayload => ({
  trees,
  total: Object.keys(trees).length,
  limit: CONVERSATION_PAGE_SIZE,
  offset: 0,
  error: "",
});

describe("collectTrees", () => {
  it("keeps titled conversations and reports that some exist", () => {
    const collected = collectTrees(
      payload({ c1: { title: "Tax", last_update_time: at("2026-01-01") } }),
    );
    expect(collected.trees).toEqual({ c1: { title: "Tax", last_update_time: at("2026-01-01") } });
    expect(collected.hasConversations).toBe(true);
    expect(collected.stale).toEqual([]);
  });

  it("drops entries with no title or no timestamp", () => {
    const collected = collectTrees(
      payload({
        empty: { title: "", last_update_time: at("2026-01-01") },
        blank: { title: "X", last_update_time: "" },
        missing: null,
      }),
    );
    expect(collected.trees).toEqual({});
    expect(collected.hasConversations).toBe(false);
  });

  it("treats an error payload with no trees as an empty list", () => {
    expect(collectTrees(payload({}))).toEqual({ trees: {}, hasConversations: false, stale: [] });
    expect(collectTrees(undefined)).toEqual({ trees: {}, hasConversations: false, stale: [] });
  });

  it("collapses duplicate untitled conversations to the newest", () => {
    const collected = collectTrees(
      payload({
        old: { title: UNTITLED, last_update_time: at("2026-01-01") },
        newest: { title: UNTITLED, last_update_time: at("2026-03-01") },
        middle: { title: UNTITLED, last_update_time: at("2026-02-01") },
      }),
    );
    expect(Object.keys(collected.trees)).toEqual(["newest"]);
    // Oldest first, so the deletion order is stable rather than dependent on the
    // order the backend happened to serialise.
    expect(collected.stale).toEqual(["old", "middle"]);
  });

  it("never collapses conversations that have a real title", () => {
    const collected = collectTrees(
      payload({
        a: { title: "Tax", last_update_time: at("2026-01-01") },
        b: { title: "Tax", last_update_time: at("2026-02-01") },
        c: { title: UNTITLED, last_update_time: at("2026-03-01") },
      }),
    );
    expect(Object.keys(collected.trees).sort()).toEqual(["a", "b", "c"]);
    expect(collected.stale).toEqual([]);
  });

  it("keeps the newest untitled conversation even when titled ones are newer", () => {
    const collected = collectTrees(
      payload({
        untitled: { title: UNTITLED, last_update_time: at("2026-01-01") },
        titled: { title: "Tax", last_update_time: at("2026-05-01") },
      }),
    );
    expect(Object.keys(collected.trees).sort()).toEqual(["titled", "untitled"]);
  });
});

describe("byRecency", () => {
  it("puts the most recently updated first", () => {
    const ordered = byRecency([
      ["old", { title: "a", last_update_time: at("2026-01-01") }],
      ["new", { title: "b", last_update_time: at("2026-02-01") }],
    ]);
    expect(ordered.map(([id]) => id)).toEqual(["new", "old"]);
  });

  it("does not mutate the caller's array", () => {
    const entries: [string, { title: string; last_update_time: string }][] = [
      ["old", { title: "a", last_update_time: at("2026-01-01") }],
      ["new", { title: "b", last_update_time: at("2026-02-01") }],
    ];
    byRecency(entries);
    expect(entries.map(([id]) => id)).toEqual(["old", "new"]);
  });
});

describe("latestPreviewId", () => {
  it("names the newest conversation", () => {
    expect(
      latestPreviewId({
        old: { title: "a", last_update_time: at("2026-01-01") },
        new: { title: "b", last_update_time: at("2026-02-01") },
      }),
    ).toBe("new");
  });

  it("is null when there is nothing saved, so the caller can auto-create", () => {
    expect(latestPreviewId({})).toBeNull();
  });
});

/**
 * A page is filtered before it is merged, not deduplicated on its own.
 *
 * The list arrives fifty rows at a time now. Running the duplicate cleanup on
 * one page would call an untitled row the newest of its page and keep it, while
 * the twin on the page before it had already been deleted — so the merge has to
 * happen between the two steps.
 */
describe("readableTrees", () => {
  it("keeps every untitled row a page carries, for the merge to judge", () => {
    const trees = readableTrees(
      payload({
        c1: { title: UNTITLED, last_update_time: at("2026-01-01") },
        c2: { title: UNTITLED, last_update_time: at("2026-01-02") },
      }),
    );
    expect(Object.keys(trees)).toEqual(["c1", "c2"]);
  });

  it("drops the rows the sidebar cannot render", () => {
    const trees = readableTrees(
      payload({
        empty: { title: "", last_update_time: at("2026-01-01") },
        missing: null,
        real: { title: "Tax", last_update_time: at("2026-01-01") },
      }),
    );
    expect(Object.keys(trees)).toEqual(["real"]);
  });

  it("reads an absent payload as nothing rather than throwing", () => {
    expect(readableTrees(undefined)).toEqual({});
  });
});

/**
 * Folding a page into what the sidebar already shows.
 *
 * The case with history: deleting a conversation reloads the first page, and
 * the reload used to merge into previews that still held every later page. The
 * rows stayed on screen while the counter went back to counting from fifty, so
 * the sidebar offered to load conversations the reader was already looking at.
 */
describe("mergePreviews", () => {
  const row = (title: string): TreeEntry => ({ title, last_update_time: at("2026-11-13") });

  it("extends the list with a later page", () => {
    const merged = mergePreviews(
      { c1: row("First") },
      {
        trees: { c2: row("Second") },
        previouslyRead: { c1: row("First") },
        replacing: false,
        doomed: [],
      },
    );
    expect(Object.keys(merged)).toEqual(["c1", "c2"]);
  });

  it("drops the rows a later page had added when the first page is read again", () => {
    const merged = mergePreviews(
      { c1: row("First"), c2: row("Second page") },
      {
        trees: { c1: row("First") },
        previouslyRead: { c1: row("First"), c2: row("Second page") },
        replacing: true,
        doomed: [],
      },
    );
    expect(Object.keys(merged)).toEqual(["c1"]);
  });

  it("keeps a conversation made in this tab and not yet saved", () => {
    const merged = mergePreviews(
      { c1: row("First"), draft: row(UNTITLED) },
      {
        trees: { c1: row("First") },
        previouslyRead: { c1: row("First") },
        replacing: true,
        doomed: [],
      },
    );
    expect(Object.keys(merged)).toEqual(["draft", "c1"]);
  });

  it("takes the server's title over the one on screen", () => {
    const merged = mergePreviews(
      { c1: row("Renamed here") },
      {
        trees: { c1: row("Renamed on the server") },
        previouslyRead: { c1: row("Renamed here") },
        replacing: true,
        doomed: [],
      },
    );
    expect(merged.c1?.title).toBe("Renamed on the server");
  });

  it("drops the duplicates the cleanup condemned", () => {
    const merged = mergePreviews(
      { c1: row(UNTITLED), old: row(UNTITLED) },
      {
        trees: { c1: row(UNTITLED) },
        previouslyRead: { c1: row(UNTITLED), old: row(UNTITLED) },
        replacing: false,
        doomed: ["old"],
      },
    );
    expect(Object.keys(merged)).toEqual(["c1"]);
  });
});
