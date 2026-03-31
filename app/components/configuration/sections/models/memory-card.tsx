"use client";

import ModelMemoryBar, { type PlanResult, type Remediation } from "../../model-memory-bar";
import { useLocalization } from "@/app/components/contexts/localization-context";

/**
 * The GPU memory estimate: the total this box has, and the plan-stack
 * breakdown of what the selected weights would cost.
 */
export function MemoryCard({
  gpuMemGb,
  setGpuMemGb,
  onUpdateSettings,
  planResult,
  planLoading,
  planError,
  onApplyRemediation,
}: {
  gpuMemGb: number;
  setGpuMemGb: (v: number) => void;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
  planResult: PlanResult | null;
  planLoading: boolean;
  planError: string | null;
  onApplyRemediation: (remediation: Remediation) => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      <div className="flex flex-col gap-2 rounded-md border border-foreground/20 px-3 py-2.5 bg-background_alt">
        {/* GPU total input inline with chart header */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
            {t("settings.models.memoryEstimate")}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-secondary opacity-50">{t("settings.models.gpuRam")}</span>
            <input
              type="number"
              min={4}
              max={128}
              step={2}
              value={gpuMemGb}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (v > 0) {
                  setGpuMemGb(v);
                  onUpdateSettings("LOCAL_GPU_MEM_GB", v);
                }
              }}
              className="w-12 px-1.5 py-0.5 text-xs font-mono bg-background border border-foreground/30 rounded text-primary text-right focus:outline-none focus:border-secondary"
            />
            <span className="text-xs text-secondary opacity-50">GB</span>
          </div>
        </div>
        <ModelMemoryBar
          planResult={planResult}
          loading={planLoading}
          error={planError}
          onApplyRemediation={onApplyRemediation}
        />
      </div>
    </>
  );
}
