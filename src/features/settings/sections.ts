/**
 * sections.ts — the Settings subpages, their tier, and who may open them.
 *
 * Settings is one hub (`?page=settings`) addressed by `&section=<id>`. This is
 * the single list of those subpages: the hub resolves the active one and gates
 * it, the sidebar sub-menu lists the ones the reader's role can see. Access is
 * additive — a USER sees the user tier, an ADMIN also the admin tier, an OWNER
 * all three — so the list is filtered by role rather than branched per page.
 *
 * The labels reuse the copy the application already carries; only the subpages
 * that named no page of their own (appearance, access, evaluation) name a new key.
 *
 * The theme editor sits in the admin tier because it saves the TENANT's look:
 * the brand name and logo are part of the same record as the palette, and the
 * backend gates that write to ADMIN/OWNER. A member's own dark/light choice is
 * device-local and lives in Preferences instead.
 *
 * ERP/CRM and Deployment are not here: they are panels of the Configuration
 * stack, which is itself owner-tier, so the tier gate still covers them.
 */

import { isAdminRole, isOwnerRole } from "@/lib/roles";

export type SettingsTier = "user" | "admin" | "owner";

export interface SettingsSection {
  id: string;
  tier: SettingsTier;
  /** The locale key the sidebar and the hub read for this subpage's name. */
  labelKey: string;
}

/** The default subpage, named once so the fallback cannot assert it exists. */
const PROFILE_SECTION: SettingsSection = {
  id: "profile",
  tier: "user",
  labelKey: "settings.user.tabs.profile",
};

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  PROFILE_SECTION,
  { id: "preferences", tier: "user", labelKey: "settings.user.tabs.preferences" },
  { id: "theme", tier: "admin", labelKey: "settings.sections.appearance" },
  { id: "access", tier: "admin", labelKey: "settings.sections.access" },
  { id: "evaluation", tier: "admin", labelKey: "settings.sections.evaluation" },
  { id: "configuration", tier: "owner", labelKey: "settings.configuration" },
  { id: "models", tier: "owner", labelKey: "settings.owner.models.title" },
  { id: "users", tier: "owner", labelKey: "settings.owner.users.title" },
];

/**
 * Subpages that became panels of the Configuration stack. ERP/CRM and Deployment
 * are read in the same pass as the stack they belong to, so they are no longer
 * rows of their own — but the URLs the sidebar used to hand out still resolve,
 * rather than dropping a bookmark on Profile.
 */
const SECTION_ALIASES: Record<string, string> = {
  integrations: "configuration",
  deployment: "configuration",
};

/** Where the hub lands when no section is asked for, or an unknown one is. */
export const DEFAULT_SECTION = PROFILE_SECTION.id;

/**
 * The subpages that are full-height editors with their own layout and padding
 * (Configuration, the theme editor). The hub gives them the whole pane; the
 * panel-stack subpages get a padded, width-capped scroll column.
 */
export const EDITOR_SECTIONS: ReadonlySet<string> = new Set(["configuration", "theme"]);

/** The locale key of each tier's group heading in the sidebar. */
export const TIER_LABEL_KEY: Record<SettingsTier, string> = {
  user: "settings.userSettings",
  admin: "settings.adminSettings",
  owner: "settings.ownerSettings",
};

export function sectionById(id: string | null | undefined): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find((section) => section.id === id);
}

/** Additive RBAC: the user tier is open to all, admin to ADMIN+, owner to OWNER. */
export function tierAllowed(tier: SettingsTier, role: string | null | undefined): boolean {
  if (tier === "user") return true;
  if (tier === "admin") return isAdminRole(role);
  return isOwnerRole(role);
}

/** The subpages this role may see, in registry order, for the sidebar list. */
export function visibleSections(role: string | null | undefined): SettingsSection[] {
  return SETTINGS_SECTIONS.filter((section) => tierAllowed(section.tier, role));
}

/**
 * Resolve the requested section for a role.
 *
 * An unknown id falls back to the default subpage, and an id that moved into the
 * Configuration stack resolves to the page that now holds it. A known but
 * forbidden one is returned with `allowed: false` so the hub can say why rather
 * than silently showing a different page — the sub-menu never offers it, so this
 * is the typed-URL case.
 */
export function resolveSection(
  id: string | null | undefined,
  role: string | null | undefined,
): { section: SettingsSection; allowed: boolean } {
  const found = sectionById(id) ?? sectionById(id ? SECTION_ALIASES[id] : undefined);
  if (!found) {
    return { section: PROFILE_SECTION, allowed: true };
  }
  return { section: found, allowed: tierAllowed(found.tier, role) };
}
