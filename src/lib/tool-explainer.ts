/**
 * Saying what a tool did, in a person's words.
 *
 * The reasoning view used to print the router's machine id in a monospace chip:
 * a reader who asked about their own contracts was told the turn ran `query`.
 * That is the name of a function. This is the reading that replaces it.
 *
 * Two readings, because two surfaces ask different questions. The turn rail has
 * room for a name — "Document search" — and the overview has room for a sentence
 * about what happened — "Looked through your own documents". Neither repeats the
 * other, and neither repeats where the answer came from: that is carried by the
 * icon and the accent, so the sentence is free to say what the tool *did*.
 *
 * Pure, and total over the contract's vocabulary. A tool the contract names
 * cannot reach the screen as an identifier, because the maps below would not
 * compile without it.
 */

import { isToolName, type ToolName } from "@enviria/contracts";

/**
 * Where the answer came from.
 *
 * Drives the icon and the accent, never copy of its own: the plain sentence
 * already says where the tool looked, and a chip repeating it would be the
 * duplicated content this panel is being rid of.
 */
export type AnswerSource = "own-data" | "web" | "conversation" | "model" | "unknown";

/** The short name of each tool, for the turn rail and the flow. */
export const TOOL_LABELS: Record<ToolName, string> = {
  text_response: "chat.toolTextResponse",
  recall: "chat.toolRecall",
  query: "chat.toolQuery",
  aggregate: "chat.toolAggregate",
  visualize: "chat.toolVisualize",
  retrieve_structured: "chat.toolRetrieveStructured",
  web_search: "chat.toolWebSearch",
  silkode: "chat.toolSilkode",
};

/** What each tool did, as one sentence, for the overview. */
export const TOOL_PLAIN_LABELS: Record<ToolName, string> = {
  text_response: "chat.toolTextResponsePlain",
  recall: "chat.toolRecallPlain",
  query: "chat.toolQueryPlain",
  aggregate: "chat.toolAggregatePlain",
  visualize: "chat.toolVisualizePlain",
  retrieve_structured: "chat.toolRetrieveStructuredPlain",
  web_search: "chat.toolWebSearchPlain",
  silkode: "chat.toolSilkodePlain",
};

/** Which body of knowledge each tool read. */
export const TOOL_SOURCES: Record<ToolName, AnswerSource> = {
  text_response: "model",
  recall: "conversation",
  query: "own-data",
  aggregate: "own-data",
  visualize: "own-data",
  retrieve_structured: "own-data",
  web_search: "web",
  silkode: "own-data",
};

/** A tool named, read, and placed. */
export interface ToolExplanation {
  /** The machine id, as the trace recorded it. */
  id: string;
  /**
   * The short name's key.
   *
   * Absent for a tool this reader does not know: the caller shows the id rather
   * than a guess, and this is the only place a machine name may appear.
   */
  labelKey?: string;
  /** What it did, as a sentence. Always present, so the overview is never blank. */
  plainKey: string;
  /** Where the answer came from. */
  source: AnswerSource;
  /** Whether this reader has words for the tool. */
  known: boolean;
}

/**
 * The tool, explained.
 *
 * An unknown tool is admitted rather than dropped. A trace written by a newer
 * backend is still a turn the reader is entitled to see, and saying "a tool this
 * version cannot name" is honest where a description of it would be invented.
 */
export function explainTool(tool: string): ToolExplanation {
  if (!isToolName(tool)) {
    return {
      id: tool,
      plainKey: "chat.toolUnknownPlain",
      source: "unknown",
      known: false,
    };
  }
  return {
    id: tool,
    labelKey: TOOL_LABELS[tool],
    plainKey: TOOL_PLAIN_LABELS[tool],
    source: TOOL_SOURCES[tool],
    known: true,
  };
}
