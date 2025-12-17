"use client";

import React, { useContext, useEffect, useState } from "react";

import { SocketContext } from "../contexts/SocketContext";

import { MdChatBubbleOutline } from "react-icons/md";
import { GoDatabase } from "react-icons/go";
import { AiOutlineExperiment } from "react-icons/ai";
import { FaCircle, FaSquareXTwitter } from "react-icons/fa6";
import { MdOutlineSettingsInputComponent } from "react-icons/md";
import { IoIosWarning } from "react-icons/io";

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

  return (
    <Sidebar variant={sidebarVariant} className="fade-in">
      <SidebarHeader>
        <div className={`flex items-center gap-2 w-full justify-between p-2`}>
          <div className="flex items-center gap-2">
            <img
              src={wl.logoUrl || `${public_path}logo.svg`}
              alt={wl.brandName || "Elysia"}
              className="w-5 h-5 stext-primary"
            />
            <p className="text-sm font-bold text-primary">{wl.brandName || "Elysia"}</p>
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
