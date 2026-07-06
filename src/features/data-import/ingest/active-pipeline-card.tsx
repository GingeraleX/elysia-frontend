"use client";

import { IoInformationCircleOutline, IoWarningOutline } from "react-icons/io5";

import { Notice } from "@/components/ui/notice";
import { PanelEyebrow } from "@/components/ui/panel";
import { type ModelStatusData } from "../../configuration/hooks/use-model-status";
import SlotStatusRow from "../../configuration/slot-status-row";
import { useLocalization } from "@/contexts/localization-context";
import { type StackMode } from "@/lib/api/mode-toggle";
import { type Settings } from "@/domain/objects";
import { LOCAL_OCR_DISPLAY } from "./data/display-names";

/**
 * The models this run will actually use, read off the settings, the stack mode
 * and the live probe — with the combination warnings that explain why a pick
 * will not extract what the tenant expects.
 *
 * `Settings` is the typed shape, so the rows read `LOCAL_COMPLEX_MODEL` directly
 * rather than casting the settings object: every key here is a real field of the
 * backend config, and a cast would only hide the day one of them is renamed.
 *
 * The read-out lives inside the destination panel, so it draws no frame of its
 * own: one panel, one border, and the warnings are the shared notice.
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
    <div className="flex flex-col gap-2">
      {/* Active model read-out — always synced to stackMode + settings + live readiness */}
      <PanelEyebrow>{t("data.ingest.activePipeline")}</PanelEyebrow>

      {/* Big Brain mode notice */}
      {isLocal && isBigBrain && (
        <Notice tone="info" icon={<IoInformationCircleOutline size={14} />}>
          {t("data.ingest.brainModeNote")}
        </Notice>
      )}

      {/* Router unreachable hint (non-big-brain) */}
      {isLocal &&
        !isBigBrain &&
        modelStatus?.mode === "local" &&
        modelStatus.router_reachable === false && (
          <Notice tone="warning" icon={<IoWarningOutline size={14} />}>
            {t("data.ingest.routerUnreachable")}
          </Notice>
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
            <Notice tone="warning" icon={<IoWarningOutline size={14} />}>
              {t("data.ingest.textFilesNotExtracted", {
                model: ocrAlias === "" ? t("data.ingest.defaultOcrModel") : `“${ocrAlias}”`,
              })}
            </Notice>
          )}
          {stackMode === "ocr-solo" && (
            <Notice tone="info" icon={<IoInformationCircleOutline size={14} />}>
              {t("data.ingest.soloOcrMode")}
            </Notice>
          )}
          {ocrNeedsBigBrain && (
            <Notice tone="warning" icon={<IoWarningOutline size={14} />}>
              {t("data.ingest.ocrRequiresBrainMode")}
            </Notice>
          )}
          {ocrIsDeepSeekOcr2 && (
            <Notice tone="info" icon={<IoInformationCircleOutline size={14} />}>
              {t("data.ingest.deepSeekOcrContextLimit")}
            </Notice>
          )}
        </>
      )}

      <p className="text-xs text-secondary/70">{t("data.ingest.settingsModelsLink")}</p>
    </div>
  );
}
