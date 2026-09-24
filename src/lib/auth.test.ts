/**
 * auth.test.ts — what the app keeps, and what it forgets.
 *
 * The browser storage is the app's own memory of the caller, and two
 * different questions are asked of it: "who is signed in?" (the token and the
 * identity it opens) and "is this a guest?" (the flag). The two must not
 * contradict each other — the session identity layer reads "guest" as "no
 * token", so a token left behind next to the guest flag made the guest run as
 * the previous account, and an expired one made the next tenant-scoped call
 * answer 401.
 *
 * The storage is stubbed: the helpers ask `typeof window` first and then read
 * the bare `localStorage`, so both globals have to exist.
 */
import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { clearStoredAccount, clearStoredSession, writeStoredSession } from "@/lib/auth";

/** The keys the app writes, and what each of them holds in a signed-in state. */
const SIGNED_IN: Record<string, string> = {
  auth_token: "token-123",
  user_id: "user-a",
  user_email: "a@example.com",
  user_role: "MEMBER",
  tenant_id: "tenant-a",
  tenant_name: "Acme",
  guest_mode: "true",
};

/** A localStorage that behaves like the browser's, in memory. */
function stubStorage(seed: Record<string, string> = SIGNED_IN): void {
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
}

/** Put the globals back the way the runtime had them. */
function restoreGlobals(): void {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "localStorage");
}

beforeEach(() => {
  stubStorage();
});

afterAll(() => {
  restoreGlobals();
});

describe("clearStoredAccount", () => {
  it("drops the credential and the identity it opened", () => {
    stubStorage();

    clearStoredAccount();

    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(localStorage.getItem("user_id")).toBeNull();
    expect(localStorage.getItem("user_email")).toBeNull();
    expect(localStorage.getItem("user_role")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(localStorage.getItem("tenant_name")).toBeNull();
  });

  it("keeps the guest flag, because the guest is what remains", () => {
    // The guest flag is not part of the account: it is what the caller
    // becomes instead of one. Clearing it here would drop the guest back to
    // the sign-in screen.
    stubStorage();

    clearStoredAccount();

    expect(localStorage.getItem("guest_mode")).toBe("true");
  });
});

describe("clearStoredSession", () => {
  it("drops everything the app wrote, the guest flag included", () => {
    stubStorage();

    clearStoredSession();

    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(localStorage.getItem("user_id")).toBeNull();
    expect(localStorage.getItem("user_email")).toBeNull();
    expect(localStorage.getItem("user_role")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(localStorage.getItem("tenant_name")).toBeNull();
    expect(localStorage.getItem("guest_mode")).toBeNull();
  });
});

describe("writeStoredSession", () => {
  it("writes the identity the server confirmed", () => {
    stubStorage({});

    writeStoredSession({
      id: "user-b",
      email: "b@example.com",
      role: "ADMIN",
      tenantId: "tenant-b",
      tenantName: "Beta",
    });

    expect(localStorage.getItem("user_id")).toBe("user-b");
    expect(localStorage.getItem("user_email")).toBe("b@example.com");
    expect(localStorage.getItem("user_role")).toBe("ADMIN");
    expect(localStorage.getItem("tenant_id")).toBe("tenant-b");
    expect(localStorage.getItem("tenant_name")).toBe("Beta");
  });

  it('writes an account without a tenant as an empty tenant, not as "null"', () => {
    // The backend answers `null` for an account that has no tenant yet, and
    // the string "null" is not a tenant.
    stubStorage({});

    writeStoredSession({
      id: "user-c",
      email: "c@example.com",
      role: "MEMBER",
      tenantId: "",
    });

    expect(localStorage.getItem("tenant_id")).toBe("");
  });

  it("drops a tenant name it does not know, rather than keeping the old one", () => {
    // A login as a different account must not leave the previous account's
    // tenant name behind.
    stubStorage({});

    writeStoredSession({
      id: "user-d",
      email: "d@example.com",
      role: "MEMBER",
      tenantId: "tenant-d",
    });

    expect(localStorage.getItem("tenant_name")).toBeNull();
  });
});
