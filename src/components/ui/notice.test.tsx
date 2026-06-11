/**
 * notice.test.tsx — the one banner the application uses for a warning.
 *
 * Every feature that has to say something to the user — the import page, the
 * dashboard, the settings sections, the chat page — used to draw that banner
 * on its own. The copies drifted: some used the tenant's `warning` token, some
 * used `amber-400`, some used `red-400`, and the result was a page whose
 * warnings were not the colour of the app's warnings.
 *
 * The notice is therefore a tone, not a colour: a caller names the tone and
 * the element resolves it to a token pair. The pinned contract is that every
 * tone is expressed with the theme tokens, so a tenant that re-themes the
 * application re-themes its warnings too.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NOTICE_TONES, Notice, NoticeBody, NoticeTitle, type NoticeTone } from "./notice";

/** The class attribute of the first element in the rendered markup. */
function firstClass(html: string): string {
  const match = html.match(/class="([^"]*)"/);
  if (!match?.[1]) throw new Error(`no class attribute in ${html}`);
  return match[1];
}

const TONES: NoticeTone[] = ["info", "warning", "error", "success"];

describe("Notice", () => {
  it("draws every tone with theme tokens, never with a palette step", () => {
    for (const tone of TONES) {
      const classes = firstClass(renderToStaticMarkup(<Notice tone={tone}>body</Notice>));
      expect(classes).not.toMatch(/(amber|red|emerald|green|yellow|orange|blue|zinc|gray)-/);
      expect(classes).toMatch(/border-[\w/]+/);
      expect(classes).toMatch(/bg-[\w/]+/);
    }
  });

  it("gives the warning tone the application's warning colour", () => {
    expect(NOTICE_TONES.warning).toContain("warning");
    expect(NOTICE_TONES.error).toContain("error");
    expect(NOTICE_TONES.success).toContain("accent");
  });

  it("is announced as an alert when it is an error", () => {
    const html = renderToStaticMarkup(<Notice tone="error">body</Notice>);
    expect(html).toContain('role="alert"');
  });

  it("is not a live region when it is only informative", () => {
    const html = renderToStaticMarkup(<Notice tone="info">body</Notice>);
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('role="status"');
  });

  it("renders the title and the body it is given", () => {
    const html = renderToStaticMarkup(
      <Notice tone="warning" title="Extraction warnings">
        <NoticeBody>the body</NoticeBody>
      </Notice>,
    );
    expect(html).toContain("Extraction warnings");
    expect(html).toContain("the body");
  });

  it("renders an icon when one is given", () => {
    const html = renderToStaticMarkup(
      <Notice tone="warning" icon={<span data-testid="icon" />}>
        body
      </Notice>,
    );
    expect(html).toContain('data-testid="icon"');
  });

  it("keeps the notice title readable on its own", () => {
    const classes = firstClass(renderToStaticMarkup(<NoticeTitle>Title</NoticeTitle>));
    expect(classes).toContain("font-semibold");
  });
});
