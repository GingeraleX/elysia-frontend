/**
 * Which collections fetch is allowed to write the list.
 *
 * The list is fetched for every identity the session takes on, and the
 * answers can arrive out of order: the previous account's answer (0
 * collections) landing after the current one's (1 collection) replaced the
 * list with an empty one, and the account looked empty — the
 * "Received 1 collections" followed by "Received 0 collections" pair in the
 * log.
 *
 * Deduplicating the *requests* is not enough; it is the *responses* that
 * have to be ordered. A monotonically increasing request id makes "this
 * answer is still the one we want" a fact rather than a hope.
 */

export interface RequestOrder {
  /** Starts a request and returns its id. */
  begin(): number;
  /** Whether the answer to `id` is still the newest one. */
  isCurrent(id: number): boolean;
  /** Invalidates every request in flight, without starting a new one. */
  invalidate(): void;
}

export function createRequestOrder(): RequestOrder {
  let latest = 0;

  return {
    begin() {
      latest += 1;
      return latest;
    },
    isCurrent(id: number) {
      return id === latest;
    },
    invalidate() {
      latest += 1;
    },
  };
}
