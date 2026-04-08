import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * The settings surface in a locale that used to have no entry in the switcher.
 *
 * `ja`, `nl`, `sv` and `zh` shipped as JSON files that nothing imported: the app
 * offered six languages, the backend already spoke ten, and a Japanese visitor
 * could not select Japanese at all. The unit parity test proves the registry
 * agrees with itself; this proves the promise end to end — a real document at
 * `/ja/app`, a real OWNER session, and Japanese copy on screen rather than an
 * English fallback.
 *
 * Reaching a settings page as an owner needs role OWNER, so the suite registers
 * an allowlisted address (see OWNER_EMAILS in tests/browser/serve.ts).
 * Registration is setup, done over the API; everything asserted afterwards is
 * what the browser renders.
 */

const BACKEND = `http://127.0.0.1:${process.env.PW_BACKEND_PORT ?? 8391}`;

/** Allowlisted in the fixture, so registration auto-approves and grants OWNER. */
const OWNER = { email: "e2e-owner@enviria.test", password: "OwnerPass123" };

async function seedOwner(page: Page): Promise<void> {
  // First run creates the account; later runs find it and get a 400, which is
  // the expected answer rather than a failure. Login below is the real check.
  const response = await page.request.post(`${BACKEND}/auth/register`, {
    data: { email: OWNER.email, password: OWNER.password, company_name: "Browser Proof" },
  });
  expect([200, 400]).toContain(response.status());
}

async function signIn(page: Page): Promise<void> {
  await page.goto("/en/app");
  // Without Docker the fixture serves a placeholder page instead of the app.
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  // The login form in English: the language switch comes after the session,
  // because the proof is about what the Japanese document renders, not about
  // how the sign-in form is localised.
  await page.locator("#login-email").fill(OWNER.email);
  await page.locator("#login-password").fill(OWNER.password);
  // By selector, not by name: the tab above the form is also labelled "Sign in".
  await page.locator("form button[type=submit]").click();
  // The shell re-points the address at the workspace view once a session exists.
  await expect(page).toHaveURL(/page=chat/);
}

test("renders the settings page in Japanese, from the URL to the section copy", async ({
  page,
}) => {
  await seedOwner(page);
  await signIn(page);

  await page.goto("/ja/app?page=settings");

  // The document's own language, server-rendered: this is the part a client-side
  // language switch could never fix.
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  // The configuration sections, in Japanese.
  await expect(page.getByText("一般設定", { exact: true })).toBeVisible();
  await expect(page.getByText("ローカライズ", { exact: true })).toBeVisible();
  await expect(page.getByText("言語", { exact: true })).toBeVisible();
  await expect(page.getByText("時刻形式", { exact: true })).toBeVisible();

  // The provider resolved the bundle from the URL rather than from a stored
  // preference: this is the value the language select is showing.
  await expect(page.getByRole("combobox").first()).toContainText("日本語");

  // The way this page can look fine and still be broken: a key that fell through
  // to its path (a key English does not have either) instead of a sentence.
  await expect(page.getByText(/\bsettings\.[a-z]/)).toHaveCount(0);
});

/**
 * The owner settings page — User/Admin/Owner tiers with the infrastructure
 * controls — exists as `app/components/settings/settings-page.tsx` and is
 * imported by nothing. `?page=settings` renders `app/pages/settings-page.tsx`,
 * which is the tenant configuration page, so no address mounts the owner page
 * and there is nothing for this test to navigate to.
 *
 * It is `fixme` rather than deleted so the intent survives the gap. Unskip it
 * when the workspace routes the three-tier page behind a role-gated entry
 * point; drop the `fixme` and this comment in the same commit.
 */
test.fixme("renders the owner settings page in Japanese, from the URL to the section copy", async ({
  page,
}) => {
  await seedOwner(page);
  await signIn(page);

  await page.goto("/ja/app?page=settings");

  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  // Enabled only for role OWNER — the sidebar disables it for everyone else.
  const ownerCategory = page.getByRole("button", { name: /オーナー設定/ });
  await expect(ownerCategory).toBeEnabled();
  await ownerCategory.click();

  await expect(page.getByRole("heading", { name: "システム構成", exact: true })).toBeVisible();
  await expect(page.getByText("メンテナンスモード", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "モニタリング", exact: true }).click();
  await expect(page.getByText("モニタリングを有効化", { exact: true })).toBeVisible();
  const logLevel = page.locator("select", { hasText: "デバッグ" });
  await expect(logLevel).toHaveValue("info");
  await expect(logLevel).toContainText("警告");

  await expect(page.getByText(/settings\.owner\./)).toHaveCount(0);
  await expect(page.getByText("System Configuration", { exact: true })).toHaveCount(0);
});
