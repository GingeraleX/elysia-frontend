"use client";

/**
 * usePresetDraft — an editable graph with bounded, command-based history.
 *
 * Every mutation goes through `commit`, which snapshots the previous state onto
 * the undo stack and drops the redo branch. The cap is 20 steps: deep enough to
 * recover from a mistaken restructure, small enough that a long editing session
 * cannot grow without bound.
 *
 * `dirty` compares against the last saved snapshot rather than tracking a flag,
 * so undoing back to the saved state correctly reports "no unsaved changes".
 */

import { useCallback, useMemo, useState } from "react";
import type { PresetNode } from "@/app/api/presets";

export const MAX_HISTORY = 20;

export interface PresetDraftState {
  name: string;
  nodes: Record<string, PresetNode>;
  edges: [string, string][];
}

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

const serialise = (state: PresetDraftState | null): string =>
  state ? JSON.stringify(state) : "";

export function usePresetDraft(): PresetDraft {
  const [present, setPresent] = useState<PresetDraftState | null>(null);
  const [past, setPast] = useState<PresetDraftState[]>([]);
  const [future, setFuture] = useState<PresetDraftState[]>([]);
  const [baseline, setBaseline] = useState("");

  const load = useCallback((draft: PresetDraftState) => {
    setPresent(draft);
    setPast([]);
    setFuture([]);
    setBaseline(serialise(draft));
  }, []);

  const commit = useCallback(
    (update: (current: PresetDraftState) => PresetDraftState) => {
      if (!present) return;
      const next = update(present);
      if (serialise(next) === serialise(present)) return;
      setPast([...past, present].slice(-MAX_HISTORY));
      setFuture([]);
      setPresent(next);
    },
    [present, past]
  );

  // Each step moves one snapshot across the three lists in a single pass: the
  // updater form nested setState calls inside setState callbacks, which React
  // may invoke twice in development and which would then record phantom steps.
  const undo = useCallback(() => {
    if (past.length === 0 || !present) return;
    const previous = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture([present, ...future].slice(0, MAX_HISTORY));
    setPresent(previous);
  }, [past, present, future]);

  const redo = useCallback(() => {
    if (future.length === 0 || !present) return;
    const next = future[0];
    setPast([...past, present].slice(-MAX_HISTORY));
    setFuture(future.slice(1));
    setPresent(next);
  }, [past, present, future]);

  const dirty = useMemo(
    () => serialise(present) !== baseline && present !== null,
    [present, baseline]
  );

  const markSaved = useCallback(() => setBaseline(serialise(present)), [present]);

  const reset = useCallback(() => {
    setPresent(null);
    setPast([]);
    setFuture([]);
    setBaseline("");
  }, []);

  return {
    present,
    load,
    commit,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    dirty,
    markSaved,
    reset,
  };
}
