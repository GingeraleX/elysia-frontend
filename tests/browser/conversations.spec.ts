import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { CONVERSATION_PAGE_SIZE } from "@enviria/contracts";
import { continueAsGuest, openApp, signInAsOwner } from "./support/session";
import { openSidebar as expandSidebar } from "./support/sidebar";

/**
 * The conversation a reader keeps: made, named, found again, deleted.
 *
 * All four were reported broken at once, and only one of them was. What actually
 * happened is worth stating, because it is what these tests pin:
 *
 *   - saving worked. The list did not. The backend read the history without a
 *     limit and Weaviate's gRPC default is 25, so a reader with more history
 *     than that saw a list that stopped, unsorted, and a conversation saved a
 *     moment ago was usually past the cut. There was no "load more" to reach it.
 *   - renaming worked, for the same reason: the row moved out of the page.
 *   - deleting really was broken. Eden reads a DELETE's headers from its second
 *     argument, so the call sent them as the body and arrived with no token.
 *   - signing in without a reload kept the guest's list, because the latch that
 *     decided whether to read the history was a boolean rather than an identity.
 *     The lock was a boolean too: a guest page still on its way held it against
 *     the account's first read, which was then dropped for the rest of the
 *     session — and the guest's answer landed in the account's sidebar when it
 *     arrived.
 *
 * So the assertions are made across a reload, against the server rather than
 * against the optimistic state, and the history is seeded past the page size so
 * the cut itself is exercised rather than assumed away.
 *
 * The reader is the fixture's owner throughout: a guest's turn is pinned to a
 * live remote endpoint and never reaches a deterministic end — see
 * support/session.ts.
 */

const BACKEND = `http://127.0.0.1:${process.env.PW_BACKEND_PORT ?? 8391}`;

/** Enough history that the first page cannot hold it. */
const DEEP_HISTORY = CONVERSATION_PAGE_SIZE + 5;

/**
 * The sidebar holds every control here, and the workspace is ready when it
 * shows them: after a reload the panel's frame is in the document before the
 * session has been read, so the expanded panel alone is not a settled page.
 */
async function openSidebar(page: Page): Promise<void> {
  await expandSidebar(page);
  await expect(page.getByRole("button", { name: /add conversation/i })).toBeVisible();
}

/** Start a conversation this test owns, so no other row can be mistaken for it. */
async function freshConversation(page: Page): Promise<void> {
  await page.getByRole("button", { name: /add conversation/i }).click();
  await expect(page.locator("textarea").first()).toBeVisible();
}

/** Ask one question and wait until the turn is over and therefore persisted. */
async function askAndWait(page: Page, question: string): Promise<void> {
  const input = page.locator("textarea").first();
  await input.fill(question);
  await input.press("Enter");
  // The backend writes the turn before it sends `completed`, and this line is
  // drawn from that frame — so its presence is the save having happened.
  await expect(page.getByText(/finished in/i).first()).toBeVisible();
}

/** One row of the sidebar, by the title a reader reads on it. */
function row(page: Page, title: string): Locator {
  return page
    .locator('[data-sidebar="menu-item"]')
    .filter({ has: page.getByRole("button", { name: title, exact: true }) });
}

/** The row of the conversation the reader currently has open. */
function activeRow(page: Page): Locator {
  return page
    .locator('[data-sidebar="menu-item"]')
    .filter({ has: page.locator('[data-sidebar="menu-button"][data-active="true"]') });
}

/** Rename a row through its own menu, the way a reader does. */
async function rename(target: Locator, page: Page, title: string): Promise<void> {
  await target.getByRole("button", { name: /conversation options/i }).click();
  await page.getByRole("menuitem", { name: /^rename$/i }).click();
  // While a row is being renamed it renders the editor instead of its button,
  // so the row locator that opened the menu no longer matches it. Only one row
  // edits at a time, so the editor is addressed on its own.
  const input = page.locator('[data-sidebar="menu-item"] input');
  await expect(input).toBeVisible();
  await input.fill(title);
  await input.press("Enter");
  await expect(row(page, title)).toBeVisible();
}

/** The signed-in identity, read from where the application keeps it. */
async function credentials(page: Page): Promise<{ userId: string; token: string }> {
  return page.evaluate(() => ({
    userId: localStorage.getItem("user_id") ?? "",
    token: localStorage.getItem("auth_token") ?? "",
  }));
}

/**
 * Give the owner more history than one page holds, once.
 *
 * Written through the same route the application saves through, and only up to
 * the count wanted: a second run finds the history already deep and writes
 * nothing, so the fixture does not grow every time the suite is run.
 *
 * The total comes back because the tests above make conversations of their own,
 * so the history the reader has is at least this deep, never exactly this deep.
 */
async function ensureDeepHistory(page: Page): Promise<number> {
  const { userId, token } = await credentials(page);
  const headers = { Authorization: `Bearer ${token}` };
  const response = await page.request.get(`${BACKEND}/db/${userId}/saved_trees?limit=1`, {
    headers,
  });
  expect(response.ok()).toBeTruthy();
  const { total } = (await response.json()) as { total: number };

  for (let index = total; index < DEEP_HISTORY; index += 1) {
    const saved = await page.request.post(
      `${BACKEND}/db/${userId}/save_tree/${crypto.randomUUID()}`,
      { headers, data: { title: `Seeded history ${index}`, rebuild: [] } },
    );
    expect(saved.ok()).toBeTruthy();
  }

  return Math.max(total, DEEP_HISTORY);
}

