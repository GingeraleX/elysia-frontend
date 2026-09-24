/**
 * Stop a lone `---` under a paragraph from being swallowed as a setext heading.
 *
 * CommonMark reads `text\n---` (single newline, no blank line) as a level-2
 * heading whose underline is the dashes, so a separator the model typed after a
 * paragraph turns the paragraph into a heading and the rule never renders.
 * Disabling the setext underline leaves the dashes a thematic break instead.
 * Models write ATX (`#`) headings in chat, so nothing real is lost.
 */

/** The slice of the unified processor a syntax-extension plugin needs. */
interface RemarkProcessor {
  data(key: string, value?: unknown): unknown;
}

export function remarkDisableSetext(this: RemarkProcessor): void {
  const extensions = (this.data("micromarkExtensions") as unknown[] | undefined) ?? [];
  extensions.push({ disable: { null: ["setextUnderline"] } });
  this.data("micromarkExtensions", extensions);
}
