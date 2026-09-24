"use client";

/**
 * SlotStatusRow — unified slot status indicator used in BOTH:
 *   - Settings → Models → GPU Stack Status card   (variant="dev")
 *   - Import Data → Active pipeline card           (variant="user")
 *
 * The dot is the shared status dot, so the three states the application knows
 * — ready, waking up, not running — are the same three everywhere and follow
 * the theme rather than a palette.
 *
 * variant="dev"  → shows port label (e.g. "Router :8090") + GGUF model name
 * variant="user" → shows friendly role label (e.g. "Extraction") + short name
 */
import React from "react";
import { LoadingIndicator } from "@/components/loading/loading-indicator";
import { StatusDot, type StatusState } from "@/components/ui/status";
import { useLocalization } from "@/contexts/localization-context";

export interface SlotStatusRowProps {
  /** Display label — e.g. "Flash  :8082" (dev) or "Extraction" (user) */
  label: string;
  /** Whether the slot is currently ready (model loaded and responding). */
  ready: boolean;
  /** Model name / display string shown when ready. */
  model?: string;
  /**
   * True while a stack restart or slot-swap is in progress.
   * Shows the shared loading indicator instead of "Not running".
   */
  loading?: boolean;
  /**
   * True when the slot is intentionally not started in the current mode.
   * e.g. Brain in ingestion mode.  Shows a dimmed dash, not "Not running".
   */
  notApplicable?: boolean;
  /** "dev" shows more detail; "user" shows friendly minimal display. */
  variant?: "dev" | "user";
  /** Optional Tailwind classes applied to the row wrapper. */
  className?: string;
  /**
   * True when CUDA 13.2 is detected on this slot's llama-server.
   * Shows a warning badge — CUDA 13.2 causes garbled GGUF output.
   */
  cudaWarning?: boolean;
  /** CUDA version string reported by the slot's /props endpoint. */
  cudaVersion?: string | null;
}

/**
 * The state of the slot, as the shared status dot understands it.
 *
 * It is a function of the three flags rather than a class list at the call
 * site: the dot and the words beside it must always agree, and the only way to
 * guarantee that is to derive both from one answer.
 */
function slotState(ready: boolean, loading: boolean, notApplicable: boolean): StatusState {
  if (notApplicable) return "inactive";
  if (ready) return "ready";
  if (loading) return "loading";
  return "idle";
}

export default function SlotStatusRow({
  label,
  ready,
  model,
  loading = false,
  notApplicable = false,
  variant = "dev",
  className = "",
  cudaWarning = false,
  cudaVersion,
}: SlotStatusRowProps) {
  const { t } = useLocalization();

  const state = slotState(ready, loading, notApplicable);

  // Status text / content — one answer, drawn by both variants.
  let statusContent: React.ReactNode;
  if (notApplicable) {
    statusContent = <span className="text-xs text-secondary/30">—</span>;
  } else if (loading && !ready) {
    // Booting: no label of its own, so the shared indicator carries the wait.
    statusContent = <LoadingIndicator size="xs" />;
  } else if (ready) {
    const displayName = model ?? t("settings.models.slotReady");
    statusContent = (
      <span className="truncate font-mono text-xs text-primary" title={displayName}>
        {displayName}
      </span>
    );
  } else {
    // Not running
    statusContent = (
      <span className="text-xs text-secondary/50">{t("settings.models.slotNotRunning")}</span>
    );
  }

  if (variant === "user") {
    // Compact user-facing row: dot on left, label, status text on right
    return (
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        <span className="shrink-0 text-xs text-secondary">{label}</span>
        <div className="flex max-w-[58%] items-center gap-1.5">
          {/* Show dot only in local mode (meaningful) */}
          <StatusDot state={state} />
          <span className="truncate text-right">{statusContent}</span>
        </div>
      </div>
    );
  }

  // Dev variant: wider label column, full status content
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className="flex items-center gap-2">
        <StatusDot state={state} />
        <span className="w-24 shrink-0 text-xs text-secondary">{label}</span>
        {statusContent}
      </div>
      {cudaWarning && (
        <div className="ml-8 flex items-center gap-1 text-[10px] leading-snug text-error">
          <span>{t("settings.models.cudaWarning", { version: cudaVersion ?? "" })}</span>
          <a
            href="https://unsloth.ai/docs/get-started/requirements"
            target="_blank"
            rel="noreferrer"
            className="underline opacity-70 hover:opacity-100"
          >
            {t("settings.models.cudaUpgrade")}
          </a>
        </div>
      )}
    </div>
  );
}
