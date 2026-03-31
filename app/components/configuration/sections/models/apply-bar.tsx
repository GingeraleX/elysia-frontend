"use client";

import { type PlanResult } from "../../model-memory-bar";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { FaSpinner } from "react-icons/fa";

/**
 * One button, four states: blocked by the VRAM plan, applying, pending, or a
 * restart that would change nothing.
 */
export function ApplyBar({
  pendingChanges,
  scriptsConfigured,
  planResult,
  stackBooting,
  stackSwitching,
  slotApplying,
  onApply,
}: {
  pendingChanges: boolean;
  scriptsConfigured: boolean;
  planResult: PlanResult | null;
  stackBooting: boolean;
  stackSwitching: boolean;
  slotApplying: boolean;
  onApply: () => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      <button
        type="button"
        disabled={
          stackBooting ||
          stackSwitching ||
          slotApplying ||
          (planResult !== null && !planResult.fits)
        }
        onClick={onApply}
        title={
          planResult !== null && !planResult.fits
            ? t("settings.models.stackExceedsVram")
            : !scriptsConfigured
              ? t("settings.models.noScriptsConfiguredHint")
              : undefined
        }
        className={[
          "w-full py-2 text-sm font-semibold rounded-md border transition-all flex items-center justify-center gap-2",
          planResult !== null && !planResult.fits
            ? "border-error/50 text-error/80 bg-error/5 cursor-not-allowed"
            : pendingChanges && !stackBooting && !stackSwitching && !slotApplying
              ? scriptsConfigured
                ? "border-accent/60 text-accent bg-accent/8 hover:bg-accent/12"
                : "border-warning/50 text-warning/80 bg-warning/5 hover:bg-warning/10"
              : "border-foreground/30 text-secondary hover:text-primary hover:border-foreground/50",
          stackBooting || stackSwitching || slotApplying ? "opacity-50 cursor-not-allowed" : "",
        ].join(" ")}
      >
        {stackBooting || slotApplying ? (
          <>
            <FaSpinner className="animate-spin" size={12} /> {t("general.applyingLabel")}
          </>
        ) : pendingChanges && !scriptsConfigured ? (
          t("settings.models.saveSettings")
        ) : pendingChanges ? (
          t("settings.models.applyToStack")
        ) : (
          t("settings.models.restartSettings")
        )}
      </button>
    </>
  );
}
