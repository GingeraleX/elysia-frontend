"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bug, MessageSquare, Settings2, Waypoints, X } from "lucide-react";

import { useSidebar } from "@/components/ui/sidebar";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";
import { cn } from "@/lib/utils";

/** Views the switcher can drive. Mirrors ChatPage's own mode union. */
export type ChatViewMode = "chat" | "flow" | "debug" | "settings";

interface ChatModeBarProps {
  mode: ChatViewMode;
  onSelectMode: (mode: ChatViewMode) => void;
  /** Conversation title, shown centred in the bar when it is meaningful. */
  title?: string;
  /** The tree view has nothing to draw before the first answer arrives. */
  treeAvailable: boolean;
  /** Chat config and debug both address a single conversation. */
  conversationAvailable: boolean;
}

/** Animating to the bar's own height lets it dock; a transparent row sliding
 * down over the chat reads as an element that landed there by accident. */
const BAR_HEIGHT = "3.5rem";

/**
 * The view switcher — chat / decision tree / chat config / debug.
 *
 * It used to sit above the conversation full-time and was dropped during the
 * rebrand, which quietly made the tree view unreachable: nothing else sets
 * mode="flow". It comes back bound to the Alt key, so the row it costs is only
 * paid by whoever asks for it. Press Alt and it docks in, press it again and it
 * retracts; it floats over the conversation instead of pushing it down, so the
 * layout never jumps.
 *
 * Layout follows the app-bar convention rather than a floating pill:
 *   - full-bleed across the page padding, one hairline against the content,
 *     blur instead of the old fake gradient (which was clipped to max-w-2xl and
 *     ended mid-screen);
 *   - the views are a segmented control, so the bar shows what exists instead
 *     of hiding two thirds of it behind a dropdown;
 *   - chat configuration is not one of those views: it is a page with its own
 *     back/save row, so it is a plain gear icon just after the segments rather
 *     than a fourth state that has to light up;
 *   - the title is the reading anchor, centred at body size rather than a 12px
 *     muted string glued to the switcher;
 *   - the right edge carries only the close button. An Alt chip used to sit
 *     there, which is the one place it could not help: it was inside the bar
 *     Alt reveals, so it only explained itself to whoever had already found
 *     the key.
 *
 * Alt is a keyboard affordance, so on touch — where the key does not exist —
 * the bar stays visible.
 */
const ChatModeBar: React.FC<ChatModeBarProps> = ({
  mode,
  onSelectMode,
  title,
  treeAvailable,
  conversationAvailable,
}) => {
  const { t } = useLocalization();
  const { isMobile } = useSidebar();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const isDebugBuild = process.env.NODE_ENV === "development";

  useEffect(() => {
    if (isMobile) {
      setVisible(true);
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      // A bare Alt press only. altKey is already true on Alt's own keydown, so
      // it says nothing here — the other modifiers do: AltGr arrives as
      // "AltGraph" with ctrlKey set, and a chord like Alt+F4 carries a key.
      if (event.key !== "Alt" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;

      // Stop the browser from spending the key on its own menu bar.
      event.preventDefault();
      setVisible((prev) => !prev);
    };

    // Toggling on keydown means Alt+Tab away is harmless: no keyup is expected,
    // so the next bare Alt still flips the bar the other way.
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobile]);

  // The tree and debug views ship no chrome of their own, so the switcher is
  // the only way out — it stays docked there. Chat config has its own back/save
  // row, and chat is reached with Alt alone, so the bar steps out of the way
  // instead of covering the conversation. On touch the key does not exist, so
  // chat keeps the bar permanently (a fixed `false` would leave a phone with no
  // way back from the config view).
  useEffect(() => {
    if (mode === "flow" || mode === "debug") setVisible(true);
    else if (mode === "chat") setVisible(isMobile);
    else setVisible(false);
  }, [mode, isMobile]);

  // Conversations are created with this default name server-side, so it is
  // compared rather than translated — showing it would only repeat what the
  // sidebar already says.
  const showTitle = Boolean(title) && title !== "New Conversation";

  const views = [
    {
      id: "chat" as ChatViewMode,
      icon: MessageSquare,
      label: t("chat.title"),
      disabled: false,
    },
    {
      id: "flow" as ChatViewMode,
      icon: Waypoints,
      label: t("chat.tree"),
      disabled: !treeAvailable,
    },
    ...(isDebugBuild
      ? [
          {
            id: "debug" as ChatViewMode,
            icon: Bug,
            label: t("chat.debug"),
            disabled: !conversationAvailable,
          },
        ]
      : []),
  ];

  return (
    // --page-pad is the padding <main> applies (published in globals.css), so
    // cancelling it makes the bar span the full content column exactly, even
    // when a density preset changes the value.
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 -mx-[var(--page-pad)] -mt-[var(--page-pad)]">
      <AnimatePresence initial={false}>
        {visible && (
          <motion.div
            key="chat-mode-bar"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: BAR_HEIGHT, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
            }
            className="pointer-events-auto overflow-hidden border-b border-border/60 bg-background/85 backdrop-blur-xl"
          >
            <div className="grid h-14 grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] items-center gap-2 px-2 md:gap-3 md:px-4">
              {/* Left — the views, then the way into chat config. */}
              <div className="flex min-w-0 items-center gap-1 justify-self-start">
                <div
                  role="group"
                  aria-label={t("chat.switchView")}
                  className="flex min-w-0 items-center gap-0.5 rounded-md border border-border/60 bg-background_alt/30 p-0.5"
                >
                  {views.map(({ id, icon: Icon, label, disabled }) => {
                    const active = mode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectMode(id)}
                        disabled={disabled}
                        aria-pressed={active}
                        aria-label={disabled ? undefined : label}
                        title={disabled ? undefined : label}
                        className={cn(
                          "flex items-center gap-1.5 rounded-[5px] border px-2 py-1 text-[11.5px] font-medium transition-colors",
                          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
                          active
                            ? "border-accent/50 bg-accent/15 text-accent"
                            : "border-transparent text-secondary hover:bg-foreground/50 hover:text-primary",
                          "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                        <span className="hidden whitespace-nowrap lg:inline">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Chat config opens a page rather than swapping a panel, so it
                    is deliberately not a segment: no label to translate into
                    three widths, no active state to invent. */}
                <button
                  type="button"
                  onClick={() => onSelectMode("settings")}
                  disabled={!conversationAvailable}
                  aria-label={t("chat.chatConfiguration")}
                  title={t("chat.chatConfiguration")}
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-md border border-transparent text-secondary transition-colors",
                    "hover:bg-foreground/50 hover:text-primary",
                    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
                    "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
                  )}
                >
                  <Settings2 className="h-4 w-4" strokeWidth={1.9} />
                </button>
              </div>

              {/* Centre — the conversation, named. The grid's equal side columns
                  keep it optically centred whatever the switcher's width is. */}
              <div className="min-w-0 justify-self-center px-1 text-center">
                {showTitle && (
                  <p
                    className="truncate text-[13px] font-medium tracking-tight text-primary"
                    title={title}
                  >
                    {title}
                  </p>
                )}
              </div>

              {/* Right — how to dismiss it. On touch the bar is permanent, so
                  even the close button would be dead weight. */}
              <div className="flex items-center gap-1.5 justify-self-end">
                {!isMobile && (
                  <button
                    type="button"
                    onClick={() => setVisible(false)}
                    aria-label={t("general.close")}
                    title={t("general.close")}
                    className="rounded-md p-1 text-secondary/60 transition-colors hover:bg-background_alt/70 hover:text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatModeBar;
