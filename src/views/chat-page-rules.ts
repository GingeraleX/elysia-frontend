/**
 * Chat-page rules that do not depend on React.
 *
 * The composer's disabled condition and the two blob-strength
 * accumulators are pure arithmetic over their inputs. Extracting
 * them means the "empty message cannot be sent" contract is pinned
 * by a unit test rather than inferred from a rendering.
 */

import { CHAT_MODE_BAR_CLEARANCE } from "@/features/chat/chat-mode-bar";

/**
 * Whether the composer accepts a send.
 *
 * Two conditions block a message: an empty (or whitespace-only)
 * query, and an in-flight turn (`currentStatus !== ""`). The second
 * arm is what stops a user from firing a follow-up while the model
 * is streaming — the socket serialises turns, so a second send
 * would be dropped by the transport anyway, and silently losing an
 * input is worse than a disabled button.
 */
export function canSendQuery(query: string, currentStatus: string): boolean {
  return query.trim() !== "" && currentStatus === "";
}

/**
 * The turn a stop would cancel: the newest one still running, or null.
 *
 * Derived rather than remembered. The id is generated when the question is
 * sent and carried on every frame the turn produces, so the transcript already
 * knows which turn is open — including after a reload, where a stored id would
 * be gone and the button would have nothing to name.
 */
export function runningQueryId(
  queries: Record<string, { index: number; finished: boolean }>,
): string | null {
  let running: string | null = null;
  let newest = -1;
  for (const [id, query] of Object.entries(queries)) {
    if (query.finished || query.index <= newest) continue;
    newest = query.index;
    running = id;
  }
  return running;
}

/**
 * Blob displacement strength, incremented by `value` and clamped
 * against the upper bound.
 *
 * The clamp exists so repeated wheel clicks over a large scroll do
 * not saturate the visual — 0.1 is the ceiling that looks right on
 * the sidebar's mini blob.
 */
export const MAX_DISPLACEMENT = 0.1;
export const MAX_DISTORTION = 0.3;

export function nextDisplacement(
  current: number,
  delta: number,
  max: number = MAX_DISPLACEMENT,
): number {
  return Math.min(current + delta, max);
}

export function nextDistortion(
  current: number,
  delta: number,
  max: number = MAX_DISTORTION,
): number {
  return Math.min(current + delta, max);
}

/** How much transcript is on screen: turns, and the messages they hold. */
export interface TranscriptSize {
  queries: number;
  messages: number;
}

export function transcriptSize(
  queries: Record<string, { messages: readonly unknown[] }>,
): TranscriptSize {
  const turns = Object.values(queries);
  return {
    queries: turns.length,
    messages: turns.reduce((total, turn) => total + turn.messages.length, 0),
  };
}

/**
 * How the chat view answers a transcript update.
 *
 *  - `force`  — a new turn landed: always go to the bottom;
 *  - `follow` — an existing turn grew (a streamed delta): follow only when the
 *    reader is already near the bottom;
 *  - `stay`   — nothing grew. A feedback vote replaces the query object without
 *    adding a turn or a message, and must not move the reader's scroll position.
 */
export type ScrollPolicy = "force" | "follow" | "stay";

export function scrollPolicy(previous: TranscriptSize, next: TranscriptSize): ScrollPolicy {
  if (next.queries > previous.queries) return "force";
  if (next.messages > previous.messages) return "follow";
  return "stay";
}

/**
 * Which chat bar a layout carries.
 *
 * The Enviria layout's bar is a panel that arrives and leaves, so it slides
 * in and out behind a pull handle. The classic layout has no panel to slide —
 * its bar is fixed and always on screen — so it carries upstream's dropdown
 * instead, the way Elysia had it.
 */
export type ChatBarKind = "slider" | "dropdown";

export function chatBarKind(layoutPreset: string): ChatBarKind {
  return layoutPreset === "enviria" ? "slider" : "dropdown";
}

/**
 * The room the view under the bar has to leave for it.
 *
 * The Enviria bar floats over the content, so the content keeps its distance.
 * The classic bar is a row of its own: it has already taken the space it
 * needs, and a second reservation would leave a hole above the content — the
 * reasoning view showed it, empty, between the bar and the first panel.
 */
export function chatBarClearance(kind: ChatBarKind): string {
  return kind === "slider" ? CHAT_MODE_BAR_CLEARANCE : "0px";
}
