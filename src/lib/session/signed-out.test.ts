/**
 * Characterization for the notice a sign-out leaves for the landing page.
 *
 * The sign-out crosses a document boundary — the workspace is replaced by the
 * landing page — so the confirmation that the sign-out happened has to travel
 * with it. It travels in the tab's own storage rather than in the address,
 * because the landing page's address is a canonical, shared, indexed one.
 */

import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { rememberSignOut, SIGN_OUT_NOTICE_KEY, takeSignOutNotice } from "./signed-out";

/** A sessionStorage that behaves like the browser's, in memory. */
function stubSessionStorage(): Map<string, string> {
  const entries = new Map<string, string>();

  const store = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key),
  };

  Object.defineProperty(globalThis, "sessionStorage", { value: store, configurable: true });
  Object.defineProperty(globalThis, "window", {
    value: { sessionStorage: store },
    configurable: true,
  });

  return entries;
}

beforeEach(() => {
  stubSessionStorage();
});

afterAll(() => {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "sessionStorage");
});

describe("rememberSignOut", () => {
  it("leaves the notice where the landing page will find it", () => {
    rememberSignOut("account");

    expect(sessionStorage.getItem(SIGN_OUT_NOTICE_KEY)).toBe("account");
  });

  it("is inert outside a browser", () => {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "sessionStorage");

    expect(() => rememberSignOut("account")).not.toThrow();
  });
});

describe("takeSignOutNotice", () => {
  it("reports the sign-out that happened", () => {
    rememberSignOut("account");

    expect(takeSignOutNotice()).toBe("account");
  });

  it("tells a guest leaving guest mode from an account signing out", () => {
    rememberSignOut("guest");

    expect(takeSignOutNotice()).toBe("guest");
  });

  it("clears the notice, so a refresh does not repeat it", () => {
    // The notice describes one sign-out, not the state of the tab: the landing
    // page must not raise it again on the next reload.
    rememberSignOut("account");
    takeSignOutNotice();

    expect(takeSignOutNotice()).toBeNull();
  });

  it("reports nothing when no sign-out happened", () => {
    expect(takeSignOutNotice()).toBeNull();
  });

  it("ignores a value it does not know", () => {
    // A stale entry from an older version of the application must not make the
    // landing page announce a sign-out that never happened.
    sessionStorage.setItem(SIGN_OUT_NOTICE_KEY, "something-else");

    expect(takeSignOutNotice()).toBeNull();
  });
});
