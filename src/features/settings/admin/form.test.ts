import { describe, expect, it } from "bun:test";
import { ADMIN_TABS, POLICY_DEFAULTS, mergePasswordPolicy } from "./form";

/**
 * Characterization for the admin settings tab list and the
 * password-policy merge.
 */

describe("ADMIN_TABS", () => {
  it("lists the six tabs in the order the panel renders them", () => {
    expect(ADMIN_TABS.map((tab) => tab.id)).toEqual([
      "general",
      "knowledge",
      "permissions",
      "billing",
      "security",
      "compliance",
    ]);
  });

  it("every tab has a distinct localization key and an icon", () => {
    const keys = new Set(ADMIN_TABS.map((tab) => tab.labelKey));
    expect(keys.size).toBe(ADMIN_TABS.length);
    for (const tab of ADMIN_TABS) {
      expect(tab.labelKey).toMatch(/^settings\.admin\.tabs\./);
      expect(tab.icon.length).toBeGreaterThan(0);
    }
  });
});

describe("mergePasswordPolicy", () => {
  it("starts from the defaults when the draft is undefined", () => {
    expect(mergePasswordPolicy(undefined, { minLength: 12 })).toEqual({
      ...POLICY_DEFAULTS,
      minLength: 12,
    });
  });

  it("keeps every draft field the update did not touch", () => {
    const draft = {
      minLength: 10,
      requireUppercase: true,
      requireNumbers: true,
      requireSpecialChars: false,
    };
    expect(mergePasswordPolicy(draft, { minLength: 14 })).toEqual({
      minLength: 14,
      requireUppercase: true,
      requireNumbers: true,
      requireSpecialChars: false,
    });
  });

  it("the update wins over a conflicting draft value", () => {
    const draft = { ...POLICY_DEFAULTS, requireUppercase: true };
    const result = mergePasswordPolicy(draft, { requireUppercase: false });
    expect(result.requireUppercase).toBe(false);
  });

  it("returns a fully-populated policy object even when both inputs are empty", () => {
    // The domain type is non-optional; the panel reads every field on
    // save, so a missing key would compile against Partial but throw
    // in the API payload.
    expect(mergePasswordPolicy(undefined, {})).toEqual(POLICY_DEFAULTS);
  });
});
