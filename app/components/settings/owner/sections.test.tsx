/**
 * sections.test.tsx — every extracted owner-settings section still mounts.
 *
 * The page was 956 lines of JSX behind one component, so any tab could break
 * and only a human clicking through the app would notice. Typechecking a leaf
 * component proves its props line up, not that anything renders it.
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
import { LocalizationProvider } from "@/app/components/contexts/localization-context";
import type { SupportedLocale } from "@/app/components/contexts/localization-context";
import type { OwnerSettings } from "@/app/types/settings";
import type { AdminUser } from "@/lib/api/admin-users";
import type { LibraryModel, LibraryPayload } from "@/lib/api/model-library";
import { mergeDraft } from "./form";
import FeaturesTab from "./features-tab";
import InfrastructureTab from "./infrastructure-tab";
import ModelsTab from "./models-tab";
import MonitoringTab from "./monitoring-tab";
import { OwnerAccessNotice, OwnerLoadingNotice } from "./notice";
import OwnerSaveBar from "./save-bar";
import ScalingTab from "./scaling-tab";
import SystemTab from "./system-tab";
import OwnerTabNav, { type OwnerTabEntry } from "./tab-nav";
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

const settings: OwnerSettings = {
  id: "s1",
  systemName: "Enviria",
  systemVersion: "0.8.5",
  environment: "production",
  apiEndpoint: "http://api.test",
  wsEndpoint: "ws://api.test/ws",
  weaviateCluster: "weaviate.test",
  databaseUrl: "postgres://hidden",
  maintenanceMode: false,
  enableNewFeatures: true,
  enableAnalytics: false,
  globalRateLimit: 600,
  userRateLimit: 60,
  maxTenants: 12,
  maxUsersGlobal: 240,
  monitoringEnabled: true,
  loggingLevel: "info",
  alertingEnabled: false,
  autoUpdate: true,
  updateChannel: "stable",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-02"),
  updatedBy: "owner",
};

/** The draft a tab edits: the same shape the page keeps in state. */
const form: Partial<OwnerSettings> = {
  systemName: "Enviria",
  systemVersion: "0.8.5",
  environment: "production",
  apiEndpoint: "http://api.test",
  wsEndpoint: "ws://api.test/ws",
  weaviateCluster: "weaviate.test",
  maintenanceMode: false,
  enableNewFeatures: true,
  enableAnalytics: false,
  globalRateLimit: 600,
  userRateLimit: 60,
  maxTenants: 12,
  maxUsersGlobal: 240,
  monitoringEnabled: true,
  loggingLevel: "info",
  alertingEnabled: false,
  updateChannel: "stable",
};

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

