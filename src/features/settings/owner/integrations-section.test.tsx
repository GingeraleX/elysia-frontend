import { describe, expect, it, mock } from "bun:test";
import { QueryClient, QueryClientProvider, queryOptions } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultErpSettings } from "@enviria/contracts";
import { LocalizationProvider } from "@/contexts/localization-context";

let role: string | undefined = "OWNER";
let isDenied = false;
const erpQuery = mock((id: string) =>
  queryOptions({
    queryKey: ["erp", id],
    queryFn: async () => defaultErpSettings(),
    retryOnMount: false,
    initialData: isDenied ? undefined : defaultErpSettings(),
  }),
);
void mock.module("@/contexts/auth-context", () => ({
  useAuth: () => ({ user: role ? { id: "owner", role } : null }),
}));
void mock.module("@/lib/queries/erp", () => ({
  erpQuery,
  erpUsersQuery: (id: string) =>
    queryOptions({ queryKey: ["users", id], queryFn: async () => [], initialData: [] }),
  useSaveErp: () => ({ isPending: false, reset: () => {} }),
  useTestErp: () => ({ isPending: false, reset: () => {} }),
}));
const { default: IntegrationsSection } = await import("./integrations-section");

function render() {
  const client = new QueryClient();
  if (isDenied)
    client
      .getQueryCache()
      .build(client, { queryKey: ["erp", "owner"], queryFn: async () => defaultErpSettings() })
      .setState({ status: "error", error: new Error("settings.erp.accessDenied") });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <LocalizationProvider initialLocale="en">
        <IntegrationsSection />
      </LocalizationProvider>
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

describe("owner integration section", () => {
  it("does not even construct owner queries for non-owners", () => {
    for (const deniedRole of [undefined, "ADMIN", "USER", "MEMBER", "VIEWER", "GUEST"]) {
      role = deniedRole;
      erpQuery.mockClear();
      const html = render();
      expect(html).toContain('role="alert"');
      expect(html).not.toContain("Add connection");
      expect(erpQuery).not.toHaveBeenCalled();
    }
  });
  it("mounts the real form for an owner with reads-by-default and explicit-access explanations", () => {
    role = "OWNER";
    const html = render();
    expect(html).toContain("ERP / CRM");
    expect(html).toContain("Add connection");
    expect(html).toContain("Reads work by default");
    expect(html).toContain("only after you approve them");
    expect(html).toContain("full-access key is never a shared fallback");
    expect(html).not.toContain("settings.erp.");
  });
  it("shows server access denial instead of an empty editable form", () => {
    role = "OWNER";
    isDenied = true;
    const html = render();
    expect(html).toContain("Access denied");
    expect(html).not.toContain("Add connection");
    isDenied = false;
  });
});
