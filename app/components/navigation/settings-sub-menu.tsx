"use client";

import React, { useContext } from "react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "../../../components/ui/sidebar";

import { IoSettingsOutline, IoColorPaletteOutline } from "react-icons/io5";

import { RouterContext } from "../contexts/router-context";
import { SessionContext } from "../contexts/session-context";
import { useLocalization } from "~/components/contexts/localization-context";

const SettingsSubMenu: React.FC = () => {
  const { changePage, currentPage } = useContext(RouterContext);
  const { unsavedChanges, updateUnsavedChanges } = useContext(SessionContext);
  const { t } = useLocalization();
  const { isMobile, setOpenMobile } = useSidebar();
  const closeIfMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        <p>{t("nav.settings")}</p>
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenuItem className="list-none" key={"settings"}>
          <SidebarMenuButton
            variant={currentPage === "settings" ? "active" : "default"}
            onClick={() => {
              changePage("settings", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
              closeIfMobile();
            }}
          >
            <IoSettingsOutline />
            <p>{t("settings.configuration")}</p>
          </SidebarMenuButton>
          <SidebarMenuButton
            variant={currentPage === "theme" ? "active" : "default"}
            onClick={() => {
              changePage("theme", {}, true, unsavedChanges, () => updateUnsavedChanges(false));
              closeIfMobile();
            }}
          >
            <IoColorPaletteOutline />
            <p>{t("settings.themeSoon")}</p>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export default SettingsSubMenu;
