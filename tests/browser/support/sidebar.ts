import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** The width below which the sidebar is a sheet rather than a panel (`useIsMobile`). */
const SHEET_BREAKPOINT = 1024;

/**
 * Press the toggle that is actually on the screen.
 *
 * There are three of them — the panel's own header, the floating button that
 * appears when the panel is away, and the phone's top bar — and which one can
 * be pressed depends on the state the panel is in. The panel's own toggle goes
 * off the left edge with it, so it is the wrong one to press precisely when the
 * panel needs opening. A bounding box answers both questions at once: it is
 * null for a toggle the layout has hidden, and negative for one it has moved
 * off-screen.
 *
 * Found by `data-sidebar` rather than by name: the name is copy, and it is
 * translated.
 */
async function pressToggle(page: Page): Promise<void> {
  const toggles = page.locator('[data-sidebar="trigger"]');
  const count = await toggles.count();
  for (let index = 0; index < count; index++) {
    const toggle = toggles.nth(index);
    const box = await toggle.boundingBox();
    if (box && box.x >= 0 && box.y >= 0) {
      await toggle.click();
      return;
    }
  }
  throw new Error("no sidebar toggle is on the screen");
}

/**
 * Open the sidebar, and know that it is open.
 *
 * A collapsed sidebar is translated off the left edge rather than hidden, so
 * every control inside it still answers `isVisible()`. A helper that asks one of
 * those controls whether the panel is open therefore reads "yes" while the panel
 * is off-screen — and then clicks the toggle, which *closes* an open one. The
 * wrapper's own `data-state` is the only honest answer, and it is also what
 * decides whether a click can land at all: Playwright refuses an element outside
 * the viewport, however visible it claims to be.
 *
 * On a phone there is no wrapper to ask: the sidebar is a sheet that is not in
 * the document until it opens, so there the sheet itself is the answer.
 */
export async function openSidebar(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) < SHEET_BREAKPOINT) {
    const sheet = page.locator('[data-sidebar="sidebar"][data-mobile="true"]');
    if (!(await sheet.isVisible().catch(() => false))) {
      await pressToggle(page);
    }
    await expect(sheet).toBeVisible();
    return;
  }

  const sidebar = page.locator("[data-state][data-collapsible][data-side]").first();
  await expect(sidebar).toBeAttached();
  if ((await sidebar.getAttribute("data-state")) !== "expanded") {
    await pressToggle(page);
  }
  await expect(sidebar).toHaveAttribute("data-state", "expanded");
}
