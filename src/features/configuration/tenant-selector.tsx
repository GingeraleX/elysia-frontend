"use client";

/**
 * The tenancy picker at the top of Configuration.
 *
 * "My configuration" (the empty value) is the caller's own session and the
 * default; every other option is a tenancy the OWNER may inspect, addressed by
 * its representative account's id. Selecting one writes `?tenant=` through the
 * router, which is what mounts the isolated inspector below. The list comes
 * from the same OWNER-only account endpoint Users & Roles reads, grouped by
 * `tenantOptions`, so a tenancy is named by its admin here exactly as it is
 * there.
 */
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { adminUsersQuery } from "@/lib/queries/admin-users";
import SettingCombobox, { type ComboboxOption } from "./setting-combobox";
import { tenantOptions } from "./tenant-options";

export default function TenantSelector({
  current,
  onSelect,
}: {
  current: string;
  onSelect: (userId: string) => void;
}) {
  const { t } = useLocalization();
  const { user } = useAuth();
  // Shared with the inspector's tenant resolution: one cached account list, not
  // a second fetch of the whole deployment.
  const accounts = useQuery(adminUsersQuery());
  const tenants: ComboboxOption[] = accounts.data?.success
    ? tenantOptions(accounts.data.users, user?.tenantId).map((o) => ({
        value: o.value,
        label: o.label,
      }))
    : [];

  const values: ComboboxOption[] = [
    { value: "", label: t("settings.inspector.myConfiguration") },
    ...tenants,
  ];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm font-medium text-secondary">{t("settings.inspector.label")}</span>
      <div className="w-full max-w-xs">
        <SettingCombobox
          value={current}
          values={values}
          onChange={onSelect}
          allowCustom={false}
          placeholder={t("settings.inspector.placeholder")}
          searchPlaceholder={t("settings.inspector.search")}
          emptyText={t("settings.inspector.empty")}
        />
      </div>
    </div>
  );
}
