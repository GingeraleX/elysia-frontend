"use client";

import React from "react";
import { MessageSquare, Settings2 } from "lucide-react";
import { TbBrain } from "react-icons/tb";
import { LuChevronDown } from "react-icons/lu";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useLocalization } from "@/contexts/localization-context";
import { CHAT_MODE_BAR_HEIGHT, type ChatViewMode } from "./chat-mode-bar";

interface ChatViewDropdownProps {
  mode: ChatViewMode;
  onSelectMode: (mode: ChatViewMode) => void;
  /** Conversation title, shown beside the dropdown when it is meaningful. */
  title?: string;
  /** The reasoning view is empty until there is a turn or a graph to explain. */
  reasoningAvailable: boolean;
  /** Chat configuration addresses a single conversation. */
  conversationAvailable: boolean;
}

/**
 * The classic layout's chat bar — upstream Elysia's dropdown, brought back.
 *
 * Upstream's bar was a strip across the top of the conversation with a button
 * on the left that named the current view and opened the list of the others
 * (Chat, Tree, Settings). The fork replaced it with a segmented control that
 * slides in and out, and that control belongs to the Enviria layout: there the
 * bar is a panel that arrives and leaves, and a control that is always on
 * screen would have nothing to slide.
 *
 * The classic layout has no panel to slide. Its bar is fixed, always visible,
 * and the dropdown is the way between the three views — one door, the way
 * upstream had it.
 */
export function ChatViewDropdown({
  mode,
  onSelectMode,
  title,
  reasoningAvailable,
  conversationAvailable,
}: ChatViewDropdownProps) {
  const { t } = useLocalization();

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
    {
      id: "settings" as ChatViewMode,
      icon: Settings2,
      label: t("chat.chatConfiguration"),
      disabled: !conversationAvailable,
    },
  ];

  const current = views.find((view) => view.id === mode) ?? views[0];
  const CurrentIcon = current?.icon ?? MessageSquare;
  // Conversations are created with this default name server-side, so it is
  // compared rather than translated — showing it would only repeat what the
  // sidebar already says.
  const showTitle = Boolean(title) && title !== "New Conversation";

  return (
    // The bar is the classic layout's own row: it bleeds over the page padding
    // so it reads as an app bar, and the margin it gives back below is what
    // keeps the first message from starting under it.
    //
    // z-20 for the same reason upstream used it: the empty state paints an
    // overlay across the whole view, and a bar that sat under it would look
    // present but could not be opened.
    <div className="sticky top-0 z-20 -mx-[var(--page-pad)] -mt-[var(--page-pad)] mb-[var(--page-pad)] w-[calc(100%+var(--page-pad)*2)]">
      <div
        className="flex items-center gap-3 border-b border-border/60 bg-background/85 px-2 backdrop-blur-xl md:gap-5 md:px-4"
        style={{ height: CHAT_MODE_BAR_HEIGHT }}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="default"
              size="sm"
              aria-label={t("chat.switchView")}
              title={t("chat.switchView")}
              className="gap-1.5"
            >
              <CurrentIcon className="h-3.5 w-3.5" strokeWidth={1.9} />
              <span className="whitespace-nowrap">{current?.label}</span>
              <LuChevronDown className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {views.map(({ id, icon: Icon, label, disabled }) => (
              <DropdownMenuItem key={id} disabled={disabled} onClick={() => onSelectMode(id)}>
                <Icon strokeWidth={1.9} />
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {showTitle && (
          <p className="truncate text-[13px] font-medium tracking-tight text-primary" title={title}>
            {title}
          </p>
        )}
      </div>
    </div>
  );
}

export default ChatViewDropdown;
