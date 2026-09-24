/**
 * layout-section.test.tsx — the Layout & Spacing editor panel.
 *
 * The panel's rows are not the same for every layout: the classic layout's
 * sidebar is fixed, so the switch that starts it collapsed would be a setting
 * for something the reader cannot see. It is shown in the Enviria layout only.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type { TenantTheme } from "@/domain/theme";
import { LayoutSection } from "./layout-section";

function markup(theme: TenantTheme): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <LayoutSection theme={theme} updateSection={() => {}} />
    </LocalizationProvider>,
  );
}

const withPreset = (preset: "default" | "enviria"): TenantTheme => ({
  ...DEFAULT_THEME,
  layout: { ...DEFAULT_THEME.layout, layoutPreset: preset },
});

describe("the layout panel's collapsed switch", () => {
  it("is offered in the Enviria layout, whose sidebar slides", () => {
    expect(markup(withPreset("enviria"))).toContain("Start Sidebar Collapsed");
  });

  it("is hidden in the classic layout, whose sidebar is fixed", () => {
    expect(markup(withPreset("default"))).not.toContain("Start Sidebar Collapsed");
  });
});
