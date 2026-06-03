/**
 * The admin console's control table and its read/write rules.
 *
 * Before this module, the same eighteen controls existed only as repeated JSX
 * in `admin-settings-component.tsx`: a card, a label, an `<input>` whose value
 * was `draft[key] || <some literal>` and whose change handler wrote
 * `parseInt(e.target.value)` back into the draft. The literals (0, 30, 90) and
 * the two rules were therefore invisible to any test and free to drift
 * between copies — a new quota field meant copying a card and hoping the
 * fallback and the parse matched the other seven.
 *
 * The rules are pinned here rather than written into JSX. Both used to be
 * defects — the writer handed NaN to the draft and the reader hid a legitimate
 * 0 — and each was fixed in its own commit, because a behaviour-preserving
 * extraction that quietly "improved" them would have made the move unprovable.
 */
import type { AdminSettings } from "@/domain/settings";
import type { AdminTabId } from "./form";

/** Numeric settings the console edits with a number input. */
export type AdminNumberField =
  | "maxKnowledgeBaseSize"
  | "maxCollectionsPerUser"
  | "monthlyTokenLimit"
  | "storageQuota"
  | "apiCallsLimit"
  | "sessionTimeout"
  | "retentionDays";

/** Boolean settings the console edits with a checkbox. */
export type AdminFlagField =
  | "allowExternalDataSources"
  | "allowCustomIntegrations"
  | "allowPublicCollections"
  | "requireTwoFactor"
  | "auditLogging"
  | "gdprCompliant";

export interface NumberFieldSpec {
  key: AdminNumberField;
  /** Which tab renders it. Must be an id ADMIN_TABS declares. */
  tab: AdminTabId;
  /** The text above the input. English literals, as the JSX had them. */
  label: string;
  /** Shown when the draft carries no value for the key. */
  fallback: number;
}

export interface FlagFieldSpec {
  key: AdminFlagField;
  tab: AdminTabId;
  label: string;
  /** The explanatory line under the checkbox, where the card had one. */
  hint?: string;
}

/** One control, discriminated by the input it renders. */
export type AdminFieldSpec =
  ({ kind: "number" } & NumberFieldSpec) | ({ kind: "flag" } & FlagFieldSpec);

/**
 * Every control the console edits, listed in the order its own tab renders it.
 *
 * Order is load-bearing: the compliance tab shows a flag, then a number, then
 * another flag, so keeping two lists by kind — and rendering one after the
 * other — would reshuffle that page.
 */
export const ADMIN_FIELDS: readonly AdminFieldSpec[] = [
  {
    kind: "number",
    key: "maxKnowledgeBaseSize",
    tab: "knowledge",
    label: "Max Knowledge Base Size (GB)",
    fallback: 0,
  },
  {
    kind: "number",
    key: "maxCollectionsPerUser",
    tab: "knowledge",
    label: "Max Collections Per User",
    fallback: 0,
  },
  {
    kind: "flag",
    key: "allowExternalDataSources",
    tab: "permissions",
    label: "Allow External Data Sources",
  },
  {
    kind: "flag",
    key: "allowCustomIntegrations",
    tab: "permissions",
    label: "Allow Custom Integrations",
  },
  {
    kind: "flag",
    key: "allowPublicCollections",
    tab: "permissions",
    label: "Allow Public Collections",
  },
  {
    kind: "flag",
    key: "requireTwoFactor",
    tab: "permissions",
    label: "Require Two-Factor Authentication",
  },
  {
    kind: "number",
    key: "monthlyTokenLimit",
    tab: "billing",
    label: "Monthly Token Limit",
    fallback: 0,
  },
  {
    kind: "number",
    key: "storageQuota",
    tab: "billing",
    label: "Storage Quota (GB)",
    fallback: 0,
  },
  { kind: "number", key: "apiCallsLimit", tab: "billing", label: "API Calls Limit", fallback: 0 },
  {
    kind: "number",
    key: "sessionTimeout",
    tab: "security",
    label: "Session Timeout (minutes)",
    fallback: 30,
  },
  {
    kind: "flag",
    key: "auditLogging",
    tab: "compliance",
    label: "Enable Audit Logging",
    hint: "Log all tenant activities for compliance",
  },
  {
    kind: "number",
    key: "retentionDays",
    tab: "compliance",
    label: "Data Retention (days)",
    fallback: 90,
  },
  {
    kind: "flag",
    key: "gdprCompliant",
    tab: "compliance",
    label: "GDPR Compliant",
    hint: "Enforce GDPR compliance requirements",
  },
];

/** The numeric controls, in table order. Derived from ADMIN_FIELDS, never copied. */
export const NUMBER_FIELDS: readonly NumberFieldSpec[] = ADMIN_FIELDS.filter(
  (field): field is NumberFieldSpec & { kind: "number" } => field.kind === "number",
);

/** The checkboxes, in table order. Derived from ADMIN_FIELDS, never copied. */
export const FLAG_FIELDS: readonly FlagFieldSpec[] = ADMIN_FIELDS.filter(
  (field): field is FlagFieldSpec & { kind: "flag" } => field.kind === "flag",
);

/** The controls one tab renders, in the order it renders them. */
export function fieldsFor(tab: AdminTabId): readonly AdminFieldSpec[] {
  return ADMIN_FIELDS.filter((field) => field.tab === tab);
}

/** The numeric controls one tab owns, in table order. */
export function numberFieldsFor(tab: AdminTabId): readonly NumberFieldSpec[] {
  return NUMBER_FIELDS.filter((field) => field.tab === tab);
}

/** The checkboxes one tab owns, in table order. */
export function flagFieldsFor(tab: AdminTabId): readonly FlagFieldSpec[] {
  return FLAG_FIELDS.filter((field) => field.tab === tab);
}

/**
 * What the number input displays.
 *
 * The draft value when it is a finite number, otherwise the field's fallback.
 * The rule used to be `draft[key] || fallback`, and 0 is falsy: a tenant with a
 * real session timeout of 0, or a quota cleared to 0, saw the fallback (30, 90)
 * in the field while the draft held 0 — the form displayed a number it was not
 * going to save, and saving again could not make the two agree. Finiteness is
 * what makes a value worth showing; truthiness is not.
 */
export function readNumberField(draft: Partial<AdminSettings>, field: NumberFieldSpec): number {
  const value = draft[field.key];
  return typeof value === "number" && Number.isFinite(value) ? value : field.fallback;
}

/** What the checkbox displays: the draft value, or unchecked. */
export function readFlagField(draft: Partial<AdminSettings>, field: FlagFieldSpec): boolean {
  return draft[field.key] || false;
}

/**
 * What a typed number input writes into the draft.
 *
 * Always a finite number. An emptied box reports "" and a browser reports
 * something unparsable for stray text; both used to become NaN, which is NOT a
 * number in JSON — `JSON.stringify` writes it as null, the route's body schema
 * is `t.Optional(t.Number())` (absent is allowed, null is not), so a single
 * cleared field failed validation for the whole PATCH and no field saved while
 * the form still displayed its fallback as if nothing were wrong.
 *
 * `Number.parseInt(raw, 10)` where the JSX said `parseInt(raw)`: the radix is
 * stated rather than inferred, which is equivalent for every value an
 * `<input type="number">` can report, since it reports "" for anything it
 * cannot parse and no prefixed form can reach this function.
 */
export function parseNumberInput(raw: string): number {
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : 0;
}

/** What a checkbox writes into the draft. */
export function parseFlagInput(checked: boolean): boolean {
  return checked;
}
