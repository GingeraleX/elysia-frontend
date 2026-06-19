/**
 * markdown-format.test.tsx — the answer renderer's streaming guarantees.
 *
 * Two ways a streamed answer used to break the reading column:
 *
 *  - A fenced code block keeps its line breaks, so a single long line — a
 *    streamed JSON payload that fell back to code, or a genuine snippet — has
 *    no break point and pushes the whole chat column off the right edge. Every
 *    <pre> is wrapped in its own horizontal scroller, the same containment the
 *    GFM table gets, so the block scrolls inside its box and the width stays put.
 *
 *  - A horizontal rule the model types as `---` and then keeps typing past on
 *    the same line (`---Revenue…`) flashes as <hr> and is then removed from the
 *    DOM, because CommonMark re-reads the line as a paragraph once a character
 *    lands after the dashes. The rule has to survive the rest of the stream.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import MarkdownFormat from "./markdown-format";

const render = (text: string) => renderToStaticMarkup(<MarkdownFormat text={text} />);

describe("MarkdownFormat — code block containment", () => {
  it("wraps a fenced code block in a bounded horizontal scroller", () => {
    const html = render("```json\n{\"data\":\"" + "x".repeat(500) + "\"}\n```");

    expect(html).toContain("<pre");
    expect(html).toContain("max-w-full min-w-0 overflow-x-auto");
  });

  it("puts the pre inside the scroller, not beside it", () => {
    const html = render("```\n" + "a".repeat(1000) + "\n```");

    // The scroller's opening tag is immediately followed by the pre it bounds.
    expect(html).toMatch(/overflow-x-auto[^>]*>\s*<pre/);
  });

  it("leaves a short code block readable", () => {
    const html = render("```python\nprint(\"hi\")\n```");

    // Syntax highlighting splits tokens into spans, so assert the pieces.
    expect(html).toContain("language-python");
    expect(html).toContain("print");
    expect(html).toContain("hi");
    expect(html).toContain("<pre");
  });
});

describe("MarkdownFormat — a streamed horizontal rule stays put", () => {
  const hasHr = (text: string) => /<hr\s*\/?>/.test(render(text));

  it("keeps the rule once content lands on the same line", () => {
    // The model types `---`, which renders as <hr>, then keeps typing on the
    // same line. CommonMark re-reads `---Content` as a paragraph and drops the
    // <hr> from the DOM mid-stream. Once the rule has shown, every longer
    // prefix of the stream must keep it.
    const answer = "Intro text.\n\n---Content after rule.";
    let shown = false;
    for (let i = 1; i <= answer.length; i++) {
      const hr = hasHr(answer.slice(0, i));
      if (shown) expect(hr).toBe(true);
      shown = shown || hr;
    }
    expect(shown).toBe(true);
  });

  it("renders the rule and the content that followed it", () => {
    const html = render("Intro text.\n\n---Content after rule.");

    expect(html).toContain("<hr");
    expect(html).toContain("Content after rule.");
    // The dash run became a rule, not literal text in a paragraph.
    expect(html).not.toContain("---Content");
  });

  it("keeps inline formatting in the content after the rule", () => {
    const html = render("---**Revenue:** $50,000");

    expect(html).toContain("<hr");
    expect(html).toContain("<strong>");
    expect(html).toContain("Revenue:");
  });

  it("leaves a well-formed rule alone", () => {
    const html = render("Intro text.\n\n---\n\nContent after rule.");

    expect(html).toContain("<hr");
    expect(html).toContain("Content after rule.");
  });

  it("does not invent a rule from a two-dash paragraph", () => {
    expect(render("-- not a rule")).not.toContain("<hr");
  });

  it("does not invent a rule from dashes inside a sentence", () => {
    expect(render("Revenue --- expenses")).not.toContain("<hr");
  });

  it("does not mistake asterisk emphasis for a rule", () => {
    const html = render("***bold text***");

    expect(html).not.toContain("<hr");
    expect(html).toContain("bold text");
  });
});

describe("MarkdownFormat — the separator format the model actually emits", () => {
  const hasHr = (text: string) => /<hr\s*\/?>/.test(render(text));

  it("renders a rule glued to the previous line by a single newline", () => {
    // The model writes `…documentation.\n---Pricing Plans\n…` with no blank
    // line, so CommonMark folds the rule into the previous paragraph as a lazy
    // continuation and the dashes render as literal text. The rule must still
    // separate the sections.
    const html = render("Para one.\n---Title\nMore text.");

    expect(html).toContain("<hr");
    expect(html).toContain("Para one.");
    expect(html).toContain("Title");
    expect(html).not.toContain("---Title");
  });

  it("keeps that rule stable while the section title streams in", () => {
    const answer = "Para one.\n---Title\nMore text.";
    let shown = false;
    for (let i = 1; i <= answer.length; i++) {
      const hr = hasHr(answer.slice(0, i));
      if (shown) expect(hr).toBe(true);
      shown = shown || hr;
    }
    expect(shown).toBe(true);
  });

  it("splits every rule in a multi-section answer", () => {
    const html = render("Intro.\n---First\nAlpha.\n---Second\nBeta.");

    expect(html.match(/<hr\s*\/?>/g)).toHaveLength(2);
    expect(html).toContain("First");
    expect(html).toContain("Second");
    expect(html).not.toContain("---First");
    expect(html).not.toContain("---Second");
  });

  it("renders a bare rule after a single newline as a rule, not a heading", () => {
    const html = render("Para one.\n---\nMore text.");

    expect(html).toContain("<hr");
    expect(html).not.toContain("<h2");
    expect(html).toContain("Para one.");
    expect(html).toContain("More text.");
  });
});

describe("MarkdownFormat — a separator that closes a bulleted list", () => {
  const hasHr = (text: string) => /<hr\s*\/?>/.test(render(text));

  it("renders a rule glued to the last bullet by a single newline", () => {
    // The model lists the pricing plans as bullets, then writes the next
    // section's rule on a single newline. CommonMark folds `---Target` into the
    // last <li> as a lazy continuation, so the dashes render as literal text
    // inside the bullet and the separator never appears.
    const html = render(
      "- Solo: 99 per month.\n- Business: 790 per month.\n---Target and Features\nThe documents detail the audience.",
    );

    expect(html).toContain("<hr");
    expect(html).toContain("Target and Features");
    expect(html).toContain("The documents detail the audience.");
    expect(html).not.toContain("---Target");
    // The bullets before the rule survive as a list.
    expect(html).toContain("<li>");
    expect(html).toContain("Solo");
    expect(html).toContain("Business");
  });

  it("keeps the bold bullets and lifts the rule out of the list", () => {
    const html = render(
      "- **Solo**: costs **99** per month.\n- **Business**: costs **790** per month.\n---Target and Features\nDetail.",
    );

    expect(html).toContain("<hr");
    expect(html).toContain("<strong>Solo</strong>");
    expect(html).toContain("Target and Features");
    expect(html).not.toContain("---Target");
  });

  it("splits every rule when a list sits between two sections", () => {
    const html = render("Intro.\n---Pricing\n- a\n- b\n---Target\nMore.");

    expect(html.match(/<hr\s*\/?>/g)).toHaveLength(2);
    expect(html).toContain("Pricing");
    expect(html).toContain("Target");
    expect(html).not.toContain("---Pricing");
    expect(html).not.toContain("---Target");
  });

  it("keeps a rule between two bullets in reading order", () => {
    const html = render("- item one\n---Title\n- item two");

    const one = html.indexOf("item one");
    const rule = html.indexOf("<hr");
    const title = html.indexOf("Title");
    const two = html.indexOf("item two");
    expect(one).toBeGreaterThanOrEqual(0);
    expect(one).toBeLessThan(rule);
    expect(rule).toBeLessThan(title);
    expect(title).toBeLessThan(two);
    expect(html).not.toContain("---Title");
  });

  it("keeps the closing rule stable while the section title streams in", () => {
    const answer = "- Solo: 99\n- Business: 790\n---Target and Features\nDetail.";
    let shown = false;
    for (let i = 1; i <= answer.length; i++) {
      const hr = hasHr(answer.slice(0, i));
      if (shown) expect(hr).toBe(true);
      shown = shown || hr;
    }
    expect(shown).toBe(true);
  });
});