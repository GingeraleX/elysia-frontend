"use client";

import React from "react";
import { RiRobot2Line } from "react-icons/ri";
import { SiDocsify } from "react-icons/si";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
} from "../setting-components";
import SettingTextarea from "../setting-textarea";
import SettingCheckbox from "../setting-checkbox";
import { BackendConfig } from "@/app/types/objects";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { useTheme } from "@/app/components/theme/theme-context";

interface AgentSectionProps {
  currentUserConfig: BackendConfig | null;

  onUpdateFields: (key: string, value: unknown) => void;
  onUpdateSettings?: (
    keyOrUpdates: string | Record<string, unknown>,

    value?: unknown,
  ) => void;
  title?: string; // Optional title override
  showDocumentation?: boolean; // Option to hide documentation button
  showFeedbackSetting?: boolean; // Option to show/hide feedback setting
}

/**
 * Component for configuring AI agent settings
 * Handles agent description, end goal, style, and feedback options
 */
export default function AgentSection({
  currentUserConfig,
  onUpdateFields,
  onUpdateSettings,
  title = "Agent",
  showDocumentation = true,
  showFeedbackSetting = true,
}: AgentSectionProps) {
  const { t } = useLocalization();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  return (
    <SettingCard>
      <SettingHeader
        icon={<RiRobot2Line />}
        className="bg-highlight"
        header={title}
        buttonIcon={showDocumentation ? <SiDocsify /> : undefined}
        buttonText={showDocumentation ? t("general.documentation") : undefined}
        onClick={
          showDocumentation
            ? () => {
                window.open(wl.docsUrl || "https://weaviate.github.io/elysia/", "_blank");
              }
            : undefined
        }
      />
      <SettingGroup>
        <SettingItem>
          <SettingTitle
            title={t("settings.agent.description")}
            description={t("settings.agent.descriptionLabel")}
          />
          <SettingTextarea
            value={currentUserConfig?.agent_description || ""}
            onChange={(value) => {
              onUpdateFields("agent_description", value);
            }}
          />
        </SettingItem>
        <SettingItem>
          <SettingTitle
            title={t("settings.agent.endGoal")}
            description={t("settings.agent.endGoalLabel")}
          />
          <SettingTextarea
            value={currentUserConfig?.end_goal || ""}
            onChange={(value) => {
              onUpdateFields("end_goal", value);
            }}
          />
        </SettingItem>
        <SettingItem>
          <SettingTitle
            title={t("settings.agent.style")}
            description={t("settings.agent.styleLabel")}
          />
          <SettingTextarea
            value={currentUserConfig?.style || ""}
            onChange={(value) => {
              onUpdateFields("style", value);
            }}
          />
        </SettingItem>
        {showFeedbackSetting && (
          <SettingItem>
            <SettingTitle
              title={t("settings.agent.improveOverTime")}
              description={t("settings.agent.improveOverTimeDescription")}
            />
            <SettingCheckbox
              value={currentUserConfig?.settings.USE_FEEDBACK || false}
              onChange={(value) => {
                onUpdateSettings?.("USE_FEEDBACK", value);
              }}
            />
          </SettingItem>
        )}
      </SettingGroup>
    </SettingCard>
  );
}
