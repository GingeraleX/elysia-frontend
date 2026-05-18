"use client";

import React, { useContext, useEffect, useState } from "react";

import { SocketContext } from "../../contexts/socket-context";
import { AuthContext } from "../../contexts/auth-context";

import { MdChatBubbleOutline } from "react-icons/md";
import { GoDatabase } from "react-icons/go";
import { AiOutlineExperiment } from "react-icons/ai";
import { FaCircle } from "react-icons/fa6";
import { MdOutlineSettingsInputComponent } from "react-icons/md";
import { MdAdminPanelSettings } from "react-icons/md";
import { IoIosWarning } from "react-icons/io";
import {
  MessageSquareText,
  Database,
  SlidersHorizontal,
  FlaskConical,
  AlertTriangle,
  Loader2,
} from "lucide-react";

import HomeSubMenu from "@/components/navigation/home-sub-menu";
import DataSubMenu from "@/components/navigation/data-sub-menu";
import EvalSubMenu from "@/components/navigation/eval-sub-menu";
import ModeToggle from "@/components/navigation/mode-toggle";

import { CgFileDocument } from "react-icons/cg";

import { FaGithub } from "react-icons/fa";

import { public_path } from "@/components/host";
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
  SidebarTrigger,
  useSidebar,
} from "../ui/sidebar";
import dynamic from "next/dynamic";

const BlobPreviewCanvas = dynamic(() => import("@/features/threejs/blob-preview-canvas"), {
  ssr: false,
  loading: () => null,
});

import { Separator } from "../ui/separator";

