/**
 * sections.test.tsx — the surviving owner-settings surfaces still mount.
 *
 * The standalone owner page was decomposed into the Settings hub; what remains
 * under owner/ are the Users & Roles tab and the Model library tab. Typechecking
 * a leaf component proves its props line up, not that anything renders it.
 *
 * These render the real components to static markup through the real
 * LocalizationProvider, which is why the assertions can be about sentences a
 * user reads rather than props: a section that lost its body, or a label whose
 * locale key does not exist, fails here. `t` falls back to the key path when a
 * key is missing, so a raw `settings.owner.` string in the output is a defect.
 */

import { describe, expect, it } from "bun:test";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import type { SupportedLocale } from "@/contexts/localization-context";
import type { AdminUser } from "@/lib/api/admin-users";
import type { LibraryModel, LibraryPayload } from "@/lib/api/model-library";
import ModelsTab from "./models-tab";
import UsersTab from "./users-tab";

/** The rendered markup, for assertions about attributes rather than prose. */
function markup(node: ReactNode, locale: SupportedLocale = "en"): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale={locale}>{node}</LocalizationProvider>,
  );
}

/** Markup to the text a reader sees, so assertions are not about tags. */
function text(node: ReactNode, locale: SupportedLocale = "en"): string {
  return markup(node, locale)
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");
}

const noop = () => {};

const account = (overrides: Partial<AdminUser> = {}): AdminUser => ({
  id: "u1",
  email: "user@example.com",
  name: "A User",
  tenantId: "tenant-1",
  role: "USER",
  createdAt: "2026-01-01T00:00:00.000Z",
  status: "APPROVED",
  ...overrides,
});

const model = (overrides: Partial<LibraryModel> = {}): LibraryModel => ({
  key: "qwen3-8b",
  kind: "text",
  label: "Qwen3 8B",
  alias: "base",
  repo: "org/qwen",
  files: [],
  vram: "9 GB",
  runtime: "llama.cpp",
  present: true,
  bytes_present: 1_000,
  bytes_expected: 2_000,
  state: "idle",
  pct: 0,
  ...overrides,
});

const library = (models: LibraryModel[], downloading = ""): LibraryPayload => ({
  success: true,
  scope: "all",
  model_dir: "/models",
  downloading,
  count: models.length,
  models,
});

describe("owner sections: users", () => {
  const usersProps = {
    users: [account(), account({ id: "u2", email: "pending@example.com", status: "PENDING" })],
    usersLoading: false,
    usersError: null,
    savingRoleId: null,
    savingStatusId: null,
    authUserId: undefined,
    loadUsers: noop,
    changeUserRole: noop,
    changeUserStatus: noop,
  };

  it("renders a row per account, with the approval gate on the pending one", () => {
    const html = text(<UsersTab {...usersProps} />);
    expect(html).toContain("user@example.com");
    expect(html).toContain("pending@example.com");
    // The status is the locale's sentence, not the raw column value.
    expect(html).toContain("Awaiting approval");
    expect(html).toContain("Approved");
    // Approve and reject are offered for the pending account only. The badge
    // reads "Approved", so the button is counted by the word, not the prefix.
    expect(html.match(/\bApprove\b/g)?.length ?? 0).toBe(1);
    expect(html.match(/\bReject\b/g)?.length ?? 0).toBe(1);
  });

  it("marks the signed-in owner's own row and takes its controls away", () => {
    const html = text(<UsersTab {...usersProps} authUserId="u1" />);
    expect(html).toContain("you");
    // The role select is replaced by a plain label for the own row: two accounts
    // are rendered but only the other one keeps a select.
    const raw = markup(<UsersTab {...usersProps} authUserId="u1" />);
    expect(raw.split("<select").length - 1).toBe(1);
    expect(markup(<UsersTab {...usersProps} />).split("<select").length - 1).toBe(2);
  });

  it("shows the server's refusal instead of an empty table", () => {
    const html = text(<UsersTab {...usersProps} users={[]} usersError="Admin only" />);
    expect(html).toContain("Admin only");
    expect(html).not.toContain("No accounts found.");
  });

  it("never offers OWNER as an assignable role", () => {
    // OWNER belongs to the OWNER_EMAILS allowlist; the select offers USER/ADMIN
    // only, so a promotion the backend would refuse is never on screen.
    const raw = markup(<UsersTab {...usersProps} />);
    expect(raw).toContain('value="USER"');
    expect(raw).toContain('value="ADMIN"');
    expect(raw).not.toContain('value="OWNER"');
  });
});

describe("owner sections: models", () => {
  const modelsProps = {
    library: library([model(), model({ key: "qwen3-vl", kind: "vision", present: false })]),
    libraryLoading: false,
    libraryError: null,
    libraryBusy: null,
    loadLibrary: noop,
    startDownload: noop,
    confirmEvict: noop,
  };

  it("renders present and missing models with the matching action", () => {
    const html = text(<ModelsTab {...modelsProps} />);
    expect(html).toContain("qwen3-8b");
    expect(html).toContain("qwen3-vl");
    expect(html).toContain("/models");
    expect(html).toContain("Download");
    expect(html).toContain("Remove");
    // Sizes are formatted, not printed as raw byte counts.
    expect(html).not.toContain("bytes_present");
  });

  it("shows the progress bar for the model that is downloading", () => {
    const html = markup(
      <ModelsTab
        {...modelsProps}
        library={library(
          [model({ key: "qwen3-vl", present: false, state: "running", pct: 42 })],
          "qwen3-vl",
        )}
      />,
    );
    expect(html).toContain("width:42%");
    expect(html).toContain("42%");
    // A running model cannot be downloaded again or evicted.
    expect(html).not.toContain(">Download<");
    expect(html).not.toContain(">Remove<");
  });

  it("surfaces a failed download with the reason", () => {
    const html = text(
      <ModelsTab
        {...modelsProps}
        library={library([model({ present: false, state: "failed", error: "no disk" })])}
      />,
    );
    expect(html).toContain("no disk");
  });

  it("keeps the backend's unwired-service message rather than inventing one", () => {
    const html = text(
      <ModelsTab {...modelsProps} library={null} libraryError="MODEL_CATALOG_URL is not set" />,
    );
    expect(html).toContain("MODEL_CATALOG_URL is not set");
  });
});
