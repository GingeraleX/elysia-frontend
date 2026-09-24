/**
 * Access section — which members may read which collections. The priority admin page.
 *
 * A matrix: one row per collection, one column per member of the space, a checkbox
 * at each intersection. A collection with no one selected is open to the whole
 * tenant; the first selection restricts it to exactly the people ticked, and the
 * collection read routes enforce that — a restricted collection vanishes from the
 * Data page and the chat source picker for everyone else. Clearing every tick
 * reopens it.
 *
 * Each row saves on its own: ticking boxes drafts a new allow-list, and the row's
 * Save button writes it. A refusal rolls the row back, so the matrix never shows a
 * grant the backend rejected. The whole list is re-read on demand.
 */

"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import { IoLockClosedOutline, IoRefreshOutline } from "react-icons/io5";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import { ToastContext } from "@/contexts/toast-context";
import { useLocalization } from "@/contexts/localization-context";
import {
  getCollectionAccess,
  getTenantUsers,
  setCollectionAccess,
  type CollectionAccess,
  type TenantUser,
} from "@/lib/api/collection-access";
import MembersPanel from "./members-panel";

/** The same members, regardless of order. */
function sameMembers(a: ReadonlySet<string>, b: readonly string[]): boolean {
  if (a.size !== b.length) return false;
  return b.every((id) => a.has(id));
}

export default function AccessSection() {
  const { t } = useLocalization();
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);

  const [users, setUsers] = useState<TenantUser[]>([]);
  const [collections, setCollections] = useState<CollectionAccess[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Set<string>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [members, access] = await Promise.all([getTenantUsers(), getCollectionAccess()]);
    if (!members.success || !access.success) {
      setError(members.error ?? access.error ?? t("settings.access.saveFailed"));
      setLoading(false);
      return;
    }
    setUsers(members.users);
    setCollections(access.collections);
    setDrafts(
      Object.fromEntries(access.collections.map((c) => [c.name, new Set(c.allowedUserIds)])),
    );
    setLoading(false);
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (name: string, userId: string) => {
    setDrafts((prev) => {
      const next = new Set(prev[name] ?? []);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return { ...prev, [name]: next };
    });
  };

  const save = async (col: CollectionAccess) => {
    const draft = drafts[col.name] ?? new Set<string>();
    setSavingName(col.name);
    const res = await setCollectionAccess(col.name, [...draft]);
    if (res.success) {
      setCollections((prev) =>
        prev.map((c) =>
          c.name === col.name
            ? { ...c, allowedUserIds: res.allowedUserIds, restricted: res.restricted }
            : c,
        ),
      );
      showSuccessToast(t("settings.access.saved", { name: col.display_name }));
    } else {
      // Roll the row back to the server's truth.
      setDrafts((prev) => ({ ...prev, [col.name]: new Set(col.allowedUserIds) }));
      showErrorToast(res.error ?? t("settings.access.saveFailed"));
    }
    setSavingName(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          icon={<IoLockClosedOutline />}
          iconClassName="bg-accent"
          title={t("settings.access.title")}
          action={{
            label: loading ? t("settings.access.loading") : t("settings.access.reload"),
            icon: <IoRefreshOutline />,
            onClick: load,
          }}
        />
        <p className="text-sm text-secondary">{t("settings.access.description")}</p>
        <Notice tone="info">{t("settings.access.hint")}</Notice>
      </Panel>

      <MembersPanel users={users} loading={loading} onChanged={load} />

      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : loading ? (
        <Panel>
          <div className="h-40 w-full animate-pulse rounded-lg bg-foreground/5" />
        </Panel>
      ) : collections.length === 0 ? (
        <EmptyState
          title={t("settings.access.empty")}
          description={t("settings.access.emptyDesc")}
        />
      ) : users.length === 0 ? (
        <Notice tone="warning">{t("settings.access.noMembers")}</Notice>
      ) : (
        <Panel className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="sticky left-0 z-10 bg-background_alt px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-secondary">
                    {t("settings.access.collection")}
                  </th>
                  {users.map((u) => (
                    <th
                      key={u.id}
                      className="min-w-[7rem] px-3 py-3 text-center align-bottom text-xs font-medium text-secondary"
                      title={u.email}
                    >
                      <span className="mx-auto block max-w-[7rem] truncate">{u.email}</span>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-secondary">
                    {t("settings.access.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {collections.map((col) => {
                  const draft = drafts[col.name] ?? new Set<string>();
                  const dirty = !sameMembers(draft, col.allowedUserIds);
                  return (
                    <tr key={col.name} className="border-b border-border/30 last:border-0">
                      <td className="sticky left-0 z-10 bg-background_alt px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="font-medium text-primary">{col.display_name}</span>
                          <span className="flex items-center gap-2 text-xs text-secondary">
                            {t("settings.access.records", { count: col.record_count })}
                            <StatusPill
                              label={
                                col.restricted
                                  ? t("settings.access.restricted")
                                  : t("settings.access.open")
                              }
                              tone={col.restricted ? "accent" : "muted"}
                            />
                          </span>
                        </div>
                      </td>
                      {users.map((u) => (
                        <td key={u.id} className="px-3 py-3 text-center">
                          <Checkbox
                            checked={draft.has(u.id)}
                            onCheckedChange={() => toggle(col.name, u.id)}
                            aria-label={t("settings.access.grantLabel", {
                              name: col.display_name,
                              email: u.email,
                            })}
                            className="data-[state=checked]:bg-accent data-[state=checked]:text-primary"
                          />
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant={dirty ? "accept" : "ghost"}
                          disabled={!dirty || savingName === col.name}
                          onClick={() => save(col)}
                        >
                          {savingName === col.name
                            ? t("settings.saving")
                            : t("settings.access.save")}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
