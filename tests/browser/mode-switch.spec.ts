import { expect, test, type Page } from "@playwright/test";
import { BACKEND, openApp, signInAsOwner } from "./support/session";

/**
 * The tenant's own right to be offered the local/cloud switch.
 *
 * The switch in the sidebar header is not a preference of the person looking at
 * it — it is the tenant's, and the backend reads the answer out of the tenant's
 * own configuration. So the owner turns it off once and every reader of that
 * tenancy loses the control, while the tenant's mode itself stays exactly what
 * the owner configured.
 *
 * The parts that can break silently are the ones asserted here:
 *   - the tickbox has to be in the owner tier's configuration editor, on the
 *     tenant's default configuration, next to the other tenant toggles;
 *   - the save has to reach the backend, or the sidebar keeps the old answer;
 *   - the sidebar has to hear about the save without a reload, or it keeps
 *     painting a switch the tenant took away.
 *
 * The switch is in the desktop sidebar, which only mounts above the 1024px
 * breakpoint — a narrower viewport renders the mobile drawer instead, and the
 * switch is not in the document at all. Playwright's desktop viewport is wide
 * enough; the in-app browser is not.
 */

/** The switch itself: a two-button group, labelled after the mode it shows. */
function switchControl(page: Page) {
  return page.getByRole("group", { name: /^(Online|Offline)/ });
}

/** The tickbox's row, found by its own title rather than by position. */
function switchRow(page: Page) {
  const title = page.getByText("Show the local/cloud switch in the sidebar", { exact: true });
  const row = title.locator("xpath=ancestor::div[contains(@class,'sm:flex-row')][1]");
  return { title, row, box: row.getByRole("checkbox") };
}

/**
 * The Save that writes the configuration record.
 *
 * The panels below it (Integrations, Deployment) save their own records and
 * carry a Save of their own; the configuration's Save is the one in the bar
 * above them, so it is the first of them in the document.
 */
function saveConfiguration(page: Page) {
  return page.getByRole("button", { name: "Save", exact: true }).first();
}

/** The tenant's own answer, read from the backend the app talks to. */
async function tenantStatus(page: Page) {
  const token = await page.evaluate(() => localStorage.getItem("auth_token") ?? "");
  const response = await page.request.get(`${BACKEND}/api/custom/mode-status`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return response.json();
}

test("the switch disappears when the tenant turns it off, and comes back", async ({ page }) => {
  // The editor loads the tenant's configuration over the network before it
  // paints a panel, and the first document of a run is a cold server's slowest.
  // The suite's own timeout is generous for a production build; against a dev
  // server the first paint alone can take most of it.
  test.setTimeout(240_000);

  await openApp(page);
  await signInAsOwner(page);

  // The switch is where the sidebar header says it is, and the owner has it.
  await expect(switchControl(page)).toBeVisible();

  const before = await tenantStatus(page);
  expect(before.show_mode_switch).toBe(true);

  await page.goto("/en/app?page=settings&section=configuration");

  const { title, row, box } = switchRow(page);
  // The editor loads the tenant's configuration before it paints a panel, so
  // the row arrives late on a cold server.
  await expect(title).toBeVisible({ timeout: 60_000 });
  // The tenant's own answer is on, so the box reads on.
  await expect(box).toBeChecked();
  // The row is the one that carries the switch, not a neighbour's.
  await expect(row.getByRole("checkbox")).toHaveCount(1);

  await box.click();
  await expect(box).not.toBeChecked();

  await saveConfiguration(page).click();

  // The sidebar answers the save without a reload: no switch at all, neither
  // half of the pair.
  await expect(switchControl(page)).toHaveCount(0);

  // The tenant's mode itself is untouched — the switch is gone, the mode the
  // owner configured is still the one the backend reports.
  const after = await tenantStatus(page);
  expect(after.show_mode_switch).toBe(false);
  expect(after.mode).toBe(before.mode);

  // Putting it back is the same road, and it matters: a browser that cannot
  // restore the control it hid has taken it away for good.
  await box.click();
  await expect(box).toBeChecked();
  await saveConfiguration(page).click();
  await expect(switchControl(page)).toBeVisible();
});
