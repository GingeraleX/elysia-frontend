"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import {
  erpWritesQuery,
  useApproveErpWrite,
  useCancelErpWrite,
  useUndoErpWrite,
} from "@/lib/queries/erp-writes";
import { ErpApprovalView } from "./erp-approval-view";

/**
 * The reader's queue of staged ERP writes, shown beside a finished answer.
 *
 * The assistant proposes; this card is where the person who asked decides. It
 * reads the caller's own pending proposals and carries approve/cancel to the
 * REST routes the model cannot reach. A guest has no queue to decide, so the
 * card stays out of their transcript entirely.
 *
 * Decided outcomes are read from the backend, not held in local state, so the
 * trace of what was approved or cancelled survives a reload. The queue is scoped
 * to this turn, so a proposal staged in another turn of the same chat never
 * surfaces here — each card belongs to the question that proposed it.
 */
export function ErpApprovalCard({
  conversationId,
  queryId,
}: {
  conversationId: string;
  queryId: string;
}) {
  const { user, isGuest } = useAuth();
  const enabled = Boolean(user) && !isGuest;
  const query = useQuery({ ...erpWritesQuery(conversationId, queryId), enabled });
  const approve = useApproveErpWrite();
  const cancel = useCancelErpWrite();
  const undo = useUndoErpWrite();

  const pending = query.data?.pending ?? [];
  const decided = query.data?.decided ?? [];
  if (!enabled || (pending.length === 0 && decided.length === 0)) return null;

  // A decision invalidates the queue; the refetch moves the proposal from
  // pending to the persisted decided trace. A refused decision leaves it pending.
  const decide = (id: string, action: "approve" | "cancel" | "undo") => {
    const mutation = action === "approve" ? approve : action === "cancel" ? cancel : undo;
    void mutation.mutateAsync(id).catch(() => {
      // The view surfaces the mutation's error state.
    });
  };

  return (
    <ErpApprovalView
      pending={pending}
      decided={decided}
      busy={approve.isPending || cancel.isPending || undo.isPending}
      error={approve.isError || cancel.isError}
      undoError={undo.isError}
      onApprove={(id) => decide(id, "approve")}
      onCancel={(id) => decide(id, "cancel")}
      onUndo={(id) => decide(id, "undo")}
    />
  );
}
