/**
 * sections.test.ts — the Settings hub's additive RBAC.
 *
 * The restructure gates every subpage by tier: the user tier is open to all, the
 * admin tier to ADMIN+, the owner tier to OWNER only. These are the rules the
 * hub's forbidden pane and the sidebar sub-menu both read, so a regression here
 * either offers a reader controls they cannot use or hides ones they can. The
 * role comparison is case-insensitive (see lib/roles), and a guest — no role at
 * all — must never reach the admin or owner tiers.
 */

import { describe, expect, it } from "bun:test";
import {
  DEFAULT_SECTION,
  SETTINGS_SECTIONS,
  resolveSection,
  sectionById,
  tierAllowed,
  visibleSections,
} from "./sections";

describe("tierAllowed", () => {
  it("opens the user tier to everyone, including a guest", () => {
    for (const role of [null, undefined, "", "USER", "ADMIN", "OWNER", "guest"]) {
      expect(tierAllowed("user", role)).toBe(true);
    }
  });

  it("opens the admin tier to ADMIN and OWNER only", () => {
    expect(tierAllowed("admin", "ADMIN")).toBe(true);
    expect(tierAllowed("admin", "OWNER")).toBe(true);
    expect(tierAllowed("admin", "USER")).toBe(false);
    expect(tierAllowed("admin", null)).toBe(false);
    expect(tierAllowed("admin", undefined)).toBe(false);
  });

  it("opens the owner tier to OWNER only", () => {
    expect(tierAllowed("owner", "OWNER")).toBe(true);
    expect(tierAllowed("owner", "ADMIN")).toBe(false);
    expect(tierAllowed("owner", "USER")).toBe(false);
    expect(tierAllowed("owner", null)).toBe(false);
  });

  it("is case-insensitive, so a stale lowercase role still gates correctly", () => {
    expect(tierAllowed("admin", "admin")).toBe(true);
    expect(tierAllowed("owner", "owner")).toBe(true);
    expect(tierAllowed("owner", "admin")).toBe(false);
  });
});

describe("visibleSections", () => {
  const ids = (role: string | null) => visibleSections(role).map((s) => s.id);

  it("shows a USER only the user tier", () => {
    expect(ids("USER")).toEqual(["profile", "preferences"]);
  });

  it("shows a guest the same user tier as a USER", () => {
    expect(ids(null)).toEqual(["profile", "preferences"]);
  });

  it("shows an ADMIN the user and admin tiers, additively", () => {
    expect(ids("ADMIN")).toEqual(["profile", "preferences", "theme", "access", "evaluation"]);
  });

  it("shows an OWNER every subpage", () => {
    expect(ids("OWNER")).toEqual(SETTINGS_SECTIONS.map((s) => s.id));
  });
});

describe("ERP and Deployment", () => {
  it("keeps no subpage of its own for either", () => {
    // Both are panels of the Configuration stack now: an owner setting up an
    // installation reads them in the same pass as the stack, and a second row
    // pointing at the same setup is a row that has to be found twice.
    expect(sectionById("integrations")).toBeUndefined();
    expect(sectionById("deployment")).toBeUndefined();
    expect(visibleSections("OWNER").map((section) => section.id)).toEqual([
      "profile",
      "preferences",
      "theme",
      "access",
      "evaluation",
      "configuration",
      "models",
      "users",
    ]);
  });

  it("still resolves the URLs the sidebar used to hand out", () => {
    // A bookmark must land on the page that now holds the panel, not on Profile.
    for (const id of ["integrations", "deployment"]) {
      expect(resolveSection(id, "OWNER")).toMatchObject({
        section: { id: "configuration", tier: "owner" },
        allowed: true,
      });
      // The panel is reached through an owner-tier page, so the gate still holds.
      for (const role of [null, undefined, "ADMIN", "USER", "MEMBER", "VIEWER", "GUEST"]) {
        expect(resolveSection(id, role).allowed).toBe(false);
      }
    }
  });
});

describe("resolveSection", () => {
  it("lands on the default subpage when none is asked for", () => {
    const { section, allowed } = resolveSection(null, "USER");
    expect(section.id).toBe(DEFAULT_SECTION);
    expect(allowed).toBe(true);
  });

  it("falls back to the default for an unknown id", () => {
    const { section, allowed } = resolveSection("does-not-exist", "OWNER");
    expect(section.id).toBe(DEFAULT_SECTION);
    expect(allowed).toBe(true);
  });

  it("allows a section the role may open", () => {
    expect(resolveSection("access", "ADMIN").allowed).toBe(true);
    expect(resolveSection("configuration", "OWNER").allowed).toBe(true);
    expect(resolveSection("profile", "USER").allowed).toBe(true);
  });

  it("🔒 refuses a typed URL above the reader's tier, rather than redirecting", () => {
    const member = resolveSection("configuration", "USER");
    expect(member.section.id).toBe("configuration");
    expect(member.allowed).toBe(false);

    const admin = resolveSection("users", "ADMIN");
    expect(admin.section.id).toBe("users");
    expect(admin.allowed).toBe(false);

    const guest = resolveSection("theme", null);
    expect(guest.allowed).toBe(false);
  });
});

describe("the theme editor's tier", () => {
  it("is the admin's, because it saves the tenant's look and brand identity", () => {
    // The editor carries the brand name and logo in the same record as the
    // palette, and the backend gates that write to ADMIN/OWNER. Offering it to a
    // member would offer a save button the server refuses.
    expect(sectionById("theme")?.tier).toBe("admin");
    expect(resolveSection("theme", "ADMIN").allowed).toBe(true);
    expect(resolveSection("theme", "OWNER").allowed).toBe(true);
    for (const role of [null, undefined, "USER"]) {
      expect(resolveSection("theme", role).allowed).toBe(false);
    }
  });

  it("keeps no subpage for the plan or the brand identity of its own", () => {
    // The plan page reported hardcoded limits nothing enforced, and the brand
    // identity is a section of the theme editor rather than a second page
    // writing the same tenant row.
    expect(sectionById("plan")).toBeUndefined();
    expect(sectionById("branding")).toBeUndefined();
  });
});
