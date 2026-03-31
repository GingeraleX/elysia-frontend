import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { TbManualGearboxFilled } from "react-icons/tb";
import { FaRobot } from "react-icons/fa";
import { SettingCard, SettingHeader, SettingGroup } from "../setting-components";
import WarningCard from "../warning-card";
import { type ComboboxOption } from "../setting-combobox";
import { BackendConfig, ModelProvider } from "@/app/types/objects";
import { SystemMode, ModelOverrides } from "@/lib/api/mode-toggle";
import { useMode } from "@/app/components/contexts/mode-context";
import { useStackMode } from "@/app/components/contexts/stack-mode-context";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { useModelStatus } from "@/app/components/configuration/hooks/use-model-status";
import { useModelCatalog } from "@/app/components/configuration/hooks/use-model-catalog";
import { useDownloadedModels } from "@/app/components/configuration/hooks/use-downloaded-models";
import { AuthContext } from "@/app/components/contexts/auth-context";
import { type PlanResult, type Remediation } from "../model-memory-bar";
import { api } from "@/lib/eden";
import { isRecord } from "@/lib/queries/eden";
import { ApiBaseRow } from "./models/api-base-row";
import { ApplyBar } from "./models/apply-bar";
import { BaseModelCard } from "./models/base-model-card";
import { Callouts } from "./models/callouts";
import { CloudExtractionRow } from "./models/cloud-extraction-row";
import { ComplexModelCard } from "./models/complex-model-card";
import { EmbeddingRow } from "./models/embedding-row";
import { GpuStatusCard } from "./models/gpu-status-card";
import { LocalExtractionCard } from "./models/local-extraction-card";
import { MemoryCard } from "./models/memory-card";
import { ModeTabs } from "./models/mode-tabs";
import { StackModeCard } from "./models/stack-mode-card";

// ── Default temp/ctx tables — previously from ModelMemoryBar, now local ──────
// These provide instant UI defaults when a model dropdown changes, without
// waiting for the plan-stack API round-trip.
const ALIAS_DEFAULT_TEMP: Record<string, number> = {
  "gemini-2.5-flash-lite": 0.7,
  "gemini-1.5-flash-8b": 0.7,
  "gemini-1.5-flash": 0.7,
  "gemini-2.0-flash": 0.7,
  "gemini-2.5-flash": 0.7,
  "deepseek-r1-1.5b": 0.6,
  "gemini-2.5-pro": 0.7,
  "gemini-2.5-pro-preview": 0.7,
  "deepseek-r1-7b": 0.6,
  "deepseek-r1-8b": 0.6,
  "deepseek-r1-llama-8b": 0.6,
  "deepseek-r1-14b": 0.6,
  "gemini-1.5-pro-vision": 1.0,
  "gemini-vl-2b": 0.7,
  "gemini-vl-2b-think": 1.0,
  "gemini-vl-4b": 0.7,
  "gemini-vl-4b-think": 1.0,
  "gemini-vl-8b": 0.7,
  "gemini-vl-8b-think": 1.0,
  "gemini-ocr-2": 0.0,
  "gemini-vl-30b": 1.0,
  "gemini-vl-30b-instruct": 0.7,
  "gemini-big-brain": 1.0,
  // Gemma 4 slot (port 8084) — Google-recommended defaults: temp=1.0, top_p=0.95, top_k=64
  "gemma-4-e2b": 1.0,
  "gemma-4-e4b": 1.0,
  "gemma-4-26b": 1.0,
  "gemma-4-31b": 1.0,
};

/**
 * Architecture maximum context window (modelMaxCtx) — upper bound for the context slider.
 * Qwen3.5 / Qwen3-VL = 262144 (256K), DeepSeek-R1 = 131072 (128K), OCR-2 = 8192 (8K).
 */
