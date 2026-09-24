import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * How a browser test gets a session, and which model that session reaches.
 *
 * The choice of reader is not cosmetic — it decides where the turn's LLM call
 * goes. `resolveEffectiveMode` pins a guest to cloud, and cloud's Arcanode URL
 * is a constant with no base override, so a guest's turn leaves the machine for
 * a live, billed endpoint that answers differently every time. An approved
 * caller asking for local mode reaches `resolveLocalEndpoint`, which falls back
 * to the `LOCAL_MODEL_API_BASE` the fixture points at its own mock.
 *
 * So a test that needs a *finished* turn signs in as the fixture's owner, and a
 * test about what a non-owner may see continues as a guest. Both are here so
 * the rule is stated once rather than rediscovered per spec.
 */

export const BACKEND = `http://127.0.0.1:${process.env.PW_BACKEND_PORT ?? 8391}`;

/** Allowlisted in the fixture, so registration auto-approves and grants OWNER. */
const OWNER = { email: "e2e-owner@enviria.test", password: "OwnerPass123" };

/**
 * Open the workspace, or skip loudly when the datastores are absent.
 *
 * Without Docker the fixture serves a placeholder page instead of the app, so
 * the suite starts and skips rather than waiting for a server that will never
 * come. CI=true never reaches this branch — the fixture throws first.
 */
export async function openApp(page: Page): Promise<void> {
  await page.goto("/en/app");
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");
}

/**
 * Create the allowlisted owner, once.
 *
 * Later runs find the account and get a 400, which is the expected answer
 * rather than a failure — the sign-in below is the real check.
 */
async function seedOwner(page: Page): Promise<void> {
  const response = await page.request.post(`${BACKEND}/auth/register`, {
    data: { email: OWNER.email, password: OWNER.password, company_name: "Browser Proof" },
  });
  expect([200, 400]).toContain(response.status());
}

/** Sign in as the fixture's owner, on a page `openApp` has already loaded. */
export async function signInAsOwner(page: Page): Promise<void> {
  await seedOwner(page);
  await page.locator("#login-email").fill(OWNER.email);
  await page.locator("#login-password").fill(OWNER.password);
  // By selector, not by name: the tab above the form is also labelled "Sign in".
  await page.locator("form button[type=submit]").click();
  // The workspace taking the sign-in screen's place is the session. Neither of
  // the two cheaper signals is: the shell re-points the address at the chat view
  // on mount, signed in or not, and it replaces the whole page with a loader
  // while the request is in flight — so the form is already gone then too. A
  // caller that closes the tab on either would close it mid-login, before the
  // credential is written, and the tab beside it would never see a sign-in.
  // So the signal is the identity itself: the avatar of a guest reads "GU", and
  // an account's reads its own initials. The panel toggle cannot answer it —
  // the panel is open by default, which hides the control that opens it, and
  // the classic layout renders no toggle at all.
  await expect(page.getByText("GU", { exact: true })).toHaveCount(0);
  await expect(page.locator("#login-email")).toHaveCount(0);
  await expect(page).toHaveURL(/page=chat/);
}

/**
 * Continue without an account, on a page `openApp` has already loaded.
 *
 * The modal is client-rendered and a reused fingerprint may already be past it,
 * so the button is waited for rather than assumed.
 */
export async function continueAsGuest(page: Page): Promise<void> {
  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();
}
