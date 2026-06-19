"use client";

import React from "react";
import { useTheme } from "@/features/theme/theme-context";

/**
 * The blob the chat area paints behind its content.
 *
 * The theme's "Chat Empty-State Blob" switch owns it. It used to own nothing:
 * the switch was written, saved and persisted like every other component
 * setting, and the chat mounted the sphere unconditionally — so turning it off
 * left the blob exactly where it was. The switch decides here, for every blob
 * the chat area paints, so the editor and the screen finally agree.
 *
 * The scene itself is the caller's child rather than an import of this module's
 * own: the three.js scene is heavy, and it must not even be loaded while the
 * switch is off.
 */
export interface ChatBlobBackdropProps {
  /** Classes for the full-bleed layer: fade-in, stacking order, pointer events. */
  layerClassName?: string;
  /** Classes for the box the sphere is fitted into. */
  sphereClassName?: string;
  /** The scene. Mounted only while the theme's chat-blob switch is on. */
  children: React.ReactNode;
}

export function ChatBlobBackdrop({
  layerClassName,
  sphereClassName,
  children,
}: ChatBlobBackdropProps) {
  const { theme } = useTheme();
  if (!theme.components.showBlobInChat) return null;
  return (
    <div className={layerClassName} data-testid="chat-blob-backdrop">
      <div className={sphereClassName}>{children}</div>
    </div>
  );
}
