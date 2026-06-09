import { Message, ResponsePayload } from "@/domain/chat";

/**
 * Plain text of an answer, for the copy button.
 *
 * Two separate problems live here:
 *
 * 1. Streaming. An answer arrives as MANY `text` messages, one per chunk, and
 *    RenderChat concatenates their `payload.objects[].text` to draw the bubble.
 *    Joining those messages with a separator copied "Here\n\n is the\n\n
 *    answer" — chunk boundaries are not sentence boundaries. Consecutive
 *    response messages are therefore merged the same way the renderer does.
 *
 * 2. Markdown. The bubble is rendered, the clipboard is pasted elsewhere, so
 *    the raw source (`**26 October 2026**`, `#`, pipes) is noise. The text is
 *    flattened to what the user actually reads, and tables become TSV so a
 *    copied sheet pastes into a spreadsheet as columns instead of one pipe row.
 */
export function buildAnswerText(messages: Message[]): string {
  if (!messages?.length) return "";

  const blocks: string[] = [];
  let stream = "";
  let lastQuery = "";

  const flush = () => {
    if (stream.trim()) blocks.push(stream);
    stream = "";
  };

  for (const message of messages) {
    if (message?.type !== "text") continue;
    const response = message.payload as ResponsePayload | undefined;
    if (!response || response.type !== "response" || !Array.isArray(response.objects)) {
      continue;
    }

    // A new query_id starts a new answer: paragraph break between answers, but
    // never between chunks of the same one.
    const queryId = message.query_id ?? "";
    if (queryId && lastQuery && queryId !== lastQuery) flush();
    lastQuery = queryId || lastQuery;

    const chunks = response.objects
      .map((object) => (typeof object?.text === "string" ? object.text : ""))
      .join("");
    stream += chunks;

    // The title is rendered above the answer; keep it only if it is not just
    // the first words of the chunk that follows.
    const title = response.metadata?.title?.trim();
    if (title && !chunks.trim().startsWith(title)) {
      // Titles belong to the answer they label, so they go first.
      stream = `${title}\n${stream}`;
    }
  }
  flush();

  return blocks.map(toPlainText).filter(Boolean).join("\n\n");
}

/** Machine payloads the model embeds for the chart/table renderers. */
const MACHINE_BLOCK = /```(?:display_payload|chart_payload)[\s\S]*?```/g;

function toPlainText(raw: string): string {
  let text = raw.replace(MACHINE_BLOCK, "");

  // Fenced code: keep the code, drop the fence line (the language hint is not
  // part of what the user reads as content).
  text = text.replace(
    /```[^\n]*\n?([\s\S]*?)```/g,
    (_, code: string) => `\n${code.replace(/\n$/, "")}\n`,
  );

  text = convertTables(text);

  text = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/^#{1,6}\s+/gm, "") // headings
    .replace(/^\s*>\s?/gm, "") // blockquotes
    .replace(/^\s*(?:---+|\*\*\*+|___+)\s*$/gm, "") // horizontal rules
    // Links keep their label; images disappear.
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    // Emphasis. `_` only counts when it is not inside a word, so identifiers
    // like "Chi_siamo" or "tenant_id" survive.
    .replace(/\*\*\*([^*]+)\*\*\*/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1$2")
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, "$1$2")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1");

  return text
    .replace(/[ \t]+$/gm, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Markdown table → tab-separated rows.
 *
 * Pasting markdown into Excel or Sheets puts the whole row in one cell and the
 * "|---|" separator line in the middle of the data. Tabs paste as columns.
 */
function convertTables(text: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let i = 0;

  const isRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
  const isDivider = (line: string) => /^\s*\|[\s:|-]+\|\s*$/.test(line);
  const cells = (line: string) =>
    line
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((cell) => cell.trim());
  /** The line at `index`, or null past the end — this walk is index-driven. */
  const lineAt = (index: number): string | null => lines[index] ?? null;

  while (i < lines.length) {
    const line = lineAt(i);
    if (line === null) break;
    const following = lineAt(i + 1);
    if (isRow(line) && following !== null && isDivider(following)) {
      const header = cells(line);
      out.push(header.join("\t"));
      i += 2;
      let rowLine = lineAt(i);
      while (rowLine !== null && isRow(rowLine)) {
        const row = cells(rowLine);
        // Pad/truncate so every row has the header's column count.
        while (row.length < header.length) row.push("");
        out.push(row.slice(0, header.length).join("\t"));
        i++;
        rowLine = lineAt(i);
      }
      continue;
    }
    out.push(line);
    i++;
  }

  return out.join("\n");
}
