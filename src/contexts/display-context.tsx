"use client";

import { createContext } from "react";
import { ResultPayload } from "@/domain/chat";

export const DisplayContext = createContext<{
  currentCollectionName: string;
}>({
  currentCollectionName: "",
});

export const DisplayProvider = ({
  children,
  payload,
}: {
  children: React.ReactNode;
  payload: ResultPayload | null;
}) => {
  // Read off the payload during render. Both this and the payload itself were
  // mirrored into state by an effect keyed on `payload`, whose identity is new
  // on every streamed chunk: each chunk then scheduled an update from inside
  // the passive-effect flush, which is the counter React reports as "Maximum
  // update depth exceeded" while an answer is being written.
  const currentCollectionName = payload?.metadata?.collection_name ?? "";

  return (
    <DisplayContext.Provider value={{ currentCollectionName }}>
      {children}
    </DisplayContext.Provider>
  );
};
