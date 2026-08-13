/**
 * selection.test.ts — which conversation the chat page shows.
 *
 * The three sources that can disagree are the `?conversation=` param, the saved
 * previews and what is already in memory. The cases that matter are the ones a
 * user reaches by accident: an old link to a conversation that was deleted, and a
 * bare `/app?page=chat` after a reload — where the address has to be rewritten or
 * the next refresh opens nothing.
 */

import { describe, expect, it } from "bun:test";
import { claimsAddress, outcomeKey, resolveSelection, type SelectionInput } from "./selection";

const at = (iso: string) => new Date(iso).toISOString();

const previews = {
  older: { title: "Older", last_update_time: at("2026-01-01") },
  newest: { title: "Newest", last_update_time: at("2026-03-01") },
};

const input = (overrides: Partial<SelectionInput> = {}): SelectionInput => ({
  pageParam: "chat",
  onWorkspace: true,
  initialised: true,
  hasSession: true,
  conversationParam: null,
  previews,
  currentId: null,
  loadedIds: [],
  ...overrides,
});

describe("resolveSelection: when it does nothing", () => {
  it("stays out of the marketing page", () => {
    expect(resolveSelection(input({ onWorkspace: false }))).toEqual({
      kind: "stay",
      reason: "not-workspace",
    });
  });

  it("stays out of another workspace view", () => {
    expect(resolveSelection(input({ pageParam: "settings" })).kind).toBe("stay");
  });

  it("stays until the first load has completed", () => {
    expect(resolveSelection(input({ initialised: false }))).toEqual({
      kind: "stay",
      reason: "not-initialised",
    });
  });

  it("stays without a session", () => {
    expect(resolveSelection(input({ hasSession: false }))).toEqual({
      kind: "stay",
      reason: "no-session",
    });
  });

  it("stays when nothing is saved yet", () => {
    // The auto-create path owns this case; selecting would open a dialog with no
    // conversations to show.
    expect(resolveSelection(input({ previews: {} }))).toEqual({
      kind: "stay",
      reason: "no-previews",
    });
  });

  it("stays when the address already names the current conversation", () => {
    expect(resolveSelection(input({ conversationParam: "newest", currentId: "newest" }))).toEqual({
      kind: "stay",
      reason: "unchanged",
    });
  });

  it("treats the legacy root as the workspace", () => {
    expect(resolveSelection(input({ onWorkspace: true, pageParam: null })).kind).toBe("show");
  });
});

describe("resolveSelection: a bare chat page", () => {
  it("opens the newest conversation and puts it in the address", () => {
    // Without the rewrite the next refresh opens nothing, because the param is
    // the only durable record of what is on screen.
    const outcome = resolveSelection(input());
    expect(outcome).toMatchObject({ kind: "show", id: "newest", replaceUrl: true });
  });

  it("loads the transcript when it is not in memory", () => {
    const outcome = resolveSelection(input());
    if (outcome.kind !== "show") throw new Error("expected a selection");
    expect(outcome.load).toEqual({ title: "Newest", timestamp: new Date(at("2026-03-01")) });
  });

  it("does not reload a conversation that is already in memory", () => {
    const outcome = resolveSelection(input({ loadedIds: ["newest"] }));
    if (outcome.kind !== "show") throw new Error("expected a selection");
    expect(outcome.load).toBeNull();
  });

  it("stays when the newest conversation is already current", () => {
    // The effect re-runs on every preview change; re-selecting would push a
    // history entry per frame.
    expect(resolveSelection(input({ currentId: "newest" }))).toEqual({
      kind: "stay",
      reason: "unchanged",
    });
  });
});

describe("resolveSelection: an address that names a conversation", () => {
  it("opens it without touching the address", () => {
    const outcome = resolveSelection(input({ conversationParam: "older" }));
    expect(outcome).toMatchObject({ kind: "show", id: "older", replaceUrl: false });
  });

  it("loads it with the title from the preview", () => {
    const outcome = resolveSelection(input({ conversationParam: "older", currentId: "newest" }));
    if (outcome.kind !== "show") throw new Error("expected a selection");
    expect(outcome.load).toEqual({ title: "Older", timestamp: new Date(at("2026-01-01")) });
  });

  it("does not reload it when the link names a conversation already in memory", () => {
    // Clicking a sidebar entry re-runs the effect with the same id; refetching
    // would blank the transcript the user is looking at for a round trip.
    const outcome = resolveSelection(input({ conversationParam: "older", loadedIds: ["older"] }));
    if (outcome.kind !== "show") throw new Error("expected a selection");
    expect(outcome.load).toBeNull();
  });

  it("falls back to a generic title when the preview's title is empty", () => {
    // A blank header reads as a bug; the generic name at least says "a conversation".
    const outcome = resolveSelection(
      input({
        conversationParam: "older",
        previews: { ...previews, older: { ...previews.older, title: "" } },
      }),
    );
    if (outcome.kind !== "show") throw new Error("expected a selection");
    expect(outcome.load?.title).toBe("Conversation");
  });

  it("redirects a link to a deleted conversation to the newest one", () => {
    // Otherwise the pane goes blank and the address keeps the dead id.
    expect(resolveSelection(input({ conversationParam: "deleted" }))).toEqual({
      kind: "redirect",
      id: "newest",
    });
  });

  it("prefers the requested conversation over the newest one", () => {
    expect(resolveSelection(input({ conversationParam: "older" }))).toMatchObject({ id: "older" });
  });
});

describe("outcomeKey: telling one decision from the same decision again", () => {
  it("gives the same key to the same decision", () => {
    const once = resolveSelection(input({ conversationParam: "older" }));
    const twice = resolveSelection(input({ conversationParam: "older" }));
    expect(outcomeKey(once)).toBe(outcomeKey(twice));
  });

  it("tells two conversations apart", () => {
    const older = resolveSelection(input({ conversationParam: "older" }));
    const newest = resolveSelection(input({ conversationParam: "newest" }));
    expect(outcomeKey(older)).not.toBe(outcomeKey(newest));
  });

  it("tells a decision apart from doing nothing", () => {
    const stay = resolveSelection(input({ onWorkspace: false }));
    const show = resolveSelection(input({ conversationParam: "older" }));
    expect(outcomeKey(stay)).not.toBe(outcomeKey(show));
  });

  it("tells a redirect apart from the conversation it redirects to", () => {
    const redirect = resolveSelection(input({ conversationParam: "deleted" }));
    const show = resolveSelection(input({ conversationParam: "newest" }));
    expect(outcomeKey(redirect)).not.toBe(outcomeKey(show));
  });
});

describe("claimsAddress: who gets the address of a conversation that was just made", () => {
  it("gives it to the chat view", () => {
    expect(claimsAddress("chat")).toBe(true);
  });

  it("gives it to a workspace address that names no view", () => {
    // A bare "/app" means the workspace with no view asked for, and the
    // workspace's default is the chat view.
    expect(claimsAddress(null)).toBe(true);
  });

  it("leaves the reader on the view they opened", () => {
    // The empty draft a tenant with no history is given is made while the
    // history is read, and the router resolves the page in the same tick. A
    // reader who opened Settings was thrown back to the chat view by it.
    expect(claimsAddress("settings")).toBe(false);
    expect(claimsAddress("data")).toBe(false);
  });
});
