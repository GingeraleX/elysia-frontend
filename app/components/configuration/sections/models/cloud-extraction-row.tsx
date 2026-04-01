"use client";

import SettingCombobox from "../../setting-combobox";
import { SettingItem, SettingTitle } from "../../setting-components";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { CLOUD_EXTRACTION_MODELS } from "./data/option-lists";
import { BackendConfig } from "@/app/types/objects";

/**
 * The extraction slot, cloud: the provider's own routing alias, or one of
 * the models behind it.
 */
export function CloudExtractionRow({
  currentUserConfig,
  onUpdateSettings,
}: {
  currentUserConfig: BackendConfig | null;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      <SettingItem>
        <SettingTitle
          title={t("settings.models.extractionModel")}
          description={t("settings.models.extractionModelCloud")}
        />
        <SettingCombobox
          value={(currentUserConfig?.settings?.CLOUD_OCR_MODEL as string) || ""}
          values={[
            { value: "", label: t("settings.models.ocrAutoSameAsComplex") },
            ...CLOUD_EXTRACTION_MODELS,
          ]}
          onChange={(value) => onUpdateSettings("CLOUD_OCR_MODEL", value || null)}
          placeholder={t("settings.models.ocrAutoPlaceholder")}
          searchPlaceholder={t("settings.models.searchModels")}
          allowCustom={true}
        />
      </SettingItem>
    </>
  );
}
