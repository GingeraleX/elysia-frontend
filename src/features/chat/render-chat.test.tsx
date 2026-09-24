/**
 * render-chat.test.tsx — the transcript's "the answer is coming" placeholder.
 *
 * A turn that has been asked but has not answered yet renders nothing at all
 * without a placeholder, which reads as a broken thread: the question is on
 * screen, the silence below it looks like a failure rather than a wait. The
 * placeholder holds the shape of the answer so the thread does not jump when
 * the first sentence lands.
 *
 * Three states are worth pinning: waiting (the placeholder is there), answered
 * (it is gone) and closed-without-an-answer (it is gone too — a finished turn
 * that produced nothing must not keep shimmering forever).
 */

import { describe, expect, it, mock } from "bun:test";
import { createContext, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { Message } from "@/domain/chat";

// The transcript now carries the ERP approval card, which reads the caller's
// identity and queue. A guest has neither, so the card stays out of the way and
// these placeholder/stop assertions render exactly as before. The context is
// kept whole because the transcript's other providers read it directly.
const guestAuth = {
  user: null,
  isLoading: false,
  isGuest: true,
  login: async () => {},
  register: async () => ({ pending: false, message: "" }),
  logout: () => {},
  continueAsGuest: () => {},
};
const AuthContext = createContext(guestAuth);
void mock.module("@/contexts/auth-context", () => ({
  AuthContext,
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => guestAuth,
}));
const { default: RenderChat } = await import("./render-chat");

const answer = (): Message => ({
  type: "text",
  id: "m1",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { type: "response", metadata: {}, objects: [{ text: "the answer" }] },
});

/** The card a turn ends with when the reader stopped it before any answer. */
const stopped = (): Message => ({
  type: "stopped",
  id: "m2",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { text: "This response was stopped before it finished." },
});

const render = (messages: Message[], finished: boolean) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RenderChat
        messages={messages}
        _collapsed={false}
        conversationID="c1"
        queryID="q1"
        finished={finished}
        query_start={new Date(0)}
        query_end={null}
        NER={null}
        feedback={null}
        updateFeedback={() => {}}
        addDisplacement={() => {}}
        addDistortion={() => {}}
        handleSendQuery={() => {}}
        isLastQuery={true}
      />
    </QueryClientProvider>,
  );

/** The placeholder's bars: one per line it stands in for. */
const bars = (html: string) => html.split("animate-pulse").length - 1;

describe("RenderChat — the answering placeholder", () => {
  it("stands in for the answer while the turn is still open", () => {
    expect(bars(render([], false))).toBe(3);
  });

  it("leaves as soon as there is something to read", () => {
    expect(bars(render([answer()], false))).toBe(0);
  });

  it("does not keep shimmering on a turn that is already finished", () => {
    // A closed turn with no answer is an empty state, not a wait: the
    // placeholder would pulse forever over nothing.
    expect(bars(render([], true))).toBe(0);
  });
});

describe("RenderChat — a turn the reader stopped", () => {
  it("shows the stop as an info card, not as an error", () => {
    // A stop is something the reader asked for. The error family would paint
    // it red and call it a fault, which is the opposite of what happened.
    const html = render([stopped()], true);
    expect(html).toContain("stopped before it finished");
    expect(html).toContain("border-secondary");
    expect(html).not.toContain("border-error");
  });
});
