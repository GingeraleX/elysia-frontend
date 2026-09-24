"use client";

import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders, localeHeaders } from "@/lib/auth-headers";
import { asApiError, isRecord } from "./eden";
import { iso, list, maybeOneOf, nullableStr, rec, str } from "./narrow";

/**
 * The human side of an ERP write, as the chat reads it.
 *
 * The assistant stages a proposal; these hooks read the caller's queue and carry
 * their decision to the REST routes the model cannot reach. The shape is built
 * from the wire field by field — a renamed or missing field becomes a dropped
 * proposal, not an `undefined` the card renders silently.
 */

const ERP_WRITE_STATUSES = ["pending", "executing", "executed", "failed", "discarded"] as const;
export type ErpWriteStatus = (typeof ERP_WRITE_STATUSES)[number];

/** A value a write sets: a scalar, or a list of relational record ids. */
export type ErpWriteValue = string | number | boolean | null | number[];

/**
 * One write the proposal carries.
 *
 * A create makes records, so it carries a set of values per record; a write
 * changes records, so it carries one set of values for the records it targets.
 * A proposal that reverses a bulk edit carries one write per record, so the
 * card shows the whole picture and not only its first step.
 */
export interface ErpWriteOperation {
  method: "create" | "write";
  /** The records a create makes, or the single set of values a write sets. */
  values: Record<string, ErpWriteValue>[];
  /** The records a write targets; empty for a create. */
  targetIds: number[];
}

export interface ErpWriteProposal {
  id: string;
  connectionId: string;
  model: string;
  method: string;
  summary: string;
  status: ErpWriteStatus;
  /** The writes this proposal will run, as staged — shown before approval. */
  operations: ErpWriteOperation[];
  /** Records the write created or changed, once executed. */
  ids: number[];
  /** The records read back after execution, for the card to show what changed. */
  records: Record<string, unknown>[];
  /** The adapter's safe failure code, once failed; the card translates it. */
  errorCode: string | null;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
  /** The executed write this proposal reverses; null for an original write. */
  undoOf: string | null;
}

function finiteId(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** null clears a field, so it is kept; only unreadable shapes are dropped. */
function stagedVals(value: unknown): Record<string, ErpWriteValue> {
  const out: Record<string, ErpWriteValue> = {};
  for (const [field, item] of Object.entries(rec(value))) {
    const num = finiteId(item);
    if (item === null || typeof item === "string" || typeof item === "boolean") {
      out[field] = item;
    } else if (num !== null) {
      out[field] = num;
    } else if (Array.isArray(item) && item.every((id): id is number => finiteId(id) !== null)) {
      out[field] = item;
    }
  }
  return out;
}

/** The values one record sets, or nothing when none of them is readable. */
function stagedValues(value: unknown): Record<string, ErpWriteValue> | null {
  if (!isRecord(value)) return null;
  const values = stagedVals(value);
  return Object.keys(values).length > 0 ? values : null;
}

/**
 * One staged write, as the card reads it.
 *
 * A create carries the records it makes; a write carries the records it
 * changes and the values it sets on them. A write that names no record, or
 * sets no readable field, says nothing to approve — so it is dropped rather
 * than shown empty.
 */
function decodeOperation(value: unknown): ErpWriteOperation | null {
  const query = rec(value);
  if (query.method === "create") {
    const records = list(query.records, stagedValues);
    if (records.length === 0) return null;
    return { method: "create", values: records, targetIds: [] };
  }
  if (query.method === "write") {
    const targetIds = list(query.ids, finiteId);
    const values = stagedValues(query.vals);
    if (targetIds.length === 0 || !values) return null;
    return { method: "write", values: [values], targetIds };
  }
  return null;
}

export function decodeErpWriteProposal(value: unknown): ErpWriteProposal | null {
  const record = rec(value);
  const id = str(record.id);
  const status = maybeOneOf(record.status, ERP_WRITE_STATUSES);
  if (!id || !status) return null;
  const result = record.result;
  return {
    id,
    connectionId: str(record.connectionId),
    model: str(record.model),
    method: str(record.method),
    summary: str(record.summary),
    status,
    operations: list(record.queries, decodeOperation),
    ids: list(rec(result).ids, finiteId),
    records: list(record.records, (item) => (isRecord(item) ? item : null)),
    errorCode: status === "failed" ? nullableStr(result) : null,
    createdAt: iso(record.createdAt),
    expiresAt: iso(record.expiresAt),
    decidedAt: record.decidedAt == null ? null : iso(record.decidedAt),
    undoOf: nullableStr(record.undoOf),
  };
}

export const erpWritesKeys = {
  all: () => ["erp", "writes"] as const,
  forConversation: (conversationId: string) => ["erp", "writes", conversationId] as const,
  forTurn: (conversationId: string, queryId: string) =>
    ["erp", "writes", conversationId, queryId] as const,
};

export function erpWritesQuery(conversationId: string, queryId: string) {
  return queryOptions({
    queryKey: erpWritesKeys.forTurn(conversationId, queryId),
    queryFn: async () => {
      const { data, error } = await api.erp.writes.get({
        headers: authHeaders(),
        query: { conversation: conversationId, query: queryId },
      });
      if (error) throw asApiError(error);
      const body = rec(data);
      return {
        pending: list(body.writes, decodeErpWriteProposal),
        decided: list(body.decided, decodeErpWriteProposal),
      };
    },
    retry: 2,
    refetchOnWindowFocus: false,
  });
}

/**
 * Approve, cancel or undo one proposal, then refresh the queue.
 *
 * The decision is the caller's own: the backend refuses a proposal staged by
 * another user or tenant, so the id alone is not a way to act on someone else's
 * write. Undo stages the reverse of an executed write as a fresh pending
 * proposal — it never runs it. The queue is invalidated only after the decision
 * lands, so a refused decision leaves the proposal as it was.
 */
export function erpDecisionMutationOptions(
  client: QueryClient,
  decision: "approve" | "cancel" | "undo",
) {
  return mutationOptions({
    mutationFn: async (id: string): Promise<ErpWriteProposal> => {
      const route = api.erp.writes({ id })[decision];
      // The language rides along: the undo route names the reverse proposal in
      // it, server-side, so the card never shows an English prefix in an IT session.
      const { data, error } = await route.post(
        {},
        { headers: { ...authHeaders(), ...localeHeaders() } },
      );
      if (error) throw asApiError(error);
      const decoded = decodeErpWriteProposal(rec(data).write);
      if (!decoded) throw new Error("chat.erpApprovalError");
      return decoded;
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: erpWritesKeys.all() });
    },
  });
}

export function useApproveErpWrite() {
  return useMutation(erpDecisionMutationOptions(useQueryClient(), "approve"));
}

export function useCancelErpWrite() {
  return useMutation(erpDecisionMutationOptions(useQueryClient(), "cancel"));
}

export function useUndoErpWrite() {
  return useMutation(erpDecisionMutationOptions(useQueryClient(), "undo"));
}
