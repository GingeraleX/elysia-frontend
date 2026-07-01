import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { FaRobot } from "react-icons/fa";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import WarningCard from "../warning-card";
import { CONFIG_SECTION_META } from "../sections-meta";
import { type ComboboxOption } from "../setting-combobox";
import { BackendConfig, LocalEndpoint, ModelProvider } from "@/domain/objects";
import { SystemMode, ModelOverrides } from "@/lib/api/mode-toggle";
import { useMode } from "@/contexts/mode-context";
import { useInspector } from "@/contexts/session/inspector-context";
import { useStackMode } from "@/contexts/stack-mode-context";
import { useLocalization } from "@/contexts/localization-context";
import { useModelStatus } from "@/features/configuration/hooks/use-model-status";
import { useModelCatalog } from "@/features/configuration/hooks/use-model-catalog";
import { useDownloadedModels } from "@/features/configuration/hooks/use-downloaded-models";
import { useTargetMode } from "@/features/configuration/hooks/use-target-mode";
import { AuthContext } from "@/contexts/auth-context";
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
import { InspectorModeToggle } from "./models/inspector-mode-toggle";
import { RerankerRow } from "./models/reranker-row";
import { StackModeCard } from "./models/stack-mode-card";
import { modelOptionsFor, restrictsToDownloaded } from "./models/data/catalog";
import { modeTone } from "./models/data/mode-tone";
import { retuneForModel, seedCtx, seedGpuMemGb, seedTemp } from "./models/data/slot-tuning";
import { applyOverrides, remediationIntent, type SlotTuning } from "./models/data/stack-intent";
import { isOwnerRole } from "@/lib/roles";

interface ModelsSectionProps {
  currentUserConfig: BackendConfig | null;
  /** The endpoint the backend reports as in force, with its provenance. */
  localEndpoint?: LocalEndpoint | null;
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
  /**
   * True when an OWNER is inspecting another tenancy. The model and provider
   * selectors still edit the inspected record, but the deployment-wide GPU
   * stack controls are hidden: they drive the caller's machine, not the
   * target's, and the running stack is managed in the OWNER's own workspace.
   */
  inspecting?: boolean;
}

/**
 * Component for configuring AI models settings
 * Handles base and complex model selection, provider settings, and API base URL
 */
