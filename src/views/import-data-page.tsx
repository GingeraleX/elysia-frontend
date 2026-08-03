"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { SessionContext } from "../contexts/session-context";
import { ToastContext } from "../contexts/toast-context";
import { CollectionContext } from "../contexts/collection-context";
import { LoadingIndicator } from "../components/loading/loading-indicator";
import { useMode } from "../contexts/mode-context";
import { useLocalization } from "../contexts/localization-context";
import { useAuth } from "../contexts/auth-context";
import { useTheme } from "@/features/theme/theme-context";
import { useStackMode } from "../contexts/stack-mode-context";
import {
  BIG_BRAIN_OCR_ALIASES,
  BRAIN_SLOT_OCR_ALIASES,
} from "../features/configuration/stack-mode-slider";
import { useModelStatus } from "../features/configuration/hooks/use-model-status";
import { websocketUrl } from "../components/host";
import { FaServer } from "react-icons/fa";
import { MdCloudQueue } from "react-icons/md";
import { TbDatabaseImport } from "react-icons/tb";
import { PanelIcon } from "@/components/ui/panel";
import { GuestReadOnlyCurtain } from "@/components/guest-read-only-curtain";
import { StatusPill } from "@/components/ui/status";
import DataBreadcrumb from "@/features/explorer/components/data-breadcrumb";
import { type FileProgress, type PipelineLog } from "../features/data-import/ingest/types";
import { SourceCard } from "../features/data-import/ingest/source-card";
import { DestinationCard } from "../features/data-import/ingest/destination-card";
import { ActivePipelineCard } from "../features/data-import/ingest/active-pipeline-card";
import { ExecuteCard } from "../features/data-import/ingest/execute-card";
import { RunStatus } from "../features/data-import/ingest/run-status";
import { PipelineTraceCard } from "../features/data-import/ingest/pipeline-trace-card";
import { guessMimeFromExtension } from "../features/data-import/ingest/data/ingest-config";
import { sanitizeClassName } from "../features/data-import/ingest/data/class-name";
import {
  displayEmbedModel,
  displayOcrModel,
} from "../features/data-import/ingest/data/display-names";
import { frameAction } from "../features/data-import/ingest/data/frames";
import { formatTraceLine, traceEntry } from "../features/data-import/ingest/data/pipeline-trace";

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ImportDataPage() {
  const { id, userConfig } = useContext(SessionContext);
  const { isGuest } = useAuth();
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { fetchCollections } = useContext(CollectionContext);

  const [isReady, setIsReady] = useState(false);
  // mode comes from shared ModeContext — stays in sync with ModeToggle & Settings
  const { mode } = useMode();
  const { t } = useLocalization();
  const [files, setFiles] = useState<File[]>([]);
  const [collectionName, setCollectionName] = useState("");
  const [context, setContext] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  // Pipeline
  const [running, setRunning] = useState(false);
  const [percent, setPercent] = useState(0);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ total: number; duration: number } | null>(null);
  // null = not processing, true/false = vision on/off for the current page
  const [visionActive, setVisionActive] = useState<boolean | null>(null);
  // Per-file extraction progress driven by ingestion_progress WS events
  const [fileProgress, setFileProgress] = useState<FileProgress>(new Map());
  // Non-fatal warnings from the backend (0-records, model routing issues, etc.)
  const [warnings, setWarnings] = useState<string[]>([]);

  // Stack mode from shared context — stays in sync with Settings page
  const { stackMode, stackBooting, slotApplying } = useStackMode();

  // Compute model overrides from user settings so the stack toggle on this page
  // loads the same models the user configured in Settings, not start_agents.sh defaults.
  // Reads from userConfig directly (settings const is defined later after early return).
  const stackOverrides = (() => {
    const s = userConfig?.backend?.settings;
    if (!s) return undefined;
    return {
      base_model: s.LOCAL_BASE_MODEL || undefined,
      complex_model: s.LOCAL_COMPLEX_MODEL || undefined,
      ocr_model: s.LOCAL_OCR_MODEL || undefined,
    };
  })();

  // ── Pipeline Trace (debug) ────────────────────────────────────────────────
  // Records every WS event with a timestamp + summary so you can see the full
  // pipeline flow in the UI without opening DevTools.
  // All events are ALSO logged to console with [FRONTEND PIPELINE] prefix.
  const [pipelineLogs, setPipelineLogs] = useState<PipelineLog[]>([]);
  const [showPipelineLog, setShowPipelineLog] = useState(false);

  function logPipelineEvent(msg: Record<string, unknown>) {
    const entry = traceEntry(msg, new Date());
    // Console output — always visible in DevTools and SSR server logs
    console.log(`[FRONTEND PIPELINE ${formatTraceLine(entry)}`);
    setPipelineLogs((prev) => [...prev, entry]);
  }

  const wsRef = useRef<WebSocket | null>(null);
  // Cloudflare's ~100 s idle limit on client→origin WS traffic — see the onopen comment.
  const keepAliveRef = useRef<number | null>(null);
  const startTsRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id || !userConfig) return;
    setIsReady(true);
  }, [id, userConfig]);

  const isBigBrain = stackMode === "big_brain";

  // isLocal and settings must be declared BEFORE ocrAlias (which reads both).
  // Previously placed below the early return, causing a TDZ crash on every render.
  const isLocal = mode === "local";
  const settings = userConfig?.backend?.settings;

  // ── OCR combo analysis ────────────────────────────────────────────────────
  // Used to show targeted warnings in the "Active pipeline" card for non-tech users.
  const ocrAlias: string = isLocal ? settings?.LOCAL_OCR_MODEL || "" : "";

  // Solo 30B OCR models — require ocr-solo mode (Flash can't co-exist)
  // (When these are selected and user clicks Ingest, StackModeSlider auto-routes to ocr-solo)
  // 32B OCR aliases — require big_brain mode
  const ocrNeedsBigBrain = BIG_BRAIN_OCR_ALIASES.includes(ocrAlias);
  // Brain-slot text routing: text files (.txt, .csv, .md, .json) routed to port 8081
  // which is NOT started in ingestion mode → text extraction fails for these combos.
  // Images/PDFs still work via direct :8083.
  const ocrUsesBrainForText = BRAIN_SLOT_OCR_ALIASES.includes(ocrAlias);
  // DeepSeek-OCR-2 — 8k context limit (no mmproj VL, text-based doc OCR)
  const ocrIsDeepSeekOcr2 = ocrAlias === "gemini-ocr-2";
  // Currently in ingestion or ingestion-full mode
  const isIngestionMode = stackMode === "ingestion" || stackMode === "ingestion-full";

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
    // addFiles only calls stable setters; keep onDrop referentially stable for the drop zone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addFiles(incoming: File[]) {
    setFiles((prev) => {
      const names = new Set(prev.map((f) => f.name));
      return [...prev, ...incoming.filter((f) => !names.has(f.name))];
    });
    if (!collectionName && incoming[0]) {
      setCollectionName(sanitizeClassName(incoming[0].name.replace(/\.[^/.]+$/, ""), Date.now()));
    }
  }

  function removeFile(name: string) {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  }

  /**
   * Weaviate class names are [A-Z][A-Za-z0-9_]*, and the rule lives in
   * `data/class-name` — the field sanitises as you type rather than failing at
   * ingest time, and a value made only of punctuation still gets a name.
   */
  function handleCollectionNameChange(value: string) {
    setCollectionName(sanitizeClassName(value, Date.now()));
  }

  async function handleIngest() {
    if (!files.length || !collectionName.trim()) {
      showErrorToast(t("data.ingest.missingFields"), t("data.ingest.missingFieldsDesc"));
      return;
    }
    if (running) return;

    setRunning(true);
    setError(null);
    setResult(null);
    setPercent(2);
    setLabel(t("data.ingest.initialising"));
    setVisionActive(null);
    setWarnings([]);
    setPipelineLogs([]); // clear previous run's log
    startTsRef.current = Date.now();

    // Build file payloads — ALL preprocessing (PDF→text, DOCX→text, XLSX→CSV)
    // happens server-side in FilePreprocessor.ts. The frontend just sends raw bytes.
    // This eliminates all browser-side pdfjs-dist usage (and its webpack breakage).
    const filePayloads: { filename: string; content_b64: string; mime_type: string }[] = [];

    setLabel(t("data.ingest.preparingFiles"));
    setPercent(3);

    for (const file of files) {
      const b64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      // Prefer the browser-detected MIME; fall back to extension mapping
      const mime = file.type || guessMimeFromExtension(file.name);
      filePayloads.push({ filename: file.name, content_b64: b64, mime_type: mime });
    }

    setPercent(5);
    setLabel(t("data.ingest.sendingFiles", { count: filePayloads.length }));

    // The socket URL is built where the socket is opened: the rule lives in
    // `components/host`, and the click that starts a run is the only moment
    // the application needs to know where the backend lives.
    const ws = new WebSocket(websocketUrl("process_collection"));
    wsRef.current = ws;

    ws.onopen = () => {
      logPipelineEvent({
        type: "ws_open",
        message: `WebSocket opened — sending ${filePayloads.length} file(s) to backend`,
        mode,
        collection_name: collectionName,
        files: filePayloads.map((f) => `${f.filename} (${f.mime_type})`),
      });
      ws.send(
        JSON.stringify({
          type: "start",
          mode,
          user_id: id,
          collection_name: collectionName,
          context: context || collectionName,
          files: filePayloads,
        }),
      );

      // Cloudflare closes a WebSocket after ~100 s without traffic in the
      // client→origin direction (silently — no close event, no error). Progress
      // frames only travel server→client, so a long import used to hang at the
      // last percent it reached. A no-op frame every 25 s keeps it alive; the
      // backend ignores anything that is not "start".
      keepAliveRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ type: "ping" }));
          } catch {
            /* socket already gone */
          }
        }
      }, 25_000);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as Record<string, unknown>;
        // Log every WS event to the pipeline trace (visible in UI + DevTools console)
        logPipelineEvent(msg);
        const action = frameAction(msg, Date.now() - startTsRef.current);
        if (action.kind === "progress") {
          setPercent(action.percent);
          setLabel(action.label);
          // Update vision indicator only when backend tells us (pages being analyzed)
          if (action.vision !== null) setVisionActive(action.vision);
        } else if (action.kind === "warning") {
          // Non-fatal warning — model returned 0 records for a file
          setWarnings((prev) => [...prev, action.message]);
        } else if (action.kind === "file") {
          // Per-file granular progress: step = "extracting" | "parsed" | "stored"
          setFileProgress((prev) => {
            const next = new Map(prev);
            next.set(action.file, { step: action.step, count: action.count });
            return next;
          });
        } else if (action.kind === "error") {
          setError(action.message);
          setPercent(0);
          setLabel(t("data.ingest.runFailed"));
          setVisionActive(null);
          setRunning(false);
          if (keepAliveRef.current) {
            clearInterval(keepAliveRef.current);
            keepAliveRef.current = null;
          }
          ws.close();
        } else if (action.kind === "done") {
          setPercent(100);
          setLabel(t("data.ingest.runCompleted"));
          setVisionActive(null);
          setFileProgress(new Map());
          setResult({ total: action.total, duration: action.duration });
          if (action.total > 0) {
            showSuccessToast(
              t("data.ingest.importComplete"),
              `${action.total} ${t("data.ingest.recordsIngested")}`,
            );
            setTimeout(() => fetchCollections(), 1500);
          }
          setRunning(false);
          if (keepAliveRef.current) {
            clearInterval(keepAliveRef.current);
            keepAliveRef.current = null;
          }
          ws.close();
        }
      } catch {
        /* malformed frame — skip */
      }
    };

    ws.onerror = () => {
      logPipelineEvent({
        type: "ws_error",
        message: "WebSocket connection failed — is the backend running?",
      });
      setError(t("data.ingest.wsError"));
      setVisionActive(null);
      setRunning(false);
    };
  }

  function handleReset() {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
    wsRef.current?.close();
    setFiles([]);
    setCollectionName("");
    setContext("");
    setPercent(0);
    setLabel("");
    setError(null);
    setResult(null);
    setRunning(false);
    setVisionActive(null);
    setFileProgress(new Map());
    setWarnings([]);
  }

  /**
   * Stop a run without waiting for the socket: close it, clear the keep-alive,
   * and leave the card in a state the user can retry from.
   */
  function handleAbort() {
    wsRef.current?.close();
    setRunning(false);
    setPercent(0);
    setLabel(t("data.ingest.cancelled"));
    setVisionActive(null);
    setFileProgress(new Map());
    setError(t("data.ingest.cancelledMessage"));
  }

  // Model readiness — poll router :8090 when in local mode (works over SSH tunnel)
  // NOTE: must be called unconditionally BEFORE any early returns (Rules of Hooks)
  const { status: modelStatus } = useModelStatus(isLocal, 5000);

  if (!isReady) {
    return <LoadingIndicator layout="pane" />;
  }

  // Derive displayed model names — always in sync with current stackMode + settings
  // (settings is already declared above, before ocrAlias)
  const ocrModel = displayOcrModel(settings, { isLocal, isBigBrain }, t);
  const embedModel = displayEmbedModel(settings, isLocal);

  // The mode the pipeline would run in. Both layouts show it.
  const modePill = (
    <StatusPill
      tone="muted"
      icon={isLocal ? <FaServer size={12} /> : <MdCloudQueue size={14} />}
      label={isLocal ? t("data.ingest.modeLocal") : t("data.ingest.modeCloud")}
    />
  );

  return (
    <div className="relative flex flex-col w-full h-full">
      {/* Guest read-only curtain — the same freeze the Settings and the theme
          page use: importing needs a tenant the guest has no access to. */}
      {isGuest && <GuestReadOnlyCurtain />}

      <div
        className={`flex flex-col w-full h-full overflow-auto fade-in p-2 lg:p-4 ${isGuest ? "pointer-events-none select-none" : ""}`}
      >
        {/* Header. The Enviria layout has no data sub-menu in its sidebar, so
            the page carries its own trail — the reader needs the way back.
            The classic layout keeps its sub-menu and its own header. */}
        {isEnviria ? (
          <div className="mb-6 flex flex-shrink-0 flex-col gap-2 border-b border-border/50 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <DataBreadcrumb
                current={
                  <span className="flex items-center gap-2">
                    <PanelIcon className="bg-accent">
                      <TbDatabaseImport size={14} />
                    </PanelIcon>
                    {t("data.ingest.title")}
                  </span>
                }
              />
              {modePill}
            </div>
            <p className="text-sm text-secondary">{t("data.ingest.subtitle")}</p>
          </div>
        ) : (
          <div className="mb-6 flex flex-shrink-0 items-center justify-between gap-4 border-b border-border/50 py-4">
            <div className="flex items-center gap-3">
              <PanelIcon className="bg-accent">
                <TbDatabaseImport size={14} />
              </PanelIcon>
              <div>
                <p className="text-lg text-primary">{t("data.ingest.title")}</p>
                <p className="text-sm text-secondary">{t("data.ingest.subtitle")}</p>
              </div>
            </div>
            {modePill}
          </div>
        )}

        {/* 3-column grid — always 3 cols; Big Brain moved into col 03 */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <SourceCard
            files={files}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
            onDrop={onDrop}
            onPickFiles={addFiles}
            onRemove={removeFile}
            fileInputRef={fileInputRef}
          />

          <DestinationCard
            collectionName={collectionName}
            onCollectionChange={handleCollectionNameChange}
            context={context}
            onContextChange={setContext}
          >
            <ActivePipelineCard
              isLocal={isLocal}
              isBigBrain={isBigBrain}
              modelStatus={modelStatus}
              stackMode={stackMode}
              stackBooting={stackBooting}
              slotApplying={slotApplying}
              settings={settings}
              ocrModel={ocrModel}
              embedModel={embedModel}
              ocrAlias={ocrAlias}
              ocrNeedsBigBrain={ocrNeedsBigBrain}
              ocrUsesBrainForText={ocrUsesBrainForText}
              ocrIsDeepSeekOcr2={ocrIsDeepSeekOcr2}
              isIngestionMode={isIngestionMode}
            />
          </DestinationCard>

          <ExecuteCard
            isLocal={isLocal}
            stackBooting={stackBooting}
            stackMode={stackMode}
            stackOverrides={stackOverrides}
            files={files}
            collectionName={collectionName}
            running={running}
            onIngest={handleIngest}
          >
            <RunStatus
              running={running}
              percent={percent}
              label={label}
              visionActive={visionActive}
              fileProgress={fileProgress}
              error={error}
              mode={mode}
              stackMode={stackMode}
              warnings={warnings}
              result={result}
              collectionName={collectionName}
              hasFiles={files.length > 0}
              onAbort={handleAbort}
              onReset={handleReset}
            />
          </ExecuteCard>

          <PipelineTraceCard
            logs={pipelineLogs}
            showLog={showPipelineLog}
            onToggleLog={() => setShowPipelineLog((v) => !v)}
            fileCount={files.length}
            warningCount={warnings.length}
          />
        </div>
      </div>
    </div>
  );
}
