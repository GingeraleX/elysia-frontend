"use client";

import ModelBadges from "../../model-badge";
import SettingCombobox, { type ComboboxOption } from "../../setting-combobox";
import { CtxSelector } from "./ctx-selector";
import { TempSlider } from "./temp-slider";
import { useLocalization } from "@/app/components/contexts/localization-context";
import type { ModelCatalogMaps } from "@/app/components/configuration/hooks/use-model-catalog";
import { defaultCtxFor, kvPerKTokenFor, maxCtxFor } from "./data/catalog";
import { BackendConfig, ModelProvider } from "@/app/types/objects";

/**
 * The flash slot: provider, model, and — offline — the temperature and
 * context window it runs with. Dimmed while big-brain is on, because that
 * mode routes every request to the brain instead.
 */
export function BaseModelCard({
  isBigBrain,
  isCloud,
  loadingModels,
  currentUserConfig,
  modelsData,
  providers,
  providerBaseKey,
  modelBaseKey,
  baseProvider,
  baseModels,
  baseModel,
  tabBaseProviderValid,
  tabBaseModelValid,
  flashTemp,
  setFlashTemp,
  flashCtx,
  setFlashCtx,
  onUpdateConfig,
  onUpdateSettings,
  setChangedConfig,
  handleLocalModelChange,
  markPending,
  catalog,
}: {
  isBigBrain: boolean;
  isCloud: boolean;
  loadingModels: boolean;
  currentUserConfig: BackendConfig | null;
  modelsData: { [key: string]: ModelProvider } | null;
  providers: string[];
  providerBaseKey: string;
  modelBaseKey: string;
  baseProvider: string;
  baseModels: ComboboxOption[];
  baseModel: string;
  tabBaseProviderValid: boolean;
  tabBaseModelValid: boolean;
  flashTemp: number;
  setFlashTemp: (v: number) => void;
  flashCtx: number;
  setFlashCtx: (v: number) => void;
  onUpdateConfig: (config: BackendConfig) => void;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
  setChangedConfig: (changed: boolean) => void;
  handleLocalModelChange: (settingsKey: string, value: string) => void;
  markPending: () => void;
  catalog: ModelCatalogMaps;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* ── Base Model ── */}
      <div
        className={`flex flex-col gap-3 ${isBigBrain ? "opacity-40 pointer-events-none select-none" : ""}`}
      >
        <div className="flex flex-col w-full">
          <p className="text-primary font-bold">{t("settings.models.baseModel")}</p>
          <p className="text-sm text-secondary">{t("settings.models.baseModelDescription")}</p>
        </div>
        <div className="flex flex-col gap-3 sm:gap-4 w-full">
          <div className="w-full">
            <p className="text-sm text-secondary mb-2">{t("settings.models.provider")}</p>
            <SettingCombobox
              value={baseProvider}
              values={providers}
              onChange={(value) => {
                if (currentUserConfig) {
                  onUpdateConfig({
                    ...currentUserConfig,
                    settings: {
                      ...currentUserConfig.settings,
                      [providerBaseKey]: value,
                      [modelBaseKey]: "",
                    },
                  });
                  setChangedConfig(true);
                }
              }}
              placeholder={
                loadingModels
                  ? t("settings.models.loadingModels")
                  : t("settings.models.selectModel")
              }
              searchPlaceholder={t("settings.models.searchModels")}
              isInvalid={!tabBaseProviderValid}
            />
          </div>
          {baseProvider && (
            <div className="w-full">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                <p className="text-sm text-secondary">{t("settings.models.model")}</p>
                <ModelBadges modelsData={modelsData} provider={baseProvider} model={baseModel} />
              </div>
              <SettingCombobox
                value={baseModel}
                values={baseModels}
                onChange={(value) => {
                  if (!isCloud) {
                    handleLocalModelChange(modelBaseKey, value);
                  } else {
                    onUpdateSettings(modelBaseKey, value);
                  }
                }}
                placeholder={
                  loadingModels
                    ? t("settings.models.loadingModels")
                    : t("settings.models.selectModel")
                }
                searchPlaceholder={t("settings.models.searchModels")}
                isInvalid={!tabBaseModelValid}
              />
            </div>
          )}
          {/* ── Flash slot tuning ── */}
          {!isCloud && baseModel && (
            <div className="flex flex-col gap-3 pl-1 pt-0.5 border-l border-foreground/15 ml-1">
              <TempSlider
                label={t("settings.models.temperature")}
                value={flashTemp}
                onChange={(v) => {
                  setFlashTemp(v);
                  onUpdateSettings("LOCAL_FLASH_TEMPERATURE", v);
                  markPending();
                }}
              />
              <CtxSelector
                label={t("settings.models.contextWindow")}
                value={flashCtx}
                maxCtx={maxCtxFor(catalog, baseModel)}
                defaultCtx={defaultCtxFor(catalog, baseModel)}
                kvPerKToken={kvPerKTokenFor(catalog, baseModel)}
                onChange={(v) => {
                  setFlashCtx(v);
                  onUpdateSettings("LOCAL_FLASH_CTX", v);
                  markPending();
                }}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
