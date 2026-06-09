import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * The collection explorer, and specifically its Files tab.
 *
 * `data-explorer.tsx` delegates the files view to `CollectionFilesPanel`.
 * Nothing in the unit suite can see that edge: there is no DOM renderer, and
 * the panel's own pure reader IS covered (collection-files.test.ts) while the
 * mount is not. A parent that stopped rendering the panel would keep every
 * unit test, the type checker and the production build green — the view would
 * simply go blank for the tenant. This file is the only place that edge runs.
 *
 * The collection is chosen from the dashboard's own cards rather than a
 * hardcoded name, so the spec follows whatever the showcase tenant holds.
 *
 * A guest cannot click: `app-shell` wraps the workspace in
 * `pointer-events-none`, which defeats Playwright's actionability hit-test.
 * A dispatched bubbling MouseEvent still reaches the handler React attaches at
 * the root — the curtain is a read-only affordance, not a boundary to respect.
 */
async function openAsGuest(page: Page): Promise<void> {
  await page.goto("/en/app");

  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  // The auth gate is client-rendered, so it is absent on the first paint.
  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();
}

/** Enter the dashboard and dispatch a click on the first collection card. */
async function openFirstCollection(page: Page): Promise<string> {
  await page.goto("/en/app?page=data");

  const card = page.locator("div.cursor-pointer", { has: page.locator("p.truncate") }).first();
  await expect(card).toBeVisible({ timeout: 30_000 });

  const name = (await card.locator("p.truncate").first().innerText()).trim();
  expect(name.length).toBeGreaterThan(0);

  await card.evaluate((node) => node.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  return name;
}

test("the explorer's Files tab renders the extracted panel", async ({ page }) => {
  await openAsGuest(page);
  const collectionName = await openFirstCollection(page);

  // The explorer took the card: the breadcrumb names the collection.
  await expect(page.getByText(collectionName).first()).toBeVisible();

  // The table view owns the search field (placeholder "Search <collection>").
  // Its disappearance is what proves the view state moved — and the panel
  // assertion below is what proves something rendered in its place.
  await expect(page.getByPlaceholder(/Search /).first()).toBeVisible();

  const filesTab = page.getByRole("button", { name: /Files/ }).first();
  await expect(filesTab).toBeEnabled();
  await filesTab.evaluate((node) => node.dispatchEvent(new MouseEvent("click", { bubbles: true })));

  await expect(page.getByPlaceholder(/Search /)).toHaveCount(0);

  // The panel renders one of exactly two states: the per-file rows, or the
  // "no file-level metadata" placeholder. Either one means CollectionFilesPanel
  // mounted; the union is what fails when the parent stops rendering it.
  const fileRows = page.locator("div.min-w-0 p.truncate");
  const emptyState = page.getByText(/No file-level metadata available/);
  await expect(emptyState.or(fileRows).first()).toBeVisible();

  // A row whose translation key failed to resolve would print the key itself.
  // Listed by name rather than matched loosely: "data." also occurs inside
  // ordinary filenames like mydata.txt, which must not read as a leak.
  await expect(
    page.getByText(
      /\bdata\.(searchCollection|tabFiles|noFileMetadata|files_count_other|files_count_one|records|delete)\b/,
    ),
  ).toHaveCount(0);
});
