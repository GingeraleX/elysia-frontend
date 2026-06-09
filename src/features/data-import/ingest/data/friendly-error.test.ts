/**
 * friendly-error.test.ts — the copy behind a failed import.
 *
 * The mapping is a precedence problem, not a lookup: several causes share the
 * phrase "not reachable", and the specific ones (Big Brain, the OCR slot, a dead
 * Flash slot) have to win — otherwise a user whose GPU is still loading is told
 * to check their internet connection and API key, which is both wrong and a
 * support ticket.
 */

import { describe, expect, it } from "bun:test";
import { toFriendlyError } from "./friendly-error";

const BIG_BRAIN = /Big Brain model is still loading/;
const IMAGE_READER = /image reader is not running/;
const PROCESSING_ENGINE = /processing engine is not running/;
const LOCAL_GENERIC = /The AI model is not ready/;
const CLOUD_GENERIC = /Could not reach the AI service/;
const RATE = /API rate limit reached/;
const CONTEXT = /too large to process/;
const TIMEOUT = /took too long to respond/;

describe("toFriendlyError", () => {
  it("passes an unrecognised error through unchanged", () => {
    // Anything the mapping does not know is still more useful than "error".
    const raw = "Weaviate returned 500 while writing batch 3";
    expect(toFriendlyError(raw, "local", "conversation")).toBe(raw);
  });

  it("recognises Big Brain by name, whatever the stack mode", () => {
    expect(toFriendlyError("big brain not ready", "local", "conversation")).toMatch(BIG_BRAIN);
  });

  it("treats any brain failure as Big Brain while in big_brain mode", () => {
    // The stack mode disambiguates: "brain not running" in another mode is not the
    // same slot.
    expect(toFriendlyError("brain slot not running", "local", "big_brain")).toMatch(BIG_BRAIN);
    expect(toFriendlyError("brain slot not running", "local", "conversation")).not.toMatch(
      BIG_BRAIN,
    );
  });

  it("recognises the image reader by its ports and aliases", () => {
    for (const raw of [
      "ocr vision failed",
      "ocr slot down",
      "connect :8083 refused",
      "image reader off",
    ]) {
      expect(toFriendlyError(raw, "local", "ingestion")).toMatch(IMAGE_READER);
    }
  });

  it("distinguishes a dead Flash slot by the word 'not reachable'", () => {
    // "flash" alone is not a failure — a log line about a flash model loads fine.
    expect(toFriendlyError("flash slot not reachable", "local", "conversation")).toMatch(
      PROCESSING_ENGINE,
    );
    expect(toFriendlyError("flash loaded in 12s", "local", "conversation")).toBe(
      "flash loaded in 12s",
    );
  });

  it("turns a dead Flash slot into the Big Brain message in big_brain mode", () => {
    // In that mode Flash is not part of the stack, so the copy points at the
    // model the user is actually waiting for.
    expect(toFriendlyError("flash not reachable", "local", "big_brain")).toMatch(BIG_BRAIN);
    expect(toFriendlyError("flash not reachable", "local", "big_brain")).not.toMatch(
      PROCESSING_ENGINE,
    );
  });

  it("gives the generic 'not running' message in the mode's own language", () => {
    expect(toFriendlyError("extractor not running", "local", "conversation")).toMatch(
      LOCAL_GENERIC,
    );
    expect(toFriendlyError("extractor not running", "cloud", "conversation")).toMatch(
      CLOUD_GENERIC,
    );
  });

  it("keeps the specific rules ahead of the generic one", () => {
    // Both would match the generic rule; the OCR copy is the actionable one.
    expect(toFriendlyError("ocr slot not running", "local", "ingestion")).toMatch(IMAGE_READER);
    expect(toFriendlyError("big brain not reachable", "local", "big_brain")).toMatch(BIG_BRAIN);
  });

  it("recognises rate limits by phrase and by status code", () => {
    expect(toFriendlyError("quota exceeded", "cloud", "conversation")).toMatch(RATE);
    expect(toFriendlyError("HTTP 429 from provider", "cloud", "conversation")).toMatch(RATE);
    expect(toFriendlyError("rate limit hit", "cloud", "conversation")).toMatch(RATE);
  });

  it("recognises context overflow by any of its three phrasings", () => {
    for (const raw of ["context limit reached", "context length exceeded", "prompt too large"]) {
      expect(toFriendlyError(raw, "local", "conversation")).toMatch(CONTEXT);
    }
  });

  it("recognises a timeout", () => {
    expect(toFriendlyError("request timed out after 120s", "local", "conversation")).toMatch(
      TIMEOUT,
    );
    expect(toFriendlyError("TimeoutError", "cloud", "conversation")).toMatch(TIMEOUT);
  });

  it("matches case-insensitively", () => {
    expect(toFriendlyError("QUOTA EXCEEDED", "cloud", "conversation")).toMatch(RATE);
    expect(toFriendlyError("Image Reader Off", "local", "ingestion")).toMatch(IMAGE_READER);
  });
});