const ALIAS_MAX_CTX: Record<string, number> = {
  "gemini-2.5-flash-lite": 262144,
  "gemini-1.5-flash-8b": 262144,
  "gemini-1.5-flash": 262144,
  "gemini-2.0-flash": 262144,
  "gemini-2.5-flash": 262144,
  "deepseek-r1-1.5b": 131072,
  "gemini-2.5-pro": 262144,
  "gemini-2.5-pro-preview": 262144,
  "deepseek-r1-7b": 131072,
  "deepseek-r1-8b": 131072,
  "deepseek-r1-llama-8b": 131072,
  "deepseek-r1-14b": 131072,
  "gemini-1.5-pro-vision": 262144,
  "gemini-vl-2b": 262144,
  "gemini-vl-2b-think": 262144,
  "gemini-vl-4b": 262144,
  "gemini-vl-4b-think": 262144,
  "gemini-vl-8b": 262144,
  "gemini-vl-8b-think": 262144,
  "gemini-ocr-2": 8192,
  "gemini-vl-30b": 262144,
  "gemini-vl-30b-instruct": 262144,
  "gemini-big-brain": 262144,
  // Gemma 4 — E2B/E4B: 128K; 26B/31B: 256K
  "gemma-4-e2b": 131072,
  "gemma-4-e4b": 131072,
  "gemma-4-26b": 262144,
  "gemma-4-31b": 262144,
};

/**
 * Default runtime context size (ctxSize) — initial slider position and VRAM-safe default.
 * These match the ctxSize values in MODEL_SWAP_CATALOG.
 */
const ALIAS_DEFAULT_CTX: Record<string, number> = {
  "gemini-2.5-flash-lite": 32768,
  "gemini-1.5-flash-8b": 32768,
  "gemini-1.5-flash": 32768,
  "gemini-2.0-flash": 32768,
  "gemini-2.5-flash": 32768,
  "deepseek-r1-1.5b": 32768,
  "gemini-2.5-pro": 131072,
  "gemini-2.5-pro-preview": 131072,
  "deepseek-r1-7b": 65536,
  "deepseek-r1-8b": 65536,
  "deepseek-r1-llama-8b": 65536,
  "deepseek-r1-14b": 65536,
  "gemini-1.5-pro-vision": 32768,
  "gemini-vl-2b": 32768,
  "gemini-vl-2b-think": 32768,
  "gemini-vl-4b": 32768,
  "gemini-vl-4b-think": 32768,
  "gemini-vl-8b": 32768,
  "gemini-vl-8b-think": 32768,
  "gemini-ocr-2": 8192,
  "gemini-vl-30b": 32768,
  "gemini-vl-30b-instruct": 32768,
  "gemini-big-brain": 131072,
  // Gemma 4 — default 32K ctx (safe for most VRAM configs); E4B-brain uses 64K (has more VRAM headroom)
  "gemma-4-e2b": 32768,
  "gemma-4-e4b": 32768,
  "gemma-4-26b": 32768,
  "gemma-4-31b": 32768,
  // Gemma 4 Flash/Brain slot variants
  "gemma-4-e2b-flash": 32768,
  "gemma-4-e4b-brain": 65536,
};

/** KV cache cost in GB per 1000 context tokens — used for inline cost display */
const ALIAS_KV_PER_KTOKEN: Record<string, number> = {
  "gemini-2.5-flash-lite": 0.014,
  "gemini-1.5-flash-8b": 0.028,
  "gemini-1.5-flash": 0.046,
  "gemini-2.0-flash": 0.046,
  "gemini-2.5-flash": 0.046,
  "deepseek-r1-1.5b": 0.018,
  "gemini-2.5-pro": 0.115,
  "gemini-2.5-pro-preview": 0.115,
  "deepseek-r1-7b": 0.079,
  "deepseek-r1-8b": 0.09,
  "deepseek-r1-llama-8b": 0.09,
  "deepseek-r1-14b": 0.14,
  "gemini-1.5-pro-vision": 0.09,
  "gemini-vl-2b": 0.028,
  "gemini-vl-2b-think": 0.028,
  "gemini-vl-4b": 0.046,
  "gemini-vl-4b-think": 0.046,
  "gemini-vl-8b": 0.09,
  "gemini-vl-8b-think": 0.09,
  "gemini-ocr-2": 0.04,
  "gemini-vl-30b": 0.034,
  "gemini-vl-30b-instruct": 0.034,
  "gemini-big-brain": 0.25,
  // Gemma 4 — approximate GQA KV cost (per Google architecture)
  "gemma-4-e2b": 0.032,
  "gemma-4-e4b": 0.064,
  "gemma-4-26b": 0.046,
  "gemma-4-31b": 0.11,
};

