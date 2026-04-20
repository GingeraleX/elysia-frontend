/**
 * file-guard.test.ts — whether a queue can be ingested in the current stack.
 *
 * This is the rule that decides between "the button is disabled and here is
 * why" and a run that finishes with zero records. It has to be right in both
 * directions: blocking a set that would have worked is as bad as letting one
 * through that cannot extract, because the local stack takes a minute to boot
 * either way.
 */

import { describe, expect, it } from "bun:test";
import { analyzeFileSet, ingestGuard, PDF_MIME, TEXT_MIMES } from "./file-guard";

/** What the page passes: the browser's MIME, or the extension fallback. */
const FALLBACK: Record<string, string> = {
  "a.md": "text/markdown",
  "b.csv": "text/csv",
  "c.pdf": "application/pdf",
  "d.png": "image/png",
  "e.docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const mimeOf = (name: string) => FALLBACK[name] ?? "application/octet-stream";

const file = (name: string, type = "") => ({ name, type });

/** Every mode the slider can be in. */
const MODES = ["conversation", "flash", "ingestion", "ingestion-full", "ocr-solo", "big_brain"];

const guardFor = (
  files: ReturnType<typeof file>[],
  overrides: Partial<Parameters<typeof ingestGuard>[1]>,
) =>
  ingestGuard(analyzeFileSet(files, mimeOf), {
    isLocal: true,
    stackMode: "conversation",
    stackBooting: false,
    ...overrides,
  });

describe("analyzeFileSet", () => {
  it("treats an empty queue as neither text nor safe", () => {
    // "all" over an empty list is vacuously true, which would let a click with no
    // files through; the length check is what stops it.
    const analysis = analyzeFileSet([], mimeOf);
    expect(analysis.allFilesAreText).toBe(false);
    expect(analysis.allFilesArePdfOrText).toBe(false);
    expect(analysis.hasNonTextFiles).toBe(false);
  });

  it("recognises text by the browser's MIME", () => {
    const analysis = analyzeFileSet([file("x.txt", "text/plain")], mimeOf);
    expect(analysis.allFilesAreText).toBe(true);
    expect(analysis.hasNonTextFiles).toBe(false);
  });

  it("falls back to the extension when the browser reports nothing", () => {
    // The .md and .docx case this table exists for.
    const analysis = analyzeFileSet([file("a.md"), file("b.csv")], mimeOf);
    expect(analysis.allFilesAreText).toBe(true);
  });

  it("separates PDFs from images", () => {
    const pdf = analyzeFileSet([file("c.pdf")], mimeOf);
    expect(pdf.hasPdf).toBe(true);
    expect(pdf.hasImageFiles).toBe(false);
    expect(pdf.allFilesArePdfOrText).toBe(true);
    expect(pdf.allFilesAreText).toBe(false);

    const image = analyzeFileSet([file("d.png")], mimeOf);
    expect(image.hasImageFiles).toBe(true);
    expect(image.hasPdf).toBe(false);
    expect(image.allFilesArePdfOrText).toBe(false);
  });

  it("takes the whole queue into account, not the first file", () => {
    const analysis = analyzeFileSet([file("a.md"), file("d.png")], mimeOf);
    expect(analysis.allFilesAreText).toBe(false);
    expect(analysis.allFilesArePdfOrText).toBe(false);
    expect(analysis.hasNonTextFiles).toBe(true);
    expect(analysis.hasImageFiles).toBe(true);
  });

  it("knows the four text types the preprocessor handles", () => {
    expect([...TEXT_MIMES].sort()).toEqual([
      "application/json",
      "text/csv",
      "text/markdown",
      "text/plain",
    ]);
    expect(TEXT_MIMES.has(PDF_MIME)).toBe(false);
  });
});

describe("ingestGuard in cloud", () => {
  it("never blocks, whatever is queued", () => {
    for (const stackMode of MODES) {
      const guard = ingestGuard(analyzeFileSet([file("d.png")], mimeOf), {
        isLocal: false,
        stackMode,
        stackBooting: true,
      });
      expect(guard.safeToIngest).toBe(true);
      expect(guard.showSoftWarning).toBe(false);
      expect(guard.blockedByImages).toBe(false);
      expect(guard.blockedByNonText).toBe(false);
    }
  });
});

describe("ingestGuard while the stack boots", () => {
  it("blocks everything until the slots answer", () => {
    const guard = guardFor([file("a.md")], { stackBooting: true });
    expect(guard.safeToIngest).toBe(false);
    // Booting is not the user's mistake, so no warning is added on top of the
    // "waiting for models" hint.
    expect(guard.showSoftWarning).toBe(false);
    expect(guard.hasPdfInChatMode).toBe(false);
  });

  it("blocks even in a mode that would otherwise take anything", () => {
    const guard = guardFor([file("c.pdf")], { stackBooting: true, stackMode: "ingestion" });
    expect(guard.safeToIngest).toBe(false);
  });
});

describe("ingestGuard with text", () => {
  it("allows text in every mode, and warns outside the full-extraction ones", () => {
    for (const stackMode of MODES) {
      const guard = guardFor([file("a.md")], { stackMode });
      expect(guard.safeToIngest).toBe(true);
      expect(guard.blockedByImages).toBe(false);
      expect(guard.blockedByNonText).toBe(false);
      const expectWarning = !["ingestion", "ingestion-full", "big_brain"].includes(stackMode);
      expect(guard.showSoftWarning).toBe(expectWarning);
    }
  });
});

describe("ingestGuard with PDFs", () => {
  it("allows a PDF in a chat mode and says vision is off", () => {
    const guard = guardFor([file("c.pdf")], { stackMode: "conversation" });
    expect(guard.safeToIngest).toBe(true);
    expect(guard.hasPdfInChatMode).toBe(true);
    expect(guard.showSoftWarning).toBe(false);
  });

  it("says nothing about pdf-parse in a mode that uses vision", () => {
    const guard = guardFor([file("c.pdf")], { stackMode: "ingestion" });
    expect(guard.safeToIngest).toBe(true);
    expect(guard.hasPdfInChatMode).toBe(false);
  });

  it("treats a PDF as text-or-pdf but not as text", () => {
    // Which is why the soft warning does not fire for a PDF-only queue.
    const guard = guardFor([file("c.pdf")], { stackMode: "flash" });
    expect(guard.showSoftWarning).toBe(false);
    expect(guard.hasPdfInChatMode).toBe(true);
  });
});

describe("ingestGuard with images", () => {
  it("blocks an image in a chat mode and blames the OCR slot", () => {
    const guard = guardFor([file("d.png")], { stackMode: "conversation" });
    expect(guard.safeToIngest).toBe(false);
    expect(guard.blockedByImages).toBe(true);
    expect(guard.blockedByNonText).toBe(false);
  });

  it("allows an image in every mode that loads a vision model", () => {
    for (const stackMode of ["ingestion", "ingestion-full", "ocr-solo", "big_brain"]) {
      const guard = guardFor([file("d.png")], { stackMode });
      expect(guard.safeToIngest).toBe(true);
      expect(guard.blockedByImages).toBe(false);
    }
  });
});

describe("ingestGuard with a mixed queue", () => {
  it("blames the images when images are what blocks", () => {
    const guard = guardFor([file("a.md"), file("d.png")], { stackMode: "conversation" });
    expect(guard.blockedByImages).toBe(true);
    expect(guard.blockedByNonText).toBe(false);
  });

  it("blames the file type when there is no image to blame", () => {
    const guard = guardFor([file("a.md"), file("e.docx")], { stackMode: "conversation" });
    expect(guard.safeToIngest).toBe(false);
    expect(guard.blockedByImages).toBe(false);
    expect(guard.blockedByNonText).toBe(true);
  });

  it("blocks a text+PDF queue in a chat mode only when a third type appears", () => {
    // text + PDF is exactly the case pdf-parse covers.
    expect(
      guardFor([file("a.md"), file("c.pdf")], { stackMode: "conversation" }).safeToIngest,
    ).toBe(true);
    expect(
      guardFor([file("a.md"), file("c.pdf"), file("e.docx")], { stackMode: "conversation" })
        .safeToIngest,
    ).toBe(false);
  });
});
