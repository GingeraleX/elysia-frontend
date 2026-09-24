import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { continueAsGuest, openApp } from "./support/session";

/**
 * The Enviria layout's two drawers: the sidebar that slides out of the way and
 * the chat bar that folds in from the top.
 *
 * Both are opened by the same handle, and both answer the same way — the panel
 * travels with the pointer while it is being dragged, so the reader can see
 * what is inside before deciding to open it, and a drag that reaches halfway
 * opens the panel on its own instead of asking for an endless pull.
 *
 * The handle is found by its own attribute rather than by its label: the label
 * is copy, and it is translated.
 */

/** The sidebar's handle: it drags sideways. */
const SIDEBAR_HANDLE = '[data-slide-handle="horizontal"]';

/** The chat bar's handle: it drags up and down. */
const BAR_HANDLE = '[data-slide-handle="vertical"]';

/** The sidebar's panel, and the wrapper that says whether it is open. */
const SIDEBAR_PANEL = '[data-sidebar="sidebar"]';
const SIDEBAR_WRAPPER = "[data-state][data-collapsible][data-side]";

/** The chat bar, and the grid inside it that carries its height. */
const BAR = "#chat-mode-bar";
const BAR_GRID = "#chat-mode-bar > div";

/**
 * The Enviria layout.
 *
 * The layout is the tenant's own setting, so it is written the way the theme
 * editor writes it: a saved user theme in localStorage, which outranks the
 * packaged one until the server sends a theme of its own.
 */
async function useEnviriaLayout(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      "theme.user",
      JSON.stringify({
        uuid: "e2e-enviria",
        layout: { layoutPreset: "enviria" },
      }),
    );
  });
}

/**
 * The sidebar, closed.
 *
 * The theme's "collapsed by default" is read when the app mounts and the
 * theme arrives after that, so the sidebar starts open however the theme is
 * set. It is closed the way a reader closes it — with the handle — which is
 * also the only way that works: the Enviria sidebar has no other door.
 */
async function closeSidebar(page: Page): Promise<void> {
  const wrapper = page.locator(SIDEBAR_WRAPPER).first();
  await expect(wrapper).toHaveAttribute("data-state", "expanded");
  await page.locator(SIDEBAR_HANDLE).first().click();
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");
}

/** How far the panel travels, in px: as wide as it is. */
async function panelTravel(page: Page): Promise<number> {
  return (await page.locator(SIDEBAR_PANEL).first().boundingBox())?.width ?? 256;
}

/**
 * The panel, at rest, closed.
 *
 * The drawer springs into place, so the moment after it is told to close it
 * is still on its way. Measuring then reads a place the panel is passing
 * through rather than the place it lives — and the handle, which rides the
 * same motion, is travelling too, so a grab taken from its old position
 * lands on empty space. So the panel is waited for at its home first.
 */
async function closedPanelLeft(page: Page): Promise<number> {
  const travel = await panelTravel(page);
  await expect
    .poll(async () => leftOf(page, SIDEBAR_PANEL), { timeout: 15_000 })
    .toBeLessThanOrEqual(-travel + 1);
  return -travel;
}

/**
 * A slow drag.
 *
 * Slow is the point: the handle reads a quick flick as an answer of its own,
 * so a drag that is meant to fall short of halfway has to be made slowly
 * enough not to be one.
 */
async function dragBy(
  page: Page,
  from: { x: number; y: number },
  dx: number,
  dy: number,
): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 6;
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(from.x + (dx * step) / steps, from.y + (dy * step) / steps);
    await page.waitForTimeout(60);
  }
}

