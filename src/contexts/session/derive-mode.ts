/**
 * The sidebar mode, derived from the workspace's `?page=` parameter.
 *
 * Every view lives on one document now, addressed by a query param;
 * the sidebar's "which group is highlighted" used to be read from the
 * pathname and got stuck on the first branch, so every view looked
 * like "home" from the nav. This is the table that maps a `?page=`
 * value to the nav group it belongs to.
 *
 * Anything that is not one of the twelve known values — including a
 * null param (the workspace root) — falls through to "home". Adding a
 * view means adding a row; a case that silently drops becomes a
 * mismatch between the page the user is looking at and the sidebar
 * they see highlighted, so the tests pin every row.
 */
export const SIDEBAR_MODES = ["home", "data-explorer", "evaluation", "settings"] as const;
export type SidebarMode = (typeof SIDEBAR_MODES)[number];

const PAGE_TO_MODE: Readonly<Record<string, SidebarMode>> = {
  data: "data-explorer",
  collection: "data-explorer",
  import: "data-explorer",
  files: "data-explorer",
  eval: "evaluation",
  display: "evaluation",
  feedback: "evaluation",
  settings: "settings",
  theme: "settings",
  elysia: "settings",
  admin: "settings",
};

export function deriveSidebarMode(pageParam: string | null): SidebarMode {
  if (!pageParam) return "home";
  return PAGE_TO_MODE[pageParam] ?? "home";
}
