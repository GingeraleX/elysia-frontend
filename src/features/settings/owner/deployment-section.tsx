"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SettingItem,
  SettingSwitch,
  SettingTitle,
} from "@/features/configuration/setting-components";
import { CONFIG_SECTION_META } from "@/features/configuration/sections-meta";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { useInspector } from "@/contexts/session/inspector-context";
import { LOG_LEVEL_VALUES, type DeploymentSettings, type LogLevel } from "@/domain/settings";
import { isOwnerRole } from "@/lib/roles";
import { oneOf } from "@/lib/queries/narrow";
import { deploymentSettingsQuery, useUpdateDeploymentSettings } from "@/lib/queries/settings";

/** Gate before mounting the query as well as at the settings hub boundary. */
export default function DeploymentSection() {
  const { user } = useAuth();
  const { t } = useLocalization();
  const inspector = useInspector();
  if (!user || !isOwnerRole(user.role))
    return <Notice tone="error">{t("settings.hub.forbidden")}</Notice>;
  const targetUserId = inspector?.targetUserId;
  return (
    <OwnerDeployment key={targetUserId ?? user.id} ownerId={user.id} targetUserId={targetUserId} />
  );
}

function OwnerDeployment({ ownerId, targetUserId }: { ownerId: string; targetUserId?: string }) {
  const { t } = useLocalization();
  const query = useQuery(deploymentSettingsQuery(ownerId, targetUserId));
  // No target edits the deployment default every tenant inherits; a target edits
  // that tenant's own policy. The pill and the description say which one this is,
  // so inspecting a company never reads as editing the whole installation.
  const scopeKey = targetUserId
    ? "settings.owner.deployment.tenantScope"
    : "settings.owner.deployment.scope";
  const descriptionKey = targetUserId
    ? "settings.owner.deployment.tenantDescription"
    : "settings.owner.deployment.description";
  return (
    <Panel>
      <PanelHeader
        title={t(CONFIG_SECTION_META.deployment.labelKey)}
        icon={CONFIG_SECTION_META.deployment.icon}
        iconClassName={CONFIG_SECTION_META.deployment.iconClassName}
      >
        <StatusPill tone="accent" label={t(scopeKey)} />
      </PanelHeader>
      <PanelBody>
        <p className="text-sm text-secondary">{t(descriptionKey)}</p>
        {query.isPending && <p role="status">{t("general.loading")}</p>}
        {query.isError && (
          <Notice tone="error">
            {t("settings.owner.deployment.requestFailed")}
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("general.refresh")}
            </Button>
          </Notice>
        )}
        {query.data && (
          <LoadedDeployment ownerId={ownerId} targetUserId={targetUserId} initial={query.data} />
        )}
      </PanelBody>
    </Panel>
  );
}

function LoadedDeployment({
  ownerId,
  targetUserId,
  initial,
}: {
  ownerId: string;
  targetUserId?: string;
  initial: DeploymentSettings;
}) {
  const { t } = useLocalization();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const save = useUpdateDeploymentSettings(ownerId, targetUserId);

  const levelLabel: Record<LogLevel, string> = {
    debug: t("settings.owner.deployment.levelDebug"),
    info: t("settings.owner.deployment.levelInfo"),
    warn: t("settings.owner.deployment.levelWarn"),
    error: t("settings.owner.deployment.levelError"),
  };

  const change = (next: Partial<DeploymentSettings>) => {
    setDraft((current) => ({ ...current, ...next }));
    setError(false);
    setIsSaved(false);
  };

  const onSave = async () => {
    if (save.isPending) return;
    setError(false);
    setIsSaved(false);
    try {
      const updated = await save.mutateAsync({
        loggingLevel: draft.loggingLevel,
        enableDetailedLogging: draft.enableDetailedLogging,
      });
      setSaved(updated);
      setDraft(updated);
      setIsSaved(true);
    } catch {
      setError(true);
    }
  };

  const isDirty =
    draft.loggingLevel !== saved.loggingLevel ||
    draft.enableDetailedLogging !== saved.enableDetailedLogging;

  return (
    <>
      <SettingItem>
        <SettingTitle
          title={t("settings.owner.deployment.loggingLevel")}
          description={t("settings.owner.deployment.loggingLevelDesc")}
        />
        <div className="flex flex-1 items-center justify-start">
          <Select
            value={draft.loggingLevel}
            onValueChange={(value) =>
              change({ loggingLevel: oneOf(value, LOG_LEVEL_VALUES, draft.loggingLevel) })
            }
          >
            <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:border-highlight focus:ring-0 transition-colors">
              {/* Named explicitly: Radix resolves the selected item's text on the
                  client, so a bare SelectValue renders an empty trigger until
                  hydration — the owner would see a blank level for a frame. */}
              <SelectValue>{levelLabel[draft.loggingLevel]}</SelectValue>
            </SelectTrigger>
            <SelectContent className="bg-background border-foreground">
              {LOG_LEVEL_VALUES.map((value) => (
                <SelectItem
                  key={value}
                  value={value}
                  className="text-primary hover:bg-accent focus:bg-accent cursor-pointer"
                >
                  {levelLabel[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingItem>
      <SettingItem>
        <SettingTitle
          title={t("settings.owner.deployment.detailed")}
          description={t("settings.owner.deployment.detailedDesc")}
        />
        <SettingSwitch
          checked={draft.enableDetailedLogging}
          onChange={(checked) => change({ enableDetailedLogging: checked })}
        />
      </SettingItem>
      <SettingItem>
        <SettingTitle
          title={t("settings.owner.deployment.build")}
          description={t("settings.owner.deployment.buildDesc")}
        />
        <p className="text-sm text-secondary">
          {saved.systemVersion} · {saved.environment}
        </p>
      </SettingItem>
      <div className="flex items-center gap-3">
        <Button onClick={() => void onSave()} disabled={save.isPending || !isDirty}>
          {t("general.save")}
        </Button>
        {save.isPending && <p role="status">{t("general.saving")}</p>}
      </div>
      {error && <Notice tone="error">{t("settings.owner.deployment.requestFailed")}</Notice>}
      {isSaved && (
        <Notice tone="success" role="status">
          {t("settings.owner.deployment.saved")}
        </Notice>
      )}
    </>
  );
}
