"use client";

import React, { useContext, useEffect, useState } from "react";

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
} from "@/app/types/chat";

import UserMessageDisplay from "./displays/system-messages/user-message-display";
import ErrorMessageDisplay from "./displays/system-messages/error-message-display";
import TextDisplay from "./displays/generic/text-display";
import WarningDisplay from "./displays/system-messages/warning-display";
import SummaryDisplay from "./displays/summary/summary-display";
import CodeDisplay from "./components/view-code-button";
import SourceDataSection from "./components/source-data-section";
import FeedbackButtons from "./components/feedback-buttons";
import InfoMessageDisplay from "./displays/system-messages/info-message-display";
import { SocketContext } from "../contexts/socket-context";
import RateLimitMessageDisplay from "./displays/system-messages/rate-limit-message-display";
import SuggestionDisplay from "./displays/system-messages/suggestion-display";
import RenderDisplay from "./render-display";
import MergeDisplays from "./merge-displays";
import RenderDisplayView from "./render-display-view";
import CitationDisplay from "./displays/summary/citation-display";
import { ChatContext } from "../contexts/chat-context";
import CodeView from "./displays/query-code/code-view";
import { DisplayProvider } from "../contexts/display-context";
import SelfHealingErrorDisplay from "./displays/system-messages/self-healing-error-display";
import { useLocalization } from "@/app/components/contexts/localization-context";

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
  updateFeedback: (
    conversationId: string,
    queryId: string,
    feedback: number
  ) => void;
  addDisplacement: (value: number) => void;
  addDistortion: (value: number) => void;
  handleSendQuery: (query: string, route?: string, mimick?: boolean) => void;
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
  const [displayMessages, setDisplayMessages] = useState<Message[]>([]);
  const [collapsed, setCollapsed] = useState<boolean>(_collapsed);
  const { socketOnline } = useContext(SocketContext);
  const {
    buildRefMap,
    currentView,
    currentPayload,
    currentResultPayload,
    currentResultType,
    handleViewChange,
    handleResultPayloadChange,
  } = useContext(ChatContext);
  const { t } = useLocalization();

  const filterMessages = (_messages: Message[]) => {
    return _messages.filter(
      (message) =>
        message.type !== "training_update" &&
        message.type !== "user_prompt" &&
        // The flow-view messages and the thinking lines the backend emits
        // alongside them belong to the reasoning panel and the graph, not to the
        // transcript. graph/edge are routed to per-query state and never reach
        // here, but the guard stays so a stray packet cannot add an empty
        // wrapper; reasoning entries are classified by the one shared predicate.
        message.type !== "graph" &&
        message.type !== "edge" &&
        // The environment preview is reasoning evidence: it is rendered by the
        // reasoning panel, and the transcript has no card for it.
        message.type !== "view_environment" &&
        !isReasoningEntry(message)
    );
  };

  useEffect(() => {
    const filtered_messages = filterMessages(messages);
    setDisplayMessages(filtered_messages);
    addDisplacement(0.1);
    addDistortion(0.08);
    if (process.env.NODE_ENV === "development") {
      console.log(messages);
    }
    buildRefMap(filtered_messages);
    // buildRefMap is stable; recompute only when messages or the blob setters change
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      (m) => m.type !== "User" && m.type !== "suggestion"
    );

    let i = 0;
    while (i < messagesToProcess.length) {
      const currentMessage = messagesToProcess[i];

      if (
        currentMessage.type === "result" &&
        (currentMessage.payload as ResultPayload).type &&
        (currentMessage.payload as ResultPayload).metadata?.collection_name
      ) {
        const currentResultPayload = currentMessage.payload as ResultPayload;
        const group: ResultPayload[] = [currentResultPayload];
        let j = i + 1;

        while (j < messagesToProcess.length) {
          const nextMessage = messagesToProcess[j];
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
        const currentResponsePayload =
          currentMessage.payload as ResponsePayload;
        const combinedTextPayloads: TextPayload[] = Array.isArray(
          currentResponsePayload.objects
        )
          ? [...(currentResponsePayload.objects as TextPayload[])]
          : [];

        let j = i + 1;

        while (j < messagesToProcess.length) {
          const nextMessage = messagesToProcess[j];
          if (
            nextMessage.type === "text" &&
            (nextMessage.payload as ResponsePayload).type === "response"
          ) {
            const nextResponsePayloadObjects = (
              nextMessage.payload as ResponsePayload
            ).objects;
            if (Array.isArray(nextResponsePayloadObjects)) {
              combinedTextPayloads.push(
                ...(nextResponsePayloadObjects as TextPayload[])
              );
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
        const currentSelfHealingPayload =
          currentMessage.payload as SelfHealingErrorPayload;
        const combinedSelfHealingPayloads: SelfHealingErrorPayload[] = [
          currentSelfHealingPayload,
        ];

        let j = i + 1;

        while (j < messagesToProcess.length) {
          const nextMessage = messagesToProcess[j];
          if (nextMessage.type === "self_healing_error") {
            combinedSelfHealingPayloads.push(
              nextMessage.payload as SelfHealingErrorPayload
            );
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
              latest:
                combinedSelfHealingPayloads[
                  combinedSelfHealingPayloads.length - 1
                ],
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
              <div
                key={`${index}-${message.id}-message`}
                className="w-full flex"
              >
                {message.type === "User" && (
                  <UserMessageDisplay
                    NER={NER}
                    onClick={() => setCollapsed((prev) => !prev)}
                    key={`${index}-${message.id}-user`}
                    payload={
                      (message.payload as ResultPayload).objects as string[]
                    }
                    collapsed={collapsed}
                  />
                )}
              </div>
            ))}
          {!collapsed && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-5">
                {processedOutputItems.map((item, index) => {
                  const message =
                    item.type === "merged_result"
                      ? item.originalMessage
                      : (item as Message);
                  const key = `${index}-${message.id}-processed-item`;

                  return (
                    <DisplayProvider
                      key={`${index}-${message.id}-display-provider`}
                      _payload={message.payload as ResultPayload}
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
                              handleResultPayloadChange={
                                handleResultPayloadChange
                              }
                            />
                          </div>
                        )}
                        {/* Result Messages */}
                        {item.type !== "merged_result" &&
                          message.type === "result" && (
                            <SourceDataSection
                              displayType={
                                (message.payload as ResultPayload).type
                              }
                              itemCount={countResultObjects(
                                message.payload as ResultPayload
                              )}
                              collectionNames={[
                                (message.payload as ResultPayload).metadata
                                  ?.collection_name,
                              ]}
                              actions={
                                (message.payload as ResultPayload).code && (
                                  <CodeDisplay
                                    payload={[
                                      message.payload as ResultPayload,
                                    ]}
                                    handleViewChange={handleViewChange}
                                  />
                                )
                              }
                            >
                              <RenderDisplay
                                payload={message.payload as ResultPayload}
                                index={index}
                                messageId={message.id}
                                handleResultPayloadChange={
                                  handleResultPayloadChange
                                }
                              />
                            </SourceDataSection>
                          )}
                        {/* Text Messages */}
                        {item.type !== "merged_result" &&
                          message.type === "text" && (
                            <div className="w-full min-w-0 max-w-full flex flex-col justify-start items-start ">
                              {(message.payload as ResponsePayload).type ===
                                "response" && (
                                <TextDisplay
                                  key={`${index}-${message.id}-response`}
                                  payload={
                                    (message.payload as ResponsePayload)
                                      .objects as TextPayload[]
                                  }
                                />
                              )}
                              {/* TODO Replace with text_with_title */}
                              {(message.payload as ResponsePayload).type ===
                                "summary" && (
                                <SummaryDisplay
                                  key={`${index}-${message.id}-summary`}
                                  payload={
                                    (message.payload as ResponsePayload)
                                      .objects as SummaryPayload[]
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
                          ["error", "authentication_error"].includes(
                            message.type
                          ) && (
                            <ErrorMessageDisplay
                              key={`${index}-${message.id}-error`}
                              error={(message.payload as TextPayload).text}
                            />
                          )}
                        {item.type !== "merged_result" &&
                          ["tree_timeout_error", "user_timeout_error"].includes(
                            message.type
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
                        {item.type !== "merged_result" &&
                          message.type === "warning" && (
                            <WarningDisplay
                              key={`${index}-${message.id}-warning`}
                              warning={(message.payload as TextPayload).text}
                            />
                          )}
                        {item.type !== "merged_result" &&
                          message.type === "self_healing_error" && (
                            <SelfHealingErrorDisplay
                              key={`${index}-${message.id}-self-healing-error`}
                              payload={
                                message.payload as
                                  | SelfHealingErrorPayload
                                  | MergedSelfHealingErrorPayload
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
              {displayMessages
                .filter((m) => m.type === "suggestion")
                .map((message, index) => (
                  <div
                    key={`${index}-${message.id}-message`}
                    className="w-full flex"
                  >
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
              <p className="text-primary text-sm shine">
                {t("chat.connectionLost")}
              </p>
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
