"use client";

/**
 * The admin console's two control shapes, rendered from the field table.
 *
 * Presentational only: each control reads through `readNumberField` /
 * `readFlagField` and writes through `parseNumberInput` / `parseFlagInput`, so
 * the display and parse rules live in one place (`./fields.ts`) and this file
 * is the markup the panel had written out eighteen times. The class strings are
 * kept identical to the copies they replace, including the difference between a
 * quota field's input and the password-policy block's tighter one — that block
 * is NOT rendered here, because making it match would be a style change riding
 * inside a structural commit.
 */
import type { AdminSettings } from "@/domain/settings";
import {
  type AdminFlagField,
  type AdminNumberField,
  type FlagFieldSpec,
  type NumberFieldSpec,
  fieldsFor,
  parseFlagInput,
  parseNumberInput,
  readFlagField,
  readNumberField,
} from "./fields";
import type { AdminTabId } from "./form";

const CARD = "bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700";
const LABEL = "text-sm font-medium text-gray-700 dark:text-gray-300";
const NUMBER_INPUT =
  "mt-2 w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500";

export interface NumberFieldControlProps {
  field: NumberFieldSpec;
  draft: Partial<AdminSettings>;
  onEdit: (key: AdminNumberField, value: number) => void;
}

/** One quota field: a label, a number input and the draft's value or the fallback. */
export function NumberFieldControl({ field, draft, onEdit }: NumberFieldControlProps) {
  return (
    <div className={CARD}>
      <label className="block">
        <span className={LABEL}>{field.label}</span>
        <input
          type="number"
          value={readNumberField(draft, field)}
          onChange={(e) => onEdit(field.key, parseNumberInput(e.target.value))}
          className={NUMBER_INPUT}
        />
      </label>
    </div>
  );
}

export interface FlagFieldControlProps {
  field: FlagFieldSpec;
  draft: Partial<AdminSettings>;
  onEdit: (key: AdminFlagField, value: boolean) => void;
}

/** One permission or compliance flag: a checkbox, its label and an optional hint. */
export function FlagFieldControl({ field, draft, onEdit }: FlagFieldControlProps) {
  return (
    <div className={CARD}>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={readFlagField(draft, field)}
          onChange={(e) => onEdit(field.key, parseFlagInput(e.target.checked))}
          className="w-5 h-5 rounded cursor-pointer"
        />
        <span className={LABEL}>{field.label}</span>
      </label>
      {field.hint && <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{field.hint}</p>}
    </div>
  );
}

export interface AdminFieldListProps {
  tab: AdminTabId;
  draft: Partial<AdminSettings>;
  onEditNumber: (key: AdminNumberField, value: number) => void;
  onEditFlag: (key: AdminFlagField, value: boolean) => void;
}

/**
 * Every control one tab owns, in table order.
 *
 * It returns a fragment rather than a wrapper div on purpose: the tabs already
 * carry their own spacing class, and permissions uses `space-y-4` where the
 * others use `space-y-6`. Wrapping here would have silently restyled that tab,
 * so the caller keeps its container and this stays pure content.
 */
export function AdminFieldList({ tab, draft, onEditNumber, onEditFlag }: AdminFieldListProps) {
  return (
    <>
      {fieldsFor(tab).map((field) =>
        field.kind === "number" ? (
          <NumberFieldControl key={field.key} field={field} draft={draft} onEdit={onEditNumber} />
        ) : (
          <FlagFieldControl key={field.key} field={field} draft={draft} onEdit={onEditFlag} />
        ),
      )}
    </>
  );
}
