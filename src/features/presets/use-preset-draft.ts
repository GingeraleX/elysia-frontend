"use client";

/**
 * usePresetDraft — the editor's editable graph, backed by the pure history
 * reducer in `lib/presetHistory`.
 *
 * The hook owns only React state; every rule about steps, the cap and dirtiness
 * lives in the reducer, where it is unit-tested without a DOM.
 */

import { useCallback, useMemo, useState } from "react";
import type { PresetDraft as PresetDraftData } from "@/lib/api/presets";
import {
  commit as commitHistory,
  initialHistory,
  isDirty,
  redo as redoHistory,
  undo as undoHistory,
  type History,
} from "@/lib/preset-history";

export { MAX_HISTORY } from "@/lib/preset-history";

/**
 * The draft being edited: the same shape `POST /presets` takes. Declared as an
 * alias rather than a second interface so a new field on the wire is a compile
 * error here instead of a field this editor silently drops.
 */
export type PresetDraftState = PresetDraftData;

export interface PresetDraft {
  present: PresetDraftState | null;
  load: (draft: PresetDraftState) => void;
  commit: (update: (current: PresetDraftState) => PresetDraftState) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  dirty: boolean;
  markSaved: () => void;
  reset: () => void;
}

export function usePresetDraft(): PresetDraft {
  const [history, setHistory] = useState<History<PresetDraftState> | null>(null);
  const [baseline, setBaseline] = useState<PresetDraftState | null>(null);

  const load = useCallback((draft: PresetDraftState) => {
    setHistory(initialHistory(draft));
    setBaseline(draft);
  }, []);

  const commit = useCallback((update: (current: PresetDraftState) => PresetDraftState) => {
    setHistory((current) => (current ? commitHistory(current, update(current.present)) : current));
  }, []);

  const undo = useCallback(() => {
    setHistory((current) => (current ? undoHistory(current) : current));
  }, []);

  const redo = useCallback(() => {
    setHistory((current) => (current ? redoHistory(current) : current));
  }, []);

  const markSaved = useCallback(() => {
    setBaseline(history?.present ?? null);
  }, [history]);

  const reset = useCallback(() => {
    setHistory(null);
    setBaseline(null);
  }, []);

  const dirty = useMemo(() => (history ? isDirty(history, baseline) : false), [history, baseline]);

  return {
    present: history?.present ?? null,
    load,
    commit,
    undo,
    redo,
    canUndo: (history?.past.length ?? 0) > 0,
    canRedo: (history?.future.length ?? 0) > 0,
    dirty,
    markSaved,
    reset,
  };
}
