/**
 * tabs.ts — the owner settings tabs.
 *
 * The tab list was an array of seven objects built on every render, with the
 * labels inline and the ids repeated in an inline union type. Whose id is
 * `users` and whose is `models` is a fact about this page, and it decides which
 * fetch the page makes, so it is stated once here rather than in the tab bar
 * and again in the page's state type.
 */

import type { Translate } from "./labels";

export interface OwnerTabSpec {
  id: string;
  icon: string;
  /** Resolved at render time: the language can change without a remount. */
  labelKey: string;
}

export const OWNER_TABS = [
  { id: "system", icon: "⚙️", labelKey: "settings.owner.tabs.system" },
  { id: "infrastructure", icon: "🏗️", labelKey: "settings.owner.tabs.infrastructure" },
  { id: "features", icon: "✨", labelKey: "settings.owner.tabs.features" },
  { id: "scaling", icon: "📈", labelKey: "settings.owner.tabs.scaling" },
  { id: "monitoring", icon: "📊", labelKey: "settings.owner.tabs.monitoring" },
  { id: "users", icon: "👥", labelKey: "settings.owner.tabs.users" },
  { id: "models", icon: "📦", labelKey: "settings.owner.tabs.models" },
] as const satisfies readonly OwnerTabSpec[];

export type OwnerTab = (typeof OWNER_TABS)[number]["id"];

export interface OwnerTabEntry {
  id: OwnerTab;
  label: string;
  icon: string;
}

export function ownerTabs(t: Translate): readonly OwnerTabEntry[] {
  return OWNER_TABS.map((tab) => ({ id: tab.id, label: t(tab.labelKey), icon: tab.icon }));
}
