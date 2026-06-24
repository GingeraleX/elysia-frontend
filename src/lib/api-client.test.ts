/**
 * api-client.test.ts — whose credential a request carries.
 *
 * The token lives in browser storage and more than one tab writes it: signing in
 * beside a tab that is already open replaces the credential without that tab
 * being reloaded. A client that copied the token once, at construction, kept
 * sending the copy — nothing at all, for a tab that had been a guest — so the
 * account's own calls went out unauthenticated while the rest of the app, which
 * reads storage through `getAuthToken`, had already moved on.
 *
 * The browser is stubbed: the client asks `typeof window` first and then reads
 * the bare `localStorage`, so both globals have to exist, and `fetch` is captured
 * rather than performed so the headers can be read.
 */
import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { ApiClient } from "@/lib/api-client";
import { clearStoredSession } from "@/lib/auth";

/** The headers of the request the client last made. */
let sent: Record<string, string> = {};

function stubBrowser(seed: Record<string, string> = {}): void {
  const entries = new Map(Object.entries(seed));
  const store = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key),
    clear: () => entries.clear(),
  };

  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: store },
    configurable: true,
  });
  Object.defineProperty(globalThis, "navigator", {
    value: { language: "en-US" },
    configurable: true,
  });
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent = (init.headers ?? {}) as Record<string, string>;
    return {
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({}),
    };
  }) as unknown as typeof fetch;
}

beforeEach(() => {
  stubBrowser();
  sent = {};
});

afterAll(() => {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "localStorage");
});

describe("the credential a request carries", () => {
  it("is the one in storage now, not the one at construction", async () => {
    const client = new ApiClient("http://backend.test");
    // What a second tab's sign-in does to the storage this tab shares.
    localStorage.setItem("auth_token", "token-from-the-other-tab");

    await client.request("/db/user-a/saved_trees");

    expect(sent.Authorization).toBe("Bearer token-from-the-other-tab");
  });

  it("is gone once the session has been cleared", async () => {
    stubBrowser({ auth_token: "token-that-expired" });
    const client = new ApiClient("http://backend.test");

    clearStoredSession();
    await client.request("/db/user-a/saved_trees");

    expect(sent.Authorization).toBeUndefined();
  });

  it("is written where the rest of the app reads it when a sign-in sets it", async () => {
    const client = new ApiClient("http://backend.test");

    client.setAuthToken("token-from-this-tab");
    await client.request("/db/user-a/saved_trees");

    expect(localStorage.getItem("auth_token")).toBe("token-from-this-tab");
    expect(sent.Authorization).toBe("Bearer token-from-this-tab");
  });
});
