import { describe, expect, it } from "bun:test";

/**
 * Eden clients against a running backend.
 *
 * The migration replaced hand-written `fetch` clients with Eden, and typecheck
 * proves the call shapes compile — not that they reach a live route and decode.
 * These tests import the real `lib/eden` client, point it at a backend URL and
 * call the migrated groups.
 *
 * Skipped unless `E2E_BACKEND_URL` is set, because it needs a booted server:
 *
 *   E2E_BACKEND_URL=http://127.0.0.1:8099 bun test tests/e2e
 *
 * The pages themselves (React) are not exercised here; this is the boundary the
 * pages call through.
 */

const base = process.env.E2E_BACKEND_URL;
const live = base ? describe : describe.skip;

const GUEST = "guest";
const ACCOUNT = "7fe56808-1456-4adb-8085-821bd5b5f809";

/** Set the base URL before `lib/eden` is evaluated, then import it. */
async function client() {
  process.env.NEXT_PUBLIC_API_URL = base;
  const { api, backendBaseUrl } = await import("../../lib/eden");
  return { api, backendBaseUrl: backendBaseUrl() };
}

live("Eden clients against a live backend", () => {
  it("resolves the backend base URL from the environment", async () => {
    const { backendBaseUrl } = await client();
    expect(backendBaseUrl).toBe(base);
  });

  it("collections: lists the showcase tenant's collections", async () => {
    const { api } = await client();
    const response = await api.collections({ user_id: GUEST }).list.get();
    expect(response.status).toBe(200);
    expect(response.error).toBeNull();
    expect(Array.isArray((response.data as { collections?: unknown[] }).collections)).toBe(true);
  });

  it("conversations: loads the guest tree", async () => {
    const { api } = await client();
    const response = await api.db({ user_id: GUEST }).saved_trees.get();
    expect(response.status).toBe(200);
    expect(response.data).toBeTruthy();
  });

  it("settings: reads the owner settings", async () => {
    const { api } = await client();
    const response = await api.settings.owner.get();
    expect(response.status).toBe(200);
    expect(response.error).toBeNull();
  });

  it("theme: reads the active theme", async () => {
    const { api } = await client();
    const response = await api.settings.theme.active.get();
    expect(response.status).toBe(200);
    expect(response.data).toBeTruthy();
  });

  it("refuses a foreign account without a token, the way the UI expects", async () => {
    // The migrated client must surface the backend's refusal, not throw: screens
    // render `error` inline.
    const { api } = await client();
    const response = await api.collections({ user_id: ACCOUNT }).list.get();
    expect(response.status).toBe(403);
    expect(response.data).toBeNull();
    expect(JSON.stringify(response.error)).toContain("tenant_mismatch");
  });
});
