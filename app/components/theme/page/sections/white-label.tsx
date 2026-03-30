"use client";

import { useCallback, useRef } from "react";
import { MdOutlineBrandingWatermark } from "react-icons/md";
import { DEFAULT_BRAND_NAME } from "@/app/config/brand";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
} from "@/app/components/configuration/setting-components";
import { Toggle } from "../controls/toggle";
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── White Label ─────────────────────────────────────────────────────────────

export function WhiteLabelSection({ theme, updateSection }: SectionProps) {
  const wl = theme.whiteLabel;
  const tr = useTr();
  const set = useCallback(
    (k: keyof typeof wl) => (v: string | boolean | null) =>
      updateSection("whiteLabel", { ...wl, [k]: v === "" ? null : v }),
    [wl, updateSection],
  );

  const textFields: [keyof typeof wl, string, string, string, string][] = [
    [
      "brandName",
      "settings.theme.wl.brandName",
      "Brand Name",
      "settings.theme.wl.brandNameDesc",
      `Replaces '${DEFAULT_BRAND_NAME}' throughout the UI`,
    ],
    [
      "loginTagline",
      "settings.theme.wl.loginTagline",
      "Login Tagline",
      "settings.theme.wl.loginTaglineDesc",
      "Hero subtitle on the login page",
    ],
    [
      "supportEmail",
      "settings.theme.wl.supportEmail",
      "Support Email",
      "settings.theme.wl.supportEmailDesc",
      "Shown in error dialogs and footer",
    ],
    [
      "primaryDomain",
      "settings.theme.wl.primaryDomain",
      "Primary Domain",
      "settings.theme.wl.primaryDomainDesc",
      "Shown in 'sign in to …' text",
    ],
    [
      "githubUrl",
      "settings.theme.wl.githubUrl",
      "GitHub URL",
      "settings.theme.wl.githubUrlDesc",
      "Target of the GitHub entry (null = upstream Elysia repository)",
    ],
    [
      "docsUrl",
      "settings.theme.wl.docsUrl",
      "Docs URL",
      "settings.theme.wl.docsUrlDesc",
      "Custom documentation link",
    ],
    [
      "poweredByText",
      "settings.theme.wl.poweredByText",
      "Powered By Text",
      "settings.theme.wl.poweredByTextDesc",
      "Sidebar attribution text (null = 'Powered by' + the brand name)",
    ],
  ];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const poweredByLogoInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = useCallback(
    (field: "logoUrl" | "faviconUrl" | "poweredByLogoUrl", file: File | null) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result;
        if (typeof result === "string") set(field)(result);
      };
      reader.readAsDataURL(file);
    },
    [set],
  );

  return (
    <SettingCard>
      <SettingHeader
        icon={<MdOutlineBrandingWatermark />}
        className="bg-accent"
        header={tr("settings.theme.wl.header", "White Label")}
      />
      <SettingGroup>
        {/* Logo upload */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.wl.logoUrl", "Logo")}
            description={tr("settings.theme.wl.logoUrlDesc", "Sidebar and login page logo")}
          />
          <div className="flex flex-1 items-center gap-3">
            {wl.logoUrl && (
              // Tenant-uploaded logo preview (dynamic data URL) — cannot use next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={wl.logoUrl}
                alt="Logo preview"
                className="h-8 w-auto max-w-[64px] object-contain rounded border border-foreground"
              />
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileUpload("logoUrl", e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs border-2 border-foreground rounded-md px-3 py-2 bg-background text-primary hover:border-highlight transition-colors cursor-pointer"
            >
              {wl.logoUrl
                ? tr("settings.theme.wl.logoReplace", "Replace Logo")
                : tr("settings.theme.wl.logoUpload", "Upload Logo")}
            </button>
            {wl.logoUrl && (
              <button
                type="button"
                onClick={() => set("logoUrl")(null)}
                className="text-xs text-secondary hover:text-error transition-colors"
              >
                {tr("settings.theme.wl.remove", "Remove")}
              </button>
            )}
          </div>
        </SettingItem>

        {/* Favicon upload */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.wl.faviconUrl", "Favicon")}
            description={tr("settings.theme.wl.faviconUrlDesc", "Browser tab icon")}
          />
          <div className="flex flex-1 items-center gap-3">
            {wl.faviconUrl && (
              // Tenant-uploaded favicon preview (dynamic data URL) — cannot use next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={wl.faviconUrl}
                alt="Favicon preview"
                className="h-6 w-6 object-contain rounded border border-foreground"
              />
            )}
            <input
              ref={faviconInputRef}
              type="file"
              accept="image/*,.ico"
              className="hidden"
              onChange={(e) => handleFileUpload("faviconUrl", e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => faviconInputRef.current?.click()}
              className="text-xs border-2 border-foreground rounded-md px-3 py-2 bg-background text-primary hover:border-highlight transition-colors cursor-pointer"
            >
              {wl.faviconUrl
                ? tr("settings.theme.wl.faviconReplace", "Replace Favicon")
                : tr("settings.theme.wl.faviconUpload", "Upload Favicon")}
            </button>
            {wl.faviconUrl && (
              <button
                type="button"
                onClick={() => set("faviconUrl")(null)}
                className="text-xs text-secondary hover:text-error transition-colors"
              >
                {tr("settings.theme.wl.remove", "Remove")}
              </button>
            )}
          </div>
        </SettingItem>

        {/* Powered-by attribution logo — the mark shown next to "Powered by" */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.wl.poweredByLogoUrl", "Powered By Logo")}
            description={tr(
              "settings.theme.wl.poweredByLogoUrlDesc",
              "Attribution mark in the sidebar footer (null = the tenant logo)",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            {wl.poweredByLogoUrl && (
              // Tenant-uploaded attribution logo preview (dynamic data URL) — cannot use next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={wl.poweredByLogoUrl}
                alt="Powered by logo preview"
                className="h-6 w-6 object-contain rounded border border-foreground"
              />
            )}
            <input
              ref={poweredByLogoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileUpload("poweredByLogoUrl", e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => poweredByLogoInputRef.current?.click()}
              className="text-xs border-2 border-foreground rounded-md px-3 py-2 bg-background text-primary hover:border-highlight transition-colors cursor-pointer"
            >
              {wl.poweredByLogoUrl
                ? tr("settings.theme.wl.logoReplace", "Replace Logo")
                : tr("settings.theme.wl.logoUpload", "Upload Logo")}
            </button>
            {wl.poweredByLogoUrl && (
              <button
                type="button"
                onClick={() => set("poweredByLogoUrl")(null)}
                className="text-xs text-secondary hover:text-error transition-colors"
              >
                {tr("settings.theme.wl.remove", "Remove")}
              </button>
            )}
          </div>
        </SettingItem>

        {/* Text fields */}
        {textFields.map(([key, titleKey, titleFb, descKey, descFb]) => (
          <SettingItem key={key}>
            <SettingTitle title={tr(titleKey, titleFb)} description={tr(descKey, descFb)} />
            <div className="flex flex-1 items-center">
              <input
                value={(wl[key] as string | null) ?? ""}
                onChange={(e) => set(key)(e.target.value)}
                placeholder={tr(titleKey, titleFb)}
                className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
              />
            </div>
          </SettingItem>
        ))}

        {/* Sidebar toggles */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.wl.showDocumentation", "Show Documentation Link")}
            description={tr(
              "settings.theme.wl.showDocumentationDesc",
              "Display the Documentation link in the sidebar footer",
            )}
          />
          <div className="flex flex-1 items-center">
            <Toggle
              value={wl.showDocumentation ?? true}
              onChange={(v) => set("showDocumentation")(v)}
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.wl.showGithub", "Show GitHub Link")}
            description={tr(
              "settings.theme.wl.showGithubDesc",
              "Display GitHub link in sidebar footer",
            )}
          />
          <div className="flex flex-1 items-center">
            <Toggle value={wl.showGithubLink ?? true} onChange={(v) => set("showGithubLink")(v)} />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.wl.showPoweredBy", "Show 'Powered by' Attribution")}
            description={tr(
              "settings.theme.wl.showPoweredByDesc",
              "Display the 'Powered by' attribution in the sidebar footer",
            )}
          />
          <div className="flex flex-1 items-center">
            <Toggle value={wl.showPoweredBy ?? true} onChange={(v) => set("showPoweredBy")(v)} />
          </div>
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}