describe("owner sections: the tabs that only read the draft", () => {
  it("renders the system tab with its identity and maintenance switch", () => {
    const html = text(
      <SystemTab
        settings={settings}
        formData={form}
        setFormData={noop}
        editingSystem={false}
        setEditingSystem={noop}
        saving={false}
        onSave={noop}
      />,
    );
    expect(html).toContain("System Configuration");
    expect(html).toContain("System Name");
    expect(html).toContain("Enviria");
    expect(html).toContain("0.8.5");
    expect(html).toContain("Maintenance Mode");
  });

  it("hides the draft inputs until the system tab is being edited", () => {
    // The read-only cards are the whole tab until edit is pressed; showing the
    // inputs alongside them would put two sources of truth on screen.
    const readOnly = text(
      <SystemTab
        settings={settings}
        formData={form}
        setFormData={noop}
        editingSystem={false}
        setEditingSystem={noop}
        saving={false}
        onSave={noop}
      />,
    );
    const editing = text(
      <SystemTab
        settings={settings}
        formData={form}
        setFormData={noop}
        editingSystem
        setEditingSystem={noop}
        saving={false}
        onSave={noop}
      />,
    );
    expect(readOnly).not.toContain("Environment");
    expect(editing).toContain("Environment");
    expect(editing).toContain("Development");
  });

  it("edits the saved values even when the settings arrived after the page did", () => {
    // The page used to hold a snapshot of the draft taken at mount, so a settings
    // object that landed a moment later left every edit input blank while the
    // read-only cards showed the saved values. The draft is now derived from the
    // settings, which is what this composition asserts.
    const html = markup(
      <SystemTab
        settings={settings}
        formData={mergeDraft(settings, {})}
        setFormData={noop}
        editingSystem
        setEditingSystem={noop}
        saving={false}
        onSave={noop}
      />,
    );
    expect(html).toContain('value="Enviria"');
    expect(html).toContain('value="0.8.5"');
  });

  it("renders the same section in another language", () => {
    // The keys reach the component, not just the locale file: this is the proof
    // that the pass is wired, in a language written with different word order
    // and none of the English labels.
    const html = text(
      <SystemTab
        settings={settings}
        formData={form}
        setFormData={noop}
        editingSystem
        setEditingSystem={noop}
        saving={false}
        onSave={noop}
      />,
      "de",
    );
    expect(html).toContain("Systemkonfiguration");
    expect(html).toContain("Wartungsmodus");
    expect(html).toContain("Umgebung");
    expect(html).not.toContain("System Configuration");

    const bar = text(<OwnerSaveBar saving={false} onSave={noop} />, "de");
    expect(bar).toContain("Änderungen speichern");
  });

  it("renders the infrastructure tab's three endpoints", () => {
    const html = markup(<InfrastructureTab formData={form} setFormData={noop} />);
    expect(text(<InfrastructureTab formData={form} setFormData={noop} />)).toContain(
      "API Endpoint",
    );
    expect(html).toContain('value="http://api.test"');
    expect(html).toContain('value="ws://api.test/ws"');
    expect(html).toContain('value="weaviate.test"');
    // The database URL is a deployment secret and has no field on this page.
    expect(html).not.toContain("postgres://hidden");
  });

  it("renders the features tab's toggles and channel", () => {
    const html = text(<FeaturesTab formData={form} setFormData={noop} />);
    expect(html).toContain("Enable New Features");
    expect(html).toContain("Enable Analytics");
    expect(html).toContain("Update Channel");
    expect(html).toContain("Stable");
  });

  it("renders the scaling tab's four ceilings", () => {
    const html = text(<ScalingTab formData={form} setFormData={noop} />);
    // These four labels come from the keys that were already in the locale and
    // were unused until this pass; the wording is the locale's, not the old
    // hard-coded string ("Max Users (Global)").
    expect(html).toContain("Max Tenants");
    expect(html).toContain("Max Global Users");
    expect(html).toContain("Global Rate Limit (req/min)");
    expect(html).toContain("User Rate Limit (req/min)");
    // The ceilings are inputs holding the draft's numbers, not empty fields.
    const raw = markup(<ScalingTab formData={form} setFormData={noop} />);
    expect(raw).toContain('value="240"');
    expect(raw).toContain('value="600"');
    expect(raw).toContain('value="60"');
    expect(raw).toContain('type="number"');
  });

  it("renders the monitoring tab, and the alert address only once alerting is on", () => {
    const off = text(<MonitoringTab formData={form} setFormData={noop} />);
    expect(off).toContain("Enable Monitoring");
    expect(off).toContain("Logging Level");
    expect(off).toContain("Enable Alerting");
    expect(markup(<MonitoringTab formData={form} setFormData={noop} />)).not.toContain(
      "alerts@example.com",
    );

    const on = markup(
      <MonitoringTab formData={{ ...form, alertingEnabled: true }} setFormData={noop} />,
    );
    expect(on).toContain('placeholder="alerts@example.com"');
  });
});

describe("owner sections: the tab bar and the two notices", () => {
  const tabs: readonly OwnerTabEntry[] = [
    { id: "system", label: "System", icon: "⚙️" },
    { id: "users", label: "Users & Roles", icon: "👥" },
  ];

  it("renders every tab it is given, with the active one marked", () => {
    const html = renderToStaticMarkup(
      <LocalizationProvider initialLocale="en">
        <OwnerTabNav tabs={tabs} activeTab="users" setActiveTab={noop} />
      </LocalizationProvider>,
    );
    expect(html).toContain("System");
    expect(html).toContain("Users &amp; Roles");
    // Exactly one tab carries the active treatment.
    expect(html.split("bg-red-50").length - 1).toBe(1);
  });

  it("says why an owner page is refused, rather than rendering an empty pane", () => {
    const html = text(<OwnerAccessNotice />);
    expect(html).toContain("Owner Access Required");
    expect(html).toContain("Only system owners can access infrastructure settings");
  });

  it("distinguishes a settings fetch still in flight from a refusal", () => {
    const html = text(<OwnerLoadingNotice />);
    expect(html).not.toContain("Owner Access Required");
    expect(html.length).toBeGreaterThan(0);
  });
});

describe("owner sections: the save bar", () => {
  it("reports the save in flight instead of offering it again", () => {
    const idle = markup(<OwnerSaveBar saving={false} onSave={noop} />);
    expect(text(<OwnerSaveBar saving={false} onSave={noop} />)).toContain("Save Changes");
    // `disabled` appears in the class list either way, so assert the attribute.
    expect(idle).not.toContain('disabled=""');

    const busy = markup(<OwnerSaveBar saving onSave={noop} />);
    expect(text(<OwnerSaveBar saving onSave={noop} />)).toContain("Saving...");
    expect(busy).toContain('disabled=""');
  });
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
