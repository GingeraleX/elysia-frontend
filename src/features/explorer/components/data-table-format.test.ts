import { describe, expect, it } from "bun:test";
import { formatCellText, formatColumnLabel, isEmptyCell } from "./data-table-format";

describe("isEmptyCell", () => {
  it("treats Odoo's unset markers as empty", () => {
    expect(isEmptyCell(false)).toBe(true);
    expect(isEmptyCell(null)).toBe(true);
    expect(isEmptyCell(undefined)).toBe(true);
    expect(isEmptyCell("")).toBe(true);
  });

  it("keeps a real zero, a real false-looking string and a relation pair", () => {
    expect(isEmptyCell(0)).toBe(false);
    expect(isEmptyCell("false")).toBe(false);
    expect(isEmptyCell([1, "New"])).toBe(false);
    expect(isEmptyCell(true)).toBe(false);
  });
});

describe("formatCellText", () => {
  it("reads an Odoo many2one pair as its label, not the raw tuple", () => {
    expect(formatCellText([1, "New"])).toBe("New");
    expect(formatCellText([9, "Acme Corporation"])).toBe("Acme Corporation");
  });

  it("leaves other arrays and objects as JSON", () => {
    expect(formatCellText([1, 2, 3])).toBe("[1,2,3]");
    expect(formatCellText({ a: 1 })).toBe('{"a":1}');
    expect(formatCellText([1, "New", "extra"])).toBe('[1,"New","extra"]');
  });

  it("passes scalars through", () => {
    expect(formatCellText(0)).toBe("0");
    expect(formatCellText(4.74)).toBe("4.74");
    expect(formatCellText("Campbell: Chairs")).toBe("Campbell: Chairs");
    expect(formatCellText(true)).toBe("true");
  });
});

describe("formatColumnLabel", () => {
  it("spaces and titles a snake_case field name", () => {
    expect(formatColumnLabel("partner_name")).toBe("Partner Name");
    expect(formatColumnLabel("expected_revenue")).toBe("Expected Revenue");
    expect(formatColumnLabel("activity_date_deadline")).toBe("Activity Date Deadline");
    expect(formatColumnLabel("country_code")).toBe("Country Code");
  });

  it("drops the relational _id suffix and names the identifier column", () => {
    expect(formatColumnLabel("stage_id")).toBe("Stage");
    expect(formatColumnLabel("parent_id")).toBe("Parent");
    expect(formatColumnLabel("id")).toBe("ID");
  });

  it("leaves an already readable name intact", () => {
    expect(formatColumnLabel("name")).toBe("Name");
    expect(formatColumnLabel("email")).toBe("Email");
  });
});
