"use client";

import { RERANK_MODEL_KEYS } from "@enviria/contracts";
import SettingCombobox from "../../setting-combobox";
import { SettingItem, SettingTitle } from "../../setting-components";
import { useLocalization } from "@/contexts/localization-context";
import { CLOUD_RERANK_MODELS, LOCAL_RERANK_MODELS } from "./data/option-lists";
import { BackendConfig } from "@/domain/objects";

/**
 * The re-ranker: the model that reads the retrieved records against the
 * question and puts the ones that answer it first.
 *
 * It is the tenant's choice per stack, exactly like the embedder: the cloud
 * stack asks a hosted API, the local stack runs a cross-encoder on the box.
 * The first entry means "off" — re-ranking costs one extra call per collection
 * per turn, so it is opt-in — and it is translated, like the OCR slot's.
 */
export function RerankerRow({
  isCloud,
  currentUserConfig,
  onUpdateSettings,
}: {
  isCloud: boolean;
  currentUserConfig: BackendConfig | null;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
}) {
  const { t } = useLocalization();
  // The key this stack writes, named by the contract: the picker and the
  // backend resolve the re-ranker from the same two names, and spelling them
  // here instead would let the two drift apart.
  const key = isCloud ? RERANK_MODEL_KEYS.cloud : RERANK_MODEL_KEYS.local;
  const current = currentUserConfig?.settings?.[key] ?? "";

  return (
    <SettingItem>
      <SettingTitle
        title={t("settings.models.rerankerModel")}
        description={
          isCloud
            ? t("settings.models.rerankerModelCloud")
            : t("settings.models.rerankerModelLocal")
        }
      />
      <SettingCombobox
        value={current}
        values={[
          { value: "", label: t("settings.models.rerankerDisabled") },
          ...(isCloud ? CLOUD_RERANK_MODELS : LOCAL_RERANK_MODELS),
        ]}
        onChange={(value) => onUpdateSettings(key, value || null)}
        placeholder={t("settings.models.rerankerPlaceholder")}
        searchPlaceholder={t("settings.models.searchModels")}
        allowCustom={true}
      />
    </SettingItem>
  );
}
