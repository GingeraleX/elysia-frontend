"use client";

import React, { useContext } from "react";
import { ResultPayload } from "@/domain/chat";
import { ChatContext } from "@/contexts/chat-context";
import RenderDisplay from "../../render-display";
import TabbedDisplays from "../../components/tabbed-displays";
import { groupInlinePayloads } from "./inline-groups";

interface InlineDisplaysProps {
  payloads: ResultPayload[];
}

/**
 * Render a parsed ResultPayload as the right inline display component.
 *
 * The component is the same one a result frame is rendered by: a payload that
 * arrives in the answer and a payload that arrives as a frame are the same
 * payload, and a reader is entitled to the same card either way. The dispatch
 * lives in one place for exactly that reason — a second copy of it is how a
 * product ended up as a table of columns while its own card sat unused.
 */
const RenderInlinePayload: React.FC<{ payload: ResultPayload; index: number }> = ({
  payload,
  index,
}) => {
  const { handleResultPayloadChange } = useContext(ChatContext);

  return (
    <RenderDisplay
      payload={payload}
      index={index}
      messageId={`inline-${index}`}
      handleResultPayloadChange={handleResultPayloadChange}
    />
  );
};

/**
 * The displays an answer carries.
 *
 * The documents of the turn are shown one collection at a time, in the tabbed
 * display the chat already uses; every other display keeps the card it always
 * had.
 */
const InlineDisplays: React.FC<InlineDisplaysProps> = ({ payloads }) => {
  const { handleResultPayloadChange } = useContext(ChatContext);
  const groups = groupInlinePayloads(payloads);

  return (
    <>
      {groups.map((group, index) =>
        group.kind === "single" ? (
          <RenderInlinePayload
            key={`inline-payload-${index}`}
            payload={group.payload}
            index={index}
          />
        ) : (
          <TabbedDisplays
            key={`inline-collections-${index}`}
            payloads={group.payloads}
            baseKey={`inline-collections-${index}`}
            messageId={`inline-collections-${index}`}
            handleResultPayloadChange={handleResultPayloadChange}
          />
        ),
      )}
    </>
  );
};

export default InlineDisplays;
