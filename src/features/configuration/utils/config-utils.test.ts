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
 *
 * The second group pins what a save asks for: a new configuration carries what
 * its checkbox says, an existing one carries the status it already has.
 */
import { describe, expect, it } from "bun:test";
import { saveCarriesDefault, settingsPatch } from "./config-utils";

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
describe("what a save of a configuration carries", () => {
  it("asks for a new configuration to be the default when the checkbox says so", () => {
    expect(
      saveCarriesDefault({ isNewConfig: true, isDefaultConfig: false, saveAsDefault: true }),
    ).toBe(true);
  });

  it("asks for a new configuration to stay out of the way when the checkbox is off", () => {
    expect(
      saveCarriesDefault({ isNewConfig: true, isDefaultConfig: false, saveAsDefault: false }),
    ).toBe(false);
  });

  it("keeps the tenant's default configuration the default when it is saved", () => {
    // The tenant's default configuration is the row the backend reads the
    // tenant's settings from — the mode, the sidebar switch among them. A save
    // that demoted it would take all of them away, and for a tenant whose
    // configuration carries owner-managed ERP settings the backend refuses the
    // demotion outright.
    expect(
      saveCarriesDefault({ isNewConfig: false, isDefaultConfig: true, saveAsDefault: false }),
    ).toBe(true);
    expect(
      saveCarriesDefault({ isNewConfig: false, isDefaultConfig: true, saveAsDefault: true }),
    ).toBe(true);
  });

  it("does not make another configuration the default by saving it", () => {
    // Promoting is the star button's job; a plain save leaves the status alone.
    expect(
      saveCarriesDefault({ isNewConfig: false, isDefaultConfig: false, saveAsDefault: true }),
    ).toBe(false);
  });
});
