/**
 * mode-toggle.test.ts — the processing-mode client's target threading.
 *
 * The inspector reads and switches ANOTHER tenant's mode by naming its account
 * in the query. Eden's `treaty` client reads `options.query`; the legacy `$query`
 * key is silently dropped, so a target named there never reaches the backend and
 * the call quietly edits the caller's own mode instead. These cases pin the key
 * the runtime actually reads, for both the read and the switch, with and without
 * a target.
 */
import { beforeEach, describe, expect, it, mock } from "bun:test";

let getResult: { data: unknown; error: unknown };
let postResult: { data: unknown; error: unknown };
const get = mock(async () => getResult);
const post = mock(async () => postResult);
void mock.module("@/lib/eden", () => ({
  api: { api: { custom: { "mode-status": { get }, "toggle-mode": { post } } } },
}));
const { getModeStatus, toggleMode } = await import("./mode-toggle");

beforeEach(() => {
  get.mockClear();
  post.mockClear();
  getResult = { data: { mode: "local" }, error: null };
  postResult = { data: { success: true, mode: "local" }, error: null };
});

describe("reading the mode", () => {
  it("sends no query when no target is named — the caller's own tenant", async () => {
    const res = await getModeStatus();
    expect(get).toHaveBeenCalledWith({});
    expect(res.mode).toBe("local");
  });

  it("names the target account in `query`, the key treaty reads", async () => {
    await getModeStatus("user-b");
    expect(get).toHaveBeenCalledWith({ query: { user_id: "user-b" } });
  });

  it("normalises a legacy online value to cloud", async () => {
    getResult = { data: { mode: "online" }, error: null };
    expect((await getModeStatus()).mode).toBe("cloud");
  });

  it("falls back to cloud on a refusal rather than throwing", async () => {
    getResult = { data: null, error: { status: 403 } };
    expect((await getModeStatus("user-b")).mode).toBe("cloud");
  });
});

describe("reading the sidebar switch", () => {
  it("reports the switch as shown when the backend does not say", async () => {
    // Every tenant has the switch today. A backend that does not report the
    // flag — an older one, or a refusal — must not take it away from them.
    expect((await getModeStatus()).show_mode_switch).toBe(true);
  });

  it("reports the tenant's own answer", async () => {
    getResult = { data: { mode: "local", show_mode_switch: false }, error: null };
    expect((await getModeStatus()).show_mode_switch).toBe(false);

    getResult = { data: { mode: "local", show_mode_switch: true }, error: null };
    expect((await getModeStatus()).show_mode_switch).toBe(true);
  });
});

describe("switching the mode", () => {
  it("keeps the mode in the body and sends no query for the caller's own", async () => {
    const res = await toggleMode("cloud");
    expect(post).toHaveBeenCalledWith({ mode: "cloud" }, {});
    expect(res.success).toBe(true);
  });

  it("names the target account in `query`, keeping the mode in the body", async () => {
    await toggleMode("local", "user-b");
    expect(post).toHaveBeenCalledWith({ mode: "local" }, { query: { user_id: "user-b" } });
  });

  it("reports failure on a refused switch rather than throwing", async () => {
    postResult = { data: null, error: { status: 403 } };
    expect((await toggleMode("local", "user-b")).success).toBe(false);
  });
});
