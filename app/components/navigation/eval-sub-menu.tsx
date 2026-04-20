"use client";

import React, { useContext, useState } from "react";
import { useEffect } from "react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroupLabel,
  useSidebar,
} from "../../../components/ui/sidebar";

import { MdOutlineSpaceDashboard } from "react-icons/md";
import { MdOutlineFeedback } from "react-icons/md";

import { EvaluationContext } from "../contexts/evaluation-context";

import { RouterContext } from "../contexts/router-context";
import { useSearchParams } from "next/navigation";
import { useLocalization } from "~/components/contexts/localization-context";

const EvalSubMenu: React.FC = () => {
  const searchParams = useSearchParams();
  const [currentDisplay, setCurrentDisplay] = useState<string | null>(null);
  const { changeEvalPage } = useContext(EvaluationContext);
  const { changePage, currentPage } = useContext(RouterContext);
  const { t } = useLocalization();
  const { isMobile, setOpenMobile } = useSidebar();
  const closeIfMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const toDashboard = () => {
    changePage("eval", {}, true);
    closeIfMobile();
  };
  const toDisplay = (display: string) => {
    changeEvalPage(null);
    changePage("display", { type: display }, true);
    closeIfMobile();
  };

  // Every sample DisplayPage knows how to render. Keep the two lists in step:
  // a type missing here is a display nobody can look at, and a type missing
  // there is a dead menu entry.
  const displays = [
    { name: "Text Response", path: "text_response" },
    { name: "Initial Response", path: "initial_response" },
    { name: "Table", path: "table" },
    { name: "Tickets", path: "tickets" },
    { name: "Products", path: "product" },
    { name: "Document", path: "document" },
    { name: "Thread", path: "thread" },
    { name: "Single Message", path: "singleMessage" },
    { name: "Aggregation", path: "aggregation" },
    { name: "Chart", path: "chart" },
    { name: "Bar Chart", path: "bar_chart" },
    { name: "Histogram Chart", path: "histogram_chart" },
    { name: "Scatter / Line Chart", path: "scatter_or_line_chart" },
  ];

  useEffect(() => {
    const displayParam = searchParams.get("type");
    if (displayParam) {
      setCurrentDisplay(displayParam);
    }
  }, [searchParams]);

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>
          <p>{t("nav.evaluation")}</p>
        </SidebarGroupLabel>
        <SidebarMenuItem className="list-none" key={"dashboard"}>
          <SidebarMenuButton
            variant={currentPage === "eval" ? "active" : "default"}
            onClick={toDashboard}
          >
            <MdOutlineSpaceDashboard />
            <p>{t("evaluation.dashboard")}</p>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem className="list-none" key={"Feedback Button"}>
          <SidebarMenuButton
            variant={currentPage === "feedback" ? "active" : "default"}
            onClick={() => {
              changePage("feedback", {}, true);
              closeIfMobile();
            }}
          >
            <MdOutlineFeedback />
            <p>{t("evaluation.feedback")}</p>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarGroup>
      {process.env.NODE_ENV === "development" && (
        <SidebarGroup>
          <SidebarGroupLabel>
            <p>{t("evaluation.displays")}</p>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            {displays.map((display) => (
              <SidebarMenuItem className="list-none" key={display.path}>
                <SidebarMenuButton
                  variant={currentDisplay === display.path ? "active" : "default"}
                  className="text-secondary text-sm"
                  onClick={() => toDisplay(display.path)}
                >
                  {display.name}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarGroupContent>
        </SidebarGroup>
      )}
    </>
  );
};

export default EvalSubMenu;
