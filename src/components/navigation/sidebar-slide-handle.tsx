"use client";

import { motion, useTransform } from "framer-motion";

import { SlideHandle } from "../ui/slide-handle";
import { useSidebar } from "../ui/sidebar";
import { useLocalization } from "@/contexts/localization-context";

/**
 * How far the panel travels when it opens, in px.
 *
 * The theme publishes the sidebar's width in pixels on the document root, so
 * the pull travels as far as the panel is wide today rather than as wide as
 * it was when this was written. The fallback is the width the stylesheet
 * assumes when the theme has not published one.
 */
function readSidebarTravel(): number {
  const published = getComputedStyle(document.documentElement)
    .getPropertyValue("--sidebar-width-px")
    .trim();
  const px = Number.parseFloat(published);
  return Number.isFinite(px) && px > 0 ? px : 256;
}

/**
 * The handle that slides the Enviria sidebar in and out.
 *
 * It rides the panel's right edge, so it moves with the panel: with the panel
 * out of the way the handle is at the viewport's edge, still in reach, and
 * dragging it back brings the panel in. It is the same handle the chat bar
 * carries, turned on its side, so the two panels are said to be operated the
 * same way.
 *
 * Dragging it takes the panel with it. The panel slides out under the
 * pointer as the pointer travels, so a reader can see what is inside before
 * deciding to open it, and a pull that reaches halfway opens the panel on its
 * own rather than asking for an endless drag.
 *
 * The classic layout has no handle. Its sidebar is fixed, and a handle that
 * moved nothing would be a control that lies.
 */
export function SidebarSlideHandle() {
  const { state, toggleSidebar, reveal, setReveal, settleReveal } = useSidebar();
  const { t } = useLocalization();
  const open = state === "expanded";

  // The handle sits on the panel's edge, which is where the panel is: the
  // closed panel is off-canvas and its edge is the viewport's, the open one
  // has its edge a panel's width in.
  const seat = useTransform(reveal, (value) => `calc(var(--sidebar-width) * ${value})`);

  return (
    <motion.div className="fixed top-1/2 z-40 -translate-y-1/2" style={{ left: seat }}>
      <SlideHandle
        orientation="horizontal"
        label={t("nav.toggleSidebar")}
        open={open}
        travel={readSidebarTravel}
        onReveal={setReveal}
        onOpenChange={(next) => {
          if (next !== open) toggleSidebar();
        }}
        onSettle={settleReveal}
      />
    </motion.div>
  );
}

export default SidebarSlideHandle;
