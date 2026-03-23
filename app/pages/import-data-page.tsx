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
import StackModeSlider, {
  BIG_BRAIN_OCR_ALIASES,
  BRAIN_SLOT_OCR_ALIASES,
} from "../components/configuration/stack-mode-slider";
import { useModelStatus } from "../components/configuration/hooks/use-model-status";
import SlotStatusRow from "../components/configuration/slot-status-row";
import LoadingDots from "../components/configuration/loading-dots";
import { host } from "../components/host";
import { FaServer } from "react-icons/fa";
import { MdCloudQueue, MdLock } from "react-icons/md";
import { IoCloudUploadOutline } from "react-icons/io5";
import { TbDatabaseImport } from "react-icons/tb";
import { BsEye, BsEyeSlash } from "react-icons/bs";
import { SettingCard, SettingGroup } from "../components/configuration/setting-components";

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

// ─── Progress bar ─────────────────────────────────────────────────────────────
function ProgressBar({
  percent,
  label,
  visionActive,
  visionOnLabel,
  visionOffLabel,
}: {
  percent: number;
  label: string;
  visionActive: boolean | null;
  visionOnLabel?: string;
  visionOffLabel?: string;
}) {
  const done = percent >= 100;
  return (
    <div style={{ marginTop: "12px" }}>
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <span className="text-sm font-semibold text-primary truncate">{label}</span>
        <div className="flex items-center gap-2 shrink-0">
          {/* Vision indicator — only shown while actively processing pages */}
          {visionActive !== null && (
            <span
              className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-all ${
                visionActive
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-foreground bg-background text-secondary"
              }`}
            >
              {visionActive ? <BsEye size={11} /> : <BsEyeSlash size={11} />}
              <span>{visionActive ? (visionOnLabel ?? "Vision") : (visionOffLabel ?? "Text")}</span>
            </span>
          )}
          <span className={`text-sm font-mono ${done ? "text-accent" : "text-highlight"}`}>
            {percent}%
          </span>
        </div>
      </div>
      <div className="w-full h-[3px] rounded-sm overflow-hidden bg-foreground">
        <div
          className={`h-full rounded-sm ${done ? "bg-gradient-to-r from-accent to-accent/60" : "bg-gradient-to-r from-highlight to-accent"}`}
          style={{
            width: `${percent}%`,
            boxShadow: done
              ? "0 0 10px hsl(var(--accent) / 0.4)"
              : "0 0 10px hsl(var(--highlight) / 0.4)",
            transition: "width 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        />
      </div>
    </div>
  );
}

// ─── Result card ──────────────────────────────────────────────────────────────
function ResultCard({
  total,
  duration,
  collectionName,
  onClose,
  t,
}: {
  total: number;
  duration: number;
  collectionName: string;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const hasRecords = total > 0;
  return (
    <div className="mt-4 flex flex-col gap-0 border border-foreground rounded-md overflow-hidden">
      <div
        className={`flex items-center justify-between px-4 py-3 border-b border-foreground ${hasRecords ? "bg-background_alt" : "bg-background"}`}
      >
        <span className={`font-bold text-sm ${hasRecords ? "text-primary" : "text-secondary"}`}>
          {hasRecords
            ? `✓ ${total} ${t("data.ingest.recordsIngested")}`
            : t("data.ingest.noRecordsExtracted")}
        </span>
        <button
          onClick={onClose}
          className="text-xs px-3 py-1 rounded border border-foreground text-secondary hover:text-primary transition-colors bg-background"
        >
          {t("data.ingest.reset")}
        </button>
      </div>
      <div className="px-4 py-3 bg-background_alt">
        {hasRecords ? (
          <p className="text-sm text-secondary">
            {t("data.ingest.storedIn")}{" "}
            <span className="text-primary font-mono">{collectionName}</span> ·{" "}
            <span className="text-primary font-semibold">{duration.toFixed(1)}s</span>
          </p>
        ) : (
          <p className="text-sm text-secondary">
            {t("data.ingest.pipelineCompleted")}{" "}
            <span className="text-primary font-semibold">{duration.toFixed(1)}s</span> —{" "}
            {t("data.ingest.noRecordsDesc")}
          </p>
        )}
      </div>
    </div>
  );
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
  const [fileProgress, setFileProgress] = useState<Map<string, { step: string; count?: number }>>(
    new Map(),
  );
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
  const [pipelineLogs, setPipelineLogs] = useState<
    Array<{ ts: string; type: string; summary: string; raw: string }>
  >([]);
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
          {/* 01 / Source */}
          <SettingCard>
            <SettingGroup>
              <div>
                <p className="text-secondary text-xs font-bold uppercase tracking-widest">
                  {t("data.ingest.stepSource")}
                </p>
                <p className="text-primary text-base mt-0.5">{t("data.ingest.uploadFiles")}</p>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed py-6 cursor-pointer transition-all
                ${isDragging ? "border-highlight bg-highlight/5" : "border-foreground hover:border-secondary"}`}
              >
                <IoCloudUploadOutline size={24} className="text-secondary" />
                <span className="text-xs text-secondary text-center">
                  {t("data.ingest.clickOrDrop")}
                </span>
                <span className="text-xs text-secondary opacity-50">{ACCEPT_LABEL}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  hidden
                  multiple
                  accept={ACCEPTED}
                  onChange={(e) => e.target.files && addFiles(Array.from(e.target.files))}
                />
              </div>

              {files.length > 0 && (
                <div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
                  {files.map((f) => (
                    <div
                      key={f.name}
                      className="flex items-center gap-2 text-xs border border-foreground rounded px-2.5 py-1.5 bg-background"
                    >
                      <span className="truncate text-secondary flex-1">{f.name}</span>
                      <span className="text-secondary opacity-50 shrink-0">
                        {(f.size / 1024).toFixed(0)} KB
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(f.name);
                        }}
                        className="text-secondary opacity-40 hover:opacity-100 transition-opacity shrink-0 ml-1"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </SettingGroup>
          </SettingCard>

          {/* 02 / Destination */}
          <SettingCard>
            <SettingGroup>
              <div>
                <p className="text-secondary text-xs font-bold uppercase tracking-widest">
                  {t("data.ingest.stepDest")}
                </p>
                <p className="text-primary text-base mt-0.5">{t("data.ingest.targetCollection")}</p>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-xs text-secondary">{t("data.ingest.collectionName")}</p>
                <input
                  type="text"
                  value={collectionName}
                  onChange={(e) => setCollectionName(sanitizeClassName(e.target.value))}
                  placeholder={t("data.ingest.collectionNamePlaceholder")}
                  className="w-full px-3 py-2 text-sm bg-background border border-foreground rounded-md text-primary placeholder-secondary focus:outline-none focus:border-secondary transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-xs text-secondary">
                  {t("data.ingest.contextLabel")}{" "}
                  <span className="opacity-50">{t("data.ingest.contextLabelOptional")}</span>
                </p>
                <input
                  type="text"
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  placeholder={t("data.ingest.contextLabelPlaceholder")}
                  className="w-full px-3 py-2 text-sm bg-background border border-foreground rounded-md text-primary placeholder-secondary focus:outline-none focus:border-secondary transition-colors"
                />
              </div>

              {/* Active model read-out — always synced to stackMode + settings + live readiness */}
              <div className="flex flex-col gap-1 border border-foreground rounded px-3 py-2.5">
                <p className="text-xs font-semibold text-secondary uppercase tracking-wider mb-0.5">
                  {t("data.ingest.activePipeline")}
                </p>

                {/* Big Brain mode notice */}
                {isLocal && isBigBrain && (
                  <p className="text-[11px] text-purple-400/80 mb-1 leading-snug">
                    {t("data.ingest.brainModeNote")}
                  </p>
                )}

                {/* Router unreachable hint (non-big-brain) */}
                {isLocal &&
                  !isBigBrain &&
                  modelStatus?.mode === "local" &&
                  modelStatus.router_reachable === false && (
                    <p className="text-[11px] text-amber-500/60 mb-1 leading-snug">
                      {t("data.ingest.routerUnreachable")}
                    </p>
                  )}

                {/* Extraction row */}
                {isBigBrain ? (
                  <SlotStatusRow
                    variant="user"
                    label={t("settings.models.slotRoleExtraction")}
                    ready={modelStatus?.slots?.brain?.ready ?? false}
                    model={ocrModel}
                    loading={
                      isLocal && (stackBooting || slotApplying) && !modelStatus?.slots?.brain?.ready
                    }
                  />
                ) : isLocal && (stackMode === "conversation" || stackMode === "flash") ? (
                  <SlotStatusRow
                    variant="user"
                    label={t("settings.models.slotRoleExtraction")}
                    ready={modelStatus?.slots?.brain?.ready ?? false}
                    model={(() => {
                      const raw = (settings?.LOCAL_COMPLEX_MODEL as string) || "gemini-1.5-flash";
                      return (
                        (LOCAL_OCR_DISPLAY[raw] ?? raw) + " " + t("settings.models.suffixComplex")
                      );
                    })()}
                    loading={
                      isLocal && (stackBooting || slotApplying) && !modelStatus?.slots?.brain?.ready
                    }
                  />
                ) : (
                  <SlotStatusRow
                    variant="user"
                    label={t("settings.models.slotRoleExtraction")}
                    ready={!isLocal || (modelStatus?.slots?.ocr?.ready ?? false)}
                    model={ocrModel}
                    loading={
                      isLocal && (stackBooting || slotApplying) && !modelStatus?.slots?.ocr?.ready
                    }
                  />
                )}

                {/* Embedding row */}
                <SlotStatusRow
                  variant="user"
                  label={t("settings.models.slotRoleEmbedding")}
                  ready={true}
                  model={embedModel}
                />

                {/* Processing row */}
                {isLocal && (
                  <SlotStatusRow
                    variant="user"
                    label={t("settings.models.slotRoleProcessing")}
                    ready={modelStatus?.slots?.flash?.ready ?? false}
                    model={
                      modelStatus?.slots?.flash?.ready
                        ? (modelStatus.slots.flash?.model ??
                          LOCAL_OCR_DISPLAY[
                            (settings?.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash"
                          ] ??
                          "Qwen3.5 4B")
                        : (LOCAL_OCR_DISPLAY[
                            (settings?.LOCAL_BASE_MODEL as string) || "gemini-1.5-flash"
                          ] ?? "Qwen3.5 4B")
                    }
                    loading={(stackBooting || slotApplying) && !modelStatus?.slots?.flash?.ready}
                    notApplicable={stackMode === "ocr-solo" || stackMode === "big_brain"}
                  />
                )}

                {/* Combo warnings */}
                {isLocal && !isBigBrain && (
                  <>
                    {isIngestionMode && ocrUsesBrainForText && (
                      <p className="text-[11px] text-amber-400/80 mt-1.5 leading-snug">
                        ⚠️ <strong>Text files</strong> (.txt, .csv, .md) won&apos;t extract in
                        Ingest mode
                        {ocrAlias === "" ? " with the default OCR model" : ` with "${ocrAlias}"`}.
                        Switch to <strong>Chat mode</strong> for text-only documents, or pick a
                        vision OCR model (e.g. VL-8B).
                      </p>
                    )}
                    {stackMode === "ocr-solo" && (
                      <p className="text-[11px] text-green-400/70 mt-1.5 leading-snug">
                        📡 <strong>Solo OCR mode</strong> — only the vision model is running (~18
                        GB). Flash is not loaded. Text formatting and post-processing are handled by
                        the OCR model directly.
                      </p>
                    )}
                    {ocrNeedsBigBrain && (
                      <p className="text-[11px] text-purple-400/80 mt-1.5 leading-snug">
                        🧠 Your OCR model requires <strong>Brain mode</strong>
                        (32B model needs the full VRAM). Click the <strong>Brain</strong> button in
                        the slider above, or choose a smaller OCR model.
                      </p>
                    )}
                    {ocrIsDeepSeekOcr2 && (
                      <p className="text-[11px] text-blue-400/60 mt-1.5 leading-snug">
                        📄 <strong>DeepSeek OCR 2</strong> is optimised for scanned documents but
                        has an 8k context limit — very long pages may be cut off.
                      </p>
                    )}
                  </>
                )}

                <p className="text-xs text-secondary opacity-40 mt-1">
                  {t("data.ingest.settingsModelsLink")}
                </p>
              </div>
            </SettingGroup>
          </SettingCard>

          {/* 03 / Execute */}
          <SettingCard>
            <SettingGroup>
              <div>
                <p className="text-secondary text-xs font-bold uppercase tracking-widest">
                  {t("data.ingest.stepExecute")}
                </p>
                <p className="text-primary text-base mt-0.5">{t("data.ingest.runPipeline")}</p>
              </div>

              {/* Stack mode slider — local only */}
              {isLocal && <StackModeSlider compact overrides={stackOverrides} />}

              {/* Slot readiness guard */}
              {isLocal && stackBooting && (
                <div className="flex items-center gap-2 text-xs text-secondary py-1">
                  <LoadingDots />
                  <span>{t("data.ingest.waitingModels")}</span>
                </div>
              )}

              {(() => {
                const TEXT_MIMES = new Set([
                  "text/plain",
                  "text/markdown",
                  "text/csv",
                  "application/json",
                ]);
                const PDF_MIME = "application/pdf";
                const allFilesAreText =
                  files.length > 0 &&
                  files.every((f) => {
                    const mime = f.type || guessMimeFromExtension(f.name);
                    return TEXT_MIMES.has(mime);
                  });
                const hasNonTextFiles = files.some((f) => {
                  const mime = f.type || guessMimeFromExtension(f.name);
                  return !TEXT_MIMES.has(mime);
                });
                const allFilesArePdfOrText =
                  files.length > 0 &&
                  files.every((f) => {
                    const mime = f.type || guessMimeFromExtension(f.name);
                    return TEXT_MIMES.has(mime) || mime === PDF_MIME;
                  });
                const hasPdfInChatMode =
                  isLocal &&
                  (stackMode === "conversation" || stackMode === "flash") &&
                  files.some((f) => (f.type || guessMimeFromExtension(f.name)) === PDF_MIME);
                const hasImageFiles = files.some((f) => {
                  const mime = f.type || guessMimeFromExtension(f.name);
                  return mime.startsWith("image/");
                });
                const showSoftWarning =
                  isLocal &&
                  !stackBooting &&
                  allFilesAreText &&
                  stackMode !== "ingestion" &&
                  stackMode !== "ingestion-full" &&
                  stackMode !== "big_brain";
                const safeToIngest =
                  !isLocal ||
                  (!stackBooting &&
                    (allFilesAreText ||
                      (allFilesArePdfOrText &&
                        (stackMode === "conversation" || stackMode === "flash")) ||
                      stackMode === "ingestion" ||
                      stackMode === "ingestion-full" ||
                      stackMode === "ocr-solo" ||
                      stackMode === "big_brain"));
                return (
                  <>
                    {showSoftWarning && (
                      <p className="text-[11px] text-amber-400/80 leading-snug">
                        ⚠️ Text files only — processing in <strong>{stackMode}</strong> mode.
                        Quality may be lower than Ingestion mode, but import is allowed.
                      </p>
                    )}
                    {hasPdfInChatMode && (
                      <p className="text-[11px] text-amber-400/80 leading-snug">
                        ⚠️ PDF in <strong>{stackMode}</strong> mode — text will be extracted via
                        pdf-parse (no vision). Switch to <strong>Ingestion</strong> mode for
                        image-based PDF pages.
                      </p>
                    )}
                    {isLocal && !safeToIngest && hasImageFiles && (
                      <p className="text-[11px] text-red-400/80 leading-snug">
                        🔴 Images require the OCR slot — switch to <strong>Ingestion</strong> mode.
                      </p>
                    )}
                    {isLocal && !safeToIngest && !hasImageFiles && hasNonTextFiles && (
                      <p className="text-[11px] text-red-400/80 leading-snug">
                        🔴 Images/PDFs require Ingestion mode and a running OCR slot.
                      </p>
                    )}
                    <button
                      onClick={handleIngest}
                      disabled={running || !files.length || !collectionName.trim() || !safeToIngest}
                      title={
                        !safeToIngest
                          ? isLocal && stackBooting
                            ? t("data.ingest.modelsStillLoading")
                            : t("data.ingest.modelsRequireIngest")
                          : undefined
                      }
                      className="w-full py-2 text-sm font-semibold rounded-md border border-highlight text-highlight hover:bg-highlight/10 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {running
                        ? t("data.ingest.ingesting")
                        : isLocal && stackBooting
                          ? t("data.ingest.modelsLoading")
                          : t("data.ingest.analyseIngest")}
                    </button>
                  </>
                );
              })()}

              {/* Progress + vision indicator */}
              {(running || (percent > 0 && !result && !error)) && (
                <ProgressBar
                  percent={percent}
                  label={label}
                  visionActive={visionActive}
                  visionOnLabel={t("data.ingest.visionOn")}
                  visionOffLabel={t("data.ingest.visionOff")}
                />
              )}

              {/* Abort button */}
              {running && (
                <button
                  onClick={() => {
                    wsRef.current?.close();
                    setRunning(false);
                    setPercent(0);
                    setLabel(t("data.ingest.cancelled"));
                    setVisionActive(null);
                    setFileProgress(new Map());
                    setError(t("data.ingest.cancelledMessage"));
                  }}
                  className="w-full py-1.5 text-xs font-medium rounded-md border border-error/60 text-error hover:bg-error/10 transition-all"
                >
                  {t("data.ingest.stopIngestion")}
                </button>
              )}

              {/* Per-file extraction status rows */}
              {running && fileProgress.size > 0 && (
                <div className="flex flex-col gap-0.5 mt-1">
                  {Array.from(fileProgress.entries()).map(([filename, fp]) => {
                    const shortName = filename.length > 40 ? `…${filename.slice(-37)}` : filename;
                    const isDone = fp.step === "parsed" || fp.step === "stored";
                    const icon = fp.step === "extracting" ? "⏳" : fp.count === 0 ? "⚠️" : "✓";
                    const countLabel =
                      fp.step === "parsed" && fp.count !== undefined
                        ? ` · ${fp.count} record${fp.count === 1 ? "" : "s"}`
                        : "";
                    return (
                      <div
                        key={filename}
                        className={`flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded ${isDone ? "text-secondary" : "text-secondary/70"}`}
                      >
                        <span className="shrink-0">{icon}</span>
                        <span className="truncate">{shortName}</span>
                        <span className="shrink-0 opacity-60">{countLabel}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {error && (
                <div className="flex flex-col gap-1 border border-foreground rounded px-3 py-2.5">
                  <p className="text-xs font-semibold text-primary">
                    {t("data.ingest.somethingWrong")}
                  </p>
                  <p className="text-xs text-secondary">
                    {toFriendlyError(error, mode, stackMode)}
                  </p>
                </div>
              )}

              {/* Extraction warnings */}
              {warnings.length > 0 && (
                <div className="flex flex-col gap-1 border border-amber-500/30 rounded px-3 py-2.5 bg-amber-500/5">
                  <p className="text-[11px] font-semibold text-amber-400/80 uppercase tracking-wide">
                    {t("data.ingest.extractionWarnings")}
                  </p>
                  {warnings.map((w, i) => (
                    <p key={i} className="text-[11px] text-amber-300/70 leading-snug">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              {result && (
                <ResultCard
                  total={result.total}
                  duration={result.duration}
                  collectionName={collectionName}
                  onClose={handleReset}
                  t={t}
                />
              )}

              {(files.length > 0 || error) && !running && !result && (
                <button
                  onClick={handleReset}
                  className="text-xs text-secondary opacity-50 hover:opacity-100 transition-opacity underline text-left"
                >
                  {t("data.ingest.reset")}
                </button>
              )}
            </SettingGroup>
          </SettingCard>

          {/* Pipeline Trace debug panel */}
          {pipelineLogs.length > 0 && (
            <SettingCard>
              <SettingGroup>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-secondary uppercase tracking-wide">
                      {t("data.ingest.pipelineTrace")}
                    </span>
                    <span className="text-[10px] text-secondary/50 bg-background_alt px-1.5 py-0.5 rounded">
                      {pipelineLogs.length} {t("data.ingest.events")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const text = pipelineLogs
                          .map((l) => `[${l.ts}] ${l.type.toUpperCase().padEnd(20)} │ ${l.summary}`)
                          .join("\n");
                        navigator.clipboard?.writeText(text).catch(() => {});
                      }}
                      className="text-[10px] text-secondary/60 hover:text-secondary transition-colors"
                      title="Copy plain text log"
                    >
                      {t("data.ingest.copy")}
                    </button>
                    <button
                      onClick={() => setShowPipelineLog((v) => !v)}
                      className="text-[10px] text-secondary/60 hover:text-secondary transition-colors"
                    >
                      {showPipelineLog ? t("data.ingest.hide") : t("data.ingest.show")}
                    </button>
                  </div>
                </div>

                {showPipelineLog && (
                  <div
                    className="mt-2 max-h-64 overflow-y-auto rounded border border-foreground bg-black/30 p-2 font-mono"
                    style={{ fontSize: "10px", lineHeight: "1.5" }}
                  >
                    {pipelineLogs.map((log, i) => {
                      const isError = log.type === "error" || log.type === "ws_error";
                      const isWarn = log.type === "extraction_warning";
                      const isDone = log.type === "done";
                      const isRecord = log.type === "record";
                      const isOpen = log.type === "ws_open";
                      const typeColor = isError
                        ? "text-red-400"
                        : isWarn
                          ? "text-amber-400"
                          : isDone
                            ? "text-emerald-400"
                            : isRecord
                              ? "text-blue-400/70"
                              : isOpen
                                ? "text-emerald-300/70"
                                : "text-secondary/70";
                      return (
                        <div key={i} className="flex gap-2 py-[1px] border-b border-white/5">
                          <span className="text-secondary/30 shrink-0 w-24">{log.ts}</span>
                          <span className={`shrink-0 w-28 ${typeColor}`}>
                            {log.type.toUpperCase()}
                          </span>
                          <span className="text-primary/70 truncate">{log.summary}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Quick counters row */}
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-[10px] text-secondary/60">
                  <span>
                    {t("data.ingest.filesSent")}:{" "}
                    <span className="text-secondary">
                      {pipelineLogs.find((l) => l.type === "ws_open") ? String(files.length) : "—"}
                    </span>
                  </span>
                  <span>
                    {t("data.ingest.recordsExtractedLabel")}:{" "}
                    <span className="text-secondary">
                      {pipelineLogs.filter((l) => l.type === "record").length || "—"}
                    </span>
                  </span>
                  <span>
                    {t("data.ingest.storedLabel")}:{" "}
                    <span className="text-secondary">
                      {(() => {
                        const done = pipelineLogs.find((l) => l.type === "done");
                        if (!done) return "—";
                        const m = done.summary.match(/total=(\d+)/);
                        return m ? m[1] : "?";
                      })()}
                    </span>
                  </span>
                  <span>
                    {t("data.ingest.warningsLabel")}:{" "}
                    <span className={warnings.length > 0 ? "text-amber-400" : "text-secondary"}>
                      {warnings.length || "0"}
                    </span>
                  </span>
                  {pipelineLogs.find((l) => l.type === "done") && (
                    <span>
                      {t("data.ingest.durationLabel")}:{" "}
                      <span className="text-secondary">
                        {(() => {
                          const done = pipelineLogs.find((l) => l.type === "done");
                          const m = done?.summary.match(/duration=([\d.]+)s/);
                          return m ? `${m[1]}s` : "?";
                        })()}
                      </span>
                    </span>
                  )}
                </div>
              </SettingGroup>
            </SettingCard>
          )}
        </div>
      </div>
    </div>
  );
}
