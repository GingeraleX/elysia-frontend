import React from "react";
import { ResultPayload, countResultObjects } from "@/domain/chat";
import { at } from "@/lib/narrow";
import CodeDisplay from "./components/view-code-button";
import TabbedDisplays from "./components/tabbed-displays";
import SourceDataSection from "./components/source-data-section";

interface MergeDisplaysProps {
  payloadsToMerge: ResultPayload[];
  baseKey: string;
  messageId: string;
  handleViewChange: (view: "chat" | "code" | "result", payload: ResultPayload[] | null) => void;
  handleResultPayloadChange: (type: string, payload: unknown, collection_name: string) => void;
}

const MergeDisplays: React.FC<MergeDisplaysProps> = ({
  payloadsToMerge,
  baseKey,
  messageId,
  handleViewChange,
  handleResultPayloadChange,
}) => {
  if (!payloadsToMerge || payloadsToMerge.length === 0) {
    return null;
  }

  const itemCount = payloadsToMerge.reduce(
    (total, payload) => total + countResultObjects(payload),
    0,
  );

  return (
    <SourceDataSection
      displayType={at(payloadsToMerge, 0, "merged payload").type}
      itemCount={itemCount}
      collectionNames={payloadsToMerge.map((payload) => payload.metadata?.collection_name)}
      actions={<CodeDisplay payload={payloadsToMerge} handleViewChange={handleViewChange} />}
    >
      <TabbedDisplays
        payloads={payloadsToMerge}
        baseKey={baseKey}
        messageId={messageId}
        handleResultPayloadChange={handleResultPayloadChange}
      />
    </SourceDataSection>
  );
};

export default MergeDisplays;
