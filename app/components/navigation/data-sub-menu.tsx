"use client";

import React, { useContext } from "react";
import { TbPackageImport } from "react-icons/tb";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroupLabel,
  useSidebar,
} from "../../../components/ui/sidebar";

import { MdOutlineSpaceDashboard } from "react-icons/md";

import { RouterContext } from "../contexts/router-context";
import { useLocalization } from "~/components/contexts/localization-context";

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
        <SidebarMenuItem className="list-none" key={"dashboard"}>
          <SidebarMenuButton
            variant={currentPage === "data" ? "active" : "default"}
            onClick={toDashboard}
          >
            <MdOutlineSpaceDashboard />
            <p>{t("data.dashboard")}</p>
          </SidebarMenuButton>
          <SidebarMenuButton
            variant={currentPage === "import" ? "active" : "default"}
            onClick={toImport}
          >
            <TbPackageImport />
            <p>{t("data.importData")}</p>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export default DataSubMenu;
