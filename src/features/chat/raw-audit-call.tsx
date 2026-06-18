"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, TriangleAlert } from "lucide-react";

import type { RawAuditCall } from "@/lib/api/get-raw-audit";
import { useLocalization } from "@/contexts/localization-context";
import { formatDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";

/**
 * One model call of the turn: what it was for, where it went, and — once
 * opened — the request it sent and the response it got back.
 *
 * Collapsed by default because a turn makes several calls and the bodies are
 * long. The header answers the question the reader usually has ("which model
 * was this, and did it fail?") without opening anything, so the failure is
 * visible even when the bodies are not.
 */
const RawAuditCallBlock = ({ call }: { call: RawAuditCall }) => {
  const { t } = useLocalization();
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded border border-foreground/10 bg-background/40">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-[11px] text-secondary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 rounded"
      >
        {open ? (
          <ChevronDown className="h-3 w-3 shrink-0" strokeWidth={2} />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0" strokeWidth={2} />
        )}
        <span className="font-medium uppercase tracking-wide text-primary/80">{call.kind}</span>
        <span className="truncate">{call.model}</span>
        <span className="text-secondary/60">·</span>
        <span className="truncate text-secondary/70">{call.provider}</span>
        <span className="ml-auto shrink-0 tabular-nums text-secondary/50">
          {formatDuration(call.duration_ms)}
        </span>
      </button>

      {call.error && (
        <p className="flex items-start gap-1.5 px-2 pb-1.5 text-[10.5px] text-highlight/80">
          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={2} />
          <span className="break-words">{call.error}</span>
        </p>
      )}

      {open && (
        <div className="space-y-2 border-t border-foreground/5 px-2 py-2">
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-wide text-secondary/50">
              {t("chat.rawAuditPrompt")}
            </p>
            <pre
              className={cn(
                "max-h-56 overflow-auto rounded border border-foreground/10 bg-background/60 p-2",
                "whitespace-pre-wrap break-words font-mono text-[11px] text-primary/90",
              )}
            >
              {call.request}
            </pre>
          </div>

          <div>
            <p className="mb-1 text-[10px] uppercase tracking-wide text-secondary/50">
              {t("chat.rawAuditResponse")}
            </p>
            <pre
              className={cn(
                "max-h-56 overflow-auto rounded border border-foreground/10 bg-background/60 p-2",
                "whitespace-pre-wrap break-words font-mono text-[11px] text-primary/90",
              )}
            >
              {call.response}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

export default RawAuditCallBlock;
