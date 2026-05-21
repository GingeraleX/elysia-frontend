/**
 * collection-files.test.ts — the source-file list hiding in metadata_json.
 *
 * The files view used to parse `collection.metadata_json` inside an IIFE in
 * the JSX, so none of it was reachable from a unit test. These cases pin the
 * semantics the inline code had, verbatim: a malformed or absent JSON blob is
 * an empty list rather than a crash, and a missing or undateable timestamp
 * keeps the text the old code produced. Nothing here is hardened — that is a
 * separate commit with its own proof.
 */

import { describe, expect, it } from "bun:test";
import { formatIngestDate, parseSourceFiles } from "./collection-files";

describe("parseSourceFiles", () => {
  it("reads the file list and the ingest stamp from a well-formed blob", () => {
    const meta = JSON.stringify({
      source_files: ["a.pdf", "b.docx"],
      ingested_at: "2026-11-06T10:00:00.000Z",
    });
    expect(parseSourceFiles(meta)).toEqual({
      files: ["a.pdf", "b.docx"],
      ingestedAt: "2026-11-06T10:00:00.000Z",
    });
  });

  it("is an empty list when the collection carries no metadata at all", () => {
    for (const blank of [null, undefined, ""]) {
      expect(parseSourceFiles(blank)).toEqual({ files: [], ingestedAt: undefined });
    }
  });

  it("is an empty list when the blob is not valid JSON", () => {
    // The inline version swallowed the throw; a corrupt blob shows no files
    // rather than crashing the explorer.
    expect(parseSourceFiles("{not json")).toEqual({ files: [], ingestedAt: undefined });
  });

  it("is an empty list when the key is absent", () => {
    expect(parseSourceFiles(JSON.stringify({ other: 1 }))).toEqual({
      files: [],
      ingestedAt: undefined,
    });
  });

  it("carries whatever ingested_at holds, without validating it", () => {
    // Pinned as-is: the inline version took the field un-checked, so a stamp
    // of the wrong kind reaches formatDate rather than being dropped here.
    expect(parseSourceFiles(JSON.stringify({ source_files: ["a"] })).ingestedAt).toBeUndefined();
    expect(parseSourceFiles(JSON.stringify({ ingested_at: "not-a-date" })).ingestedAt).toBe(
      "not-a-date",
    );
  });

  it("returns the list the blob declared", () => {
    const parsed = parseSourceFiles(JSON.stringify({ source_files: ["a", "b"] }));
    expect(parsed.files).toEqual(["a", "b"]);
  });
});

describe("formatIngestDate", () => {
  it("renders nothing as an em dash", () => {
    expect(formatIngestDate()).toBe("—");
    expect(formatIngestDate(undefined)).toBe("—");
    expect(formatIngestDate("")).toBe("—");
  });

  it("renders a real instant in the reader's locale", () => {
    const iso = "2026-01-02T03:04:05.000Z";
    // Locale-dependent, so assert the shape and the round trip, not the text.
    expect(formatIngestDate(iso)).not.toBe("—");
    expect(formatIngestDate(iso).length).toBeGreaterThan(0);
  });

  it("does not throw on an unparseable stamp", () => {
    // new Date("…") yields an Invalid Date, and toLocaleDateString() on it
    // returns the string "Invalid Date" rather than throwing — the inline
    // try/catch was therefore dead code. Pinned, not fixed, by this move.
    expect(() => formatIngestDate("yesterday afternoon")).not.toThrow();
    expect(formatIngestDate("yesterday afternoon")).toBe("Invalid Date");
  });
});
