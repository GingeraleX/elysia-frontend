"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { defaultErpSettings, type ErpSettings } from "@enviria/contracts";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { CONFIG_SECTION_META } from "@/features/configuration/sections-meta";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { useInspector } from "@/contexts/session/inspector-context";
import { isOwnerRole } from "@/lib/roles";
import {
  erpQuery,
  erpUsersQuery,
  useSaveErp,
  useTestErp,
  type ErpTestResult,
} from "@/lib/queries/erp";
import { parseErpDraft, toErpDraft, type ErpDraft, type ErpIssue } from "./erp-form";
import { IntegrationsForm } from "./integrations-form";

/** Gate before mounting queries as well as at the settings hub boundary. */
export default function IntegrationsSection() {
  const { user } = useAuth();
  const { t } = useLocalization();
  const inspector = useInspector();
  if (!user || !isOwnerRole(user.role))
    return <Notice tone="error">{t("settings.hub.forbidden")}</Notice>;
  // Inspecting: name the target account so the backend resolves its tenant;
  // otherwise the caller's own tenant, exactly as before.
  const targetUserId = inspector?.targetUserId;
  return (
    <OwnerIntegrations
      key={targetUserId ?? user.id}
      ownerId={user.id}
      targetUserId={targetUserId}
      targetTenantId={inspector?.targetTenantId ?? null}
    />
  );
}

function OwnerIntegrations({
  ownerId,
  targetUserId,
  targetTenantId,
}: {
  ownerId: string;
  targetUserId?: string;
  targetTenantId: string | null;
}) {
  const { t } = useLocalization();
  const query = useQuery(erpQuery(ownerId, targetUserId));
  // ERP access is assigned only to the inspected tenant's users. Wait for the
  // tenant id rather than offer the whole deployment's accounts against it.
  const users = useQuery({
    ...erpUsersQuery(ownerId, targetTenantId ?? undefined),
    enabled: !targetUserId || Boolean(targetTenantId),
  });
  return (
    <Panel>
      <PanelHeader
        title={t(CONFIG_SECTION_META.integrations.labelKey)}
        icon={CONFIG_SECTION_META.integrations.icon}
        iconClassName={CONFIG_SECTION_META.integrations.iconClassName}
      />
      <Notice>{t("settings.erp.readOnly")}</Notice>
      <p className="text-sm text-secondary">{t("settings.erp.accessHint")}</p>
      <p className="text-xs text-secondary">{t("settings.erp.testHint")}</p>
      {query.isPending && <p role="status">{t("general.loading")}</p>}
      {query.isError && (
        <Notice tone="error">
          {t(query.error.message)}
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("general.refresh")}
          </Button>
        </Notice>
      )}
      {query.data && (
        <LoadedIntegrations
          ownerId={ownerId}
          targetUserId={targetUserId}
          initial={query.data}
          users={users.data ?? []}
          canAssignUsers={users.isSuccess}
        />
      )}
      {users.isPending && <p role="status">{t("general.loading")}</p>}
      {users.isError && (
        <Notice tone="error">
          {t("settings.erp.usersFailed")}
          <Button variant="outline" onClick={() => void users.refetch()}>
            {t("general.refresh")}
          </Button>
        </Notice>
      )}
    </Panel>
  );
}

function LoadedIntegrations({
  ownerId,
  targetUserId,
  initial,
  users,
  canAssignUsers,
}: {
  ownerId: string;
  targetUserId?: string;
  initial: ErpSettings;
  users: Parameters<typeof IntegrationsForm>[0]["users"];
  canAssignUsers: boolean;
}) {
  const { t } = useLocalization();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(() => toErpDraft(initial));
  const [issues, setIssues] = useState<ErpIssue[]>([]);
  const [error, setError] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [testCredentials, setTestCredentials] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<{
    connectionId: string;
    result: ErpTestResult;
  } | null>(null);
  const save = useSaveErp(ownerId, targetUserId);
  const test = useTestErp(targetUserId);
  const isBusy = save.isPending || test.isPending;

  const change = (next: ErpDraft) => {
    setDraft(next);
    setIssues([]);
    setError("");
    setIsSaved(false);
    setTestResult(null);
  };
  const onSave = async () => {
    if (isBusy) return;
    setError("");
    setIsSaved(false);
    setTestResult(null);
    const parsed = parseErpDraft(draft, saved);
    setIssues(parsed.issues);
    if (!parsed.erp) return;
    try {
      const updated = await save.mutateAsync(parsed.erp);
      setSaved(updated);
      setDraft(toErpDraft(updated));
      setIsSaved(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "settings.erp.requestFailed");
    } finally {
      save.reset();
    }
  };
  const onTest = async (connectionId: string, credentialId: string) => {
    if (isBusy) return;
    setError("");
    setIsSaved(false);
    setTestResult(null);
    const input = draft.connections.find((connection) => connection.id === connectionId);
    if (!input || !input.credentials.some((credential) => credential.id === credentialId)) return;
    // A test validates only this connection, even if another draft is unfinished.
    const parsed = parseErpDraft(
      { ...defaultErpSettings(), connections: [{ ...input, enabled: true }] },
      saved,
    );
    setIssues(parsed.issues);
    const connection = parsed.erp?.connections[0];
    if (!connection) return;
    try {
      const result = await test.mutateAsync({
        connection: { ...connection, enabled: input.enabled },
        credentialId,
      });
      setTestResult({ connectionId, result });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "settings.erp.requestFailed");
    } finally {
      test.reset();
    }
  };
  return (
    <>
      <IntegrationsForm
        draft={draft}
        onChange={change}
        users={users}
        canAssignUsers={canAssignUsers}
        isBusy={isBusy}
        isSaving={save.isPending}
        issues={issues}
        testCredentials={testCredentials}
        onTestCredential={(connectionId, credentialId) => {
          setTestCredentials((previous) => ({ ...previous, [connectionId]: credentialId }));
          setTestResult(null);
        }}
        onTest={(connectionId, credentialId) => void onTest(connectionId, credentialId)}
        onSave={() => void onSave()}
      />
      {isBusy && (
        <p role="status">{t(save.isPending ? "general.saving" : "settings.erp.testing")}</p>
      )}
      {error && <Notice tone="error">{t(error)}</Notice>}
      {isSaved && (
        <Notice tone="success" role="status">
          {t("settings.erp.saved")}
        </Notice>
      )}
      {testResult && (
        <Notice tone={testResult.result.success ? "success" : "error"} role="status">
          <p>
            {
              draft.connections.find((connection) => connection.id === testResult.connectionId)
                ?.name
            }
            :{" "}
            {t(testResult.result.success ? "settings.erp.testSuccess" : "settings.erp.testFailed")}
          </p>
          {testResult.result.error && <p>{testResult.result.error}</p>}
          {testResult.result.userId !== undefined && (
            <p>
              {t("settings.erp.odooUser")}: {testResult.result.userId}
            </p>
          )}
          {testResult.result.companyIds && (
            <p>
              {t("settings.erp.companies")}: {testResult.result.companyIds.join(", ")}
            </p>
          )}
        </Notice>
      )}
    </>
  );
}
