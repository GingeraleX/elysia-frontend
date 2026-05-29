/**
 * fields.test.ts — the admin console's control table.
 *
 * Written BEFORE the extraction, against rules that today exist only as
 * eighteen copies inside admin-settings-component.tsx's JSX. The table is what
 * makes them assertable: which fields the console offers, on which tab, what
 * each one shows when the draft has never carried a value, and what a typed
 * string becomes on the way into the draft.
 *
 * The `||` display rule and the `parseInt` read rule are pinned exactly as the
 * component writes them today — including the NaN case, which is a real defect
 * and deliberately NOT fixed inside a structural commit.
 */

import { describe, expect, it } from "bun:test";
import type { AdminSettings } from "@/domain/settings";
import { ADMIN_TABS } from "./form";
import {
  FLAG_FIELDS,
  NUMBER_FIELDS,
  type AdminFlagField,
  type AdminNumberField,
  flagFieldsFor,
  numberFieldsFor,
  parseFlagInput,
  parseNumberInput,
  readFlagField,
  readNumberField,
} from "./fields";

/** A draft with nothing set: the state every field falls back from. */
const EMPTY: Partial<AdminSettings> = {};

/**
 * The vocabulary the table is expected to cover, typed rather than free-form:
 * a key the table forgot, or invented, fails to compile here before it fails
 * an assertion.
 */
const NUMBER_KEYS: readonly AdminNumberField[] = [
  "apiCallsLimit",
  "maxCollectionsPerUser",
  "maxKnowledgeBaseSize",
  "monthlyTokenLimit",
  "retentionDays",
  "sessionTimeout",
  "storageQuota",
];

const FLAG_KEYS: readonly AdminFlagField[] = [
  "allowCustomIntegrations",
  "allowExternalDataSources",
  "allowPublicCollections",
  "auditLogging",
  "gdprCompliant",
  "requireTwoFactor",
];

describe("the control table", () => {
  it("lists every numeric control the console edits, each exactly once", () => {
    const keys = NUMBER_FIELDS.map((field) => field.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...NUMBER_KEYS].sort());
  });

  it("lists every permission and compliance flag, each exactly once", () => {
    const keys = FLAG_FIELDS.map((field) => field.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...FLAG_KEYS].sort());
  });

  it("puts every field on a tab the console actually renders", () => {
    // ADMIN_TABS is the tab list the panel switches on; a field parked on a
    // tab id that is not in it would be unreachable.
    const tabs = new Set<string>(ADMIN_TABS.map((tab) => tab.id));
    for (const field of [...NUMBER_FIELDS, ...FLAG_FIELDS]) {
      expect(tabs.has(field.tab)).toBe(true);
    }
  });

  it("gives every field a label to show", () => {
    for (const field of [...NUMBER_FIELDS, ...FLAG_FIELDS]) {
      expect(field.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("splits a tab's fields without losing or duplicating any", () => {
    const collected = [...NUMBER_FIELDS, ...FLAG_FIELDS];
    const fromTabs = [...new Set(collected.map((field) => field.tab))].flatMap((tab) => [
      ...numberFieldsFor(tab),
      ...flagFieldsFor(tab),
    ]);
    expect(fromTabs.length).toBe(collected.length);
  });
});

describe("readNumberField — what the input shows", () => {
  it("shows the draft value when there is one", () => {
    expect(readNumberField({ sessionTimeout: 45 }, requireNumberField("sessionTimeout"))).toBe(45);
  });

  it("shows the field's own fallback when the draft never carried a value", () => {
    expect(readNumberField(EMPTY, requireNumberField("sessionTimeout"))).toBe(30);
    expect(readNumberField(EMPTY, requireNumberField("retentionDays"))).toBe(90);
    expect(readNumberField(EMPTY, requireNumberField("storageQuota"))).toBe(0);
  });

  it("shows the fallback for a zero, because the rule is `||` not `??`", () => {
    // Pinned as-is: 0 is a legitimate quota, yet a draft holding 0 renders the
    // fallback. For sessionTimeout (30) and retentionDays (90) that hides the
    // stored value. Recording it, not fixing it, in this commit.
    expect(readNumberField({ sessionTimeout: 0 }, requireNumberField("sessionTimeout"))).toBe(30);
  });

  it("shows the fallback for a NaN the read rule let into the draft", () => {
    // Pinned as-is: clearing the field writes NaN, and NaN || 30 is 30, so the
    // input re-displays 30 while the draft still holds NaN.
    expect(readNumberField({ sessionTimeout: NaN }, requireNumberField("sessionTimeout"))).toBe(30);
  });
});

describe("readFlagField — what the checkbox shows", () => {
  it("shows the draft value when it is true", () => {
    expect(readFlagField({ requireTwoFactor: true }, requireFlagField("requireTwoFactor"))).toBe(
      true,
    );
  });

  it("shows false for an untouched draft", () => {
    expect(readFlagField(EMPTY, requireFlagField("gdprCompliant"))).toBe(false);
  });
});

describe("parseNumberInput — what a typed string becomes", () => {
  it("reads an integer", () => {
    expect(parseNumberInput("45")).toBe(45);
    expect(parseNumberInput("0")).toBe(0);
  });

  it("is NaN for an empty input and for non-numeric text", () => {
    // Pinned as-is, the defect the extraction makes visible: a number input
    // emptied in the browser reports "", and parseInt("") is NaN — which then
    // serialises to null in the PUT body while the field shows its fallback.
    expect(Number.isNaN(parseNumberInput(""))).toBe(true);
    expect(Number.isNaN(parseNumberInput("abc"))).toBe(true);
  });

  it("stops at the first non-digit rather than rejecting", () => {
    expect(parseNumberInput("12abc")).toBe(12);
  });
});

describe("parseFlagInput", () => {
  it("is the checkbox's own boolean", () => {
    expect(parseFlagInput(true)).toBe(true);
    expect(parseFlagInput(false)).toBe(false);
  });
});

/** The tables are readonly, so look a field up by key rather than casting one. */
function requireNumberField(key: string) {
  const field = NUMBER_FIELDS.find((f) => f.key === key);
  if (!field) throw new Error(`no numeric field ${key}`);
  return field;
}

function requireFlagField(key: string) {
  const field = FLAG_FIELDS.find((f) => f.key === key);
  if (!field) throw new Error(`no flag field ${key}`);
  return field;
}
