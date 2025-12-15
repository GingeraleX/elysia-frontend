"use client";

import React, { useContext } from "react";
import { TbPackageImport } from "react-icons/tb";
import { LuFolder } from "react-icons/lu";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroupLabel,
} from "@/components/ui/sidebar";

import { MdOutlineSpaceDashboard } from "react-icons/md";

import { RouterContext } from "../contexts/RouterContext";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";

const DataSubMenu: React.FC = () => {
  const { changePage, currentPage } = useContext(RouterContext);
  const { t } = useLocalization();

  const toDashboard = () => {
    changePage("data", {}, true);
  };

  const toImport = () => {
    changePage("import", {}, true);
  };

  const toFiles = () => {
    changePage("files", {}, true);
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
          <SidebarMenuButton
            variant={currentPage === "files" ? "active" : "default"}
            onClick={toFiles}
          >
            <LuFolder />
            <p>{t("data.files")}</p>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export default DataSubMenu;
