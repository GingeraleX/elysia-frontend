/**
 * Renders schema.org structured data.
 *
 * Server-safe: no hooks, no client state, so the JSON-LD is present in the
 * HTML a crawler receives rather than only after hydration.
 *
 * The `<` escape is not decoration. Inside a <script> element the parser ends
 * the block at the first literal `</`, and JSON.stringify is free to emit one —
 * a translated product name, or a `</b>` in a description, would close the tag
 * early and let the rest of the document be parsed as markup. Escaping to
 * `\u003c` is a no-op for JSON's own grammar and impossible for the HTML parser
 * to misread.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
  );
}
