"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Square } from "lucide-react";
import { useSidebar } from "../../components/ui/sidebar";
import { useLocalization } from "@/contexts/localization-context";
import { getBrandName } from "@/domain/config/brand";
import { useTheme } from "@/features/theme/theme-context";
import PresetPicker from "./preset-picker";

interface QueryInputProps {
  handleSendQuery: (query: string) => void;
  /** End the turn that is running. The button becomes this while it is busy. */
  onStop: () => void;
  query_length: number;
  currentStatus: string;
  addDisplacement: (value: number) => void;
  addDistortion: (value: number) => void;
  /** Which conversation the preset choice belongs to (null for a new chat). */
  conversationId?: string | null;
}

const QueryInput: React.FC<QueryInputProps> = ({
  handleSendQuery,
  onStop,
  query_length,
  currentStatus,
  addDisplacement,
  addDistortion,
  conversationId,
}) => {
  const [query, setQuery] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);
  const { t } = useLocalization();
  const { isMobile, open, reveal } = useSidebar();
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";

  /* The composer is position:fixed, so it is anchored to the viewport, while
     the conversation is centred inside the column that sits beside the
     sidebar. Shifting the anchor by half the sidebar gap keeps the composer
     centred on the messages instead of on the whole window.

     The gap is the sidebar's live reveal, not its settled state: while the
     panel is being dragged the column is already moving, and a composer that
     waited for the drag to end would sit against the wrong edge until then.
     On mobile the sidebar is an overlay sheet and takes no room, hence the 0
     offset. */
  const anchorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const place = (value: number) => {
      const element = anchorRef.current;
      if (!element) return;
      element.style.left = isMobile
        ? "calc(50%)"
        : `calc(50% + calc(var(--sidebar-width) * ${value} / 2))`;
    };
    place(reveal.get());
    return reveal.on("change", place);
  }, [reveal, isMobile]);

  const isBusy = currentStatus !== "";

  const triggerQuery = (_query: string) => {
    if (_query.trim() === "" || isBusy) return;
    handleSendQuery(_query);
    setQuery("");
  };

  useEffect(() => {
    addDisplacement(0.035);
    addDistortion(0.02);
    // addDisplacement/addDistortion are stable context setters; react only to query changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Auto-grow textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [query]);

  const canSubmit = query.trim().length > 0 && !isBusy;
  // A running turn makes the button a stop, and a stop is always available:
  // leaving it disabled would strand the reader in front of an answer they
  // cannot end. It stays a stop until the server says the turn is over.
  const enabled = isBusy || canSubmit;

  return (
    <div
      ref={anchorRef}
      className="fixed bottom-6 md:bottom-8 -translate-x-1/2 z-10 w-full md:w-[60vw] lg:w-[44vw] px-3 md:px-0 flex flex-col items-center gap-2"
      style={{
        left: !isMobile && open ? "calc(50% + calc(var(--sidebar-width) / 2))" : "calc(50%)",
      }}
    >
      {/* The phase used to be a pill on this edge of the screen. It now lives
          inside the conversation, where the answer arrives — see
          ChatStatusRow. Only the send control still reports the busy state. */}

      {/* Composer */}
      <div
        className={`relative w-full rounded-2xl border bg-background_alt/55 backdrop-blur-xl transition-all duration-300 ${
          focused
            ? "border-accent/50 shadow-[0_8px_40px_-16px_hsl(var(--accent)/0.55)]"
            : "border-border/45 hover:border-border/70"
        }`}
      >
        {/* Enviria trace */}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-4 -top-px h-px transition-opacity duration-500 ${
            focused ? "opacity-80" : "opacity-0"
          }`}
          style={{ background: "var(--grad-enviria)" }}
        />

        <textarea
          ref={textareaRef}
          placeholder={
            query_length !== 0
              ? t("chat.placeholderFollowUp") || "Continua la conversazione…"
              : t("chat.placeholderFirst") || `Cosa vuoi chiedere a ${getBrandName()}?`
          }
          className="w-full bg-transparent px-5 pt-4 pb-2 outline-none text-[14px] leading-relaxed text-primary placeholder:text-secondary/55 resize-none min-h-[52px] max-h-[160px]"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              triggerQuery(query);
            }
          }}
        />

        {/* Bottom toolbar. Data sources and chat configuration used to live
            here as two unlabelled 32px icons inside the typing surface: the
            picker is now a card in the chat config page and the gear sits in
            the view bar. The dev route override that also lived here was dead
            plumbing — the backend ignores route/mimick since the Bun port —
            so what is left is Send. */}
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-1">
            {/* Which tree this conversation asks through. Renders nothing when
                the tenant has only the canonical preset. */}
            <PresetPicker conversationId={conversationId} />
          </div>

          <div className="flex items-center gap-2">
            {/* Enter sends, and cannot send over a running turn, so the hint
                goes while the button is a stop. */}
            {!isBusy && (
              <kbd className="hidden md:inline-flex items-center gap-1 font-mono-soft text-[10px] text-secondary/60 tracking-wider">
                <span>↵</span>
                <span>{t("chat.send") || "invia"}</span>
              </kbd>
            )}
            <button
              type="button"
              onClick={() => (isBusy ? onStop() : triggerQuery(query))}
              disabled={!enabled}
              className={`relative grid h-9 w-9 place-items-center rounded-full transition-all duration-200 ${
                enabled
                  ? "text-background"
                  : "bg-foreground_alt/40 text-secondary/50 cursor-not-allowed"
              }`}
              style={
                enabled
                  ? {
                      background: "var(--grad-enviria)",
                      boxShadow:
                        "0 6px 20px -8px hsl(var(--accent) / 0.6), inset 0 0 0 1px hsl(var(--accent) / 0.4)",
                    }
                  : undefined
              }
              aria-label={isBusy ? t("chat.stop") : t("chat.send")}
            >
              {isBusy ? (
                <Square className="h-3.5 w-3.5" strokeWidth={2.2} fill="currentColor" />
              ) : (
                <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
              )}
            </button>
          </div>
        </div>
      </div>

      {!isEnviria && (
        <p className="hidden md:block font-mono-soft text-[10px] tracking-wider text-secondary/50 mt-1">
          {t("chat.disclaimer") ||
            `${getBrandName()} può commettere errori. Verifica le informazioni importanti.`}
        </p>
      )}
    </div>
  );
};

export default QueryInput;
