/**
 * Which conversation the chat page should show, given the address bar.
 *
 * The URL is the only durable record of "which conversation am I looking at", so
 * a selection has three sources that can disagree: the `?conversation=` param,
 * the previews fetched from the backend, and the conversation already in memory.
 * The effect that reconciled them was ninety lines of branching inside the
 * provider, where the interesting cases could only be reached by editing the
 * address bar by hand.
 *
 * The outcome is one of three verbs rather than a set of side effects:
 *
 *  - `stay`  — nothing to do, with the reason recorded;
 *  - `show`  — make this conversation current, loading it first if needed;
 *  - `redirect` — the URL names a conversation that no longer exists, so replace
 *    the address with the newest one instead of showing an empty pane.
 */

import { at } from "@/lib/narrow";
import { type TreeEntry } from "./trees";

export type SelectionOutcome =
  /** Nothing to do. `reason` is for the debug log, not for control flow. */
  | {
      kind: "stay";
      reason: "not-workspace" | "not-initialised" | "no-session" | "no-previews" | "unchanged";
    }
  /** Show this conversation, replacing the address when it carries none. */
  | {
      kind: "show";
      id: string;
      /** Present when the transcript is not in memory yet. */
      load: { title: string; timestamp: Date } | null;
      /** True when the address bar must be rewritten to carry the id. */
      replaceUrl: boolean;
    }
  /** The id in the address no longer exists: go to the newest conversation. */
  | { kind: "redirect"; id: string };

export interface SelectionInput {
  /** `?page=`, as the hook reports it. */
  pageParam: string | null;
  /** True when the current path is the workspace (or the legacy root). */
  onWorkspace: boolean;
  /** Whether the first load has completed. */
  initialised: boolean;
  /** The signed-in user; no session means no conversations. */
  hasSession: boolean;
  /** `?conversation=`, as the hook reports it. */
  conversationParam: string | null;
  previews: { [key: string]: TreeEntry };
  currentId: string | null;
  /** Ids whose transcripts are already in memory. */
  loadedIds: readonly string[];
}

/**
 * What the caller needs to load a transcript, with the generic title and "now"
 * as fallbacks.
 *
 * `||` rather than `??` for the title: an empty string is a title a preview can
 * carry (a conversation renamed to nothing before the trim landed), and a blank
 * header reads as a rendering bug rather than as a nameless conversation.
 */
function loadPlan(preview: TreeEntry | undefined, fallbackTitle: string) {
  return {
    title: preview?.title || fallbackTitle,
    timestamp: new Date(preview?.last_update_time || Date.now()),
  };
}

/**
 * Reconcile the address with the saved conversations.
 *
 * `replaceUrl` is true exactly when the address carries no conversation of its
 * own: an address that names one is already correct, and an address that named a
 * missing one has just been redirected. Both other paths use `pushState` at the
 * call site, which is what gives the back button somewhere to go.
 */
export function resolveSelection(input: SelectionInput): SelectionOutcome {
  const isChatPageOrRoot =
    input.onWorkspace && (input.pageParam === "chat" || input.pageParam === null);

  if (!isChatPageOrRoot) return { kind: "stay", reason: "not-workspace" };
  if (!input.initialised) return { kind: "stay", reason: "not-initialised" };
  if (!input.hasSession) return { kind: "stay", reason: "no-session" };

  const entries = Object.entries(input.previews);
  if (entries.length === 0) return { kind: "stay", reason: "no-previews" };

  const newest = at(
    entries.sort(
      ([, a], [, b]) =>
        new Date(b.last_update_time).getTime() - new Date(a.last_update_time).getTime(),
    ),
    0,
    "newest conversation",
  )[0];

  const requested = input.conversationParam;
  if (!requested) {
    // No id in the address: open the newest conversation and put it there, so a
    // refresh lands in the same place.
    if (newest === input.currentId) return { kind: "stay", reason: "unchanged" };
    return {
      kind: "show",
      id: newest,
      load: input.loadedIds.includes(newest)
        ? null
        : loadPlan(input.previews[newest], "New Conversation"),
      replaceUrl: true,
    };
  }

  if (requested === input.currentId) return { kind: "stay", reason: "unchanged" };
  if (!input.previews[requested]) return { kind: "redirect", id: newest };

  return {
    kind: "show",
    id: requested,
    load: input.loadedIds.includes(requested)
      ? null
      : loadPlan(input.previews[requested], "Conversation"),
    replaceUrl: false,
  };
}

/**
 * Whether a conversation that was just created claims the address.
 *
 * The empty draft a tenant with no history yet is given is made while the
 * history is read, and the router resolves the page in the same tick — so the
 * page is read from the address rather than from the render that started the
 * work. A reader who opened Settings must not be thrown back to the chat view
 * by a draft they never asked for; a reader who is on the chat view gets the
 * address, because that is the view the conversation belongs to.
 */
export function claimsAddress(page: string | null): boolean {
  return !page || page === "chat";
}

/**
 * The identity of an outcome: two outcomes with the same key are the same
 * decision.
 *
 * The effect that reconciles the address with the saved conversations runs
 * again on every re-render the URL, the previews or the current conversation
 * changes. It has to be able to tell "the same decision again" from "a new
 * decision", or it starts the load it has just started — which appends the
 * conversation twice and replays its frames twice.
 *
 * The key names the conversation, not whether its transcript is in memory: the
 * decision for a conversation is the same whether it is opened or loaded, and
 * the two are told apart by the conversation itself being in the list.
 */
export function outcomeKey(outcome: SelectionOutcome): string {
  switch (outcome.kind) {
    case "stay":
      return `stay:${outcome.reason}`;
    case "redirect":
      return `redirect:${outcome.id}`;
    case "show":
      return `show:${outcome.id}`;
  }
}
