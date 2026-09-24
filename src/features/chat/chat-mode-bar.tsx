"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { MessageSquare, Settings2, X } from "lucide-react";
import { TbBrain } from "react-icons/tb";
import { useSidebar } from "../../components/ui/sidebar";
import {
  SlideHandle,
  settleDrawer,
  SLIDE_HANDLE_THICKNESS,
} from "../../components/ui/slide-handle";
import { useLocalization } from "@/contexts/localization-context";
import { cn } from "@/lib/utils";

/** Views the switcher can drive. Mirrors ChatPage's own mode union. */
export type ChatViewMode = "chat" | "reasoning" | "settings";

interface ChatModeBarProps {
  mode: ChatViewMode;
  onSelectMode: (mode: ChatViewMode) => void;
  /** Conversation title, shown centred in the bar when it is meaningful. */
  title?: string;
  /** The reasoning view is empty until there is a turn or a graph to explain. */
  reasoningAvailable: boolean;
  /** New trace entries arrived while another view is showing. */
  reasoningActivity?: boolean;
  /** Chat configuration addresses a single conversation. */
  conversationAvailable: boolean;
}

/**
 * How tall the bar is when it is docked.
 *
 * Exported because the view underneath has to leave exactly this much room.
 * The bar floats, so a view that did not know its height started underneath it
 * — measured at 4px of overlap on the comfortable density preset and 28px on a
 * phone, which covered the turn picker outright. One constant, both sides.
 */
export const CHAT_MODE_BAR_HEIGHT = "3.5rem";

/**
 * The room a docked bar takes from the top of the view beneath it.
 *
 * The handle hangs below the bar and is a control, so it counts: reserving the
 * bar alone left the handle sitting on the first row of whatever it covered.
 */
export const CHAT_MODE_BAR_CLEARANCE = `calc(${CHAT_MODE_BAR_HEIGHT} + ${SLIDE_HANDLE_THICKNESS})`;

/**
 * The view switcher — chat / reasoning / chat config.
 *
 * It used to sit above the conversation full-time and was dropped during the
 * rebrand, which quietly made the reasoning view unreachable: nothing else sets
 * mode="reasoning". The reasoning view keeps it docked, and everywhere else a
 * pull handle on its lower edge brings it in; it floats over the conversation
 * instead of pushing it down, so the layout never jumps.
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
 *   - the right edge carries only the close button.
 *
 * There is no keyboard shortcut for it. A shortcut is a door the reader has to
 * learn before the bar exists, and the handle is already one: it carries the
 * drag, a plain click and the keyboard's own Enter/Space activation, so the
 * bar is reached the same way it is on touch. The handle moves with the bar
 * rather than sitting at a fixed spot, so the direction of the gesture always
 * matches the direction the bar travels — which is also why it is a drag and
 * not a tap-first control: nothing is revealed by accident.
 *
 * The bar itself is reveal-driven rather than mounted and unmounted: one
 * number runs from 0 (retracted) to 1 (docked) and drives both the height and
 * the handle's position, so a drag shows the bar's contents coming down
 * exactly as far as the finger has come and the reader can read what is
 * inside it without committing to opening it. Past the midpoint the drag is
 * committed and the bar springs the rest of the way on release.
 */
