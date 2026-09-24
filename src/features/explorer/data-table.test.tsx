/**
 * data-table.test.tsx — the shared grid, raw for the explorer and humanized for
 * a chat answer. Rendered to static markup so the assertions are about what a
 * reader sees: an Odoo relation pair becomes its label, an unset cell becomes a
 * dash, and a snake_case field becomes a readable column title — while the
 * explorer's raw rendering is unchanged.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import DataTable from "./data-table";

const row = {
  id: 4,
  name: "Campbell: Chairs",
  partner_name: "Burstein Applebee",
  probability: 0,
  expected_revenue: 0,
  stage_id: [1, "New"],
  priority: 2,
  activity_date_deadline: false,
};

function markup(humanize: boolean): string {
  return renderToStaticMarkup(
    <DataTable data={[row]} header={row} humanize={humanize} wrapCells />,
  );
}

describe("DataTable — humanized chat answer", () => {
  it("reads a relation pair as its label, not the raw tuple", () => {
    const html = markup(true);
    expect(html).toContain(">New<");
    expect(html).not.toContain("&quot;New&quot;");
  });

  it("shows an unset cell as a dash, never the literal false", () => {
    const html = markup(true);
    expect(html).toContain("—");
    expect(html).not.toContain(">false<");
  });

  it("titles the columns instead of exposing snake_case field names", () => {
    const html = markup(true);
    expect(html).toContain("Partner Name");
    expect(html).toContain("Activity Date Deadline");
    expect(html).toContain(">Stage<");
    expect(html).not.toContain("partner_name");
    expect(html).not.toContain("stage_id");
    expect(html).not.toContain("activity_date_deadline");
  });

  it("keeps a real zero as a value", () => {
    expect(markup(true)).toContain(">0<");
  });
});

describe("DataTable — raw explorer rendering is unchanged", () => {
  it("still exposes the field names and the raw relation tuple", () => {
    const html = markup(false);
    expect(html).toContain("partner_name");
    expect(html).toContain("stage_id");
    expect(html).toContain("&quot;New&quot;");
  });

  it("still renders a boolean as its literal value", () => {
    expect(markup(false)).toContain(">false<");
  });
});
