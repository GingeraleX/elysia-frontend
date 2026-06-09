import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * The workspace settings surfaces in a locale that used to have no entry in the
 * switcher.
 *
 * `ja`, `nl`, `sv` and `zh` shipped as JSON files that nothing imported: the app
 * offered six languages, the backend already spoke ten, and a Japanese visitor
 * could not select Japanese at all. The unit parity test proves the registry
 * agrees with itself; this proves the promise end to end — a real document at
 * `/ja/app`, a real OWNER session, and Japanese copy on screen rather than an
 * English fallback.
 *
 * Reaching the owner console needs role OWNER, so the suite registers an
 * allowlisted address (see OWNER_EMAILS in tests/browser/serve.ts).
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
 * The super-admin console: reachable at all, and in Japanese once there.
 *
 * It was the last dead page in the workspace — `app/components/settings/`
 * existed, was fully localized, and was imported by nothing, so nothing in the
 * product could open it. This walks the whole way in: the sidebar row appears
 * for an OWNER, the click lands on `?page=admin`, the tier rail switches to the
 * owner tier, and the infrastructure copy comes out in Japanese.
 */
test("reaches the owner console from the sidebar and renders it in Japanese", async ({ page }) => {
  await seedOwner(page);
  await signIn(page);

  await page.goto("/ja/app?page=chat");

  // The entry point. Before this checkpoint no row pointed at the console, so
  // the page could not be opened however the URL was spelled. Located as a row,
  // not as a button: the workspace nav renders its rows as <p> inside
  // SidebarMenuButton asChild, so they carry no button role.
  const consoleEntry = page.getByRole("listitem").filter({ hasText: "オーナー設定" });
  await expect(consoleEntry).toBeVisible();
  await consoleEntry.click();
  await expect(page).toHaveURL(/page=admin/);

  // The document's own language, server-rendered: the part a client-side
  // language switch could never fix.
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  // The page's own tier rail. Scoped to <main> because the sidebar row above
  // carries the same label. Dispatched rather than mouse-clicked: these rows are
  // motion.button, and their whileHover translates the element on hover, so the
  // point Playwright computed is no longer over the button by the time it
  // clicks (with or without `force`). The DOM event is what React listens for.
  const ownerTier = page.locator("main").getByRole("button", { name: /オーナー設定/ });
  await expect(ownerTier).toBeEnabled();
  await ownerTier.dispatchEvent("click");

  await expect(page.getByRole("heading", { name: "システム構成", exact: true })).toBeVisible();
  await expect(page.getByText("メンテナンスモード", { exact: true })).toBeVisible();

  // Same motion.button caveat as the tier rail above. Matched loosely because
  // the tab renders its glyph inside the same button ("📊 モニタリング").
  await page.getByRole("button", { name: /モニタリング/ }).dispatchEvent("click");
  await expect(page.getByText("モニタリングを有効化", { exact: true })).toBeVisible();
  const logLevel = page.locator("select", { hasText: "デバッグ" });
  await expect(logLevel).toHaveValue("info");
  await expect(logLevel).toContainText("警告");

  // The two ways this page can look fine and still be broken: a key that fell
  // through to its path, and a sentence that fell back to English.
  await expect(page.getByText(/settings\.owner\./)).toHaveCount(0);
  await expect(page.getByText("System Configuration", { exact: true })).toHaveCount(0);
});

/**
 * The console is for ADMIN and OWNER, so a guest must neither be offered it nor
 * be able to open it by typing the address. The backend enforces this again on
 * every endpoint; this is the workspace refusing to paint what it cannot fill.
 */
test("keeps the console away from a guest", async ({ page }) => {
  await page.goto("/en/app");
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();
  await expect(page).toHaveURL(/page=chat/);

  await expect(
    page.getByRole("listitem").filter({ hasText: /Owner Settings|Admin Settings/ }),
  ).toHaveCount(0);

  // Typed URL: the workspace corrects the address instead of mounting the page.
  await page.goto("/en/app?page=admin");
  await expect(page).toHaveURL(/page=chat/);
});
