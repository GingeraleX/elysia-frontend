import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openApp, signInAsOwner } from "./support/session";
import { openSidebar } from "./support/sidebar";

/**
 * The stop button, met mid-answer.
 *
 * What a unit test can see about a stop is markup: the button is enabled, it is
 * labelled "stop", the card is an info card. What only a browser can prove is
 * that pressing it ends a turn that is really running — the frame reaches the
 * socket the answer is streaming on, the part already written stays on screen,
 * and the composer is free afterwards. A stop that aborted the work but never
 * completed the turn would leave the button busy for the rest of the session,
 * and the markup assertions would all still pass on the way to it.
 *
 * The reader is the fixture's owner: a guest's turn is pinned to a live remote
 * endpoint and never reaches a deterministic state — see support/session.ts.
 */

/** The fixture drips this question's answer one word at a time — see serve.ts. */
const SLOW_QUESTION = "drip the answer slowly";
/** The whole of the mock's answer: what a turn that was *not* stopped produces. */
const FULL_ANSWER = "The answer comes from the mock model.";
const STOPPED_NOTE = /stopped before it finished|interrotta prima di essere completata/i;

const sendButton = (page: Page) => page.getByRole("button", { name: /^(send|invia)$/i });
const stopButton = (page: Page) => page.getByRole("button", { name: /^(stop|interrompi)$/i });

/**
 * Start a conversation this test owns.
 *
 * Session state outlives a test, so the workspace comes back holding the
 * previous conversation and "the answer on screen" would be the last one's.
 */
async function freshConversation(page: Page): Promise<void> {
  await openSidebar(page);
  const add = page.getByRole("button", { name: /add conversation|aggiungi conversazione/i });
  await expect(add).toBeVisible();
  await add.click();
  await expect(page.locator("textarea").first()).toBeVisible();
}

/**
 * Ask the question whose answer arrives slowly, and wait for its first words.
 *
 * The wait is what makes the stop a *partial* answer: before the first chunk
 * there is nothing written to keep, and the turn ends as a card instead.
 */
async function askSlowly(page: Page): Promise<void> {
  const input = page.locator("textarea").first();
  await input.fill(SLOW_QUESTION);
  await input.press("Enter");
  await expect(page.locator("body")).toContainText("The answer comes");
}

test.describe("stopping a turn", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await signInAsOwner(page);
    await freshConversation(page);
  });

  test("keeps what was written, says why it is short, and frees the composer", async ({
    page,
  }) => {
    await expect(sendButton(page)).toBeDisabled();
    await askSlowly(page);

    const stop = stopButton(page);
    await expect(stop).toBeEnabled();
    // Enter cannot send over a running turn, so the hint that says so is gone.
    await expect(page.locator("kbd")).toHaveCount(0);
    await stop.click();

    await expect(page.locator("body")).toContainText(STOPPED_NOTE);
    // The rest of the sentence never arrived: the answer is the part it kept.
    await expect(page.locator("body")).not.toContainText(FULL_ANSWER);
    // The turn is over, so the button is a send again — with nothing to send.
    await expect(sendButton(page)).toBeDisabled();
    await expect(stop).toHaveCount(0);
    // A stop is not a fault, and it does not take the connection with it.
    await expect(page.locator("body")).not.toContainText(/connection lost|connessione persa/i);
  });

  test("lets the reader ask again after a stop", async ({ page }) => {
    await askSlowly(page);
    await stopButton(page).click();
    await expect(page.locator("body")).toContainText(STOPPED_NOTE);

    const input = page.locator("textarea").first();
    await input.fill("who are you");
    await input.press("Enter");
    await expect(page.locator("body")).toContainText(FULL_ANSWER);
  });
});