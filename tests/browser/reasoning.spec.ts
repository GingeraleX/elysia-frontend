import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { continueAsGuest, openApp, signInAsOwner } from "./support/session";
import { openSidebar } from "./support/sidebar";

/**
 * The reasoning panel, as a person meets it.
 *
 * The panel is the reasoning view and the inspector merged, and the merge had
 * three failure modes that no unit test can see because all of them are about
 * geometry and reachability rather than about markup:
 *
 *   - the mode bar floats. A view that did not reserve its height started
 *     underneath it, and the turn picker was the thing it covered — measured at
 *     4px on the comfortable density preset and 28px on a phone, which is most
 *     of a 34px button. Rendered markup looks perfect throughout.
 *   - two views said several things twice. The sources, the steps and their
 *     durations, the turn's number, and the raw audit — which two components
 *     fetched independently.
 *   - the owner's pages were a separate view behind a separate button. Merging
 *     them into one strip is exactly how a gate quietly widens.
 *
 * So what is pinned here is what the screen does: the bar clears the panel, the
 * first page a non-technical reader lands on names the tool in words, each fact
 * is said once, the technical pages are absent for a guest, and the whole thing
 * works on a phone.
 *
 * The reader for everything that needs a *finished* turn is the fixture's
 * owner, because a guest's turn is pinned to a live remote endpoint and never
 * reaches a deterministic state — see support/session.ts. The gate is proved
 * as a guest, on a turn that has routed: the strip is drawn from the reader's
 * role, not from the trace, so it is complete before any answer arrives.
 */

/**
 * Ask one question, and leave the turn running.
 *
 * Nothing here asserts what the model said: a spec about the panel's geometry
 * has no business pinning the answer. When the turn is over is read from the
 * panel itself — the header prints a total only once the turn's trace has
 * landed, which is the same state the panel is drawn from.
 */
async function ask(page: Page, question: string): Promise<void> {
  const input = page.locator("textarea").first();
  await expect(input).toBeVisible();
  await input.fill(question);
  await input.press("Enter");
}

/**
 * Start a conversation this test owns.
 *
 * Session state outlives a test, so the workspace comes back holding the
 * previous conversation and the turn counts below would be meaningless. The
 * control lives in the sidebar, which opens collapsed.
 */
async function freshConversation(page: Page): Promise<void> {
  await openSidebar(page);
  const add = page.getByRole("button", { name: /add conversation|aggiungi conversazione/i });
  await expect(add).toBeVisible();
  await add.click();
  await expect(page.locator("textarea").first()).toBeVisible();
}

/**
 * Reveal the bar and switch to the reasoning view.
 *
 * The bar is revealed by the pull handle, which is the path that works on every
 * viewport — Alt has no counterpart on touch. The handle is a drag control that
 * also takes a plain click, so this is the same gesture a reader makes.
 */
async function openPanel(page: Page): Promise<void> {
  const handle = page.getByRole("button", { name: /switch view|cambia vista/i }).first();
  await expect(handle).toBeVisible();
  if ((await handle.getAttribute("aria-expanded")) !== "true") await handle.click();

  const segment = page.locator("#chat-mode-bar button[aria-pressed]").nth(1);
  await expect(segment).toBeEnabled();
  await segment.click();
  await expect(page.getByRole("tablist")).toBeVisible();
}

/**
 * Open the panel on a conversation of `turns` finished turns.
 *
 * The count is waited for before the total, and the order matters: the newest
 * turn is the one an unmade choice opens on, so once the rail has grown the
 * header is describing the new turn — and its total appears only when that turn
 * is over. Waiting for the total alone could read the previous turn's.
 */
async function openReasoning(page: Page, turns = 1): Promise<void> {
  await openPanel(page);
  // The rail is in the document on a phone too, where it is the select that is
  // visible — counting its entries does not depend on which shape is showing.
  await expect(page.getByTestId("turn-rail").locator("button")).toHaveCount(turns);
  await expect(panelHeader(page)).toContainText(/\d+\s*ms/);
}

