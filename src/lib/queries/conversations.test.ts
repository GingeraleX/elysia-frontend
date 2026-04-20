import { describe, it, expect, beforeEach, mock } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

/**
 * The persisted transcript boundary.
 *
 * `load_tree` answers with rows the backend wrote from the same `Message` shape
 * this app imports, and the reader used to hand the whole envelope over as
 * `data as unknown as ConversationPayload`. Nothing was checked, so anything the
 * route returned — a number, a row that lost its `type`, a typo in a `type` — went
 * into the transcript as a `Message` and failed later, at render time.
 *
 * The predicate now checks the discriminator the renderer switches on, and the
 * cases below pin exactly that: known types survive, everything else is dropped.
 */

interface EdenReply {
  data: unknown;
  error: unknown;
}

let reply: EdenReply = { data: null, error: null };

void mock.module("@/lib/eden", () => ({
  api: {
    db: (_params: { user_id: string }) => ({
      load_tree: (_body: { conversation_id: string }) => ({
        get: async () => reply,
      }),
    }),
  },
}));

const { conversationQuery } = await import("@/lib/queries/conversations");

/** A row the backend would actually persist, trimmed to what the test needs. */
const stored = (type: string) => ({
  type,
  id: `${type}-1`,
  conversation_id: "c-1",
  user_id: "u-1",
  query_id: "q-1",
  payload: {},
});

let conversationId = 0;

/** Run the query through TanStack so `queryFn` gets a real context. */
async function fetchTranscript(): Promise<{ rebuild: Array<{ type: string }>; error?: string }> {
  conversationId += 1;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return client.fetchQuery(conversationQuery("u-1", `c-${conversationId}`));
}

beforeEach(() => {
  reply = { data: null, error: null };
});

describe("conversationQuery — persisted transcript", () => {
  it("keeps every message whose type the renderer knows", async () => {
    reply = { data: { rebuild: [stored("text"), stored("result"), stored("graph")] }, error: null };

    const payload = await fetchTranscript();

    expect(payload.rebuild.map((message) => message.type)).toEqual(["text", "result", "graph"]);
  });

  it("drops rows that are not messages at all", async () => {
    reply = {
      data: { rebuild: [stored("text"), 42, null, "loose", ["array"], { payload: {} }] },
      error: null,
    };

    const payload = await fetchTranscript();

    expect(payload.rebuild.map((message) => message.type)).toEqual(["text"]);
  });

  it("drops a row whose type no renderer branch claims", async () => {
    reply = { data: { rebuild: [stored("text"), stored("not_a_real_type")] }, error: null };

    const payload = await fetchTranscript();

    expect(payload.rebuild.map((message) => message.type)).toEqual(["text"]);
  });

  it("answers an empty transcript, not an error, when rebuild is missing", async () => {
    reply = { data: { something_else: true }, error: null };

    const payload = await fetchTranscript();

    expect(payload.rebuild).toEqual([]);
    expect(payload.error).toBe("");
  });

  it("keeps the envelope error the route sent alongside a transcript", async () => {
    reply = { data: { rebuild: [stored("text")], error: "partial read" }, error: null };

    const payload = await fetchTranscript();

    expect(payload.error).toBe("partial read");
    expect(payload.rebuild).toHaveLength(1);
  });
});
