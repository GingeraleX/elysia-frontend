import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openApp, signInAsOwner } from "./support/session";

/**
 * The models editor, now that it is fourteen modules.
 *
 * The section was 1,457 lines: four fallback tables, two slot helpers, and nine
 * JSX blocks that each closed over the same forty identifiers. Every block lives
 * in its own module now, and the page passes what each one needs. Typechecking
 * says the props line up; only the browser says the page still renders — a card
 * can receive every prop it declares and still be missing from the tree.
 *
 * The editor is the owner tier's Configuration section now, so the reader is the
 * fixture's OWNER rather than a guest: a guest is refused the section outright
 * and would never see a card to assert on. The tab it opens on is the process's
 * active mode, which the fixture pins to local — that is what puts the GPU and
 * tuning cards on screen.
 */

/** One label per module, in the order the page renders them. */
const BLOCKS = [
  /Online \(Cloud\)/,
  /Offline \(Local\)/,
  /Base Model/,
  /Complex Model/,
  /Embedding Model/,
  /API Base URL/,
  /Memory estimate/,
  /GPU Stack Status/,
  /^Note$/,
  /^Recommendation$/,
];

/** Reach the models editor: sign in as the owner, then address its section. */
async function openModelsEditor(page: Page): Promise<void> {
  await openApp(page);
  await signInAsOwner(page);

  await page.goto("/en/app?page=settings&section=configuration");

  // The mode arrives from the backend a tick after mount and the tab snaps to
  // it, so the local-only memory card is the signal that the editor has settled
  // — asserting on the cloud tab's cards would pass against the wrong stack.
  await expect(page.getByText(/Memory estimate/)).toBeVisible();
}

test("every extracted section still mounts", async ({ page }) => {
  await openModelsEditor(page);

  for (const label of BLOCKS) {
    await expect(page.getByText(label).first()).toBeVisible();
  }

  // The two slot cards are the only place the flash and brain selects live.
  await expect(page.getByText("Provider", { exact: true })).toHaveCount(2);

  // Nothing leaked a raw translation key.
  await expect(page.getByText(/settings\.models\./)).toHaveCount(0);
});

test("the extracted controls keep their own contract", async ({ page }) => {
  await openModelsEditor(page);

  // TempSlider: every temperature is a 0–2.00 range held in hundredths, so the
  // stored value cannot drift from what the slider can express.
  const ranges = page.locator('input[type="range"]');
  const sliders = await ranges.count();
  // A new account is seeded with a local model in both slots, so the tuning rows
  // must be there; without this the loops below would pass on an empty page.
  expect(sliders).toBeGreaterThan(0);
  for (let index = 0; index < sliders; index += 1) {
    await expect(ranges.nth(index)).toHaveAttribute("min", "0");
    await expect(ranges.nth(index)).toHaveAttribute("max", "200");
    await expect(ranges.nth(index)).toHaveAttribute("step", "5");
  }

  // The five temperature presets ship as one group per slider.
  const presets = await page.getByRole("button", { name: /^(0\.0|0\.6|0\.7|1\.0|1\.5)$/ }).count();
  expect(presets).toBe(sliders * 5);

  // CtxSelector: choices come from the fixed ladder and never exceed it.
  const ladder = ["2k", "4k", "8k", "16k", "32k", "64k", "128k", "256k"];
  const ctx = await page
    .getByRole("button", { name: /^(2k|4k|8k|16k|32k|64k|128k|256k)\b/ })
    .allInnerTexts();
  for (const text of ctx) {
    expect(ladder.some((label) => text.startsWith(label))).toBe(true);
  }
  expect(ctx.length).toBeLessThanOrEqual(sliders * ladder.length);

  // MemoryCard: the GPU total is the one editable number, clamped 4–128 GB.
  const gpu = page.locator('input[type="number"][min="4"][max="128"]');
  await expect(gpu).toHaveCount(1);
  const total = Number(await gpu.inputValue());
  expect(total).toBeGreaterThanOrEqual(4);
  expect(total).toBeLessThanOrEqual(128);
});
