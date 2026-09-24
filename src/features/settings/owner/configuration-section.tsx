/**
 * Configuration section — the owner's stack editor, plus the tenancy picker.
 *
 * With no `?tenant=` the editor mounts against the caller's own session, exactly
 * as before. With one, it mounts inside an isolated `TenantConfigProvider` pinned
 * to that account, so the OWNER edits another tenancy's record without touching
 * their own workspace. The picker sits above the editor and outside the scoped
 * provider, so switching tenants remounts the editor (keyed by target) without
 * remounting the picker.
 *
 * The hub gates this section to OWNER, so the inspector and its account-list
 * fetch are never offered to a role that cannot use them.
 */

"use client";

import { useContext } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import ConfigurationEditor from "@/views/settings-page";
import { RouterContext } from "@/contexts/router-context";
import { TenantConfigProvider } from "@/contexts/session/tenant-config-provider";
import TenantSelector from "@/features/configuration/tenant-selector";
import { adminUsersQuery, tenantIdForUser } from "@/lib/queries/admin-users";

export default function ConfigurationSection() {
  const searchParams = useSearchParams();
  const { changePage } = useContext(RouterContext);
  const target = searchParams.get("tenant") ?? "";

  // The inspector addresses a tenant by its representative account id, but the
  // preset and ERP-user panels need the tenant id itself. Resolve it from the
  // same cached account list the picker reads; null until it lands.
  const accounts = useQuery({ ...adminUsersQuery(), enabled: Boolean(target) });
  const targetTenantId = target ? tenantIdForUser(accounts.data?.users, target) : null;

  const onSelect = (userId: string) => {
    changePage("settings", { section: "configuration", tenant: userId });
  };

  return (
    <div className="flex h-full w-full flex-col gap-3">
      <TenantSelector current={target} onSelect={onSelect} />
      <div className="min-h-0 flex-1">
        {target ? (
          <TenantConfigProvider key={target} targetUserId={target} targetTenantId={targetTenantId}>
            <ConfigurationEditor inspecting />
          </TenantConfigProvider>
        ) : (
          <ConfigurationEditor />
        )}
      </div>
    </div>
  );
}
