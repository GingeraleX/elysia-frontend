/**
 * get-raw-audit.test.ts — which half of Eden's tuple the audit body is read from,
 * and what the call list decodes to.
 *
 * Eden v1.4.9 puts a successful payload in `data` and a failed one in
 * `error.value`; the two are never both populated. The client used to read
 * only `data`, so on every non-2xx the body was empty, the server's own
 * wording was dropped, and the panel fell back to one generic string for
 * every reason — "not signed in", "account not approved", "wrong tenant",
 * "capability off" and "this turn has expired" all read the same.
 *
 * These cases pin the half that carries the body, so the fallback can only
 * appear when the backend genuinely said nothing, and they pin how a turn's
 * list of model calls is decoded.
 */
import { describe, expect, it } from "bun:test";
import { rawAuditState } from "./get-raw-audit";

/** An Eden failure: the parsed body sits in `error.value`. */
function failure(status: number, body: Record<string, unknown>) {
  return { data: null, error: { status, value: body } };
}

/** One turn's worth of calls, as the backend serves them. */
const CALLS = [
  {
    id: "route-1",
    kind: "route",
    model: "qwen3",
    provider: "local",
    url: "http://localhost:8081/v1/chat/completions",
    request: { model: "qwen3", messages: [] },
    started_at: 1,
    duration_ms: 12,
  },
  {
    id: "answer-1",
    kind: "answer",
    model: "qwen3",
    provider: "local",
    url: "http://localhost:8081/v1/chat/completions",
    request: { model: "qwen3", messages: [{ role: "user", content: "hi" }] },
    response: { text: "the answer" },
    started_at: 2,
    duration_ms: 900,
  },
];

describe("rawAuditState", () => {
  it("decodes a successful audit", () => {
    const state = rawAuditState(
      {
        success: true,
        audit: {
          query_id: "q1",
          conversation_id: "c1",
          created_at: "2026-11-08T00:00:00.000Z",
          expires_in_seconds: 1500,
          calls: CALLS,
        },
      },
      null,
    );

    expect(state).toEqual({
      status: "ok",
      audit: {
        query_id: "q1",
        conversation_id: "c1",
        created_at: "2026-11-08T00:00:00.000Z",
        expires_in_seconds: 1500,
        calls: [
          {
            id: "route-1",
            kind: "route",
            model: "qwen3",
            provider: "local",
            url: "http://localhost:8081/v1/chat/completions",
            request: '{\n  "model": "qwen3",\n  "messages": []\n}',
            response: "",
            started_at: 1,
            duration_ms: 12,
            error: "",
          },
          {
            id: "answer-1",
            kind: "answer",
            model: "qwen3",
            provider: "local",
            url: "http://localhost:8081/v1/chat/completions",
            request:
              '{\n  "model": "qwen3",\n  "messages": [\n    {\n      "role": "user",\n      "content": "hi"\n    }\n  ]\n}',
            response: '{\n  "text": "the answer"\n}',
            started_at: 2,
            duration_ms: 900,
            error: "",
          },
        ],
      },
    });
  });

  it("keeps the calls in the order the turn made them", () => {
    const state = rawAuditState({ success: true, audit: { query_id: "q1", calls: CALLS } }, null);

    expect(state.status === "ok" && state.audit.calls.map((call) => call.id)).toEqual([
      "route-1",
      "answer-1",
    ]);
  });

  it("drops a call it cannot attribute to a known kind", () => {
    const state = rawAuditState(
      {
        success: true,
        audit: {
          query_id: "q1",
          calls: [...CALLS, { ...CALLS[0], id: "weird-1", kind: "telepathy" }],
        },
      },
      null,
    );

    expect(state.status === "ok" && state.audit.calls).toHaveLength(2);
  });

  it("keeps the calls the backend added after the reader was written", () => {
    // The summary of a captured chain of thought and the re-rank of the
    // retrieved records did not exist when the reader carried its own list of
    // kinds, so they were dropped from the panel without a word. The list comes
    // from the contract now, and a kind the contract does not know is still
    // dropped.
    const state = rawAuditState(
      {
        success: true,
        audit: {
          query_id: "q1",
          calls: [
            { ...CALLS[0], id: "summary-1", kind: "summary" },
            { ...CALLS[0], id: "rerank-1", kind: "rerank" },
          ],
        },
      },
      null,
    );

    expect(state.status === "ok" && state.audit.calls.map((call) => call.kind)).toEqual([
      "summary",
      "rerank",
    ]);
  });

  it("drops a call with no id", () => {
    const state = rawAuditState(
      { success: true, audit: { query_id: "q1", calls: [{ kind: "answer" }] } },
      null,
    );

    expect(state.status === "ok" && state.audit.calls).toHaveLength(0);
  });

  it("surfaces the backend's refusal from the error half of the tuple", () => {
    // The backend writes a specific, already-localized reason for every
    // refusal. Reading it is the difference between "the audit is disabled
    // for this tenant" and "not available at the moment".
    const { data, error } = failure(403, {
      error: "disabled",
      message: "L'audit grezzo è disattivato per questo tenant.",
    });
    const state = rawAuditState(data, error);

    expect(state.status).toBe("unavailable");
    expect(state.status === "unavailable" && state.reason).toBe("disabled");
    expect(state.status === "unavailable" && state.message).toBe(
      "L'audit grezzo è disattivato per questo tenant.",
    );
  });

  it("names the expired turn rather than the generic fallback", () => {
    const { data, error } = failure(404, {
      error: "expired",
      message: "Nessun audit grezzo disponibile per questo turno.",
    });
    const state = rawAuditState(data, error);

    expect(state.status === "unavailable" && state.reason).toBe("expired");
    expect(state.status === "unavailable" && state.message).toBe(
      "Nessun audit grezzo disponibile per questo turno.",
    );
  });

  it("derives a reason from the status when the body carries no error key", () => {
    const state = rawAuditState(null, { status: 401, value: { message: "Sign in required." } });

    expect(state.status === "unavailable" && state.reason).toBe("http_401");
    expect(state.status === "unavailable" && state.message).toBe("Sign in required.");
  });

  it("reports a network failure when neither half carries anything", () => {
    const state = rawAuditState(null, null);

    expect(state.status === "unavailable" && state.reason).toBe("network");
    expect(state.status === "unavailable" && state.message).toBe("");
  });
});
