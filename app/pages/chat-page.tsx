"use client";

import React, { useCallback, useEffect, useMemo, useState, useRef, useContext } from "react";
import { motion } from "framer-motion";

import { isReasoningEntry } from "@/app/types/chat";
import { FlowTurn, buildFlowTurns } from "@/app/utils/flow-graph";
import { Sparkles, RefreshCw, ArrowRight } from "lucide-react";

import QueryInput from "../components/chat/query-input";
import RenderChat from "../components/chat/render-chat";
import ChatStatusRow from "../components/chat/chat-status-row";
import ReasoningTab from "../components/chat/reasoning-tab";
import FlowDisplay from "../components/chat/flow-display";
import ChatModeBar, { ChatViewMode } from "../components/chat/chat-mode-bar";
import { ReactFlowProvider } from "@xyflow/react";
import DebugView from "../components/debugging/debug";
import { SocketContext } from "../components/contexts/socket-context";
import { SessionContext } from "../components/contexts/session-context";
import { ConversationContext } from "../components/contexts/conversation-context";
import { ChatProvider } from "../components/contexts/chat-context";
import { v4 as uuidv4 } from "uuid";
import { useDebug } from "../components/debugging/use-debug";
import RateLimitDialog from "../components/navigation/rate-limit-dialog";
import { CollectionContext } from "../components/contexts/collection-context";
import TreeSettingsView from "../components/configuration/tree-settings-view";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { getStarters } from "@/app/api/get-starters";
import dynamic from "next/dynamic";

const AbstractSphereScene = dynamic(
  () => import("@/app/components/threejs/abstract-sphere"),
  {
    ssr: false,
  }
);

