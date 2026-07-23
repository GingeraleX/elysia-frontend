"use client";

import React, { useContext } from "react";
import { useSearchParams } from "next/navigation";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "../ui/sidebar";

import {
  User,
  SlidersHorizontal,
  Palette,
  KeyRound,
  ChartColumn,
  Settings,
  Users,
  Box,
  type LucideIcon,
} from "lucide-react";

import {
  IoPersonOutline,
  IoOptionsOutline,
  IoColorPaletteOutline,
  IoKeyOutline,
  IoStatsChartOutline,
  IoSettingsOutline,
  IoPeopleOutline,
  IoCubeOutline,
} from "react-icons/io5";

import { RouterContext } from "../../contexts/router-context";
import { SessionContext } from "../../contexts/session-context";
import { AuthContext } from "../../contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { useTheme } from "@/features/theme/theme-context";
import EnviriaNavRow from "./enviria-nav-row";
import {
  DEFAULT_SECTION,
  TIER_LABEL_KEY,
  visibleSections,
  type SettingsTier,
} from "@/features/settings/sections";

/** The icon of each subpage, keyed by its registry id. */
const SECTION_ICONS: Record<string, React.ReactNode> = {
  profile: <IoPersonOutline />,
  preferences: <IoOptionsOutline />,
  theme: <IoColorPaletteOutline />,
  access: <IoKeyOutline />,
  evaluation: <IoStatsChartOutline />,
  configuration: <IoSettingsOutline />,
  users: <IoPeopleOutline />,
  models: <IoCubeOutline />,
};

/** The Enviria layout draws its rows with lucide strokes to match the
 * workspace rows above them. */
const ENVIRIA_SECTION_ICONS: Record<string, LucideIcon> = {
  profile: User,
  preferences: SlidersHorizontal,
  theme: Palette,
  access: KeyRound,
  evaluation: ChartColumn,
  configuration: Settings,
  users: Users,
  models: Box,
};

/** The tiers in reading order: personal first, then the space, then the deployment. */
const TIER_ORDER: SettingsTier[] = ["user", "admin", "owner"];

/**
 * The Settings sub-menu: the subpages the reader's role may open, grouped by tier.
 *
 * Access is additive, so the list is filtered by role rather than branched per
 * page — a USER sees the user tier, an ADMIN also the admin tier, an OWNER all
 * three. Each row addresses the hub with `&section=<id>`; the active row is the
 * one the URL names. The role is read from AuthContext (not useAuth) because the
 * sidebar also renders in trees without the provider.
 */
const SettingsSubMenu: React.FC = () => {
  const { changePage, currentPage } = useContext(RouterContext);
  const { unsavedChanges, updateUnsavedChanges } = useContext(SessionContext);
  const auth = useContext(AuthContext);
  const role = auth?.user?.role;
  const { t } = useLocalization();
  const { theme } = useTheme();
  const isEnviria = theme.layout.layoutPreset === "enviria";
  const { isMobile, setOpenMobile } = useSidebar();
  const searchParams = useSearchParams();
  const activeSection = searchParams.get("section") ?? DEFAULT_SECTION;

  const closeIfMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const sections = visibleSections(role);
  const go = (id: string) => {
    changePage("settings", { section: id }, true, unsavedChanges, () =>
      updateUnsavedChanges(false),
    );
    closeIfMobile();
  };

  if (isEnviria) {
    const tiers = TIER_ORDER.map((tier) => ({
      tier,
      tierSections: sections.filter((s) => s.tier === tier),
    })).filter((entry) => entry.tierSections.length > 0);
    return (
      <>
        {tiers.map(({ tier, tierSections }, idx) => (
          <React.Fragment key={tier}>
            {idx > 0 && <div className="mx-3 my-1 h-px bg-border/40" />}
            <SidebarGroup className="px-1 py-2">
              <p className="eyebrow px-2 pb-2">{t(TIER_LABEL_KEY[tier])}</p>
              <SidebarGroupContent>
                <SidebarMenu>
                  {tierSections.map((s) => {
                    const Icon = ENVIRIA_SECTION_ICONS[s.id];
                    return (
                      <SidebarMenuItem className="list-none" key={s.id}>
                        <EnviriaNavRow
                          title={t(s.labelKey)}
                          icon={
                            Icon ? (
                              <Icon className="h-[14px] w-[14px]" strokeWidth={1.6} />
                            ) : (
                              SECTION_ICONS[s.id]
                            )
                          }
                          active={currentPage === "settings" && activeSection === s.id}
                          onClick={() => go(s.id)}
                        />
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </React.Fragment>
        ))}
      </>
    );
  }

  return (
    <>
      {TIER_ORDER.map((tier) => {
        const tierSections = sections.filter((s) => s.tier === tier);
        if (tierSections.length === 0) return null;
        return (
          <SidebarGroup key={tier}>
            <SidebarGroupLabel>
              <p>{t(TIER_LABEL_KEY[tier])}</p>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {tierSections.map((s) => (
                  <SidebarMenuItem className="list-none" key={s.id}>
                    <SidebarMenuButton
                      variant={
                        currentPage === "settings" && activeSection === s.id ? "active" : "default"
                      }
                      onClick={() => go(s.id)}
                    >
                      {SECTION_ICONS[s.id]}
                      <p>{t(s.labelKey)}</p>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        );
      })}
    </>
  );
};

export default SettingsSubMenu;
