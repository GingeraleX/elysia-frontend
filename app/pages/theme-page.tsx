"use client";

import React, { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useTheme } from "@/app/components/theme/theme-context";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { useAuth } from "@/app/components/contexts/auth-context";
import { BUILT_IN_PRESETS } from "@/app/components/theme/utils/theme-presets";
import { useGlobeSettingsBridge } from "@/app/components/theme/hooks/use-globe-settings-bridge";
import type { TenantTheme, PaletteTokens, PaletteAdvancedOverrides } from "@/app/types/theme";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
} from "@/app/components/configuration/setting-components";
import {
  IoColorPaletteOutline,
  IoTextOutline,
  IoGridOutline,
  IoAppsOutline,
  IoCheckmark,
} from "react-icons/io5";
import { MdOutlineBrandingWatermark, MdAutoAwesome, MdLock } from "react-icons/md";
import { GiAbstract053 } from "react-icons/gi";
import GlobeControlsPanel from "@/app/components/threejs/globe-controls-panel";
import BlobPreviewCanvas from "@/app/components/threejs/blob-preview-canvas";
import { DEFAULT_BRAND_NAME } from "@/app/config/brand";

// ─── Custom-preset CRUD (localStorage) ────────────────────────────────────────

const CUSTOM_PRESETS_KEY = "theme.presets.custom";

type CustomPreset = Omit<TenantTheme, "uuid" | "tenant_id" | "created_at" | "updated_at">;

function loadCustomPresets(): CustomPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function saveCustomPresets(presets: CustomPreset[]) {
  localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
}

// ─── Section types ─────────────────────────────────────────────────────────────

type Section = "whiteLabel" | "colors" | "typography" | "layout" | "components" | "blob";

function useTr() {
  const { t } = useLocalization();
  return (key: string, fallback: string) => {
    const v = t(key);
    return v === key ? fallback : v;
  };
}

const SECTIONS_META: { key: Section; fallback: string; icon: React.ReactNode }[] = [
  { key: "whiteLabel", fallback: "White Label", icon: <MdOutlineBrandingWatermark /> },
  { key: "colors", fallback: "Color Palette", icon: <IoColorPaletteOutline /> },
  { key: "typography", fallback: "Typography", icon: <IoTextOutline /> },
  { key: "layout", fallback: "Layout & Spacing", icon: <IoGridOutline /> },
  { key: "components", fallback: "Components", icon: <IoAppsOutline /> },
  { key: "blob", fallback: "Blob / 3D", icon: <GiAbstract053 /> },
];

const SECTION_I18N_KEY: Record<Section, string> = {
  whiteLabel: "settings.theme.sections.whiteLabel",
  colors: "settings.theme.sections.colors",
  typography: "settings.theme.sections.typography",
  layout: "settings.theme.sections.layout",
  components: "settings.theme.sections.components",
  blob: "settings.theme.sections.blob",
};

// ─── SliderValueInput — editable number display, visually identical to <span> ─

