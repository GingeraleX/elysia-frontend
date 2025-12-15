"use client";

import React, { useContext } from "react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";

import { GiAbstract053 } from "react-icons/gi";

import { IoSettingsOutline } from "react-icons/io5";

import { RouterContext } from "../contexts/RouterContext";
import { SessionContext } from "../contexts/SessionContext";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";

const SettingsSubMenu: React.FC = () => {
  const { changePage, currentPage } = useContext(RouterContext);
  const { unsavedChanges, updateUnsavedChanges } = useContext(SessionContext);
  const { t } = useLocalization();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        <p>{t("nav.settings")}</p>
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenuItem className="list-none" key={"settings"}>
          <SidebarMenuButton
            variant={currentPage === "settings" ? "active" : "default"}
            onClick={() => changePage("settings", {}, true, unsavedChanges, () => updateUnsavedChanges(false))}
          >
            <IoSettingsOutline />
            <p>{t("settings.configuration")}</p>
          </SidebarMenuButton>
          <SidebarMenuButton
            variant={currentPage === "elysia" ? "active" : "default"}
            onClick={() => changePage("elysia", {}, true, unsavedChanges, () => updateUnsavedChanges(false))}
          >
            <GiAbstract053 />
            <p>{t("settings.blob")}</p>
          </SidebarMenuButton>
          <SidebarMenuButton>
            <IoSettingsOutline />
            <p>{t("settings.themeSoon")}</p>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export default SettingsSubMenu;
