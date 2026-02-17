"use client";

import React from "react";

import LoadingDots from "@/app/components/configuration/loading-dots";

/**
 * The assistant's own status line, inside the conversation.
 *
 * The backend announces every phase it enters — thinking, querying, aggregating,
 * visualizing, retrieving, searching the web, writing the answer — as a
 * transient `status` message. That text used to surface as a pill pinned above
 * the composer, which is the one place the eye is not: the answer arrives in the
 * thread. The row sits where the answer will appear, so the phase and the text
 * that follows it read as the same object. It also replaces the four grey
 * skeleton bars, which held the right space but said nothing about what was
 * happening.
 *
 * The status string is already localised by the backend (it is built from the
 * same locale catalogue), so it is rendered as-is.
 */
const ChatStatusRow: React.FC<{ status: string }> = ({ status }) => {
  if (!status) return null;

  return (
    <div
      className="fade-in flex w-full items-center gap-2 rounded-lg border border-border/40 bg-background_alt/35 px-3 py-2"
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-70" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
      </span>
      <p className="min-w-0 truncate text-[12px] text-secondary">{status}</p>
      <LoadingDots className="ml-auto shrink-0 text-accent" />
    </div>
  );
};

export default ChatStatusRow;
