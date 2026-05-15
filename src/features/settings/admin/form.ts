/**
 * The admin-settings form draft and its rules.
 *
 * The password-policy merge is the only non-trivial state transition
 * in the admin settings screen — every other field is a direct copy.
 * `AdminSettings.passwordPolicy` is a fully-required object on the
 * domain type, so a partial edit must merge onto explicit defaults
 * rather than spread a possibly-undefined value. Extracting the
 * merge as a pure function lets the "policy field not yet touched
 * after an empty draft" case be pinned without a React render.
 */
import type { AdminSettings } from "@/domain/settings";

export type AdminTabId =
  "general" | "knowledge" | "permissions" | "billing" | "security" | "compliance";

/**
 * The tab list, ordered as it renders. The label is looked up by the
 * caller with its own translation function so this module stays free
 * of the localization context.
 */
export const ADMIN_TABS: ReadonlyArray<{
  readonly id: AdminTabId;
  readonly labelKey: string;
  readonly icon: string;
}> = [
  { id: "general", labelKey: "settings.admin.tabs.general", icon: "🏢" },
  { id: "knowledge", labelKey: "settings.admin.tabs.knowledge", icon: "📚" },
  { id: "permissions", labelKey: "settings.admin.tabs.permissions", icon: "🔐" },
  { id: "billing", labelKey: "settings.admin.tabs.billing", icon: "💳" },
  { id: "security", labelKey: "settings.admin.tabs.security", icon: "🛡️" },
  { id: "compliance", labelKey: "settings.admin.tabs.compliance", icon: "✅" },
];

/**
 * The policy defaults, applied FIRST, then whatever the current draft
 * says, then the caller's explicit update. So an edit to `minLength`
 * does not clobber `requireUppercase` when the draft has not yet
 * loaded, and a fully-populated draft is preserved exactly.
 */
export const POLICY_DEFAULTS: AdminSettings["passwordPolicy"] = {
  minLength: 8,
  requireUppercase: false,
  requireNumbers: false,
  requireSpecialChars: false,
};

export function mergePasswordPolicy(
  draft: AdminSettings["passwordPolicy"] | undefined,
  updates: Partial<AdminSettings["passwordPolicy"]>,
): AdminSettings["passwordPolicy"] {
  return { ...POLICY_DEFAULTS, ...draft, ...updates };
}
