/**
 * config-utils.test.ts — the settings patch both configuration scopes apply.
 *
 * The tenant's Settings and a conversation's override edit the same flat
 * settings object through the same two call forms: one key and a value, or a
 * record of several. The merge lived twice, once per hook, and the two copies
 * had to be kept in step by hand.
 *
 * These cases pin the one merge: both forms produce the same patch shape, and
 * neither invents a key the caller did not name.
 */
import { describe, expect, it } from "bun:test";
import { settingsPatch } from "./config-utils";

describe("the settings patch", () => {
  it("turns a single key and value into a one-key patch", () => {
    expect(settingsPatch("CROSS_SESSION_RECALL", true)).toEqual({ CROSS_SESSION_RECALL: true });
  });

  it("keeps a false value rather than dropping it", () => {
    // A patch that omitted false would leave the previous value in force, so a
    // capability could be switched on but never back off.
    expect(settingsPatch("CROSS_SESSION_RECALL", false)).toEqual({ CROSS_SESSION_RECALL: false });
  });

  it("passes a record of updates through unchanged", () => {
    const updates = { CROSS_SESSION_RECALL: true, USE_FEEDBACK: false };
    expect(settingsPatch(updates)).toEqual(updates);
  });

  it("produces the same patch from either call form", () => {
    expect(settingsPatch("USE_FEEDBACK", true)).toEqual(settingsPatch({ USE_FEEDBACK: true }));
  });

  it("names no key the caller did not ask for", () => {
    expect(Object.keys(settingsPatch("CROSS_SESSION_RECALL", true))).toEqual([
      "CROSS_SESSION_RECALL",
    ]);
  });
});