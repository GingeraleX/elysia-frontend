"use client";

import { type ModelStatusData } from "../../configuration/hooks/use-model-status";
import SlotStatusRow from "../../configuration/slot-status-row";
import { useLocalization } from "../../contexts/localization-context";
import { type StackMode } from "@/lib/api/mode-toggle";
import { type Settings } from "@/app/types/objects";
import { LOCAL_OCR_DISPLAY } from "./data/display-names";

/**
 * The models this run will actually use, read off the settings, the stack mode
 * and the live probe — with the combination warnings that explain why a pick
 * will not extract what the tenant expects.
 *
 * `Settings` is the typed shape, so the rows read `LOCAL_COMPLEX_MODEL` directly
 * rather than casting the settings object: every key here is a real field of the
 * backend config, and a cast would only hide the day one of them is renamed.
 */
export function ActivePipelineCard({
  isLocal,
  isBigBrain,
  modelStatus,
  stackMode,
  stackBooting,
  slotApplying,
  settings,
  ocrModel,
  embedModel,
  ocrAlias,
  ocrNeedsBigBrain,
  ocrUsesBrainForText,
  ocrIsDeepSeekOcr2,
  isIngestionMode,
}: {
  isLocal: boolean;
  isBigBrain: boolean;
  modelStatus: ModelStatusData | null;
  stackMode: StackMode;
  stackBooting: boolean;
  slotApplying: boolean;
  settings: Partial<Settings> | undefined;
  ocrModel: string;
  embedModel: string;
  ocrAlias: string;
  ocrNeedsBigBrain: boolean;
  ocrUsesBrainForText: boolean;
  ocrIsDeepSeekOcr2: boolean;
  isIngestionMode: boolean;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* Active model read-out — always synced to stackMode + settings + live readiness */}
      <div className="flex flex-col gap-1 border border-foreground rounded px-3 py-2.5">
        <p className="text-xs font-semibold text-secondary uppercase tracking-wider mb-0.5">
          {t("data.ingest.activePipeline")}
        </p>

        {/* Big Brain mode notice */}
        {isLocal && isBigBrain && (
          <p className="text-[11px] text-purple-400/80 mb-1 leading-snug">
            {t("data.ingest.brainModeNote")}
          </p>
        )}

        {/* Router unreachable hint (non-big-brain) */}
        {isLocal &&
          !isBigBrain &&
          modelStatus?.mode === "local" &&
          modelStatus.router_reachable === false && (
            <p className="text-[11px] text-amber-500/60 mb-1 leading-snug">
              {t("data.ingest.routerUnreachable")}
            </p>
          )}

        {/* Extraction row */}
        {isBigBrain ? (
          <SlotStatusRow
            variant="user"
            label={t("settings.models.slotRoleExtraction")}
            ready={modelStatus?.slots?.brain?.ready ?? false}
            model={ocrModel}
            loading={isLocal && (stackBooting || slotApplying) && !modelStatus?.slots?.brain?.ready}
          />
        ) : isLocal && (stackMode === "conversation" || stackMode === "flash") ? (
          <SlotStatusRow
            variant="user"
            label={t("settings.models.slotRoleExtraction")}
            ready={modelStatus?.slots?.brain?.ready ?? false}
            model={(() => {
              const raw = settings?.LOCAL_COMPLEX_MODEL || "gemini-1.5-flash";
              return (LOCAL_OCR_DISPLAY[raw] ?? raw) + " " + t("settings.models.suffixComplex");
            })()}
            loading={isLocal && (stackBooting || slotApplying) && !modelStatus?.slots?.brain?.ready}
          />
        ) : (
          <SlotStatusRow
            variant="user"
            label={t("settings.models.slotRoleExtraction")}
            ready={!isLocal || (modelStatus?.slots?.ocr?.ready ?? false)}
            model={ocrModel}
            loading={isLocal && (stackBooting || slotApplying) && !modelStatus?.slots?.ocr?.ready}
          />
        )}

        {/* Embedding row */}
        <SlotStatusRow
          variant="user"
          label={t("settings.models.slotRoleEmbedding")}
          ready={true}
          model={embedModel}
        />

        {/* Processing row */}
        {isLocal && (
          <SlotStatusRow
            variant="user"
            label={t("settings.models.slotRoleProcessing")}
            ready={modelStatus?.slots?.flash?.ready ?? false}
            model={
              modelStatus?.slots?.flash?.ready
                ? (modelStatus.slots.flash?.model ??
                  LOCAL_OCR_DISPLAY[settings?.LOCAL_BASE_MODEL || "gemini-1.5-flash"] ??
                  "Qwen3.5 4B")
                : (LOCAL_OCR_DISPLAY[settings?.LOCAL_BASE_MODEL || "gemini-1.5-flash"] ??
                  "Qwen3.5 4B")
            }
            loading={(stackBooting || slotApplying) && !modelStatus?.slots?.flash?.ready}
            notApplicable={stackMode === "ocr-solo" || stackMode === "big_brain"}
          />
        )}

        {/* Combo warnings */}
        {isLocal && !isBigBrain && (
          <>
            {isIngestionMode && ocrUsesBrainForText && (
              <p className="text-[11px] text-amber-400/80 mt-1.5 leading-snug">
                ⚠️ <strong>Text files</strong> (.txt, .csv, .md) won&apos;t extract in Ingest mode
                {ocrAlias === "" ? " with the default OCR model" : ` with "${ocrAlias}"`}. Switch to{" "}
                <strong>Chat mode</strong> for text-only documents, or pick a vision OCR model (e.g.
                VL-8B).
              </p>
            )}
            {stackMode === "ocr-solo" && (
              <p className="text-[11px] text-green-400/70 mt-1.5 leading-snug">
                📡 <strong>Solo OCR mode</strong> — only the vision model is running (~18 GB). Flash
                is not loaded. Text formatting and post-processing are handled by the OCR model
                directly.
              </p>
            )}
            {ocrNeedsBigBrain && (
              <p className="text-[11px] text-purple-400/80 mt-1.5 leading-snug">
                🧠 Your OCR model requires <strong>Brain mode</strong>
                (32B model needs the full VRAM). Click the <strong>Brain</strong> button in the
                slider above, or choose a smaller OCR model.
              </p>
            )}
            {ocrIsDeepSeekOcr2 && (
              <p className="text-[11px] text-blue-400/60 mt-1.5 leading-snug">
                📄 <strong>DeepSeek OCR 2</strong> is optimised for scanned documents but has an 8k
                context limit — very long pages may be cut off.
              </p>
            )}
          </>
        )}

        <p className="text-xs text-secondary opacity-40 mt-1">
          {t("data.ingest.settingsModelsLink")}
        </p>
      </div>
    </>
  );
}
