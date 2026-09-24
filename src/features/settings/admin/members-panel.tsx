/**
 * Members & invites — the top of the Access panel.
 *
 * One quiet panel with the two things a tenant admin does to their member
 * list: mint an open invite link (anyone holding it registers into this
 * tenant, PENDING until approved here), and manage the members themselves
 * behind the application's animated expansion — approve, reject, remove —
 * without pushing the collection matrix down the page.
 *
 * Controls appear only on simple USER rows: a peer admin, the allowlist and
 * the signed-in admin's own row are read-only here, exactly as the backend
 * refuses them. Removal asks once, inline, before it fires.
 */

"use client";

import { useCallback, useContext, useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  IoChevronDownOutline,
  IoCloseOutline,
  IoCopyOutline,
  IoPeopleOutline,
  IoPersonAddOutline,
} from "react-icons/io5";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import { ToastContext } from "@/contexts/toast-context";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { legacyCopy } from "@/components/navigation/copy-button";
import { appUrl, documentLocale } from "@/lib/i18n/paths";
import type { TenantUser } from "@/lib/api/collection-access";
import { memberRowState, statusOf } from "./member-row";
import { statusTone } from "../owner/labels";
import {
  createTenantInvite,
  getTenantInvites,
  removeTenantMember,
  revokeTenantInvite,
  updateMemberStatus,
  type CreatedInvite,
  type InviteState,
  type MemberStatus,
  type TenantInvite,
} from "@/lib/api/tenant-members";

const INVITE_STATE_TONE: Record<InviteState, string> = {
  active: "border-accent/40 bg-accent/10 text-accent",
  used: "border-border bg-background_alt text-secondary",
  revoked: "border-error/40 bg-error/10 text-error",
  expired: "border-border bg-background_alt text-secondary",
};

interface MembersPanelProps {
  users: TenantUser[];
  loading: boolean;
  /** Re-read the members and the matrix after a status change or removal. */
  onChanged: () => void;
}

export default function MembersPanel({ users, loading, onChanged }: MembersPanelProps) {
  const { t } = useLocalization();
  const { user: authUser } = useAuth();
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);

  const [invites, setInvites] = useState<TenantInvite[]>([]);
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const contentId = useId();

  const loadInvites = useCallback(async () => {
    const res = await getTenantInvites();
    if (res.success) setInvites(res.invites);
  }, []);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  const inviteUrl = created
    ? `${window.location.origin}${appUrl(documentLocale(), "login", { invite: created.token })}`
    : "";

  const createInvite = async () => {
    setCreating(true);
    const res = await createTenantInvite();
    if (res.success && res.invite) {
      setCreated(res.invite);
      setCopied(false);
      await loadInvites();
    } else {
      showErrorToast(res.error ?? t("settings.access.members.createFailed"));
    }
    setCreating(false);
  };

  const copyLink = async () => {
    // navigator.clipboard needs a secure context; an admin opening this panel
    // over plain http (a LAN address) has no clipboard API at all, so fall
    // back to the textarea path before declaring it impossible.
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard api");
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      if (!legacyCopy(inviteUrl)) {
        showErrorToast(t("settings.access.members.copyFailed"));
        return;
      }
    }
    setCopied(true);
  };

  const revoke = async (invite: TenantInvite) => {
    const res = await revokeTenantInvite(invite.id);
    if (res.success) {
      await loadInvites();
    } else {
      showErrorToast(res.error ?? t("settings.access.members.revokeFailed"));
    }
  };

  const changeStatus = async (member: TenantUser, status: MemberStatus) => {
    setBusyId(member.id);
    const res = await updateMemberStatus(member.id, status);
    if (res.success) {
      showSuccessToast(res.message ?? t("settings.access.members.updated"));
      onChanged();
    } else {
      showErrorToast(res.error ?? t("settings.access.members.updateFailed"));
    }
    setBusyId(null);
  };

  const remove = async (member: TenantUser) => {
    setBusyId(member.id);
    const res = await removeTenantMember(member.id);
    if (res.success) {
      showSuccessToast(res.message ?? t("settings.access.members.removed"));
      setConfirmingId(null);
      onChanged();
    } else {
      showErrorToast(res.error ?? t("settings.access.members.removeFailed"));
    }
    setBusyId(null);
  };

  const pendingCount = users.filter(
    (u) => u.role.toUpperCase() === "USER" && statusOf(u) === "PENDING",
  ).length;

  return (
    <Panel>
      <PanelHeader
        icon={<IoPeopleOutline />}
        iconClassName="bg-accent"
        title={t("settings.access.members.title")}
        action={{
          label: creating
            ? t("settings.access.members.inviting")
            : t("settings.access.members.invite"),
          icon: <IoPersonAddOutline />,
          onClick: createInvite,
        }}
      />
      <p className="text-sm text-secondary">{t("settings.access.members.description")}</p>

      {created && (
        <div className="rounded-lg border border-border bg-background_alt p-3 space-y-2">
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={inviteUrl}
              aria-label={t("settings.access.members.linkLabel")}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-xs text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <Button size="sm" variant="default" onClick={copyLink}>
              <IoCopyOutline />
              {copied ? t("settings.access.members.copied") : t("settings.access.members.copy")}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={t("settings.access.members.dismiss")}
              onClick={() => setCreated(null)}
            >
              <IoCloseOutline />
            </Button>
          </div>
          <p className="text-xs text-secondary">{t("settings.access.members.linkHint")}</p>
        </div>
      )}

      {invites.length > 0 && (
        <PanelBody className="gap-0 divide-y divide-border/50 border-t border-border/50 pt-1">
          {invites.map((invite) => (
            <div key={invite.id} className="flex flex-wrap items-center gap-3 py-2 first:pt-2">
              <span className="min-w-0 flex-1 truncate text-xs text-secondary">
                {new Date(invite.createdAt).toLocaleString()}
                {invite.state === "active" &&
                  ` · ${t("settings.access.members.expires", {
                    date: new Date(invite.expiresAt).toLocaleDateString(),
                  })}`}
              </span>
              <StatusPill
                label={t(`settings.access.members.state.${invite.state}`)}
                className={INVITE_STATE_TONE[invite.state]}
              />
              {invite.state === "active" && (
                <Button size="sm" variant="ghost" onClick={() => revoke(invite)}>
                  {t("settings.access.members.revoke")}
                </Button>
              )}
            </div>
          ))}
        </PanelBody>
      )}

      {/* The member manager, behind the same animated expansion the chat's
          source-data section uses: present, but out of the way until asked. */}
      <div className="border-t border-border/50 pt-3">
        <button
          type="button"
          onClick={() => setOpen((previous) => !previous)}
          aria-expanded={open}
          aria-controls={contentId}
          className="group flex items-center gap-2 rounded-md px-1 py-1 text-sm text-secondary transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <motion.span
            className="flex items-center"
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <IoChevronDownOutline size={14} />
          </motion.span>
          {t("settings.access.members.manage")}
          <StatusPill label={t("settings.access.members.count", { count: users.length })} />
          {pendingCount > 0 && (
            <StatusPill
              label={t("settings.access.members.pendingCount", { count: pendingCount })}
              className="border-warning/40 bg-warning/10 text-warning"
            />
          )}
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="member-manager"
              id={contentId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <PanelBody className="mt-2 gap-0 divide-y divide-border/50 border-t border-border/50 pt-1">
                {loading ? (
                  <div className="h-16 w-full animate-pulse rounded-lg bg-foreground/5" />
                ) : users.length === 0 ? (
                  <Notice tone="info">{t("settings.access.noMembers")}</Notice>
                ) : (
                  users.map((u) => (
                    <MemberRow
                      key={u.id}
                      member={u}
                      authUserId={authUser?.id}
                      busy={busyId === u.id}
                      confirming={confirmingId === u.id}
                      onConfirm={() => remove(u)}
                      onAskRemove={() => setConfirmingId(u.id)}
                      onCancelRemove={() => setConfirmingId(null)}
                      onStatus={(status) => changeStatus(u, status)}
                    />
                  ))
                )}
              </PanelBody>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Panel>
  );
}