const ChatModeBar: React.FC<ChatModeBarProps> = ({
  mode,
  onSelectMode,
  title,
  reasoningAvailable,
  reasoningActivity = false,
  conversationAvailable,
}) => {
  const { t } = useLocalization();
  const { isMobile } = useSidebar();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);

  /**
   * How much of the bar is showing: 0 retracted, 1 docked.
   *
   * The single source of truth for the bar's height and for the handle's
   * position, so the handle can never disagree with the panel it rides — the
   * same arrangement the Enviria sidebar uses.
   */
  const reveal = useMotionValue(0);
  const barHeight = useTransform(reveal, (value) => `calc(${CHAT_MODE_BAR_HEIGHT} * ${value})`);
  const barOpacity = useTransform(reveal, (value) => (value > 0 ? 1 : 0));

  // Keyboard access to the bar: opening it from the handle puts focus on the
  // first view so the segments are reachable without hunting, and closing it
  // returns focus to the handle instead of dropping it on <body>.
  const handleRef = useRef<HTMLButtonElement>(null);
  const firstSegmentRef = useRef<HTMLButtonElement>(null);
  const openedByHandle = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);

  /**
   * How far the bar travels, measured from what is actually on screen.
   *
   * The grid keeps its docked height even while the bar is retracted, so this
   * is the height of one full reveal however a density preset has changed it.
   */
  const readBarTravel = useCallback(
    () => gridRef.current?.getBoundingClientRect().height ?? 56,
    [],
  );

  /**
   * Spring the bar to one of its two ends.
   *
   * Called when a drag ends. The spring rather than a snap is what makes the
   * release feel like the bar has weight instead of having been teleported.
   */
  const settleReveal = useCallback(
    (target: boolean) => {
      settleDrawer(reveal, target, reduceMotion);
    },
    [reveal, reduceMotion],
  );

  useEffect(() => {
    if (visible && openedByHandle.current) {
      openedByHandle.current = false;
      firstSegmentRef.current?.focus();
    }
  }, [visible]);

  // The reasoning view ships no chrome of its own, so the switcher is the only
  // way out — it stays docked there. Chat and chat config retract it: the pull
  // handle brings it back, and the config page has its own back row.
  useEffect(() => {
    setVisible(mode === "reasoning");
  }, [mode]);

  // The bar follows the state it was asked for, except while a finger is on
  // the handle: the drag owns the reveal then, and this only takes over once
  // the state itself changes.
  useEffect(() => {
    const animation = settleDrawer(reveal, visible, reduceMotion);
    return () => animation?.stop();
  }, [visible, reveal, reduceMotion]);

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
      id: "reasoning" as ChatViewMode,
      icon: TbBrain,
      label: t("chat.reasoning"),
      disabled: !reasoningAvailable,
    },
  ];

  return (
    // --page-pad is the padding <main> applies (published in globals.css), so
    // cancelling it makes the bar span the full content column exactly, even
    // when a density preset changes the value.
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 -mx-[var(--page-pad)] -mt-[var(--page-pad)]">
      {/* The bar is always mounted: a drag has to be able to show it before
          the state has changed, and a bar that appears and disappears cannot
          be grown from nothing. `inert` keeps a retracted bar out of the tab
          order and away from the screen reader while it is folded away. */}
      <motion.div
        id="chat-mode-bar"
        style={{ height: barHeight, opacity: barOpacity }}
        inert={!visible}
        className="pointer-events-auto overflow-hidden border-b border-border/60 bg-background/85 backdrop-blur-xl"
      >
        <div
          ref={gridRef}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] items-center gap-2 px-2 md:gap-3 md:px-4"
          style={{ height: CHAT_MODE_BAR_HEIGHT }}
        >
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
                    ref={id === views[0]?.id ? firstSegmentRef : undefined}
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
                      "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                    <span className="hidden whitespace-nowrap lg:inline">{label}</span>
                    {/* The collapsed pill's dot, moved onto the segment: the
                        trace keeps streaming while another view is on
                        screen, and this is what says so without covering
                        the conversation. */}
                    {id === "reasoning" && reasoningActivity && (
                      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    )}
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
                "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary",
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

          {/* Right — how to dismiss it. On touch the same thing is done by
              flicking the pull handle up, so a close button here would be a
              second control for one gesture. */}
          <div className="flex items-center gap-1.5 justify-self-end">
            {!isMobile && (
              <button
                type="button"
                onClick={() => {
                  setVisible(false);
                  // Return focus to the control that can reopen it.
                  window.setTimeout(() => handleRef.current?.focus(), 0);
                }}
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

      {/* Pull handle. It rides the bar's lower edge and is deliberately the
          narrow 64px pill rather than a full-width strip: the conversation
          scrolls vertically underneath, and anything wider would steal the
          first fingers of every swipe. Rendered on every viewport, and the way
          to the bar on all of them. A plain click (or Enter/Space, which a
          <button> handles natively) toggles it too, so the pointer gesture is
          an accelerator rather than the only path. Hidden on chat config,
          where the page's own back row is the way out. The handle is the
          shared one: the sidebar of the Enviria layout slides on the same
          gesture, and a reader should not have to learn it twice. It hangs
          off the bar's live edge, so pulling it down brings the bar down with
          it — the reader sees what is inside before deciding to keep it. */}
      {mode !== "settings" && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ top: barHeight }}
        >
          <SlideHandle
            ref={handleRef}
            orientation="vertical"
            label={t("chat.switchView")}
            open={visible}
            travel={readBarTravel}
            onReveal={(value) => reveal.set(value)}
            onOpenChange={(next) => {
              // Flag only the opening transition: closing from here must not
              // leave a pending "focus the first segment" behind.
              openedByHandle.current = next;
              setVisible(next);
            }}
            onSettle={settleReveal}
            controls="chat-mode-bar"
          />
        </motion.div>
      )}
    </div>
  );
};

export default ChatModeBar;
