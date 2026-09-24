"use client";

import { ShieldAlert } from "lucide-react";
import { useLocalization } from "@/contexts/localization-context";
import { useRawAudit } from "../hooks/use-raw-audit";
import RawAuditCallBlock from "../raw-audit-call";

/**
 * The prompts of one turn, verbatim.
 *
 * The raw tier: the request body that went to each model and the response that
 * came back, exactly as they were. The backend keeps it in a bounded in-memory
 * buffer with a TTL and never writes it with the transcript, so an older turn
 * answers with the server's own "expired" — and the page shows that rather
 * than pretending the turn had no calls.
 *
 * The backend authorizes this read on its own: the request is credential-
 * scoped and tenant-scoped, and the tenant has to have switched the raw audit
 * on. The panel offers the page to the owner alone, and then only decides what
 * to show with the answer it gets.
 *
 * This is the one place the raw material is fetched. The reasoning view used
 * to fetch it for the newest turn while the inspector fetched it for the
 * selected one — two requests for one turn, and two answers that could differ.
 */

interface PromptsTabProps {
  /** The turn whose calls are shown, or null when there is no turn. */
  queryId: string | null;
}

const PromptsTab = ({ queryId }: PromptsTabProps) => {
  const { t } = useLocalization();
  const { loading, state } = useRawAudit(queryId ?? "");

  if (!queryId) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoTurn")}
      </p>
    );
  }

  if (loading || state === null) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.rawAuditLoading")}
      </p>
    );
  }

  if (state.status === "unavailable") {
    return (
      <p className="flex items-start gap-2 p-4 text-[12.5px] text-secondary/70">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
        <span>
          {/* The backend localizes every reason (disabled, expired, tenant
              mismatch, not approved); the fallback only covers a transport
              failure that never reached it. */}
          {state.message || t("chat.rawAuditUnavailable")}
        </span>
      </p>
    );
  }

  if (state.status === "ok" && state.audit.calls.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.rawAuditEmpty")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 p-4">
      <p className="text-[10.5px] uppercase tracking-wide text-secondary/50">
        {t("chat.rawAuditExpires").replace("{seconds}", String(state.audit.expires_in_seconds))}
      </p>
      {state.audit.calls.map((call) => (
        <RawAuditCallBlock key={call.id} call={call} />
      ))}
    </div>
  );
};

export default PromptsTab;
