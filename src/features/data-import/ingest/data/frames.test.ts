/**
 * frames.test.ts — the websocket frame decoder.
 *
 * This used to be a chain of `if`s inside the `onmessage` closure, where the only
 * way to exercise a default was to run an import. The defaults are the part worth
 * pinning: a frame is JSON from a socket, so a field can be missing, null, or the
 * wrong type, and each case has a different right answer.
 */

import { describe, expect, it } from "bun:test";
import { frameAction } from "./frames";

describe("frameAction", () => {
  it("reads percent, label and the vision flag from a progress frame", () => {
    expect(
      frameAction({ type: "progress", percent: 40, label: "Extracting", vision: true }, 0),
    ).toEqual({ kind: "progress", percent: 40, label: "Extracting", vision: true });
  });

  it("defaults a progress frame that carries nothing", () => {
    expect(frameAction({ type: "progress" }, 0)).toEqual({
      kind: "progress",
      percent: 0,
      label: "Processing…",
      vision: null,
    });
  });

  it("leaves the vision indicator alone when the flag is not a boolean", () => {
    // null means "do not touch it": the indicator is about the current page, and
    // flipping it off between pages would make it flicker.
    const action = frameAction({ type: "progress", vision: "true" }, 0);
    expect(action).toMatchObject({ vision: null });
  });

  it("refuses a percent that arrived as a string", () => {
    // 0 rather than the string "42" or NaN in the bar, which is what guarding on
    // the type buys.
    expect(frameAction({ type: "progress", percent: "42" }, 0)).toMatchObject({ percent: 0 });
  });

  it("turns an extraction warning into the message the panel shows", () => {
    expect(frameAction({ type: "extraction_warning", message: "0 records from a.pdf" }, 0)).toEqual(
      {
        kind: "warning",
        message: "0 records from a.pdf",
      },
    );
  });

  it("gives a warning frame a message of its own", () => {
    // Without a default the row would be blank and look like a rendering bug.
    expect(frameAction({ type: "extraction_warning" }, 0)).toEqual({
      kind: "warning",
      message: "No records extracted from a file",
    });
  });

  it("carries the file, step and count of a per-file frame", () => {
    expect(
      frameAction({ type: "ingestion_progress", file: "a.pdf", step: "parsed", count: 3 }, 0),
    ).toEqual({ kind: "file", file: "a.pdf", step: "parsed", count: 3 });
  });

  it("defaults the step to extracting and leaves the count absent", () => {
    // A count of `null` has to stay absent, not become 0: the row only prints a
    // count once the file has been parsed.
    expect(frameAction({ type: "ingestion_progress", file: "a.pdf" }, 0)).toEqual({
      kind: "file",
      file: "a.pdf",
      step: "extracting",
      count: undefined,
    });
    expect(
      frameAction({ type: "ingestion_progress", file: "a.pdf", count: null }, 0),
    ).toMatchObject({ count: undefined });
  });

  it("ignores a per-file frame with no filename", () => {
    // There is no row to write it to; an empty key would create a phantom file.
    expect(frameAction({ type: "ingestion_progress", step: "parsed" }, 0)).toEqual({
      kind: "ignore",
    });
  });

  it("turns an error frame into the run's end", () => {
    expect(frameAction({ type: "error", message: "boom" }, 0)).toEqual({
      kind: "error",
      message: "boom",
    });
    expect(frameAction({ type: "error" }, 0)).toEqual({ kind: "error", message: "Unknown error" });
  });

  it("measures the done frame in wall-clock seconds", () => {
    // The backend sends its own duration_s, but the user waited for the round
    // trip too — so the page reports the elapsed time.
    expect(frameAction({ type: "done", total: 42 }, 12_500)).toEqual({
      kind: "done",
      total: 42,
      duration: 12.5,
    });
  });

  it("treats a done frame with no total as a finished empty run", () => {
    // 0 is meaningful here: the run completed and stored nothing.
    expect(frameAction({ type: "done" }, 1000)).toMatchObject({ total: 0, duration: 1 });
    expect(frameAction({ type: "done", total: "42" }, 1000)).toMatchObject({ total: 0 });
  });

  it("ignores everything it does not model", () => {
    for (const msg of [{ type: "pong" }, { type: "ack" }, {}, { type: 42 }]) {
      expect(frameAction(msg, 0)).toEqual({ kind: "ignore" });
    }
  });
});
