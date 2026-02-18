import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { ConversationContext } from "../contexts/conversation-context";
import {
  Message,
  ReasoningTextPayload,
  SelfHealingErrorPayload,
  ViewEnvironmentPayload,
  isReasoningEntry,
  isViewEnvironmentEntry,
} from "@/app/types/chat";
import ReasoningEntry from "./reasoning-entry";
import SelfHealingEntry from "./self-healing-entry";
import ViewEnvironmentEntry from "./view-environment-entry";
import RawAuditPanel from "./raw-audit-panel";
import { motion } from "framer-motion";
import { IoChevronBack } from "react-icons/io5";
import { TbBrain } from "react-icons/tb";
import { Checkbox } from "@/components/ui/checkbox";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { cn } from "@/lib/utils";

/**
 * The assistant's thinking trace.
 *
 * Every tool phase the backend announces is also emitted as a text message
 * flagged `metadata.reasoning`; this panel collects them (plus any self-healing
 * report) and shows the newest one, or the whole trace once "show all" is on.
 * Nothing here is invented on the client: an empty panel means the backend sent
 * no reasoning for this conversation.
 *
 * Two framings, one collector:
 *   - `dock`  — the original narrow card that used to float beside the answer.
 *     Kept for anything that still wants it inline.
 *   - `page`  — the primary `reasoning` view. Full width, never collapsed,
 *     everything visible, because there is no answer column competing for the
 *     space. This is what makes the trace reachable on a phone, where a second
 *     column had no room and the panel was simply hidden.
 */
type ReasoningVariant = "dock" | "page";

interface ReasoningTabProps {
  variant?: ReasoningVariant;
}

type EntryType = {
  queryId: string;
  messageId: string;
  message: Message;
  entryType: "reasoning" | "self_healing" | "view_environment";
};

