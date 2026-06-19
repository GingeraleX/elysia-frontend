"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageSquare, Settings2, X } from "lucide-react";
import { TbBrain } from "react-icons/tb";
import { useSidebar } from "../../components/ui/sidebar";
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

/** The pull handle that rides the bar's lower edge. */
const HANDLE_HEIGHT = "1.25rem";

/**
 * The room a docked bar takes from the top of the view beneath it.
 *
 * The handle hangs below the bar and is a control, so it counts: reserving the
 * bar alone left the handle sitting on the first row of whatever it covered.
 */
export const CHAT_MODE_BAR_CLEARANCE = `calc(${CHAT_MODE_BAR_HEIGHT} + ${HANDLE_HEIGHT})`;

/**
 * The view switcher — chat / reasoning / chat config.
 *
 * It used to sit above the conversation full-time and was dropped during the
 * rebrand, which quietly made the reasoning view unreachable: nothing else sets
 * mode="reasoning". It comes back bound to the Alt key, so the row it costs is
 * only paid by whoever asks for it. Press Alt and it docks in, press it again
 * and it retracts; it floats over the conversation instead of pushing it down,
 * so the layout never jumps.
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
 * Alt is a keyboard affordance, so on touch it has no counterpart. There the
 * bar is hidden by default and a pull handle rides on its lower edge: drag it
 * down and the bar docks, flick it up and the bar retracts. The same handle is
 * now rendered on desktop too — it carries the identical drag, a plain click
 * and the keyboard's own Enter/Space activation, so the bar no longer depends
 * on the reader finding Alt first. The handle moves with the bar rather than
 * sitting at a fixed spot, so the direction of the gesture always matches the
 * direction the bar travels — which is also why it is a drag and not a
 * tap-first control: nothing is revealed by accident.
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

  // A drag leaves a click behind when the pointer is released, which would
  // toggle the bar a second time and undo the gesture. Set on dragStart, cleared
  // on the next macrotask — after the click has already run.
  const draggedRef = useRef(false);
  // Keyboard access to the bar: opening it from the handle puts focus on the
  // first view so the segments are reachable without hunting, and closing it
  // returns focus to the handle instead of dropping it on <body>.
  const handleRef = useRef<HTMLButtonElement>(null);
  const firstSegmentRef = useRef<HTMLButtonElement>(null);
  const openedByHandle = useRef(false);

  useEffect(() => {
    if (visible && openedByHandle.current) {
      openedByHandle.current = false;
      firstSegmentRef.current?.focus();
    }
  }, [visible]);

  useEffect(() => {
    // Nothing to bind on a phone: there is no Alt key, and the pull handle
    // below is how the bar is reached instead.
    if (isMobile) return;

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

  // The reasoning view ships no chrome of its own, so the switcher is the only
  // way out — it stays docked there. Chat and chat config retract it: on desktop
  // Alt brings it back, on touch the pull handle does, and the config page has
  // its own back row.
  useEffect(() => {
    setVisible(mode === "reasoning");
  }, [mode]);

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
      <AnimatePresence initial={false}>
        {visible && (
          <motion.div
            key="chat-mode-bar"
            id="chat-mode-bar"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: CHAT_MODE_BAR_HEIGHT, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={
              reduceMotion ? { duration: 0 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
            }
            className="pointer-events-auto overflow-hidden border-b border-border/60 bg-background/85 backdrop-blur-xl"
          >
            <div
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
                          <span
                            aria-hidden
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                          />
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
        )}
      </AnimatePresence>

      {/* Pull handle. It rides the bar's lower edge and is deliberately the
          narrow 64px pill rather than a full-width strip: the conversation
          scrolls vertically underneath, and anything wider would steal the
          first fingers of every swipe. Rendered on every viewport now — on
          touch it is the only way to the bar, on desktop it is the way that
          does not require finding Alt. A plain click (or Enter/Space, which a
          <button> handles natively) toggles it too, so the pointer gesture is
          an accelerator rather than the only path. Hidden on chat config,
          where the page's own back row is the way out. */}
      {mode !== "settings" && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center transition-[top] ease-out"
          style={{
            top: visible ? CHAT_MODE_BAR_HEIGHT : "0px",
            transitionDuration: reduceMotion ? "0ms" : "240ms",
          }}
        >
          <motion.button
            type="button"
            ref={handleRef}
            drag="y"
            dragSnapToOrigin
            dragMomentum={false}
            dragElastic={0.18}
            onDragStart={() => {
              draggedRef.current = true;
            }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 18 || info.velocity.y > 350) setVisible(true);
              else if (info.offset.y < -18 || info.velocity.y < -350) setVisible(false);
              window.setTimeout(() => {
                draggedRef.current = false;
              }, 0);
            }}
            onClick={() => {
              if (draggedRef.current) return;
              // Flag only the opening transition: closing from here must not
              // leave a pending "focus the first segment" for the next Alt press.
              openedByHandle.current = !visible;
              setVisible(!visible);
            }}
            aria-label={t("chat.switchView")}
            aria-expanded={visible}
            aria-controls="chat-mode-bar"
            title={t("chat.switchView")}
            whileTap={{ scale: 0.94 }}
            style={{ height: HANDLE_HEIGHT }}
            className="pointer-events-auto flex w-16 shrink-0 items-center justify-center rounded-b-lg focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60"
          >
            <span className="h-[3px] w-7 rounded-full bg-secondary/50" />
          </motion.button>
        </div>
      )}
    </div>
  );
};

export default ChatModeBar;
