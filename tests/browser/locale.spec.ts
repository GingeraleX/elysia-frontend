import { expect, test } from "@playwright/test";
import { continueAsGuest, openApp, signInAsOwner } from "./support/session";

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
 * Reaching the owner tier needs role OWNER, so the suite signs in as the
 * allowlisted address the fixture provisions (see support/session.ts).
 * Registration is setup, done over the API; everything asserted afterwards is
 * what the browser renders.
 *
 * Settings is one hub addressed by `&section=<id>`, so every assertion here
 * names the section it means. The hub lands on Profile; the copy these tests
 * read lives in Preferences (localization, which every user reaches) and in
 * Configuration (the owner's stack editor).
 */

test("renders the preferences section in Japanese, from the URL to the section copy", async ({
  page,
}) => {
  await openApp(page);
  await signInAsOwner(page);

  await page.goto("/ja/app?page=settings&section=preferences");

  // The document's own language, server-rendered: this is the part a client-side
  // language switch could never fix.
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  // The localization card, in Japanese. It moved here out of the owner's editor
  // so that a reader without a role can still choose their own language.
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
 * The owner tier: reachable at all, and in Japanese once there.
 *
 * The console used to be a page of its own at `?page=admin`, with a tier rail
 * inside it. It is the owner tier of the Settings hub now, and its stack editor
 * is one row of the sub-menu. This walks the whole way in — the tier heading
 * appears for an OWNER, the row addresses the hub with `&section=configuration`,
 * and the infrastructure copy comes out in Japanese.
 */
test("reaches the owner tier from the sidebar and renders it in Japanese", async ({ page }) => {
  await openApp(page);
  await signInAsOwner(page);

  // The sub-menu only mounts on the settings view, so this is the entry point.
  await page.goto("/ja/app?page=settings");

  // The document's own language, server-rendered: the part a client-side
  // language switch could never fix.
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  // The tier heading and the other two rows an OWNER is offered. A missing one
  // means the registry lost a subpage, not that a translation went missing.
  await expect(page.getByText("オーナー設定", { exact: true })).toBeVisible();
  await expect(page.getByText("ユーザーとロール", { exact: true })).toBeVisible();
  await expect(page.getByText("モデルライブラリ", { exact: true })).toBeVisible();

  // The stack editor. Located within the nav rows because "構成" is a short
  // word and the pane may use it too.
  const configuration = page.locator('[data-sidebar="menu-button"]').filter({ hasText: "構成" });
  await configuration.click();
  await expect(page).toHaveURL(/section=configuration/);

  await expect(page.getByText("Weaviateクラスター", { exact: true })).toBeVisible();
  // The API keys panel, named by its own action: "APIキー" is also the label of
  // the Weaviate and Storage credential fields further up the same page.
  await expect(page.getByRole("button", { name: ".envをインポート" })).toBeVisible();

  // The two ways this page can look fine and still be broken: a key that fell
  // through to its path, and a sentence that fell back to English.
  await expect(page.getByText(/settings\.owner\./)).toHaveCount(0);
  await expect(page.getByText("Weaviate Cluster", { exact: true })).toHaveCount(0);

  // The workspace's own chrome is copy too. The toggle's name is read aloud by
  // a screen reader and was written into the primitive in English, so a Japanese
  // reader was told what the button does in a language they may not read.
  const toggle = page.locator('[data-sidebar="trigger"]:visible').first();
  await expect(toggle).toHaveAccessibleName("サイドバーの表示を切り替える");
});

/**
 * The admin and owner tiers are not for a guest, so a guest must neither be
 * offered them nor be able to open one by typing the address. The backend
 * enforces this again on every endpoint; this is the workspace refusing to paint
 * what it cannot fill.
 */
test("keeps the owner and admin tiers away from a guest", async ({ page }) => {
  await openApp(page);
  await continueAsGuest(page);
  await expect(page).toHaveURL(/page=chat/);

  await page.goto("/en/app?page=settings");
  await expect(page.getByText("User Settings", { exact: true })).toBeVisible();
  await expect(page.getByText("Admin Settings", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Owner Settings", { exact: true })).toHaveCount(0);

  // Typed URL: the hub says why instead of mounting the section.
  await page.goto("/en/app?page=settings&section=configuration");
  await expect(page.getByText("Access restricted", { exact: true })).toBeVisible();
  await expect(page.getByText("Weaviate Cluster", { exact: true })).toHaveCount(0);

  // The retired console address folds into the hub rather than falling back to
  // chat, so an old bookmark still lands on Settings.
  await page.goto("/en/app?page=admin");
  await expect(page).toHaveURL(/page=settings/);
});
