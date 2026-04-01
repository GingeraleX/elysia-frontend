"use client";

import SettingCombobox from "../../setting-combobox";
import { SettingItem, SettingTitle } from "../../setting-components";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { CLOUD_EMBEDDING_MODELS, LOCAL_EMBEDDING_MODELS } from "./data/option-lists";
import { BackendConfig } from "@/app/types/objects";

/**
 * The embedder, which is the one model choice that differs per mode: cloud
 * offers the hosted lists, offline offers the small local encoders.
 */
export function EmbeddingRow({
  isCloud,
  currentUserConfig,
  onUpdateSettings,
}: {
  isCloud: boolean;
  currentUserConfig: BackendConfig | null;
  onUpdateSettings: (keyOrUpdates: string | Record<string, unknown>, value?: unknown) => void;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* ── Embedding Model ── */}
      <SettingItem>
        <SettingTitle
          title={t("settings.models.embeddingModel")}
          description={
            isCloud
              ? t("settings.models.embeddingModelCloud")
              : t("settings.models.embeddingModelLocal")
          }
        />
        <SettingCombobox
          value={
            isCloud
              ? (currentUserConfig?.settings?.CLOUD_EMBED_MODEL as string) || "gemini-embedding-001"
              : (currentUserConfig?.settings?.LOCAL_EMBED_MODEL as string) ||
                "Xenova/all-MiniLM-L6-v2"
          }
          values={isCloud ? CLOUD_EMBEDDING_MODELS : LOCAL_EMBEDDING_MODELS}
          onChange={(value) =>
            onUpdateSettings(isCloud ? "CLOUD_EMBED_MODEL" : "LOCAL_EMBED_MODEL", value)
          }
          placeholder="Select embedding model…"
          searchPlaceholder="Search models…"
          allowCustom={true}
        />
      </SettingItem>
    </>
  );
}
