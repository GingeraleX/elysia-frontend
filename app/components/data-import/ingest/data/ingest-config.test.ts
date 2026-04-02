/**
 * ingest-config.test.ts — what the page accepts, and the two conversions it needs.
 *
 * The MIME guess is the one that matters: the backend picks a preprocessor by
 * MIME, and `File.type` is empty for `.md` and `.docx` in enough browsers that a
 * guess which returned something wrong would break those uploads silently — the
 * file is accepted, sent, and then rejected server-side.
 */

import { describe, expect, it } from "bun:test";
import {
  ACCEPTED,
  ACCEPT_LABEL,
  guessMimeFromExtension,
  UNKNOWN_MIME,
  wsUrl,
} from "./ingest-config";

describe("ACCEPTED", () => {
  it("lists extensions, one per accepted file family", () => {
    const extensions = ACCEPTED.split(",");
    expect(extensions).toContain(".pdf");
    expect(extensions).toContain(".docx");
    expect(extensions).toContain(".md");
    expect(extensions).toContain(".png");
    expect(extensions.every((extension) => extension.startsWith("."))).toBe(true);
  });

  it("matches the label: every advertised family resolves to a known type", () => {
    // The label is what the user reads; the attribute is what the picker
    // enforces. A family in one and not the other is a file the user can select
    // on one browser and not the next.
    for (const token of ACCEPT_LABEL.split(" · ")) {
      expect(guessMimeFromExtension(`file.${token.toLowerCase()}`)).not.toBe(UNKNOWN_MIME);
    }
  });

  it("has no spaces, which some browsers treat as part of the type", () => {
    expect(ACCEPTED).not.toContain(" ");
  });
});

describe("guessMimeFromExtension", () => {
  it("maps the extensions the page advertises", () => {
    expect(guessMimeFromExtension("notes.md")).toBe("text/markdown");
    expect(guessMimeFromExtension("report.docx")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(guessMimeFromExtension("sheet.xlsx")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(guessMimeFromExtension("scan.png")).toBe("image/png");
    expect(guessMimeFromExtension("scan.jpeg")).toBe("image/jpeg");
  });

  it("takes the last extension of a name that has several", () => {
    expect(guessMimeFromExtension("q1.report.final.pdf")).toBe("application/pdf");
    expect(guessMimeFromExtension("archive.tar.txt")).toBe("text/plain");
  });

  it("ignores case", () => {
    // Files arrive with the extension as the user typed it, and .PDF is common.
    expect(guessMimeFromExtension("INVOICE.PDF")).toBe("application/pdf");
    expect(guessMimeFromExtension("Notes.MD")).toBe("text/markdown");
  });

  it("falls back to the unknown type rather than guessing", () => {
    // The backend rejects this type instead of running the wrong preprocessor.
    expect(guessMimeFromExtension("model.glb")).toBe(UNKNOWN_MIME);
    expect(guessMimeFromExtension("no-extension")).toBe(UNKNOWN_MIME);
    expect(guessMimeFromExtension("")).toBe(UNKNOWN_MIME);
  });

  it("does not treat a dot in a directory as the extension", () => {
    // Browsers send only the base name, but a dropped folder path would otherwise
    // resolve to the directory's last segment.
    expect(guessMimeFromExtension("a.b/report")).toBe(UNKNOWN_MIME);
  });
});

describe("wsUrl", () => {
  it("upgrades http to ws", () => {
    expect(wsUrl("http://localhost:3000")).toBe("ws://localhost:3000/ws/process_collection");
  });

  it("upgrades https to wss", () => {
    // The same replacement produces both, which is why it is one rule.
    expect(wsUrl("https://app.example.com")).toBe("wss://app.example.com/ws/process_collection");
  });

  it("leaves an already-websocket base alone", () => {
    expect(wsUrl("ws://127.0.0.1:3000")).toBe("ws://127.0.0.1:3000/ws/process_collection");
  });
});
