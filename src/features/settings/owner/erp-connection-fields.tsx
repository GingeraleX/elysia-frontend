"use client";

import type { ErpCredential } from "@enviria/contracts";
import { Button } from "@/components/ui/button";
import { Field, FieldHint, FieldLabel, TextField } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useLocalization } from "@/contexts/localization-context";
import type { AdminUser } from "@/lib/api/admin-users";
import { createCredential, type ConnectionDraft } from "./erp-form";

export const ERP_SELECT_CLASS =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent";

interface Props {
  connection: ConnectionDraft;
  users: AdminUser[];
  canAssignUsers: boolean;
  credentialId: string;
  onCredentialId: (id: string) => void;
  onChange: (connection: ConnectionDraft) => void;
  onRemove: () => void;
  onTest: () => void;
}

/** Controlled fields: identity is generated on Add, never while rendering or saving. */
export function ErpConnectionFields({
  connection,
  users,
  canAssignUsers,
  credentialId,
  onCredentialId,
  onChange,
  onRemove,
  onTest,
}: Props) {
  const { t } = useLocalization();
  const id = `erp-${connection.id}`;
  const changeCredential = (updated: ErpCredential) =>
    onChange({
      ...connection,
      credentials: connection.credentials.map((credential) =>
        credential.id === updated.id ? updated : credential,
      ),
    });
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-lg border border-border p-4">
      <legend className="px-2 text-sm font-semibold">
        {connection.name || t("settings.erp.newConnection")}
      </legend>
      <p className="break-all text-xs text-secondary">ID: {connection.id}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id={`${id}-name`}
          label={t("settings.erp.name")}
          value={connection.name}
          maxLength={120}
          onChange={(e) => onChange({ ...connection, name: e.target.value })}
        />
        <TextField
          id={`${id}-provider`}
          label={t("settings.erp.provider")}
          value="Odoo 19 JSON-2"
          readOnly
        />
        <TextField
          id={`${id}-endpoint`}
          label={t("settings.erp.endpoint")}
          value={connection.endpoint}
          maxLength={2048}
          placeholder="https://odoo.example.com"
          onChange={(e) => onChange({ ...connection, endpoint: e.target.value })}
        />
        <TextField
          id={`${id}-database`}
          label={t("settings.erp.database")}
          value={connection.database}
          maxLength={120}
          onChange={(e) => onChange({ ...connection, database: e.target.value })}
        />
        <TextField
          id={`${id}-host`}
          label={t("settings.erp.host")}
          hint={t("settings.erp.hostHint")}
          value={connection.host}
          maxLength={253}
          onChange={(e) => onChange({ ...connection, host: e.target.value })}
        />
        <TextField
          id={`${id}-companies`}
          label={t("settings.erp.companies")}
          hint={t("settings.erp.companiesHint")}
          value={connection.companyIds}
          onChange={(e) => onChange({ ...connection, companyIds: e.target.value })}
        />
        <TextField
          id={`${id}-limit`}
          label={t("settings.erp.limit")}
          type="number"
          min={1}
          max={100}
          step={1}
          value={connection.limit}
          onChange={(e) => onChange({ ...connection, limit: e.target.value })}
        />
        <Field>
          <FieldLabel htmlFor={`${id}-enabled`}>{t("settings.erp.enabled")}</FieldLabel>
          <Input
            id={`${id}-enabled`}
            type="checkbox"
            className="h-5 w-5"
            checked={connection.enabled}
            onChange={(e) => onChange({ ...connection, enabled: e.target.checked })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-allowWrites`}>{t("settings.erp.allowWrites")}</FieldLabel>
          <Input
            id={`${id}-allowWrites`}
            type="checkbox"
            className="h-5 w-5"
            checked={connection.allowWrites ?? false}
            onChange={(e) => onChange({ ...connection, allowWrites: e.target.checked })}
          />
          <FieldHint>{t("settings.erp.allowWritesHint")}</FieldHint>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-models`}>{t("settings.erp.models")}</FieldLabel>
        <textarea
          id={`${id}-models`}
          rows={3}
          className={ERP_SELECT_CLASS}
          value={connection.models}
          onChange={(e) => onChange({ ...connection, models: e.target.value })}
        />
        <FieldHint>{t("settings.erp.modelsHint")}</FieldHint>
      </Field>
      <h3 className="text-sm font-semibold">{t("settings.erp.credentials")}</h3>
      {connection.credentials.map((credential) => (
        <fieldset
          key={credential.id}
          className="flex min-w-0 flex-col gap-3 rounded-md border border-border/60 p-3"
        >
          <legend className="px-1 text-xs">
            {credential.name || t("settings.erp.newCredential")}
          </legend>
          <TextField
            id={`${id}-${credential.id}-name`}
            label={t("settings.erp.credentialName")}
            value={credential.name}
            maxLength={120}
            onChange={(e) => changeCredential({ ...credential, name: e.target.value })}
          />
          <TextField
            id={`${id}-${credential.id}-key`}
            label={t("settings.erp.apiKey")}
            hint={t("settings.erp.keyHint")}
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={credential.apiKey}
            maxLength={512}
            onChange={(e) => changeCredential({ ...credential, apiKey: e.target.value })}
          />
          <Field>
            <FieldLabel htmlFor={`${id}-${credential.id}-users`}>
              {t("settings.erp.users")}
            </FieldLabel>
            <select
              id={`${id}-${credential.id}-users`}
              className={ERP_SELECT_CLASS}
              multiple
              size={4}
              disabled={!canAssignUsers}
              value={credential.userIds}
              onChange={(e) =>
                changeCredential({
                  ...credential,
                  userIds: Array.from(e.target.selectedOptions, (option) => option.value),
                })
              }
            >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name ? `${user.name} — ` : ""}
                  {user.email} ({user.id})
                </option>
              ))}
              {credential.userIds
                .filter((userId) => !users.some((user) => user.id === userId))
                .map((userId) => (
                  <option key={userId} value={userId}>
                    {userId}
                  </option>
                ))}
            </select>
            <FieldHint>{t("settings.erp.usersHint")}</FieldHint>
          </Field>
          <Button
            type="button"
            variant="ghost"
            onClick={() =>
              onChange({
                ...connection,
                credentials: connection.credentials.filter((entry) => entry.id !== credential.id),
              })
            }
          >
            {t("settings.erp.removeCredential")}
          </Button>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={connection.credentials.length >= 100}
        onClick={() =>
          onChange({ ...connection, credentials: [...connection.credentials, createCredential()] })
        }
      >
        {t("settings.erp.addCredential")}
      </Button>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field className="flex-1">
          <FieldLabel htmlFor={`${id}-test-credential`}>
            {t("settings.erp.testCredential")}
          </FieldLabel>
          <select
            id={`${id}-test-credential`}
            className={ERP_SELECT_CLASS}
            value={credentialId}
            onChange={(e) => onCredentialId(e.target.value)}
          >
            <option value="">{t("settings.erp.chooseCredential")}</option>
            {connection.credentials.map((credential) => (
              <option key={credential.id} value={credential.id}>
                {credential.name || t("settings.erp.newCredential")}
              </option>
            ))}
          </select>
        </Field>
        <Button type="button" variant="outline" disabled={!credentialId} onClick={onTest}>
          {t("settings.erp.test")}
        </Button>
        <Button type="button" variant="ghost" onClick={onRemove}>
          {t("settings.erp.removeConnection")}
        </Button>
      </div>
    </fieldset>
  );
}
