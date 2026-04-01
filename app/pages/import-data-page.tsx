"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { SessionContext } from "../components/contexts/session-context";
import { ToastContext } from "../components/contexts/toast-context";
import { CollectionContext } from "../components/contexts/collection-context";
import { LoadingSpinner } from "../components/loading/loading-spinner";
import { useMode } from "../components/contexts/mode-context";
import { useLocalization } from "../components/contexts/localization-context";
import { useAuth } from "../components/contexts/auth-context";
import { useStackMode } from "../components/contexts/stack-mode-context";
import {
  BIG_BRAIN_OCR_ALIASES,
  BRAIN_SLOT_OCR_ALIASES,
} from "../components/configuration/stack-mode-slider";
import { useModelStatus } from "../components/configuration/hooks/use-model-status";
import { host } from "../components/host";
import { FaServer } from "react-icons/fa";
import { MdCloudQueue, MdLock } from "react-icons/md";
import { TbDatabaseImport } from "react-icons/tb";
import { type FileProgress, type PipelineLog } from "../components/data-import/ingest/types";
import { SourceCard } from "../components/data-import/ingest/source-card";
import { DestinationCard } from "../components/data-import/ingest/destination-card";
import { ActivePipelineCard } from "../components/data-import/ingest/active-pipeline-card";
import { ExecuteCard } from "../components/data-import/ingest/execute-card";
import { RunStatus } from "../components/data-import/ingest/run-status";
import { PipelineTraceCard } from "../components/data-import/ingest/pipeline-trace-card";

// ─── Constants ───────────────────────────────────────────────────────────────
const ACCEPTED = ".pdf,.docx,.txt,.md,.csv,.xlsx,.jpg,.jpeg,.png";
const ACCEPT_LABEL = "PDF · DOCX · TXT · MD · CSV · XLSX · JPG · PNG";
const WS_URL = `${typeof window !== "undefined" ? host.replace(/^http/, "ws") : "ws://localhost:3000"}/ws/process_collection`;

// MIME fallback — used when file.type is empty (common for .md, .docx on some browsers)
function guessMimeFromExtension(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xls: "application/vnd.ms-excel",
    csv: "text/csv",
    txt: "text/plain",
    md: "text/markdown",
    json: "application/json",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  return map[ext] ?? "application/octet-stream";
}

