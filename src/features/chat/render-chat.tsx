"use client";

import React, { useContext, useEffect, useMemo, useState } from "react";

import {
  Message,
  ResponsePayload,
  SummaryPayload,
  ResultPayload,
  TextPayload,
  NERPayload,
  RateLimitPayload,
  SuggestionPayload,
  SelfHealingErrorPayload,
  MergedSelfHealingErrorPayload,
  countResultObjects,
  isReasoningEntry,
  isErpReadInFlight,
} from "@/domain/chat";

import UserMessageDisplay from "./displays/system-messages/user-message-display";
import ErrorMessageDisplay from "./displays/system-messages/error-message-display";
import TextDisplay from "./displays/generic/text-display";
import WarningDisplay from "./displays/system-messages/warning-display";
import SummaryDisplay from "./displays/summary/summary-display";
import CodeDisplay from "./components/view-code-button";
import SourceDataSection from "./components/source-data-section";
import FeedbackButtons from "./components/feedback-buttons";
import { ErpApprovalCard } from "./components/erp-approval-card";
import InfoMessageDisplay from "./displays/system-messages/info-message-display";
import { SocketContext } from "../../contexts/socket-context";
import RateLimitMessageDisplay from "./displays/system-messages/rate-limit-message-display";
import SuggestionDisplay from "./displays/system-messages/suggestion-display";
import RenderDisplay from "./render-display";
import MergeDisplays from "./merge-displays";
import RenderDisplayView from "./render-display-view";
import CitationDisplay from "./displays/summary/citation-display";
import { ChatContext } from "../../contexts/chat-context";
import { ConversationContext } from "@/contexts/conversation/context";
import CodeView from "./displays/query-code/code-view";
import { DisplayProvider } from "../../contexts/display-context";
import SelfHealingErrorDisplay from "./displays/system-messages/self-healing-error-display";
import { useLocalization } from "@/contexts/localization-context";
import { SkeletonText } from "@/components/loading/skeleton-text";
import DisplaySkeleton from "./displays/generic/display-skeleton";

/**
 * The transcript entries this panel shows.
 *
 * The flow-view messages and the thinking lines the backend emits alongside
 * them belong to the reasoning panel and the graph, not to the transcript.
 * graph/edge are routed to per-query state and never reach here, but the guard
 * stays so a stray packet cannot add an empty wrapper; reasoning entries are
 * classified by the one shared predicate.
 */
function transcriptMessages(messages: Message[]): Message[] {
  return messages.filter(
    (message) =>
      message.type !== "training_update" &&
      message.type !== "user_prompt" &&
      message.type !== "graph" &&
      message.type !== "edge" &&
      message.type !== "view_environment" &&
      !isReasoningEntry(message),
  );
}

interface RenderChatProps {
  messages: Message[];
  _collapsed: boolean;
  conversationID: string;
  queryID: string;
  /** @deprecated Scroll anchor is now in ChatPage. This prop is ignored. */
  messagesEndRef?: React.RefObject<HTMLDivElement | null>;
  finished: boolean;
  query_start: Date;
  query_end: Date | null;
  NER: NERPayload | null;
  feedback: number | null;
  updateFeedback: (conversationId: string, queryId: string, feedback: number) => void;
  addDisplacement: (value: number) => void;
  addDistortion: (value: number) => void;
  handleSendQuery: (query: string) => void;
  isLastQuery: boolean;
}

