/**
 * The rows the white-label editor renders.
 *
 * The editor is a list of inputs and a list of switches, so the lists live here
 * rather than as two hundred lines of repeated `SettingItem` markup: adding a
 * field to `WhiteLabelConfig` means adding one row, and the key is typed, so a
 * renamed property fails to compile instead of silently editing nothing.
 *
 * `…Fallback` is the English copy used when a locale has not translated the key
 * (see `translateOr`), never a placeholder written at render time.
 */

import { DEFAULT_BRAND_NAME } from "@/app/config/brand";
import type { WhiteLabelConfig } from "@/app/types/theme";

/** The string-valued fields, in the order the editor shows them. */
export type WhiteLabelTextKey =
  | "brandName"
  | "loginTagline"
  | "supportEmail"
  | "primaryDomain"
  | "githubUrl"
  | "docsUrl"
  | "poweredByText";

export type WhiteLabelTextField = {
  key: WhiteLabelTextKey;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
};

export const WHITE_LABEL_TEXT_FIELDS: WhiteLabelTextField[] = [
  {
    key: "brandName",
    titleKey: "settings.theme.wl.brandName",
    titleFallback: "Brand Name",
    descKey: "settings.theme.wl.brandNameDesc",
    descFallback: `Replaces '${DEFAULT_BRAND_NAME}' throughout the UI`,
  },
  {
    key: "loginTagline",
    titleKey: "settings.theme.wl.loginTagline",
    titleFallback: "Login Tagline",
    descKey: "settings.theme.wl.loginTaglineDesc",
    descFallback: "Hero subtitle on the login page",
  },
  {
    key: "supportEmail",
    titleKey: "settings.theme.wl.supportEmail",
    titleFallback: "Support Email",
    descKey: "settings.theme.wl.supportEmailDesc",
    descFallback: "Shown in error dialogs and footer",
  },
  {
    key: "primaryDomain",
    titleKey: "settings.theme.wl.primaryDomain",
    titleFallback: "Primary Domain",
    descKey: "settings.theme.wl.primaryDomainDesc",
    descFallback: "Shown in 'sign in to …' text",
  },
  {
    key: "githubUrl",
    titleKey: "settings.theme.wl.githubUrl",
    titleFallback: "GitHub URL",
    descKey: "settings.theme.wl.githubUrlDesc",
    descFallback: "Target of the GitHub entry (null = upstream Elysia repository)",
  },
  {
    key: "docsUrl",
    titleKey: "settings.theme.wl.docsUrl",
    titleFallback: "Docs URL",
    descKey: "settings.theme.wl.docsUrlDesc",
    descFallback: "Custom documentation link",
  },
  {
    key: "poweredByText",
    titleKey: "settings.theme.wl.poweredByText",
    titleFallback: "Powered By Text",
    descKey: "settings.theme.wl.poweredByTextDesc",
    descFallback: "Sidebar attribution text (null = 'Powered by' + the brand name)",
  },
];

/**
 * The three footer switches. Each defaults to on, which is why the editor reads
 * `?? true` rather than `?? false`: an old tenant record without the flag shows
 * the attribution instead of quietly dropping it.
 */
export type WhiteLabelToggleKey = Extract<
  keyof WhiteLabelConfig,
  "showDocumentation" | "showGithubLink" | "showPoweredBy"
>;

export type WhiteLabelToggleField = {
  key: WhiteLabelToggleKey;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
};

export const WHITE_LABEL_TOGGLE_FIELDS: WhiteLabelToggleField[] = [
  {
    key: "showDocumentation",
    titleKey: "settings.theme.wl.showDocumentation",
    titleFallback: "Show Documentation Link",
    descKey: "settings.theme.wl.showDocumentationDesc",
    descFallback: "Display the Documentation link in the sidebar footer",
  },
  {
    key: "showGithubLink",
    titleKey: "settings.theme.wl.showGithub",
    titleFallback: "Show GitHub Link",
    descKey: "settings.theme.wl.showGithubDesc",
    descFallback: "Display GitHub link in sidebar footer",
  },
  {
    key: "showPoweredBy",
    titleKey: "settings.theme.wl.showPoweredBy",
    titleFallback: "Show 'Powered by' Attribution",
    descKey: "settings.theme.wl.showPoweredByDesc",
    descFallback: "Display the 'Powered by' attribution in the sidebar footer",
  },
];
