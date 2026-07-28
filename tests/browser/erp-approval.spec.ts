import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openApp, signInAsOwner } from "./support/session";

/**
 * The bulk approval card: what the reader is asked to approve, and what it says
 * once they have.
 *
 * A proposal is one decision, so a bulk change has to arrive as one — but it
 * still has to be readable. Naming one record of the set would hide what else
 * the change touches, and counting the set without showing it would ask the
 * reader to approve something they cannot see. So the card shows every staged
 * record as its own block, and a bulk outcome as a count of the ids it produced.
 *
 * The conversation and the queue are mocked here on purpose: the card is what
 * is under test, and a real proposal would have to be written to a real Odoo to
 * exist. What the mocks keep honest is the wire — the proposal arrives in the
 * shape the backend sends, and the card has to decode it.
 */

const CONVERSATION = "conv-bulk";
const QUERY = "query-bulk";
const NOW = "2026-11-19T10:00:00.000Z";

/** The proposal as the backend sends it: one create, three records. */
const BULK_PROPOSAL = {
  id: "proposal-bulk",
  connectionId: "conn-1",
  model: "project.task",
  method: "create",
  summary: "Create 3 project.task records",
  status: "pending",
  queries: [
    {
      method: "create",
      model: "project.task",
      records: [
        { name: "First task", active: true },
        { name: "Second task", partner_id: 42 },
        { name: "Third task", tag_ids: [1, 7] },
      ],
    },
  ],
  result: null,
  createdAt: NOW,
  expiresAt: NOW,
  decidedAt: null,
  undoOf: null,
};

/** The same proposal, after it ran: three ids and the record it read back. */
const EXECUTED_PROPOSAL = {
  ...BULK_PROPOSAL,
  status: "executed",
  result: { ids: [136, 7, 9] },
  records: [{ id: 136, name: "First task" }],
  decidedAt: NOW,
};

function json(body: unknown) {
  return { status: 200, contentType: "application/json", body: JSON.stringify(body) };
}

/**
 * The reader's own view of the world: one conversation, one finished turn, and
 * a queue that holds the bulk proposal until it is decided.
 */
async function stageBulkProposal(page: Page): Promise<() => void> {
  let queue: { writes: unknown[]; decided: unknown[] } = {
    writes: [BULK_PROPOSAL],
    decided: [],
  };

  await page.route(/\/db\/[^/]+\/saved_trees/, (route) =>
    route.fulfill(
      json({
        trees: { [CONVERSATION]: { title: "Bulk write", last_update_time: NOW } },
        total: 1,
        limit: 50,
        offset: 0,
      }),
    ),
  );
  await page.route(/\/db\/[^/]+\/load_tree\//, (route) =>
    route.fulfill(
      json({
        rebuild: [
          { role: "user", content: "create three tasks", query_id: QUERY },
          { role: "assistant", content: "Three tasks are staged.", query_id: QUERY },
        ],
        feedback: {},
      }),
    ),
  );
  await page.route(/\/erp\/writes\/[^/]+\/approve$/, (route) =>
    route.fulfill(json({ write: EXECUTED_PROPOSAL })),
  );
  await page.route(/\/erp\/writes(\?|$)/, (route) => route.fulfill(json(queue)));

  return () => {
    queue = { writes: [], decided: [EXECUTED_PROPOSAL] };
  };
}

test.describe("the change the assistant staged", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await signInAsOwner(page);
  });

  test("shows every record of a bulk create, each named by its own number", async ({ page }) => {
    await stageBulkProposal(page);
    await page.getByRole("button", { name: "Bulk write", exact: true }).click();

    await expect(page.getByText("Approve this change?").first()).toBeVisible();

    // One block per record, in order: a reader has to see all three to know
    // what they are approving.
    await expect(page.getByText("New record 1")).toBeVisible();
    await expect(page.getByText("New record 2")).toBeVisible();
    await expect(page.getByText("New record 3")).toBeVisible();

    // Each block carries its own fields, so the third record's fields cannot
    // stand in for the first's.
    const blocks = page.locator("dl");
    await expect(blocks).toHaveCount(3);
    await expect(blocks.nth(0)).toContainText("First task");
    await expect(blocks.nth(0)).toContainText("active");
    await expect(blocks.nth(1)).toContainText("Second task");
    await expect(blocks.nth(1)).toContainText("partner_id");
    await expect(blocks.nth(2)).toContainText("Third task");
    // A list of relational ids is shown as ids.
    await expect(blocks.nth(2)).toContainText("#1, #7");
  });

  test("counts a bulk outcome instead of naming one record for the whole set", async ({ page }) => {
    const decide = await stageBulkProposal(page);
    await page.getByRole("button", { name: "Bulk write", exact: true }).click();

    await expect(page.getByText("Approve this change?").first()).toBeVisible();
    decide();
    await page.getByRole("button", { name: "Approve", exact: true }).first().click();

    // The decided trace says how many records ran and which ones, and it offers
    // the undo — a bulk change is reversible like any other.
    const notice = page.locator("[role=status]").first();
    await expect(notice).toContainText("Created 3 records");
    await expect(notice).toContainText("#136, #7, #9");
    await expect(notice.getByRole("button", { name: /undo/i })).toBeVisible();
  });
});
