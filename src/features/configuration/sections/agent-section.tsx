"use client";

import React from "react";
import { SiDocsify } from "react-icons/si";
import { SettingItem, SettingTitle } from "../setting-components";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import SettingTextarea from "../setting-textarea";
import SettingInput from "../setting-input";
import SettingCheckbox from "../setting-checkbox";
import { BackendConfig, FrontendConfig } from "@/domain/objects";
import {
  RAW_AUDIT_TTL_BOUNDS,
  RAW_AUDIT_TTL_DEFAULT_MINUTES,
  TIMEOUT_BOUNDS,
} from "@enviria/contracts";
import { msToSeconds, secondsToMs } from "@/lib/duration";
import { useLocalization } from "@/contexts/localization-context";
import { useTheme } from "@/features/theme/theme-context";
import { CONFIG_SECTION_META } from "../sections-meta";

interface AgentSectionProps {
  currentUserConfig: BackendConfig | null;
  /**
   * The tenant's budgets. Absent in the per-conversation view, which edits a
   * tree and has no frontend config to write.
   */
  currentFrontendConfig?: FrontendConfig | null;

  onUpdateFields: (key: string, value: unknown) => void;
  onUpdateSettings?: (
    keyOrUpdates: string | Record<string, unknown>,

    value?: unknown,
  ) => void;
  onUpdateFrontend?: (key: string, value: unknown) => void;
  title?: string; // Optional title override
  showDocumentation?: boolean; // Option to hide documentation button
  /**
   * Show the tenant-level capability toggles (feedback, raw-turn audit,
   * reflection, the two thinking captures).
   *
   * They belong to the tenant, not to a conversation: the per-conversation
   * config view edits a tree, and a toggle there would write a tenant key into
   * that tree. The cross-session recall sits outside this guard because it is
   * the one capability a conversation may scope for itself.
   */
  showTenantToggles?: boolean;
  /**
   * Whether the open configuration is the tenant's default one.
   *
   * The sidebar's local/cloud switch is a tenant decision, and the backend
   * reads it from the tenant's default configuration — the same row that
   * carries the processing mode. On another configuration the toggle would
   * write a key nothing reads, so it is offered only where it has effect.
   */
  isDefaultConfig?: boolean;
}

/**
 * Component for configuring AI agent settings
 * Handles agent description, end goal, style, and feedback options
 */
