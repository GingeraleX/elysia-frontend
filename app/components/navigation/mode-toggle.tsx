"use client";

import React, { useCallback, useContext } from "react";
import { motion } from "framer-motion";
import { useMode } from "@/app/components/contexts/mode-context";
import { getModeStatus, SystemMode } from "@/lib/api/mode-toggle";
import { ToastContext } from "@/app/components/contexts/toast-context";
import { Cloud, HardDrive, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ModeToggle — Fast switch between Cloud (Online) and Local (Offline/Safe) mode.
 * Lives in the sidebar header, in the row beside the wordmark.
 *
 * Deliberately a tiny icon-only segmented control (~56×24px). Both layout
 * presets now place it in a ROW next to the brand — the default one also carries
 * the collapse trigger there — so it must never claim the sidebar's width. The
 * old version carried w-full and two lines of label per option, which overlapped
 * the brand. So: no w-full, shrink-0, and the wording moved into title/aria-label.
 * A 1px border is kept in both states so the active tint can't shift the box.
 *
 * When switching TO cloud mode, checks if any cloud API key is configured on
 * the backend. If none found, shows a warning toast directing the user to Settings.
 *
 * Reads from and writes to ModeContext so every other subscriber
 * (ModelsSection, ImportDataPage, etc.) updates in the same render cycle.
 */
export default function ModeToggle() {
  const { mode, switching, switchMode } = useMode();
  const { showWarningToast } = useContext(ToastContext);

  const handleSelect = useCallback(
    async (targetMode: SystemMode) => {
      if (targetMode === mode || switching) return;

      const ok = await switchMode(targetMode);
      if (ok && targetMode === "cloud") {
        // Check if any cloud API key is configured — warn if not.
        try {
          const status = await getModeStatus();
          if (!status.has_cloud_api_keys) {
            showWarningToast(
              "⚠️ Nessuna API key configurata",
              "Hai attivato la modalità cloud ma non è impostata nessuna API key. Vai in Impostazioni → API Keys per aggiungerne una.",
            );
          }
        } catch {
          // Non-fatal — key check failed, skip reminder
        }
      }
    },
    [mode, switching, switchMode, showWarningToast],
  );

  const isLocal = mode === "local";

  return (
    <div
      role="group"
      aria-label={isLocal ? "Offline · Locale" : "Online · Cloud"}
      title={
        isLocal
          ? "Modalità offline locale: i modelli girano sul computer o sulla rete locale"
          : "Modalità online cloud: usa provider AI esterni tramite internet"
      }
      className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-border/60 bg-background_alt/30 p-0.5"
    >
      <motion.button
        type="button"
        onClick={() => handleSelect("local")}
        disabled={switching}
        aria-pressed={isLocal}
        aria-label="Offline — Locale"
        title="Offline · Locale"
        className={cn(
          "grid h-6 w-6 place-items-center rounded-[5px] border transition-colors",
          "disabled:cursor-not-allowed disabled:opacity-60",
          isLocal
            ? "border-accent/50 bg-accent/15 text-accent"
            : "border-transparent text-secondary hover:bg-foreground/50 hover:text-primary",
        )}
        whileTap={{ scale: switching ? 1 : 0.9 }}
      >
        <HardDrive className="h-3.5 w-3.5" strokeWidth={2.2} />
      </motion.button>

      <motion.button
        type="button"
        onClick={() => handleSelect("cloud")}
        disabled={switching}
        aria-pressed={!isLocal}
        aria-label="Online — Cloud"
        title="Online · Cloud"
        className={cn(
          "grid h-6 w-6 place-items-center rounded-[5px] border transition-colors",
          "disabled:cursor-not-allowed disabled:opacity-60",
          !isLocal
            ? "border-highlight/50 bg-highlight/15 text-highlight"
            : "border-transparent text-secondary hover:bg-foreground/50 hover:text-primary",
        )}
        whileTap={{ scale: switching ? 1 : 0.9 }}
      >
        {switching ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.2} />
        ) : (
          <Cloud className="h-3.5 w-3.5" strokeWidth={2.2} />
        )}
      </motion.button>
    </div>
  );
}
