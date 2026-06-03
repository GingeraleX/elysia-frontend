/**
 * field-controls.test.tsx — the admin controls, rendered.
 *
 * The pure rules live in ./fields.ts and are tested there; what this file
 * proves is the seam: that the markup goes THROUGH those rules instead of
 * re-implementing them inline the way the eighteen copied cards did. The
 * discriminating cases are the odd ones — a draft holding 0, a draft holding
 * NaN — because an inlined `??` or a bare `draft[key]` would render a
 * different attribute value while every ordinary field still looked right.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FlagFieldControl, NumberFieldControl, AdminFieldList } from "./field-controls";
import { FLAG_FIELDS, NUMBER_FIELDS, type FlagFieldSpec, type NumberFieldSpec } from "./fields";
import type { AdminTabId } from "./form";
import type { AdminSettings } from "@/domain/settings";

const noop = () => {};

function numberControl(field: NumberFieldSpec, draft: Partial<AdminSettings>): string {
  return renderToStaticMarkup(<NumberFieldControl field={field} draft={draft} onEdit={noop} />);
}

function flagControl(field: FlagFieldSpec, draft: Partial<AdminSettings>): string {
  return renderToStaticMarkup(<FlagFieldControl field={field} draft={draft} onEdit={noop} />);
}

function numberField(key: string): NumberFieldSpec {
  const field = NUMBER_FIELDS.find((f) => f.key === key);
  if (!field) throw new Error(`no numeric field ${key}`);
  return field;
}

function flagField(key: string): FlagFieldSpec {
  const field = FLAG_FIELDS.find((f) => f.key === key);
  if (!field) throw new Error(`no flag field ${key}`);
  return field;
}

describe("NumberFieldControl", () => {
  it("renders the field's label, a number input and the declared classes", () => {
    const html = numberControl(numberField("sessionTimeout"), {});
    expect(html).toContain("Session Timeout (minutes)");
    expect(html).toContain('type="number"');
    // The class strings are the ones the copied cards used, so the extraction
    // cannot quietly restyle the console.
    expect(html).toContain("mt-2 w-full px-4 py-2 rounded-lg");
    expect(html).toContain("bg-white dark:bg-gray-800 rounded-xl p-6");
  });

  it("shows the draft value when the draft has one", () => {
    expect(numberControl(numberField("sessionTimeout"), { sessionTimeout: 45 })).toContain(
      'value="45"',
    );
  });

  it("shows the fallback for an untouched draft and the real 0 for a zero", () => {
    // Both go through readNumberField. An inline `|| fallback` renders 30 for
    // a zero draft; an inline `?? fallback` leaks NaN for a NaN draft; the bare
    // `draft[key]` renders nothing at all. This trio is what proves the control
    // delegates to the rule instead of re-implementing it.
    expect(numberControl(numberField("sessionTimeout"), {})).toContain('value="30"');
    expect(numberControl(numberField("sessionTimeout"), { sessionTimeout: 0 })).toContain(
      'value="0"',
    );
    expect(numberControl(numberField("sessionTimeout"), { sessionTimeout: NaN })).toContain(
      'value="30"',
    );
  });

  it("never renders NaN into the value attribute", () => {
    // The writer refuses NaN now, so this only reaches the reader through a
    // draft built elsewhere — which is exactly why the reader stays total.
    const html = numberControl(numberField("retentionDays"), { retentionDays: NaN });
    expect(html).toContain('value="90"');
    expect(html).not.toContain("NaN");
  });

  it("gives each field its own fallback, read from the table", () => {
    expect(numberControl(numberField("storageQuota"), {})).toContain('value="0"');
    expect(numberControl(numberField("maxKnowledgeBaseSize"), {})).toContain('value="0"');
    expect(numberControl(numberField("retentionDays"), {})).toContain('value="90"');
  });
});

describe("FlagFieldControl", () => {
  it("renders the checkbox checked only when the draft says so", () => {
    expect(flagControl(flagField("requireTwoFactor"), { requireTwoFactor: true })).toContain(
      'checked=""',
    );
    expect(flagControl(flagField("requireTwoFactor"), {})).not.toContain('checked=""');
  });

  it("renders the hint line only for the fields that declare one", () => {
    const withHint = flagControl(flagField("auditLogging"), {});
    expect(withHint).toContain("Log all tenant activities for compliance");
    expect(flagControl(flagField("allowPublicCollections"), {})).not.toContain("<p");
  });

  it("keeps the label text the panel showed before the extraction", () => {
    const labels = FLAG_FIELDS.map((field) => flagControl(field, {}).includes(field.label));
    expect(labels.every(Boolean)).toBe(true);
    expect(flagControl(flagField("requireTwoFactor"), {})).toContain(
      "Require Two-Factor Authentication",
    );
  });
});

describe("AdminFieldList", () => {
  const list = (tab: AdminTabId) =>
    renderToStaticMarkup(
      <AdminFieldList tab={tab} draft={{}} onEditNumber={noop} onEditFlag={noop} />,
    );

  it("renders one tab's controls in the order that tab showed them", () => {
    // The compliance tab is why the table is one list rather than two lists
    // split by kind: it alternates flag, number, flag. Rendering all flags
    // before all numbers would slide the retention field past GDPR without
    // failing a single other assertion in this file.
    const html = list("compliance");
    const audit = html.indexOf("Enable Audit Logging");
    const retention = html.indexOf("Data Retention (days)");
    const gdpr = html.indexOf("GDPR Compliant");
    expect(audit).toBeGreaterThanOrEqual(0);
    expect(audit).toBeLessThan(retention);
    expect(retention).toBeLessThan(gdpr);
    expect(html.match(/type="checkbox"/g)?.length).toBe(2);
    expect(html.match(/type="number"/g)?.length).toBe(1);
  });

  it("renders every field on exactly one tab, none twice", () => {
    const tabs: AdminTabId[] = [
      "general",
      "knowledge",
      "permissions",
      "billing",
      "security",
      "compliance",
    ];
    const inputs = tabs.reduce(
      (total, tab) => total + (list(tab).match(/<input/g) ?? []).length,
      0,
    );
    // 7 numbers + 6 flags. The general tab contributes nothing: its two text
    // inputs and the password-policy block are not in this table.
    expect(inputs).toBe(NUMBER_FIELDS.length + FLAG_FIELDS.length);
  });

  it("renders nothing for the tab that declares no table-driven fields", () => {
    expect(list("general")).toBe("");
  });
});