export default function AgentSection({
  currentUserConfig,
  currentFrontendConfig,
  onUpdateFields,
  onUpdateSettings,
  onUpdateFrontend,
  title,
  showDocumentation = true,
  showTenantToggles = true,
  isDefaultConfig = true,
}: AgentSectionProps) {
  const { t } = useLocalization();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  return (
    <Panel>
      <PanelHeader
        icon={CONFIG_SECTION_META.agent.icon}
        iconClassName={CONFIG_SECTION_META.agent.iconClassName}
        title={title ?? t(CONFIG_SECTION_META.agent.labelKey)}
        action={
          showDocumentation
            ? {
                icon: <SiDocsify />,
                label: t("general.documentation"),
                onClick: () => {
                  window.open(wl.docsUrl || "https://weaviate.github.io/elysia/", "_blank");
                },
              }
            : undefined
        }
      />
      <PanelBody>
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
        {showTenantToggles && (
          <>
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
            <SettingItem>
              <SettingTitle
                title={t("settings.agent.rawAudit")}
                description={t("settings.agent.rawAuditDescription")}
              />
              <SettingCheckbox
                value={currentUserConfig?.settings.RAW_AUDIT_ENABLED || false}
                onChange={(value) => {
                  onUpdateSettings?.("RAW_AUDIT_ENABLED", value);
                }}
              />
            </SettingItem>
            {currentUserConfig?.settings.RAW_AUDIT_ENABLED && (
              <SettingItem>
                <SettingTitle
                  title={t("settings.agent.rawAuditTtl")}
                  description={t("settings.agent.rawAuditTtlDescription")}
                />
                <SettingInput
                  isProtected={false}
                  value={
                    currentUserConfig?.settings.RAW_AUDIT_TTL_MINUTES ??
                    RAW_AUDIT_TTL_DEFAULT_MINUTES
                  }
                  unit="min"
                  step={1}
                  min={RAW_AUDIT_TTL_BOUNDS.minimum}
                  max={RAW_AUDIT_TTL_BOUNDS.maximum}
                  onChange={(value) => {
                    onUpdateSettings?.("RAW_AUDIT_TTL_MINUTES", value);
                  }}
                />
              </SettingItem>
            )}
            <SettingItem>
              <SettingTitle
                title={t("settings.agent.reflection")}
                description={t("settings.agent.reflectionDescription")}
              />
              <SettingCheckbox
                value={currentUserConfig?.settings.REFLECTION_ENABLED || false}
                onChange={(value) => {
                  onUpdateSettings?.("REFLECTION_ENABLED", value);
                }}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.agent.thinkingCapture")}
                description={t("settings.agent.thinkingCaptureDescription")}
              />
              <SettingCheckbox
                value={currentUserConfig?.settings.COMPLEX_USE_REASONING || false}
                onChange={(value) => {
                  onUpdateSettings?.("COMPLEX_USE_REASONING", value);
                }}
              />
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={t("settings.agent.routerThinkingCapture")}
                description={t("settings.agent.routerThinkingCaptureDescription")}
              />
              <SettingCheckbox
                value={currentUserConfig?.settings.BASE_USE_REASONING || false}
                onChange={(value) => {
                  onUpdateSettings?.("BASE_USE_REASONING", value);
                }}
              />
            </SettingItem>
            {isDefaultConfig && (
              <SettingItem>
                <SettingTitle
                  title={t("settings.agent.showModeSwitch")}
                  description={t("settings.agent.showModeSwitchDescription")}
                />
                <SettingCheckbox
                  value={currentUserConfig?.settings.SHOW_MODE_SWITCH ?? true}
                  onChange={(value) => {
                    onUpdateSettings?.("SHOW_MODE_SWITCH", value);
                  }}
                />
              </SettingItem>
            )}
            {onUpdateFrontend && (
              <>
                <SettingItem>
                  <SettingTitle
                    title={t("settings.agent.treeTimeout")}
                    description={t("settings.agent.treeTimeoutDesc")}
                  />
                  <SettingInput
                    isProtected={false}
                    value={msToSeconds(currentFrontendConfig?.tree_timeout ?? 0)}
                    unit="s"
                    step="any"
                    min={msToSeconds(TIMEOUT_BOUNDS.tree_timeout.minimum)}
                    max={msToSeconds(TIMEOUT_BOUNDS.tree_timeout.maximum)}
                    onChange={(value) => {
                      onUpdateFrontend("tree_timeout", secondsToMs(value));
                    }}
                  />
                </SettingItem>
                <SettingItem>
                  <SettingTitle
                    title={t("settings.agent.clientTimeout")}
                    description={t("settings.agent.clientTimeoutDesc")}
                  />
                  <SettingInput
                    isProtected={false}
                    value={msToSeconds(currentFrontendConfig?.client_timeout ?? 0)}
                    unit="s"
                    step="any"
                    min={msToSeconds(TIMEOUT_BOUNDS.client_timeout.minimum)}
                    max={msToSeconds(TIMEOUT_BOUNDS.client_timeout.maximum)}
                    onChange={(value) => {
                      onUpdateFrontend("client_timeout", secondsToMs(value));
                    }}
                  />
                </SettingItem>
              </>
            )}
          </>
        )}
        <SettingItem>
          <SettingTitle
            title={t("settings.agent.crossSessionRecall")}
            description={t("settings.agent.crossSessionRecallDescription")}
          />
          <SettingCheckbox
            value={currentUserConfig?.settings.CROSS_SESSION_RECALL || false}
            onChange={(value) => {
              onUpdateSettings?.("CROSS_SESSION_RECALL", value);
            }}
          />
        </SettingItem>
      </PanelBody>
    </Panel>
  );
}
