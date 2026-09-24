import { describe, it, expect, beforeEach, mock } from "bun:test";

/**
 * The feedback list call's wiring.
 *
 * The backend derives the caller's tenant from the bearer token; without it the
 * list falls back to the showcase tenant while the admin summary reads the
 * caller's own — the board and its chart then disagree about the same votes.
 * These cases pin the headers and the query the call sends, and the shape it
 * hands back to the page.
 */

interface EdenReply {
  data: unknown;
  error: unknown;
}

let listReply: EdenReply = { data: null, error: null };
const listCalls: Array<{ query: Record<string, unknown>; headers: Record<string, string> }> = [];

void mock.module("@/lib/eden", () => ({
  api: {
    feedback: {
      list: {
        get: async (options: {
          query: Record<string, unknown>;
          headers: Record<string, string>;
        }) => {
          listCalls.push(options);
          return listReply;
        },
      },
    },
  },
}));

void mock.module("@/lib/auth-headers", () => ({
  authHeaders: () => ({ "Content-Type": "application/json", Authorization: "Bearer test-token" }),
}));

const { getFeedbackList } = await import("@/lib/api/get-feedback-list");

beforeEach(() => {
  listReply = { data: null, error: null };
  listCalls.length = 0;
});

describe("getFeedbackList", () => {
  it("sends the auth headers so the backend scopes the list to the caller's tenant", async () => {
    listReply = { data: { properties: {}, items: [], total_feedback: 0, error: "" }, error: null };

    await getFeedbackList(1, 20, "feedback_date", false, "all");

    expect(listCalls).toHaveLength(1);
    expect(listCalls[0]?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer test-token",
    });
  });

  it("passes the paging, sort, filter and scope through as query params", async () => {
    listReply = { data: { properties: {}, items: [], total_feedback: 0, error: "" }, error: null };

    await getFeedbackList(2, 20, "time_taken_seconds", true, "negative", "all");

    expect(listCalls[0]?.query).toEqual({
      page: "2",
      page_size: "20",
      sort_on: "time_taken_seconds",
      ascending: "true",
      filter: "negative",
      scope: "all",
    });
  });

  it("omits the scope param for the tenant view", async () => {
    listReply = { data: { properties: {}, items: [], total_feedback: 0, error: "" }, error: null };

    await getFeedbackList(1, 20, "feedback_date", false, "all", "tenant");

    expect(listCalls[0]?.query).not.toHaveProperty("scope");
  });

  it("normalises a vote whose transcript is gone", async () => {
    listReply = {
      data: {
        properties: { user_prompt: "Prompt" },
        items: [{ query_id: "q1", conversation_id: "c1", user_id: "u1", feedback: 0 }],
        total_feedback: 1,
        error: "",
      },
      error: null,
    };

    const payload = await getFeedbackList(1, 20, "feedback_date", false, "all");

    expect(payload.total_feedback).toBe(1);
    expect(payload.items).toHaveLength(1);
    const item = payload.items[0];
    expect(item?.feedback).toBe(0);
    expect(item?.user_prompt).toBe("");
    expect(item?.base_lm_used).toBe("—");
    expect(item?.conversation_history).toEqual([]);
  });

  it("keeps the vote date Eden revives into a Date object", async () => {
    // Eden's treaty parser turns ISO strings into Date instances before the
    // decoder sees them; a string-only read would drop the date to "" and the
    // board would show "—" for every vote.
    listReply = {
      data: {
        properties: {},
        items: [
          { query_id: "q1", feedback: 1, feedback_date: new Date("2026-11-11T14:07:21.123Z") },
        ],
        total_feedback: 1,
        error: "",
      },
      error: null,
    };

    const payload = await getFeedbackList(1, 20, "feedback_date", false, "all");

    expect(payload.items[0]?.feedback_date).toBe("2026-11-11T14:07:21.123Z");
  });

  it("reports a refusal as an error, not as an empty board", async () => {
    listReply = {
      data: null,
      error: Object.assign(new Error("forbidden"), { status: 403, value: { error: "forbidden" } }),
    };

    const payload = await getFeedbackList(1, 20, "feedback_date", false, "all");

    expect(payload.items).toEqual([]);
    expect(payload.error).toBeTruthy();
  });
});
