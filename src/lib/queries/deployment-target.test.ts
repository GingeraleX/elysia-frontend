/**
 * deployment-target.test.ts — the deployment tier's per-tenant threading.
 *
 * Logging is per-tenant, so an OWNER inspecting another tenancy edits THAT
 * tenant's policy by naming its account in the query. As with the mode client,
 * Eden's `treaty` reads `options.query`; a `$query` key is dropped and the write
 * lands on the caller's own tenant. These cases pin the target's cache key and
 * the request shape, and that the caller's own read carries no query at all.
 */
import { beforeEach, describe, expect, it, mock } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

let getResult: { data: unknown; error: unknown };
const get = mock(async () => getResult);
const patch = mock(async () => getResult);
void mock.module("@/lib/eden", () => ({
  api: { settings: { owner: { get, patch } } },
}));
const headers = { Authorization: "Bearer test-session" };
void mock.module("@/lib/auth-headers", () => ({ authHeaders: () => headers }));
const { deploymentSettingsQuery } = await import("./settings");

beforeEach(() => {
  get.mockClear();
  getResult = { data: { success: true, settings: { loggingLevel: "warn" } }, error: null };
});

describe("the deployment target cache key", () => {
  it("names the target, so two tenancies never share one entry", () => {
    expect([...deploymentSettingsQuery("owner-1", "user-b").queryKey]).toEqual([
      "settings",
      "owner",
      "deployment",
      "owner-1",
      "user-b",
    ]);
    expect(deploymentSettingsQuery("owner-1", "user-b").queryKey).not.toEqual(
      deploymentSettingsQuery("owner-1").queryKey,
    );
  });
});

describe("the deployment target request", () => {
  it("reads the caller's own policy with headers and no query", async () => {
    const client = new QueryClient();
    await client.fetchQuery(deploymentSettingsQuery("owner-1"));
    expect(get).toHaveBeenCalledWith({ headers });
    client.clear();
  });

  it("names the target account in `query`, the key treaty reads", async () => {
    const client = new QueryClient();
    await client.fetchQuery(deploymentSettingsQuery("owner-1", "user-b"));
    expect(get).toHaveBeenCalledWith({ headers, query: { user_id: "user-b" } });
    client.clear();
  });
});
