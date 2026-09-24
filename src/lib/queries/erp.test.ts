import { beforeEach, describe, expect, it, mock } from "bun:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { defaultErpSettings } from "@enviria/contracts";

let getResult: { data: unknown; error: unknown };
let patchResult: { data: unknown; error: unknown };
let postResult: { data: unknown; error: unknown };
const get = mock(async () => getResult);
const patch = mock(async () => patchResult);
const post = mock(async () => postResult);
void mock.module("@/lib/eden", () => ({
  api: { settings: { owner: { erp: { get, patch, test: { post } } } } },
}));
void mock.module("@/lib/auth-headers", () => ({
  authHeaders: () => ({ Authorization: "Bearer test-session" }),
}));
let adminUsers: Array<{ id: string; tenantId: string | null }> = [];
void mock.module("@/lib/api/admin-users", () => ({
  getAdminUsers: async () => ({ success: true, users: adminUsers }),
}));
const {
  erpQuery,
  erpKeys,
  erpUsersQuery,
  erpMutationOptions,
  testErpConnection,
  decodeErpSettings,
} = await import("./erp");

beforeEach(() => {
  get.mockClear();
  patch.mockClear();
  post.mockClear();
  getResult = { data: { erp: defaultErpSettings() }, error: null };
  patchResult = { data: { erp: defaultErpSettings() }, error: null };
  postResult = { data: { success: true, userId: 7, companyIds: [1] }, error: null };
  adminUsers = [];
});

describe("owner ERP queries", () => {
  it("reads through authenticated Eden and rejects malformed responses rather than replacing settings", async () => {
    const client = new QueryClient();
    expect(await client.fetchQuery(erpQuery("owner-1"))).toEqual(defaultErpSettings());
    expect(get).toHaveBeenCalledWith({ headers: { Authorization: "Bearer test-session" } });
    expect(() => decodeErpSettings({})).toThrow();
    client.clear();
  });

  it("PATCHes the whole ERP envelope and invalidates the owner query only after saving", async () => {
    const client = new QueryClient();
    client.setQueryData(erpKeys.settings("owner-1"), defaultErpSettings());
    const mutation = new MutationObserver(client, erpMutationOptions(client, "owner-1"));
    await mutation.mutate(defaultErpSettings());
    expect(patch).toHaveBeenCalledWith(
      { erp: defaultErpSettings() },
      { headers: { Authorization: "Bearer test-session" } },
    );
    expect(client.getQueryState(erpKeys.settings("owner-1"))?.isInvalidated).toBe(true);
    client.clear();
  });

  it("reports denied access without retaining the server's potentially sensitive error envelope", async () => {
    const reflectedValue = crypto.randomUUID();
    getResult = { data: null, error: { status: 403, value: { detail: reflectedValue } } };
    const client = new QueryClient();
    await expect(client.fetchQuery(erpQuery("owner"))).rejects.toThrow("settings.erp.accessDenied");
    expect(JSON.stringify(client.getQueryState(erpKeys.settings("owner"))?.error)).not.toContain(
      reflectedValue,
    );
    client.clear();
  });

  it("does not invalidate saved settings after a failed PATCH", async () => {
    patchResult = { data: null, error: { status: 400, value: { message: "invalid body" } } };
    const client = new QueryClient();
    client.setQueryData(erpKeys.settings("owner"), defaultErpSettings());
    const mutation = new MutationObserver(client, erpMutationOptions(client, "owner"));
    await expect(mutation.mutate(defaultErpSettings())).rejects.toThrow(
      "settings.erp.requestFailed",
    );
    expect(client.getQueryState(erpKeys.settings("owner"))?.isInvalidated).toBe(false);
    client.clear();
  });

  it("masks any key returned by a server before it enters the query cache", () => {
    const key = crypto.randomUUID();
    const erp = {
      connections: [
        {
          id: "c",
          name: "Silkode",
          provider: "odoo",
          enabled: false,
          endpoint: "",
          database: "",
          host: "",
          companyIds: [],
          limit: 20,
          models: [],
          credentials: [{ id: "k", name: "Sales", apiKey: key, userIds: [] }],
        },
      ],
      defaultConnectionId: "",
    };
    expect(decodeErpSettings({ erp }).connections[0]?.credentials[0]?.apiKey).toBe("****");
    for (const apiKey of ["****abcd", "****", ""]) {
      const masked = {
        ...erp,
        connections: erp.connections.map((connection) => ({
          ...connection,
          credentials: connection.credentials.map((credential) => ({ ...credential, apiKey })),
        })),
      };
      expect(decodeErpSettings({ erp: masked }).connections[0]?.credentials[0]?.apiKey).toBe(
        apiKey,
      );
    }
  });

  it("tests exactly the chosen credential without saving", async () => {
    const connection = {
      id: "c",
      name: "Silkode",
      provider: "odoo" as const,
      enabled: false,
      endpoint: "https://erp.example.test",
      database: "odoo",
      host: "",
      companyIds: [],
      limit: 20,
      models: [],
      credentials: [{ id: "key", name: "Sales", apiKey: "****", userIds: [] }],
    };
    expect(await testErpConnection({ connection, credentialId: "key" })).toEqual({
      success: true,
      userId: 7,
      companyIds: [1],
    });
    expect(post).toHaveBeenCalledWith(
      { connection, credentialId: "key" },
      { headers: { Authorization: "Bearer test-session" } },
    );
    expect(patch).not.toHaveBeenCalled();
    const key = crypto.randomUUID();
    postResult = { data: { success: false, error: `Odoo refused ${key}` }, error: null };
    const result = await testErpConnection({
      connection: {
        ...connection,
        credentials: [{ id: "key", name: "Sales", apiKey: key, userIds: [] }],
      },
      credentialId: "key",
    });
    expect(result).toEqual({ success: false, error: "Odoo refused [redacted]" });
    expect(patch).not.toHaveBeenCalled();
  });
});

