import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * The theme editor, now that it is a composer over twelve extracted modules.
 *
 * The unit suite proves the moved rules (presets, the translation fallback, the
 * slider's clamp) and the moved tables (tokens, white-label rows, options,
 * ranges). What it cannot see is whether the page a tenant opens still mounts
 * all of it: a section module that throws on import, a table whose translation
 * keys never resolve, a composer that forgets to render the section it selected.
 * That is this file's job, and it is the only place the whole tree runs under
 * the real bundler.
 *
 * A guest is enough — and is what the fixture offers. The page deliberately
 * freezes itself for guests (`pointer-events-none` under a frosted curtain), so
 * the assertions are about what is on screen, not about editing it.
 */

const SECTIONS = [
  "White Label",
  "Color Palette",
  "Typography",
  "Layout & Spacing",
  "Components",
  "Blob / 3D Element",
];

/** The dark palette, in the order the editor renders it. */
const PALETTE = [
  "Brand",
  "Brand Foreground",
  "Accent",
  "Accent Foreground",
  "Surface",
  "Surface Muted",
  "Destructive",
  "Warning",
  "Border",
  "Text Primary",
  "Text Secondary",
];

/** Every shipped preset, from theme-presets.ts. */
const PRESETS = ["Enviria", "Elysia", "Midnight", "Corporate", "Nature", "Minimal", "Enviria"];

/**
 * Reach the editor as a guest.
 *
 * `continueAsGuest()` rewrites the address to `?page=chat`, so a guest cannot be
 * handed a different view in the same document: the click wins and the editor
 * unmounts a frame later. Become a guest first, then address the view — guest
 * state lives in localStorage, so the second visit boots straight into it.
 */
async function openThemeEditor(page: Page): Promise<void> {
  await page.goto("/en/app");

  // Without Docker the fixture serves a placeholder instead of the app.
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  // The auth gate is client-rendered, so it is never there on the first paint.
  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();

  await page.goto("/en/app?page=theme");
  await expect(page.getByText(/read-only in guest mode/i)).toBeVisible();
}

test("the composer mounts every section and the preset gallery", async ({ page }) => {
  await openThemeEditor(page);

  // The six section links come from SECTIONS_META + SECTION_I18N_KEY; a missing
  // one means a section was extracted but never wired back into the switcher.
  for (const label of SECTIONS) {
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  }

  // The preset strip is its own component with its own state; it renders before
  // any section does, and every built-in chip is there exactly once.
  await expect(page.getByText("Presets", { exact: true })).toBeVisible();
  for (const name of PRESETS) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);
  }

  // Nothing leaked a raw translation key: the fallback rule is doing its job.
  await expect(page.getByText(/settings\.theme\./)).toHaveCount(0);
});

test("the extracted palette table reaches the screen in order", async ({ page }) => {
  await openThemeEditor(page);

  await expect(page.getByText("Color Palette", { exact: true }).first()).toBeVisible();

  // Every row is `SettingTitle`, which renders its label as the only bold
  // paragraph in the row. Reading them back proves the table — not the markup —
  // decides what the editor offers and in which order.
  const titles = (await page.locator("p.font-bold").allInnerTexts()).map((text) => text.trim());
  expect(titles.filter((text) => PALETTE.includes(text))).toEqual(PALETTE);

  // The two auto-derived rows show the derivation preview as their placeholder,
  // which is the only place TEXT_TOKEN_FIELDS.auto is visible to a tenant.
  await expect(page.locator('input[placeholder^="auto ("]').first()).toBeVisible();

  // The advanced overrides are one collapsible above four rows; its header is a
  // module of its own and must be there even while closed.
  await expect(page.getByText("Advanced settings", { exact: true })).toBeVisible();
});

/**
 * The Blob / 3D section is where the shared slider and color rows live, and
 * nothing above it proves they mount: the unit suite has no DOM, and the two
 * tests in this file only see the section LINK, not its content. A panel that
 * throws on import, a row that lost its label or a readout slot that renders
 * the raw number are all invisible to `tsc`.
 *
 * A guest cannot click. The workspace wraps the whole editor in
 * `pointer-events-none`, which makes Playwright's actionability hit-test fail,
 * but a dispatched bubbling MouseEvent still reaches the handler React
 * attaches at the root. The curtain is a UI affordance for read-only
 * visitors, not a boundary the test has to respect.
 */
test("the globe controls mount every shared row, with both readout shapes", async ({ page }) => {
  await openThemeEditor(page);

  // A programmatic click, dispatched so it bubbles to React's root listener.
  // `el.click()` is not available here: the locator's element type is the
  // union `HTMLElement | SVGElement`, and SVGElement has no click method.
  await page
    .getByText("Blob / 3D Element", { exact: true })
    .first()
    .evaluate((node) => node.dispatchEvent(new MouseEvent("click", { bubbles: true })));

  // The panel is mounted when its own readouts are on screen. "Live preview"
  // is not a usable signal: the section renders it twice, once in the mobile
  // sticky box (`block lg:hidden`) and once in the desktop one, so the first
  // match is deliberately hidden at this viewport. The frame cap says one
  // thing and nothing else on the page says it.
  await expect(page.getByText("60+ (display refresh)", { exact: true })).toBeVisible();

  // 16 range rows and 4 color rows, all of them the extracted sub-components.
  // Only one section is mounted at a time (`key={activeSection}` plus the
  // conditional arms), and the two previews are canvases, so a page-wide count
  // is the blob panel's own.
  await expect(page.locator('input[type="range"]')).toHaveCount(16);
  await expect(page.locator('input[type="color"]')).toHaveCount(4);

  // The other row that does NOT mirror the raw number: the pixel-ratio cap
  // formats it. Defaults are 1 and 60.
  await expect(page.getByText("1.00\u00d7", { exact: true })).toBeVisible();

  // The noise sliders are inert until surface grain is on, and say so.
  await expect(page.getByText(/Surface grain is off/)).toBeVisible();
  await expect(page.locator('input[type="range"][disabled]')).toHaveCount(2);

  // A row whose translation key failed to resolve would print the key itself.
  await expect(page.getByText(/settings\.theme\./)).toHaveCount(0);
});
