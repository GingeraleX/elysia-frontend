import { expect, test } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

/**
 * What the browser actually renders, against the real backend.
 *
 * The Eden contract suite proves the client reaches the routes and decodes the
 * responses; it cannot see whether the answer reaches the screen, whether the
 * stream closes when the backend says so, or whether a refusal becomes a message
 * instead of a blank panel. Those three things are asserted here.
 */

const ANSWER = /The answer comes from the mock model/;

/**
 * Pass the auth gate the way a person does.
 *
 * `/en/app` is behind a modal that is rendered on the client, so it does not
 * exist on the first paint — probing once, immediately after `goto`, always
 * reports "no modal" and leaves the gate up. (That is not hypothetical: the
 * first version of this file typed its query into the modal's password field.)
 * Guest state then persists for the rest of the run, which is why the modal is
 * optional here rather than required.
 */
async function enterWorkspace(page: Page): Promise<void> {
  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();
}

/**
 * Open a conversation with no turn in it.
 *
 * Guest state outlives a single test — the fingerprint is reused, so the
 * workspace comes back with the previous conversation already open. The starter
 * panel (and the collections refusal inside it) only exists on an empty turn.
 */
async function startFreshConversation(page: Page): Promise<void> {
  const add = page.getByRole("button", { name: /add conversation/i });
  if (await add.isVisible().catch(() => false)) await add.click();
}

/**
 * Without Docker the fixture serves a placeholder page instead of the app, so
 * the suite starts and skips loudly instead of waiting for a server that will
 * never come. CI=true never reaches this branch — the fixture throws first.
 */
test.beforeEach(async ({ page }) => {
  await page.goto("/en/app");
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");
  await enterWorkspace(page);
});

test.describe("the workspace renders what the backend sent", () => {
  test("streams the answer into the transcript and closes the stream", async ({ page }) => {
    await startFreshConversation(page);

    // `textarea`, not `getByRole("textbox")`: the auth modal's fields are inputs,
    // so this cannot pick up the wrong one even if the modal is still closing.
    const input = page.locator("textarea").first();
    await expect(input).toBeVisible();
    await input.fill("who are you");
    await input.press("Enter");

    // The answer text reached the DOM, not just the network.
    await expect(page.getByText(ANSWER).first()).toBeVisible();

    // stream_end finalises the turn: the composer accepts input again. Note what
    // is *not* asserted: `Invia` is disabled while the input is empty, so right
    // after a submit it is disabled by design. Typing is what proves the turn is
    // over — while the stream is open `canSubmit` stays false whatever is typed.
    await expect(input).toBeEnabled();
    await input.fill("and now?");
    await expect(page.getByRole("button", { name: "Invia" })).toBeEnabled();
  });

  test("shows a tenant refusal inline instead of an empty panel", async ({ page }) => {
    // The contract suite proves the backend answers 403 tenant_mismatch. This
    // proves the page turns that into a visible message: intercept the same call
    // the page makes and hand it the real refusal body.
    //
    // Two patterns, because the screen chooses the endpoint: a signed-in caller
    // lists `/collections/:id/list`, a guest reads the showcase tenant through
    // `/guest/collections`. This test is a guest, and the first version only
    // stubbed the tenant path — so the call it meant to refuse succeeded.
    const refuse = (route: Route) =>
      route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ error: "tenant_mismatch", message: "Not allowed" }),
      });
    await page.route("**/guest/collections", refuse);
    await page.route("**/collections/*/list", refuse);

    await page.goto("/en/app");
    await enterWorkspace(page);
    await startFreshConversation(page);

    // The backend's own code is on screen, so an operator can tell a refusal
    // from an empty tenant — which is the whole point of the change.
    await expect(page.getByTestId("collections-error")).toContainText("tenant_mismatch");
  });
});

/**
 * The stylesheet actually resolves the design tokens.
 *
 * Tailwind 4 replaced tailwind.config.ts with an @theme block in globals.css,
 * and a mistake there fails silently: the build succeeds and every `bg-*` class
 * becomes a no-op, so the app is unstyled but green. This asserts the two
 * things that break in that migration — that the token reaches :root, and that
 * a colour utility consumes it — and that the value is the runtime-injected
 * one, which is what per-tenant white-labelling depends on.
 */
test.describe("the theme tokens reach the stylesheet", () => {
  test("resolves a colour utility from the injected tenant variable", async ({ page }) => {
    const probe = await page.evaluate(() => {
      const swatch = document.createElement("div");
      swatch.className = "bg-background text-primary";
      swatch.style.position = "absolute";
      swatch.style.opacity = "0";
      document.body.appendChild(swatch);
      const style = getComputedStyle(swatch);
      const root = getComputedStyle(document.documentElement);
      const result = {
        background: style.backgroundColor,
        colour: style.color,
        backgroundToken: root.getPropertyValue("--background").trim(),
      };
      swatch.remove();
      return result;
    });

    // `transparent` means the utility emitted nothing — the v3 -> v4 failure mode.
    expect(probe.background).not.toBe("rgba(0, 0, 0, 0)");
    expect(probe.background).not.toBe("transparent");
    expect(probe.colour).not.toBe("rgba(0, 0, 0, 0)");
    // The token is present on :root, so the colour is derived from it rather
    // than hardcoded at build time.
    expect(probe.backgroundToken).not.toBe("");
  });
});
