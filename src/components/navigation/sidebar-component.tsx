"use client";

import React, { useContext } from "react";

import { SocketContext } from "../../contexts/socket-context";
import { AuthContext } from "../../contexts/auth-context";

import { GoDatabase } from "react-icons/go";
import { IoIosWarning } from "react-icons/io";
import { IoSettingsOutline } from "react-icons/io5";
import { LuMessageSquareText } from "react-icons/lu";

import HomeSubMenu from "@/components/navigation/home-sub-menu";
import DataSubMenu from "@/components/navigation/data-sub-menu";
import ModeToggle from "@/components/navigation/mode-toggle";

import { CgFileDocument } from "react-icons/cg";

import { FaGithub } from "react-icons/fa";

import { publicPath } from "@/components/host";
import { useTheme } from "@/features/theme/theme-context";
import { useGlobeSettingsBridge } from "@/features/theme/hooks/use-globe-settings-bridge";
import { UserProfile } from "../../features/auth/user-profile";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenuItem,
  SidebarMenu,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "../ui/sidebar";
import dynamic from "next/dynamic";

const BlobPreviewCanvas = dynamic(() => import("@/features/threejs/blob-preview-canvas"), {
  ssr: false,
  loading: () => null,
});

import { Separator } from "../ui/separator";

import SettingsSubMenu from "./settings-sub-menu";
import EnviriaNavRow from "./enviria-nav-row";
import SidebarSlideHandle from "./sidebar-slide-handle";
import { enviriaIconKeyFor } from "./nav-rules";
import { RouterContext } from "../../contexts/router-context";
import { CollectionContext } from "../../contexts/collection-context";
import { ConversationContext } from "../../contexts/conversation-context";
import { SessionContext } from "../../contexts/session-context";
import { resolveBrandName } from "@/domain/config/brand";
import { useLocalization } from "@/contexts/localization-context";

/** One row of the workspace navigation. */
type NavItem = {
  title: string;
  /** Page ids this row stays highlighted on. */
  mode: string[];
  icon: React.ReactNode;
  warning?: boolean;
  loading?: boolean;
  onClick: () => void;
};

