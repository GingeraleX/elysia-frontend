"use client";

import React, { useCallback, useEffect, useMemo, useState, useRef, useContext } from "react";
import { motion } from "framer-motion";

import { Query } from "@/app/types/chat";
import { DecisionTreeNode } from "@/app/types/objects";
import { Sparkles, RefreshCw, ArrowRight } from "lucide-react";

import QueryInput from "../components/chat/QueryInput";
import RenderChat from "../components/chat/RenderChat";
import ChatStatusRow from "../components/chat/ChatStatusRow";
import ReasoningTab from "../components/chat/ReasoningTab";
import FlowDisplay from "../components/chat/FlowDisplay";
import ChatModeBar, { ChatViewMode } from "../components/chat/ChatModeBar";
import { ReactFlowProvider } from "@xyflow/react";
import DebugView from "../components/debugging/debug";
import { SocketContext } from "../components/contexts/SocketContext";
import { SessionContext } from "../components/contexts/SessionContext";
import { ConversationContext } from "../components/contexts/ConversationContext";
import { ChatProvider } from "../components/contexts/ChatContext";
import { v4 as uuidv4 } from "uuid";
import { useDebug } from "../components/debugging/useDebug";
import RateLimitDialog from "../components/navigation/RateLimitDialog";
import { CollectionContext } from "../components/contexts/CollectionContext";
import TreeSettingsView from "../components/configuration/TreeSettingsView";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";
import { getStarters } from "@/app/api/getStarters";
import dynamic from "next/dynamic";

const AbstractSphereScene = dynamic(
  () => import("@/app/components/threejs/AbstractSphere"),
  {
    ssr: false,
  }
);

export default function ChatPage() {
  const { sendQuery, socketOnline } = useContext(SocketContext);
  const { id, showRateLimitDialog } = useContext(SessionContext);
  const {
    changeBaseToQuery,
    addTreeToConversation,
    addQueryToConversation,
    currentConversation,
    conversations,
    updateFeedbackForQuery,
    loadingConversation,
    addConversation,
  } = useContext(ConversationContext);

  const { getRandomPrompts, collections, loadingCollections } = useContext(CollectionContext);
  const { fetchDebug } = useDebug(id || "");
  const { t, prefs } = useLocalization();

  const [currentQuery, setCurrentQuery] = useState<{
    [key: string]: Query;
  }>({});
  const [currentTitle, setCurrentTitle] = useState<string>("");
  const [currentStatus, setCurrentStatus] = useState<string>("");
  const [mode, setMode] = useState<ChatViewMode>("chat");
  const [currentTrees, setCurrentTrees] = useState<DecisionTreeNode[]>([]);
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
      const treeIndex = newConv.tree?.length ?? 0;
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
        // Push the tree this turn will be drawn on, then name it — the order
        // matters: changeBaseToQuery labels the last (new) copy, so naming
        // first would rename the previous turn and leave this one generic.
        addTreeToConversation(newConv.id);
        changeBaseToQuery(newConv.id, trimmedQuery);
        addQueryToConversation(newConv.id, trimmedQuery, query_id);
      }
      return;
    } else {
      // tree_index = current tree count before addTreeToConversation is called.
      // After addTreeToConversation pushes a copy, it becomes c.tree[tree_index].
      // Fixes GAP-9: backend was always sending tree_index: 0 for all queries.
      const treeIndex = _conversation.tree?.length ?? 0;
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
        // Same order as above: append the turn's tree, then label it.
        addTreeToConversation(_conversation.id);
        changeBaseToQuery(_conversation.id, trimmedQuery);
        addQueryToConversation(_conversation.id, trimmedQuery, query_id);
      }
    }
  };

  const selectChat = () => {
    setMode("chat");
  };

  useEffect(() => {
    setCurrentQuery(
      currentConversation && conversations.length > 0
        ? conversations.find((c) => c.id === currentConversation)?.queries || {}
        : {}
    );
    setCurrentStatus(
      currentConversation && conversations.length > 0
        ? conversations.find((c) => c.id === currentConversation)?.current || ""
        : ""
    );
    setCurrentTrees(
      currentConversation && conversations.length > 0
        ? conversations.find((c) => c.id === currentConversation)?.tree || []
        : []
    );
    setCurrentTitle(
      currentConversation && conversations.length > 0
        ? conversations.find((c) => c.id === currentConversation)?.name || ""
        : ""
    );
  }, [currentConversation, conversations]);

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
    setMode("chat");
  }, [currentConversation]);

  // The thinking panel is fed by the reasoning lines the backend streams during
  // a turn; transcripts saved before it emitted them carry none. An empty box
  // parked beside the answer would read as a broken column, so it is mounted
  // only once this conversation actually has a trace to show.
  const conversationHasReasoning = useMemo(() => {
    const conv = conversations.find((c) => c.id === currentConversation);
    return Object.values(conv?.queries ?? {}).some((query) =>
      query.messages.some(
        (message) =>
          message?.type === "text" &&
          (message.payload as { metadata?: { reasoning?: boolean } })?.metadata
            ?.reasoning === true
      )
    );
  }, [conversations, currentConversation]);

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
      {/* Alt reveals the view switcher — chat / decision tree; chat config is
          the gear beside them. On touch, where there is no Alt key, the same
          bar is pulled down from the handle at the top of the page. */}
      <ChatModeBar
        mode={mode}
        onSelectMode={setMode}
        title={currentTitle}
        treeAvailable={currentTrees.length > 0}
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
      ) : mode === "flow" ? (
        <ReactFlowProvider>
          <FlowDisplay currentTrees={currentTrees} />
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
      {/* Thinking trace, docked beside the conversation on wide screens. It is a
          second column, so it stays out of the way where there is no room for
          one — and it only appears once there is a trace to explain. */}
      {mode === "chat" && !loadingConversation && conversationHasReasoning && (
        <div className="pointer-events-none absolute inset-y-0 right-2 z-20 hidden lg:block">
          <div className="pointer-events-auto">
            <ReasoningTab />
          </div>
        </div>
      )}
      {showRateLimitDialog && <RateLimitDialog />}
    </div>
  );
}
