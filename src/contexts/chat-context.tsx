"use client";

import { Message, ResultPayload, ResultViewPayload } from "@/domain/chat";
import { createContext, useCallback, useMemo, useState } from "react";
import { CitationPreview } from "@/domain/displays";

export const ChatContext = createContext<{
  getCitationPreview: (id: string) => CitationPreview | null;
  currentView: "chat" | "code" | "result";
  currentPayload: ResultPayload[] | ResultViewPayload | null;

  currentResultPayload: ResultViewPayload | null;
  currentResultType: string;
  handleViewChange: (
    view: "chat" | "code" | "result",
    payload: ResultPayload[] | ResultViewPayload | null,
  ) => void;
  /**
   * Displays hand their own payload shape to the result view. The parameter is
   * `unknown` on purpose: the view reads only the object id, so the boundary
   * narrows once (see `asResultViewPayload`) instead of every display having to
   * declare a shared type it does not own.
   */
  handleResultPayloadChange: (type: string, payload: unknown, collection_name: string) => void;
  currentCollectionName: string;
}>({
  getCitationPreview: () => null,
  currentView: "chat",
  currentPayload: null,
  currentResultPayload: null,
  currentResultType: "",
  handleViewChange: () => {},
  handleResultPayloadChange: () => {},
  currentCollectionName: "",
});

/** Narrow a display payload to the one field the result view reads. */
function asResultViewPayload(payload: unknown): ResultViewPayload | null {
  if (!payload || typeof payload !== "object") return null;
  const uuid = Reflect.get(payload, "uuid");
  return { ...payload, uuid: typeof uuid === "string" ? uuid : undefined };
}

/** Citation fields are rendered as text, so coerce the display payload's unknowns. */
function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

/** The preview a citation marker opens, for one result record. */
function createCitationPreview(
  type: string,
  object: Record<string, unknown>,
  index: number,
): CitationPreview | null {
  switch (type) {
    case "ticket":
      return {
        type: "ticket" as const,
        title: asText(object.title),
        text: asText(object.content),
        index,
        object,
      };
    case "document":
      return {
        type: "document" as const,
        title: asText(object.title),
        text: asText(object.content),
        index,
        object,
      };
    case "message":
      return {
        type: "message" as const,
        title: asText(object.author),
        text: asText(object.content),
        index,
        object,
      };
    case "conversation":
      return {
        type: "conversation" as const,
        title: asText(object.conversation_id),
        text: `Thread with ${Array.isArray(object.messages) ? object.messages.length : 0} messages`,
        index,
        object,
      };
    case "ecommerce":
      return {
        type: "ecommerce" as const,
        title: asText(object.name),
        text: asText(object.description),
        index,
        object,
      };
    case "product":
      return {
        type: "product" as const,
        title: asText(object.name),
        text: asText(object.description),
        index,
        object,
      };
    case "aggregation":
      return {
        type: "aggregation" as const,
        title: "Aggregation Results",
        text: JSON.stringify(object),
        index,
        object: null,
      };
    case "table":
      return {
        type: "table" as const,
        title: "Table Results",
        text: JSON.stringify(object),
        index,
        object: null,
      };
  }
  return null;
}

/**
 * The citation map of a turn: every `_REF_ID` its result payloads carry, with
 * the preview the marker opens.
 *
 * Only result payloads carry reference ids, so the map is built from the
 * turn's messages as they are — the transcript filters that hide reasoning and
 * flow frames never remove a result.
 */
function buildCitationMap(messages: readonly Message[]): { [key: string]: CitationPreview } {
  const map: { [key: string]: CitationPreview } = {};
  for (const message of messages) {
    if (message.type !== "result") continue;
    const result = message.payload as ResultPayload;
    for (const [index, object] of result.objects.entries()) {
      if (!object || typeof object !== "object" || !("_REF_ID" in object)) continue;
      const refId = object._REF_ID;
      if (typeof refId !== "string") continue;
      const preview = createCitationPreview(result.type, object, index);
      if (preview) map[refId] = preview;
    }
  }
  return map;
}

export const ChatProvider = ({
  children,
  messages,
}: {
  children: React.ReactNode;
  /** The turn this panel belongs to; its result payloads carry the citation ids. */
  messages: Message[];
}) => {
  // Derived during render, not mirrored into state. A map kept in state needs
  // an effect to stay in step, and an effect that stores a fresh object
  // schedules a React update on every commit — which is what turned a streamed
  // answer into "Maximum update depth exceeded".
  const refMap = useMemo(() => buildCitationMap(messages), [messages]);

  const getCitationPreview = useCallback(
    (id: string): CitationPreview | null => refMap[id] ?? null,
    [refMap],
  );

  const [currentView, setCurrentView] = useState<"chat" | "code" | "result">("chat");
  const [currentPayload, setCurrentPayload] = useState<ResultPayload[] | ResultViewPayload | null>(
    null,
  );
  const [currentResultPayload, setCurrentResultPayload] = useState<ResultViewPayload | null>(null);
  const [currentResultType, setCurrentResultType] = useState<string>("");
  const [currentCollectionName, setCurrentCollectionName] = useState<string>("");

  const handleViewChange = useCallback(
    (view: "chat" | "code" | "result", payload: ResultPayload[] | ResultViewPayload | null) => {
      setCurrentView(view);
      setCurrentPayload(payload);
    },
    [],
  );

  const handleResultPayloadChange = useCallback(
    (type: string, payload: unknown, collection_name: string) => {
      setCurrentResultType(type);
      setCurrentResultPayload(asResultViewPayload(payload));
      setCurrentView("result");
      setCurrentCollectionName(collection_name);
    },
    [],
  );

  const value = useMemo(
    () => ({
      getCitationPreview,
      currentView,
      currentPayload,
      currentResultPayload,
      currentResultType,
      handleViewChange,
      handleResultPayloadChange,
      currentCollectionName,
    }),
    [
      getCitationPreview,
      currentView,
      currentPayload,
      currentResultPayload,
      currentResultType,
      handleViewChange,
      handleResultPayloadChange,
      currentCollectionName,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