import SettingsSubMenu from "./settings-sub-menu";
import { enviriaIconKeyFor, splitEnviriaColumns } from "./nav-rules";
import { RouterContext } from "../../contexts/router-context";
import { CollectionContext } from "../../contexts/collection-context";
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
  const { unsavedChanges, updateUnsavedChanges } = useContext(SessionContext);
  /* Guests run on the default cloud configuration (Arcanode / Auto). Letting
     them flip the toggle to "local" would point their messages at the GPU
     stack, which they have no access to. */
  const auth = useContext(AuthContext);
  const isGuest = auth?.isGuest ?? false;
  /* The console is tenant-wide, so the entry point is offered only to the roles
     that can use it. Read from AuthContext rather than useAuth() because the
     sidebar also renders in trees without the provider. */
  const role = auth?.user?.role;
  const isAdmin = role === "ADMIN" || role === "OWNER";
  const isOwner = role === "OWNER";
  const { t } = useLocalization();
  const { isMobile } = useSidebar();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  const showBlobInSidebar = theme.components.showBlobInSidebar;
  const { settings: blobSettings } = useGlobeSettingsBridge();

  const [items, setItems] = useState<NavItem[]>([]);

  useEffect(() => {
    const _items: NavItem[] = [
      {
        title: t("nav.chat"),
        mode: ["chat"],
        icon: <MdChatBubbleOutline />,
        onClick: () => {
          changePage("chat", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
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
      {
        title: t("nav.settings"),
        // "theme" is a sub-page of Settings: without it the parent item loses its
        // active state as soon as the theme editor is open.
        mode: ["settings", "elysia", "theme"],
        icon: <MdOutlineSettingsInputComponent />,
        onClick: () => {
          changePage("settings", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
        },
      },
      {
        title: t("nav.evaluation"),
        mode: ["eval", "feedback", "display"],
        icon: <AiOutlineExperiment />,
        onClick: () => {
          changePage("eval", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
        },
      },
    ];
    /* The super-admin console, appended rather than slotted in so the four
       everyday rows keep their order (and the Enviria variant's ⌘1–⌘4 hints).
       It is the only route into the User/Admin/Owner page: nothing else links
       there, which is why that page had been unreachable. */
    if (isAdmin) {
      _items.push({
        title: isOwner ? t("settings.ownerSettings") : t("settings.adminSettings"),
        mode: ["admin"],
        icon: <MdAdminPanelSettings />,
        onClick: () => {
          changePage("admin", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
        },
      });
    }
    setItems(_items);
    /* changePage/updateUnsavedChanges are re-created every render, so they stay
       out of the deps; t is not stable and must be in them, or the rows keep
       the previous language after a switch. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collections, unsavedChanges, isAdmin, isOwner, t]);

  const openNewTab = (url: string) => {
    window.open(url, "_blank");
  };

  const sidebarVariant =
    theme.layout.sidebarVariant === "default"
      ? "sidebar"
      : (theme.layout.sidebarVariant as "floating" | "inset");
  const isEnviria = theme.layout.layoutPreset === "enviria";

  // ── Enviria layout variant ──────────────────────────────────────────────────
  if (isEnviria) {
    const { primary: primaryItems, secondary: secondaryItems } = splitEnviriaColumns(items);

    // Map items to lucide-react icons for enviria visual consistency
    const enviriaIconMap: Record<string, React.ReactNode> = {
      chat: <MessageSquareText className="h-[15px] w-[15px]" strokeWidth={1.6} />,
      data: <Database className="h-[15px] w-[15px]" strokeWidth={1.6} />,
      settings: <SlidersHorizontal className="h-[15px] w-[15px]" strokeWidth={1.6} />,
      eval: <FlaskConical className="h-[15px] w-[15px]" strokeWidth={1.6} />,
    };

    const getEnviriaIcon = (item: (typeof items)[number]) => {
      // A mode with no key of its own simply misses the map layer.
      return enviriaIconMap[enviriaIconKeyFor(item)] || item.icon;
    };

    const renderEnviriaItem = (item: (typeof items)[number], idx: number) => {
      const active = item.mode.includes(currentPage);
      const kbd = String(idx + 1);
      return (
        <SidebarMenuItem key={item.title}>
          <button
            type="button"
            onClick={item.onClick}
            aria-current={active ? "page" : undefined}
            className={`group/nav relative flex w-full items-center gap-3 rounded-lg px-2 py-[7px] text-[13px] tracking-tight outline-none transition-all duration-200
              ${
                active
                  ? "bg-foreground_alt/70 text-primary"
                  : "text-secondary hover:bg-foreground_alt/40 hover:text-primary"
              }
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
                active ? "text-accent" : "text-secondary group-hover/nav:text-primary"
              }`}
              style={{
                background: active ? "hsl(var(--accent) / 0.12)" : "transparent",
                boxShadow: active ? "inset 0 0 0 1px hsl(var(--accent) / 0.3)" : undefined,
              }}
            >
              {item.loading ? (
                <Loader2 className="h-[14px] w-[14px] animate-spin text-accent" strokeWidth={1.8} />
              ) : item.warning ? (
                <AlertTriangle className="h-[14px] w-[14px] text-warning" strokeWidth={1.8} />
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
            {/* Wordmark + inference-mode toggle.
                The toggle rides in this row instead of standing on one of its
                own: a bare 56px icon pair under the brand read as a stray
                control, and the version number it used to sit beside is already
                reported by the shell's bottom-right status line. */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <div className="relative grid h-8 w-8 place-items-center">
                  <div
                    aria-hidden
                    className="absolute inset-0 rounded-[9px] opacity-80"
                    style={{ background: "var(--grad-enviria)" }}
                  />
                  <div className="absolute inset-[2px] rounded-[7px] bg-background_alt/90" />
                  {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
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
              {!isGuest && <ModeToggle />}
            </div>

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
              <SidebarMenu className="gap-0.5">{primaryItems.map(renderEnviriaItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <div className="mx-3 my-1 h-px bg-border/40" />

          <SidebarGroup className="px-1 py-2">
            <p className="eyebrow px-2 pb-2">{t("nav.tools") || "Strumenti"}</p>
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
          {(currentPage === "settings" || currentPage === "elysia" || currentPage === "theme") && (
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
            {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={wl.logoUrl || `${public_path}logo.svg`}
              alt={resolveBrandName(wl)}
              className="w-5 h-5 stext-primary"
            />
            <p className="text-sm font-bold text-primary">{resolveBrandName(wl)}</p>
          </div>
          <div className="flex items-center justify-center gap-1 ml-3">
            {!isGuest && <ModeToggle />}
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
                        <FaCircle scale={0.2} className="text-lg pulsing_color" />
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
        {(currentPage === "eval" || currentPage === "feedback" || currentPage === "display") && (
          <EvalSubMenu />
        )}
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
                  src={wl.poweredByLogoUrl || wl.logoUrl || `${public_path}logo.svg`}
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
