"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, ShieldAlert } from "lucide-react";

import { getRawAudit, type RawAuditState } from "@/app/api/get-raw-audit";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { cn } from "@/lib/utils";

/**
 * The raw-turn audit, collapsed by default.
 *
 * It is opt-in twice over: the tenant has to enable raw audit, and the reader
 * has to ask for it — the panel fetches nothing until it is opened. Disabled,
 * expired, wrong-tenant and unauthenticated all arrive as the backend's own
 * localized message, so this renders the server's state rather than guessing at
 * one, and an old turn reads as "expired" instead of as an empty box.
 */
const RawAuditPanel = ({ queryId }: { queryId: string }) => {
  const { t } = useLocalization();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<RawAuditState | null>(null);

  const toggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (state) return;
    setLoading(true);
    const result = await getRawAudit(queryId);
    setState(result);
    setLoading(false);
  };

  if (!queryId) return null;

  return (
    <div className="mt-3 rounded-lg border border-foreground/10 bg-background_alt/20">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[11.5px] font-medium text-secondary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 rounded-lg"
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
        )}
        {t("chat.rawAudit")}
      </button>

      {open && (
        <div className="border-t border-foreground/5 px-3 py-2.5 text-[11.5px] leading-relaxed">
          {loading && (
            <p className="text-secondary/60">{t("chat.rawAuditLoading")}</p>
          )}

          {!loading && state?.status === "unavailable" && (
            <p className="flex items-start gap-2 text-secondary/70">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
              <span>
                {/* The backend localizes every reason (disabled, expired,
                    tenant mismatch, not approved); the fallback only covers a
                    transport failure that never reached it. */}
                {state.message || t("chat.rawAuditUnavailable")}
              </span>
            </p>
          )}

          {!loading && state?.status === "ok" && (
            <div className="space-y-2.5">
              <p className="text-[10.5px] uppercase tracking-wide text-secondary/50">
                {state.audit.provider} · {state.audit.model} ·{" "}
                {t("chat.rawAuditExpires").replace(
                  "{seconds}",
                  String(state.audit.expires_in_seconds)
                )}
              </p>

              <div>
                <p className="mb-1 text-[10.5px] uppercase tracking-wide text-secondary/50">
                  {t("chat.rawAuditPrompt")}
                </p>
                <pre
                  className={cn(
                    "max-h-56 overflow-auto rounded border border-foreground/10 bg-background/60 p-2",
                    "whitespace-pre-wrap break-words font-mono text-[11px] text-primary/90"
                  )}
                >
                  {state.audit.prompt}
                </pre>
              </div>

              <div>
                <p className="mb-1 text-[10.5px] uppercase tracking-wide text-secondary/50">
                  {t("chat.rawAuditResponse")}
                </p>
                <pre
                  className={cn(
                    "max-h-56 overflow-auto rounded border border-foreground/10 bg-background/60 p-2",
                    "whitespace-pre-wrap break-words font-mono text-[11px] text-primary/90"
                  )}
                >
                  {state.audit.response}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RawAuditPanel;
