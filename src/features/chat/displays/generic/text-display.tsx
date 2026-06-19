"use client";

import { TextPayload, ResultPayload } from "@/domain/chat";
import MarkdownFormat from "../../components/markdown-format";
import RenderDisplay from "../../render-display";
import { ChatContext } from "@/contexts/chat-context";
import { useContext } from "react";
import { extractDisplayBlocks } from "./display-blocks";
import DisplaySkeleton from "./display-skeleton";

interface TextDisplayProps {
  payload: TextPayload[];
}

/**
 * Render a parsed ResultPayload as the right inline display component.
 *
 * The component is the same one a result frame is rendered by: a payload that
 * arrives in the answer and a payload that arrives as a frame are the same
 * payload, and a reader is entitled to the same card either way. The dispatch
 * lives in one place for exactly that reason — a second copy of it is how a
 * product ended up as a table of columns while its own card sat unused.
 */
const RenderInlinePayload: React.FC<{ payload: ResultPayload; index: number }> = ({
  payload,
  index,
}) => {
  const { handleResultPayloadChange } = useContext(ChatContext);

  return (
    <RenderDisplay
      payload={payload}
      index={index}
      messageId={`inline-${index}`}
      handleResultPayloadChange={handleResultPayloadChange}
    />
  );
};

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
      {payloads.map((p, i) => (
        <RenderInlinePayload key={`inline-payload-${i}`} payload={p} index={i} />
      ))}
      {/* A display still being typed: a placeholder shaped like what is coming,
          instead of the half-written JSON that would overflow the column. */}
      {pending.map((p, i) => (
        <DisplaySkeleton key={`inline-pending-${i}`} type={p.type} />
      ))}
    </div>
  );
};

export default TextDisplay;