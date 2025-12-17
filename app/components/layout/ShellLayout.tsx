"use client";

import React, { useContext } from "react";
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

/**
 * Background shell with optional ambient Three.js blob.
 * Blob visibility is controlled by theme.components.showBlobInBackground.
 */
export function ShellLayout({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  const showBlob = theme.components.showBlobInBackground;
  const { settings: blobSettings } = useGlobeSettingsBridge();
  const { socketOnline } = useContext(SocketContext);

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
