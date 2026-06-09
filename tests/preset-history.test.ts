/**
 * presetHistory.test.ts — the undo/redo rules the preset editor relies on.
 *
 * The reducer is pure and React-free on purpose, so these run under `bun test`
 * with no DOM renderer and no new dependency.
 */

import { describe, it, expect } from "bun:test";
import {
  MAX_HISTORY,
  commit,
  initialHistory,
  isDirty,
  redo,
  undo,
} from "../src/lib/preset-history";

interface Draft {
  name: string;
}

const named = (name: string): Draft => ({ name });

describe("initialHistory", () => {
  it("starts with no steps in either direction", () => {
    const state = initialHistory(named("a"));
    expect(state.past).toEqual([]);
    expect(state.future).toEqual([]);
    expect(state.present).toEqual(named("a"));
  });
});

describe("commit", () => {
  it("records the previous state and moves forward", () => {
    const state = commit(initialHistory(named("a")), named("b"));
    expect(state.present).toEqual(named("b"));
    expect(state.past).toEqual([named("a")]);
    expect(state.future).toEqual([]);
  });

  it("is a no-op for an identical edit", () => {
    const start = initialHistory(named("a"));
    const state = commit(start, named("a"));
    expect(state).toBe(start);
    expect(state.past).toHaveLength(0);
  });

  it("drops the redo branch when a new edit lands", () => {
    let state = commit(initialHistory(named("a")), named("b"));
    state = undo(state);
    expect(state.future).toEqual([named("b")]);

    state = commit(state, named("c"));
    expect(state.present).toEqual(named("c"));
    expect(state.future).toEqual([]);
  });

  it("keeps at most MAX_HISTORY steps, discarding the oldest", () => {
    let state = initialHistory(named("0"));
    for (let i = 1; i <= MAX_HISTORY + 5; i++) state = commit(state, named(String(i)));

    expect(state.past).toHaveLength(MAX_HISTORY);
    // The oldest entries fell off; the newest previous state is still there.
    expect(state.past[state.past.length - 1]).toEqual(named(String(MAX_HISTORY + 4)));
    expect(state.past[0]).toEqual(named("5"));
  });
});

describe("undo and redo", () => {
  it("walks back through every step", () => {
    let state = commit(commit(initialHistory(named("a")), named("b")), named("c"));
    state = undo(state);
    expect(state.present).toEqual(named("b"));
    state = undo(state);
    expect(state.present).toEqual(named("a"));
  });

  it("does nothing at the start of history", () => {
    const start = initialHistory(named("a"));
    expect(undo(start)).toBe(start);
  });

  it("replays what was undone, in order", () => {
    let state = commit(commit(initialHistory(named("a")), named("b")), named("c"));
    state = undo(undo(state));
    expect(state.present).toEqual(named("a"));

    state = redo(state);
    expect(state.present).toEqual(named("b"));
    state = redo(state);
    expect(state.present).toEqual(named("c"));
    expect(state.future).toHaveLength(0);
  });

  it("does nothing at the end of the redo stack", () => {
    const state = initialHistory(named("a"));
    expect(redo(state)).toBe(state);
  });

  it("undo then redo returns to the same state", () => {
    const start = commit(initialHistory(named("a")), named("b"));
    const roundTrip = redo(undo(start));
    expect(roundTrip.present).toEqual(start.present);
    expect(roundTrip.past).toEqual(start.past);
  });

  it("caps the redo stack the same way", () => {
    let state = initialHistory(named("0"));
    for (let i = 1; i <= MAX_HISTORY + 5; i++) state = commit(state, named(String(i)));
    for (let i = 0; i < MAX_HISTORY + 5; i++) state = undo(state);
    expect(state.future).toHaveLength(MAX_HISTORY);
  });
});

describe("isDirty", () => {
  it("is false with no baseline", () => {
    expect(isDirty(initialHistory(named("a")), null)).toBe(false);
  });

  it("is false when the draft matches the saved snapshot", () => {
    expect(isDirty(initialHistory(named("a")), named("a"))).toBe(false);
  });

  it("is true after an edit and false again after undoing back", () => {
    const saved = named("a");
    const edited = commit(initialHistory(saved), named("b"));
    expect(isDirty(edited, saved)).toBe(true);
    expect(isDirty(undo(edited), saved)).toBe(false);
  });
});
