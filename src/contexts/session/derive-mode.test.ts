import { describe, expect, it } from "bun:test";
import { deriveSidebarMode, SIDEBAR_MODES } from "./derive-mode";

/**
 * Characterization for the sidebar's page → mode map.
 *
 * The nav group that lights up on the workspace must agree with the
 * view the user is looking at. Every mapping used to live in a
 * switch inside a useEffect, so adding a `?page=` value without
 * touching the switch produced a page with the wrong group
 * highlighted and no test failed. The full table is pinned here so
 * a dropped row is a red case, not a silent visual regression.
 */

describe("deriveSidebarMode", () => {
  it("maps the four data-explorer page values", () => {
    for (const page of ["data", "collection", "import", "files"]) {
      expect(deriveSidebarMode(page)).toBe("data-explorer");
    }
  });

  it("maps the three evaluation page values", () => {
    for (const page of ["eval", "display", "feedback"]) {
      expect(deriveSidebarMode(page)).toBe("evaluation");
    }
  });

  it("maps the four settings page values", () => {
    for (const page of ["settings", "theme", "elysia", "admin"]) {
      expect(deriveSidebarMode(page)).toBe("settings");
    }
  });

  it("returns home for a missing page parameter", () => {
    expect(deriveSidebarMode(null)).toBe("home");
  });

  it("returns home for an unknown page value", () => {
    // Adding a route without a mapping is the failure this case
    // surfaces: it silently falls through to home rather than
    // throwing, so the nav stays stable while the view is different.
    expect(deriveSidebarMode("mystery")).toBe("home");
    expect(deriveSidebarMode("")).toBe("home");
  });

  it("does not accept a case-insensitive page value", () => {
    // The URL param is read verbatim; a page spelled "Settings" is
    // NOT the settings view, and highlighting the settings group for
    // it would fight with a caller who expects the exact value.
    expect(deriveSidebarMode("Settings")).toBe("home");
  });

  it("every returned value is one of the four declared modes", () => {
    // Guards against a mapping that grows into a fifth value; the
    // SidebarMode union and the sidebar's tab list both read this.
    for (const page of ["data", "eval", "settings", "unknown", null]) {
      const mode = deriveSidebarMode(page);
      expect(SIDEBAR_MODES).toContain(mode);
    }
  });
});
