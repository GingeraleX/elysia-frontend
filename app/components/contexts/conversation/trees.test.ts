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
import { type SavedConversationPayload } from "@/app/types/payloads";
import { byRecency, collectTrees, latestPreviewId, UNTITLED } from "./trees";

const at = (iso: string) => new Date(iso).toISOString();

const payload = (trees: SavedConversationPayload["trees"]): SavedConversationPayload => ({
  trees,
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
