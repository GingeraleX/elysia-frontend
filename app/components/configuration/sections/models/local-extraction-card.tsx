"use client";

import SettingCombobox from "../../setting-combobox";
import { SettingItem, SettingTitle } from "../../setting-components";
import { CtxSelector } from "./ctx-selector";
import { TempSlider } from "./temp-slider";
import { useLocalization } from "@/app/components/contexts/localization-context";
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
  maxCtxFor,
  defaultCtxFor,
  kvPerKTokenFor,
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
  maxCtxFor: (alias: string) => number;
  defaultCtxFor: (alias: string) => number;
  kvPerKTokenFor: (alias: string) => number | undefined;
}) {
  const { t } = useLocalization();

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
              // ── With full stack (Flash + Brain + OCR, ~14 GB total) ───────
              {
                value: "gemini-1.5-pro-vision",
                label: "★ Qwen3-VL-8B Thinking  (OCR · vision · 32k ctx)",
              },
              { value: "gemini-vl-8b", label: "Qwen3-VL-8B Instruct  (~5.5 GB · with stack)" },
              {
                value: "gemini-vl-4b-think",
                label: "Qwen3-VL-4B Thinking  (~3.5 GB · with stack)",
              },
              { value: "gemini-vl-4b", label: "Qwen3-VL-4B Instruct  (~3.5 GB · with stack)" },
              {
                value: "gemini-vl-2b-think",
                label: "Qwen3-VL-2B Thinking  (~2.2 GB · with stack)",
              },
              { value: "gemini-vl-2b", label: "Qwen3-VL-2B Instruct  (~2.2 GB · with stack)" },
              // ── Gemma 4 multimodal (port :8084) ──────────────────────────
              { value: "gemma-4-e2b", label: "Gemma 4 E2B  (~4 GB · 128k ctx · vision)" },
              { value: "gemma-4-e4b", label: "Gemma 4 E4B  (~6 GB · 128k ctx · vision)" },
              // ── Heavy (needs most VRAM) ──────────────────────────────────
              { value: "gemini-vl-30b", label: "Qwen3-VL-30B-A3B Thinking  (~18 GB)" },
              { value: "gemma-4-26b", label: "Gemma 4 26B MoE  (~18 GB · 256k ctx · vision)" },
              { value: "gemma-4-31b", label: "Gemma 4 31B  (~20 GB · 256k ctx · vision)" },
              // gemini-vl-32b removed — use Big Brain mode instead (stack mode slider)
              // ── Text-only (no vision, no mmproj) ─────────────────────────
              { value: "gemini-2.5-pro", label: "Qwen3.5 9B  (Thinking · text only)" },
              { value: "gemini-1.5-pro", label: "DeepSeek R1 14B  (Expert · text only)" },
              { value: "gemini-1.5-flash", label: "Qwen3.5 4B  (Balanced · text only)" },
              { value: "gemini-1.5-flash-8b", label: "Qwen3.5 2B  (Fast · text only)" },
              {
                value: "gemini-2.5-flash-lite",
                label: "Qwen3.5 0.8B  (Ultra-fast · text only)",
              },
              // ── Dedicated OCR ─────────────────────────────────────────────
              {
                value: "gemini-ocr-2",
                label: "DeepSeek OCR 2  (Document OCR · manual GGUF load)",
              },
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
              maxCtx={maxCtxFor(
                (currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision",
              )}
              defaultCtx={defaultCtxFor(
                (currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision",
              )}
              kvPerKToken={kvPerKTokenFor(
                (currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision",
              )}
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
