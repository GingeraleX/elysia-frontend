"use client";

import StackModeSlider from "../../stack-mode-slider";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { type ModelOverrides } from "@/lib/api/mode-toggle";

/**
 * The stack-mode slider and the model-file warnings the last switch left
 * behind (an OCR weight that is not on the box, say).
 */
export function StackModeCard({
  stackOverrides,
  modelWarnings,
}: {
  stackOverrides: ModelOverrides | undefined;
  modelWarnings: string[];
}) {
  const { t } = useLocalization();

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
          {t("settings.models.stackMode")}
        </span>
        <StackModeSlider overrides={stackOverrides} />
        {/* Model file warnings from the last stack switch (e.g. OCR model not downloaded) */}
        {modelWarnings.length > 0 && (
          <div className="flex flex-col gap-1 mt-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-2">
            <p className="text-xs font-semibold text-warning">
              {t("settings.models.modelFileWarnings")}
            </p>
            {modelWarnings.map((w, i) => (
              <p key={i} className="text-xs text-warning/80 font-mono break-all">
                {w}
              </p>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