/**
 * How many conversations the sidebar is showing.
 *
 * A conversation row is the only row in the sidebar that carries its own
 * options menu, so that is what counts them — the navigation rows above share
 * every other attribute, and the "load more" row below is a menu button too.
 */
async function rowCount(page: Page): Promise<number> {
  return page
    .locator('[data-sidebar="menu-item"]')
    .filter({ has: page.locator('[data-sidebar="menu-action"]') })
    .count();
}

/** How many conversations the "load more" row is offering. */
async function offeredCount(loadMore: Locator): Promise<number> {
  const label = (await loadMore.innerText()) ?? "";
  return Number(/load (\d+) more/i.exec(label)?.[1] ?? Number.NaN);
}

test.describe("the conversation a reader keeps", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await signInAsOwner(page);
    await openSidebar(page);
  });

  test("is still there, with its answer, after a reload", async ({ page }) => {
    await freshConversation(page);
    const question = `What does the fixture say about ${Date.now()}?`;
    await askAndWait(page, question);

    await page.reload();
    await openSidebar(page);

    // The newest conversation is the one a bare chat page opens, so the answer
    // being on screen is the transcript having been read back from the server.
    await expect(page.getByText(question).first()).toBeVisible();
    await expect(page.getByText(/the answer comes from the mock model/i).first()).toBeVisible();
  });

  test("keeps the name it was given after a reload", async ({ page }) => {
    await freshConversation(page);
    const title = `Renamed ${Date.now()}`;
    await rename(activeRow(page), page, title);

    await page.reload();
    await openSidebar(page);
    await expect(row(page, title)).toBeVisible();
  });

  test("is gone for good once it is deleted", async ({ page }) => {
    await freshConversation(page);
    const title = `Doomed ${Date.now()}`;
    const target = activeRow(page);
    await rename(target, page, title);

    const named = row(page, title);
    await named.getByRole("button", { name: /conversation options/i }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();

    // Gone from the screen, and still gone once the server has been asked
    // again: the delete used to be refused, and the reload put the row back.
    await expect(named).toHaveCount(0);
    await page.reload();
    await openSidebar(page);
    await expect(row(page, title)).toHaveCount(0);
  });
});

test.describe("the history that does not fit on one page", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await signInAsOwner(page);
    await ensureDeepHistory(page);
  });

  test("offers the rest of it and loads what it offered, a page at a time", async ({ page }) => {
    await page.reload();
    await openSidebar(page);

    const loadMore = page.getByRole("button", { name: /load \d+ more conversation/i });
    await expect(loadMore).toBeVisible();

    let shown = CONVERSATION_PAGE_SIZE;
    await expect.poll(() => rowCount(page)).toBe(shown);
    let offered = await offeredCount(loadMore);
    expect(offered).toBeGreaterThan(0);
    const total = shown + offered;

    // A click delivers one page, not the whole remainder. The offer has to
    // shrink by exactly what arrived: a counter that stayed put would be
    // offering conversations already on the screen, and one that fell by more
    // than arrived would be hiding conversations the reader never saw.
    while (offered > 0) {
      const delivered = Math.min(offered, CONVERSATION_PAGE_SIZE);
      await loadMore.click();
      shown += delivered;
      offered -= delivered;

      await expect.poll(() => rowCount(page)).toBe(shown);
      if (offered > 0) {
        await expect(loadMore).toContainText(`Load ${offered} more`);
      }
    }

    expect(shown).toBe(total);
    await expect(loadMore).toHaveCount(0);
  });

  test("belongs to the account that signs in, not to the guest before it", async ({ page }) => {
    // A second page of history is something only this account has, so the row
    // offering it is the proof that the account's own history was read.
    await page.reload();
    await openSidebar(page);
    await expect(page.getByRole("button", { name: /load \d+ more conversation/i })).toBeVisible();
  });
});

test.describe("signing in without a reload", () => {
  test("reads the account's history rather than keeping the guest's", async ({ page, context }) => {
    await openApp(page);
    await signInAsOwner(page);
    await ensureDeepHistory(page);

    // Back to a guest in this tab, with a list of its own on the screen so what
    // is asserted about it is a fact about a list that was read. The account's
    // seeded rows are the marker of whose list it is: a guest's history grows
    // run by run, but it never holds the account's.
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.reload();
    await continueAsGuest(page);
    await openSidebar(page);
    await freshConversation(page);
    await expect.poll(() => rowCount(page)).toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: /^Seeded history \d+$/ })).toHaveCount(0);
    // The avatar says who this tab thinks the reader is, and right now it says
    // a guest. Which of the two avatars is on screen depends on the layout
    // preset, but both spell a guest the same way.
    await expect(page.getByText("GU", { exact: true }).first()).toBeVisible();

    // The sign-in happens in a second tab, which is the only way this tab can
    // change identity without being reloaded: the workspace offers a guest no
    // sign-in of its own, only a way out to the landing page. What this tab
    // reads is the storage event the other one writes.
    const other = await context.newPage();
    await openApp(other);
    await other.evaluate(() => {
      localStorage.removeItem("guest_mode");
    });
    await other.reload();
    await signInAsOwner(other);
    await other.close();

    // No reload between the two identities: the list has to have been read
    // again for the account, which is what the boolean latch used to prevent.
    await expect(page.getByRole("button", { name: /load \d+ more conversation/i })).toBeVisible();
    // And the tab has to say so. The data moved to the account while the avatar
    // went on naming a guest, because the account was restored once on mount
    // and never listened for the other tab's sign-in.
    await expect(page.getByText("GU", { exact: true })).toHaveCount(0);
  });
});
