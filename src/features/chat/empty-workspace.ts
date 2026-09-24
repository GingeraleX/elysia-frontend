/**
 * What the chat's empty state should offer.
 *
 * A tenant with no collections and a tenant whose collections are still being
 * read are different screens — one needs a tutorial, the other a placeholder —
 * and neither is the screen a tenant with data needs. Keeping the decision here
 * means the page cannot fall back to "show starter questions" by default, which
 * is exactly how an empty workspace came to invite questions about data that did
 * not exist and to have the router answer them from the web.
 */

export type EmptyWorkspaceState =
  /** The collection list is still being fetched: show a placeholder, not advice. */
  | "loading"
  /** The list was refused; the reason is rendered by the caller. */
  | "unavailable"
  /** No data at all: the tutorial that leads to the import page. */
  | "onboarding"
  /** Data exists: the generated starter questions. */
  | "starters";

export interface EmptyWorkspaceInput {
  /** How many collections the tenant has, in any processing state. */
  collections: number;
  /** True while the collection list is being fetched. */
  loading: boolean;
  /** Set when the list call was refused. */
  error: string | null;
}

export function emptyWorkspaceState({
  collections,
  loading,
  error,
}: EmptyWorkspaceInput): EmptyWorkspaceState {
  // A refusal outranks the count: the count is what a failed call returned,
  // not what the tenant has.
  if (error) return "unavailable";
  if (collections > 0) return "starters";
  return loading ? "loading" : "onboarding";
}