const ReasoningTab = ({ variant = "dock" }: ReasoningTabProps) => {
  const { currentConversation, conversations } = useContext(ConversationContext);
  const { t } = useLocalization();
  const isPage = variant === "page";
  const [isCollapsed, setIsCollapsed] = useState(false);
  // The dock shows only the newest phase by default; a whole page of trace is
  // there to be read, so it opens expanded.
  const [showAll, setShowAll] = useState(isPage);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Derived, not mirrored: this used to be a useState copy of the context value
  // re-synced by an effect, which meant the panel could render one frame behind
  // the conversation it described.
  const conversation = useMemo(
    () => conversations.find((c) => c.id === currentConversation) ?? null,
    [conversations, currentConversation]
  );

  const { allEntries, hasSelfHealingErrors, hasModelReasoning, isStreaming } =
    useMemo(() => {
      const entries: EntryType[] = [];
      let hasErrors = false;
      let hasModel = false;
      let streaming = false;

      Object.entries(conversation?.queries || {}).forEach(([queryId, query]) => {
        // Live activity comes from the query's own state. It used to be read
        // from `message.streamed`, a field nothing ever set, so the pulse could
        // never fire.
        if (!query.finished) streaming = true;

        Object.entries(query.messages).forEach(([messageId, message]) => {
          if (isReasoningEntry(message)) {
            entries.push({ queryId, messageId, message, entryType: "reasoning" });
            if ((message.payload as ReasoningTextPayload)?.metadata?.source === "model") {
              hasModel = true;
            }
          }
          if (message?.type === "self_healing_error") {
            entries.push({ queryId, messageId, message, entryType: "self_healing" });
            hasErrors = true;
          }
          // The environment preview is evidence, not prose: it belongs next to
          // the reasoning that refers to it, in the order the backend sent it —
          // the emission precedes the answer it explains.
          if (isViewEnvironmentEntry(message)) {
            entries.push({
              queryId,
              messageId,
              message,
              entryType: "view_environment",
            });
          }
        });
      });

      return {
        allEntries: entries,
        hasSelfHealingErrors: hasErrors,
        hasModelReasoning: hasModel,
        isStreaming: streaming,
      };
    }, [conversation]);

  // The raw audit is per turn. The reasoning view offers it for the newest
  // turn, which is the one a reader is usually asking about; older turns age
  // out of the server's buffer and answer with a localized "expired".
  const latestQueryId = useMemo(() => {
    const entries = Object.entries(conversation?.queries ?? {});
    if (entries.length === 0) return "";
    entries.sort((a, b) => a[1].index - b[1].index);
    return entries[entries.length - 1][0];
  }, [conversation]);

  // Auto-scroll to bottom when new entries appear
  useEffect(() => {
    if (scrollContainerRef.current && allEntries.length > 0) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [allEntries]);

  const accentText = hasSelfHealingErrors ? "text-highlight/80" : "text-accent/80";
  const accentChip = hasSelfHealingErrors
    ? "bg-highlight/10 text-highlight/70"
    : "bg-accent/10 text-accent/70";
  const dotColor = hasSelfHealingErrors ? "bg-highlight/60" : "bg-accent/60";

  const pulse = isStreaming ? (
    <>
      <motion.div
        className={`flex items-center justify-center w-6 h-6 rounded-md ${accentChip}`}
        animate={{ scale: [1, 1.1, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <TbBrain size={14} />
      </motion.div>
      <motion.div
        className={`w-1.5 h-1.5 rounded-full ${dotColor}`}
        animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
      />
    </>
  ) : (
    <div className={`flex items-center justify-center w-6 h-6 rounded-md ${accentChip}`}>
      <TbBrain size={14} />
    </div>
  );

  const entries = showAll ? allEntries : allEntries.slice(-1);

  const body = (
    <div
      ref={scrollContainerRef}
      className={cn(
        "overflow-y-auto px-3 py-2",
        isPage ? "max-h-[calc(100dvh-16rem)]" : "max-h-[calc(100vh-200px)]"
      )}
    >
      {allEntries.length === 0 ? (
        <p className="text-[11px] text-secondary/40 text-center py-4">
          {t("chat.reasoningEmpty")}
        </p>
      ) : (
        entries.map(({ queryId, messageId, message, entryType }, index, arr) => {
          const isLast = index === arr.length - 1;
          return (
            <motion.div
              key={`${entryType}-${queryId}-${messageId}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              {entryType === "reasoning" && (
                <ReasoningEntry
                  payload={message.payload as ReasoningTextPayload}
                  isLast={isLast}
                />
              )}
              {entryType === "self_healing" && (
                <SelfHealingEntry
                  payload={message.payload as SelfHealingErrorPayload}
                  isLast={isLast}
                />
              )}
              {entryType === "view_environment" && (
                <ViewEnvironmentEntry
                  payload={message.payload as ViewEnvironmentPayload}
                  isLast={isLast}
                />
              )}
            </motion.div>
          );
        })
      )}
    </div>
  );

  const showAllControl = (
    <div className="flex items-center justify-end gap-2 px-3 py-1.5">
      <Checkbox
        id={`show-all-${variant}`}
        checked={showAll}
        onCheckedChange={(checked) => setShowAll(checked === true)}
        className={`h-3 w-3 border-foreground/20 ${hasSelfHealingErrors ? "data-[state=checked]:bg-highlight data-[state=checked]:border-highlight" : "data-[state=checked]:bg-accent data-[state=checked]:border-accent"}`}
      />
      <label
        htmlFor={`show-all-${variant}`}
        className="text-[10px] text-secondary/60 cursor-pointer select-none"
        onClick={() => setShowAll(!showAll)}
      >
        {t("chat.reasoningShowAll")}
      </label>
    </div>
  );

  // ── Page framing: a plain column, no collapse affordance to work around. ──
  if (isPage) {
    return (
      <div className="flex flex-col w-full overflow-hidden rounded-xl border border-foreground/10 bg-background/60 backdrop-blur-md shadow-sm">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-foreground/5">
          <div className="flex min-w-0 items-center gap-2">
            {pulse}
            <span
              className={`text-xs font-medium uppercase tracking-wider ${accentText}`}
            >
              {t("chat.reasoning")}
            </span>
            {/* Only the unusual producer is labelled: every backend trace entry
                is localized system text, so a badge on all of them would be
                noise — a model-written entry is the one worth marking. */}
            {hasModelReasoning && (
              <span className="rounded-full border border-secondary/25 px-1.5 py-0.5 text-[9.5px] uppercase tracking-wide text-secondary/70">
                {t("chat.reasoningModel")}
              </span>
            )}
          </div>
          {showAllControl}
        </div>
        {body}
        <div className="px-3 pb-3">
          <RawAuditPanel queryId={latestQueryId} />
        </div>
      </div>
    );
  }

  // ── Dock framing: the original collapsible card. ──
  return (
    <motion.div
      initial={{ opacity: 0, x: 20, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{
        duration: 0.4,
        type: "spring",
        stiffness: 120,
        damping: 18,
      }}
      className="flex"
    >
      {/* Glassy container with width animation */}
      <div
        className={`
          relative overflow-hidden rounded-xl
          bg-background/60 backdrop-blur-md
          border border-foreground/10
          shadow-sm
          cursor-pointer
        `}
        style={{
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.02)",
          width: isCollapsed ? 40 : 280,
          transition: "width 0.3s ease-in-out",
        }}
        onClick={() => isCollapsed && setIsCollapsed(false)}
      >
        {/* Subtle gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-foreground/[0.02] to-transparent pointer-events-none" />

        <div className="flex flex-col relative">
          {/* Collapsed state - vertical bar */}
          {isCollapsed ? (
            <div className="flex flex-col items-center py-3 gap-2">{pulse}</div>
          ) : (
            <>
              {/* Header - expanded */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsCollapsed(true);
                }}
                className="flex items-center justify-between gap-2 px-3 py-2.5 w-full hover:bg-foreground/5 transition-colors duration-200 group"
              >
                <div className="flex items-center gap-2">
                  {pulse}
                  <span
                    className={`text-xs font-medium uppercase tracking-wider whitespace-nowrap ${accentText}`}
                  >
                    {t("chat.reasoning")}
                  </span>
                </div>
                <motion.div
                  className={`${hasSelfHealingErrors ? "text-highlight/50 group-hover:text-highlight/70" : "text-accent/50 group-hover:text-accent/70"} transition-colors`}
                >
                  <IoChevronBack size={12} />
                </motion.div>
              </button>

              {showAllControl}

              {/* Divider */}
              <div className="mx-3 h-px bg-foreground/5" />

              {body}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default ReasoningTab;
