"use client";

import SlotStatusRow from "../../slot-status-row";
import { type ModelStatusData } from "@/app/components/configuration/hooks/use-model-status";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { type StackMode } from "@/lib/api/mode-toggle";
import { FaSpinner } from "react-icons/fa";

/**
 * The running stack: one row per slot, whether this stack mode uses it, and
 * the three ways a tenant can be told the router is not answering.
 */
export function GpuStatusCard({
  scriptsConfigured,
  sshMode,
  modelStatus,
  stackMode,
  stackBooting,
  stackSwitching,
  slotApplying,
  onForceStart,
}: {
  scriptsConfigured: boolean;
  sshMode: boolean;
  modelStatus: ModelStatusData | null;
  stackMode: StackMode;
  stackBooting: boolean;
  stackSwitching: boolean;
  slotApplying: boolean;
  onForceStart: () => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      <div className="flex flex-col gap-1.5 rounded-md border border-foreground/20 px-3 py-2.5 bg-background_alt">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-secondary uppercase tracking-wider">
            {t("settings.models.gpuStackStatus")}
          </p>
          {scriptsConfigured && sshMode && (
            <span className="text-[10px] text-secondary/40 font-mono">SSH</span>
          )}
        </div>

        {/* Not configured warning */}
        {!scriptsConfigured && (
          <p className="text-xs text-warning/70 leading-relaxed">
            {t("settings.models.gpuNotConfigured")}
          </p>
        )}

        {/* Router unreachable hint (only in local mode when router probe failed) */}
        {modelStatus?.mode === "local" &&
          modelStatus.router_reachable === false &&
          scriptsConfigured && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs text-warning/70 leading-relaxed">
                {sshMode ? (
                  <>
                    {t("settings.models.stackNotRunningSsh")}{" "}
                    <code className="font-mono text-warning/70">
                      ssh -N -L 8090:localhost:8090 c01-ts
                    </code>
                  </>
                ) : (
                  <>{t("settings.models.stackNotRunningLocal")}</>
                )}
              </p>
              <button
                type="button"
                disabled={stackBooting || stackSwitching || slotApplying}
                onClick={onForceStart}
                className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border border-accent/50
                text-accent bg-accent/8 hover:bg-accent/15 transition-all
                disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                {stackBooting || stackSwitching ? (
                  <>
                    <FaSpinner className="animate-spin" size={10} /> {t("general.startingLabel")}
                  </>
                ) : (
                  <>▶ {t("general.start")}</>
                )}
              </button>
            </div>
          )}

        {/* Router unreachable — no control mechanism configured at all */}
        {modelStatus?.mode === "local" &&
          modelStatus.router_reachable === false &&
          !scriptsConfigured && (
            <p className="text-xs text-warning/60 leading-relaxed">
              {t("settings.models.routerUnreachableNoControl")}
            </p>
          )}

        {!modelStatus && (
          <p className="text-xs text-secondary/50 animate-pulse">{t("general.checkingServer")}</p>
        )}
        {modelStatus && (
          <div className="flex flex-col gap-1 mt-0.5">
            {(
              [
                { key: "router", label: t("settings.models.portRouter") },
                { key: "flash", label: t("settings.models.portFlash") },
                { key: "brain", label: t("settings.models.portBrain") },
                { key: "ocr", label: t("settings.models.portOcr") },
              ] as { key: keyof typeof modelStatus.slots; label: string }[]
            ).map(({ key, label }) => {
              const slot = modelStatus?.slots?.[key];
              if (!slot) return null;
              // Brain is not loaded in ingestion/ocr-solo modes
              const notApplicable =
                // Brain not started in ingestion, ocr-solo, or flash-only modes
                (key === "brain" &&
                  (stackMode === "ingestion" ||
                    stackMode === "ocr-solo" ||
                    stackMode === "flash")) ||
                // OCR not started in conversation, flash-only, or big_brain modes
                // In big_brain mode the brain slot absorbs all OCR aliases — no separate :8083
                (key === "ocr" &&
                  (stackMode === "conversation" ||
                    stackMode === "flash" ||
                    stackMode === "big_brain")) ||
                // Flash not started in big_brain or ocr-solo modes
                (key === "flash" && (stackMode === "big_brain" || stackMode === "ocr-solo"));
              return (
                <SlotStatusRow
                  key={key}
                  label={label}
                  ready={slot.ready}
                  model={slot.model}
                  loading={(stackBooting || stackSwitching || slotApplying) && !slot.ready}
                  notApplicable={notApplicable}
                  variant="dev"
                />
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
