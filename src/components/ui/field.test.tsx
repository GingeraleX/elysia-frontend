/**
 * field.test.tsx — a labelled control, drawn the way the application draws it.
 *
 * The import page typed its two text fields with a bare `<input>` and a class
 * list of its own, while the rest of the application used the shared `Input`
 * primitive. The two drifted: the bare input had no focus ring, no disabled
 * state and a different border, so the import page looked like a page of a
 * different application.
 *
 * A field is therefore a label, a control and an optional hint, and the
 * control is the application's own `Input`. The label is bound to the control
 * by id, so clicking the label focuses the field — the association is a
 * contract, not a decoration.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Field, FieldHint, FieldLabel, TextField } from "./field";

describe("TextField", () => {
  it("binds the label to the control it names", () => {
    const html = renderToStaticMarkup(
      <TextField id="collection" label="Collection name" value="" onChange={() => {}} />,
    );
    expect(html).toContain('for="collection"');
    expect(html).toContain('id="collection"');
  });

  it("uses the shared input primitive rather than a bare input", () => {
    const html = renderToStaticMarkup(
      <TextField id="collection" label="Collection name" value="" onChange={() => {}} />,
    );
    // The shared input carries the focus ring and the disabled state; a bare
    // input does not.
    expect(html).toContain("focus-visible:ring-1");
    expect(html).toContain("disabled:opacity-50");
  });

  it("renders the label, the value and the placeholder it is given", () => {
    const html = renderToStaticMarkup(
      <TextField
        id="collection"
        label="Collection name"
        placeholder="e.g. Finance_Docs_2024"
        value="Finance"
        onChange={() => {}}
      />,
    );
    expect(html).toContain("Collection name");
    expect(html).toContain("e.g. Finance_Docs_2024");
    expect(html).toContain("Finance");
  });

  it("renders a hint only when one is given", () => {
    const withHint = renderToStaticMarkup(
      <TextField id="a" label="A" hint="the optional hint" value="" onChange={() => {}} />,
    );
    expect(withHint).toContain("the optional hint");
    const withoutHint = renderToStaticMarkup(
      <TextField id="b" label="B" value="" onChange={() => {}} />,
    );
    expect(withoutHint).not.toContain("the optional hint");
  });
});

describe("Field", () => {
  it("stacks the label, the control and the hint", () => {
    const html = renderToStaticMarkup(
      <Field>
        <FieldLabel htmlFor="x">Label</FieldLabel>
        <FieldHint>Hint</FieldHint>
      </Field>,
    );
    expect(html).toContain("Label");
    expect(html).toContain("Hint");
    expect(html.indexOf("Label")).toBeLessThan(html.indexOf("Hint"));
  });
});
