import { describe, it, expect, beforeEach, mock } from "bun:test";

/**
 * The list call's refusal path.
 *
 * The page used to render a refusal as an empty collection list, so "you may not
 * read this tenant" and "this tenant has nothing" looked identical to the user.
 * Eden hands back the route's own body, so the code has to be read out of an
 * `unknown` — these cases pin which string ends up in `CollectionsResult.error`
 * and prove the transport is not called when there is no id to call it with.
 */

interface EdenReply {
  data: unknown;
  error: unknown;
}

let listReply: EdenReply = { data: null, error: null };
let guestReply: EdenReply = { data: null, error: null };
const listCalls: string[] = [];

void mock.module("@/lib/eden", () => ({
  api: {
    collections: ({ user_id }: { user_id: string }) => {
      listCalls.push(user_id);
      return { list: { get: async () => listReply } };
    },
    guest: {
      collections: { get: async () => guestReply },
    },
  },
}));

const { getCollectionsResult, getGuestCollectionsResult } = await import(
  "@/app/api/get-collections"
);

const row = {
  name: "Invoices",
  display_name: "Invoices",
  record_count: 3,
  embedder_provider: "local",
  embedder_model: "Xenova/all-MiniLM-L6-v2",
  processed: true,
};

beforeEach(() => {
  listReply = { data: null, error: null };
  guestReply = { data: null, error: null };
  listCalls.length = 0;
});

describe("getCollectionsResult", () => {
  it("maps the rows and reports no error", async () => {
    listReply = { data: { collections: [row] }, error: null };

    const result = await getCollectionsResult("user-a");

    expect(result.error).toBeNull();
    expect(result.collections.map((c) => c.name)).toEqual(["Invoices"]);
    expect(result.collections[0].total).toBe(3);
    expect(listCalls).toEqual(["user-a"]);
  });

  it("surfaces the backend's refusal code instead of an empty list", async () => {
    listReply = { data: null, error: { error: "tenant_mismatch", message: "Not allowed" } };

    const result = await getCollectionsResult("user-a");

    // `error` is what the workspace renders next to the empty list.
    expect(result.error).toBe("tenant_mismatch");
    expect(result.collections).toEqual([]);
  });

  it("falls back to `request_failed` when the failure carries no code", async () => {
    listReply = { data: null, error: "network down" };

    const result = await getCollectionsResult("user-a");

    expect(result.error).toBe("request_failed");
  });

  it("does not call the API without an id, and is not an error", async () => {
    const result = await getCollectionsResult(null);

    expect(result).toEqual({ collections: [], error: null });
    expect(listCalls).toEqual([]);
  });

  it("treats a body that is not an object as empty, not as a refusal", async () => {
    listReply = { data: "ok", error: null };

    const result = await getCollectionsResult("user-a");

    expect(result).toEqual({ collections: [], error: null });
  });
});

describe("getGuestCollectionsResult", () => {
  it("reads the showcase tenant through the guest endpoint", async () => {
    guestReply = { data: { collections: [row] }, error: null };

    const result = await getGuestCollectionsResult();

    expect(result.error).toBeNull();
    expect(result.collections.map((c) => c.name)).toEqual(["Invoices"]);
  });

  it("surfaces a guest refusal too", async () => {
    guestReply = { data: null, error: { message: "forbidden" } };

    const result = await getGuestCollectionsResult();

    expect(result.error).toBe("forbidden");
  });
});
