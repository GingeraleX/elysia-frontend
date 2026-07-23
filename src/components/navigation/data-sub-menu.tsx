"use client";

import React, { useContext } from "react";
import { TbPackageImport } from "react-icons/tb";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroupLabel,
  useSidebar,
} from "../ui/sidebar";

import { MdOutlineSpaceDashboard } from "react-icons/md";

import { RouterContext } from "../../contexts/router-context";
import { useLocalization } from "@/contexts/localization-context";

const DataSubMenu: React.FC = () => {
  const { changePage, currentPage } = useContext(RouterContext);
  const { t } = useLocalization();
  const { isMobile, setOpenMobile } = useSidebar();
  const closeIfMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const toDashboard = () => {
    changePage("data", {}, true);
    closeIfMobile();
  };
  const toImport = () => {
    changePage("import", {}, true);
    closeIfMobile();
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        <p>{t("nav.data")}</p>
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem className="list-none" key={"dashboard"}>
            <SidebarMenuButton
              variant={currentPage === "data" ? "active" : "default"}
              onClick={toDashboard}
            >
              <MdOutlineSpaceDashboard />
              <p>{t("data.dashboard")}</p>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="list-none" key={"import"}>
            <SidebarMenuButton
              variant={currentPage === "import" ? "active" : "default"}
              onClick={toImport}
            >
              <TbPackageImport />
              <p>{t("data.importData")}</p>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export default DataSubMenu;
