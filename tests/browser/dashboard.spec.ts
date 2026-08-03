import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * The data dashboard's tiles.
 *
 * The tiles count up to the numbers the list already holds, and they do it
 * with an animation. The counts themselves are computed after the tile
 * mounts — the first render carries a zero — so an animation that only ever
 * runs once spends itself on that zero: the real number arrives with nothing
 * left to animate it, and every tile stays at 0 until the reader presses
 * Refresh, which is the only thing that restarts the count.
 *
 * Nothing in the unit suite can see this edge: there is no DOM renderer, and
 * the failure is in the wiring between a prop and an animation, not in a
 * value anyone can compute. This file is the only place that edge runs.
 *
 * A guest is what the fixture offers, and the showcase tenant holds the
 * collection the dashboard counts.
 */
async function openDashboard(page: Page): Promise<void> {
  await page.goto("/en/app");

  // Without Docker the fixture serves a placeholder instead of the app.
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();

  await page.goto("/en/app?page=data");
  await expect(page.getByText(/Available Sources \(\d+\)/)).toBeVisible({ timeout: 30_000 });
}

/** The number a tile shows, read from the value above its own label. */
function tileNumber(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .first()
    .locator("xpath=preceding-sibling::p[1]");
}

test("the tiles carry the numbers the list already holds", async ({ page }) => {
  await openDashboard(page);

  // What the list says, read from the section heading.
  const listed = Number(
    /Available Sources \((\d+)\)/.exec(await page.locator("body").innerText())?.[1] ?? "-1",
  );
  expect(listed).toBeGreaterThan(0);

  // The tile must agree with it — no press of Refresh in between. The number
  // counts up, so the assertion waits for the animation to land.
  await expect(tileNumber(page, "Data Sources")).toHaveText(String(listed), { timeout: 15_000 });
});

/**
 * The collection card's badge.
 *
 * It counts up to the collection's total, and the total moves under the card:
 * an import refetches the list, the count changes, and the card stays mounted.
 * A count-up that only ever runs once spends itself on the value the card was
 * born with, so the badge keeps the old number — the dashboard's tiles had
 * exactly this bug, and the card was left with it.
 *
 * The collections list is served from a mock so the count can change under the
 * card without an import: the first response says 7, the next says 21.
 */
test("the card's badge follows the count when it changes", async ({ page }) => {
  let total = 7;
  await page.route("**/guest/collections*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        collections: [
          {
            name: "Probe Collection",
            display_name: "Probe Collection",
            weaviate_collection_name: "Probe_Collection",
            total,
            processed: true,
            status: "analyzed",
          },
        ],
      }),
    }),
  );

  await openDashboard(page);

  const name = page.getByText("Probe Collection").first();
  await expect(name).toBeVisible({ timeout: 15_000 });
  const badge = name.locator("xpath=following-sibling::div[1]");
  await expect(badge).toHaveText("7", { timeout: 15_000 });

  // The count moves while the card stays mounted: the refresh refetches the
  // list, and the badge has to follow it.
  total = 21;
  await page.locator("button.border-accent").first().click();
  await expect(badge).toHaveText("21", { timeout: 15_000 });
});
