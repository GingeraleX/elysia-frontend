import { describe, expect, it } from "bun:test";
import { createRequestOrder } from "./collection-request-order";

/**
 * Characterization for the collections response ordering.
 *
 * The provider deduplicated the *requests* per key, so the previous
 * account's fetch and the current one's were both in flight. When the stale
 * answer resolved last it wrote an empty list over a populated one, and the
 * account looked empty. The guard below is what makes the newest answer the
 * only one that is applied.
 */

describe("createRequestOrder", () => {
  it("numbers the requests in order", () => {
    const order = createRequestOrder();
    const first = order.begin();
    const second = order.begin();
    expect(second).toBeGreaterThan(first);
  });

  it("treats the newest request as the current one", () => {
    const order = createRequestOrder();
    const id = order.begin();
    expect(order.isCurrent(id)).toBe(true);
  });

  it("drops a stale answer once a newer request has started", () => {
    // The scenario from the log: the previous account's fetch is still in
    // flight when the current account's fetch starts.
    const order = createRequestOrder();
    const stale = order.begin();
    const fresh = order.begin();

    expect(order.isCurrent(stale)).toBe(false);
    expect(order.isCurrent(fresh)).toBe(true);
  });

  it("keeps the newest answer current until the next request", () => {
    const order = createRequestOrder();
    order.begin();
    const newest = order.begin();
    expect(order.isCurrent(newest)).toBe(true);
    expect(order.isCurrent(newest)).toBe(true);
  });

  it("invalidates the requests in flight when the identity is dropped", () => {
    // The signed-out case: the answer for the account that just left must
    // not repopulate a list that was cleared with it.
    const order = createRequestOrder();
    const id = order.begin();
    order.invalidate();
    expect(order.isCurrent(id)).toBe(false);
  });
});
