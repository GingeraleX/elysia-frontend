"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/app/components/contexts/auth-context";
import { useTheme } from "@/app/components/theme/theme-context";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MdLock } from "react-icons/md";
import { PresetStrip } from "@/app/components/theme/page/controls/preset-strip";
import { BlobSection } from "@/app/components/theme/page/sections/blob";
import { ColorsSection } from "@/app/components/theme/page/sections/colors";
import { ComponentsSection } from "@/app/components/theme/page/sections/components";
import { LayoutSection } from "@/app/components/theme/page/sections/layout";
import { TypographySection } from "@/app/components/theme/page/sections/typography";
import { WhiteLabelSection } from "@/app/components/theme/page/sections/white-label";
import type { CustomPreset } from "@/app/components/theme/page/presets";
import {
  SECTION_I18N_KEY,
  SECTIONS_META,
  type Section,
} from "@/app/components/theme/page/sections-meta";
import { useTr } from "@/app/components/theme/page/use-tr";

/**
 * The theme editor: a preset gallery, a section switcher, and one section at a
 * time.
 *
 * This file is the composition only — which section is open, what applying a
 * preset means, and the transition between sections. Everything the sections
 * edit lives in their own module under components/theme/page/sections, so a
 * palette change never opens the typography editor's file.
 */
export default function ThemePage() {
  const { theme, updateSection, saveUserOverride, resetToTenantDefault, hasUnsavedChanges } =
    useTheme();
  const { isGuest } = useAuth();
  const tr = useTr();
  const [activeSection, setActiveSection] = useState<Section>("colors");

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
        <PresetStrip theme={theme} onApply={applyPreset} />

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
