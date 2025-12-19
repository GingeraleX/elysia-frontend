"use client";

import React, { useContext, useEffect, useState } from "react";

import { SocketContext } from "../contexts/SocketContext";

import { MdChatBubbleOutline } from "react-icons/md";
import { GoDatabase } from "react-icons/go";
import { AiOutlineExperiment } from "react-icons/ai";
import { FaCircle, FaSquareXTwitter } from "react-icons/fa6";
import { MdOutlineSettingsInputComponent } from "react-icons/md";
import { IoIosWarning } from "react-icons/io";
import {
  MessageSquareText,
  Database,
  SlidersHorizontal,
  FlaskConical,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

import HomeSubMenu from "@/app/components/navigation/HomeSubMenu";
import DataSubMenu from "@/app/components/navigation/DataSubMenu";
import EvalSubMenu from "@/app/components/navigation/EvalSubMenu";
import ModeToggle from "@/app/components/navigation/ModeToggle";

import { CgFileDocument } from "react-icons/cg";

import { CgWebsite } from "react-icons/cg";
import { IoNewspaperOutline } from "react-icons/io5";
import { FaGithub } from "react-icons/fa";
import { FaLinkedin } from "react-icons/fa";
import { FaYoutube } from "react-icons/fa";

import { RiRobot2Line } from "react-icons/ri";

import { public_path } from "@/app/components/host";
import { useTheme } from "@/app/components/theme/ThemeContext";
import { useGlobeSettingsBridge } from "@/app/components/theme/hooks/useGlobeSettingsBridge";
import { UserProfile } from "../auth/UserProfile";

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
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import dynamic from "next/dynamic";

const BlobPreviewCanvas = dynamic(
  () => import("@/app/components/threejs/BlobPreviewCanvas"),
  { ssr: false, loading: () => null }
);

import { Separator } from "@/components/ui/separator";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SettingsSubMenu from "./SettingsSubMenu";
import { RouterContext } from "../contexts/RouterContext";
import { CollectionContext } from "../contexts/CollectionContext";
import { SessionContext } from "../contexts/SessionContext";
import packageJson from "../../../package.json";
import { resolveBrandName } from "@/app/config/brand";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";

const SidebarComponent: React.FC = () => {
  const { socketOnline } = useContext(SocketContext);
  const { changePage, currentPage } = useContext(RouterContext);
  const { collections, loadingCollections } = useContext(CollectionContext);
  const { unsavedChanges, updateUnsavedChanges } = useContext(SessionContext);
  const { t } = useLocalization();
  const { isMobile } = useSidebar();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  const showBlobInSidebar = theme.components.showBlobInSidebar;
  const { settings: blobSettings } = useGlobeSettingsBridge();


  const [items, setItems] = useState<
    {
      title: string;
      mode: string[];
      icon: React.ReactNode;
      warning?: boolean;
      loading?: boolean;
      onClick: () => void;
    }[]
  >([]);

  useEffect(() => {
    const _items = [
      {
        title: t("nav.chat"),
        mode: ["chat"],
        icon: <MdChatBubbleOutline />,
        onClick: () => { changePage("chat", {}, true, unsavedChanges, () => updateUnsavedChanges(false)); },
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
        onClick: () => { changePage("data", {}, true, unsavedChanges, () => updateUnsavedChanges(false)); },
      },
      {
        title: t("nav.settings"),
        mode: ["settings", "elysia"],
        icon: <MdOutlineSettingsInputComponent />,
        onClick: () => { changePage("settings", {}, true, unsavedChanges, () => updateUnsavedChanges(false)); },
      },
      {
        title: t("nav.evaluation"),
        mode: ["eval", "feedback", "display"],
        icon: <AiOutlineExperiment />,
        onClick: () => { changePage("eval", {}, true, unsavedChanges, () => updateUnsavedChanges(false)); },
      },
    ];
    setItems(_items);
  }, [collections, unsavedChanges]);

  const openNewTab = (url: string) => {
    window.open(url, "_blank");
  };

  const sidebarVariant = theme.layout.sidebarVariant === "default" ? "sidebar" : theme.layout.sidebarVariant as "floating" | "inset";
  const isEnviria = theme.layout.layoutPreset === "enviria";

  // ── Enviria layout variant ──────────────────────────────────────────────────
  if (isEnviria) {
    const primaryItems = items.slice(0, Math.ceil(items.length / 2));
    const secondaryItems = items.slice(Math.ceil(items.length / 2));

    // Map items to lucide-react icons for enviria visual consistency
    const enviriaIconMap: Record<string, React.ReactNode> = {
      chat: <MessageSquareText className="h-[15px] w-[15px]" strokeWidth={1.6} />,
      data: <Database className="h-[15px] w-[15px]" strokeWidth={1.6} />,
      settings: <SlidersHorizontal className="h-[15px] w-[15px]" strokeWidth={1.6} />,
      eval: <FlaskConical className="h-[15px] w-[15px]" strokeWidth={1.6} />,
    };

    const getEnviriaIcon = (item: typeof items[number]) => {
      const key = item.mode[0];
      return enviriaIconMap[key] || item.icon;
    };

    const renderEnviriaItem = (item: typeof items[number], idx: number) => {
      const active = item.mode.includes(currentPage);
      const kbd = String(idx + 1);
      return (
        <SidebarMenuItem key={item.title}>
          <button
            type="button"
            onClick={item.onClick}
            aria-current={active ? "page" : undefined}
            className={`group/nav relative flex w-full items-center gap-3 rounded-lg px-2 py-[7px] text-[13px] tracking-tight outline-none transition-all duration-200
              ${active
                ? "bg-foreground_alt/70 text-primary"
                : "text-secondary hover:bg-foreground_alt/40 hover:text-primary"}
              focus-visible:ring-2 focus-visible:ring-accent/50`}
          >
            {/* Glow trace bar (active) */}
            <span
              aria-hidden
              className={`absolute left-[-4px] top-1/2 h-6 -translate-y-1/2 rounded-full transition-all duration-500 ease-out ${
                active
                  ? "w-[3px] opacity-100 shadow-[0_0_12px_2px_hsl(var(--accent)/0.7)]"
                  : "w-0 opacity-0"
              }`}
              style={{
                background: active ? "var(--grad-enviria)" : undefined,
              }}
            />

            {/* Icon tile */}
            <span
              className={`relative grid h-[26px] w-[26px] place-items-center rounded-md transition-all duration-200 ${
                active
                  ? "text-accent"
                  : "text-secondary group-hover/nav:text-primary"
              }`}
              style={{
                background: active
                  ? "hsl(var(--accent) / 0.12)"
                  : "transparent",
                boxShadow: active
                  ? "inset 0 0 0 1px hsl(var(--accent) / 0.3)"
                  : undefined,
              }}
            >
              {item.loading ? (
                <Loader2 className="h-[14px] w-[14px] animate-spin text-accent" strokeWidth={1.8} />
              ) : item.warning ? (
                <AlertTriangle
                  className="h-[14px] w-[14px] text-warning"
                  strokeWidth={1.8}
                />
              ) : (
                getEnviriaIcon(item)
              )}
            </span>

            <span className="truncate text-left">{item.title}</span>

            {/* Keyboard shortcut */}
            <kbd
              className={`absolute right-2 top-1/2 -translate-y-1/2 hidden md:inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-border/50 bg-background/60 px-1 font-mono-soft text-[9px] tracking-normal transition-opacity ${
                active
                  ? "text-secondary/80 opacity-90"
                  : "text-secondary/70 opacity-0 group-hover/nav:opacity-100"
              }`}
            >
              ⌘{kbd}
            </kbd>
          </button>
        </SidebarMenuItem>
      );
    };

    return (
      <Sidebar className="fade-in border-r border-border/40 bg-background_alt/45 backdrop-blur-2xl">
        <SidebarHeader className="px-3 pt-4 pb-3">
          <div className="flex w-full flex-col gap-3">
            {/* Wordmark */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <div className="relative grid h-8 w-8 place-items-center">
                  <div
                    aria-hidden
                    className="absolute inset-0 rounded-[9px] opacity-80"
                    style={{ background: "var(--grad-enviria)" }}
                  />
                  <div className="absolute inset-[2px] rounded-[7px] bg-background_alt/90" />
                  <img
                    src={wl.logoUrl || `${public_path}logo.svg`}
                    alt={resolveBrandName(wl)}
                    className="relative h-3.5 w-3.5"
                  />
                </div>
                <div className="flex flex-col leading-none">
                  <span className="font-display-italic text-[20px] text-primary">
                    {resolveBrandName(wl)}
                  </span>
                  <span className="font-mono-soft text-[9px] uppercase tracking-[0.26em] text-secondary/80 mt-0.5">
                    Studio
                  </span>
                </div>
              </div>
              <span className="font-mono-soft text-[10px] text-secondary/60">
                v{packageJson.version}
              </span>
            </div>

            <ModeToggle />

            {/* Server status pill */}
            <div className="flex items-center justify-between rounded-lg border border-border/40 bg-background/40 px-3 py-1.5 backdrop-blur-sm">
              <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary/80">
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
                  className={`text-[11px] font-medium ${
                    socketOnline ? "text-accent" : "text-warning"
                  }`}
                >
                  {socketOnline ? (t("nav.connected") || "Connesso") : "Offline"}
                </span>
              </div>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-2">
          <SidebarGroup className="px-1 py-2">
            <p className="eyebrow px-2 pb-2">
              {t("nav.workspace") || "Workspace"}
            </p>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">{primaryItems.map(renderEnviriaItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <div className="mx-3 my-1 h-px bg-border/40" />

          <SidebarGroup className="px-1 py-2">
            <p className="eyebrow px-2 pb-2">
              {t("nav.tools") || "Strumenti"}
            </p>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">{secondaryItems.map(renderEnviriaItem)}</SidebarMenu>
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
                onClick={() => changePage("chat")}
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
    );
  }

  // ── Default layout variant ─────────────────────────────────────────────────
  return (
    <Sidebar variant={sidebarVariant} className="fade-in">
      <SidebarHeader>
        <div className={`flex items-center gap-2 w-full justify-between p-2`}>
          <div className="flex items-center gap-2">
            <img
              src={wl.logoUrl || `${public_path}logo.svg`}
              alt={resolveBrandName(wl)}
              className="w-5 h-5 stext-primary"
            />
            <p className="text-sm font-bold text-primary">{resolveBrandName(wl)}</p>
          </div>
          <div className="flex items-center justify-center gap-1 ml-3">
            <ModeToggle />
            {/* Desktop collapse toggle — hidden on mobile (MobileHeader has its own trigger) */}
            {!isMobile && (
              <SidebarTrigger className="h-7 w-7 text-muted-foreground hover:text-primary transition-colors" />
            )}
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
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
                        <FaCircle
                          scale={0.2}
                          className="text-lg pulsing_color"
                        />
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
        {(currentPage === "eval" ||
          currentPage === "feedback" ||
          currentPage === "display") && <EvalSubMenu />}
        {(currentPage === "settings" || currentPage === "elysia" || currentPage === "theme") && (
          <SettingsSubMenu />
        )}
      </SidebarContent>
      <SidebarFooter>
        {/* 3D Blob sphere — shown only when enabled in theme; click to return to chat */}
        {showBlobInSidebar && (
          <div className="px-2 pb-1">
            <button
              onClick={() => changePage("chat")}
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
            <SidebarMenuButton
              className="w-full justify-start items-center"
              onClick={() => openNewTab(wl.docsUrl || "https://weaviate.github.io/elysia/")}
            >
              <CgFileDocument />
              <span>{t("nav.documentation")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {(wl.showGithubLink ?? true) && (
            <SidebarMenuItem>
              <SidebarMenuButton
                className="w-full justify-start items-center"
                onClick={() => openNewTab("https://github.com/weaviate/elysia")}
              >
                <FaGithub />
                <span>{t("nav.github")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {(wl.showPoweredBy ?? true) && (
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton>
                    <img
                      src={`${public_path}weaviate-logo.svg`}
                      alt="Weaviate"
                      className="w-4 h-4"
                    />
                    <p>{t("nav.poweredByWeaviate")}</p>
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="top"
                  className="w-[--radix-popper-anchor-width]"
                >
                  <DropdownMenuItem
                    onClick={() => openNewTab("https://weaviate.io/")}
                  >
                    <CgWebsite />
                    <span>{t("nav.website")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      openNewTab("https://weaviate.io/product/query-agent")
                    }
                  >
                    <RiRobot2Line />
                    <span>{t("nav.weaviateQueryAgent")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => openNewTab("https://newsletter.weaviate.io/")}
                  >
                    <IoNewspaperOutline />
                    <span>{t("nav.newsletter")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      openNewTab("https://github.com/weaviate/weaviate")
                    }
                  >
                    <FaGithub />
                    <span>GitHub</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      openNewTab(
                        "https://www.linkedin.com/company/weaviate-io/posts/?feedView=all"
                      )
                    }
                  >
                    <FaLinkedin />
                    <span>LinkedIn</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => openNewTab("https://x.com/weaviate_io")}
                  >
                    <FaSquareXTwitter />
                    <span>X</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      openNewTab("https://www.youtube.com/@Weaviate")
                    }
                  >
                    <FaYoutube />
                    <span>YouTube</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default SidebarComponent;
