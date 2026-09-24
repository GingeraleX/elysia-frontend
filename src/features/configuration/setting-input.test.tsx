/**
 * setting-input.test.tsx — the unit, the range and the step a numeric field states.
 *
 * `tree_timeout` was stored as `10` and read as milliseconds, so the field said
 * nothing about what the number meant and a reader had no way to tell ten
 * seconds from ten milliseconds. A numeric field now carries its unit and the
 * range the backend accepts, so the form and the endpoint agree in the open.
 *
 * The budgets are shown in seconds while they are stored in milliseconds, so a
 * field also has to accept a fraction of one: a number input steps by 1 unless
 * the caller says otherwise, and `1.24` would be reported as an invalid field.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import SettingInput from "./setting-input";

function numeric(
  props: { unit?: string; min?: number; max?: number; step?: number | "any"; value?: number } = {},
): string {
  const { value = 300, ...rest } = props;
  return renderToStaticMarkup(
    <SettingInput isProtected={false} value={value} onChange={() => {}} {...rest} />,
  );
}

describe("a numeric setting input", () => {
  it("states the unit beside the field when one is given", () => {
    expect(numeric({ unit: "s" })).toContain(">s<");
  });

  it("states no unit when none is given", () => {
    // Ports and counts are unitless; a stray suffix there would be a lie.
    const markup = numeric();
    expect(markup).not.toContain(">s<");
  });

  it("carries the range the backend accepts onto the input", () => {
    const markup = numeric({ unit: "s", min: 1, max: 1_800 });
    expect(markup).toContain('min="1"');
    expect(markup).toContain('max="1800"');
  });

  it("leaves the range off when the caller declares none", () => {
    const markup = numeric();
    expect(markup).not.toContain("min=");
    expect(markup).not.toContain("max=");
  });

  it("shows the value it was given", () => {
    expect(numeric({ unit: "s" })).toContain('value="300"');
    expect(numeric({ unit: "s", value: 1.24 })).toContain('value="1.24"');
  });

  it("carries the caller's step, so a fraction is not a mismatch", () => {
    expect(numeric({ unit: "s", step: "any", value: 1.24 })).toContain('step="any"');
  });

  it("leaves the step off when the caller declares none", () => {
    // Ports and counts are whole numbers, where the browser's own step is right.
    expect(numeric()).not.toContain("step=");
  });
});
