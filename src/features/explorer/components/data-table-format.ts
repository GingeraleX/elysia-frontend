/**
 * Presentation helpers for the chat result table.
 *
 * The explorer reads raw schema values; a chat answer is read by a business
 * user, so the same DataTable can humanize them: an Odoo relation pair
 * `[id, "Label"]` reads as its label, an unset cell (`false`, null, "") reads as
 * a dash, and a snake_case field name reads as a spaced title. Clicking a row
 * still opens the raw record in DataCell, so nothing is hidden — only the grid
 * is softened. A real zero is a value, never an empty cell.
 */

/** A cell that carries no value. Odoo reports an unset field as `false`. */
export function isEmptyCell(value: unknown): boolean {
  return value === null || value === undefined || value === false || value === "";
}

/** An Odoo many2one display pair: `[recordId, "Display name"]`. */
function isRelationPair(value: unknown): value is [number, string] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "string"
  );
}

/** The text a non-empty cell shows. */
export function formatCellText(value: unknown): string {
  if (isRelationPair(value)) return value[1];
  if (typeof value === "object" && value !== null) return JSON.stringify(value);
  return String(value);
}

/** A field name as a readable column title: `stage_id` → "Stage", `id` → "ID". */
export function formatColumnLabel(key: string): string {
  if (key === "id") return "ID";
  return key
    .replace(/_id$/, "")
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
