import { beforeEach, describe, expect, it, mock } from "bun:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";

let getResult: { data: unknown; error: unknown };
let approveResult: { data: unknown; error: unknown };
let cancelResult: { data: unknown; error: unknown };
let undoResult: { data: unknown; error: unknown };
let decidedId = "";
const get = mock(async () => getResult);
const approvePost = mock(async () => approveResult);
const cancelPost = mock(async () => cancelResult);
const undoPost = mock(async () => undoResult);
// Eden exposes the collection GET on `writes` and the param routes through a
// call: api.erp.writes.get(...) and api.erp.writes({ id }).approve.post(...).
const writes = Object.assign(
  (params: { id: string }) => {
    decidedId = params.id;
    return {
      approve: { post: approvePost },
      cancel: { post: cancelPost },
      undo: { post: undoPost },
    };
  },
  { get },
);
void mock.module("@/lib/eden", () => ({ api: { erp: { writes } } }));
void mock.module("@/lib/auth-headers", () => ({
  authHeaders: () => ({ Authorization: "Bearer test-session" }),
  localeHeaders: () => ({ "Accept-Language": "it" }),
}));
const { decodeErpWriteProposal, erpWritesQuery, erpWritesKeys, erpDecisionMutationOptions } =
  await import("./erp-writes");

const headers = { headers: { Authorization: "Bearer test-session" } };
// A decision carries the interface language too: the undo route builds the
// reverse proposal's summary in it, server-side.
const decisionHeaders = {
  headers: { Authorization: "Bearer test-session", "Accept-Language": "it" },
};

/** A proposal as the REST route returns it: the query parsed, the result typed by status. */
function wire(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "w1",
    connectionId: "odoo",
    model: "project.task",
    method: "create",
    summary: "Add a todo",
    status: "pending",
    query: { method: "create", model: "project.task", vals: { name: "Todo" } },
    result: null,
    createdAt: "2026-11-14T00:00:00.000Z",
    expiresAt: "2026-11-15T00:00:00.000Z",
    decidedAt: null,
    undoOf: null,
    ...overrides,
  };
}

beforeEach(() => {
  get.mockClear();
  approvePost.mockClear();
  cancelPost.mockClear();
  undoPost.mockClear();
  decidedId = "";
  getResult = { data: { writes: [wire()], decided: [] }, error: null };
  approveResult = {
    data: {
      write: wire({
        status: "executed",
        result: { ids: [136] },
        decidedAt: "2026-11-14T01:00:00.000Z",
      }),
    },
    error: null,
  };
  cancelResult = {
    data: { write: wire({ status: "discarded", decidedAt: "2026-11-14T01:00:00.000Z" }) },
    error: null,
  };
  // Undo stages a fresh pending proposal that reverses w1; it does not execute.
  undoResult = {
    data: { write: wire({ id: "w9", method: "write", summary: "Undo: Add a todo", undoOf: "w1" }) },
    error: null,
  };
});