const SidebarComponent: React.FC = () => {
  const { socketOnline } = useContext(SocketContext);
  const { changePage, currentPage } = useContext(RouterContext);
  const { collections, loadingCollections } = useContext(CollectionContext);
  const { currentConversation } = useContext(ConversationContext);
  const { unsavedChanges, updateUnsavedChanges } = useContext(SessionContext);
  /* Guests run on the default cloud configuration (Arcanode / Auto). Letting
     them flip the toggle to "local" would point their messages at the GPU
     stack, which they have no access to. */
  const auth = useContext(AuthContext);
  const isGuest = auth?.isGuest ?? false;
  const { t } = useLocalization();
  const { isMobile } = useSidebar();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  const showBlobInSidebar = theme.components.showBlobInSidebar;
  const { settings: blobSettings } = useGlobeSettingsBridge();

  const isEnviria = theme.layout.layoutPreset === "enviria";

  // The workspace rows, derived on every render. Their labels follow the
  // reader's language, and their handlers close over the conversation and the
  // unsaved-changes flag as they are right now: they used to live in state
  // filled by an effect, which painted the sidebar one frame empty and gave
  // the rows a frame-old copy of the values they close over.
  //
  // Evaluation lives under Settings only (admin tier); the workspace menu does
  // not carry a top-level entry for it.
  const items: NavItem[] = [
    {
      title: t("nav.chat"),
      mode: ["chat"],
      icon: <LuMessageSquareText />,
      onClick: () => {
        // Keep the conversation the reader is in: dropping the param would
        // let the URL-sync effect reopen the newest one — which, while an
        // answer is streaming, is always the conversation still typing.
        const params = currentConversation ? { conversation: currentConversation } : {};
        changePage("chat", params, true, unsavedChanges, () => updateUnsavedChanges(false));
      },
    },
    {
      title: t("nav.data"),
      mode: ["data", "collection", "import"],
      icon: !collections?.some((c) => c.processed === true) ? (
        <IoIosWarning className="text-warning" />
      ) : (
        <GoDatabase />
      ),
      warning: !collections?.some((c) => c.processed === true),
      loading: loadingCollections,
      onClick: () => {
        changePage("data", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
      },
    },
  ];

  // The classic layout carries a Settings row below Data. The Enviria layout
  // does not: its profile card keeps the gear, and a row would be a second door
  // to the same room. A guest gets neither — the gear was hidden from guests
  // for the same reason, and the row replaces the gear rather than adding one.
  const classicItems: NavItem[] =
    isEnviria || !auth?.user
      ? items
      : [
          ...items,
          {
            title: t("nav.settings"),
            mode: ["settings"],
            icon: <IoSettingsOutline />,
            onClick: () => {
              changePage("settings", { section: "profile" }, true, unsavedChanges, () =>
                updateUnsavedChanges(false),
              );
            },
          },
        ];

  const openNewTab = (url: string) => {
    window.open(url, "_blank");
  };

  const sidebarVariant =
    theme.layout.sidebarVariant === "default" ? "sidebar" : theme.layout.sidebarVariant;

  // ── Enviria layout variant ──────────────────────────────────────────────────
  if (isEnviria) {
    // Same react-icons glyphs as the classic rows, sized for the Enviria tile:
    // one pack across presets, and the chat bubble matches the thread header.
    const enviriaIconMap: Record<string, React.ReactNode> = {
      chat: <LuMessageSquareText className="h-[14px] w-[14px]" />,
      data: <GoDatabase className="h-[14px] w-[14px]" />,
    };

    const getEnviriaIcon = (item: (typeof items)[number]) => {
      // A mode with no key of its own simply misses the map layer.
      return enviriaIconMap[enviriaIconKeyFor(item)] || item.icon;
    };

    const renderEnviriaItem = (item: (typeof items)[number]) => (
      <SidebarMenuItem key={item.title}>
        <EnviriaNavRow
          title={item.title}
          icon={getEnviriaIcon(item)}
          active={item.mode.includes(currentPage)}
          onClick={item.onClick}
          warning={item.warning}
          loading={item.loading}
        />
      </SidebarMenuItem>
    );

    return (
      <>
        <Sidebar className="fade-in border-r border-border/40 bg-background_alt/45 backdrop-blur-2xl">
          <SidebarHeader className="px-3 pt-4 pb-3">
            <div className="flex w-full flex-col gap-3">
              {/* Wordmark + inference-mode toggle.
                The toggle rides in this row instead of standing on one of its
                own: a bare 56px icon pair under the brand read as a stray
                control, and the version number it used to sit beside is already
                reported by the shell's bottom-right status line. */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2.5">
                  {/* Brand mark frame rides the base font (+18px = the original
                    32px at the packaged base), 1:1 per slider tick; the logo
                    inside rides base +12px (3px inset — 1px clear of the inner
                    surface) and row icons stay fixed. */}
                  <div className="relative grid h-[calc(1rem_+_18px)] w-[calc(1rem_+_18px)] place-items-center">
                    <div
                      aria-hidden
                      className="absolute inset-0 rounded-[9px] opacity-80"
                      style={{ background: "var(--grad-enviria)" }}
                    />
                    <div className="absolute inset-[2px] rounded-[7px] bg-background_alt/90" />
                    {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={wl.logoUrl || `${publicPath}logo.svg`}
                      alt={resolveBrandName(wl)}
                      className="relative h-[calc(1rem_+_12px)] w-[calc(1rem_+_12px)] object-contain"
                    />
                  </div>
                  <div className="flex flex-col leading-none">
                    <span className="font-display-italic text-[length:var(--sidebar-brand-size,1.4286rem)] text-primary">
                      {resolveBrandName(wl)}
                    </span>
                    {/* STUDIO sits 1px below Connected: base -5px at every slider
                      position, independent of the eyebrow slider. */}
                    <span className="font-mono-soft text-[length:calc(1rem_-_5px)] uppercase tracking-[0.26em] text-secondary/80 mt-0.5">
                      Studio
                    </span>
                  </div>
                </div>
                {!isGuest && <ModeToggle />}
              </div>

              {/* Server status pill. SERVER, Connected and STUDIO are calc(1rem - px),
                not rem ratios: the offset is a constant pixel delta, so each
                base-font slider tick moves them exactly 1px (SERVER -4px,
                Connected -3px, STUDIO -5px). */}
              <div className="flex items-center justify-between rounded-lg border border-border/40 bg-background/40 px-3 py-1.5 backdrop-blur-sm">
                <span className="font-mono-soft text-[length:calc(1rem_-_4px)] uppercase tracking-[0.22em] text-secondary/80">
                  Server
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2 items-center justify-center">
                    {socketOnline && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-70" />
                    )}
                    <span
                      className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                        socketOnline ? "bg-accent" : "bg-warning"
                      }`}
                    />
                  </span>
                  <span
                    className={`text-[length:calc(1rem_-_3px)] font-medium ${
                      socketOnline ? "text-accent" : "text-warning"
                    }`}
                  >
                    {socketOnline ? t("nav.connected") || "Connesso" : "Offline"}
                  </span>
                </div>
              </div>
            </div>
          </SidebarHeader>

          <SidebarContent className="px-2">
            <SidebarGroup className="px-1 py-2">
              <p className="eyebrow px-2 pb-2">{t("nav.workspace") || "Workspace"}</p>
              <SidebarGroupContent>
                <SidebarMenu>{items.map(renderEnviriaItem)}</SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {currentPage === "chat" && (
              <>
                <div className="mx-3 my-1 h-px bg-border/40" />
                <HomeSubMenu />
              </>
            )}
            {(currentPage === "settings" || currentPage === "elysia") && (
              <>
                <div className="mx-3 my-1 h-px bg-border/40" />
                <SettingsSubMenu />
              </>
            )}
          </SidebarContent>

          <SidebarFooter className="border-t border-border/40 px-2 py-2">
            {/* 3D Blob sphere — shown only when enabled in theme; click to return to chat */}
            {showBlobInSidebar && (
              <div className="px-0 pb-1">
                <button
                  onClick={() =>
                    changePage(
                      "chat",
                      currentConversation ? { conversation: currentConversation } : {},
                      true,
                    )
                  }
                  className="h-28 w-full rounded-xl overflow-hidden opacity-90 hover:opacity-100 transition-opacity cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  title={t("nav.backToChat") || "Back to chat"}
                  aria-label={t("nav.backToChat") || "Back to chat"}
                >
                  <BlobPreviewCanvas settings={blobSettings} className="w-full h-full" />
                </button>
              </div>
            )}
            <SidebarMenu>
              <SidebarMenuItem>
                <UserProfile inline variant="sidebar" />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        {/* The panel's own door: drag it or click it and the sidebar slides
            out of the way. It rides the panel's edge, so it is still in reach
            once the panel is gone. */}
        {!isMobile && <SidebarSlideHandle />}
      </>
    );
  }

  // ── Default layout variant ─────────────────────────────────────────────────
  return (
    <Sidebar variant={sidebarVariant} className="fade-in">
      <SidebarHeader>
        <div className={`flex items-center gap-2 w-full justify-between p-2`}>
          <div className="flex items-center gap-2">
            {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={wl.logoUrl || `${publicPath}logo.svg`}
              alt={resolveBrandName(wl)}
              className="w-5 h-5 stext-primary"
            />
            <p className="text-[length:var(--sidebar-brand-size,1.4286rem)] font-bold text-primary">
              {resolveBrandName(wl)}
            </p>
          </div>
          <div className="flex items-center justify-center gap-1 ml-3">
            {!isGuest && <ModeToggle />}
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {classicItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    variant={
                      item.mode.includes(currentPage)
                        ? "active"
                        : item.warning
                          ? "warning"
                          : "default"
                    }
                    onClick={item.onClick}
                  >
                    <p className="flex items-center gap-2">
                      {item.loading ? (
                        <span className="animate-pulse opacity-60">{item.icon}</span>
                      ) : item.warning ? (
                        <IoIosWarning className="text-warning" />
                      ) : (
                        item.icon
                      )}
                      <span>{item.title}</span>
                    </p>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Separator />

        {currentPage === "chat" && <HomeSubMenu />}
        {(currentPage === "data" || currentPage === "collection" || currentPage === "import") && (
          <DataSubMenu />
        )}
        {(currentPage === "settings" || currentPage === "elysia") && <SettingsSubMenu />}
      </SidebarContent>
      <SidebarFooter>
        {/* 3D Blob sphere — shown only when enabled in theme; click to return to chat */}
        {showBlobInSidebar && (
          <div className="px-2 pb-1">
            <button
              onClick={() =>
                changePage(
                  "chat",
                  currentConversation ? { conversation: currentConversation } : {},
                  true,
                )
              }
              className="h-28 w-full rounded-xl overflow-hidden opacity-90 hover:opacity-100 transition-opacity cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title={t("nav.backToChat") || "Back to chat"}
              aria-label={t("nav.backToChat") || "Back to chat"}
            >
              <BlobPreviewCanvas settings={blobSettings} className="w-full h-full" />
            </button>
          </div>
        )}
        <SidebarMenu>
          {(wl.showDocumentation ?? true) && (
            <SidebarMenuItem>
              <SidebarMenuButton
                className="w-full justify-start items-center"
                onClick={() => openNewTab(wl.docsUrl || "https://weaviate.github.io/elysia/")}
              >
                <CgFileDocument />
                <span>{t("nav.documentation")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {(wl.showGithubLink ?? true) && (
            <SidebarMenuItem>
              <SidebarMenuButton
                className="w-full justify-start items-center"
                onClick={() => openNewTab(wl.githubUrl || "https://github.com/weaviate/elysia")}
              >
                <FaGithub />
                <span>{t("nav.github")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {/* Attribution, not navigation: the tenant decides both the logo and
              the wording, and there is nowhere generic to send a click — the
              old Weaviate menu opened a product this deployment does not sell. */}
          {(wl.showPoweredBy ?? true) && (
            <SidebarMenuItem>
              <div className="flex h-8 w-full items-center gap-2 px-2 text-sm text-secondary">
                {/* Tenant-supplied attribution logo (dynamic remote/data URL) — cannot use next/image */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={wl.poweredByLogoUrl || wl.logoUrl || `${publicPath}logo.svg`}
                  alt=""
                  aria-hidden
                  className="h-4 w-4 shrink-0 object-contain"
                />
                <p className="truncate">{wl.poweredByText || t("nav.poweredBy")}</p>
              </div>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default SidebarComponent;
