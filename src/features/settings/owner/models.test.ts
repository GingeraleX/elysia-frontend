/**
 * models.test.ts — what the models tab may offer on one row.
 *
 * The inference box downloads one model at a time. Nothing enforced that in the
 * UI beyond a `disabled` expression written twice, so a second download or an
 * eviction while a fetch was running could be offered and then fail at the
 * server with a message the user did not ask for.
 */

import { describe, expect, it } from "bun:test";
import type { LibraryModel, LibraryPayload } from "@/lib/api/model-library";
import { modelRow, progressPercent } from "./models";

const model = (overrides: Partial<LibraryModel> = {}): LibraryModel => ({
  key: "qwen3-8b",
  kind: "text",
  label: "Qwen3 8B",
  alias: "",
  repo: "",
  files: [],
  vram: "",
  runtime: "",
  present: true,
  bytes_present: 0,
  bytes_expected: 0,
  state: "idle",
  pct: 0,
  ...overrides,
});

const library = (downloading = ""): LibraryPayload => ({
  success: true,
  downloading,
  models: [],
});

describe("modelRow: what the two buttons offer", () => {
  it("offers a download for weights that are missing", () => {
    const row = modelRow(model({ present: false }), library(), null);
    expect(row.showDownload).toBe(true);
    expect(row.showEvict).toBe(false);
    expect(row.running).toBe(false);
  });

  it("offers an eviction for weights that are on disk", () => {
    const row = modelRow(model({ present: true }), library(), null);
    expect(row.showEvict).toBe(true);
    expect(row.showDownload).toBe(false);
  });

  it("offers neither while this model is downloading", () => {
    const row = modelRow(model({ present: false, state: "running" }), library(), null);
    expect(row.running).toBe(true);
    expect(row.showDownload).toBe(false);
    expect(row.showEvict).toBe(false);
  });

  it("treats the library's own download as running even before the row's state catches up", () => {
    // The library is polled every three seconds; the row's `state` can lag by a
    // cycle, and offering a second download in that window is a race.
    const row = modelRow(model({ present: false }), library("qwen3-8b"), null);
    expect(row.running).toBe(true);
    expect(row.showDownload).toBe(false);
  });

  it("works without a library payload at all", () => {
    const row = modelRow(model({ present: false }), null, null);
    expect(row.showDownload).toBe(true);
    expect(row.actionsDisabled).toBe(false);
  });
});

describe("modelRow: when the actions are disabled", () => {
  it("disables both buttons while a different model downloads", () => {
    // One download at a time is the box's rule; the other rows say so instead of
    // letting the request fail.
    const row = modelRow(model({ present: true }), library("qwen3-vl"), null);
    expect(row.actionsDisabled).toBe(true);
    expect(row.showEvict).toBe(true);
  });

  it("disables them while this row's own action is in flight", () => {
    const row = modelRow(model({ present: true }), library(), "qwen3-8b");
    expect(row.actionsDisabled).toBe(true);
  });

  it("enables them when nothing is downloading", () => {
    expect(modelRow(model(), library(), null).actionsDisabled).toBe(false);
  });

  it("treats an empty downloading key as idle", () => {
    // The backend sends "" rather than omitting the field.
    expect(modelRow(model(), library(""), null).actionsDisabled).toBe(false);
    expect(modelRow(model(), library(""), null).running).toBe(false);
  });
});

describe("progressPercent", () => {
  it("gives a download that has not started a visible sliver", () => {
    // An empty track is indistinguishable from a bar that failed to render, and
    // that is the moment a user reloads the page.
    expect(progressPercent(0)).toBe(2);
    expect(progressPercent(1)).toBe(2);
    expect(progressPercent(2)).toBe(2);
  });

  it("passes a real percentage through unchanged", () => {
    expect(progressPercent(42)).toBe(42);
    expect(progressPercent(100)).toBe(100);
  });
});
