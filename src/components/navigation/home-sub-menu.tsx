"use client";

import React, { useContext, useRef, useState } from "react";
import { FaPlus } from "react-icons/fa6";

import { ConversationContext } from "../../contexts/conversation-context";
import { UNTITLED } from "@/contexts/conversation/trees";
import { useLocalization } from "@/contexts/localization-context";
import { useTheme } from "@/features/theme/theme-context";
import { LoadingIndicator } from "@/components/loading/loading-indicator";
import { GoTrash } from "react-icons/go";
import { MdEdit, MdExpandMore } from "react-icons/md";
import { ChevronDown } from "lucide-react";
import EnviriaNavRow from "./enviria-nav-row";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroupLabel,
  SidebarGroupAction,
  SidebarMenuAction,
  useSidebar,
} from "../ui/sidebar";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

import { SlOptionsVertical } from "react-icons/sl";

// ── Inline-editable title row ─────────────────────────────────────────────────
function ConversationTitleRow({
  convId,
  title,
  isActive,
  enviria,
  onSelect,
  onDelete,
  onRename,
}: {
  convId: string;
  title: string;
  isActive: boolean;
  enviria: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onRename: (newTitle: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);

  function startEdit(e: React.MouseEvent) {
    e.stopPropagation();
    setDraft(title);
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }

  function commit() {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed && trimmed !== title) onRename(trimmed);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    }
    if (e.key === "Escape") {
      setEditing(false);
      setDraft(title);
    }
  }

  const { t } = useLocalization();

  return (
    <SidebarMenuItem className="list-none fade-in" key={convId}>
      {editing ? (
        <div className="flex items-center gap-1 px-2 py-1">
          <input
            ref={inputRef}
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={onKeyDown}
            className="flex-1 text-sm bg-background border border-secondary/40 rounded px-1.5 py-0.5 text-primary focus:outline-none focus:border-highlight truncate"
            maxLength={120}
          />
        </div>
      ) : (
        <>
          {enviria ? (
            <EnviriaNavRow title={title} active={isActive} onClick={onSelect} />
          ) : (
            <SidebarMenuButton
              isActive={isActive}
              variant={isActive ? "active" : "default"}
              onClick={onSelect}
            >
              <p className="truncate max-w-[10rem]">{title}</p>
            </SidebarMenuButton>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuAction aria-label={t("chat.conversationOptions")} showOnHover={enviria}>
                <SlOptionsVertical />
              </SidebarMenuAction>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start">
              <DropdownMenuItem onClick={startEdit}>
                <MdEdit className="text-secondary" />
                <span>{t("chat.rename")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete}>
                <GoTrash className="text-error" />
                <span className="text-error">{t("general.delete")}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </SidebarMenuItem>
  );
}

const HomeSubMenu: React.FC = () => {
  const {
    startNewConversation,
    currentConversation,
    removeConversation,
    selectConversation,
    conversationPreviews,
    loadingConversations,
    creatingNewConversation,
    loadingConversation,
    renameConversation,
    loadMoreConversations,
    remainingConversations,
    loadingMoreConversations,
  } = useContext(ConversationContext);
  const { t } = useLocalization();
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";
  const { isMobile, setOpenMobile } = useSidebar();
  const closeIfMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  // Each page arrives newest-first, but the map they merge into does not stay
  // that way: a rename bumps a row's timestamp where it sits and a conversation
  // created in this tab is prepended.
  const history = Object.entries(conversationPreviews).sort(
    ([, a], [, b]) =>
      new Date(b.last_update_time).getTime() - new Date(a.last_update_time).getTime(),
  );
  const settling = loadingConversations || loadingConversation || creatingNewConversation;

  // Creating a conversation is choosing one, so it dismisses the mobile sheet
  // for the same reason the rows below do. Without this the phone created the
  // conversation behind a sheet that stayed open, and the composer it was meant
  // to reveal could not be reached.
  const addConversation = () => {
    startNewConversation();
    closeIfMobile();
  };

  /* `loadingConversations || <p>` rendered nothing while the flag was true: a
     boolean in JSX position draws no text. */
  const label =
    loadingConversations || loadingConversation ? (
      <LoadingIndicator label={t("chat.loadingConversations")} size="sm" />
    ) : (
      <p className={creatingNewConversation ? "shine" : undefined}>
        {creatingNewConversation ? t("chat.initializingConversation") : t("chat.conversations")}
      </p>
    );

  const loadMoreLabel = t(
    remainingConversations === 1
      ? "chat.loadMoreConversations_one"
      : "chat.loadMoreConversations_other",
    { n: remainingConversations },
  );

  const rows = (
    <>
      {history.map(([key, value]) => (
        <ConversationTitleRow
          key={key}
          convId={key}
          title={value.title === UNTITLED ? t("chat.newConversation") : value.title}
          isActive={currentConversation === key}
          enviria={isEnviria}
          onSelect={() => {
            selectConversation(key);
            closeIfMobile();
          }}
          onDelete={() => removeConversation(key)}
          onRename={(newTitle) => renameConversation(key, newTitle)}
        />
      ))}
      {remainingConversations > 0 && (
        <SidebarMenuItem className="list-none">
          {isEnviria ? (
            <EnviriaNavRow
              title={loadingMoreConversations ? t("chat.loadingConversations") : loadMoreLabel}
              icon={<ChevronDown className="h-[14px] w-[14px]" strokeWidth={1.6} />}
              active={false}
              loading={loadingMoreConversations}
              disabled={loadingMoreConversations}
              onClick={loadMoreConversations}
            />
          ) : (
            <SidebarMenuButton
              size="sm"
              onClick={loadMoreConversations}
              disabled={loadingMoreConversations}
            >
              {loadingMoreConversations ? (
                <LoadingIndicator label={t("chat.loadingConversations")} size="xs" />
              ) : (
                <>
                  <MdExpandMore />
                  <span>{loadMoreLabel}</span>
                </>
              )}
            </SidebarMenuButton>
          )}
        </SidebarMenuItem>
      )}
    </>
  );

  return (
    <SidebarGroup className={isEnviria ? "px-1 py-2" : undefined}>
      {isEnviria ? (
        <div className="flex items-center justify-between px-2 pb-2">
          <div className="eyebrow">{label}</div>
          <button
            type="button"
            title={t("chat.addConversation")}
            onClick={addConversation}
            disabled={creatingNewConversation}
            className="grid h-5 w-5 place-items-center rounded-md text-secondary outline-none transition-colors hover:bg-accent/15 hover:text-primary focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 [&>svg]:size-3.5"
          >
            <FaPlus /> <span className="sr-only">{t("chat.addConversation")}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <SidebarGroupLabel className="flex items-center">
            <div className="flex items-center">{label}</div>
          </SidebarGroupLabel>
          <SidebarGroupAction
            title={t("chat.addConversation")}
            onClick={addConversation}
            disabled={creatingNewConversation}
          >
            <FaPlus /> <span className="sr-only">{t("chat.addConversation")}</span>
          </SidebarGroupAction>
        </div>
      )}
      <SidebarGroupContent>
        {isEnviria ? <SidebarMenu className="gap-0.5">{rows}</SidebarMenu> : rows}
        {!settling && history.length === 0 && (
          <p className="px-2 py-1 text-xs text-secondary">{t("chat.noConversations")}</p>
        )}
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export default HomeSubMenu;
