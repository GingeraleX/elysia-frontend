/**
 * fields.test.ts — the admin console's control table.
 *
 * The table is what makes these rules assertable: which fields the console
 * offers, on which tab, what each one shows when the draft has never carried a
 * value, and what a typed string becomes on the way into the draft. Before
 * ./fields.ts they existed only as eighteen copies of the same JSX.
 *
 * The display and parse rules are pinned here as one pair: the reader answers
 * the draft value or the field's fallback, and the writer never produces a
 * value the reader cannot show. Each rule was copied into eighteen cards before
 * this module existed, so both were untestable — and the writer's NaN was
 * silently hidden by the reader's `||` until the two were named apart.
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

  it("shows the fallback for a NaN a draft could only carry from elsewhere", () => {
    // Since the write rule refuses NaN, no user input puts NaN here; the case
    // stays because the reader must still be total for a value arriving from
    // anywhere else (a hand-built draft, a future field, a test fixture).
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

  it("never hands a NaN to the draft, whatever the input reports", () => {
    // The defect this closes: `parseInt("")` is NaN, a number input that has
    // been cleared reports exactly "", and the whole draft is PATCHed as one
    // body — so the NaN reached the wire as `sessionTimeout: null`, failed
    // `t.Optional(t.Number())`, and NO field saved while the form still showed
    // its fallback number as if nothing had happened.
    // An unparseable field now answers 0: a number the schema accepts, so one
    // cleared field no longer poisons the other twelve. The reader still shows
    // the fallback for that 0 until its own defect is fixed in the next commit
    // — see "shows the fallback for a zero".
    for (const raw of ["", "   ", "abc", "12abc", "--", "Infinity"]) {
      expect(Number.isFinite(parseNumberInput(raw))).toBe(true);
    }
    expect(parseNumberInput("")).toBe(0);
    expect(parseNumberInput("abc")).toBe(0);
  });

  it("stops at the first non-digit rather than rejecting", () => {
    expect(parseNumberInput("12abc")).toBe(12);
  });

  it("is negative-safe, because a timeout can be zero but not a garbage number", () => {
    expect(parseNumberInput("-5")).toBe(-5);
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