function SliderValueInput({
  value,
  min,
  max,
  step,
  onChange,
  format,
  className,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  className: string;
}) {
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState("");

  const startEdit = () => {
    setRaw(String(value));
    setEditing(true);
  };
  const commit = () => {
    const n = parseFloat(raw);
    if (!isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        min={min}
        max={max}
        step={step}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        className={
          className +
          " bg-transparent border-none outline-none p-0 m-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        }
      />
    );
  }
  return (
    <span
      className={className}
      onClick={startEdit}
      title="Click to type a value"
      style={{ cursor: "text" }}
    >
      {format(value)}
    </span>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function ThemePage() {
  const { theme, updateSection, saveUserOverride, resetToTenantDefault, hasUnsavedChanges } =
    useTheme();
  const { isGuest } = useAuth();
  const tr = useTr();
  const [activeSection, setActiveSection] = useState<Section>("colors");
  // Derive the active preset from the live theme name so the highlighted preset
  // is correct on first render (not always "Default").
  const [activePresetName, setActivePresetName] = useState<string>(() => {
    const allNames = [
      ...BUILT_IN_PRESETS.map((p) => p.name),
      ...loadCustomPresets().map((p) => p.name),
    ];
    return allNames.includes(theme.name) ? theme.name : "Default";
  });
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>(loadCustomPresets);
  const [savePresetName, setSavePresetName] = useState("");
  const [showSaveInput, setShowSaveInput] = useState(false);

  function applyPreset(preset: CustomPreset) {
    // All built-in presets now carry their own white label identity.
    // Always apply the preset's white label (each preset IS a brand identity).
    updateSection("name", preset.name);
    updateSection("whiteLabel", preset.whiteLabel);
    updateSection("colors", preset.colors);
    updateSection("typography", preset.typography);
    updateSection("layout", preset.layout);
    updateSection("components", preset.components);
    updateSection("blob", preset.blob);
    setActivePresetName(preset.name);
  }

  function handleSavePreset() {
    const name = savePresetName.trim();
    if (!name) return;
    const newPreset: CustomPreset = { ...theme, name };
    const updated = [...customPresets.filter((p) => p.name !== name), newPreset];
    saveCustomPresets(updated);
    setCustomPresets(updated);
    setActivePresetName(name);
    setSavePresetName("");
    setShowSaveInput(false);
  }

  function handleDeletePreset(name: string) {
    const updated = customPresets.filter((p) => p.name !== name);
    saveCustomPresets(updated);
    setCustomPresets(updated);
    if (activePresetName === name) setActivePresetName("");
  }

  const sections = SECTIONS_META.map(({ key, fallback, icon }) => ({
    key,
    label: tr(SECTION_I18N_KEY[key], fallback),
    icon,
  }));

  return (
    <div className="relative flex flex-col w-full h-full">
      {/* Guest read-only curtain — same treatment as the Settings page: a frost
          that blurs and eats pointer events, with the banner pinned above it so
          the message stays crisp. A guest has no tenant to save a theme into. */}
      {isGuest && (
        <>
          <div aria-hidden className="absolute inset-0 z-20 bg-background/60 backdrop-blur-xl" />
          <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-center gap-2 border-b border-accent/25 bg-accent/10 px-4 py-2.5">
            <MdLock className="h-4 w-4 shrink-0 text-accent" />
            <p className="text-sm font-medium text-accent">
              {tr(
                "settings.guestReadOnly",
                "Configuration is read-only in guest mode. Sign in to make changes.",
              )}
            </p>
          </div>
        </>
      )}

      {/* The body scrolls on its own so the pinned banner above (and the frost)
          stay fixed while the sections scroll underneath them. */}
      <div
        className={`flex flex-col w-full flex-1 min-h-0 overflow-y-auto gap-4 items-start justify-start p-2 lg:p-4 ${isGuest ? "pointer-events-none select-none" : ""}`}
      >
        {/* Preset strip */}
        <div className="w-full flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 mr-1">
            <MdAutoAwesome className="text-secondary text-sm" />
            <span className="text-sm text-secondary font-medium">
              {tr("settings.theme.presets.gallery", "Presets")}
            </span>
          </div>

          {/* Built-in presets (read-only) */}
          {BUILT_IN_PRESETS.map((preset) => {
            const isActive = preset.name === activePresetName;
            return (
              <Button
                key={preset.name}
                variant="ghost"
                className={`h-7 px-3 text-xs border transition-colors ${
                  isActive
                    ? "border-highlight text-highlight bg-highlight/10"
                    : "border-foreground text-secondary hover:text-primary hover:bg-background_alt"
                }`}
                onClick={() => applyPreset(preset)}
              >
                {isActive && <IoCheckmark className="mr-1 shrink-0" />}
                {preset.name}
              </Button>
            );
          })}

          {/* Custom presets (deletable) */}
          {customPresets.map((preset) => {
            const isActive = preset.name === activePresetName;
            return (
              <div key={preset.name} className="flex items-center">
                <Button
                  variant="ghost"
                  className={`h-7 px-3 text-xs border rounded-r-none transition-colors ${
                    isActive
                      ? "border-accent text-accent bg-accent/10"
                      : "border-foreground text-secondary hover:text-primary hover:bg-background_alt"
                  }`}
                  onClick={() => applyPreset(preset)}
                >
                  {isActive && <IoCheckmark className="mr-1 shrink-0" />}
                  {preset.name}
                </Button>
                <button
                  onClick={() => handleDeletePreset(preset.name)}
                  className={`h-7 px-1.5 text-xs border border-l-0 rounded-r transition-colors ${
                    isActive
                      ? "border-accent text-accent/60 hover:text-error hover:border-error"
                      : "border-foreground text-secondary/40 hover:text-error hover:border-error"
                  }`}
                  title="Delete preset"
                >
                  ✕
                </button>
              </div>
            );
          })}

          {/* Save current as preset */}
          {showSaveInput ? (
            <div className="flex items-center gap-1">
              <input
                autoFocus
                value={savePresetName}
                onChange={(e) => setSavePresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSavePreset();
                  if (e.key === "Escape") setShowSaveInput(false);
                }}
                placeholder={tr("settings.theme.presets.saveNamePlaceholder", "Preset name…")}
                className="h-7 px-2 text-xs border border-foreground rounded-md bg-background text-primary placeholder:text-secondary focus:border-accent focus:outline-none"
              />
              <Button
                variant="ghost"
                className="h-7 px-2 text-xs border border-foreground"
                onClick={handleSavePreset}
              >
                {tr("general.save", "Save")}
              </Button>
              <Button
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => setShowSaveInput(false)}
              >
                ✕
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              className="h-7 px-3 text-xs border border-dashed border-foreground text-secondary hover:text-primary hover:border-accent/60 transition-colors"
              onClick={() => setShowSaveInput(true)}
            >
              + {tr("settings.theme.presets.saveCurrent", "Save current")}
            </Button>
          )}
        </div>

        {/* Two-column body */}
        <div className="flex flex-col lg:flex-row w-full gap-4 min-h-0 items-start justify-start">
          {/* Desktop nav sidebar */}
          <div className="hidden lg:flex flex-col justify-start w-1/4 xl:w-1/5 border-r border-foreground_alt sticky top-0 self-start p-4 gap-1">
            {sections.map(({ key, label, icon }) => (
              <Button
                key={key}
                variant="ghost"
                className={`justify-start w-full text-left ${
                  activeSection === key
                    ? "bg-background_alt text-primary"
                    : "bg-background text-secondary hover:bg-foreground_alt hover:text-primary"
                }`}
                onClick={() => setActiveSection(key)}
              >
                <span className="mr-2 shrink-0">{icon}</span>
                <span className="truncate">{label}</span>
              </Button>
            ))}

            {hasUnsavedChanges && (
              <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-foreground_alt">
                <Button onClick={saveUserOverride}>
                  {tr("settings.theme.saved", "Save Theme")}
                </Button>
                <Button variant="ghost" onClick={resetToTenantDefault}>
                  {tr("general.cancel", "Cancel")}
                </Button>
              </div>
            )}
          </div>

          {/* Mobile section picker */}
          <div className="flex lg:hidden w-full">
            <Select value={activeSection} onValueChange={(v) => setActiveSection(v as Section)}>
              <SelectTrigger className="w-full border-2 border-foreground bg-background text-primary">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {sections.map(({ key, label }) => (
                  <SelectItem
                    key={key}
                    value={key}
                    className="text-primary hover:bg-accent cursor-pointer"
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Section content */}
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="flex w-full lg:w-3/4 xl:w-4/5 flex-col gap-4 pb-8"
          >
            {activeSection === "whiteLabel" && (
              <WhiteLabelSection theme={theme} updateSection={updateSection} />
            )}
            {activeSection === "colors" && (
              <ColorsSection theme={theme} updateSection={updateSection} />
            )}
            {activeSection === "typography" && (
              <TypographySection theme={theme} updateSection={updateSection} />
            )}
            {activeSection === "layout" && (
              <LayoutSection theme={theme} updateSection={updateSection} />
            )}
            {activeSection === "components" && (
              <ComponentsSection theme={theme} updateSection={updateSection} />
            )}
            {activeSection === "blob" && <BlobSection />}
          </motion.div>
        </div>

        {/* Mobile save bar */}
        {hasUnsavedChanges && (
          <div className="flex lg:hidden gap-2 w-full">
            <Button className="flex-1" onClick={saveUserOverride}>
              {tr("settings.theme.saved", "Save Theme")}
            </Button>
            <Button variant="ghost" className="flex-1" onClick={resetToTenantDefault}>
              {tr("general.cancel", "Cancel")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Shared prop type ─────────────────────────────────────────────────────────

interface SectionProps {
  theme: TenantTheme;
  updateSection: <K extends keyof TenantTheme>(key: K, value: TenantTheme[K]) => void;
}

// ─── Toggle ───────────────────────────────────────────────────────────────────

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
        value ? "bg-highlight" : "bg-foreground/20"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-primary transition-transform ${
          value ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

// ─── White Label ─────────────────────────────────────────────────────────────

function WhiteLabelSection({ theme, updateSection }: SectionProps) {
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

// ─── Colors ───────────────────────────────────────────────────────────────────

function ColorPickerRow({
  label,
  description,
  value,
  autoValue,
  onChange,
  inputWidth,
}: {
  label: string;
  description: string;
  value: string;
  autoValue?: string;
  /** `null` clears the override and returns the token to automatic derivation. */
  onChange: (v: string | null) => void;
  inputWidth?: string;
}) {
  const isAuto = autoValue !== undefined;
  const displayColor = value || autoValue || "#000000";
  return (
    <SettingItem>
      <SettingTitle title={label} description={description} />
      <div className="flex flex-1 items-center gap-3">
        <div
          className="w-9 h-9 rounded-md border-2 border-foreground shrink-0 relative overflow-hidden cursor-pointer"
          style={{ backgroundColor: displayColor }}
        >
          <input
            type="color"
            value={displayColor}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          />
        </div>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value || (isAuto ? null : e.target.value))}
          placeholder={isAuto ? `auto (${autoValue})` : undefined}
          className={`${inputWidth ?? "w-28"} border-2 border-foreground rounded-md px-2 py-1.5 text-sm font-mono bg-background text-primary placeholder:text-secondary/60 focus:border-highlight focus:outline-none transition-colors`}
        />
        {isAuto && value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-xs text-secondary hover:text-primary transition-colors"
            title="Reset to auto"
          >
            auto
          </button>
        )}
      </div>
    </SettingItem>
  );
}

/** Collapsible advanced overrides editor (foreground, foreground_alt, background_accent, background_error) */
function AdvancedOverridesSection({
  overrides,
  onChange,
  isLight,
  tr,
}: {
  overrides: PaletteAdvancedOverrides | null | undefined;
  onChange: (ov: PaletteAdvancedOverrides | null) => void;
  isLight: boolean;
  tr: ReturnType<typeof useTr>;
}) {
  const [open, setOpen] = useState(false);

  const get = (k: keyof PaletteAdvancedOverrides): string => overrides?.[k] ?? "";
  const set = (k: keyof PaletteAdvancedOverrides) => (v: string | null) => {
    const base: PaletteAdvancedOverrides = overrides ?? {
      foreground: null,
      foregroundAlt: null,
      backgroundAccent: null,
      backgroundError: null,
    };
    const next: PaletteAdvancedOverrides = { ...base, [k]: v || null };
    const allNull = Object.values(next).every((x) => !x);
    onChange(allNull ? null : next);
  };

  // [key, title, description, auto-derived preview value]
  const fields: [keyof PaletteAdvancedOverrides, string, string, string][] = [
    [
      "foreground",
      tr("settings.theme.col.adv.foreground", "Card / Panel Background"),
      tr(
        "settings.theme.col.adv.foregroundDesc",
        `--foreground — elevated surface bg; auto: surface lightness ${isLight ? "-6%" : "+8%"}`,
      ),
      isLight ? "#e8ece9" : "#262626",
    ],
    [
      "foregroundAlt",
      tr("settings.theme.col.adv.foregroundAlt", "Input / Deep Panel Background"),
      tr(
        "settings.theme.col.adv.foregroundAltDesc",
        `--foreground_alt — deeper elevated bg (inputs); auto: surface lightness ${isLight ? "-4%" : "+10%"}`,
      ),
      isLight ? "#e0e4e1" : "#2e2e2e",
    ],
    [
      "backgroundAccent",
      tr("settings.theme.col.adv.backgroundAccent", "Accent Hover Background"),
      tr(
        "settings.theme.col.adv.backgroundAccentDesc",
        "--background_accent — tinted hover bg derived from Brand",
      ),
      isLight ? "#d4f0e0" : "#1a3a28",
    ],
    [
      "backgroundError",
      tr("settings.theme.col.adv.backgroundError", "Error Hover Background"),
      tr(
        "settings.theme.col.adv.backgroundErrorDesc",
        "--background_error — tinted hover bg derived from Destructive",
      ),
      isLight ? "#f5d5d7" : "#3a1a1c",
    ],
  ];

  const hasAny = !!overrides && Object.values(overrides).some(Boolean);

  return (
    <div className="rounded-md border border-foreground overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-secondary hover:text-primary bg-background_alt hover:bg-foreground transition-colors"
      >
        <span className="flex items-center gap-2">
          <span>{open ? "▾" : "▸"}</span>
          <span>{tr("settings.theme.col.advancedTitle", "Advanced settings")}</span>
          {hasAny && (
            <span className="bg-accent/20 text-accent rounded px-1 py-0.5 text-[10px] font-semibold leading-none">
              {tr("settings.theme.col.advancedCustom", "customised")}
            </span>
          )}
        </span>
        <span className="text-secondary/60 text-[10px]">
          {tr("settings.theme.col.advancedHint", "derived vars")}
        </span>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 space-y-1 bg-background">
          <p className="text-xs text-secondary mb-2">
            {tr(
              "settings.theme.col.advancedDesc",
              "These variables are normally computed automatically from the base palette. Override them here for fine-grained control. Leave empty to restore automatic derivation.",
            )}
          </p>
          {fields.map(([key, label, desc, autoPreview]) => (
            <ColorPickerRow
              key={key}
              label={label}
              description={desc}
              value={get(key)}
              autoValue={autoPreview}
              onChange={set(key)}
              inputWidth="w-36"
            />
          ))}
          {hasAny && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="mt-1 text-xs text-secondary hover:text-error transition-colors"
            >
              {tr("settings.theme.col.advancedReset", "Reset all to auto")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ColorsSection({ theme, updateSection }: SectionProps) {
  const colors = theme.colors;
  const tr = useTr();
  const [modeTab, setModeTab] = useState<"dark" | "light">("dark");

  const set = (k: keyof typeof colors) => (v: string | boolean | null) =>
    updateSection("colors", { ...colors, [k]: v });

  // Editing a light-palette override
  const setLight = (k: keyof PaletteTokens) => (v: string | null) => {
    const base: PaletteTokens = colors.lightPalette ?? {
      brand: colors.brand,
      brandForeground: colors.brandForeground,
      surface: colors.surface,
      surfaceMuted: colors.surfaceMuted,
      accent: colors.accent,
      accentForeground: colors.accentForeground,
      destructive: colors.destructive,
      warning: colors.warning,
      border: colors.border,
      textPrimary: colors.textPrimary,
      textSecondary: colors.textSecondary,
      advancedOverrides: colors.advancedOverrides ?? null,
    };
    updateSection("colors", { ...colors, lightPalette: { ...base, [k]: v } });
  };

  const darkTokens: [keyof typeof colors, string, string, string, string][] = [
    [
      "brand",
      "settings.theme.col.brand",
      "Brand",
      "settings.theme.col.brandDesc",
      "Primary brand color → --accent (buttons, highlights)",
    ],
    [
      "brandForeground",
      "settings.theme.col.brandForeground",
      "Brand Foreground",
      "settings.theme.col.brandForegroundDesc",
      "Text/icon color ON brand surfaces → --accent-foreground",
    ],
    [
      "accent",
      "settings.theme.col.accent",
      "Accent",
      "settings.theme.col.accentDesc",
      "Secondary highlight → --highlight",
    ],
    [
      "accentForeground",
      "settings.theme.col.accentForeground",
      "Accent Foreground",
      "settings.theme.col.accentForegroundDesc",
      "Text/icon color ON accent surfaces → --highlight-foreground",
    ],
    [
      "surface",
      "settings.theme.col.surface",
      "Surface",
      "settings.theme.col.surfaceDesc",
      "Page background → --background  (panels auto-derive --foreground from this)",
    ],
    [
      "surfaceMuted",
      "settings.theme.col.surfaceMuted",
      "Surface Muted",
      "settings.theme.col.surfaceMutedDesc",
      "Sidebar / panel background → --background_alt",
    ],
    [
      "destructive",
      "settings.theme.col.destructive",
      "Destructive",
      "settings.theme.col.destructiveDesc",
      "Error / delete actions → --error, --destructive",
    ],
    [
      "warning",
      "settings.theme.col.warning",
      "Warning",
      "settings.theme.col.warningDesc",
      "Caution / warning indicators → --warning",
    ],
    [
      "border",
      "settings.theme.col.border",
      "Border",
      "settings.theme.col.borderDesc",
      "Default border color → --border",
    ],
  ];

  const resolvedMode = colors.mode;
  const isLight = resolvedMode === "light";

  const modeLabels: Record<string, string> = {
    dark: tr("settings.theme.col.modeDark", "Dark"),
    light: tr("settings.theme.col.modeLight", "Light"),
  };

  // Resolved light palette (with dark fallbacks)
  const lp = colors.lightPalette;
  const lightTokens: [keyof PaletteTokens, string, string, string, string][] = [
    [
      "brand",
      "settings.theme.col.brand",
      "Brand",
      "settings.theme.col.light.brandDesc",
      "Primary brand color in light mode",
    ],
    [
      "brandForeground",
      "settings.theme.col.brandForeground",
      "Brand Foreground",
      "settings.theme.col.light.brandForegroundDesc",
      "Text/icon color ON brand surfaces (light mode)",
    ],
    [
      "accent",
      "settings.theme.col.accent",
      "Accent",
      "settings.theme.col.light.accentDesc",
      "Secondary highlight in light mode",
    ],
    [
      "accentForeground",
      "settings.theme.col.accentForeground",
      "Accent Foreground",
      "settings.theme.col.light.accentForegroundDesc",
      "Text/icon color ON accent surfaces (light mode)",
    ],
    [
      "surface",
      "settings.theme.col.surface",
      "Surface",
      "settings.theme.col.light.surfaceDesc",
      "Page background in light mode",
    ],
    [
      "surfaceMuted",
      "settings.theme.col.surfaceMuted",
      "Surface Muted",
      "settings.theme.col.light.surfaceMutedDesc",
      "Panel/sidebar bg in light mode",
    ],
    [
      "destructive",
      "settings.theme.col.destructive",
      "Destructive",
      "settings.theme.col.light.destructiveDesc",
      "Error/delete in light mode",
    ],
    [
      "warning",
      "settings.theme.col.warning",
      "Warning",
      "settings.theme.col.light.warningDesc",
      "Warning indicators in light mode",
    ],
    [
      "border",
      "settings.theme.col.border",
      "Border",
      "settings.theme.col.light.borderDesc",
      "Default border in light mode",
    ],
  ];

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoColorPaletteOutline />}
        className="bg-accent"
        header={tr("settings.theme.col.header", "Color Palette")}
      />
      <SettingGroup>
        {/* Color Mode select */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.col.colorMode", "Default Color Mode")}
            description={tr(
              "settings.theme.col.colorModeDesc",
              "Light or dark for users who haven't picked their own",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select value={colors.mode} onValueChange={(v) => set("mode")(v)}>
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["dark", "light"] as const).map((m) => (
                  <SelectItem
                    key={m}
                    value={m}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {modeLabels[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {/* Dark / Light palette tabs */}
        <div className="flex gap-1 border-b border-foreground_alt pb-2 mb-1">
          {(["dark", "light"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setModeTab(tab)}
              className={`px-3 py-1 text-xs rounded-md border transition-colors ${
                modeTab === tab
                  ? "border-highlight text-highlight bg-highlight/10"
                  : "border-foreground text-secondary hover:text-primary"
              }`}
            >
              {tab === "dark"
                ? tr("settings.theme.col.darkPaletteTab", "🌙 Dark Palette")
                : tr("settings.theme.col.lightPaletteTab", "☀️ Light Palette")}
            </button>
          ))}
          {modeTab === "light" && lp && (
            <button
              type="button"
              onClick={() => updateSection("colors", { ...colors, lightPalette: null })}
              className="ml-auto text-xs text-secondary hover:text-error transition-colors"
            >
              {tr("settings.theme.col.clearLightOverrides", "Clear light overrides")}
            </button>
          )}
        </div>

        {/* Dark palette */}
        {modeTab === "dark" && (
          <>
            {darkTokens.map(([key, titleKey, titleFb, descKey, descFb]) => (
              <ColorPickerRow
                key={key}
                label={tr(titleKey, titleFb)}
                description={tr(descKey, descFb)}
                value={colors[key] as string}
                onChange={set(key)}
              />
            ))}
            {/* Text color overrides */}
            {(["textPrimary", "textSecondary"] as const).map((key) => {
              const autoValue = isLight
                ? key === "textPrimary"
                  ? "#141414"
                  : "#5c5c5c"
                : key === "textPrimary"
                  ? "#f2f2f2"
                  : "#808080";
              const label = key === "textPrimary" ? "Text Primary" : "Text Secondary";
              const desc =
                key === "textPrimary"
                  ? "Main body text → --primary"
                  : "Muted/hint text → --secondary";
              return (
                <ColorPickerRow
                  key={key}
                  label={tr(`settings.theme.col.${key}`, label)}
                  description={tr(`settings.theme.col.${key}Desc`, desc)}
                  value={(colors[key] as string | null) ?? ""}
                  autoValue={autoValue}
                  onChange={set(key)}
                  inputWidth="w-36"
                />
              );
            })}
            {/* Advanced derived overrides — dark palette */}
            <AdvancedOverridesSection
              overrides={colors.advancedOverrides}
              onChange={(ov) => updateSection("colors", { ...colors, advancedOverrides: ov })}
              isLight={false}
              tr={tr}
            />
          </>
        )}

        {/* Light palette */}
        {modeTab === "light" && (
          <>
            <p className="text-xs text-secondary -mt-1 mb-1">
              {tr(
                "settings.theme.col.light.intro",
                "These colors are used when the resolved color mode is light.",
              )}{" "}
              {!lp &&
                tr(
                  "settings.theme.col.light.inheritNote",
                  "Currently inheriting from Dark Palette — edit any color below to create an independent light palette.",
                )}
            </p>
            {lightTokens.map(([key, _titleKey, titleFb, descKey, descFb]) => {
              const darkFallback = colors[key] as string;
              const lightVal = lp ? (lp[key] as string) : darkFallback;
              return (
                <ColorPickerRow
                  key={key}
                  label={tr(_titleKey, titleFb)}
                  description={
                    tr(descKey, descFb) +
                    (!lp
                      ? ` (${tr("settings.theme.col.light.inherited", "inherited from dark")})`
                      : "")
                  }
                  value={lightVal}
                  onChange={setLight(key)}
                />
              );
            })}
            {/* Light text overrides */}
            {(["textPrimary", "textSecondary"] as const).map((key) => {
              const autoVal = key === "textPrimary" ? "#141414" : "#5c5c5c";
              const label = key === "textPrimary" ? "Text Primary" : "Text Secondary";
              const desc =
                key === "textPrimary"
                  ? "Main body text (light mode)"
                  : "Muted/hint text (light mode)";
              const lightVal = lp
                ? ((lp[key] as string | null) ?? "")
                : ((colors[key] as string | null) ?? "");
              return (
                <ColorPickerRow
                  key={key}
                  label={label}
                  description={desc}
                  value={lightVal}
                  autoValue={autoVal}
                  onChange={setLight(key)}
                  inputWidth="w-36"
                />
              );
            })}
            {/* Advanced derived overrides — light palette */}
            <AdvancedOverridesSection
              overrides={lp?.advancedOverrides}
              onChange={(ov) => {
                const base: PaletteTokens = lp ?? {
                  brand: colors.brand,
                  brandForeground: colors.brandForeground,
                  surface: colors.surface,
                  surfaceMuted: colors.surfaceMuted,
                  accent: colors.accent,
                  accentForeground: colors.accentForeground,
                  destructive: colors.destructive,
                  warning: colors.warning,
                  border: colors.border,
                  textPrimary: colors.textPrimary,
                  textSecondary: colors.textSecondary,
                };
                updateSection("colors", {
                  ...colors,
                  lightPalette: { ...base, advancedOverrides: ov },
                });
              }}
              isLight={true}
              tr={tr}
            />
          </>
        )}

        {/* Blob sync toggle */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.col.blobSync", "Blob Color Sync")}
            description={tr(
              "settings.theme.col.blobSyncDesc",
              "Auto-derive blob colors from Brand & Accent",
            )}
          />
          <div className="flex flex-1 items-center">
            <Toggle
              value={colors.blobSyncFromPalette}
              onChange={(v) => {
                // Keep colors flag and blob.colorSource in sync
                set("blobSyncFromPalette")(v);
                updateSection("blob", { ...theme.blob, colorSource: v ? "palette" : "custom" });
              }}
            />
          </div>
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}

// ─── Typography ───────────────────────────────────────────────────────────────

function TypographySection({ theme, updateSection }: SectionProps) {
  const typo = theme.typography;
  const tr = useTr();
  const set = <K extends keyof typeof typo>(k: K, v: (typeof typo)[K]) =>
    updateSection("typography", { ...typo, [k]: v });

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoTextOutline />}
        className="bg-accent"
        header={tr("settings.theme.typo.header", "Typography")}
      />
      <SettingGroup>
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.fontFamily", "Font Family")}
            description={tr("settings.theme.typo.fontFamilyDesc", "Base UI typeface")}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={typo.fontFamily}
              onValueChange={(v) => set("fontFamily", v as typeof typo.fontFamily)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["system", "inter", "geist", "custom"] as const).map((f) => (
                  <SelectItem
                    key={f}
                    value={f}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {tr(`settings.theme.typo.opt.${f}`, f.charAt(0).toUpperCase() + f.slice(1))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {typo.fontFamily === "custom" && (
          <>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.customFontUrl", "Custom Font URL")}
                description={tr(
                  "settings.theme.typo.customFontUrlDesc",
                  "Google Fonts CSS URL or self-hosted stylesheet (e.g. https://fonts.googleapis.com/css2?family=Raleway)",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customFontUrl ?? ""}
                  onChange={(e) => set("customFontUrl", e.target.value || null)}
                  placeholder="https://fonts.googleapis.com/css2?family=Raleway…"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.fontFamilyName", "Font Family Name")}
                description={tr(
                  "settings.theme.typo.fontFamilyNameDesc",
                  "Exact font-family name to apply (e.g. Raleway, Roboto, My Custom Font)",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customFontFamily ?? ""}
                  onChange={(e) => set("customFontFamily", e.target.value || null)}
                  placeholder="Raleway"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
          </>
        )}

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.baseFontSize", "Base Font Size")}
            description={tr("settings.theme.typo.baseFontSizeDesc", "Scales all body text")}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={12}
              max={20}
              step={1}
              value={typo.baseFontSizePx}
              onChange={(e) => set("baseFontSizePx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.baseFontSizePx}
              min={12}
              max={20}
              step={1}
              onChange={(v) => set("baseFontSizePx", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.headingScale", "Heading Scale")}
            description={tr(
              "settings.theme.typo.headingScaleDesc",
              "Type scale ratio between heading levels",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={1.1}
              max={1.5}
              step={0.05}
              value={typo.headingScaleRatio}
              onChange={(e) => set("headingScaleRatio", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.headingScaleRatio}
              min={1.1}
              max={1.5}
              step={0.05}
              onChange={(v) => set("headingScaleRatio", v)}
              format={(v) => `${v.toFixed(2)}×`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.monoFont", "Mono Font")}
            description={tr("settings.theme.typo.monoFontDesc", "Code and data display font")}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={typo.monoFontFamily}
              onValueChange={(v) => set("monoFontFamily", v as typeof typo.monoFontFamily)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["system", "geist-mono", "fira-code", "custom"] as const).map((f) => (
                  <SelectItem
                    key={f}
                    value={f}
                    className="text-primary hover:bg-accent cursor-pointer"
                  >
                    {f === "geist-mono"
                      ? tr("settings.theme.typo.opt.geistMono", "Geist Mono")
                      : f === "fira-code"
                        ? tr("settings.theme.typo.opt.firaCode", "Fira Code")
                        : tr(
                            `settings.theme.typo.opt.${f}`,
                            f.charAt(0).toUpperCase() + f.slice(1),
                          )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {typo.monoFontFamily === "custom" && (
          <>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.monoFontUrl", "Custom Mono Font URL")}
                description={tr(
                  "settings.theme.typo.monoFontUrlDesc",
                  "Google Fonts CSS URL or self-hosted stylesheet for the monospace font",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customMonoFontUrl ?? ""}
                  onChange={(e) => set("customMonoFontUrl", e.target.value || null)}
                  placeholder="https://fonts.googleapis.com/css2?family=JetBrains+Mono…"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.monoFontName", "Mono Font Family Name")}
                description={tr(
                  "settings.theme.typo.monoFontNameDesc",
                  "Exact font-family name (e.g. JetBrains Mono)",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customMonoFontFamily ?? ""}
                  onChange={(e) => set("customMonoFontFamily", e.target.value || null)}
                  placeholder="JetBrains Mono"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
          </>
        )}
      </SettingGroup>
    </SettingCard>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

function LayoutSection({ theme, updateSection }: SectionProps) {
  const layout = theme.layout;
  const tr = useTr();
  const set = <K extends keyof typeof layout>(k: K, v: (typeof layout)[K]) =>
    updateSection("layout", { ...layout, [k]: v });

  const densityLabels: Record<string, string> = {
    compact: tr("settings.theme.lay.opt.compact", "Compact"),
    default: tr("settings.theme.lay.opt.default", "Default"),
    comfortable: tr("settings.theme.lay.opt.comfortable", "Comfortable"),
  };

  const layoutPresets: {
    value: "default" | "enviria";
    label: string;
    desc: string;
    icon: string;
  }[] = [
    {
      value: "default",
      label: tr("settings.theme.lay.opt.layoutDefault", "Classic"),
      desc: tr(
        "settings.theme.lay.opt.layoutDefaultDesc",
        "Clean minimal layout with blob backdrop",
      ),
      icon: "\u25A1",
    },
    {
      value: "enviria",
      label: tr("settings.theme.lay.opt.layoutEnviria", "Enviria"),
      desc: tr(
        "settings.theme.lay.opt.layoutEnviriaDesc",
        "Cinematic violet gradients, glass sidebar, atmospheric grid",
      ),
      icon: "\u2728",
    },
  ];

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoGridOutline />}
        className="bg-accent"
        header={tr("settings.theme.lay.header", "Layout & Spacing")}
      />
      <SettingGroup>
        {/* Layout Preset Picker */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.layoutPreset", "Layout Preset")}
            description={tr(
              "settings.theme.lay.layoutPresetDesc",
              "Overall visual layout style — applies to the shell, sidebar and backdrop",
            )}
          />
          <div className="flex flex-1 flex-col gap-2">
            <div className="flex gap-3">
              {layoutPresets.map((preset) => {
                const isActive = (layout.layoutPreset || "default") === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => set("layoutPreset", preset.value)}
                    className={`flex-1 max-w-[200px] flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 cursor-pointer ${
                      isActive
                        ? "border-highlight bg-highlight/10 text-primary"
                        : "border-foreground/30 bg-background text-secondary hover:border-foreground/60 hover:text-primary"
                    }`}
                  >
                    <span className="text-2xl">{preset.icon}</span>
                    <span className="text-sm font-medium">{preset.label}</span>
                    <span className="text-[11px] text-secondary text-center leading-tight">
                      {preset.desc}
                    </span>
                    {isActive && (
                      <span className="flex items-center gap-1 text-[10px] text-highlight font-medium">
                        <IoCheckmark className="text-xs" /> Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.borderRadius", "Border Radius")}
            description={tr(
              "settings.theme.lay.borderRadiusDesc",
              "Corner radius applied to cards and inputs",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={layout.borderRadiusBase}
              onChange={(e) => set("borderRadiusBase", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={layout.borderRadiusBase}
              min={0}
              max={16}
              step={1}
              onChange={(v) => set("borderRadiusBase", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.spacingDensity", "Spacing Density")}
            description={tr(
              "settings.theme.lay.spacingDensityDesc",
              "Padding and gap scale across the UI",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={layout.spacingDensity}
              onValueChange={(v) => set("spacingDensity", v as typeof layout.spacingDensity)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {["compact", "default", "comfortable"].map((d) => (
                  <SelectItem
                    key={d}
                    value={d}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {densityLabels[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.sidebarCollapsed", "Start Sidebar Collapsed")}
            description={tr(
              "settings.theme.lay.sidebarCollapsedDesc",
              "Sidebar starts collapsed on every page load",
            )}
          />
          <div className="flex flex-1 items-center">
            <Toggle
              value={layout.sidebarCollapsedByDefault}
              onChange={(v) => set("sidebarCollapsedByDefault", v)}
            />
          </div>
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}

// ─── Components ───────────────────────────────────────────────────────────────

function ComponentsSection({ theme, updateSection }: SectionProps) {
  const comp = theme.components;
  const tr = useTr();
  const set = <K extends keyof typeof comp>(k: K, v: (typeof comp)[K]) =>
    updateSection("components", { ...comp, [k]: v });

  const toggleItems: [keyof typeof comp, string, string, string, string][] = [
    [
      "animationsEnabled",
      "settings.theme.comp.animations",
      "Animations",
      "settings.theme.comp.animationsDesc",
      "Enable UI motion and transitions",
    ],
    [
      "reducedMotion",
      "settings.theme.comp.reduceMotion",
      "Reduce Motion",
      "settings.theme.comp.reduceMotionDesc",
      "Accessibility override — minimize movement",
    ],
    [
      "showBlobInSidebar",
      "settings.theme.comp.blobSidebar",
      "Blob in Sidebar",
      "settings.theme.comp.blobSidebarDesc",
      "3D sphere widget in the sidebar footer",
    ],
    [
      "showBlobOnLogin",
      "settings.theme.comp.blobLogin",
      "Blob on Login page",
      "settings.theme.comp.blobLoginDesc",
      "Full-screen blob backdrop on the login/landing page",
    ],
    [
      "showBlobInBackground",
      "settings.theme.comp.blobBackground",
      "App-wide Ambient Blob",
      "settings.theme.comp.blobBackgroundDesc",
      "Very subtle blob at 20% opacity layered behind every page of the app shell",
    ],
    [
      "showBlobInChat",
      "settings.theme.comp.blobChat",
      "Chat Empty-State Blob",
      "settings.theme.comp.blobChatDesc",
      "Large centred blob shown in the chat area before the first message is sent",
    ],
  ];

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoAppsOutline />}
        className="bg-accent"
        header={tr("settings.theme.comp.header", "Components")}
      />
      <SettingGroup>
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.comp.buttonRoundness", "Button Roundness")}
            description={tr(
              "settings.theme.comp.buttonRoundnessDesc",
              "Corner shape applied to all buttons",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={comp.buttonRoundness}
              onValueChange={(v) => set("buttonRoundness", v as typeof comp.buttonRoundness)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {["sharp", "rounded", "pill"].map((v) => (
                  <SelectItem
                    key={v}
                    value={v}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.comp.cardStyle", "Card Style")}
            description={tr(
              "settings.theme.comp.cardStyleDesc",
              "Visual treatment of card components",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={comp.cardStyle}
              onValueChange={(v) => set("cardStyle", v as typeof comp.cardStyle)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["flat", "elevated", "outlined"] as const).map((v) => (
                  <SelectItem
                    key={v}
                    value={v}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {tr(`settings.theme.comp.opt.${v}`, v.charAt(0).toUpperCase() + v.slice(1))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {comp.cardStyle === "elevated" && (
          <SettingItem>
            <SettingTitle
              title={tr("settings.theme.comp.cardElevation", "Elevation Intensity")}
              description={tr(
                "settings.theme.comp.cardElevationDesc",
                "Shadow depth for elevated cards — 0 is flat, 100 is dramatic",
              )}
            />
            <div className="flex flex-1 items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={comp.cardElevationIntensity ?? 50}
                onChange={(e) => set("cardElevationIntensity", Number(e.target.value))}
                className="flex-1 max-w-xs accent-highlight"
              />
              <SliderValueInput
                value={comp.cardElevationIntensity ?? 50}
                min={0}
                max={100}
                step={5}
                onChange={(v) => set("cardElevationIntensity", v)}
                format={(v) => `${v}`}
                className="text-sm text-secondary w-8 text-right"
              />
            </div>
          </SettingItem>
        )}

        {toggleItems.map(([key, titleKey, titleFb, descKey, descFb]) => (
          <SettingItem key={key}>
            <SettingTitle title={tr(titleKey, titleFb)} description={tr(descKey, descFb)} />
            <div className="flex flex-1 items-center">
              <Toggle
                value={comp[key] as boolean}
                onChange={(v) => set(key, v as (typeof comp)[typeof key])}
              />
            </div>
          </SettingItem>
        ))}
      </SettingGroup>
    </SettingCard>
  );
}

// ─── Blob section — uses useGlobeSettings + respects blobSyncFromPalette ──────

function BlobSection() {
  // Bridge already handles palette sync, dark/light switching, and color derivation
  const {
    settings: effectiveSettings,
    hasUnsavedChanges,
    updateSetting,
    saveSettings,
    cancelChanges,
    resetToDefaults,
  } = useGlobeSettingsBridge();
  const { theme } = useTheme();
  const tr = useTr();
  const { colors } = theme;
  const isSynced = colors.blobSyncFromPalette || theme.blob.colorSource === "palette";

  const handleSave = () => {
    saveSettings();
  };

  return (
    <div className="flex flex-col lg:flex-row w-full gap-4 items-start">
      {/* Mobile sticky preview */}
      <div className="block lg:hidden w-full sticky top-0 z-10 bg-background/80 backdrop-blur-sm pb-2">
        <div
          className="relative rounded-xl overflow-hidden border border-foreground_alt mx-auto"
          style={{ width: "100%", height: "min(45vw, 260px)" }}
        >
          <BlobPreviewCanvas
            settings={effectiveSettings}
            className="absolute inset-0 w-full h-full"
          />
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-background/60 to-transparent pointer-events-none" />
          <div className="absolute top-2 left-3 text-xs text-muted-foreground/60 select-none pointer-events-none">
            {tr("settings.theme.blobSection.livePreview", "Live preview · drag to rotate")}
          </div>
        </div>
      </div>

      {/* Controls column */}
      <div className="flex flex-col flex-1 min-w-0 gap-4">
        {isSynced && (
          <div className="px-3 py-2 rounded-md border border-accent/30 bg-accent/5 text-xs text-accent">
            {tr(
              "settings.theme.blobSection.paletteSyncNote",
              '🎨 Palette sync active — Body uses your surface color, Light A uses accent, Light B uses brand. Automatically switches between dark / light palette. Set "Color Source" to Custom in the controls below to override independently.',
            )}
          </div>
        )}
        <SettingCard>
          <SettingHeader
            icon={<GiAbstract053 />}
            className="bg-accent"
            header={tr("settings.theme.blobSection.header", "Blob / 3D Element")}
          />
          <div className="relative w-full [&>div]:static [&>div]:w-full [&>div]:max-h-none [&>div]:rounded-none [&>div]:p-0 [&>div]:bg-transparent [&>div]:z-auto">
            <GlobeControlsPanel
              settings={effectiveSettings}
              hasUnsavedChanges={hasUnsavedChanges}
              updateSetting={updateSetting}
              onSave={handleSave}
              onCancel={cancelChanges}
              onReset={resetToDefaults}
            />
          </div>
        </SettingCard>
      </div>

      {/* Sticky square preview */}
      <div className="hidden lg:block lg:flex-shrink-0 sticky top-4 self-start">
        <div
          className="relative rounded-xl overflow-hidden border border-foreground_alt"
          style={{ width: "min(40vh, 400px)", height: "min(40vh, 400px)" }}
        >
          <BlobPreviewCanvas
            settings={effectiveSettings}
            className="absolute inset-0 w-full h-full"
          />
          <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-card/60 to-transparent pointer-events-none" />
          <div className="absolute top-2 left-3 text-xs text-muted-foreground/60 select-none pointer-events-none">
            {tr("settings.theme.blobSection.livePreview", "Live preview · drag to rotate")}
          </div>
        </div>
      </div>
    </div>
  );
}
