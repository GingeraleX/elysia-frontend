"use client";

/**
 * The conversation context, as the rest of the app imports it.
 *
 * The module path is load-bearing: six components import from here, and keeping
 * it a re-export means the split into `conversation/context` and
 * `conversation/provider` changed no call site.
 */

export { ConversationContext, type ConversationContextValue } from "./conversation/context";
export { ConversationProvider } from "./conversation/provider";
