/**
 * tool-explainer.test.ts — saying what a tool did, in a person's words.
 *
 * The reasoning view used to print the router's machine id: a reader who asked
 * a question about their own contracts was told the turn ran `query`. That is
 * the name of a function, not an answer to "what did it do?". These cases pin
 * the reading that replaces it — one short label for the turn rail, one plain
 * sentence for the overview, and where the answer came from.
 *
 * Two properties matter beyond the wording. Every tool the contract names must
 * be readable, so a new tool cannot reach the screen as an identifier; and an
 * unknown tool must be admitted rather than guessed at, because a trace written
 * by a newer backend is still a turn the reader is entitled to see.
 */
import { describe, expect, it } from "bun:test";
import { TOOL_NAMES, type ToolName } from "@enviria/contracts";
import { TOOL_LABELS, TOOL_PLAIN_LABELS, TOOL_SOURCES, explainTool } from "./tool-explainer";

describe("the reading of a tool", () => {
  it("describes Silkode as reading the connected ERP records", () => {
    expect(explainTool("silkode")).toMatchObject({
      known: true,
      source: "own-data",
      labelKey: "chat.toolSilkode",
      plainKey: "chat.toolSilkodePlain",
    });
  });
  it("names a label and a plain sentence for every tool the contract knows", () => {
    // Totality is the point: a tool with no label is the defect being fixed.
    for (const name of TOOL_NAMES) {
      expect(TOOL_LABELS[name]).toBeString();
      expect(TOOL_PLAIN_LABELS[name]).toBeString();
      expect(TOOL_LABELS[name].length).toBeGreaterThan(0);
      expect(TOOL_PLAIN_LABELS[name].length).toBeGreaterThan(0);
    }
  });

  it("reads every tool as one the reader knows", () => {
    for (const name of TOOL_NAMES) {
      const explained = explainTool(name);
      expect(explained.known).toBe(true);
      expect(explained.id).toBe(name);
      expect(explained.labelKey).toBe(TOOL_LABELS[name]);
      expect(explained.plainKey).toBe(TOOL_PLAIN_LABELS[name]);
    }
  });

  it("gives every tool a sentence of its own", () => {
    // Two tools sharing a sentence would tell the reader the same thing about
    // two different turns — the repeated content this panel is being rid of.
    const sentences = TOOL_NAMES.map((name) => TOOL_PLAIN_LABELS[name]);
    expect(new Set(sentences).size).toBe(TOOL_NAMES.length);
  });

  it("gives every tool a label of its own", () => {
    const labels = TOOL_NAMES.map((name) => TOOL_LABELS[name]);
    expect(new Set(labels).size).toBe(TOOL_NAMES.length);
  });
});

describe("where the answer came from", () => {
  /** The tools that read the tenant's own records. */
  const ownData: ToolName[] = ["query", "aggregate", "visualize", "retrieve_structured"];

  it("says which tools read the reader's own data", () => {
    for (const name of ownData) {
      expect(TOOL_SOURCES[name]).toBe("own-data");
    }
  });

  it("separates the live internet from the reader's own data", () => {
    // The distinction a reader cares about most: an answer from their own
    // documents and an answer from a web page are different claims.
    expect(TOOL_SOURCES.web_search).toBe("web");
  });

  it("separates a recalled answer from a fresh lookup", () => {
    expect(TOOL_SOURCES.recall).toBe("conversation");
  });

  it("separates the model's own knowledge from any lookup", () => {
    expect(TOOL_SOURCES.text_response).toBe("model");
  });

  it("accounts for every tool", () => {
    for (const name of TOOL_NAMES) {
      expect(TOOL_SOURCES[name]).toBeString();
    }
  });
});

describe("a tool this reader has never heard of", () => {
  it("admits it rather than pretending to know it", () => {
    const explained = explainTool("weather");
    expect(explained.known).toBe(false);
    expect(explained.id).toBe("weather");
    expect(explained.source).toBe("unknown");
  });

  it("offers no label, so the reader is shown the name rather than a guess", () => {
    expect(explainTool("weather").labelKey).toBeUndefined();
  });

  it("still offers a sentence, so the overview is never blank", () => {
    expect(explainTool("weather").plainKey).toBeString();
  });

  it("does not read a property of Object as a tool", () => {
    expect(explainTool("toString").known).toBe(false);
    expect(explainTool("__proto__").known).toBe(false);
  });
});
