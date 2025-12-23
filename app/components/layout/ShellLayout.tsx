"use client";

import React, { Suspense, useContext } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "@/app/components/theme/ThemeContext";
import { useGlobeSettingsBridge } from "@/app/components/theme/hooks/useGlobeSettingsBridge";
import { SocketContext } from "@/app/components/contexts/SocketContext";
import { FaCircle } from "react-icons/fa6";
import packageJson from "../../../package.json";

const BlobPreviewCanvas = dynamic(
  () => import("../threejs/BlobPreviewCanvas"),
  { ssr: false, loading: () => null }
);

const ThreejsBackground = dynamic(
  () => import("./ThreejsBackground").then((mod) => ({ default: mod.ThreejsBackground })),
  { ssr: false, loading: () => null }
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
  const { socketOnline } = useContext(SocketContext);

  if (isEnviria) {
    return (
      <div className="relative w-full h-screen overflow-hidden bg-background">
        {/* Enviria atmospheric backdrop */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: [
              "radial-gradient(900px 700px at 95% 110%, hsl(268 65% 28% / 0.18), transparent 65%)",
              "radial-gradient(900px 700px at 50% 0%, hsl(240 50% 18% / 0.18), transparent 70%)",
            ].join(", "),
          }}
        />

        {/* Enviria soft grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 opacity-[0.045]"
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
            <div className="absolute inset-0 z-0 opacity-60 pointer-events-none">
              <ThreejsBackground />
            </div>
          </Suspense>
        )}

        {/* Main Content - Foreground */}
        <div className="relative z-10 w-full h-full">
          {children}
        </div>

        {/* Status dot + version — fixed bottom-right */}
        <div className="fixed bottom-3 right-4 z-50 flex items-center gap-1.5 pointer-events-none select-none">
          {socketOnline ? (
            <FaCircle className="text-xs pulsing_color" />
          ) : (
            <FaCircle className="text-xs pulsing" />
          )}
          <span className="text-xs text-muted-foreground opacity-60">v{packageJson.version}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-background">
      {/* Ambient background blob — optional */}
      {showBlob && (
        <div className="absolute inset-0 z-0 opacity-20 pointer-events-none">
          <BlobPreviewCanvas settings={blobSettings} className="w-full h-full" />
        </div>
      )}

      {/* Main Content - Foreground */}
      <div className="relative z-10 w-full h-full">
        {children}
      </div>

      {/* Status dot + version — fixed bottom-right */}
      <div className="fixed bottom-3 right-4 z-50 flex items-center gap-1.5 pointer-events-none select-none">
        {socketOnline ? (
          <FaCircle className="text-xs pulsing_color" />
        ) : (
          <FaCircle className="text-xs pulsing" />
        )}
        <span className="text-xs text-muted-foreground opacity-60">v{packageJson.version}</span>
      </div>
    </div>
  );
}
