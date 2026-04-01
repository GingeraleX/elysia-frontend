"use client";

import SettingCombobox from "../../setting-combobox";
import { SettingItem, SettingTitle } from "../../setting-components";
import { CtxSelector } from "./ctx-selector";
import { TempSlider } from "./temp-slider";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { LOCAL_EXTRACTION_MODELS } from "./data/option-lists";
import type { ModelCatalogMaps } from "@/app/components/configuration/hooks/use-model-catalog";
import { defaultCtxFor, kvPerKTokenFor, maxCtxFor } from "./data/catalog";
import { BackendConfig } from "@/app/types/objects";

/**
 * The OCR / extraction slot, offline: empty means "same as complex", and
 * picking anything else reveals its own temperature and context window.
 */
export function LocalExtractionCard({
  isBigBrain,
  currentUserConfig,
  onUpdateSettings,
  handleLocalModelChange,
  ocrTemp,
  setOcrTemp,
  ocrCtx,
  setOcrCtx,
  markPending,
  catalog,
}: {
  isBigBrain: boolean;
  currentUserConfig: BackendConfig | null;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
  handleLocalModelChange: (settingsKey: string, value: string) => void;
  ocrTemp: number;
  setOcrTemp: (v: number) => void;
  ocrCtx: number;
  setOcrCtx: (v: number) => void;
  markPending: () => void;
  catalog: ModelCatalogMaps;
}) {
  const { t } = useLocalization();
  // The rows below only render once a model is chosen; the fallback is the
  // alias the router loads when the slot is left on "same as complex".
  const ocrAlias = currentUserConfig?.settings?.LOCAL_OCR_MODEL || "gemini-1.5-pro-vision";

  return (
    <>
      <div className={isBigBrain ? "opacity-40 pointer-events-none select-none" : ""}>
        <SettingItem>
          <SettingTitle
            title={t("settings.models.extractionModel")}
            description={
              isBigBrain
                ? t("settings.models.extractionModelBigBrain")
                : t("settings.models.extractionModelLocal")
            }
          />
          {isBigBrain && (
            <p className="text-xs text-secondary italic mt-1">
              {t("settings.models.brainModeExtractionNote")}
            </p>
          )}
          <SettingCombobox
            value={(currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) || ""}
            values={[
              { value: "", label: t("settings.models.ocrAutoSameAsComplex") },
              ...LOCAL_EXTRACTION_MODELS,
            ]}
            onChange={(value) => handleLocalModelChange("LOCAL_OCR_MODEL", value || "")}
            placeholder="Auto (Complex model)"
            searchPlaceholder="Search…"
            allowCustom={false}
          />
        </SettingItem>
        {/* OCR slot tuning */}
        {(currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) && (
          <div className="flex flex-col gap-3 pl-1 pt-2 border-l border-foreground/15 ml-1 mt-2">
            <TempSlider
              label={t("settings.models.ocrTemperature")}
              value={ocrTemp}
              onChange={(v) => {
                setOcrTemp(v);
                onUpdateSettings("LOCAL_OCR_TEMPERATURE", v);
                markPending();
              }}
            />
            <CtxSelector
              label={t("settings.models.ocrContext")}
              value={ocrCtx}
              maxCtx={maxCtxFor(catalog, ocrAlias)}
              defaultCtx={defaultCtxFor(catalog, ocrAlias)}
              kvPerKToken={kvPerKTokenFor(catalog, ocrAlias)}
              onChange={(v) => {
                setOcrCtx(v);
                onUpdateSettings("LOCAL_OCR_CTX", v);
                markPending();
              }}
            />
          </div>
        )}
      </div>
    </>
  );
}
