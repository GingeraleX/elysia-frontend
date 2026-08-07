"use client";

import React, { useCallback, useEffect, useMemo, useState, useRef, useContext } from "react";
import { motion } from "framer-motion";

import { isReasoningEntry } from "@/domain/chat";
import { FlowTurn, buildFlowTurns } from "@/lib/flow-graph";
import { Sparkles, RefreshCw, ArrowRight } from "lucide-react";

import QueryInput from "../features/chat/query-input";
import RenderChat from "../features/chat/render-chat";
import ChatStatusRow from "../features/chat/chat-status-row";
import ReasoningPanel from "../features/chat/reasoning/reasoning-panel";
import ChatModeBar, { type ChatViewMode } from "../features/chat/chat-mode-bar";
import ChatViewDropdown from "../features/chat/chat-view-dropdown";
import { useTheme } from "@/features/theme/theme-context";
import { SocketContext } from "../contexts/socket-context";
import { SessionContext } from "../contexts/session-context";
import { ConversationContext } from "../contexts/conversation-context";
import { ChatProvider } from "../contexts/chat-context";
import { useAuth } from "@/contexts/auth-context";
import { v4 as uuidv4 } from "uuid";
import RateLimitDialog from "../components/navigation/rate-limit-dialog";
import { QuotaDialogHost } from "../features/chat/upgrade-dialog";
import { CollectionContext } from "../contexts/collection-context";
import TreeSettingsView from "../features/configuration/tree-settings-view";
import { RouterContext } from "../contexts/router-context";
import { useLocalization } from "@/contexts/localization-context";
import { getStarters } from "@/lib/api/get-starters";
import {
  canSendQuery,
  chatBarClearance,
  chatBarKind,
  nextDisplacement,
  nextDistortion,
  runningQueryId,
  scrollPolicy,
  transcriptSize,
  type TranscriptSize,
} from "./chat-page-rules";
import { hasExplainableTurn } from "@/lib/trace-explainer";
import { collectTurns } from "@/lib/chat-turns";
import { isOwnerRole } from "@/lib/roles";
import { LoadingIndicator } from "@/components/loading/loading-indicator";
import { SkeletonText } from "@/components/loading/skeleton-text";
import { Skeleton } from "@/components/ui/skeleton";
import { Notice } from "@/components/ui/notice";
import { emptyWorkspaceState } from "@/features/chat/empty-workspace";
import { EmptyWorkspaceGuide } from "@/features/chat/empty-workspace-guide";
import { ChatBlobBackdrop } from "@/features/chat/chat-blob-backdrop";
import dynamic from "next/dynamic";

const AbstractSphereScene = dynamic(() => import("@/features/threejs/abstract-sphere"), {
  ssr: false,
});