describe("owner ERP targeting", () => {
  const headers = { Authorization: "Bearer test-session" };
  const connection = {
    id: "c",
    name: "Silkode",
    provider: "odoo" as const,
    enabled: true,
    endpoint: "https://erp.example.test",
    database: "odoo",
    host: "",
    companyIds: [1],
    limit: 20,
    models: ["sale.order"],
    credentials: [{ id: "key", name: "Sales", apiKey: "****", userIds: [] }],
  };

  it("names the target account in the read query and caches it separately", async () => {
    const client = new QueryClient();
    await client.fetchQuery(erpQuery("owner-1", "user-b"));
    expect(get).toHaveBeenCalledWith({ headers, query: { user_id: "user-b" } });
    expect(erpKeys.settings("owner-1", "user-b")).not.toEqual(erpKeys.settings("owner-1"));
    client.clear();
  });

  it("PATCHes the target tenant and invalidates only that target's cache", async () => {
    const client = new QueryClient();
    client.setQueryData(erpKeys.settings("owner-1", "user-b"), defaultErpSettings());
    client.setQueryData(erpKeys.settings("owner-1"), defaultErpSettings());
    const mutation = new MutationObserver(client, erpMutationOptions(client, "owner-1", "user-b"));
    await mutation.mutate(defaultErpSettings());
    expect(patch).toHaveBeenCalledWith(
      { erp: defaultErpSettings() },
      { headers, query: { user_id: "user-b" } },
    );
    expect(client.getQueryState(erpKeys.settings("owner-1", "user-b"))?.isInvalidated).toBe(true);
    expect(client.getQueryState(erpKeys.settings("owner-1"))?.isInvalidated).toBe(false);
    client.clear();
  });

  it("tests a credential against the target tenant", async () => {
    await testErpConnection({ connection, credentialId: "key" }, "user-b");
    expect(post).toHaveBeenCalledWith(
      { connection, credentialId: "key" },
      { headers, query: { user_id: "user-b" } },
    );
  });

  it("lists only the target tenant's users for assignment", async () => {
    adminUsers = [
      { id: "a", tenantId: "tenant-a" },
      { id: "b", tenantId: "tenant-b" },
      { id: "c", tenantId: null },
    ];
    const client = new QueryClient();
    expect(
      (await client.fetchQuery(erpUsersQuery("owner-1", "tenant-b"))).map((user) => user.id),
    ).toEqual(["b"]);
    // No target keeps the whole deployment list, as the owner's own view always has.
    expect(await client.fetchQuery(erpUsersQuery("owner-1"))).toHaveLength(3);
    client.clear();
  });
});