interface ModelsSectionProps {
  currentUserConfig: BackendConfig | null;
  modelsData: { [key: string]: ModelProvider } | null;
  loadingModels: boolean;
  modelsIssues: string[];
  missingApiKeys?: string[];
  baseProviderValid?: boolean;
  baseModelValid?: boolean;
  complexProviderValid?: boolean;
  complexModelValid?: boolean;
  onUpdateSettings: (
    keyOrUpdates: string | Record<string, unknown>,

    value?: unknown,
  ) => void;
  onUpdateConfig: (config: BackendConfig) => void;
  setChangedConfig: (changed: boolean) => void;
  showDocumentation?: boolean;
  title?: string;
  onResetConfig?: () => void;
  onModeChange?: (newMode: SystemMode) => void;
}

/**
 * Component for configuring AI models settings
 * Handles base and complex model selection, provider settings, and API base URL
 */
export default function ModelsSection({
  currentUserConfig,
  modelsData,
  loadingModels,
  modelsIssues,
  missingApiKeys = [],
  baseProviderValid = true,
  baseModelValid = true,
  complexModelValid = true,
  onUpdateSettings,
  onUpdateConfig,
  setChangedConfig,
  showDocumentation = true,
  title = "Models",
  onResetConfig,
  onModeChange,
}: ModelsSectionProps) {
  // ── Mode from shared context — syncs with sidebar ModeToggle, ImportDataPage, etc.
  const { mode: activeMode, switching, switchMode } = useMode();

  // viewTab: which tab the user is *viewing* (can differ from activeMode
  // when browsing the inactive tab). Snaps to activeMode on external switch.
  const [viewTab, setViewTab] = useState<SystemMode>(activeMode);
  const [modeError, setModeError] = useState<string | null>(null);

  // Stack mode from shared StackModeContext — syncs with ImportDataPage
  const {
    stackMode,
    stackSwitching,
    stackBooting,
    slotApplying,
    switchStack,
    applyModels,
    scriptsConfigured,
    sshMode,
    modelWarnings,
  } = useStackMode();
  const { t } = useLocalization();

  // Poll model readiness when viewing local tab
  const { status: modelStatus } = useModelStatus(viewTab === "local", 5000);

  // ── Dynamic catalog maps — fetched from backend, override static fallback tables ──
  // Enables any new model added to MODEL_SWAP_CATALOG to immediately get correct
  // ctx/temp slider behaviour without a frontend code change.
  const { maps: catalogMaps } = useModelCatalog(viewTab === "local");

  // Tenant admins only get to pick weights that exist on the machine. OWNER
  // manages the library itself (Settings → Models tab) and keeps the full list.
  const { user: authUser } = useContext(AuthContext) ?? {};
  const isOwnerRole =
    String((authUser as { role?: string } | null)?.role ?? "").toUpperCase() === "OWNER";
  const { available: downloadedAliases } = useDownloadedModels(
    viewTab === "local" && !isOwnerRole && !!authUser,
  );

  // Merged lookup helpers — dynamic catalog wins, static tables are the fallback
  const maxCtxFor = (alias: string): number =>
    catalogMaps.maxCtx[alias] ?? ALIAS_MAX_CTX[alias] ?? 32768;
  const defaultCtxFor = (alias: string): number =>
    catalogMaps.defaultCtx[alias] ?? ALIAS_DEFAULT_CTX[alias] ?? 32768;
  const defaultTempFor = (alias: string): number =>
    catalogMaps.defaultTemp[alias] ?? ALIAS_DEFAULT_TEMP[alias] ?? 0.7;
  const kvPerKTokenFor = (alias: string): number | undefined =>
    catalogMaps.kvPerKToken[alias] ?? ALIAS_KV_PER_KTOKEN[alias];

  // ── Local inference param state ────────────────────────────────────────
  const s = (currentUserConfig?.settings ?? {}) as Record<string, unknown>;

  // GPU memory for chart (persisted to settings)
  const [gpuMemGb, setGpuMemGb] = useState<number>((s.LOCAL_GPU_MEM_GB as number) || 16);

  // Temperature per slot — seeded from settings or catalog defaults
  const [flashTemp, setFlashTemp] = useState<number>(
    (s.LOCAL_FLASH_TEMPERATURE as number) ??
      ALIAS_DEFAULT_TEMP[(s.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash"] ??
      0.7,
  );
  const [brainTemp, setBrainTemp] = useState<number>(
    (s.LOCAL_BRAIN_TEMPERATURE as number) ??
      ALIAS_DEFAULT_TEMP[(s.LOCAL_COMPLEX_MODEL as string) || "gemini-2.5-pro"] ??
      0.7,
  );
  const [ocrTemp, setOcrTemp] = useState<number>(
    (s.LOCAL_OCR_TEMPERATURE as number) ??
      ALIAS_DEFAULT_TEMP[(s.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision"] ??
      1.0,
  );

  // Context window per slot — seeded from settings or catalog defaults
  const [flashCtx, setFlashCtx] = useState<number>(
    (s.LOCAL_FLASH_CTX as number) ||
      ALIAS_DEFAULT_CTX[(s.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash"] ||
      32768,
  );
  const [brainCtx, setBrainCtx] = useState<number>(
    (s.LOCAL_BRAIN_CTX as number) ||
      ALIAS_DEFAULT_CTX[(s.LOCAL_COMPLEX_MODEL as string) || "gemini-2.5-pro"] ||
      131072,
  );
  const [ocrCtx, setOcrCtx] = useState<number>(
    (s.LOCAL_OCR_CTX as number) ||
      ALIAS_DEFAULT_CTX[(s.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision"] ||
      32768,
  );

  // Pending changes flag — set whenever any local model/param changes, cleared on Apply
  const [pendingChanges, setPendingChanges] = useState(false);
  // Ref used to reset pendingChanges after a successful Apply without extra renders
  const pendingRef = useRef(false);

  // ── VRAM plan state — driven by POST /api/custom/plan-stack ──────────────
  const [planResult, setPlanResult] = useState<PlanResult | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const planTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced plan-stack fetch — fires 300ms after the last model/ctx/gpu change
  const fetchPlan = useCallback(() => {
    if (planTimerRef.current) clearTimeout(planTimerRef.current);
    planTimerRef.current = setTimeout(async () => {
      if (viewTab === "cloud") return; // Only relevant for local mode
      setPlanLoading(true);
      setPlanError(null);
      try {
        const ns = (currentUserConfig?.settings ?? {}) as Record<string, unknown>;
        const { data, error } = await api.api.custom["plan-stack"].post({
          flash: (ns.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash",
          brain: (ns.LOCAL_COMPLEX_MODEL as string) || "gemini-2.5-pro",
          ocr: (ns.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision",
          flash_ctx: flashCtx,
          brain_ctx: brainCtx,
          ocr_ctx: ocrCtx,
          gpu_gb: gpuMemGb,
          safety_pct: 15,
          stack_mode: stackMode,
        });
        if (!error && isRecord(data)) {
          setPlanResult(data as PlanResult);
        } else {
          setPlanError(t("settings.models.planApiUnreachable"));
        }
      } catch {
        setPlanError(t("settings.models.planApiUnreachable"));
      } finally {
        setPlanLoading(false);
      }
    }, 300);
    // t is a stable localization function; plan depends only on the model/ctx/gpu inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewTab, currentUserConfig?.settings, flashCtx, brainCtx, ocrCtx, gpuMemGb, stackMode]);

  // Trigger plan-stack on model/ctx/gpu changes
  useEffect(() => {
    fetchPlan();
    return () => {
      if (planTimerRef.current) clearTimeout(planTimerRef.current);
    };
  }, [fetchPlan]);

  // Sync viewTab when global mode changes
  useEffect(() => {
    setViewTab(activeMode);
  }, [activeMode]);

  // Reseed temp/ctx state when config loads (e.g. user switches config)
  useEffect(() => {
    const ns = (currentUserConfig?.settings ?? {}) as Record<string, unknown>;
    setGpuMemGb((ns.LOCAL_GPU_MEM_GB as number) || 16);
    setFlashTemp(
      (ns.LOCAL_FLASH_TEMPERATURE as number) ??
        defaultTempFor((ns.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash"),
    );
    setBrainTemp(
      (ns.LOCAL_BRAIN_TEMPERATURE as number) ??
        defaultTempFor((ns.LOCAL_COMPLEX_MODEL as string) || "gemini-2.5-pro"),
    );
    setOcrTemp(
      (ns.LOCAL_OCR_TEMPERATURE as number) ??
        defaultTempFor((ns.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision"),
    );
    setFlashCtx(
      (ns.LOCAL_FLASH_CTX as number) ||
        defaultCtxFor((ns.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash"),
    );
    setBrainCtx(
      (ns.LOCAL_BRAIN_CTX as number) ||
        defaultCtxFor((ns.LOCAL_COMPLEX_MODEL as string) || "gemini-2.5-pro"),
    );
    setOcrCtx(
      (ns.LOCAL_OCR_CTX as number) ||
        defaultCtxFor((ns.LOCAL_OCR_MODEL as string) || "gemini-1.5-pro-vision"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserConfig?.id]);

  // Stack mode is GPU-only — managed by StackModeContext, no local fetch needed

  async function handleSwitch(to: SystemMode) {
    if (to === activeMode || switching) return;
    setModeError(null);
    const ok = await switchMode(to);
    if (ok) {
      onUpdateSettings("PROCESSING_MODE", to);
      onModeChange?.(to);
    } else {
      setModeError(t("settings.models.switchFailed"));
    }
  }

  // Apply all pending local changes (models + temp + ctx) to the running stack.
  // Uses per-slot swap — only restarts slots that actually changed.
  // Full stack restart is only triggered by the mode slider (StackModeSlider).
  async function handleApply() {
    if (stackBooting || stackSwitching || slotApplying) return;
    const curS = (currentUserConfig?.settings ?? {}) as Record<string, unknown>;
    const overrides: ModelOverrides = {
      base_model: (curS.LOCAL_BASE_MODEL as string) || undefined,
      complex_model: (curS.LOCAL_COMPLEX_MODEL as string) || undefined,
      ocr_model: (curS.LOCAL_OCR_MODEL as string) || undefined,
      flash_temperature: flashTemp,
      brain_temperature: brainTemp,
      ocr_temperature: ocrTemp,
      flash_ctx: flashCtx,
      brain_ctx: brainCtx,
      ocr_ctx: ocrCtx,
    };
    const ok = await applyModels(overrides);
    if (ok) {
      setPendingChanges(false);
      pendingRef.current = false;
    }
  }

  function markPending() {
    if (!pendingRef.current) {
      pendingRef.current = true;
      setPendingChanges(true);
    }
  }

  /**
   * Handle an "Apply" click on a VRAM remediation suggestion.
   * - reduce_ctx: lower the context slider for the affected slot to newCtx, then apply.
   * - unload_slot: deselect the slot's model (set to ""), then apply.
   */
  async function handleApplyRemediation(r: Remediation) {
    if (r.action === "reduce_ctx" && r.newCtx) {
      if (r.slot === "flash") setFlashCtx(r.newCtx);
      else if (r.slot === "brain") setBrainCtx(r.newCtx);
      else if (r.slot === "ocr") setOcrCtx(r.newCtx);
      markPending();
    } else if (r.action === "unload_slot") {
      if (r.slot === "flash") {
        onUpdateSettings("LOCAL_BASE_MODEL", "");
        markPending();
      } else if (r.slot === "brain") {
        onUpdateSettings("LOCAL_COMPLEX_MODEL", "");
        markPending();
      } else if (r.slot === "ocr") {
        onUpdateSettings("LOCAL_OCR_MODEL", "");
        markPending();
      }
    }
    await handleApply();
  }

  /** Force-restart the stack from the status card's ▶ button. */
  async function handleForceStart() {
    const curS = (currentUserConfig?.settings ?? {}) as Record<string, unknown>;
    await switchStack(stackMode, {
      force: true,
      base_model: (curS.LOCAL_BASE_MODEL as string) || undefined,
      complex_model: (curS.LOCAL_COMPLEX_MODEL as string) || undefined,
      ocr_model: (curS.LOCAL_OCR_MODEL as string) || undefined,
      flash_temperature: flashTemp,
      brain_temperature: brainTemp,
      ocr_temperature: ocrTemp,
      flash_ctx: flashCtx,
      brain_ctx: brainCtx,
      ocr_ctx: ocrCtx,
    });
  }

  // Big brain locks local model fields — everything routes to the 32B model
  const isCloud = viewTab === "cloud";
  const isBigBrain = !isCloud && stackMode === "big_brain";

  // Build model overrides from current settings — forwarded to start_agents.sh as GGUF env vars
  const stackOverrides: ModelOverrides | undefined = !isCloud
    ? {
        base_model: (currentUserConfig?.settings?.LOCAL_BASE_MODEL as string) || undefined,
        complex_model: (currentUserConfig?.settings?.LOCAL_COMPLEX_MODEL as string) || undefined,
        ocr_model: (currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) || undefined,
      }
    : undefined;

  const isViewingActive = viewTab === activeMode;

  /**
   * Handle a model change on the local tab — updates Settings state only.
   * No immediate stack restart; user must click "Apply to stack" explicitly.
   */
  function handleLocalModelChange(settingsKey: string, value: string) {
    onUpdateSettings(settingsKey, value);
    markPending();
    // Also update the ctx/temp defaults when the model alias changes
    if (settingsKey === "LOCAL_BASE_MODEL" && value) {
      const defCtx = defaultCtxFor(value);
      const defTemp = defaultTempFor(value);
      const prevAlias = (currentUserConfig?.settings?.LOCAL_BASE_MODEL as string) || "";
      if (flashCtx === (defaultCtxFor(prevAlias) || 32768)) setFlashCtx(defCtx);
      if (Math.abs(flashTemp - (defaultTempFor(prevAlias) ?? 0.7)) < 0.01) setFlashTemp(defTemp);
    }
    if (settingsKey === "LOCAL_COMPLEX_MODEL" && value) {
      const defCtx = defaultCtxFor(value);
      const defTemp = defaultTempFor(value);
      const prevAlias = (currentUserConfig?.settings?.LOCAL_COMPLEX_MODEL as string) || "";
      if (brainCtx === (defaultCtxFor(prevAlias) || 131072)) setBrainCtx(defCtx);
      if (Math.abs(brainTemp - (defaultTempFor(prevAlias) ?? 0.7)) < 0.01) setBrainTemp(defTemp);
    }
    if (settingsKey === "LOCAL_OCR_MODEL" && value) {
      const defCtx = defaultCtxFor(value);
      const defTemp = defaultTempFor(value);
      const prevAlias = (currentUserConfig?.settings?.LOCAL_OCR_MODEL as string) || "";
      if (ocrCtx === (defaultCtxFor(prevAlias) || 32768)) setOcrCtx(defCtx);
      if (Math.abs(ocrTemp - (defaultTempFor(prevAlias) ?? 1.0)) < 0.01) setOcrTemp(defTemp);
    }
  }

  // Per-mode settings keys
  const providerBaseKey = isCloud ? "CLOUD_BASE_PROVIDER" : "LOCAL_BASE_PROVIDER";
  const modelBaseKey = isCloud ? "CLOUD_BASE_MODEL" : "LOCAL_BASE_MODEL";
  const providerCmplxKey = isCloud ? "CLOUD_COMPLEX_PROVIDER" : "LOCAL_COMPLEX_PROVIDER";
  const modelCmplxKey = isCloud ? "CLOUD_COMPLEX_MODEL" : "LOCAL_COMPLEX_MODEL";

  const baseProvider = (currentUserConfig?.settings?.[providerBaseKey] as string) || "";
  const baseModel = (currentUserConfig?.settings?.[modelBaseKey] as string) || "";
  const complexProvider = (currentUserConfig?.settings?.[providerCmplxKey] as string) || "";
  const complexModel = (currentUserConfig?.settings?.[modelCmplxKey] as string) || "";

  const providers = modelsData ? Object.keys(modelsData) : [];

  function modelOptions(provider: string): ComboboxOption[] {
    if (!modelsData || !provider || !modelsData[provider]) return [];
    const entries = Object.entries(modelsData[provider]);
    // Local provider + tenant admin: hide anything whose weights aren't on the
    // box. Empty set = library unknown/unconfigured → show everything.
    const restrict = provider === "local" && !isOwnerRole && downloadedAliases.size > 0;
    const visible = restrict ? entries.filter(([id]) => downloadedAliases.has(id)) : entries;
    return visible.map(([id, info]) => ({
      value: id,
      label: info.name && info.name !== id ? info.name : id,
    }));
  }

  const baseModels = modelOptions(baseProvider);
  const complexModels = modelOptions(complexProvider);

  // Validation applies to the active mode's fields
  const tabBaseProviderValid = isViewingActive ? baseProviderValid : true;
  const tabBaseModelValid = isViewingActive ? baseModelValid : true;
  const tabComplexModelValid = isViewingActive ? complexModelValid : true;

  const borderCls = isCloud ? "border-highlight/40" : "border-accent/40";
  const accentText = isCloud ? "text-highlight" : "text-accent";
  const accentBg = isCloud ? "bg-highlight/10" : "bg-accent/10";

  return (
    <SettingCard>
      <SettingHeader
        icon={<TbManualGearboxFilled />}
        className="bg-alt_color_a"
        header={title}
        buttonIcon={showDocumentation ? <FaRobot /> : undefined}
        buttonText={showDocumentation ? t("settings.models.availableModels") : undefined}
        onClick={
          showDocumentation
            ? () => window.open("https://openrouter.ai/models", "_blank")
            : undefined
        }
      />

      {/* Warning Card for Models Issues */}
      {modelsIssues.length > 0 && (
        <WarningCard title={t("settings.models.configRequired")} issues={modelsIssues} />
      )}

      <SettingGroup>
        <ModeTabs
          viewTab={viewTab}
          activeMode={activeMode}
          isViewingActive={isViewingActive}
          switching={switching}
          modeError={modeError}
          missingApiKeys={missingApiKeys}
          onSelectTab={setViewTab}
          onSwitch={handleSwitch}
        />

        {/* ── GPU stack mode (local tab only) ── */}
        {!isCloud && (
          <StackModeCard stackOverrides={stackOverrides} modelWarnings={modelWarnings} />
        )}

        {/* ── VRAM / RAM estimate chart (local tab only) ── */}
        {!isCloud && (
          <MemoryCard
            gpuMemGb={gpuMemGb}
            setGpuMemGb={setGpuMemGb}
            onUpdateSettings={onUpdateSettings}
            planResult={planResult}
            planLoading={planLoading}
            planError={planError}
            onApplyRemediation={handleApplyRemediation}
          />
        )}

        {/* ── Apply button (local tab only) ─────────────────────────────── */}
        {!isCloud && (
          <ApplyBar
            pendingChanges={pendingChanges}
            scriptsConfigured={scriptsConfigured}
            planResult={planResult}
            stackBooting={stackBooting}
            stackSwitching={stackSwitching}
            slotApplying={slotApplying}
            onApply={handleApply}
          />
        )}

        {/* ── GPU slot status (local tab only) ── */}
        {!isCloud && (
          <GpuStatusCard
            scriptsConfigured={scriptsConfigured}
            sshMode={sshMode}
            modelStatus={modelStatus}
            stackMode={stackMode}
            stackBooting={stackBooting}
            stackSwitching={stackSwitching}
            slotApplying={slotApplying}
            onForceStart={handleForceStart}
          />
        )}

        <BaseModelCard
          isBigBrain={isBigBrain}
          isCloud={isCloud}
          loadingModels={loadingModels}
          currentUserConfig={currentUserConfig}
          modelsData={modelsData}
          providers={providers}
          providerBaseKey={providerBaseKey}
          modelBaseKey={modelBaseKey}
          baseProvider={baseProvider}
          baseModels={baseModels}
          baseModel={baseModel}
          tabBaseProviderValid={tabBaseProviderValid}
          tabBaseModelValid={tabBaseModelValid}
          flashTemp={flashTemp}
          setFlashTemp={setFlashTemp}
          flashCtx={flashCtx}
          setFlashCtx={setFlashCtx}
          onUpdateConfig={onUpdateConfig}
          onUpdateSettings={onUpdateSettings}
          setChangedConfig={setChangedConfig}
          handleLocalModelChange={handleLocalModelChange}
          markPending={markPending}
          maxCtxFor={maxCtxFor}
          defaultCtxFor={defaultCtxFor}
          kvPerKTokenFor={kvPerKTokenFor}
        />

        <ComplexModelCard
          isBigBrain={isBigBrain}
          isCloud={isCloud}
          loadingModels={loadingModels}
          currentUserConfig={currentUserConfig}
          modelsData={modelsData}
          providers={providers}
          providerCmplxKey={providerCmplxKey}
          modelCmplxKey={modelCmplxKey}
          complexProvider={complexProvider}
          complexModels={complexModels}
          complexModel={complexModel}
          tabComplexModelValid={tabComplexModelValid}
          brainTemp={brainTemp}
          setBrainTemp={setBrainTemp}
          brainCtx={brainCtx}
          setBrainCtx={setBrainCtx}
          onUpdateConfig={onUpdateConfig}
          onUpdateSettings={onUpdateSettings}
          setChangedConfig={setChangedConfig}
          handleLocalModelChange={handleLocalModelChange}
          markPending={markPending}
          maxCtxFor={maxCtxFor}
          defaultCtxFor={defaultCtxFor}
          kvPerKTokenFor={kvPerKTokenFor}
        />

        <EmbeddingRow
          isCloud={isCloud}
          currentUserConfig={currentUserConfig}
          onUpdateSettings={onUpdateSettings}
        />

        {!isCloud && (
          <LocalExtractionCard
            isBigBrain={isBigBrain}
            currentUserConfig={currentUserConfig}
            onUpdateSettings={onUpdateSettings}
            handleLocalModelChange={handleLocalModelChange}
            ocrTemp={ocrTemp}
            setOcrTemp={setOcrTemp}
            ocrCtx={ocrCtx}
            setOcrCtx={setOcrCtx}
            markPending={markPending}
            maxCtxFor={maxCtxFor}
            defaultCtxFor={defaultCtxFor}
            kvPerKTokenFor={kvPerKTokenFor}
          />
        )}

        {isCloud && (
          <CloudExtractionRow
            currentUserConfig={currentUserConfig}
            onUpdateSettings={onUpdateSettings}
          />
        )}

        <ApiBaseRow
          isCloud={isCloud}
          isBigBrain={isBigBrain}
          currentUserConfig={currentUserConfig}
          onUpdateSettings={onUpdateSettings}
        />

        <Callouts
          isCloud={isCloud}
          accentText={accentText}
          borderCls={borderCls}
          accentBg={accentBg}
          onResetConfig={onResetConfig}
        />
      </SettingGroup>
    </SettingCard>
  );
}
