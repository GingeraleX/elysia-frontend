"use client";

import React, { Suspense } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "@/features/theme/theme-context";
import { useGlobeSettingsBridge } from "@/features/theme/hooks/use-globe-settings-bridge";

const BlobPreviewCanvas = dynamic(() => import("../../features/threejs/blob-preview-canvas"), {
  ssr: false,
  loading: () => null,
});

const ThreejsBackground = dynamic(
  () => import("./threejs-background").then((mod) => ({ default: mod.ThreejsBackground })),
  { ssr: false, loading: () => null },
);

/**
 * Background shell — adapts to the active layout preset.
 * - "default": ambient Three.js blob backdrop
 * - "enviria": cinematic violet gradients + grid + ThreejsBackground
 */
export function ShellLayout({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";
  const showBlob = theme.components.showBlobInBackground;
  const { settings: blobSettings } = useGlobeSettingsBridge();

  // One root, two fixed slots. The backdrop lives in slot 0 and the content in
  // slot 1 no matter which preset is active: returning two different sibling
  // arrays put the content wrapper at a different child index per preset, and
  // React reconciles by index — so switching preset (or toggling the blob)
  // remounted the entire page tree and reset editor state like the open section.
  return (
    <div className="relative w-full h-screen overflow-hidden bg-background">
      {/* Backdrop slot — swaps inside itself, never moves the content wrapper. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
        {isEnviria ? (
          <>
            {/* Enviria atmospheric backdrop */}
            <div
              className="absolute inset-0"
              style={{
                background: [
                  "radial-gradient(900px 700px at 95% 110%, hsl(268 65% 28% / 0.18), transparent 65%)",
                  "radial-gradient(900px 700px at 50% 0%, hsl(240 50% 18% / 0.18), transparent 70%)",
                ].join(", "),
              }}
            />

            {/* Enviria soft grid */}
            <div
              className="absolute inset-0 opacity-[0.045]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, hsl(250 25% 96% / 0.7) 1px, transparent 1px), linear-gradient(to bottom, hsl(250 25% 96% / 0.7) 1px, transparent 1px)",
                backgroundSize: "64px 64px",
                maskImage:
                  "radial-gradient(ellipse 70% 60% at 50% 30%, black 40%, transparent 80%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse 70% 60% at 50% 30%, black 40%, transparent 80%)",
              }}
            />

            {/* Ambient background blob — controlled by theme toggle */}
            {showBlob && (
              <Suspense fallback={null}>
                <div className="absolute inset-0 opacity-60">
                  <ThreejsBackground />
                </div>
              </Suspense>
            )}
          </>
        ) : (
          showBlob && (
            <div className="absolute inset-0 opacity-20">
              <BlobPreviewCanvas settings={blobSettings} className="w-full h-full" />
            </div>
          )
        )}
      </div>

      {/* Main Content - Foreground */}
      <div className="relative z-10 w-full h-full">{children}</div>
    </div>
  );
}
