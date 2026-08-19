"use client";

import { TextPayload } from "@/domain/chat";
import MarkdownFormat from "../../components/markdown-format";
import InlineDisplays from "./inline-displays";
import { extractDisplayBlocks } from "./display-blocks";
import DisplaySkeleton from "./display-skeleton";

interface TextDisplayProps {
  payload: TextPayload[];
}

const TextDisplay: React.FC<TextDisplayProps> = ({ payload }) => {
  // Backend already strips <think>...</think> blocks char-by-char during streaming.
  // No frontend stripping needed — doing it here risks corrupting partial streamed text.
  const fullText = payload.map((p) => p.text).join("");
  const { cleanText, payloads, pending } = extractDisplayBlocks(fullText);

  return (
    // Same drop-in as every other display in the thread (SummaryDisplay,
    // CitationDisplay, the system messages): the class is what makes an answer
    // land rather than appear. This was the one component that had replaced it
    // with a one-shot fade, so the answer was the only block that did not move.
    <div className="chat-animation w-full max-w-full min-w-0 flex flex-col items-start justify-start gap-3">
      {cleanText && <MarkdownFormat text={cleanText} />}
      <InlineDisplays payloads={payloads} />
      {/* A display still being typed: a placeholder shaped like what is coming,
          instead of the half-written JSON that would overflow the column. */}
      {pending.map((p, i) => (
        <DisplaySkeleton key={`inline-pending-${i}`} type={p.type} />
      ))}
    </div>
  );
};

export default TextDisplay;