interface MemberRowProps {
  member: TenantUser;
  authUserId: string | undefined;
  busy: boolean;
  confirming: boolean;
  onConfirm: () => void;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onStatus: (status: MemberStatus) => void;
}

function MemberRow({
  member: u,
  authUserId,
  busy,
  confirming,
  onConfirm,
  onAskRemove,
  onCancelRemove,
  onStatus,
}: MemberRowProps) {
  const { t } = useLocalization();
  const row = memberRowState(u, authUserId);
  const { isSelf, status } = row;
  const roleKey =
    u.role.toUpperCase() === "ADMIN"
      ? "settings.owner.users.roleAdmin"
      : u.role.toUpperCase() === "OWNER"
        ? "settings.owner.users.roleOwner"
        : "settings.owner.users.roleUser";

  return (
    <div className="flex flex-wrap items-center gap-3 py-3 first:pt-2 last:pb-0">
      <div className="min-w-[200px] flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
          {u.email}
          {isSelf && <StatusPill label={t("settings.owner.users.you")} />}
          {u.locked && (
            <StatusPill
              label={t("settings.owner.users.locked")}
              className="border-error/40 bg-error/10 text-error"
            />
          )}
          <StatusPill label={t(roleKey)} />
          <StatusPill
            label={t(
              status === "PENDING"
                ? "settings.owner.users.statusPending"
                : status === "REJECTED"
                  ? "settings.owner.users.statusRejected"
                  : "settings.owner.users.statusApproved",
            )}
            className={statusTone(status)}
          />
        </p>
        {u.name && <p className="mt-0.5 truncate text-xs text-secondary">{u.name}</p>}
      </div>
      {row.canApprove && (
        <Button variant="accept" size="sm" disabled={busy} onClick={() => onStatus("APPROVED")}>
          {t("settings.access.members.approve")}
        </Button>
      )}
      {row.canReject && (
        <Button
          variant="destructive"
          size="sm"
          disabled={busy}
          onClick={() => onStatus("REJECTED")}
        >
          {t("settings.access.members.reject")}
        </Button>
      )}
      {row.canRemove &&
        (confirming ? (
          <>
            <Button variant="destructive" size="sm" disabled={busy} onClick={onConfirm}>
              {t("settings.access.members.confirmRemove")}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={onCancelRemove}>
              {t("general.cancel")}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" disabled={busy} onClick={onAskRemove}>
            {t("settings.access.members.remove")}
          </Button>
        ))}
    </div>
  );
}