describe("ERP write proposals", () => {
  it("keys the queue by conversation and asks the backend for that conversation only", async () => {
    const client = new QueryClient();
    await client.fetchQuery(erpWritesQuery("conv-1"));
    expect(get).toHaveBeenCalledWith({ ...headers, query: { conversation: "conv-1" } });
    expect([...erpWritesQuery("conv-1").queryKey]).toEqual(["erp", "writes", "conv-1"]);
    expect([...erpWritesQuery("conv-2").queryKey]).toEqual(["erp", "writes", "conv-2"]);
    client.clear();
  });

  it("retries a failed queue read instead of freezing the card until a reload", async () => {
    // One refused read used to leave the card on whatever it last knew: a
    // proposal staged afterwards stayed invisible until the page was reloaded.
    const client = new QueryClient();
    get.mockRejectedValueOnce(new Error("socket hang up"));
    const queue = await client.fetchQuery(erpWritesQuery("conv-1"));
    expect(queue.pending.length + queue.decided.length).toBeGreaterThan(0);
    client.clear();
  });

  it("reads the caller's pending queue and decided trace through authenticated Eden", async () => {
    const client = new QueryClient();
    const queue = await client.fetchQuery(erpWritesQuery("conv-1"));
    expect(get).toHaveBeenCalledWith({ ...headers, query: { conversation: "conv-1" } });
    expect(queue.pending).toEqual([
      {
        id: "w1",
        connectionId: "odoo",
        model: "project.task",
        method: "create",
        summary: "Add a todo",
        status: "pending",
        vals: { name: "Todo" },
        targetIds: [],
        ids: [],
        records: [],
        errorCode: null,
        createdAt: "2026-11-14T00:00:00.000Z",
        expiresAt: "2026-11-15T00:00:00.000Z",
        decidedAt: null,
        undoOf: null,
      },
    ]);
    expect(queue.decided).toEqual([]);
    client.clear();
  });

  it("decodes the decided trace the backend persists, dropping what it cannot read", async () => {
    getResult = {
      data: {
        writes: [],
        decided: [
          wire({
            status: "executed",
            result: { ids: [136] },
            decidedAt: "2026-11-14T01:00:00.000Z",
          }),
          wire({ id: "w2", status: "discarded", decidedAt: "2026-11-14T02:00:00.000Z" }),
          "junk",
        ],
      },
      error: null,
    };
    const client = new QueryClient();
    const queue = await client.fetchQuery(erpWritesQuery("conv-1"));
    expect(queue.pending).toEqual([]);
    expect(queue.decided.map((p) => p.id)).toEqual(["w1", "w2"]);
    expect(queue.decided[0]?.status).toBe("executed");
    expect(queue.decided[0]?.ids).toEqual([136]);
    expect(queue.decided[1]?.status).toBe("discarded");
    client.clear();
  });

  it("constructs each proposal from the wire, dropping what it cannot read", () => {
    expect(decodeErpWriteProposal(null)).toBeNull();
    expect(decodeErpWriteProposal({ id: "w1" })).toBeNull();
    expect(decodeErpWriteProposal(wire({ status: "nonsense" }))).toBeNull();
    const executed = decodeErpWriteProposal(
      wire({ status: "executed", result: { ids: [136, "junk", 7] } }),
    );
    expect(executed?.ids).toEqual([136, 7]);
    expect(executed?.errorCode).toBeNull();
    const failed = decodeErpWriteProposal(wire({ status: "failed", result: "access_denied" }));
    expect(failed?.ids).toEqual([]);
    expect(failed?.errorCode).toBe("access_denied");
    expect(decodeErpWriteProposal(wire())?.undoOf).toBeNull();
    expect(decodeErpWriteProposal(wire({ undoOf: "w1" }))?.undoOf).toBe("w1");
    expect(decodeErpWriteProposal(wire({ undoOf: 42 }))?.undoOf).toBeNull();
  });

  it("keeps the read-back records, dropping any that are not objects", () => {
    const decoded = decodeErpWriteProposal(
      wire({
        status: "executed",
        result: { ids: [136] },
        records: [{ id: 136, display_name: "Todo" }, "junk", 42, null],
      }),
    );
    expect(decoded?.records).toEqual([{ id: 136, display_name: "Todo" }]);
    expect(decodeErpWriteProposal(wire())?.records).toEqual([]);
  });

  it("keeps the staged fields so the card can show what the write will input", () => {
    const decoded = decodeErpWriteProposal(
      wire({
        method: "write",
        query: {
          method: "write",
          model: "project.task",
          ids: [18, 4],
          vals: {
            name: "Demo Project",
            active: true,
            priority: 2,
            parent_id: null,
            tag_ids: [1, 7],
            junk: { nested: "object" },
          },
        },
      }),
    );
    expect(decoded?.vals).toEqual({
      name: "Demo Project",
      active: true,
      priority: 2,
      parent_id: null,
      tag_ids: [1, 7],
    });
    expect(decoded?.targetIds).toEqual([18, 4]);
  });

  it("reads an absent or unreadable query as no staged fields, not a crash", () => {
    expect(decodeErpWriteProposal(wire({ query: undefined }))?.vals).toEqual({});
    expect(decodeErpWriteProposal(wire({ query: "junk" }))?.vals).toEqual({});
    expect(decodeErpWriteProposal(wire())?.targetIds).toEqual([]);
  });

  it("approves a proposal by id and invalidates the queue only after it succeeds", async () => {
    const client = new QueryClient();
    client.setQueryData(erpWritesKeys.all(), []);
    const mutation = new MutationObserver(client, erpDecisionMutationOptions(client, "approve"));
    const decided = await mutation.mutate("w1");
    expect(decidedId).toBe("w1");
    expect(approvePost).toHaveBeenCalledWith({}, decisionHeaders);
    expect(decided.status).toBe("executed");
    expect(decided.ids).toEqual([136]);
    expect(client.getQueryState(erpWritesKeys.all())?.isInvalidated).toBe(true);
    client.clear();
  });

  it("cancels a proposal by id through the cancel route", async () => {
    const client = new QueryClient();
    const mutation = new MutationObserver(client, erpDecisionMutationOptions(client, "cancel"));
    const decided = await mutation.mutate("w1");
    expect(decidedId).toBe("w1");
    expect(cancelPost).toHaveBeenCalledWith({}, decisionHeaders);
    expect(approvePost).not.toHaveBeenCalled();
    expect(decided.status).toBe("discarded");
    client.clear();
  });

  it("stages the reverse of an executed write through the undo route, then refreshes", async () => {
    const client = new QueryClient();
    client.setQueryData(erpWritesKeys.all(), []);
    const mutation = new MutationObserver(client, erpDecisionMutationOptions(client, "undo"));
    const staged = await mutation.mutate("w1");
    expect(decidedId).toBe("w1");
    expect(undoPost).toHaveBeenCalledWith({}, decisionHeaders);
    expect(approvePost).not.toHaveBeenCalled();
    expect(cancelPost).not.toHaveBeenCalled();
    expect(staged.status).toBe("pending");
    expect(staged.undoOf).toBe("w1");
    expect(client.getQueryState(erpWritesKeys.all())?.isInvalidated).toBe(true);
    client.clear();
  });

  it("does not invalidate the queue after a refused decision", async () => {
    approveResult = { data: null, error: { status: 403, value: { error: "forbidden" } } };
    const client = new QueryClient();
    client.setQueryData(erpWritesKeys.all(), []);
    const mutation = new MutationObserver(client, erpDecisionMutationOptions(client, "approve"));
    await expect(mutation.mutate("w1")).rejects.toThrow();
    expect(client.getQueryState(erpWritesKeys.all())?.isInvalidated).toBe(false);
    client.clear();
  });
});
