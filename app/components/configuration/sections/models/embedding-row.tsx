"use client";

import SettingCombobox from "../../setting-combobox";
import { SettingItem, SettingTitle } from "../../setting-components";
import { useLocalization } from "@/app/components/contexts/localization-context";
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
          values={
            isCloud
              ? [
                  { value: "gemini-embedding-001", label: "Gemini Embedding 001  (3072-dim)" },
                  { value: "text-embedding-3-small", label: "OpenAI Embed 3 Small  (1536-dim)" },
                  { value: "text-embedding-3-large", label: "OpenAI Embed 3 Large  (3072-dim)" },
                ]
              : [
                  { value: "Xenova/all-MiniLM-L6-v2", label: "MiniLM-L6 v2  (Fast · 384-dim)" },
                  {
                    value: "Xenova/all-mpnet-base-v2",
                    label: "MPNet Base v2  (Best quality · 768-dim)",
                  },
                  { value: "Xenova/gte-small", label: "GTE Small  (Structured data · 384-dim)" },
                  {
                    value: "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
                    label: "Multilingual MiniLM  (96 langs · 384-dim)",
                  },
                ]
          }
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
