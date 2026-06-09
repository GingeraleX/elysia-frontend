import { describe, it, expect, beforeEach, mock } from "bun:test";
import { at } from "@/lib/narrow";

/**
 * The list call's refusal path.
 *
 * The page used to render a refusal as an empty collection list, so "you may not
 * read this tenant" and "this tenant has nothing" looked identical to the user.
 *
 * The error envelope matters as much as the code: Eden returns `{ status, value }`
 * and keeps the parsed body in `value`, so a test that hands `{ error: ... }`
 * straight to the reader passes while the browser shows `[object Object]` — which
 * is precisely what happened the first time.
 */

interface EdenReply {
  data: unknown;
  error: unknown;
}

/**
 * A refusal as Eden delivers it: an `Error` whose message is the *stringified*
 * body, carrying the status and the parsed body in `value`.
 *
 * Reproducing that detail is the point — a plain `{ error: ... }` object is not
 * what arrives at runtime, and tests built on it stayed green while the screen
 * showed `[object Object]`.
 */
const edenRefusal = (body: Record<string, unknown>, status = 403) =>
  Object.assign(new Error(String(body)), { status, value: body });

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

const { getCollectionsResult, getGuestCollectionsResult } =
  await import("@/lib/api/get-collections");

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
    expect(at(result.collections).total).toBe(3);
    expect(listCalls).toEqual(["user-a"]);
  });

  it("surfaces the backend's refusal code instead of an empty list", async () => {
    listReply = {
      data: null,
      error: edenRefusal({ error: "tenant_mismatch", message: "Not allowed" }),
    };

    const result = await getCollectionsResult("user-a");

    // `error` is what the workspace renders next to the empty list.
    expect(result.error).toBe("tenant_mismatch");
    expect(result.collections).toEqual([]);
  });

  it("never shows the stringified body Eden puts on the error", async () => {
    listReply = { data: null, error: edenRefusal({ error: "tenant_mismatch" }) };

    const result = await getCollectionsResult("user-a");

    // `EdenFetchError.message` is `String(value)`, so reading it renders
    // "[object Object]" in the UI instead of the refusal.
    expect(result.error).not.toBe("[object Object]");
    expect(result.error).toBe("tenant_mismatch");
  });

  it("names the status when the refusal carries no code", async () => {
    listReply = { data: null, error: { status: 503 } };

    const result = await getCollectionsResult("user-a");

    expect(result.error).toBe("HTTP 503");
  });

  it("falls back to `request_failed` when there is no Eden error shape at all", async () => {
    listReply = { data: null, error: "network down" };

    const result = await getCollectionsResult("user-a");

    expect(result.error).toBe("Request failed");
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
    guestReply = { data: null, error: edenRefusal({ message: "forbidden" }) };

    const result = await getGuestCollectionsResult();

    expect(result.error).toBe("forbidden");
  });
});