// ─── User-friendly error mapping ─────────────────────────────────────────────
// Translates technical backend error messages to plain-English copy
// visible to non-technical users on the Import Data page.
function toFriendlyError(raw: string, mode: string, stackMode: string): string {
  const lower = raw.toLowerCase();

  // Big Brain not ready
  if (
    lower.includes("big brain") ||
    (stackMode === "big_brain" &&
      (lower.includes("brain") || lower.includes("not ready") || lower.includes("not running")))
  ) {
    return "🧠 Big Brain model is still loading — please wait 1–2 minutes for it to be ready, then try again.";
  }
  // OCR / image reader not running
  if (
    lower.includes("ocr vision") ||
    lower.includes("ocr slot") ||
    lower.includes(":8083") ||
    lower.includes("image reader")
  ) {
    return "📄 The image reader is not running. Switch the stack to Ingestion mode (slider above), wait for it to load, then try again.";
  }
  // Flash not running
  if (lower.includes("flash") && lower.includes("not reachable")) {
    if (stackMode === "big_brain") {
      return "🧠 Big Brain model is still loading — please wait 1–2 minutes, then try again.";
    }
    return "⚡ The processing engine is not running. Switch the stack to Ingestion mode, wait for it to load, then retry.";
  }
  // Generic "model not running / not reachable"
  if (
    lower.includes("not reachable") ||
    lower.includes("not running") ||
    lower.includes("not ready")
  ) {
    return mode === "local"
      ? "The AI model is not ready. Check the stack mode slider and wait for models to finish loading."
      : "Could not reach the AI service. Check your internet connection and API key in Settings.";
  }
  // Rate / quota errors
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")) {
    return "⏱ API rate limit reached — please wait a few seconds and try again.";
  }
  // Context length
  if (
    lower.includes("context limit") ||
    lower.includes("context length") ||
    lower.includes("too large")
  ) {
    return "📃 The document is too large to process in one go. Try uploading fewer pages at a time.";
  }
  // Timeout
  if (lower.includes("timed out") || lower.includes("timeout")) {
    return "⏳ The model took too long to respond — it may still be loading. Wait a moment and try again.";
  }
  return raw;
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ImportDataPage() {
  const { id, userConfig } = useContext(SessionContext);
  const { isGuest } = useAuth();
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { fetchCollections } = useContext(CollectionContext);

  // Mirrors backend toWeaviateClassName — Weaviate class names must start with [A-Z]
  // and contain only [A-Za-z0-9_]. No leading underscores or digits.
  const sanitizeClassName = (raw: string): string => {
    const name = raw
      .trim()
      .replace(/[^a-zA-Z0-9_]+/g, "_") // non-alphanumeric → _
      .replace(/^[_0-9]+/, "") // strip leading underscores/digits
      .slice(0, 200);
    if (!name) return `Collection_${Date.now()}`;
    return name[0].toUpperCase() + name.slice(1);
  };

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
    const s = userConfig?.backend?.settings as Record<string, unknown> | undefined;
    if (!s) return undefined;
    return {
      base_model: (s.LOCAL_BASE_MODEL as string) || undefined,
      complex_model: (s.LOCAL_COMPLEX_MODEL as string) || undefined,
      ocr_model: (s.LOCAL_OCR_MODEL as string) || undefined,
    };
  })();

  // ── Pipeline Trace (debug) ────────────────────────────────────────────────
  // Records every WS event with a timestamp + summary so you can see the full
  // pipeline flow in the UI without opening DevTools.
  // All events are ALSO logged to console with [FRONTEND PIPELINE] prefix.
  const [pipelineLogs, setPipelineLogs] = useState<PipelineLog[]>([]);
  const [showPipelineLog, setShowPipelineLog] = useState(false);

  function logPipelineEvent(msg: Record<string, unknown>) {
    const now = new Date();
    const ts =
      now.toLocaleTimeString("en-US", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }) +
      "." +
      now.getMilliseconds().toString().padStart(3, "0");

    const type = (msg.type as string) ?? "?";
    let summary = "";
    if (msg.type === "progress") {
      summary = `${msg.percent ?? 0}% — ${msg.label ?? ""}`;
    } else if (msg.type === "record") {
      const d = msg.data as Record<string, unknown> | undefined;
      summary = `cat=${d?.category ?? "?"} content_len=${String(d?.content ?? "").length}`;
    } else if (msg.type === "extraction_warning") {
      summary = String(msg.message ?? "");
    } else if (msg.type === "ingestion_progress") {
      summary = `${msg.file ?? ""} → ${msg.step ?? ""}${msg.count != null ? ` (${msg.count} rec)` : ""}`;
    } else if (msg.type === "error") {
      summary = String(msg.message ?? "");
    } else if (msg.type === "done") {
      summary = `total=${msg.total} duration=${msg.duration_s}s`;
    } else {
      summary = JSON.stringify(msg).slice(0, 100);
    }

    // Console output — always visible in DevTools and SSR server logs
    console.log(`[FRONTEND PIPELINE ${ts}] ${type.toUpperCase().padEnd(20)} │ ${summary}`);

    setPipelineLogs((prev) => [...prev, { ts, type, summary, raw: JSON.stringify(msg, null, 2) }]);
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
  const settings = userConfig?.backend?.settings as Record<string, unknown> | undefined;

  // ── OCR combo analysis ────────────────────────────────────────────────────
  // Used to show targeted warnings in the "Active pipeline" card for non-tech users.
  const ocrAlias: string = isLocal ? (settings?.LOCAL_OCR_MODEL as string) || "" : "";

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
      setCollectionName(sanitizeClassName(incoming[0].name.replace(/\.[^/.]+$/, "")));
    }
  }

  function removeFile(name: string) {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  }

  /**
   * Weaviate class names are [A-Z][A-Za-z0-9_]*, and the backend applies the
   * same rule in toWeaviateClassName — so the field sanitises as you type rather
   * than failing at ingest time.
   */
  function handleCollectionNameChange(value: string) {
    setCollectionName(sanitizeClassName(value));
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
    setLabel("Initialising…");
    setVisionActive(null);
    setWarnings([]);
    setPipelineLogs([]); // clear previous run's log
    startTsRef.current = Date.now();

    // Build file payloads — ALL preprocessing (PDF→text, DOCX→text, XLSX→CSV)
    // happens server-side in FilePreprocessor.ts. The frontend just sends raw bytes.
    // This eliminates all browser-side pdfjs-dist usage (and its webpack breakage).
    const filePayloads: { filename: string; content_b64: string; mime_type: string }[] = [];

    setLabel("Preparing files…");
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
    setLabel(`Sending ${filePayloads.length} file(s)…`);

    const ws = new WebSocket(WS_URL);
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
        const msg = JSON.parse(ev.data as string);
        // Log every WS event to the pipeline trace (visible in UI + DevTools console)
        logPipelineEvent(msg as Record<string, unknown>);
        if (msg.type === "progress") {
          setPercent(msg.percent ?? 0);
          setLabel(msg.label ?? "Processing…");
          // Update vision indicator only when backend tells us (pages being analyzed)
          if (typeof msg.vision === "boolean") {
            setVisionActive(msg.vision);
          }
        } else if (msg.type === "extraction_warning") {
          // Non-fatal warning — model returned 0 records for a file
          const warnMsg: string = msg.message ?? "No records extracted from a file";
          setWarnings((prev) => [...prev, warnMsg]);
        } else if (msg.type === "ingestion_progress") {
          // Per-file granular progress: step = "extracting" | "parsed" | "stored"
          const filename: string = msg.file ?? "";
          if (filename) {
            setFileProgress((prev) => {
              const next = new Map(prev);
              next.set(filename, { step: msg.step ?? "extracting", count: msg.count });
              return next;
            });
          }
        } else if (msg.type === "error") {
          setError(msg.message ?? "Unknown error");
          setPercent(0);
          setLabel("Error");
          setVisionActive(null);
          setRunning(false);
          if (keepAliveRef.current) {
            clearInterval(keepAliveRef.current);
            keepAliveRef.current = null;
          }
          ws.close();
        } else if (msg.type === "done") {
          const duration = (Date.now() - startTsRef.current) / 1000;
          const total = msg.total ?? 0;
          setPercent(100);
          setLabel("Completed");
          setVisionActive(null);
          setFileProgress(new Map());
          setResult({ total, duration });
          if (total > 0) {
            showSuccessToast(
              t("data.ingest.importComplete"),
              `${total} ${t("data.ingest.recordsIngested")}`,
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
    return (
      <div className="flex items-center justify-center h-full w-full">
        <LoadingSpinner size="medium" />
      </div>
    );
  }

  // Derive displayed model names — always in sync with current stackMode + settings
  // (settings is already declared above, before ocrAlias)

  /** Maps raw local model aliases → short human-readable labels for the "Active pipeline" UI. */
  const LOCAL_OCR_DISPLAY: Record<string, string> = {
    "gemini-ocr-2": "DeepSeek OCR 2",
    "gemini-1.5-pro-vision": "Qwen3-VL-8B Thinking",
    "gemini-vl-8b": "Qwen3-VL-8B",
    "gemini-vl-8b-think": "Qwen3-VL-8B Thinking",
    "gemini-vl-4b": "Qwen3-VL-4B",
    "gemini-vl-4b-think": "Qwen3-VL-4B Thinking",
    "gemini-vl-2b": "Qwen3-VL-2B",
    "gemini-vl-2b-think": "Qwen3-VL-2B Thinking",
    "gemini-vl-30b": "Qwen3-VL-30B",
    "gemini-vl-32b": "Qwen3-VL-32B Thinking",
    "gemini-big-brain": "Qwen3-VL-32B Thinking",
    // Text-only OCR aliases
    "gemini-2.5-pro": "Qwen3.5 9B",
    "gemini-1.5-pro": "DeepSeek R1 14B",
    "gemini-1.5-flash": "Qwen3.5 4B",
    "gemini-1.5-flash-8b": "Qwen3.5 2B",
    "gemini-2.5-flash-lite": "Qwen3.5 0.8B",
    // Gemma 4 — spread across all three slots (flash/brain/ocr) like any other family
    "gemma-4-e2b-flash": "Gemma 4 E2B (Flash · 4 GB)",
    "gemma-4-e4b-brain": "Gemma 4 E4B (Brain · 6 GB)",
    "gemma-4-e2b": "Gemma 4 E2B (OCR · 4 GB)",
    "gemma-4-e4b": "Gemma 4 E4B (OCR · 6 GB)",
    "gemma-4-26b": "Gemma 4 26B-A4B MoE (18 GB)",
    "gemma-4-31b": "Gemma 4 31B (20 GB)",
  };

  const LOCAL_EMBED_DISPLAY: Record<string, string> = {
    "Xenova/all-MiniLM-L6-v2": "MiniLM-L6 v2",
    "Xenova/all-mpnet-base-v2": "MPNet Base v2",
    "Xenova/gte-small": "GTE Small",
    "Xenova/paraphrase-multilingual-MiniLM-L12-v2": "Multilingual MiniLM",
    "gemini-embedding-001": "Gemini Embedding 001",
    "text-embedding-3-small": "OpenAI Embed 3 Small",
    "text-embedding-3-large": "OpenAI Embed 3 Large",
  };

  const ocrModel: string = isLocal
    ? isBigBrain
      ? (() => {
          // Brain mode uses the Complex Model — show its display name
          const raw = (settings?.LOCAL_COMPLEX_MODEL as string) || "gemini-big-brain";
          const display = LOCAL_OCR_DISPLAY[raw] ?? raw;
          return `${display} ${t("settings.models.suffixBrain")}`;
        })()
      : (() => {
          const raw = (settings?.LOCAL_OCR_MODEL as string) || "";
          if (!raw) {
            // "Auto — same as Complex model" — resolve and display the complex model
            const complexRaw = (settings?.LOCAL_COMPLEX_MODEL as string) || "gemini-1.5-flash";
            return (
              (LOCAL_OCR_DISPLAY[complexRaw] ?? complexRaw) +
              " " +
              t("settings.models.suffixSameAsComplex")
            );
          }
          return LOCAL_OCR_DISPLAY[raw] ?? raw;
        })()
    : (settings?.CLOUD_OCR_MODEL as string) ||
      (settings?.CLOUD_COMPLEX_MODEL as string) ||
      "Gemini 2.5 Pro";

  const embedModel: string = isLocal
    ? (() => {
        const raw = (settings?.LOCAL_EMBED_MODEL as string) || "Xenova/all-MiniLM-L6-v2";
        return LOCAL_EMBED_DISPLAY[raw] ?? raw.replace("Xenova/", "");
      })()
    : (() => {
        const raw = (settings?.CLOUD_EMBED_MODEL as string) || "gemini-embedding-001";
        return LOCAL_EMBED_DISPLAY[raw] ?? raw;
      })();

  return (
    <div className="relative flex flex-col w-full h-full">
      {/* Guest read-only curtain — same treatment as the Settings page: a frost
          that blurs and eats pointer events, with the banner pinned above it so
          the explanation stays crisp. Importing needs a tenant the guest has no
          access to, so the whole pipeline is disabled. */}
      {isGuest && (
        <>
          <div aria-hidden className="absolute inset-0 z-20 bg-background/60 backdrop-blur-xl" />
          <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-center gap-2 border-b border-accent/25 bg-accent/10 px-4 py-2.5">
            <MdLock className="h-4 w-4 shrink-0 text-accent" />
            <p className="text-sm font-medium text-accent">{t("settings.guestReadOnly")}</p>
          </div>
        </>
      )}

      <div
        className={`flex flex-col w-full h-full overflow-auto fade-in p-2 lg:p-4 ${isGuest ? "pointer-events-none select-none" : ""}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 py-4 flex-shrink-0 border-b border-foreground mb-6">
          <div className="flex items-center gap-3">
            <div className="h-7 w-7 bg-alt_color_a rounded-md flex items-center justify-center">
              <TbDatabaseImport className="text-background" size={14} />
            </div>
            <div>
              <p className="text-primary text-lg">{t("data.ingest.title")}</p>
              <p className="text-sm text-secondary">{t("data.ingest.subtitle")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 border border-foreground rounded-md text-sm font-medium text-secondary">
            {isLocal ? <FaServer size={12} /> : <MdCloudQueue size={14} />}
            <span>{isLocal ? t("data.ingest.modeLocal") : t("data.ingest.modeCloud")}</span>
          </div>
        </div>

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
            accept={ACCEPTED}
            acceptLabel={ACCEPT_LABEL}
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
              ocrDisplay={LOCAL_OCR_DISPLAY}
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
            mimeOf={guessMimeFromExtension}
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
              friendlyError={toFriendlyError}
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
