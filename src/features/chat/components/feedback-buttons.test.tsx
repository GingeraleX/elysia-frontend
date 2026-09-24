/**
 * feedback-buttons.test.tsx — the answer the copy button is handed.
 *
 * It is asserted at first render on purpose. The text used to live in state
 * filled by an effect, which meant two things: a server render had nothing to
 * copy, and every streamed chunk added an update scheduled inside the
 * passive-effect flush — the counter React reports as "Maximum update depth
 * exceeded" while an answer is being written.
 *
 * The copy button is reduced to the text it receives, so the assertion reads
 * the value the clipboard would get rather than the button's own markup.
 */
import { describe, expect, it, mock } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { Message } from "@/domain/chat";

/** The copy button, reduced to the text it was handed. */
void mock.module("@/components/navigation/copy-button", () => ({
  default: ({ copyText }: { copyText: string }) => <span>{copyText}</span>,
}));

const { default: FeedbackButtons } = await import("./feedback-buttons");

/** One streamed chunk of the answer. */
const chunk = (text: string): Message => ({
  type: "text",
  id: `m-${text}`,
  conversation_id: "c-1",
  user_id: "u-1",
  query_id: "q-1",
  payload: { type: "response", metadata: null, objects: [{ text }] },
});

const render = (messages: Message[]) =>
  renderToStaticMarkup(
    <FeedbackButtons
      conversationID="c-1"
      queryID="q-1"
      messages={messages}
      query_start={new Date(0)}
      query_end={new Date(1000)}
      feedback={null}
      updateFeedback={() => {}}
    />,
  );

describe("the answer handed to the copy button", () => {
  it("is stitched from the streamed chunks at first render", () => {
    expect(render([chunk("Here "), chunk("is the answer")])).toContain("Here is the answer");
  });

  it("is empty when the turn has no answer yet", () => {
    expect(render([])).not.toContain("Here is the answer");
  });
});
