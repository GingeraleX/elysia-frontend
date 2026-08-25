import { afterAll, describe, expect, it } from "bun:test";
import { ensureBackend } from "./fixture";

/**
 * Eden clients against a real backend.
 *
 * The migration replaced hand-written `fetch` clients with Eden, and typecheck
 * only proves the call shapes compile. This suite imports the real `lib/eden`
 * client and calls the migrated groups against a server it started itself (see
 * `fixture.ts`): the root gate runs it, so a route that stops answering fails a
 * gate instead of rotting.
 *
 * When Postgres or Weaviate is not reachable the suite skips and says which one,
 * because booting the backend would fail for a reason unrelated to the contract.
 * An explicit `E2E_BACKEND_URL` is never skipped — a target that does not answer
 * is a broken pipeline.
 */

const fixture = await ensureBackend();

if (fixture.status === "skipped") {
  console.warn(`[e2e] skipped: ${fixture.reason}`);
}

const live = fixture.status === "ready" ? describe : describe.skip;
const base = fixture.baseUrl;

/** A device fingerprint: not an account, so it resolves to the guest scope. */
const GUEST = "guest";

/** Set the base URL before the client is used, then import it. */
async function client() {
  process.env.API_BASE_URL = base;
  const { api } = await import("../../src/lib/eden");
  const { apiBase } = await import("../../src/lib/api-base");
  return { api, apiBase: apiBase() };
}

live("Eden clients against a live backend", () => {
  afterAll(async () => {
    await fixture.stop();
  });

  it("resolves the backend base URL from the environment", async () => {
    const { apiBase } = await client();
    expect(apiBase).toBe(base);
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

  it("settings: serves a guest their read-only defaults", async () => {
    const { api } = await client();
    const response = await api.settings.user({ userId: GUEST }).get();
    expect(response.status).toBe(200);
    expect(response.error).toBeNull();
  });

  it("settings: refuses the owner overview without a token", async () => {
    const { api } = await client();
    const response = await api.settings.owner.get();
    expect(response.status).toBe(403);
    expect(response.data).toBeNull();
  });

  it("theme: reads the active theme", async () => {
    const { api } = await client();
    const response = await api.settings.theme.active.get();
    expect(response.status).toBe(200);
    expect(response.data).toBeTruthy();
  });

  const refuse = fixture.knownAccountId ? it : it.skip;
  refuse("refuses a foreign account without a token, the way the UI expects", async () => {
    // The migrated client must surface the backend's refusal, not throw: screens
    // render `error` inline.
    const { api } = await client();
    const response = await api
      .collections({ user_id: fixture.knownAccountId ?? "none" })
      .list.get();
    expect(response.status).toBe(403);
    expect(response.data).toBeNull();
    expect(JSON.stringify(response.error)).toContain("tenant_mismatch");
  });
});
