"use client";

import React from "react";

import { LoadingIndicator } from "@/components/loading/loading-indicator";
import { useLocalization } from "@/contexts/localization-context";

/**
 * The assistant's own status line, inside the conversation.
 *
 * The backend announces every phase it enters — thinking, querying, aggregating,
 * visualizing, retrieving, searching the web, writing the answer — as a
 * transient `status` message. That text used to surface as a pill pinned above
 * the composer, which is the one place the eye is not: the answer arrives in the
 * thread. The row sits where the answer will appear, so the phase and the text
 * that follows it read as the same object.
 *
 * The phase is rendered by the shared LoadingIndicator, and the status string
 * is already localised by the backend (it is built from the same locale
 * catalogue), so it is shown as-is. The ping dot and the separate bouncing-dot
 * animation that used to live here were a second and third loading style for
 * the same wait.
 */
const ChatStatusRow: React.FC<{ status: string }> = ({ status }) => {
  const { t } = useLocalization();
  if (!status) return null;
  const label = status === "silkode" ? t("chat.toolSilkodeStatus") : status;

  return (
    <div className="fade-in flex w-full items-center gap-2 rounded-lg border border-border/40 bg-background_alt/35 px-3 py-2">
      <LoadingIndicator label={label} size="sm" className="min-w-0 truncate" />
    </div>
  );
};

export default ChatStatusRow;