export default function ModelsSection({
  currentUserConfig,
  localEndpoint,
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
  title,
  onResetConfig,
  inspecting = false,
}: ModelsSectionProps) {
  // ── Active mode ──
  // On the caller's own workspace this is the shared ModeContext, which the
  // sidebar toggle drives. While inspecting it is the target tenant's mode, read
  // and switched in isolation — the caller's running mode is never touched.
  const { mode: callerMode } = useMode();
  const inspector = useInspector();
  const targetMode = useTargetMode(inspector?.targetUserId ?? null);
  const activeMode = inspector ? targetMode.mode : callerMode;

  // viewTab: which tab the user is *viewing* (can differ from activeMode
  // when browsing the inactive tab). Snaps to activeMode on external switch.
  const [viewTab, setViewTab] = useState<SystemMode>(activeMode);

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

  // Poll model readiness when viewing local tab — never for an inspected
  // tenant, whose models do not run on the caller's stack.
  const { status: modelStatus } = useModelStatus(viewTab === "local" && !inspecting, 5000);

  // ── Dynamic catalog maps — fetched from backend, override static fallback tables ──
  // Enables any new model added to MODEL_SWAP_CATALOG to immediately get correct
  // ctx/temp slider behaviour without a frontend code change.
  const { maps: catalogMaps } = useModelCatalog(viewTab === "local");

  // Tenant admins only get to pick weights that exist on the machine. OWNER
  // manages the library itself (Settings → Models tab) and keeps the full list.
  const { user: authUser } = useContext(AuthContext) ?? {};
  const ownerRole = isOwnerRole(authUser?.role);
  const { available: downloadedAliases } = useDownloadedModels(
    viewTab === "local" && !ownerRole && !!authUser,
  );

  // Merged lookup helpers live in models/data/catalog — they take the catalog as
  // an argument so the precedence is testable. The slot cards do their own
  // lookups; they receive `catalogMaps` below.

  // ── Local inference param state ────────────────────────────────────────
  const s = (currentUserConfig?.settings ?? {}) as Record<string, unknown>;

  // GPU memory for chart (persisted to settings)
  const [gpuMemGb, setGpuMemGb] = useState<number>(() => seedGpuMemGb(s));

  // Temperature and context window per slot — seeded from the settings, or from
  // the alias's own defaults when the tenant has never touched them.
  const [flashTemp, setFlashTemp] = useState<number>(() => seedTemp("flash", s, catalogMaps));
  const [brainTemp, setBrainTemp] = useState<number>(() => seedTemp("brain", s, catalogMaps));
  const [ocrTemp, setOcrTemp] = useState<number>(() => seedTemp("ocr", s, catalogMaps));
  const [flashCtx, setFlashCtx] = useState<number>(() => seedCtx("flash", s, catalogMaps));
  const [brainCtx, setBrainCtx] = useState<number>(() => seedCtx("brain", s, catalogMaps));
  const [ocrCtx, setOcrCtx] = useState<number>(() => seedCtx("ocr", s, catalogMaps));

  // Pending changes flag — set whenever any local model/param changes, cleared on Apply
  const [pendingChanges, setPendingChanges] = useState(false);
  // Ref used to reset pendingChanges after a successful Apply without extra renders
  const pendingRef = useRef(false);

  // The six tuning values as one object, so "Apply" and the ▶ force-start send
  // the same payload from the same source (see data/stack-intent.ts).
  const tuning: SlotTuning = { flashTemp, brainTemp, ocrTemp, flashCtx, brainCtx, ocrCtx };

  // ── VRAM plan state — driven by POST /api/custom/plan-stack ──────────────
  const [planResult, setPlanResult] = useState<PlanResult | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const planTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced plan-stack fetch — fires 300ms after the last model/ctx/gpu change
  const fetchPlan = useCallback(() => {
    if (planTimerRef.current) clearTimeout(planTimerRef.current);
    planTimerRef.current = setTimeout(async () => {
      if (viewTab === "cloud" || inspecting) return; // Local-only; never plan the caller's stack for an inspected tenant
      setPlanLoading(true);
      setPlanError(null);
      try {
        const settings = currentUserConfig?.settings;
        const { data, error } = await api.api.custom["plan-stack"].post({
          flash: settings?.LOCAL_BASE_MODEL || "gemini-1.5-flash",
          brain: settings?.LOCAL_COMPLEX_MODEL || "gemini-2.5-pro",
          ocr: settings?.LOCAL_OCR_MODEL || "gemini-1.5-pro-vision",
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
  }, [
    viewTab,
    inspecting,
    currentUserConfig?.settings,
    flashCtx,
    brainCtx,
    ocrCtx,
    gpuMemGb,
    stackMode,
  ]);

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
    setGpuMemGb(seedGpuMemGb(ns));
    setFlashTemp(seedTemp("flash", ns, catalogMaps));
    setBrainTemp(seedTemp("brain", ns, catalogMaps));
    setOcrTemp(seedTemp("ocr", ns, catalogMaps));
    setFlashCtx(seedCtx("flash", ns, catalogMaps));
    setBrainCtx(seedCtx("brain", ns, catalogMaps));
    setOcrCtx(seedCtx("ocr", ns, catalogMaps));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserConfig?.id]);

  // Stack mode is GPU-only — managed by StackModeContext, no local fetch needed

  // Apply all pending local changes (models + temp + ctx) to the running stack.
  // Uses per-slot swap — only restarts slots that actually changed.
  // Full stack restart is only triggered by the mode slider (StackModeSlider).
  async function handleApply() {
    if (stackBooting || stackSwitching || slotApplying) return;
    const ok = await applyModels(applyOverrides(currentUserConfig?.settings, tuning));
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
    const intent = remediationIntent(r);
    if (intent?.kind === "ctx") {
      // Which piece of state a slot's context lives in is the panel's own
      // business; what the remediation MEANS is the module's.
      if (intent.slot === "flash") setFlashCtx(intent.ctx);
      else if (intent.slot === "brain") setBrainCtx(intent.ctx);
      else setOcrCtx(intent.ctx);
      markPending();
    } else if (intent?.kind === "unload") {
      onUpdateSettings(intent.settingsKey, "");
      markPending();
    }
    // A null intent still applies, exactly as the chain did: the user clicked
    // Apply on a suggestion this panel cannot carry out, and the stack should
    // still settle on the values it does hold.
    await handleApply();
  }

  /** Force-restart the stack from the status card's ▶ button. */
  async function handleForceStart() {
    await switchStack(stackMode, {
      force: true,
      ...applyOverrides(currentUserConfig?.settings, tuning),
    });
  }

  // Big brain locks local model fields — everything routes to the 32B model.
  // An inspected record is not running on the caller's stack, so the lock does
  // not apply: the OWNER edits the target's model choices freely.
  const isCloud = viewTab === "cloud";
  const isBigBrain = !isCloud && !inspecting && stackMode === "big_brain";

  // Build model overrides from current settings — forwarded to start_agents.sh as GGUF env vars
  const stackOverrides: ModelOverrides | undefined = !isCloud
    ? {
        base_model: currentUserConfig?.settings?.LOCAL_BASE_MODEL || undefined,
        complex_model: currentUserConfig?.settings?.LOCAL_COMPLEX_MODEL || undefined,
        ocr_model: currentUserConfig?.settings?.LOCAL_OCR_MODEL || undefined,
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
    if (!value) return;

    // The slot's ctx/temp follow the new alias only while they are still sitting
    // on the old alias's defaults — see retuneForModel.
    if (settingsKey === "LOCAL_BASE_MODEL") {
      const next = retuneForModel(
        "flash",
        currentUserConfig?.settings?.LOCAL_BASE_MODEL ?? "",
        value,
        { ctx: flashCtx, temp: flashTemp },
        catalogMaps,
      );
      setFlashCtx(next.ctx);
      setFlashTemp(next.temp);
    }
    if (settingsKey === "LOCAL_COMPLEX_MODEL") {
      const next = retuneForModel(
        "brain",
        currentUserConfig?.settings?.LOCAL_COMPLEX_MODEL ?? "",
        value,
        { ctx: brainCtx, temp: brainTemp },
        catalogMaps,
      );
      setBrainCtx(next.ctx);
      setBrainTemp(next.temp);
    }
    if (settingsKey === "LOCAL_OCR_MODEL") {
      const next = retuneForModel(
        "ocr",
        currentUserConfig?.settings?.LOCAL_OCR_MODEL ?? "",
        value,
        { ctx: ocrCtx, temp: ocrTemp },
        catalogMaps,
      );
      setOcrCtx(next.ctx);
      setOcrTemp(next.temp);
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

  /**
   * The aliases a provider offers. A tenant admin only gets the weights that are
   * actually on the box; an OWNER (or an unknown library) gets the full list.
   */
  function modelOptions(provider: string): ComboboxOption[] {
    const restrict = restrictsToDownloaded(provider, ownerRole);
    return modelOptionsFor(modelsData, provider, restrict ? downloadedAliases : null);
  }

  const baseModels = modelOptions(baseProvider);
  const complexModels = modelOptions(complexProvider);

  // Validation applies to the active mode's fields
  const tabBaseProviderValid = isViewingActive ? baseProviderValid : true;
  const tabBaseModelValid = isViewingActive ? baseModelValid : true;
  const tabComplexModelValid = isViewingActive ? complexModelValid : true;

  const tone = modeTone(isCloud);

  return (
    <Panel>
      <PanelHeader
        icon={CONFIG_SECTION_META.models.icon}
        iconClassName={CONFIG_SECTION_META.models.iconClassName}
        title={title ?? t(CONFIG_SECTION_META.models.labelKey)}
        action={
          showDocumentation
            ? {
                icon: <FaRobot />,
                label: t("settings.models.availableModels"),
                onClick: () => window.open("https://openrouter.ai/models", "_blank"),
              }
            : undefined
        }
      />

      {/* Warning Card for Models Issues */}
      {modelsIssues.length > 0 && (
        <WarningCard title={t("settings.models.configRequired")} issues={modelsIssues} />
      )}

      <PanelBody>
        <ModeTabs
          viewTab={viewTab}
          activeMode={activeMode}
          missingApiKeys={missingApiKeys}
          onSelectTab={setViewTab}
        />

        {/* The inspected tenancy has no sidebar toggle, so the OWNER switches its
            mode here. Never rendered on the caller's own workspace. */}
        {inspector && (
          <InspectorModeToggle
            mode={targetMode.mode}
            switching={targetMode.switching || targetMode.loading}
            onSwitch={(to) => {
              void targetMode.switchMode(to);
            }}
          />
        )}

        {/* ── GPU stack mode (local tab only, never while inspecting) ── */}
        {!isCloud && !inspecting && (
          <StackModeCard stackOverrides={stackOverrides} modelWarnings={modelWarnings} />
        )}

        {/* ── VRAM / RAM estimate chart (local tab only, never while inspecting) ── */}
        {!isCloud && !inspecting && (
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

        {/* ── Apply button (local tab only, never while inspecting) ─────── */}
        {!isCloud && !inspecting && (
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

        {/* ── GPU slot status (local tab only, never while inspecting) ── */}
        {!isCloud && !inspecting && (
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
          catalog={catalogMaps}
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
          catalog={catalogMaps}
        />

        <EmbeddingRow
          isCloud={isCloud}
          currentUserConfig={currentUserConfig}
          onUpdateSettings={onUpdateSettings}
        />

        {/* The re-ranker is the tenant's choice in BOTH stacks: the cloud one
            asks a hosted API, the local one runs a cross-encoder on the box. */}
        <RerankerRow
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
            catalog={catalogMaps}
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
          localEndpoint={localEndpoint}
          onUpdateSettings={onUpdateSettings}
        />

        <Callouts isCloud={isCloud} tone={tone} onResetConfig={onResetConfig} />
      </PanelBody>
    </Panel>
  );
}
