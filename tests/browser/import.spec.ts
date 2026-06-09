import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * The import page, now that it is eight modules.
 *
 * It was 1,246 lines: two helpers, a friendly-error mapper, and five JSX blocks
 * that all closed over the same thirty-odd identifiers of one component — the
 * socket, the run state, the stack mode and the per-file progress. Each block is
 * a module now, and the page hands each one what it needs. Typechecking says the
 * props line up; only the browser says the cards are still in the tree.
 *
 * A guest is what the fixture offers, and the import page is deliberately frozen
 * for guests (a frosted curtain over `pointer-events-none`) — importing needs a
 * tenant the guest has no access to. So these assertions are about what is on
 * screen, not about uploading anything.
 *
 * RunStatus and PipelineTraceCard cannot be reached here: both render only once a
 * run is open, and a guest cannot start one. The build-level bite proof in the
 * checkpoint notes covers their placement — a component left out of the JSX still
 * typechecks, and `next build` is what catches the guard that no longer closes.
 */

/** One label per always-on card, in render order. */
const CARDS = [
  /01 \/ Source/,
  /Upload Files/,
  /Click or drag & drop/,
  /02 \/ Destination/,
  /Target Collection/,
  /Active pipeline/,
  /Embedding/,
  /03 \/ Execute/,
  /Run Pipeline/,
];

/** Reach the import page: become a guest, then address the view. */
async function openImportPage(page: Page): Promise<void> {
  await page.goto("/en/app");

  // Without Docker the fixture serves a placeholder instead of the app.
  const reason = await page.locator("body").getAttribute("data-e2e-skip");
  test.skip(!!reason, reason ?? "");

  const guest = page.getByRole("button", { name: /continue as guest/i });
  await guest.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  if (await guest.isVisible().catch(() => false)) await guest.click();

  // Guest entry rewrites the address to ?page=chat, so the view is chosen on the
  // next visit, when guest state is already in localStorage.
  await page.goto("/en/app?page=import");
  await expect(page.getByText(/read-only in guest mode/i)).toBeVisible();
}

test("every extracted card still mounts", async ({ page }) => {
  await openImportPage(page);

  for (const label of CARDS) {
    await expect(page.getByText(label).first()).toBeVisible();
  }

  // The 3-column grid holds the three step cards; the trace card joins it only
  // when a run has produced frames.
  const steps = page.locator("text=/0[123] \\/ (Source|Destination|Execute)/");
  await expect(steps).toHaveCount(3);

  // Nothing leaked a raw translation key.
  await expect(page.getByText(/data\.ingest\./)).toHaveCount(0);
});

test("the extracted controls keep their own contract", async ({ page }) => {
  await openImportPage(page);

  // SourceCard: the picker behind the drop zone accepts exactly the extensions
  // the label advertises, and takes several files at once.
  const picker = page.locator('input[type="file"]');
  await expect(picker).toHaveCount(1);
  await expect(picker).toHaveAttribute("accept", ".pdf,.docx,.txt,.md,.csv,.xlsx,.jpg,.jpeg,.png");
  await expect(picker).toHaveAttribute("multiple", "");
  await expect(picker).toBeHidden();

  // DestinationCard: the two text fields are the collection and the context.
  await expect(page.locator('input[type="text"]')).toHaveCount(2);
  await expect(page.getByPlaceholder("e.g. Finance_Docs_2024")).toHaveCount(1);
  await expect(page.getByPlaceholder("e.g. Studio Martelli 2024")).toHaveCount(1);

  // ExecuteCard: nothing is queued, so the run cannot start — and the button
  // still says what it would do, never "Ingesting…".
  const ingest = page.getByRole("button", { name: /^(Analyse & Ingest|Models loading…)$/ });
  await expect(ingest).toHaveCount(1);
  await expect(ingest).toBeDisabled();

  // ProgressBar and ResultCard are idle, so neither renders yet.
  await expect(page.getByRole("button", { name: /stop ingestion/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Reset$/ })).toHaveCount(0);
});
