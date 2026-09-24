import { describe, expect, it, mock } from "bun:test";
import { readFileSync } from "node:fs";
import { QueryClient, QueryClientProvider, queryOptions } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import { InspectorContext, type InspectorTarget } from "@/contexts/session/inspector-context";
import { LOG_LEVEL_VALUES, type DeploymentSettings } from "@/domain/settings";

const SETTINGS: DeploymentSettings = {
  loggingLevel: "warn",
  enableDetailedLogging: true,
  systemVersion: "9.9.9",
  environment: "production",
};

let role: string | undefined = "OWNER";
let isDenied = false;
let isPending = false;

const deploymentQuery = mock((id: string) =>
  queryOptions({
    queryKey: ["settings", "owner", "deployment", id],
    queryFn: async () => SETTINGS,
    retryOnMount: false,
    initialData: isDenied || isPending ? undefined : SETTINGS,
  }),
);

void mock.module("@/contexts/auth-context", () => ({
  useAuth: () => ({ user: role ? { id: "owner", role } : null }),
}));
void mock.module("@/lib/queries/settings", () => ({
  deploymentSettingsQuery: deploymentQuery,
  useUpdateDeploymentSettings: () => ({ isPending: false, mutateAsync: async () => SETTINGS }),
}));

const { default: DeploymentSection } = await import("./deployment-section");

function render(target?: InspectorTarget) {
  const client = new QueryClient();
  const key = ["settings", "owner", "deployment", "owner"];
  if (isDenied)
    client
      .getQueryCache()
      .build(client, { queryKey: key, queryFn: async () => SETTINGS })
      .setState({ status: "error", error: new Error("settings.owner.deployment.requestFailed") });
  if (isPending)
    client
      .getQueryCache()
      .build(client, { queryKey: key, queryFn: async () => SETTINGS })
      .setState({ status: "pending", fetchStatus: "fetching" });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <LocalizationProvider initialLocale="en">
        <InspectorContext.Provider value={target ?? null}>
          <DeploymentSection />
        </InspectorContext.Provider>
      </LocalizationProvider>
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

describe("the owner deployment section", () => {
  it("does not even construct the query for a non-owner", () => {
    for (const deniedRole of [undefined, "ADMIN", "USER", "MEMBER", "VIEWER", "GUEST"]) {
      role = deniedRole;
      deploymentQuery.mockClear();
      const html = render();
      expect(html).toContain('role="alert"');
      expect(deploymentQuery).not.toHaveBeenCalled();
    }
    role = "OWNER";
  });

  it("builds the picker from the backend's union rather than a list of its own", () => {
    // Radix mounts the options in a portal, so they are not in the rendered
    // markup. What must hold is that the picker cannot drift from the union the
    // PATCH validates against — a fifth option would be a value always refused.
    expect([...LOG_LEVEL_VALUES]).toEqual(["debug", "info", "warn", "error"]);
    const source = readFileSync("src/features/settings/owner/deployment-section.tsx", "utf8");
    expect(source).toContain("LOG_LEVEL_VALUES.map(");
  });

  it("shows the level the backend is running at, not a default", () => {
    const html = render();
    expect(html).toContain("Warnings and errors");
    expect(html).not.toContain("Errors only");
  });

  it("offers the detail toggle and the save action", () => {
    const html = render();
    expect(html).toContain("Stack traces on errors");
    expect(html).toContain("Save");
  });

  it("carries no partial-coverage caveat, now that every server line passes the threshold", () => {
    // The caveat existed while ~200 console calls bypassed the logger. The
    // backend's console-boundary test holds that line now, so a panel still
    // apologising for it would describe a defect that is gone.
    const html = render();
    expect(html).not.toContain("not yet routed through the logger");
    expect(html).not.toContain("partialCoverage");
  });

  it("names the running build and marks it read-only", () => {
    const html = render();
    expect(html).toContain("9.9.9");
    expect(html).toContain("production");
  });

  it("shows a refusal instead of an editable form", () => {
    isDenied = true;
    const html = render();
    expect(html).toContain("Could not reach the logging settings");
    expect(html).not.toContain("Stack traces on errors");
    isDenied = false;
  });

  it("shows a loading state rather than an empty form", () => {
    isPending = true;
    const html = render();
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Stack traces on errors");
    isPending = false;
  });

  it("says it writes the deployment default before offering a control", () => {
    // With no target this panel edits the default every company inherits, so the
    // scope is a badge on the header and not only a sentence somewhere in the body.
    const html = render();
    const header = html.slice(0, html.indexOf("Log level"));
    expect(header).toContain("Deployment default");
    expect(html).toContain("every company inherits");
    expect(html).not.toContain("This tenant");
  });

  it("names the tenant rather than the installation when a company is targeted", () => {
    // Inspecting one company edits that tenant's own policy, not the shared
    // default. The pill and description must say so, or the owner reads a
    // per-tenant edit as an installation-wide one.
    const html = render({ targetUserId: "tenant-admin", targetTenantId: "tenant-1" });
    const header = html.slice(0, html.indexOf("Log level"));
    expect(header).toContain("This tenant");
    expect(header).not.toContain("Deployment default");
    expect(html).toContain("for this company only");
    expect(html).not.toContain("every company inherits");
  });

  it("leaves no untranslated key on the screen", () => {
    expect(render()).not.toContain("settings.owner.deployment.");
  });
});
