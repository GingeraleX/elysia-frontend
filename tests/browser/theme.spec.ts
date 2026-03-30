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