export default function ChatPage() {
  const { sendQuery, socketOnline } = useContext(SocketContext);
  const { id, showRateLimitDialog } = useContext(SessionContext);
  const {
    addQueryToConversation,
    currentConversation,
    conversations,
    updateFeedbackForQuery,
    loadingConversation,
    addConversation,
  } = useContext(ConversationContext);

  const { getRandomPrompts, collections, collectionsError, loadingCollections } =
    useContext(CollectionContext);
  const { fetchDebug } = useDebug(id || "");
  const { t, prefs } = useLocalization();

  const [mode, setMode] = useState<ChatViewMode>("chat");
  // Ref for the scrollable chat container — used for jitter-free scroll-to-bottom
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const displacementStrength = useRef(0.0);
  const distortionStrength = useRef(0.0);
  // Track query count to prevent scroll-to-bottom firing on feedback updates.
  // Scroll should only fire when a NEW query is added (count increases), not
  // when an existing query's feedback field changes.
  const queryCountRef = useRef(0);

  const addDisplacement = (value: number) => {
    displacementStrength.current += value;
    displacementStrength.current = Math.min(displacementStrength.current, 0.1);
  };

  const addDistortion = (value: number) => {
    distortionStrength.current += value;
    distortionStrength.current = Math.min(distortionStrength.current, 0.3);
  };

  const [randomPrompts, setRandomPrompts] = useState<string[]>([]);
  // True while the backend is producing chips: the grid shows placeholders on
  // first paint and dims the current ones on Regenerate.
  const [startersLoading, setStartersLoading] = useState(false);
  const startersRequestRef = useRef(0);
  const startersKeyRef = useRef("");

  const handleSendQuery = async (
    query: string,
    route: string = "",
    mimick: boolean = false
  ) => {
    if (query.trim() === "" || currentStatus !== "") return;
    const trimmedQuery = query.trim();
    const query_id = uuidv4();

    const _conversation = conversations.find(
      (c) => c.id === currentConversation
    );

    if (_conversation === null || _conversation === undefined) {
      // No conversation in memory yet — auto-create one and send into it.
      // This covers: (a) fresh users before the context auto-selects, and
      // (b) any race where currentConversation is still null on first send.
      if (!id) return;
      const newConv = await addConversation(id);
      if (!newConv) return;
      // tree_index tags the turn for the flow-view edges; it is the number of
      // queries already in the conversation.
      const treeIndex = Object.keys(newConv.queries).length;
      const sent = await sendQuery(
        id,
        trimmedQuery,
        newConv.id,
        query_id,
        route,
        mimick,
        treeIndex
      );
      if (sent) {
        addQueryToConversation(newConv.id, trimmedQuery, query_id);
      }
      return;
    } else {
      // tree_index tags this turn for the flow-view edges — the number of
      // queries already in the conversation (fixes the old always-0 bug).
      const treeIndex = Object.keys(_conversation.queries).length;
      const sent = await sendQuery(
        id || "",
        trimmedQuery,
        _conversation.id,
        query_id,
        route,
        mimick,
        treeIndex
      );
      // Only mutate conversation state if the message was actually sent.
      // Skipping these when sendQuery returns false prevents dangling ghost
      // queries from appearing in the chat with no response.
      if (sent) {
        addQueryToConversation(_conversation.id, trimmedQuery, query_id);
      }
    }
  };

  const selectChat = () => {
    setMode("chat");
  };

  // The active conversation is the single source of truth. Query map, title,
  // status and flow turns are derived from it below instead of being mirrored
  // into four useState copies that an effect had to re-sync on every update.
  const activeConversation = useMemo(
    () =>
      currentConversation && conversations.length > 0
        ? conversations.find((c) => c.id === currentConversation) ?? null
        : null,
    [currentConversation, conversations]
  );
  const currentQuery = useMemo(
    () => activeConversation?.queries ?? {},
    [activeConversation]
  );
  const currentTitle = useMemo(
    () => activeConversation?.name ?? "",
    [activeConversation]
  );
  const currentStatus = useMemo(
    () => activeConversation?.current ?? "",
    [activeConversation]
  );
  const flowTurns = useMemo<FlowTurn[]>(() =>
    buildFlowTurns(
      activeConversation?.queries ?? {},
      activeConversation?.graph ?? null
    ), [activeConversation]);

  /**
   * Keep the view pinned to the newest text, but never drag a reader who has
   * scrolled up: `force` is only set for a turn the user just sent. The 160px
   * window admits one token batch without treating a deliberate scroll back to
   * the previous answer as "still following".
   */
  const pinToBottom = useCallback((force: boolean) => {
    const el = chatScrollRef.current;
    if (!el) return;
    if (!force && el.scrollHeight - el.scrollTop - el.clientHeight > 160) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  // A new turn always lands at the bottom. The message list also grows on every
  // streamed delta, which is what keeps the answer in view while it is written —
  // keying on the count alone let the text run off below the fold, and keying on
  // the status only followed the phase changes. Feedback updates change
  // currentQuery without growing it; the near-bottom guard keeps those still.
  useEffect(() => {
    const newCount = Object.keys(currentQuery).length;
    const countIncreased = newCount > queryCountRef.current;
    queryCountRef.current = newCount;
    pinToBottom(countIncreased);
  }, [currentQuery, pinToBottom]);

  // Phase changes (thinking → querying → writing) grow the status row.
  useEffect(() => {
    pinToBottom(false);
  }, [currentStatus, pinToBottom]);

  // Instant jump to bottom when switching conversations (no animation needed).
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ block: "end" });
    }
  }, [currentConversation]);

  useEffect(() => {
    // Switching conversations starts a fresh view; the reasoning and flow modes
    // address one conversation, so carrying the mode across would show the new
    // transcript behind an old panel.
    setMode("chat");
  }, [currentConversation]);

  // The thinking view is fed by the reasoning lines the backend streams during
  // a turn; transcripts saved before it emitted them carry none. A reasoning
  // view with nothing to show would read as a broken page, so the mode stays
  // unavailable until this conversation actually has a trace to explain.
  const conversationHasReasoning = useMemo(
    () =>
      Object.values(activeConversation?.queries ?? {}).some((query) =>
        query.messages.some(isReasoningEntry)
      ),
    [activeConversation]
  );

  // The trace keeps arriving while another view is on screen. Counting entries
  // and remembering how many have been seen lets the bar flag new ones without
  // a second panel covering the answer; opening the reasoning view marks them
  // read, and switching conversation resets the count downwards.
  const reasoningCount = useMemo(
    () =>
      Object.values(activeConversation?.queries ?? {}).reduce(
        (total, query) => total + query.messages.filter(isReasoningEntry).length,
        0
      ),
    [activeConversation]
  );
  const [seenReasoningCount, setSeenReasoningCount] = useState(0);
  useEffect(() => {
    if (mode === "reasoning" || reasoningCount < seenReasoningCount) {
      setSeenReasoningCount(reasoningCount);
    }
  }, [mode, reasoningCount, seenReasoningCount]);
  const hasNewReasoning =
    mode !== "reasoning" && reasoningCount > seenReasoningCount;

  // Auto-selection is handled by ConversationContext's URL-sync effect.
  // Do NOT duplicate it here — it races with programmatic selectConversation().

  // Collections drive the request: the backend samples these names, so a
  // re-fetch that returns the same list must not spend another LLM call.
  const collectionNamesKey = collections
    .map((c) => c.name)
    .filter(Boolean)
    .join(",");

  // getRandomPrompts is rebuilt on every render (it closes over the collection
  // list), so a ref keeps the memoized loader stable without freezing an old
  // copy of the templates.
  const getRandomPromptsRef = useRef(getRandomPrompts);
  useEffect(() => {
    getRandomPromptsRef.current = getRandomPrompts;
  }, [getRandomPrompts]);

  // Single loader for both the first paint and Regenerate. Local templates are
  // the fallback only: showing them first and swapping in the model's questions
  // a second later read as a flicker of generic suggestions.
  const loadStarters = useCallback(
    async (refresh: boolean) => {
      const request = ++startersRequestRef.current;
      const names = collectionNamesKey.split(",").filter(Boolean).slice(0, 4);

      if (!id || names.length === 0) {
        setRandomPrompts(getRandomPromptsRef.current(4));
        setStartersLoading(false);
        return;
      }

      setStartersLoading(true);
      const data = await getStarters(id, names.join(", "), prefs.language, refresh);
      // A later Regenerate wins over this response.
      if (request !== startersRequestRef.current) return;

      if (data.starters.length >= 2) {
        setRandomPrompts(data.starters.slice(0, 4));
      } else {
        // Nothing usable came back: keep what is on screen, or fall back to the
        // localized templates on first paint.
        setRandomPrompts((prev) =>
          prev.length > 0 ? prev : getRandomPromptsRef.current(4)
        );
      }
      setStartersLoading(false);
    },
    [collectionNamesKey, id, prefs.language]
  );

  useEffect(() => {
    // The request answers for one account, collection list and language; any
    // other combination asks again. While the collection list is still being
    // fetched there is nothing to ask about yet — waiting keeps the generic
    // templates from appearing and being replaced a moment later.
    if (!id || (collectionNamesKey === "" && loadingCollections)) return;

    const key = `${id}|${collectionNamesKey}|${prefs.language}`;
    if (startersKeyRef.current === key) return;
    startersKeyRef.current = key;
    setRandomPrompts([]);
    loadStarters(false);
  }, [id, collectionNamesKey, prefs.language, loadingCollections, loadStarters]);

  if (!socketOnline) {
    return (
      <div className="flex flex-col w-full h-full items-center justify-center">
        <div
          className={`absolute flex pointer-events-none -z-30 items-center justify-center lg:w-fit lg:h-fit w-full h-full fade-in`}
        >
          <div
            className={`cursor-pointer lg:w-[35vw] lg:h-[35vw] w-[90vw] h-[90vw]  `}
          >
            <AbstractSphereScene
              debug={false}
              displacementStrength={displacementStrength}
              distortionStrength={distortionStrength}
            />
          </div>
        </div>
        <p className="text-primary text-xl shine">{t("chat.loadingElysia")}</p>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col w-full h-full items-center justify-start">
      {/* Alt reveals the view switcher — chat / reasoning / decision tree;
          chat config is the gear beside them. The pull handle at the top of the
          page reaches the same bar on every viewport, so it no longer depends
          on finding the Alt key. */}
      <ChatModeBar
        mode={mode}
        onSelectMode={setMode}
        title={currentTitle}
        treeAvailable={flowTurns.length > 0}
        reasoningAvailable={conversationHasReasoning}
        reasoningActivity={hasNewReasoning}
        conversationAvailable={currentConversation != null}
      />
      {loadingConversation && (
        <div className="flex w-full h-screen justify-center items-center">
          <p className="text-[13px] text-primary shine">
            {t("chat.loadingConversation")}
          </p>
        </div>
      )}
      {mode === "chat" && !loadingConversation ? (
        <div ref={chatScrollRef} className="flex flex-col w-full max-h-[calc(100dvh-8rem)] lg:max-h-[calc(100dvh-5rem)] overflow-y-auto overflow-x-hidden justify-center items-center">
          <div className="flex flex-col w-full min-w-0 max-w-full md:w-[60vw] lg:w-[40vw] h-[80vh] ">
            {currentQuery &&
              Object.entries(currentQuery)
                .sort((a, b) => a[1].index - b[1].index)
                .map(([queryId, query], index, array) => (
                  <ChatProvider key={queryId}>
                    <RenderChat
                      key={queryId + index}
                      messages={query.messages}
                      conversationID={currentConversation || ""}
                      queryID={queryId}
                      finished={query.finished}
                      query_start={query.query_start}
                      query_end={query.query_end}
                      _collapsed={index !== array.length - 1}
                      NER={query.NER}
                      feedback={query.feedback}
                      updateFeedback={updateFeedbackForQuery}
                      addDisplacement={addDisplacement}
                      addDistortion={addDistortion}
                      handleSendQuery={handleSendQuery}
                      isLastQuery={index === array.length - 1}
                    />
                  </ChatProvider>
                ))}
            {/* The assistant's phase, where the answer will appear */}
            <ChatStatusRow status={currentStatus} />
            {/* Scroll anchor — always at the bottom of the message list */}
            <div ref={messagesEndRef} />
            {currentQuery && !(Object.keys(currentQuery).length === 0) && (
              <div>
                <hr className="w-full border-t border-transparent my-4 mb-20" />
              </div>
            )}
          </div>
          <div className="w-full justify-center items-center flex z-10">
            <QueryInput
              query_length={Object.keys(currentQuery).length}
              currentStatus={currentStatus}
              handleSendQuery={handleSendQuery}
              addDisplacement={addDisplacement}
              addDistortion={addDistortion}
              conversationId={currentConversation}
            />
          </div>
          {Object.keys(currentQuery).length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-30 -z-30 fade-in">
              <div className="lg:w-[28vw] lg:h-[28vw] w-[80vw] h-[80vw]">
                <AbstractSphereScene
                  debug={false}
                  displacementStrength={displacementStrength}
                  distortionStrength={distortionStrength}
                />
              </div>
            </div>
          )}
          {Object.keys(currentQuery).length === 0 && (
            <div className="absolute inset-0 flex flex-col justify-center items-center px-6 pb-40 fade-in">
              <div className="w-full md:w-[60vw] lg:w-[44vw] max-w-2xl flex flex-col items-center text-center">
                <p className="text-[14px] text-primary font-medium">
                  {t("chat.askElysia")}
                </p>
                <p className="mt-1 text-[12.5px] text-secondary/80 max-w-sm">
                  {t("chat.askElysiaSubtitle") || "Domanda in linguaggio naturale sui tuoi dati."}
                </p>

                {collectionsError && (
                  <p
                    role="alert"
                    data-testid="collections-error"
                    className="mt-4 max-w-sm rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12px] text-destructive"
                  >
                    {t("chat.collectionsRefused") || "Le collezioni non sono disponibili"}:{" "}
                    {collectionsError}
                  </p>
                )}

                {(randomPrompts.length > 0 || startersLoading) && (
                  <div className="mt-7 w-full">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11.5px] text-secondary/70">
                        {t("chat.suggestions") || "Suggerimenti"}
                      </span>
                      <button
                        type="button"
                        disabled={startersLoading}
                        onClick={() => loadStarters(true)}
                        className="inline-flex items-center gap-1 text-[11px] text-secondary/70 hover:text-primary transition-colors disabled:cursor-progress disabled:hover:text-secondary/70"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${startersLoading ? "animate-spin" : ""}`}
                          strokeWidth={1.8}
                        />
                        {t("chat.regenerate") || "Rigenera"}
                      </button>
                    </div>

                    <motion.div
                      className="grid grid-cols-1 md:grid-cols-2 gap-1.5"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: startersLoading ? 0.45 : 1 }}
                      transition={{ staggerChildren: 0.04, delayChildren: 0.05 }}
                    >
                      {randomPrompts.length === 0
                        ? [0, 1, 2, 3].map((slot) => (
                            <div
                              key={`starter-skeleton-${slot}`}
                              className="h-[52px] rounded-lg border border-border/40 bg-background_alt/25 animate-pulse"
                            />
                          ))
                        : randomPrompts.map((prompt, index) => (
                            <motion.button
                              key={index + "prompt"}
                              onClick={() => handleSendQuery(prompt)}
                              className="group/p relative flex items-center gap-2.5 rounded-lg border border-border/40 bg-background_alt/25 backdrop-blur-sm px-3 py-2.5 text-left transition-all duration-200 hover:border-accent/40 hover:bg-background_alt/45"
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.2,
                                delay: index * 0.04,
                                ease: "easeOut",
                              }}
                              whileTap={{ scale: 0.99 }}
                            >
                              <Sparkles
                                className="h-3 w-3 text-accent/70 shrink-0"
                                strokeWidth={1.8}
                              />
                              <p className="flex-1 text-[12px] text-primary/90 leading-snug line-clamp-2">
                                {prompt}
                              </p>
                              <ArrowRight
                                className="h-3 w-3 text-secondary/50 group-hover/p:text-accent group-hover/p:translate-x-0.5 transition-all shrink-0"
                                strokeWidth={1.8}
                              />
                            </motion.button>
                          ))}
                    </motion.div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : mode === "reasoning" ? (
        // A first-class view rather than an overlay docked beside the answer:
        // the same trace, reachable on a phone, where a second column has no
        // room. ReasoningTab owns what it collects; this only frames it.
        <div className="flex w-full flex-1 justify-center overflow-y-auto px-2 pt-5 pb-4">
          <div className="w-full max-w-2xl">
            <ReasoningTab variant="page" />
          </div>
        </div>
      ) : mode === "flow" ? (
        <ReactFlowProvider>
          <FlowDisplay turns={flowTurns} />
        </ReactFlowProvider>
      ) : mode === "debug" ? (
        <DebugView
          fetchDebug={fetchDebug}
          currentConversation={currentConversation || ""}
          conversations={conversations}
        />
      ) : mode === "settings" ? (
        <TreeSettingsView
          user_id={id || ""}
          conversation_id={currentConversation || ""}
          selectChat={selectChat}
        />
      ) : null}
      {showRateLimitDialog && <RateLimitDialog />}
    </div>
  );
}
