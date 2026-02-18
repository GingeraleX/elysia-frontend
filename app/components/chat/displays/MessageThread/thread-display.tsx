"use client";

import React from "react";
import { ThreadPayload } from "@/app/types/displays";
import ThreadPreviewCard from "./thread-preview-card";
import DisplayPagination from "../../components/display-pagination";

interface ThreadDisplayProps {
  payload: ThreadPayload[];
  handleResultPayloadChange: (
    type: string,
    payload: /* eslint-disable @typescript-eslint/no-explicit-any */ any,
  ) => void;
}

const ThreadDisplay: React.FC<ThreadDisplayProps> = ({
  payload,
  handleResultPayloadChange,
}) => {
  return (
    <DisplayPagination>
      {payload.map((message, idx) => (
        <ThreadPreviewCard
          thread={message}
          key={`${idx}-thread`}
          handleOpen={() => handleResultPayloadChange("thread", message)}
        />
      ))}
    </DisplayPagination>
  );
};

export default ThreadDisplay;
