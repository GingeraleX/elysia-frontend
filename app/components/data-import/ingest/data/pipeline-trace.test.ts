/**
 * pipeline-trace.test.ts — the debug panel's lines and counters.
 *
 * The trace is read when a run went wrong, so it has to describe the frame it
 * received rather than the state the run reached. The record frame is the one
 * that matters: it carries the whole extracted document, and the panel shows a
 * length — printing the content would freeze the page on a large file.
 */

import { describe, expect, it } from "bun:test";
import { formatTraceLine, traceCounters, traceEntry, traceTimestamp } from "./pipeline-trace";
import { type PipelineLog } from "../types";

const at = (hhmmss: string, ms = 0) =>
  new Date(`2026-11-05T${hhmmss}.${String(ms).padStart(3, "0")}Z`);

const log = (type: string, summary = ""): PipelineLog => ({
  ts: "00:00:00.000",
  type,
  summary,
  raw: "",
});

describe("traceTimestamp", () => {
  it("is a 24-hour clock with milliseconds", () => {
    const stamp = traceTimestamp(at("09:05:07", 42));
    expect(stamp).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3}$/);
    expect(stamp.endsWith(".042")).toBe(true);
  });

  it("pads the milliseconds to three digits", () => {
    // Without the pad, 5 ms sorts after 40 ms as a string.
    expect(traceTimestamp(at("12:00:00", 5)).endsWith(".005")).toBe(true);
  });
});

describe("traceEntry", () => {
  it("summarises progress as percent and label", () => {
    const entry = traceEntry(
      { type: "progress", percent: 40, label: "Extracting" },
      at("10:00:00"),
    );
    expect(entry.summary).toBe("40% — Extracting");
    expect(entry.type).toBe("progress");
  });

  it("defaults a progress frame with no fields", () => {
    expect(traceEntry({ type: "progress" }, at("10:00:00")).summary).toBe("0% — ");
  });

  it("shows the length of a record, never its content", () => {
    const content = "x".repeat(5000);
    const entry = traceEntry(
      { type: "record", data: { category: "Fact", content } },
      at("10:00:00"),
    );
    expect(entry.summary).toBe("cat=Fact content_len=5000");
    expect(entry.summary).not.toContain("x".repeat(10));
  });

  it("marks a record frame with no data instead of throwing", () => {
    expect(traceEntry({ type: "record" }, at("10:00:00")).summary).toBe("cat=? content_len=0");
  });

  it("shows the file and the count on an ingestion frame", () => {
    expect(
      traceEntry(
        { type: "ingestion_progress", file: "a.pdf", step: "parsed", count: 3 },
        at("10:00:00"),
      ).summary,
    ).toBe("a.pdf → parsed (3 rec)");
    // No count yet: the step is enough, and "(undefined rec)" would be noise.
    expect(
      traceEntry({ type: "ingestion_progress", file: "a.pdf", step: "extracting" }, at("10:00:00"))
        .summary,
    ).toBe("a.pdf → extracting");
  });

  it("passes a warning message through", () => {
    expect(
      traceEntry({ type: "extraction_warning", message: "0 records" }, at("10:00:00")).summary,
    ).toBe("0 records");
  });

  it("summarises the done frame with the backend's own total and duration", () => {
    expect(traceEntry({ type: "done", total: 42, duration_s: 12.5 }, at("10:00:00")).summary).toBe(
      "total=42 duration=12.5s",
    );
  });

  it("truncates an unknown frame rather than dropping it", () => {
    // An unrecognised frame is exactly what someone is looking for.
    const entry = traceEntry({ type: "mystery", payload: "y".repeat(400) }, at("10:00:00"));
    expect(entry.summary.length).toBe(100);
    expect(entry.summary.startsWith('{"type":"mystery"')).toBe(true);
  });

  it("names a frame with no type", () => {
    expect(traceEntry({}, at("10:00:00")).type).toBe("?");
  });

  it("keeps the raw frame, indented, for the console", () => {
    const entry = traceEntry({ type: "done", total: 1 }, at("10:00:00"));
    expect(entry.raw).toContain('\n  "type": "done"');
  });
});

describe("formatTraceLine", () => {
  it("pads the type into a column so the summaries line up", () => {
    const short = formatTraceLine(log("done", "total=1"));
    const long = formatTraceLine(log("progress", "1% — x"));
    // The separator sits at the same column whatever the type's length, until
    // the type is longer than the column itself.
    expect(short.indexOf("│")).toBe(long.indexOf("│"));
    expect(short).toBe(`[00:00:00.000] ${"DONE".padEnd(20)} │ total=1`);
  });

  it("does not truncate a type longer than the column", () => {
    expect(formatTraceLine(log("extraction_warning_progress", "x"))).toContain(
      "EXTRACTION_WARNING_PROGRESS │ x",
    );
  });
});

describe("traceCounters", () => {
  it("reports nothing known before the socket opens", () => {
    const counters = traceCounters([], 3, 0);
    expect(counters.filesSent).toBe("—");
    expect(counters.records).toBe("—");
    expect(counters.stored).toBe("—");
    expect(counters.duration).toBeNull();
  });

  it("reports the file count once the socket opened", () => {
    // ws_open carries the count in its summary, but the page knows the queue.
    expect(traceCounters([log("ws_open")], 3, 0).filesSent).toBe("3");
  });

  it("counts record frames", () => {
    expect(traceCounters([log("record"), log("record"), log("progress")], 1, 0).records).toBe("2");
  });

  it("reads stored and duration off the done frame", () => {
    const counters = traceCounters([log("done", "total=42 duration=12.5s")], 1, 0);
    expect(counters.stored).toBe("42");
    expect(counters.duration).toBe("12.5s");
  });

  it("marks a done frame it cannot parse rather than showing zero", () => {
    // "?" is honest: the run finished, the summary is not in the expected shape.
    const counters = traceCounters([log("done", "finished")], 1, 0);
    expect(counters.stored).toBe("?");
    expect(counters.duration).toBe("?");
  });

  it("formats the warning count as a number, including zero", () => {
    expect(traceCounters([], 0, 0).warnings).toBe("0");
    expect(traceCounters([], 0, 2).warnings).toBe("2");
  });
});
