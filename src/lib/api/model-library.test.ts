/**
 * model-library.test.ts — the model-row decoder and the size formatter.
 *
 * A row needs a key to be offered; its download state is one of four literals and
 * anything else reads as idle, so a renamed state cannot leave a spinner running
 * forever. `formatBytes` is the one decimal / whole-megabyte rule the badges show.
 */
import { describe, expect, it } from "bun:test";
import { asLibraryModel, formatBytes } from "./model-library";

describe("asLibraryModel", () => {
  it("copies a well-formed row", () => {
    const model = asLibraryModel({
      key: "qwen3",
      kind: "text",
      label: "Qwen3",
      alias: "qwen3:8b",
      repo: "Qwen/Qwen3-8B",
      files: ["a.gguf", "b.gguf"],
      vram: "8 GB",
      runtime: "llama.cpp",
      solo: true,
      present: true,
      bytes_present: 100,
      bytes_expected: 200,
      state: "running",
      pct: 50,
      started: 1,
      finished: 2,
      error: "none",
    });
    expect(model).toEqual({
      key: "qwen3",
      kind: "text",
      label: "Qwen3",
      alias: "qwen3:8b",
      repo: "Qwen/Qwen3-8B",
      files: ["a.gguf", "b.gguf"],
      vram: "8 GB",
      runtime: "llama.cpp",
      solo: true,
      present: true,
      bytes_present: 100,
      bytes_expected: 200,
      state: "running",
      pct: 50,
      started: 1,
      finished: 2,
      error: "none",
    });
  });

  it("drops a row with no key, and any non-record", () => {
    expect(asLibraryModel({ key: "" })).toBeNull();
    expect(asLibraryModel({})).toBeNull();
    expect(asLibraryModel(null)).toBeNull();
  });

  it("reads an unknown state as idle and keeps the three live ones", () => {
    expect(asLibraryModel({ key: "k", state: "paused" })?.state).toBe("idle");
    expect(asLibraryModel({ key: "k" })?.state).toBe("idle");
    for (const state of ["running", "done", "failed"] as const) {
      expect(asLibraryModel({ key: "k", state })?.state).toBe(state);
    }
  });

  it("defaults the optional fields and omits error when absent", () => {
    const model = asLibraryModel({ key: "k", present: "yes", solo: "yes", files: ["a", 5] });
    expect(model?.present).toBe(false);
    expect(model?.solo).toBeUndefined();
    expect(model?.files).toEqual(["a"]);
    expect(model?.started).toBeNull();
    expect(model?.finished).toBeNull();
    expect(model && "error" in model).toBe(false);
  });
});

describe("formatBytes", () => {
  it("shows a dash for nothing", () => {
    expect(formatBytes(0)).toBe("—");
    expect(formatBytes(-5)).toBe("—");
  });

  it("shows one decimal at or above a gigabyte", () => {
    expect(formatBytes(1024 ** 3)).toBe("1.0 GB");
    expect(formatBytes(12.4 * 1024 ** 3)).toBe("12.4 GB");
  });

  it("shows whole megabytes below a gigabyte, never less than one", () => {
    expect(formatBytes(1024 ** 2)).toBe("1 MB");
    expect(formatBytes(500 * 1024 ** 2)).toBe("500 MB");
    expect(formatBytes(512 * 1024)).toBe("1 MB");
    expect(formatBytes(1.5 * 1024 ** 2)).toBe("2 MB");
  });
});
