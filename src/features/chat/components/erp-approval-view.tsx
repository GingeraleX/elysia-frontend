"use client";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useLocalization } from "@/contexts/localization-context";
import type { ErpWriteProposal, ErpWriteValue } from "@/lib/queries/erp-writes";
import BoringGenericDisplay from "../displays/generic/boring-generic";

export interface ErpApprovalViewProps {
  pending: ErpWriteProposal[];
  decided: ErpWriteProposal[];
  busy: boolean;
  error: boolean;
  undoError: boolean;
  onApprove: (id: string) => void;
  onCancel: (id: string) => void;
  onUndo: (id: string) => void;
}

/** A human label for the notice: the record's own name, else its model. */
function recordName(proposal: ErpWriteProposal): string {
  const first = proposal.records[0];
  const name = first?.display_name ?? first?.name;
  return typeof name === "string" && name ? name : proposal.model;
}

/** A staged value as the reader sees it: ids by number, a cleared field as a dash. */
function formatWriteValue(value: ErpWriteValue): string {
  if (value === null) return "—";
  if (Array.isArray(value)) return value.map((id) => `#${id}`).join(", ");
  return String(value);
}

/**
 * The approval card's face: the changes the assistant staged, and what became
 * of the ones the reader already decided. Pure presentation — the container
 * owns the queue and the mutations, so this renders the same in a test as in
 * the transcript.
 */
export function ErpApprovalView({
  pending,
  decided,
  busy,
  error,
  undoError,
  onApprove,
  onCancel,
  onUndo,
}: ErpApprovalViewProps) {
  const { t } = useLocalization();
  // An executed write is undoable until its reverse is staged or executed. The
  // reverse is itself a proposal linked by undoOf, so the trace already says
  // whether one is in flight or done — no extra request to know.
  const undoStaged = new Set(
    pending.map((p) => p.undoOf).filter((id): id is string => id !== null),
  );
  const undoDone = new Set(
    decided
      .filter((d) => d.status === "executed")
      .map((d) => d.undoOf)
      .filter((id): id is string => id !== null),
  );
  const canUndo = (proposal: ErpWriteProposal) =>
    proposal.status === "executed" &&
    proposal.undoOf === null &&
    !undoStaged.has(proposal.id) &&
    !undoDone.has(proposal.id);

  return (
    <div className="flex w-full flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">{t("chat.erpApprovalTitle")}</h3>
        <p className="text-xs text-secondary">{t("chat.erpApprovalHint")}</p>
      </div>
      {pending.map((proposal) => (
        <div
          key={proposal.id}
          className="flex flex-col gap-2 rounded-md border border-border/60 p-3"
        >
          <p className="text-sm text-primary">{proposal.summary}</p>
          <p className="break-all text-xs text-secondary">
            {proposal.method} · {proposal.model}
            {proposal.targetIds.length > 0 &&
              ` · ${proposal.targetIds.map((id) => `#${id}`).join(", ")}`}
          </p>
          {Object.keys(proposal.vals).length > 0 && (
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-xs font-medium text-secondary">
                {t("chat.erpApprovalValues")}
              </p>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-md border border-border/60 bg-background_alt p-2 text-xs">
                {Object.entries(proposal.vals).map(([field, value]) => (
                  <div key={field} className="contents">
                    <dt className="break-all font-mono text-secondary">{field}</dt>
                    <dd className="break-words text-primary">{formatWriteValue(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="accept"
              disabled={busy}
              onClick={() => onApprove(proposal.id)}
            >
              {t("chat.erpApprovalApprove")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onCancel(proposal.id)}
            >
              {t("chat.erpApprovalCancel")}
            </Button>
          </div>
        </div>
      ))}
      {decided.map((proposal) => (
        <Notice
          key={proposal.id}
          role="status"
          tone={
            proposal.status === "executed"
              ? "success"
              : proposal.status === "failed"
                ? "error"
                : "info"
          }
        >
          <p className="text-xs text-secondary">{proposal.summary}</p>
          {proposal.status === "executed" && (
            <>
              <p>
                {proposal.undoOf !== null
                  ? t("chat.erpApprovalUndone", { name: recordName(proposal) })
                  : t(
                      proposal.method === "create"
                        ? "chat.erpApprovalCreated"
                        : "chat.erpApprovalUpdated",
                      {
                        ids: proposal.ids.map((id) => `#${id}`).join(", "),
                        name: recordName(proposal),
                      },
                    )}
              </p>
              {proposal.records.length > 0 && (
                <BoringGenericDisplay payload={proposal.records} />
              )}
              {canUndo(proposal) && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onUndo(proposal.id)}
                  >
                    {t("chat.erpApprovalUndo")}
                  </Button>
                </div>
              )}
            </>
          )}
          {proposal.status === "failed" && (
            <p>
              {t("chat.erpApprovalFailed")}
              {proposal.errorCode ? ` ${t(`chat.erpErrors.${proposal.errorCode}`)}` : ""}
            </p>
          )}
          {proposal.status === "discarded" && <p>{t("chat.erpApprovalCancelled")}</p>}
        </Notice>
      ))}
      {undoError && (
        <Notice tone="error" role="alert">
          {t("chat.erpApprovalUndoUnavailable")}
        </Notice>
      )}
      {error && (
        <Notice tone="error" role="alert">
          {t("chat.erpApprovalError")}
        </Notice>
      )}
    </div>
  );
}
