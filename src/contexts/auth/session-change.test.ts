/**
 * session-change.test.ts — which news from another tab is news about the session.
 *
 * Signing in writes half a dozen localStorage keys, and the browser delivers one
 * `storage` event for each of them. Asking the server who the caller is costs a
 * request, so a listener that reacted to every key would send six of them for
 * one sign-in — and the answers could come back in any order.
 *
 * Two keys decide the answer: the credential, which says whose session it is,
 * and the guest flag, which says there is no session at all. The identity keys
 * beside them are written from the same sign-in and change nothing on their own.
 * A `null` key is `localStorage.clear()`, which takes the credential with it.
 */
import { afterEach, describe, expect, it } from "bun:test";

import { isSessionChange, readStoredSession } from "./session-change";

/** A browser whose storage is a plain map, which is all either function reads. */
function stubStorage(seed: Record<string, string>): Map<string, string> {
  const store = new Map(Object.entries(seed));
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      removeItem: (key: string) => void store.delete(key),
    },
  });
  return store;
}

afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe("the news that another tab changed the session", () => {
  it("is the credential arriving or leaving", () => {
    expect(isSessionChange("auth_token")).toBe(true);
  });

  it("is the guest flag being set or cleared", () => {
    expect(isSessionChange("guest_mode")).toBe(true);
  });

  it("is the whole store being cleared", () => {
    expect(isSessionChange(null)).toBe(true);
  });

  it("is not the identity written beside the credential", () => {
    // These are the other five events of the same sign-in. Reacting to them
    // would ask the server the same question another five times.
    for (const key of ["user_id", "user_email", "user_role", "tenant_id", "tenant_name"]) {
      expect(isSessionChange(key)).toBe(false);
    }
  });

  it("is not a preference another tab happened to save", () => {
    for (const key of ["sidebar:state", "theme", "localization_prefs"]) {
      expect(isSessionChange(key)).toBe(false);
    }
  });
});

describe("the session the browser is holding", () => {
  it("is an account when a credential is there", () => {
    stubStorage({ auth_token: "jwt" });
    expect(readStoredSession()).toBe("account");
  });

  it("is a guest when the flag is set and no credential is there", () => {
    stubStorage({ guest_mode: "true" });
    expect(readStoredSession()).toBe("guest");
  });

  it("is nothing when neither is there", () => {
    stubStorage({});
    expect(readStoredSession()).toBe("none");
  });

  it("takes the credential over the guest flag, and clears the flag", () => {
    // The two are written by different tabs and read by two listeners in this
    // one. Whichever listener runs first has to reach the same answer, so the
    // rule is applied here rather than left to the order they registered in.
    const store = stubStorage({ auth_token: "jwt", guest_mode: "true" });
    expect(readStoredSession()).toBe("account");
    expect(store.has("guest_mode")).toBe(false);
  });
});
