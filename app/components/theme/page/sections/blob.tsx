"use client";

import { GiAbstract053 } from "react-icons/gi";
import { useGlobeSettingsBridge } from "@/app/components/theme/hooks/use-globe-settings-bridge";
import { useTheme } from "@/app/components/theme/theme-context";
import { SettingCard, SettingHeader } from "@/app/components/configuration/setting-components";
import GlobeControlsPanel from "@/app/components/threejs/globe-controls-panel";
import BlobPreviewCanvas from "@/app/components/threejs/blob-preview-canvas";
import { useTr } from "../use-tr";

// ─── Blob section — uses useGlobeSettings + respects blobSyncFromPalette ──────

export function BlobSection() {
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
