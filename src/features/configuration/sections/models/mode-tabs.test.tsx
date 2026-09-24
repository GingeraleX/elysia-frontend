/**
 * mode-tabs.test.tsx — the tabs choose a view, they do not switch the mode.
 *
 * Switching online/offline is the sidebar toggle's job, per user. The switch
 * button that used to sit beside these tabs was removed so the Configuration
 * page cannot retune the caller's running mode — and, while inspecting another
 * tenancy, cannot retune anyone's. Rendering pins that: the tab labels and the
 * ACTIVE badge stay, the switch control and its error line are gone.
 *
 * Rendered statically with the default localization context (t returns the key),
 * so the assertions are about which keys the component emits, not their wording.
 */

import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ModeTabs } from "./mode-tabs";

const render = (viewTab: "cloud" | "local", activeMode: "cloud" | "local") =>
  renderToStaticMarkup(
    <ModeTabs
      viewTab={viewTab}
      activeMode={activeMode}
      missingApiKeys={[]}
      onSelectTab={() => {}}
    />,
  );

describe("ModeTabs", () => {
  it("renders both mode tabs", () => {
    const html = render("local", "local");
    expect(html).toContain("settings.models.online");
    expect(html).toContain("settings.models.offline");
  });

  it("marks the running mode with the ACTIVE badge", () => {
    expect(render("cloud", "local")).toContain("ACTIVE");
  });

  it("has no switch button — switching belongs to the sidebar toggle", () => {
    for (const viewTab of ["cloud", "local"] as const) {
      const html = render(viewTab, viewTab === "cloud" ? "local" : "cloud");
      expect(html).not.toContain("general.switchTo");
      expect(html).not.toContain("general.switchingLabel");
      expect(html).not.toContain("general.currentlyActive");
    }
  });
});