/** Where the element's left edge is, in the page. */
async function leftOf(page: Page, selector: string): Promise<number> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} has no box`);
  return box.x;
}

/** Where the content beside the sidebar starts. */
async function contentLeft(page: Page): Promise<number> {
  const box = await page.locator("main").first().boundingBox();
  if (!box) throw new Error("the content column has no box");
  return box.x;
}

/** Where the handle's tab sits. */
async function handleLeft(page: Page): Promise<number> {
  const box = await page.locator(SIDEBAR_HANDLE).first().boundingBox();
  if (!box) throw new Error("the sidebar handle has no box");
  return box.x;
}

test.beforeEach(async ({ page }) => {
  await useEnviriaLayout(page);
  await openApp(page);
  await continueAsGuest(page);
  await closeSidebar(page);
});

test("the sidebar comes out with the finger and goes back on a short pull", async ({ page }) => {
  const handle = page.locator(SIDEBAR_HANDLE).first();
  await expect(handle).toBeVisible();

  const closed = await closedPanelLeft(page);
  const box = await handle.boundingBox();
  if (!box) throw new Error("the sidebar handle has no box");

  // The pull is deliberately shorter than half the panel: a peek, not a
  // decision.
  await dragBy(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, 90, 0);

  // The panel is where the finger is: it has come out by the distance the
  // pointer has travelled.
  await expect.poll(async () => leftOf(page, SIDEBAR_PANEL)).toBeGreaterThan(closed + 60);

  await page.mouse.up();

  // A pull that stopped short leaves the panel where it was.
  await expect.poll(async () => leftOf(page, SIDEBAR_PANEL)).toBeLessThan(closed + 5);
  await expect(page.locator(SIDEBAR_WRAPPER).first()).toHaveAttribute("data-state", "collapsed");
});

test("a pull past halfway opens the sidebar on its own", async ({ page }) => {
  const handle = page.locator(SIDEBAR_HANDLE).first();
  await expect(handle).toBeVisible();

  const closed = await closedPanelLeft(page);
  const travel = await panelTravel(page);
  const box = await handle.boundingBox();
  if (!box) throw new Error("the sidebar handle has no box");

  await dragBy(
    page,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    Math.round(travel * 0.75),
    0,
  );
  await page.mouse.up();

  // The gesture ends by itself: the panel is open, without the reader having
  // to ask for it a second time.
  await expect(page.locator(SIDEBAR_WRAPPER).first()).toHaveAttribute("data-state", "expanded");
  await expect.poll(async () => leftOf(page, SIDEBAR_PANEL)).toBeGreaterThan(closed + travel - 5);
});

test("the panel never leaves its slot, however far the pull goes", async ({ page }) => {
  const handle = page.locator(SIDEBAR_HANDLE).first();
  await expect(handle).toBeVisible();

  const travel = await panelTravel(page);
  await closedPanelLeft(page);
  const box = await handle.boundingBox();
  if (!box) throw new Error("the sidebar handle has no box");

  // A pull well past the end of the travel.
  await dragBy(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, 400, 0);

  // The panel is home and stays home: it is not pushed out of its slot to the
  // right, and the layout is not holding more room than the panel it holds.
  await expect.poll(async () => leftOf(page, SIDEBAR_PANEL)).toBeLessThanOrEqual(1);
  await expect.poll(async () => contentLeft(page)).toBeLessThanOrEqual(travel + 1);

  // And the handle is still on the edge it rides, rather than floating clear
  // of it.
  await expect
    .poll(async () =>
      Math.abs((await handleLeft(page)) - ((await leftOf(page, SIDEBAR_PANEL)) + travel)),
    )
    .toBeLessThanOrEqual(2);

  await page.mouse.up();
});

test("the composer travels with the sidebar while it is being dragged", async ({ page }) => {
  const handle = page.locator(SIDEBAR_HANDLE).first();
  await expect(handle).toBeVisible();

  const travel = await panelTravel(page);
  await closedPanelLeft(page);
  const box = await handle.boundingBox();
  if (!box) throw new Error("the sidebar handle has no box");

  // Half-way out: the column has already moved, so anything centred on it has
  // to have moved with it.
  await dragBy(
    page,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    Math.round(travel * 0.5),
    0,
  );

  const panel = await leftOf(page, SIDEBAR_PANEL);
  const composer = await page.locator(".fixed.bottom-6:has(textarea)").first().boundingBox();
  if (!composer) throw new Error("the composer has no box");
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("the page has no viewport");

  // The composer is centred on the column beside the panel, not on the window.
  const columnCentre = (panel + travel + viewport.width) / 2;
  expect(Math.abs(composer.x + composer.width / 2 - columnCentre)).toBeLessThanOrEqual(2);

  await page.mouse.up();
});

test("the chat bar folds in with the finger and opens on a long pull", async ({ page }) => {
  const handle = page.locator(BAR_HANDLE).first();
  await expect(handle).toBeVisible();

  // The bar hangs over the content column, so closing the sidebar moves it.
  // The layout has to come to rest before the handle is measured, or the
  // grab lands where the handle used to be.
  await closedPanelLeft(page);

  const travel = (await page.locator(BAR_GRID).first().boundingBox())?.height ?? 49;
  const box = await handle.boundingBox();
  if (!box) throw new Error("the chat bar handle has no box");

  // A short pull shows the bar's contents without opening the bar.
  await dragBy(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, 0, travel * 0.4);
  await expect
    .poll(async () => (await page.locator(BAR).boundingBox())?.height ?? 0)
    .toBeGreaterThan(travel * 0.2);
  await page.mouse.up();

  // Short of halfway, so the bar folds itself away again.
  await expect
    .poll(async () => (await page.locator(BAR).boundingBox())?.height ?? 0)
    .toBeLessThan(4);

  // A pull past halfway opens it for good.
  const openBox = await handle.boundingBox();
  if (!openBox) throw new Error("the chat bar handle has no box");
  await dragBy(
    page,
    { x: openBox.x + openBox.width / 2, y: openBox.y + openBox.height / 2 },
    0,
    Math.round(travel * 0.8),
  );
  await page.mouse.up();

  await expect(page.locator(BAR_HANDLE).first()).toHaveAttribute("aria-expanded", "true");
  await expect
    .poll(async () => (await page.locator(BAR).boundingBox())?.height ?? 0)
    .toBeGreaterThan(travel * 0.8);
});