const RenderChat: React.FC<RenderChatProps> = ({
  messages,
  _collapsed,
  conversationID,
  queryID,
  finished,
  query_start,
  query_end,
  NER,
  feedback,
  updateFeedback,
  addDisplacement,
  addDistortion,
  handleSendQuery,
  isLastQuery,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(_collapsed);
  const { socketOnline } = useContext(SocketContext);
  const {
    currentView,
    currentPayload,
    currentResultPayload,
    currentResultType,
    handleViewChange,
    handleResultPayloadChange,
  } = useContext(ChatContext);
  const { t } = useLocalization();
  const { conversations } = useContext(ConversationContext);

  // An ERP read is answered deterministically in one frame, so the pending-fence
  // skeleton never runs for it: while the walk sits on the Silkode hop, hold the
  // table shape instead of text lines so the thread does not jump when it lands.
  const erpReadInFlight = isErpReadInFlight(
    conversations.find((conversation) => conversation.id === conversationID)?.queries[queryID]
      ?.edges,
  );

  // Derived during render. Mirroring the filtered transcript into state needed
  // an effect to keep it in step, and that effect stored a fresh array on every
  // commit — a React update scheduled from inside a passive effect, which is
  // what React counts as an update loop and eventually reports as
  // "Maximum update depth exceeded" while an answer was streaming.
  const displayMessages = useMemo(() => transcriptMessages(messages), [messages]);

  // The blob reacts to the answer arriving. Refs only: nothing here may
  // schedule a React update from inside an effect.
  useEffect(() => {
    addDisplacement(0.1);
    addDistortion(0.08);
    if (process.env.NODE_ENV === "development") {
      console.log(messages);
    }
  }, [messages, addDisplacement, addDistortion]);

  const processedOutputItems = React.useMemo(() => {
    const output: (
      | Message
      | {
          type: "merged_result";
          id: string;
          originalMessage: Message;
          payloadsToMerge: ResultPayload[];
        }
    )[] = [];
    const messagesToProcess = displayMessages.filter(
      (m) => m.type !== "User" && m.type !== "suggestion",
    );
    // The walk below is index-driven; this is the one place that knows an index
    // past the end is null rather than a message.
    const messageAt = (index: number): Message | null => messagesToProcess[index] ?? null;

    let i = 0;
    while (i < messagesToProcess.length) {
      const currentMessage = messageAt(i);
      if (currentMessage === null) break;

      if (
        currentMessage.type === "result" &&
        (currentMessage.payload as ResultPayload).type &&
        (currentMessage.payload as ResultPayload).metadata?.collection_name
      ) {
        const currentResultPayload = currentMessage.payload as ResultPayload;
        const group: ResultPayload[] = [currentResultPayload];
        let j = i + 1;

        while (j < messagesToProcess.length) {
          const nextMessage = messageAt(j);
          if (nextMessage === null) break;
          if (nextMessage.type === "result") {
            const nextResultPayload = nextMessage.payload as ResultPayload;
            if (
              nextResultPayload.type === currentResultPayload.type &&
              nextResultPayload.metadata?.collection_name
            ) {
              group.push(nextResultPayload);
              j++;
            } else {
              break;
            }
          } else {
            break;
          }
        }

        if (group.length > 1) {
          output.push({
            type: "merged_result",
            id: currentMessage.id,
            originalMessage: currentMessage,
            payloadsToMerge: group,
          });
          i = j;
          continue;
        }
      }

      if (
        currentMessage.type === "text" &&
        (currentMessage.payload as ResponsePayload).type === "response"
      ) {
        const currentResponsePayload = currentMessage.payload as ResponsePayload;
        const combinedTextPayloads: TextPayload[] = Array.isArray(currentResponsePayload.objects)
          ? [...(currentResponsePayload.objects as TextPayload[])]
          : [];

        let j = i + 1;

        while (j < messagesToProcess.length) {
          const nextMessage = messageAt(j);
          if (nextMessage === null) break;
          if (
            nextMessage.type === "text" &&
            (nextMessage.payload as ResponsePayload).type === "response"
          ) {
            const nextResponsePayloadObjects = (nextMessage.payload as ResponsePayload).objects;
            if (Array.isArray(nextResponsePayloadObjects)) {
              combinedTextPayloads.push(...(nextResponsePayloadObjects as TextPayload[]));
            }
            j++;
          } else {
            break;
          }
        }

        if (j > i + 1) {
          const syntheticMessage: Message = {
            type: "text",
            id: currentMessage.id,
            user_id: currentMessage.user_id,
            conversation_id: currentMessage.conversation_id,
            query_id: currentMessage.query_id,
            payload: {
              type: "response",
              metadata: currentResponsePayload.metadata,
              objects: combinedTextPayloads,
            } as ResponsePayload,
          };
          output.push(syntheticMessage);
          i = j;
          continue;
        }
      }

      // Handle self-healing error merging
      if (currentMessage.type === "self_healing_error") {
        const currentSelfHealingPayload = currentMessage.payload as SelfHealingErrorPayload;
        const combinedSelfHealingPayloads: SelfHealingErrorPayload[] = [currentSelfHealingPayload];
        // The newest payload, tracked as it is appended: the array always has at
        // least the current message, so "latest" is never a missing index.
        let latest = currentSelfHealingPayload;

        let j = i + 1;

        while (j < messagesToProcess.length) {
          const nextMessage = messageAt(j);
          if (nextMessage === null) break;
          if (nextMessage.type === "self_healing_error") {
            const nextPayload = nextMessage.payload as SelfHealingErrorPayload;
            combinedSelfHealingPayloads.push(nextPayload);
            latest = nextPayload;
            j++;
          } else {
            break;
          }
        }

        if (j > i + 1) {
          // Create synthetic message with combined payloads
          const syntheticMessage: Message = {
            type: "self_healing_error",
            id: currentMessage.id,
            user_id: currentMessage.user_id,
            conversation_id: currentMessage.conversation_id,
            query_id: currentMessage.query_id,
            payload: {
              type: "merged_self_healing_errors",
              payloads: combinedSelfHealingPayloads,
              latest,
            } as MergedSelfHealingErrorPayload,
          };
          output.push(syntheticMessage);
          i = j;
          continue;
        }
      }

      output.push(currentMessage);
      i++;
    }
    return output;
  }, [displayMessages]);

  return (
    <div
      className={`flex justify-start items-start w-full min-w-0 max-w-full p-4 transition-all  duration-300`}
    >
      {currentView === "chat" && (
        <div className="flex flex-col gap-4 w-full min-w-0 max-w-full relative z-10 rounded-lg">
          {displayMessages
            .filter((m) => m.type === "User")
            .map((message, index) => (
              <div key={`${index}-${message.id}-message`} className="w-full flex">
                {message.type === "User" && (
                  <UserMessageDisplay
                    NER={NER}
                    onClick={() => setCollapsed((prev) => !prev)}
                    key={`${index}-${message.id}-user`}
                    payload={(message.payload as ResultPayload).objects as string[]}
                    collapsed={collapsed}
                  />
                )}
              </div>
            ))}
          {!collapsed && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-5">
                {/* The answer has not arrived yet: the placeholder holds the
                    shape of what is coming, so the thread does not jump when
                    the first sentence lands. It leaves as soon as there is
                    something to read. */}
                {processedOutputItems.length === 0 &&
                  !finished &&
                  (erpReadInFlight ? (
                    <DisplaySkeleton type="table" />
                  ) : (
                    <SkeletonText lines={3} className="max-w-md" />
                  ))}
                {processedOutputItems.map((item, index) => {
                  const message =
                    item.type === "merged_result" ? item.originalMessage : (item as Message);
                  const key = `${index}-${message.id}-processed-item`;

                  return (
                    <DisplayProvider
                      key={`${index}-${message.id}-display-provider`}
                      payload={message.payload as ResultPayload}
                    >
                      <div key={key} className="w-full flex">
                        {/* Merged Result Messages */}
                        {item.type === "merged_result" && (
                          <div className="w-full flex flex-row justify-start items-start gap-3">
                            <MergeDisplays
                              payloadsToMerge={item.payloadsToMerge}
                              baseKey={`${index}-${item.id}`}
                              messageId={item.id}
                              handleViewChange={handleViewChange}
                              handleResultPayloadChange={handleResultPayloadChange}
                            />
                          </div>
                        )}
                        {/* Result Messages */}
                        {item.type !== "merged_result" && message.type === "result" && (
                          <SourceDataSection
                            displayType={(message.payload as ResultPayload).type}
                            itemCount={countResultObjects(message.payload as ResultPayload)}
                            collectionNames={[
                              (message.payload as ResultPayload).metadata?.collection_name,
                            ]}
                            actions={
                              (message.payload as ResultPayload).code && (
                                <CodeDisplay
                                  payload={[message.payload as ResultPayload]}
                                  handleViewChange={handleViewChange}
                                />
                              )
                            }
                          >
                            <RenderDisplay
                              payload={message.payload as ResultPayload}
                              index={index}
                              messageId={message.id}
                              handleResultPayloadChange={handleResultPayloadChange}
                            />
                          </SourceDataSection>
                        )}
                        {/* Text Messages */}
                        {item.type !== "merged_result" && message.type === "text" && (
                          <div className="w-full min-w-0 max-w-full flex flex-col justify-start items-start ">
                            {(message.payload as ResponsePayload).type === "response" && (
                              <TextDisplay
                                key={`${index}-${message.id}-response`}
                                payload={
                                  (message.payload as ResponsePayload).objects as TextPayload[]
                                }
                              />
                            )}
                            {/* TODO Replace with text_with_title */}
                            {(message.payload as ResponsePayload).type === "summary" && (
                              <SummaryDisplay
                                key={`${index}-${message.id}-summary`}
                                payload={
                                  (message.payload as ResponsePayload).objects as SummaryPayload[]
                                }
                              />
                            )}

                            {(message.payload as ResponsePayload).type ===
                              "text_with_citations" && (
                              <CitationDisplay
                                key={`${index}-${message.id}-summary`}
                                payload={message.payload as ResponsePayload}
                              />
                            )}
                          </div>
                        )}
                        {/* Error Messages */}
                        {item.type !== "merged_result" &&
                          ["error", "authentication_error"].includes(message.type) && (
                            <ErrorMessageDisplay
                              key={`${index}-${message.id}-error`}
                              error={(message.payload as TextPayload).text}
                            />
                          )}
                        {item.type !== "merged_result" &&
                          ["tree_timeout_error", "user_timeout_error", "stopped"].includes(
                            message.type,
                          ) && (
                            <InfoMessageDisplay
                              key={`${index}-${message.id}-info`}
                              info={(message.payload as TextPayload).text}
                            />
                          )}
                        {item.type !== "merged_result" &&
                          ["rate_limit_error"].includes(message.type) && (
                            <RateLimitMessageDisplay
                              key={`${index}-${message.id}-info`}
                              payload={message.payload as RateLimitPayload}
                            />
                          )}
                        {item.type !== "merged_result" && message.type === "warning" && (
                          <WarningDisplay
                            key={`${index}-${message.id}-warning`}
                            warning={(message.payload as TextPayload).text}
                          />
                        )}
                        {item.type !== "merged_result" && message.type === "self_healing_error" && (
                          <SelfHealingErrorDisplay
                            key={`${index}-${message.id}-self-healing-error`}
                            payload={
                              message.payload as
                                SelfHealingErrorPayload | MergedSelfHealingErrorPayload
                            }
                          />
                        )}
                      </div>
                    </DisplayProvider>
                  );
                })}
              </div>
              {finished && (
                <FeedbackButtons
                  conversationID={conversationID}
                  queryID={queryID}
                  messages={messages}
                  query_start={query_start}
                  query_end={query_end}
                  feedback={feedback}
                  updateFeedback={updateFeedback}
                />
              )}
              {finished && <ErpApprovalCard conversationId={conversationID} queryId={queryID} />}
              {displayMessages
                .filter((m) => m.type === "suggestion")
                .map((message, index) => (
                  <div key={`${index}-${message.id}-message`} className="w-full flex">
                    {message.type === "suggestion" && isLastQuery && (
                      <SuggestionDisplay
                        key={`${index}-${message.id}-suggestion`}
                        payload={message.payload as SuggestionPayload}
                        handleSendQuery={handleSendQuery}
                      />
                    )}
                  </div>
                ))}
            </div>
          )}
          {!socketOnline && (
            <div className="w-full flex justify-center items-center">
              <p className="text-primary text-sm shine">{t("chat.connectionLost")}</p>
            </div>
          )}
        </div>
      )}
      {currentView === "code" && (
        <div className="w-full flex flex-col gap-4">
          <CodeView
            payload={currentPayload as ResultPayload[]}
            handleViewChange={handleViewChange}
          />
        </div>
      )}
      {currentView === "result" && (
        <div className="w-full flex flex-col gap-4">
          <RenderDisplayView
            payload={currentResultPayload}
            type={currentResultType}
            handleViewChange={handleViewChange}
          />
        </div>
      )}
    </div>
  );
};

export default RenderChat;
