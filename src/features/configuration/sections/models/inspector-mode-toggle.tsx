"use client";

import { useLocalization } from "@/contexts/localization-context";
import { type SystemMode } from "@/lib/api/mode-toggle";
import { FaServer } from "react-icons/fa";
import { MdCloudQueue } from "react-icons/md";

/**
 * Switches the inspected tenant's processing mode.
 *
 * The sidebar toggle drives the caller's own mode; an inspected tenancy has no
 * sidebar, so the OWNER switches it here. This writes the target's mode
 * (`?user_id=`) and leaves the caller's running mode and shared ModeContext
 * untouched. Presentational: the panel owns the one useTargetMode read so the
 * ACTIVE badge and this button never disagree or fetch twice.
 */
export function InspectorModeToggle({
  mode,
  switching,
  onSwitch,
}: {
  mode: SystemMode;
  switching: boolean;
  onSwitch: (to: SystemMode) => void;
}) {
  const { t } = useLocalization();
  const other: SystemMode = mode === "cloud" ? "local" : "cloud";
  const label = other === "cloud" ? t("settings.models.online") : t("settings.models.offline");

  return (
    <button
      type="button"
      onClick={() => onSwitch(other)}
      disabled={switching}
      className="flex w-fit items-center gap-2 rounded-lg border border-foreground/20 bg-background px-3 py-2 text-sm font-medium text-secondary transition-colors hover:text-primary disabled:opacity-50"
    >
      {other === "cloud" ? <MdCloudQueue size={14} /> : <FaServer size={12} />}
      {switching ? t("general.loading") : t("settings.inspector.switchMode", { mode: label })}
    </button>
  );
}
