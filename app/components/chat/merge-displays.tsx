import React, { useState } from "react";
import { ResultPayload, countResultObjects } from "@/app/types/chat";
import RenderDisplay from "./render-display";
import CodeDisplay from "./components/view-code-button";
import MergedDisplayTabs from "./components/merged-display-tabs";
import SourceDataSection from "./components/source-data-section";

interface MergeDisplaysProps {
  payloadsToMerge: ResultPayload[];
  baseKey: string;
  messageId: string;
  handleViewChange: (
    view: "chat" | "code" | "result",
    payload: ResultPayload[] | null
  ) => void;
  handleResultPayloadChange: (
    type: string,
    payload: /* eslint-disable @typescript-eslint/no-explicit-any */ any,
    collection_name: string
  ) => void;
}

const MergeDisplays: React.FC<MergeDisplaysProps> = ({
  payloadsToMerge,
  baseKey,
  messageId,
  handleViewChange,
  handleResultPayloadChange,
}) => {
  const [activeTab, setActiveTab] = useState(`${baseKey}-tab-0`);

  if (!payloadsToMerge || payloadsToMerge.length === 0) {
    return null;
  }

  const itemCount = payloadsToMerge.reduce(
    (total, payload) => total + countResultObjects(payload),
    0
  );

  return (
    <SourceDataSection
      displayType={payloadsToMerge[0].type}
      itemCount={itemCount}
      collectionNames={payloadsToMerge.map(
        (payload) => payload.metadata?.collection_name
      )}
      actions={
        <CodeDisplay
          payload={payloadsToMerge}
          handleViewChange={handleViewChange}
        />
      }
    >
      <div className="flex items-center gap-2 mb-3 w-full">
        <div className="flex overflow-x-auto gap-2 flex-nowrap scrollbar-thin scrollbar-thumb-foreground scrollbar-track-background_alt">
          {payloadsToMerge.map((payload, idx) => {
            const tabValue = `${baseKey}-tab-${idx}`;
            const tabTitle =
              payload.metadata?.collection_name || `Collection ${idx + 1}`;
            return (
              <MergedDisplayTabs
                key={`${baseKey}-tab-${idx}`}
                baseKey={baseKey}
                tabValue={tabValue}
                idx={idx}
                tabTitle={tabTitle}
                setActiveTab={setActiveTab}
                activeTab={activeTab}
              />
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {payloadsToMerge.map((payload, idx) => {
          const tabValue = `${baseKey}-tab-${idx}`;
          if (activeTab !== tabValue) return null;

          return (
            <div key={`${baseKey}-content-${idx}`}>
              <RenderDisplay
                payload={payload}
                index={idx}
                handleResultPayloadChange={handleResultPayloadChange}
                messageId={messageId}
              />
            </div>
          );
        })}
      </div>
    </SourceDataSection>
  );
};

export default MergeDisplays;
