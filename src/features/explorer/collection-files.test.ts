/**
 * collection-files.test.ts — the source-file list hiding in metadata_json.
 *
 * The files view used to parse `collection.metadata_json` inside an IIFE in
 * the JSX, so none of it was reachable from a unit test. The first block
 * covers the accept path and the empty cases; the second block covers the
 * shape boundary, which is the fix for a real crash — a non-array
 * `source_files` used to be cast to `string[]` and reach `sourceFiles.map(…)`.
 * The last block is `formatIngestDate`, which used to rely on a `catch` that
 * could never fire.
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

  it("drops an ingested_at that is not a string", () => {
    expect(parseSourceFiles(JSON.stringify({ source_files: ["a"] })).ingestedAt).toBeUndefined();
    // A string reaches the formatter un-validated: whether it parses is
    // formatIngestDate's question, not this reader's.
    expect(parseSourceFiles(JSON.stringify({ ingested_at: "not-a-date" })).ingestedAt).toBe(
      "not-a-date",
    );
    expect(
      parseSourceFiles(JSON.stringify({ ingested_at: 1749400000000 })).ingestedAt,
    ).toBeUndefined();
  });

  it("returns the list the blob declared", () => {
    const parsed = parseSourceFiles(JSON.stringify({ source_files: ["a", "b"] }));
    expect(parsed.files).toEqual(["a", "b"]);
  });
});

describe("parseSourceFiles — the shape boundary", () => {
  // A non-array `source_files` used to be cast to `string[]` and reach the
  // renderer, where `sourceFiles.map(…)` is a TypeError on a string — the
  // whole explorer crashed on one malformed metadata blob instead of showing
  // no files. A non-string entry would also have gone out over the wire to the
  // delete and download endpoints.
  it("is an empty list when source_files is a bare string", () => {
    expect(parseSourceFiles(JSON.stringify({ source_files: "a.pdf" }))).toEqual({
      files: [],
      ingestedAt: undefined,
    });
  });

  it("is an empty list when source_files is an object", () => {
    expect(parseSourceFiles(JSON.stringify({ source_files: { name: "a.pdf" } }))).toEqual({
      files: [],
      ingestedAt: undefined,
    });
  });

  it("keeps only the string entries of an array", () => {
    expect(
      parseSourceFiles(JSON.stringify({ source_files: ["a.pdf", 1, null, "b.docx"] })).files,
    ).toEqual(["a.pdf", "b.docx"]);
  });

  it("never returns something the renderer cannot map over", () => {
    for (const blob of [
      { source_files: "a.pdf" },
      { source_files: 3 },
      { source_files: { length: 2 } },
      { source_files: [1, 2] },
      { source_files: true },
    ]) {
      const parsed = parseSourceFiles(JSON.stringify(blob));
      expect(Array.isArray(parsed.files)).toBe(true);
      // The exact call the panel makes on every entry.
      expect(parsed.files.every((f) => typeof f === "string")).toBe(true);
    }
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

  it("renders an unparseable stamp as an em dash, not as the literal Invalid Date", () => {
    // The defect: `new Date("…")` does not throw, it yields an Invalid Date,
    // and toLocaleDateString() on it returns the STRING "Invalid Date" — so
    // the catch that was written to answer "—" never ran and the UI showed
    // the words. Absence of a date and an unreadable date now render alike.
    expect(() => formatIngestDate("yesterday afternoon")).not.toThrow();
    for (const unreadable of ["yesterday afternoon", "", "not-a-date", "2026-13-45"]) {
      expect(formatIngestDate(unreadable)).toBe("—");
    }
  });

  it("treats a numeric epoch sent as a string as unreadable", () => {
    // V8 does not parse "1749400000000" as a date (isNaN(getTime())), so this
    // used to render the words "Invalid Date" as well. It now says what it
    // means: there is no readable stamp. A caller that has a real epoch
    // should pass the number, which parseSourceFiles already rejects.
    expect(formatIngestDate("1749400000000")).toBe("—");
  });

  it("renders every real ISO instant the backend writes", () => {
    // The accept path must survive the fix: these are the two shapes
    // ingested_at actually holds.
    expect(formatIngestDate("2026-11-06T10:00:00.000Z")).toBe(
      new Date("2026-11-06T10:00:00.000Z").toLocaleDateString(),
    );
    expect(formatIngestDate("2026-01-02")).not.toBe("—");
  });
});
