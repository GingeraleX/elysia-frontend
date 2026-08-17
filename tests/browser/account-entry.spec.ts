import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { continueAsGuest, openApp } from "./support/session";

/**
 * Where the account lives in each layout.
 *
 * The default layout's sidebar has no profile row, so the floating bubble is
 * its only account entry and it stays. Enviria carries the account in the
 * sidebar's footer, and as a drawer that footer is simply behind the panel:
 * the reader opens the panel and the account is there. A floating copy of it
 * on the page would be a second door to a place the layout had already named.
 */

/** The Enviria layout, written the way the theme editor writes it. */
async function useEnviriaLayout(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      "theme.user",
      JSON.stringify({ uuid: "e2e-enviria", layout: { layoutPreset: "enviria" } }),
    );
  });
}

test("the enviria layout has no floating account bubble", async ({ page }) => {
  await useEnviriaLayout(page);
  await openApp(page);
  await continueAsGuest(page);

  // The drawer closed: the account is behind the panel, and the page does
  // not carry a second copy of it.
  await expect(page.locator("[data-account-bubble]")).toHaveCount(0);
});

test("the default layout keeps its floating account bubble", async ({ page }) => {
  await openApp(page);
  await continueAsGuest(page);

  await expect(page.locator("[data-account-bubble]")).toHaveCount(1);
});
