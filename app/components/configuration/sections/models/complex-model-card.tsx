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
 * The brain slot: provider, model, temperature and context window. In
 * big-brain mode the same fields are labelled as the brain model and carry
 * the banner that explains why.
 */
export function ComplexModelCard({
  isBigBrain,
  isCloud,
  loadingModels,
  currentUserConfig,
  modelsData,
  providers,
  providerCmplxKey,
  modelCmplxKey,
  complexProvider,
  complexModels,
  complexModel,
  tabComplexModelValid,
  brainTemp,
  setBrainTemp,
  brainCtx,
  setBrainCtx,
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
  providerCmplxKey: string;
  modelCmplxKey: string;
  complexProvider: string;
  complexModels: ComboboxOption[];
  complexModel: string;
  tabComplexModelValid: boolean;
  brainTemp: number;
  setBrainTemp: (v: number) => void;
  brainCtx: number;
  setBrainCtx: (v: number) => void;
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
      {/* ── Complex Model ── */}
      <div className="flex flex-col gap-3">
        {isBigBrain && (
          <div className="flex items-start gap-2 text-xs text-alt_color_a rounded-md border border-alt_color_a/40 bg-alt_color_a/10 px-3 py-2">
            <span className="mt-0.5 shrink-0">🧠</span>
            <span>
              <strong>{t("settings.models.brainModeActive")}</strong> —{" "}
              {t("settings.models.brainModeDescription")}
            </span>
          </div>
        )}
        <div className="flex flex-col w-full">
          <p className="text-primary font-bold">
            {isBigBrain ? t("settings.models.brainModel") : t("settings.models.complexModel")}
          </p>
          <p className="text-sm text-secondary">
            {isBigBrain
              ? t("settings.models.brainModelDescription")
              : t("settings.models.complexModelDescription")}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:gap-4 w-full">
          <div className="w-full">
            <p className="text-sm text-secondary mb-2">{t("settings.models.provider")}</p>
            <SettingCombobox
              value={complexProvider}
              values={providers}
              onChange={(value) => {
                if (currentUserConfig) {
                  onUpdateConfig({
                    ...currentUserConfig,
                    settings: {
                      ...currentUserConfig.settings,
                      [providerCmplxKey]: value,
                      [modelCmplxKey]: "",
                    },
                  });
                  setChangedConfig(true);
                }
              }}
              placeholder={
                loadingModels
                  ? t("settings.models.loadingProviders")
                  : t("settings.models.selectProvider")
              }
              searchPlaceholder={t("settings.models.searchProviders")}
            />
          </div>
          {complexProvider && (
            <div className="w-full">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                <p className="text-sm text-secondary">{t("settings.models.model")}</p>
                <ModelBadges
                  modelsData={modelsData}
                  provider={complexProvider}
                  model={complexModel}
                />
              </div>
              <SettingCombobox
                value={complexModel}
                values={complexModels}
                onChange={(value) => {
                  if (!isCloud) {
                    handleLocalModelChange(modelCmplxKey, value);
                  } else {
                    onUpdateSettings(modelCmplxKey, value);
                  }
                }}
                placeholder={
                  loadingModels
                    ? t("settings.models.loadingModels")
                    : t("settings.models.selectModel")
                }
                searchPlaceholder={t("settings.models.searchModels")}
                isInvalid={!tabComplexModelValid}
              />
            </div>
          )}
          {/* ── Brain slot tuning ── */}
          {!isCloud && complexModel && (
            <div className="flex flex-col gap-3 pl-1 pt-0.5 border-l border-foreground/15 ml-1">
              <TempSlider
                label={t("settings.models.temperature")}
                value={brainTemp}
                onChange={(v) => {
                  setBrainTemp(v);
                  onUpdateSettings("LOCAL_BRAIN_TEMPERATURE", v);
                  markPending();
                }}
              />
              <CtxSelector
                label={t("settings.models.contextWindow")}
                value={brainCtx}
                maxCtx={maxCtxFor(catalog, complexModel)}
                defaultCtx={defaultCtxFor(catalog, complexModel)}
                kvPerKToken={kvPerKTokenFor(catalog, complexModel)}
                onChange={(v) => {
                  setBrainCtx(v);
                  onUpdateSettings("LOCAL_BRAIN_CTX", v);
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
