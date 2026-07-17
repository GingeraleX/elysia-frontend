"use client";

import { SlideHandle } from "../ui/slide-handle";
import { useSidebar } from "../ui/sidebar";
import { useLocalization } from "@/contexts/localization-context";

/**
 * The handle that slides the Enviria sidebar in and out.
 *
 * It rides the panel's right edge, so it moves with the panel: with the panel
 * out of the way the handle is at the viewport's edge, still in reach, and
 * dragging it back brings the panel in. It is the same handle the chat bar
 * carries, turned on its side, so the two panels are said to be operated the
 * same way.
 *
 * The classic layout has no handle. Its sidebar is fixed, and a handle that
 * moved nothing would be a control that lies.
 */
export function SidebarSlideHandle() {
  const { state, toggleSidebar } = useSidebar();
  const { t } = useLocalization();
  const open = state === "expanded";

  return (
    <div
      className="fixed top-1/2 z-40 -translate-y-1/2 transition-[left] ease-linear"
      style={{
        left: open ? "var(--sidebar-width)" : "0px",
        // The panel's own slide is 200ms; the handle has to travel with it.
        transitionDuration: "200ms",
      }}
    >
      <SlideHandle
        orientation="horizontal"
        label={t("nav.toggleSidebar")}
        open={open}
        onOpenChange={(next) => {
          if (next !== open) toggleSidebar();
        }}
      />
    </div>
  );
}

export default SidebarSlideHandle;
