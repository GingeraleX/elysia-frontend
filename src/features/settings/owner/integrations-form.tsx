"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useLocalization } from "@/contexts/localization-context";
import type { AdminUser } from "@/lib/api/admin-users";
import { createConnection, type ErpDraft, type ErpIssue } from "./erp-form";
import { ErpConnectionFields, ERP_SELECT_CLASS } from "./erp-connection-fields";

export interface IntegrationsFormProps {
  draft: ErpDraft;
  onChange: (draft: ErpDraft) => void;
  users: AdminUser[];
  canAssignUsers: boolean;
  isBusy: boolean;
  isSaving: boolean;
  issues: ErpIssue[];
  testCredentials: Record<string, string>;
  onTestCredential: (connectionId: string, credentialId: string) => void;
  onTest: (connectionId: string, credentialId: string) => void;
  onSave: () => void;
}

export function IntegrationsForm({
  draft,
  onChange,
  users,
  canAssignUsers,
  isBusy,
  isSaving,
  issues,
  testCredentials,
  onTestCredential,
  onTest,
  onSave,
}: IntegrationsFormProps) {
  const { t } = useLocalization();
  return (
    <form
      noValidate
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isBusy) onSave();
      }}
    >
      <fieldset disabled={isBusy} className="flex min-w-0 flex-col gap-4">
        {issues.length > 0 && (
          <Notice tone="error">
            <ul className="list-inside list-disc">
              {issues.map((issue, index) => (
                <li key={`${issue.key}-${index}`}>
                  {issue.connectionId &&
                    `${draft.connections.find((connection) => connection.id === issue.connectionId)?.name || t("settings.erp.newConnection")}: `}
                  {t(`settings.erp.${issue.key}`)}
                </li>
              ))}
            </ul>
          </Notice>
        )}
        <Field>
          <FieldLabel htmlFor="erp-default">{t("settings.erp.defaultConnection")}</FieldLabel>
          <select
            id="erp-default"
            className={ERP_SELECT_CLASS}
            value={draft.defaultConnectionId}
            onChange={(e) => onChange({ ...draft, defaultConnectionId: e.target.value })}
          >
            <option value="">{t("settings.erp.noDefault")}</option>
            {draft.connections.map((connection) => (
              <option key={connection.id} value={connection.id}>
                {connection.name || t("settings.erp.newConnection")}
              </option>
            ))}
          </select>
        </Field>
        {!draft.connections.length && <Notice>{t("settings.erp.empty")}</Notice>}
        {draft.connections.map((connection) => {
          const chosenId = testCredentials[connection.id] ?? "";
          const credentialId = connection.credentials.some(
            (credential) => credential.id === chosenId,
          )
            ? chosenId
            : "";
          return (
            <ErpConnectionFields
              key={connection.id}
              connection={connection}
              users={users}
              canAssignUsers={canAssignUsers}
              credentialId={credentialId}
              onCredentialId={(id) => onTestCredential(connection.id, id)}
              onChange={(updated) =>
                onChange({
                  ...draft,
                  connections: draft.connections.map((entry) =>
                    entry.id === updated.id ? updated : entry,
                  ),
                })
              }
              onRemove={() =>
                onChange({
                  connections: draft.connections.filter((entry) => entry.id !== connection.id),
                  defaultConnectionId:
                    draft.defaultConnectionId === connection.id ? "" : draft.defaultConnectionId,
                })
              }
              onTest={() => onTest(connection.id, credentialId)}
            />
          );
        })}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={draft.connections.length >= 20}
            onClick={() =>
              onChange({ ...draft, connections: [...draft.connections, createConnection()] })
            }
          >
            {t("settings.erp.addConnection")}
          </Button>
          <Button type="submit">{t(isSaving ? "general.saving" : "general.save")}</Button>
        </div>
      </fieldset>
    </form>
  );
}
