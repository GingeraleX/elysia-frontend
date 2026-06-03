/**
 * fields.test.ts — the admin console's control table.
 *
 * The table is what makes these rules assertable: which fields the console
 * offers, on which tab, what each one shows when the draft has never carried a
 * value, and what a typed string becomes on the way into the draft. Before
 * ./fields.ts they existed only as eighteen copies of the same JSX.
 *
 * The display and parse rules are pinned here as one pair: the reader answers
 * the draft value when it is a finite number and the field's fallback
 * otherwise, and the writer never produces a value the reader cannot show.
 * Each rule was copied into eighteen cards before this module existed, so
 * neither was testable — and the writer's NaN was hidden by the reader's `||`
 * until the two were named apart.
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

  it("shows a legitimate 0 rather than the fallback", () => {
    // The defect this closes: the rule was `draft[key] || fallback`, and 0 is
    // falsy. A tenant whose session timeout really is 0, or whose storage
    // quota has been cleared to 0, saw "30" and "90" in the field while the
    // draft held 0 — so the form displayed a number it was not going to save,
    // and pressing Save again could not make the two agree. Finiteness, not
    // truthiness, is what makes a value worth showing.
    expect(readNumberField({ sessionTimeout: 0 }, requireNumberField("sessionTimeout"))).toBe(0);
    expect(readNumberField({ retentionDays: 0 }, requireNumberField("retentionDays"))).toBe(0);
    expect(readNumberField({ storageQuota: 0 }, requireNumberField("storageQuota"))).toBe(0);
  });

  it("still falls back for an explicitly undefined value", () => {
    // The domain type says these keys are `number`, so a stored null is not
    // representable here — the finite test still refuses to render one, but
    // only `undefined` is a legal draft state to assert against.
    expect(
      readNumberField({ sessionTimeout: undefined }, requireNumberField("sessionTimeout")),
    ).toBe(30);
  });

  it("shows the field's own fallback when the draft never carried a value", () => {
    expect(readNumberField(EMPTY, requireNumberField("sessionTimeout"))).toBe(30);
    expect(readNumberField(EMPTY, requireNumberField("retentionDays"))).toBe(90);
    expect(readNumberField(EMPTY, requireNumberField("storageQuota"))).toBe(0);
  });

  it("shows the fallback for a NaN, which no user input can put there now", () => {
    // This is the case that separates a finite test from a plain `??`: a NaN is
    // present, so `??` would hand it to the input and React would render
    // value="NaN". The writer refuses to produce one; the reader stays total.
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

describe("the writer and the reader agree", () => {
  // The invariant the two defect commits exist to restore: whatever the writer
  // produces for a user's keystrokes, the reader displays the same number.
  // Before them a cleared box wrote NaN, showed the fallback instead, and
  // failed validation for the entire PATCH.
  it("an emptied field displays the value it will save", () => {
    for (const field of NUMBER_FIELDS) {
      const written = parseNumberInput("");
      const draft: Partial<AdminSettings> = {};
      draft[field.key] = written;
      expect(Number.isFinite(written)).toBe(true);
      expect(readNumberField(draft, field)).toBe(written);
    }
  });

  it("a number the user typed round-trips unchanged on every field", () => {
    for (const field of NUMBER_FIELDS) {
      const draft: Partial<AdminSettings> = {};
      draft[field.key] = parseNumberInput("7");
      expect(readNumberField(draft, field)).toBe(7);
    }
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
