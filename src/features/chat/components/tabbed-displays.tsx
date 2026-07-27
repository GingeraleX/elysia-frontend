"use client";

import React, { useState } from "react";
import { ResultPayload } from "@/domain/chat";
import { useLocalization } from "@/contexts/localization-context";
import { DisplayProvider } from "@/contexts/display-context";
import MergedDisplayTabs from "./merged-display-tabs";
import RenderDisplay from "../render-display";

interface TabbedDisplaysProps {
  /** One payload per collection, in the order the collections were gathered. */
  payloads: ResultPayload[];
  baseKey: string;
  messageId: string;
  handleResultPayloadChange: (type: string, payload: unknown, collection_name: string) => void;
}

/**
 * The displays of several collections, one collection at a time.
 *
 * A turn that gathers from several collections has one body of records, and a
 * reader reads it one collection at a time. This is the tab strip the chat
 * already uses for a multi-collection search, so a fan-out answer and an
 * ordinary one look the same.
 *
 * Each tab carries its own collection into the display context, so a card
 * opened from it shows the record behind it — and not the record behind the
 * first collection of the turn.
 */
const TabbedDisplays: React.FC<TabbedDisplaysProps> = ({
  payloads,
  baseKey,
  messageId,
  handleResultPayloadChange,
}) => {
  const [activeTab, setActiveTab] = useState(`${baseKey}-tab-0`);
  const { t } = useLocalization();

  if (payloads.length === 0) return null;

  const tabValue = (index: number) => `${baseKey}-tab-${index}`;

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center gap-2 mb-3 w-full">
        <div className="flex overflow-x-auto gap-2 flex-nowrap scrollbar-thin scrollbar-thumb-foreground scrollbar-track-background_alt">
          {payloads.map((payload, index) => (
            <MergedDisplayTabs
              key={tabValue(index)}
              baseKey={baseKey}
              tabValue={tabValue(index)}
              idx={index}
              tabTitle={
                payload.metadata?.collection_name ||
                t("chat.collectionFallback", { index: index + 1 })
              }
              setActiveTab={setActiveTab}
              activeTab={activeTab}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {payloads.map((payload, index) => {
          if (activeTab !== tabValue(index)) return null;

          return (
            <DisplayProvider key={tabValue(index)} payload={payload}>
              <RenderDisplay
                payload={payload}
                index={index}
                messageId={messageId}
                handleResultPayloadChange={handleResultPayloadChange}
              />
            </DisplayProvider>
          );
        })}
      </div>
    </div>
  );
};

export default TabbedDisplays;
