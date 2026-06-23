import { describe, expect, it } from "bun:test";
import { resolveWorkspacePage, WORKSPACE_PAGES } from "./page-resolution";

/**
 * Characterization for the workspace's page resolution.
 *
 * The sign-in view used to be a page like any other, so the address that
 * survived the login redirect for a tick (?page=login, still in Next's
 * searchParams after history.replaceState wrote ?page=chat) rendered the
 * login card inside the workspace — over the chat view's blob — until the
 * router caught up. The rule below is what makes that address resolve to
 * chat for an account, while a guest keeps it: the quota dialog sends
 * guests to the sign-in view to upgrade.
 */

describe("resolveWorkspacePage", () => {
  it("folds the sign-in address into chat for a signed-in account", () => {
    // The reported flash: login() replaceState'd ?page=chat, the router's
    // copy of the address still said login, and the workspace painted the
    // sign-in card where the chat blob belongs.
    expect(resolveWorkspacePage("login", true)).toBe("chat");
  });

  it("keeps the sign-in address for a guest", () => {
    // The quota dialog's "sign in" sends a guest here to upgrade; folding it
    // would bounce them straight back to chat.
    expect(resolveWorkspacePage("login", false)).toBe("login");
  });

  it("passes every known workspace page through, account or guest", () => {
    for (const page of WORKSPACE_PAGES) {
      if (page === "login") continue;
      expect(resolveWorkspacePage(page, true)).toBe(page);
      expect(resolveWorkspacePage(page, false)).toBe(page);
    }
  });

  it("falls back to chat for an unknown page", () => {
    expect(resolveWorkspacePage("nonsense", true)).toBe("chat");
    expect(resolveWorkspacePage("nonsense", false)).toBe("chat");
  });

  it("is idempotent: a resolved page survives a second resolution", () => {
    // The address effect re-runs on every navigation and session change;
    // re-resolving an already-resolved page must not drift.
    for (const page of [...WORKSPACE_PAGES, "nonsense"]) {
      for (const hasAccount of [true, false]) {
        const once = resolveWorkspacePage(page, hasAccount);
        expect(resolveWorkspacePage(once, hasAccount)).toBe(once);
      }
    }
  });
});
