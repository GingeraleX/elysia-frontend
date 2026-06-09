/**
 * presetHistory — undo/redo as a pure reducer.
 *
 * Kept free of React so the behaviour the editor depends on (bounded history,
 * the redo branch being dropped on a new edit, a no-op edit not creating a
 * step) can be tested without a DOM or a test renderer. `usePresetDraft` is a
 * thin wrapper over this.
 */

import { at } from "@/lib/narrow";

export const MAX_HISTORY = 20;

export interface History<S> {
  past: S[];
  present: S;
  future: S[];
}

/** Structural equality is enough: these states are plain JSON by construction. */
const same = <S>(a: S, b: S): boolean => JSON.stringify(a) === JSON.stringify(b);

export function initialHistory<S>(present: S): History<S> {
  return { past: [], present, future: [] };
}

/**
 * Apply an edit. An edit that changes nothing records nothing, so moving a
 * slider back and forth cannot fill the stack with identical snapshots.
 */
export function commit<S>(state: History<S>, next: S): History<S> {
  if (same(state.present, next)) return state;
  return {
    past: [...state.past, state.present].slice(-MAX_HISTORY),
    present: next,
    future: [],
  };
}

export function undo<S>(state: History<S>): History<S> {
  if (state.past.length === 0) return state;
  const previous = at(state.past, state.past.length - 1, "previous snapshot");
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future].slice(0, MAX_HISTORY),
  };
}

export function redo<S>(state: History<S>): History<S> {
  if (state.future.length === 0) return state;
  const next = at(state.future, 0, "next snapshot");
  return {
    past: [...state.past, state.present].slice(-MAX_HISTORY),
    present: next,
    future: state.future.slice(1),
  };
}

/** Dirty means "differs from the last saved snapshot", never a flag. */
export function isDirty<S>(state: History<S>, baseline: S | null): boolean {
  return baseline !== null && !same(state.present, baseline);
}
