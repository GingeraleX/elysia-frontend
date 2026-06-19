"use client";

import DataTable from "@/features/explorer/data-table";

/**
 * The table of the records a tool returned.
 *
 * The reasoning panel's Evidence page shows them with the explorer's own table,
 * so a record the agent read looks exactly as it does when the reader browses
 * the collection themselves. The header inference lives here with it: two
 * guesses at a column's type would render the same record two ways.
 */

/**
 * Column types for the table header, inferred from the first non-null value.
 *
 * `DataTable` uses these to pick a cell renderer, so a boolean column must be
 * labelled `boolean` — labelled `text`, it would be stringified back into an
 * opaque `true`/`false` and lose the colouring the boolean renderer applies.
 */
export function inferHeader(rows: Record<string, unknown>[]): { [key: string]: string } {
  const header: { [key: string]: string } = {};
  const keys = new Set<string>();
  rows.forEach((row) => Object.keys(row).forEach((key) => keys.add(key)));

  keys.forEach((key) => {
    header[key] = "text";
    for (const row of rows) {
      const value = row[key];
      if (value === null || value === undefined) continue;
      if (typeof value === "boolean") header[key] = "boolean";
      else if (typeof value === "number") header[key] = "number";
      else if (Array.isArray(value)) {
        header[key] = typeof value[0] === "object" ? "object[]" : "text[]";
      } else if (typeof value === "object") header[key] = "object";
      break;
    }
  });

  return header;
}

/** The rows of a tool's records, with the header they need. */
export function environmentTable(rows: Record<string, unknown>[]): {
  rows: Record<string, unknown>[];
  header: { [key: string]: string };
} {
  return { rows, header: inferHeader(rows) };
}

interface EnvironmentTableProps {
  rows: Record<string, unknown>[];
  header: { [key: string]: string };
}

/**
 * The records, as a table.
 *
 * The cells wrap: the table lives in a narrow chat column, where a fixed
 * column width pushed the content out of view.
 */
const EnvironmentTable = ({ rows, header }: EnvironmentTableProps) => (
  <div className="overflow-hidden rounded-lg border border-foreground/10">
    <DataTable data={rows} header={header} stickyHeaders={false} wrapCells />
  </div>
);

export default EnvironmentTable;