export default function ChatPage() {
  const { sendQuery, stopQuery, socketOnline } = useContext(SocketContext);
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
  const { t, prefs } = useLocalization();
  const { changePage } = useContext(RouterContext);
  const { user } = useAuth();
  // The layout decides the shape of the chat bar: the Enviria layout slides
  // one in and out, the classic one carries upstream's fixed dropdown.
  const { theme } = useTheme();
  const barKind = chatBarKind(theme.layout.layoutPreset);

  const [mode, setMode] = useState<ChatViewMode>("chat");
  // Ref for the scrollable chat container — used for jitter-free scroll-to-bottom
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const displacementStrength = useRef(0.0);
  const distortionStrength = useRef(0.0);
  // The transcript size the scroll policy last saw. A feedback vote replaces a
  // query object without growing the transcript; only growth may scroll.
  const transcriptSizeRef = useRef<TranscriptSize>({ queries: 0, messages: 0 });

  // Stable identities: the transcript panel lists these as effect
  // dependencies, so a fresh function on every render made it re-run its
  // effect on every conversation update.
  const addDisplacement = useCallback((value: number) => {
    displacementStrength.current = nextDisplacement(displacementStrength.current, value);
  }, []);

  const addDistortion = useCallback((value: number) => {
    distortionStrength.current = nextDistortion(distortionStrength.current, value);
  }, []);

  const [randomPrompts, setRandomPrompts] = useState<string[]>([]);
  // True while the backend is producing chips: the grid shows placeholders on
  // first paint and dims the current ones on Regenerate.
  const [startersLoading, setStartersLoading] = useState(false);
  const startersRequestRef = useRef(0);
  const startersKeyRef = useRef("");

  const handleSendQuery = async (query: string) => {
    if (!canSendQuery(query, currentStatus)) return;
    const trimmedQuery = query.trim();
    const query_id = uuidv4();

    const _conversation = conversations.find((c) => c.id === currentConversation);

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
      const sent = await sendQuery(id, trimmedQuery, newConv.id, query_id, treeIndex);
      if (sent) {
        addQueryToConversation(newConv.id, trimmedQuery, query_id);
      }
      return;
    } else {
      // tree_index tags this turn for the flow-view edges — the number of
      // queries already in the conversation (fixes the old always-0 bug).
      const treeIndex = Object.keys(_conversation.queries).length;
      const sent = await sendQuery(id || "", trimmedQuery, _conversation.id, query_id, treeIndex);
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
        ? (conversations.find((c) => c.id === currentConversation) ?? null)
        : null,
    [currentConversation, conversations],
  );
  const currentQuery = useMemo(() => activeConversation?.queries ?? {}, [activeConversation]);
  const currentTitle = useMemo(() => activeConversation?.name ?? "", [activeConversation]);
  const currentStatus = useMemo(() => activeConversation?.current ?? "", [activeConversation]);
  // The turn a stop would cancel is read from the transcript, not remembered:
  // the id survives a reload, and there is no second state to keep in step.
  const runningQuery = useMemo(() => runningQueryId(currentQuery), [currentQuery]);
  const handleStopQuery = useCallback(() => {
    if (runningQuery) stopQuery(runningQuery);
  }, [runningQuery, stopQuery]);
  const flowTurns = useMemo<FlowTurn[]>(
    () => buildFlowTurns(activeConversation?.queries ?? {}, activeConversation?.graph ?? null),
    [activeConversation],
  );

  // What the empty conversation should offer. A tenant with no collections gets
  // the tutorial rather than questions about data that does not exist; while
  // the list is still being read it gets a placeholder, not advice.
  const emptyState = useMemo(
    () =>
      emptyWorkspaceState({
        collections: collections.length,
        loading: loadingCollections,
        error: collectionsError,
      }),
    [collections.length, loadingCollections, collectionsError],
  );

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

  // A new turn always lands at the bottom; a streamed delta keeps the answer in
  // view while it is written, but only for a reader already near the bottom.
  // Anything that changes a query without growing the transcript — a feedback
  // vote above all — leaves the scroll position exactly where the reader put it.
  useEffect(() => {
    const size = transcriptSize(currentQuery);
    const policy = scrollPolicy(transcriptSizeRef.current, size);
    transcriptSizeRef.current = size;
    if (policy === "force") pinToBottom(true);
    else if (policy === "follow") pinToBottom(false);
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

  // The thinking view is fed by two things: the reasoning lines the backend
  // streams during a turn, and the trace the turn persists. Transcripts saved
  // before the trace existed carry neither, and a reasoning view with nothing
  // to show would read as a broken page, so the mode stays unavailable until
  // this conversation actually has something to explain.
  const conversationHasReasoning = useMemo(
    () => hasExplainableTurn(activeConversation?.queries ?? {}),
    [activeConversation],
  );

  // The owner alone may read the technical pages — the waterfall and the
  // verbatim prompts. The backend guards the raw material it reads; this gate
  // is what keeps those pages out of the strip for everyone else, so the panel
  // shows what the reader may open rather than what they may not.
  const isOwner = isOwnerRole(user?.role);
  const conversation = useMemo(() => collectTurns(activeConversation), [activeConversation]);

  // The trace keeps arriving while another view is on screen. Counting entries
  // and remembering how many have been seen lets the bar flag new ones without
  // a second panel covering the answer; opening the reasoning view marks them
  // read, and switching conversation resets the count downwards.
  const reasoningCount = useMemo(
    () =>
      Object.values(activeConversation?.queries ?? {}).reduce(
        (total, query) => total + query.messages.filter(isReasoningEntry).length,
        0,
      ),
    [activeConversation],
  );
  const [seenReasoningCount, setSeenReasoningCount] = useState(0);
  useEffect(() => {
    if (mode === "reasoning" || reasoningCount < seenReasoningCount) {
      setSeenReasoningCount(reasoningCount);
    }
  }, [mode, reasoningCount, seenReasoningCount]);
  const hasNewReasoning = mode !== "reasoning" && reasoningCount > seenReasoningCount;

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
        // No collections: the empty workspace shows the tutorial, and there is
        // nothing to generate starter questions from — asking the backend for
        // them would produce questions about data the tenant does not have.
        setRandomPrompts([]);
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
        setRandomPrompts((prev) => (prev.length > 0 ? prev : getRandomPromptsRef.current(4)));
      }
      setStartersLoading(false);
    },
    [collectionNamesKey, id, prefs.language],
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
        {/* The offline splash's blob — the theme's chat-blob switch owns it, like
            every other blob this view paints. */}
        <ChatBlobBackdrop
          layerClassName="absolute flex pointer-events-none -z-30 items-center justify-center lg:w-fit lg:h-fit w-full h-full fade-in"
          sphereClassName="cursor-pointer lg:w-[35vw] lg:h-[35vw] w-[90vw] h-[90vw]  "
        >
          <AbstractSphereScene
            debug={false}
            displacementStrength={displacementStrength}
            distortionStrength={distortionStrength}
          />
        </ChatBlobBackdrop>
        <LoadingIndicator label={t("chat.loadingElysia")} size="lg" />
      </div>
    );
  }

  return (
    <div className="relative flex flex-col w-full h-full items-center justify-start">
      {/* The bar is the layout's own. The Enviria layout gets the sliding
          switcher — the pull handle at the top of the page reaches the same
          bar on every viewport, so the bar is never behind a shortcut the
          reader has to learn. The classic layout has no panel to slide, so it
          gets upstream's fixed dropdown instead. */}
      {barKind === "slider" ? (
        <ChatModeBar
          mode={mode}
          onSelectMode={setMode}
          title={currentTitle}
          reasoningAvailable={conversationHasReasoning || flowTurns.length > 0}
          reasoningActivity={hasNewReasoning}
          conversationAvailable={currentConversation != null}
        />
      ) : (
        <ChatViewDropdown
          mode={mode}
          onSelectMode={setMode}
          title={currentTitle}
          reasoningAvailable={conversationHasReasoning || flowTurns.length > 0}
          conversationAvailable={currentConversation != null}
        />
      )}
      {loadingConversation && (
        <div className="flex w-full h-screen justify-center items-center">
          <LoadingIndicator label={t("chat.loadingConversation")} size="sm" />
        </div>
      )}
      {mode === "chat" && !loadingConversation ? (
        <div
          ref={chatScrollRef}
          className="flex flex-col w-full max-h-[calc(100dvh-8rem)] lg:max-h-[calc(100dvh-5rem)] overflow-y-auto overflow-x-hidden justify-center items-center"
        >
          <div className="flex flex-col w-full min-w-0 max-w-full md:w-[60vw] lg:w-[40vw] h-[80vh] ">
            {currentQuery &&
              Object.entries(currentQuery)
                .sort((a, b) => a[1].index - b[1].index)
                .map(([queryId, query], index, array) => (
                  <ChatProvider key={queryId} messages={query.messages}>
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
              onStop={handleStopQuery}
              addDisplacement={addDisplacement}
              addDistortion={addDistortion}
              conversationId={currentConversation}
            />
          </div>
          {Object.keys(currentQuery).length === 0 && (
            <ChatBlobBackdrop
              layerClassName="pointer-events-none absolute inset-0 flex items-center justify-center opacity-30 -z-30 fade-in"
              sphereClassName="lg:w-[28vw] lg:h-[28vw] w-[80vw] h-[80vw]"
            >
              <AbstractSphereScene
                debug={false}
                displacementStrength={displacementStrength}
                distortionStrength={distortionStrength}
              />
            </ChatBlobBackdrop>
          )}
          {Object.keys(currentQuery).length === 0 && (
            <div className="absolute inset-0 flex flex-col justify-center items-center px-6 pb-40 fade-in">
              <div className="w-full md:w-[60vw] lg:w-[44vw] max-w-2xl flex flex-col items-center text-center">
                <p className="text-[14px] text-primary font-medium">{t("chat.askElysia")}</p>
                <p className="mt-1 text-[12.5px] text-secondary/80 max-w-sm">
                  {t("chat.askElysiaSubtitle") || "Domanda in linguaggio naturale sui tuoi dati."}
                </p>

                {collectionsError && (
                  <Notice
                    tone="error"
                    role="alert"
                    data-testid="collections-error"
                    className="mt-4 max-w-sm"
                    title={t("chat.collectionsRefused") || "Le collezioni non sono disponibili"}
                  >
                    {collectionsError}
                  </Notice>
                )}

                {emptyState === "loading" ? (
                  <SkeletonText key="starters-loading" lines={3} className="mt-7 max-w-sm" />
                ) : emptyState === "onboarding" ? (
                  <EmptyWorkspaceGuide onImport={() => changePage("import")} />
                ) : randomPrompts.length > 0 || startersLoading ? (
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
                        <RefreshCw className="h-3 w-3" strokeWidth={1.8} />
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
                            <Skeleton
                              key={`starter-skeleton-${slot}`}
                              className="h-[52px] rounded-lg border border-border/40 bg-background_alt/25"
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
                ) : null}
              </div>
            </div>
          )}
        </div>
      ) : mode === "reasoning" ? (
        // One view for the whole turn: the graph, the plain reading, the
        // evidence, and the owner's technical pages. The Enviria bar floats
        // above this container, so the container reserves its height — without
        // that the turn picker started underneath the bar and could not be
        // clicked. The classic bar is a row of its own and has already taken
        // its space, so reserving it again left a hole above the content.
        <div
          className="flex w-full flex-1 min-h-0 flex-col px-2 pb-2"
          style={{ paddingTop: chatBarClearance(barKind) }}
        >
          <ReasoningPanel conversation={conversation} flowTurns={flowTurns} isOwner={isOwner} />
        </div>
      ) : mode === "settings" ? (
        <TreeSettingsView
          user_id={id || ""}
          conversation_id={currentConversation || ""}
          selectChat={selectChat}
        />
      ) : null}
      {showRateLimitDialog && <RateLimitDialog />}
      <QuotaDialogHost />
    </div>
  );
}
