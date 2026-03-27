import { expect, test } from "@playwright/test";

/**
 * The landing page, now that it is a composition of section modules.
 *
 * The unit suite covers the pieces that were pulled out of it — the blob
 * choreography, the case bank, the parsers, the editorial tables — but a moved
 * component can be perfectly typed and still render nothing: a section that no
 * longer mounts, a table whose copy keys resolve to themselves, a marquee whose
 * JSON never parses. This is the browser saying the page a visitor gets is
 * still the page, and it is the only place that exercises the whole tree
 * (hero → marquee → manifesto → platform → use cases → cta → footer) together.
 */

const SECTIONS = ["manifesto", "platform", "use-cases", "cta"];

test("a visitor with no session gets the editorial page", async ({ page }) => {
  await page.goto("/en");

  // Without Docker the fixture serves a placeholder instead of the app.
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  // The hero lockup: one h1, three lines, from en.json.
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).toContainText("Your data.");
  await expect(heading).toContainText("Your way");

  // Every numbered section in the nav exists exactly once, in reading order.
  for (const id of SECTIONS) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
  const anchors = await page
    .locator("section[id]")
    .evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(anchors).toEqual(["manifesto", "platform", "use-cases", "cta"]);

  // The nav's four anchors (desktop pill) point at those sections.
  const navHrefs = await page
    .locator("nav a[href^='#']")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  expect(navHrefs).toEqual(["#manifesto", "#platform", "#use-cases", "#cta"]);

  // The entity's stage and the footer are mounted too — the page is whole.
  await expect(page.locator('[data-blob-anchor="hero"]')).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
});

test("the tables extracted from the components reach the screen", async ({ page }) => {
  await page.goto("/en");

  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  // CTA_STATS: four claims, each with its number rendered.
  const cta = page.locator("#cta");
  for (const value of ["100%", "∞", "Full", "0"]) {
    await expect(cta.getByText(value, { exact: true })).toHaveCount(1);
  }

  // PARSE'd marquee copy: the ticker is doubled, so each item appears twice.
  // (A failed parse would fall back to MARQUEE_FALLBACK, which still renders —
  // what this catches is the marquee not mounting at all.)
  const marquee = page.locator(".marquee");
  await expect(marquee).toHaveCount(1);
  await expect(marquee.getByText("Local-first", { exact: true })).toHaveCount(2);

  // The oracle's chrome is one card in the hero, not twelve stacked.
  await expect(page.locator('[data-blob-anchor="hero"] .surface-glass')).toHaveCount(1);

  // No raw translation key leaked into the page: a missing key renders as its
  // own name, and `landing.` at the start of a text node is the tell.
  const leaked = await page
    .locator("body")
    .evaluate((body) => /(^|\s)landing\.[a-z]/i.test(body.textContent ?? ""));
  expect(leaked).toBe(false);
});
