"use client";

/**
 * The conversation context: its shape, its inert default, and the handle itself.
 *
 * Separate from the provider so the thirty-odd call sites import a type and a
 * context rather than pulling in the provider's hooks, queries and socket
 * routing — and so a component that only reads conversations does not sit in the
 * same module graph as the code that writes them.
 */

import { createContext } from "react";
import { type Message, type NERPayload, type SocketFrame } from "@/domain/chat";
import { type SavedTreeData } from "@/domain/payloads";
import type { EdgePayload, GraphPayload, TurnTrace } from "@enviria/contracts";
import { type Conversation } from "../../components/types";

export interface ConversationContextValue {
  conversations: Conversation[];
  setConversations: (conversations: Conversation[]) => void;
  currentConversation: string | null;
  setCurrentConversation: (currentConversation: string | null) => void;
  creatingNewConversation: boolean;
  setCreatingNewConversation: (creatingNewConversation: boolean) => void;
  loadingConversations: boolean;
  addConversation: (user_id: string) => Promise<Conversation | null>;
  removeConversation: (conversation_id: string) => Promise<void>;
  selectConversation: (id: string) => void;
  setConversationStatus: (status: string, conversationId: string) => void;
  handleConversationError: (conversationId: string) => void;
  addMessageToConversation: (messages: Message[], conversationId: string, queryId: string) => void;
  initializeEnabledCollections: (
    collections: { [key: string]: boolean },
    collection_id: string,
  ) => void;
  toggleCollectionEnabled: (collection_id: string, conversationId: string) => void;
  setGraphForQuery: (conversationId: string, queryId: string, graph: GraphPayload) => void;
  addEdgeToQuery: (conversationId: string, queryId: string, edge: EdgePayload) => void;
  addQueryToConversation: (conversationId: string, query: string, query_id: string) => void;
  finishQuery: (conversationId: string, queryId: string, trace: TurnTrace | null) => void;
  updateNERForQuery: (conversationId: string, queryId: string, NER: NERPayload) => void;
  updateFeedbackForQuery: (conversationId: string, queryId: string, feedback: number) => void;
  setAllConversationStatuses: (status: string) => void;
  startNewConversation: () => void;
  getAllEnabledCollections: () => string[];
  triggerAllCollections: (conversationId: string, enable: boolean) => void;
  handleAllConversationsError: () => void;
  conversationPreviews: { [key: string]: SavedTreeData };
  addSuggestionToConversation: (conversationId: string, queryId: string, user_id: string) => void;
  /** Read the next page of the history. A no-op when the whole list is read. */
  loadMoreConversations: () => void;
  /** How many saved conversations the server says have not been read yet. */
  remainingConversations: number;
  /** Whether a page after the first is being read right now. */
  loadingMoreConversations: boolean;
  handleWebsocketMessage: (message: SocketFrame) => void;
  loadingConversation: boolean;
  /** Suggestions for the active conversation's last completed query. */
  currentSuggestions: string[];
  /** Rename a conversation — updates both local state and persists to backend. */
  renameConversation: (conversationId: string, newTitle: string) => Promise<void>;
}

/** What a consumer sees before a provider mounts — every call is a no-op. */
export const defaultConversationContext: ConversationContextValue = {
  conversations: [],
  setConversations: () => {},
  currentConversation: null,
  setCurrentConversation: () => {},
  creatingNewConversation: false,
  setCreatingNewConversation: () => {},
  loadingConversations: false,
  loadingConversation: false,
  startNewConversation: () => {},
  conversationPreviews: {},
  addConversation: () => Promise.resolve(null),
  removeConversation: () => Promise.resolve(),
  selectConversation: () => {},
  setConversationStatus: () => {},
  setAllConversationStatuses: () => {},
  addMessageToConversation: () => {},
  initializeEnabledCollections: () => {},
  handleConversationError: () => {},
  toggleCollectionEnabled: () => {},
  handleWebsocketMessage: () => {},
  setGraphForQuery: () => {},
  addEdgeToQuery: () => {},
  addQueryToConversation: () => {},
  finishQuery: () => {},
  updateNERForQuery: () => {},
  updateFeedbackForQuery: () => {},
  triggerAllCollections: () => {},
  handleAllConversationsError: () => {},
  addSuggestionToConversation: () => {},
  getAllEnabledCollections: () => [],
  loadMoreConversations: () => {},
  remainingConversations: 0,
  loadingMoreConversations: false,
  currentSuggestions: [],
  renameConversation: () => Promise.resolve(),
};

export const ConversationContext = createContext<ConversationContextValue>(
  defaultConversationContext,
);