/** Back to the transcript, to ask the next question. */
async function backToChat(page: Page): Promise<void> {
  await page.locator("#chat-mode-bar button[aria-pressed]").first().click();
  await expect(page.locator("textarea").first()).toBeVisible();
}

/** The panel's own header: the strip and the facts about the whole turn. */
function panelHeader(page: Page): Locator {
  return page.getByRole("tablist").locator("xpath=..");
}

/** How far one box's bottom edge is past another's top edge. */
async function overlap(upper: Locator, lower: Locator): Promise<number> {
  const a = await upper.boundingBox();
  const b = await lower.boundingBox();
  if (!a || !b) throw new Error("a box the test measures is not on screen");
  return a.y + a.height - b.y;
}

test.describe("the panel an owner reads", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await signInAsOwner(page);
    await freshConversation(page);
  });

  test.describe("the bar and the panel share the screen", () => {
    test("docks above the panel rather than over its controls", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page);

      const bar = page.locator("#chat-mode-bar");
      await expect(bar).toBeVisible();

      // The header holds the tab strip. A positive overlap here is the defect
      // this merge was asked to fix: the strip was reachable only where the bar
      // happened not to cover it.
      expect(await overlap(bar, panelHeader(page))).toBeLessThanOrEqual(0);

      // And the turn picker, which is what the bar actually covered. It is below
      // the header on a wide screen too — the rail is a sibling column — so the
      // assertion is the same one.
      const rail = page.getByTestId("turn-rail");
      await expect(rail).toBeVisible();
      expect(await overlap(bar, rail)).toBeLessThanOrEqual(0);
      await expect(rail.locator("button").first()).toBeEnabled();
    });

    test("keeps the panel clear at every density preset", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page);

      // --page-pad is what <main> pads by, and the bar cancels it to go
      // full-bleed. The three presets change it, so the clearance has to hold
      // for all of them rather than for the one the panel was built at.
      for (const preset of ["compact", "default", "comfortable"]) {
        await page.evaluate((value) => {
          document.documentElement.setAttribute("data-spacing", value);
        }, preset);
        const bar = page.locator("#chat-mode-bar");
        expect(await overlap(bar, panelHeader(page))).toBeLessThanOrEqual(0);
      }
    });
  });

  test.describe("the first page a reader lands on", () => {
    test("names what the turn did in words rather than by identifier", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page);

      await page.getByRole("tab", { name: /overview|panoramica/i }).click();
      const body = page.locator("#reasoning-panel-body");
      await expect(body).toBeVisible();

      // The tool the router picked, in the reader's own words. What must not be
      // there is the machine's name for it: a reader told the turn ran
      // "text_response" has been told nothing.
      const text = (await body.innerText()).toLowerCase();
      for (const identifier of ["text_response", "retrieve_structured", "web_search"]) {
        expect(text).not.toContain(identifier);
      }
      expect(text.length).toBeGreaterThan(0);
    });

    test("says each fact about the turn once", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page);

      // The turn's number and its total used to be printed by the panel and
      // again by the timeline. The header owns them now, so the body may not
      // repeat either.
      const header = await panelHeader(page).innerText();
      const turnLabel = /turn\s*\d+|turno\s*\d+/i.exec(header)?.[0];
      expect(turnLabel).toBeTruthy();

      await page.getByRole("tab", { name: /overview|panoramica/i }).click();
      const body = await page.locator("#reasoning-panel-body").innerText();
      expect(body.toLowerCase()).not.toContain((turnLabel ?? "").toLowerCase());
    });
  });

  test.describe("choosing a turn", () => {
    test("carries the choice from one page to the next", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page, 1);
      await backToChat(page);
      await ask(page, "and what else?");
      await openReasoning(page, 2);

      const entries = page.getByTestId("turn-rail").locator("button");

      // The newest turn is the one an unmade choice opens on.
      await expect(entries.nth(1)).toHaveAttribute("aria-pressed", "true");

      await entries.first().click();
      await expect(entries.first()).toHaveAttribute("aria-pressed", "true");
      await expect(panelHeader(page)).toContainText(/turn\s*1|turno\s*1/i);

      // The choice survives the page change: the pages explain one turn, not one
      // turn each.
      await page.getByRole("tab", { name: /evidence|riscontri/i }).click();
      await expect(entries.first()).toHaveAttribute("aria-pressed", "true");
      await expect(panelHeader(page)).toContainText(/turn\s*1|turno\s*1/i);
    });

    test("adopts the turn of the block the reader clicked", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page, 1);
      await backToChat(page);
      await ask(page, "and what else?");
      await openReasoning(page, 2);

      // The canvas opens framed on the newest turn's walk, so the first turn is
      // drawn above the camera. This is the control that brings it back, and it
      // is labelled in the reader's language rather than the library's English.
      const fitAll = page.getByRole("button", { name: /show the whole conversation/i });
      await expect(fitAll).toBeVisible();
      await fitAll.click();

      // The flow is where the panel lands, and its blocks are the graph the
      // tenant authored. Clicking one of the first turn's blocks has to choose
      // that turn everywhere else — that is the sync the merge was asked for.
      const firstTurnNode = page.locator('[data-node^="0:"]').first();
      await expect(firstTurnNode).toBeVisible();
      await firstTurnNode.click();

      await expect(page.getByTestId("node-detail")).toBeVisible();
      await expect(page.getByTestId("turn-rail").locator("button").first()).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // The card is inside the panel, not a drawer over it: it must not cover the
      // strip the reader uses to leave.
      expect(await overlap(panelHeader(page), page.getByTestId("node-detail"))).toBeLessThan(0);
    });
  });

  test.describe("the panel on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("fits the screen and keeps every control reachable", async ({ page }) => {
      await ask(page, "who are you");
      await openReasoning(page);

      // Nothing may run off the right edge: a panel wider than the screen puts
      // its own controls out of reach on a device that cannot scroll sideways.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      // The rail becomes a select — one control for one choice, not two.
      await expect(page.getByTestId("turn-rail")).toBeHidden();
      const picker = page.locator("#reasoning-turn-select");
      await expect(picker).toBeVisible();
      expect(await overlap(page.locator("#chat-mode-bar"), picker)).toBeLessThanOrEqual(0);

      // The strip scrolls sideways rather than wrapping into the body, and every
      // page it offers can still be opened — including the last one, which at
      // this width is drawn past the right edge with only its first letters
      // showing. A strip that clipped without scrolling would look identical in
      // a screenshot and lose the owner's pages entirely.
      for (const name of [/overview|panoramica/i, /evidence|riscontri/i, /prompts|prompt/i]) {
        await page.getByRole("tab", { name }).click();
        await expect(page.locator("#reasoning-panel-body")).toBeVisible();
      }
    });
  });
});

test.describe("the owner's material", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await continueAsGuest(page);
    await freshConversation(page);
  });

  test("offers a guest no technical page", async ({ page }) => {
    await ask(page, "who are you");

    // The strip is drawn from the reader's role and from whether a turn has
    // routed, both settled long before the answer. Waiting for the turn to
    // finish would send this test to the live endpoint a guest is pinned to,
    // for a fact that does not depend on it.
    await openPanel(page);
    await expect(page.getByTestId("turn-rail").locator("button")).toHaveCount(1);

    // Absent rather than present and refused. The backend guards the raw read
    // itself; this is the strip not offering what the reader may not open.
    await expect(page.locator("#reasoning-tab-timing")).toHaveCount(0);
    await expect(page.locator("#reasoning-tab-prompts")).toHaveCount(0);
    await expect(page.locator("#reasoning-tab-overview")).toBeVisible();
    await expect(page.locator("#reasoning-tab-evidence")).toBeVisible();
  });
});
