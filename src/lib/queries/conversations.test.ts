import { describe, it, expect, beforeEach, mock } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

/**
 * The persisted transcript boundary.
 *
 * `load_tree` answers with the rows the backend persisted, and the reader used
 * to hand the whole envelope over as `data as unknown as ConversationPayload`.
 * Nothing was checked, so anything the route returned — a number, a row that
 * lost its `type`, a typo in a `type` — went into the transcript as a `Message`
 * and failed later, at render time.
 *
 * The predicate now checks what the persisted row actually is, and the cases
 * below pin exactly that: the shapes the backend writes survive, everything
 * else is dropped.
 *
 * The backend persists a turn in the compact role format — `{ role, content,
 * query_id }` — and that is the only shape it has ever written: every row in
 * the database is a role row. A full `Message` is the older shape, and the
 * replay reader still understands it. The boundary has to accept both, because
 * the reader that turns the rows back into messages understands both.
 */

interface EdenReply {
  data: unknown;
  error: unknown;
}

let reply: EdenReply = { data: null, error: null };

void mock.module("@/lib/eden", () => ({
  api: {
    db: (_params: { user_id: string }) => ({
      saved_trees: {
        get: async () => reply,
      },
      load_tree: (_body: { conversation_id: string }) => ({
        get: async () => reply,
      }),
    }),
  },
}));

const { conversationQuery, savedConversationsQuery } = await import(
  "@/lib/queries/conversations"
);
const { collectTrees } = await import("@/contexts/conversation/trees");

/** A row the backend would actually persist, trimmed to what the test needs. */
const stored = (type: string) => ({
  type,
  id: `${type}-1`,
  conversation_id: "c-1",
  user_id: "u-1",
  query_id: "q-1",
  payload: {},
});

/**
 * A turn in the compact role format — the shape the backend persists.
 *
 * The fields are the ones a live `/db/:id/load_tree` answer carries, so the
 * test cannot drift into a shape the backend never writes.
 */
const storedTurn = (role: string, content: string, queryId = "q-1") => ({
  role,
  content,
  query_id: queryId,
  timestamp: "2026-11-09T12:17:20.047Z",
});

let conversationId = 0;

/** Run the query through TanStack so `queryFn` gets a real context. */
async function fetchTranscript() {
  conversationId += 1;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return client.fetchQuery(conversationQuery("u-1", `c-${conversationId}`));
}

let savedListId = 0;

/** Run the sidebar list query through TanStack so `queryFn` gets a real context. */
async function fetchSavedList() {
  savedListId += 1;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return client.fetchQuery(savedConversationsQuery(`u-${savedListId}`));
}

beforeEach(() => {
  reply = { data: null, error: null };
});

describe("conversationQuery — persisted transcript", () => {
  it("keeps the role turns the backend persists", async () => {
    reply = {
      data: {
        rebuild: [storedTurn("user", "yoyo"), storedTurn("assistant", "Ciao!")],
      },
      error: null,
    };

    const payload = await fetchTranscript();

    expect(payload.rebuild).toHaveLength(2);
    expect(payload.rebuild.map((entry) => entry.role)).toEqual(["user", "assistant"]);
    expect(payload.rebuild.map((entry) => entry.content)).toEqual(["yoyo", "Ciao!"]);
  });

  it("keeps a turn that carries the flow snapshot the turn persisted", async () => {
    reply = {
      data: {
        rebuild: [
          storedTurn("user", "yoyo"),
          { ...storedTurn("assistant", "Ciao!"), graph: { nodes: {}, edges: [] }, edges: [] },
        ],
      },
      error: null,
    };

    const payload = await fetchTranscript();

    expect(payload.rebuild).toHaveLength(2);
    expect(payload.rebuild[1]?.graph).toEqual({ nodes: {}, edges: [] });
  });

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

  it("drops a row that is neither a turn nor a message", async () => {
    reply = {
      data: {
        rebuild: [storedTurn("user", "yoyo"), { role: 42 }, { query_id: "q-9" }],
      },
      error: null,
    };

    const payload = await fetchTranscript();

    expect(payload.rebuild).toHaveLength(1);
    expect(payload.rebuild[0]?.role).toBe("user");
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

  it("keeps the ratings the reader cast on the conversation", async () => {
    reply = {
      data: { rebuild: [storedTurn("user", "yoyo")], feedback: { "q-1": 1, "q-2": 0 } },
      error: null,
    };

    const payload = await fetchTranscript();

    // Zero is a rating ("disliked"), not the absence of one.
    expect(payload.feedback).toEqual({ "q-1": 1, "q-2": 0 });
  });

  it("drops a rating that is not a number", async () => {
    reply = {
      data: { rebuild: [], feedback: { "q-1": 1, "q-2": "loved it", "q-3": null } },
      error: null,
    };

    const payload = await fetchTranscript();

    expect(payload.feedback).toEqual({ "q-1": 1 });
  });

  it("answers with no ratings when the route sent none", async () => {
    reply = { data: { rebuild: [] }, error: null };

    const payload = await fetchTranscript();

    expect(payload.feedback).toEqual({});
  });
});

describe("savedConversationsQuery — sidebar rows", () => {
  it("keeps a row whose timestamp Eden revived into a Date", async () => {
    reply = {
      data: {
        trees: {
          "c-1": {
            title: "Saved conversation",
            last_update_time: new Date("2026-11-09T12:17:20.047Z"),
          },
        },
      },
      error: null,
    };

    const payload = await fetchSavedList();
    const collected = collectTrees(payload);

    expect(payload.trees["c-1"]).toEqual({
      title: "Saved conversation",
      last_update_time: "2026-11-09T12:17:20.047Z",
    });
    expect(collected.hasConversations).toBe(true);
  });
});
