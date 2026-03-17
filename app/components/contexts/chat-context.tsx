"use client";

import { Message, ResultPayload, ResultViewPayload } from "@/app/types/chat";
import { createContext, useState } from "react";
import { CitationPreview } from "@/app/types/displays";

export const ChatContext = createContext<{
  getCitationPreview: (id: string) => CitationPreview | null;
  buildRefMap: (messages: Message[]) => void;
  currentView: "chat" | "code" | "result";
  currentPayload: ResultPayload[] | ResultViewPayload | null;
   
  currentResultPayload: ResultViewPayload | null;
  currentResultType: string;
  handleViewChange: (
    view: "chat" | "code" | "result",
    payload: ResultPayload[] | ResultViewPayload | null
  ) => void;
  /**
   * Displays hand their own payload shape to the result view. The parameter is
   * `unknown` on purpose: the view reads only the object id, so the boundary
   * narrows once (see `asResultViewPayload`) instead of every display having to
   * declare a shared type it does not own.
   */
  handleResultPayloadChange: (
    type: string,
    payload: unknown,
    collection_name: string
  ) => void;
  currentCollectionName: string;
}>({
  getCitationPreview: () => null,
  buildRefMap: () => {},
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

export const ChatProvider = ({ children }: { children: React.ReactNode }) => {
  const [ref_map, setRefMap] = useState<{ [key: string]: CitationPreview }>({});

  const getCitationPreview = (id: string) => {
    if (ref_map[id]) {
      return ref_map[id];
    }
    return null;
  };

  const buildRefMap = (messages: Message[]) => {
    const new_ref_map: { [key: string]: CitationPreview } = {};
    for (const message of messages) {
      if (message.type === "result") {
        const result = message.payload as ResultPayload;
        for (const [index, object] of result.objects.entries()) {
          if (object && typeof object === "object" && "_REF_ID" in object) {
            const citationPreview = _createCitationPreview(
              result.type,
              object,
              index
            );
            if (citationPreview) {
              new_ref_map[object._REF_ID!] = citationPreview;
            }
          }
        }
      }
    }
    setRefMap(new_ref_map);
  };

  const [currentView, setCurrentView] = useState<"chat" | "code" | "result">(
    "chat"
  );
  const [currentPayload, setCurrentPayload] = useState<
    ResultPayload[] | ResultViewPayload | null
  >(null);
  const [currentResultPayload, setCurrentResultPayload] =
    useState<ResultViewPayload | null>(null);
  const [currentResultType, setCurrentResultType] = useState<string>("");
  const [currentCollectionName, setCurrentCollectionName] =
    useState<string>("");
  const handleViewChange = (
    view: "chat" | "code" | "result",
    payload: ResultPayload[] | ResultViewPayload | null
  ) => {
    setCurrentView(view);
    setCurrentPayload(payload);
  };

  const handleResultPayloadChange = (
    type: string,
    payload: unknown,
    collection_name: string
  ) => {
    setCurrentResultType(type);
    setCurrentResultPayload(asResultViewPayload(payload));
    setCurrentView("result");
    setCurrentCollectionName(collection_name);
  };

/** Citation fields are rendered as text, so coerce the display payload's unknowns. */
function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

  const _createCitationPreview = (
    type: string,
    object: Record<string, unknown>,
    index: number
  ): CitationPreview | null => {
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
  };

  return (
    <ChatContext.Provider
      value={{
        getCitationPreview,
        buildRefMap,
        currentView,
        currentPayload,
        currentResultPayload,
        currentResultType,
        handleViewChange,
        handleResultPayloadChange,
        currentCollectionName,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};
