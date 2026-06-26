/**
 * Profile section — the account's name and picture, for every signed-in user.
 *
 * The picture and name read and write the SAME cache the avatar circle reads
 * (`useProfileQuery` / `useUpdateUserSettings`), so saving here updates the
 * sidebar row and the floating bubble at once — there is no second copy of the
 * profile to keep in step. A guest has no account row, so the section says so
 * rather than offering controls that cannot save.
 *
 * The upload is downscaled to a 256px square before it is stored: the value lives
 * in the account row as a data URL, and a phone photo straight off the camera
 * would put megabytes there. The circle shows the image when one is set and the
 * account's initials when none is.
 */

"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { IoCameraOutline, IoPersonOutline, IoTrashOutline } from "react-icons/io5";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { ToastContext } from "@/contexts/toast-context";
import { useProfileQuery, useUpdateUserSettings } from "@/lib/queries/settings";
import { initialsOf } from "@/lib/initials";

/** Read an image file into a 256px square data URL, falling back to the raw read. */
async function fileToAvatar(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      // Cover the square: scale by the larger ratio and centre the overflow.
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

interface Draft {
  name: string;
  avatarUrl: string | null;
}

export default function ProfileSection() {
  const { t } = useLocalization();
  const { user, isGuest } = useAuth();
  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { data: profile, isLoading } = useProfileQuery(user?.id);
  const update = useUpdateUserSettings(user?.id ?? "");

  const [draft, setDraft] = useState<Draft>({ name: "", avatarUrl: null });
  const [hydrated, setHydrated] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Seed the draft once, when the account row first arrives. Later cache writes
  // (our own save) already match the draft, so they must not clobber typing.
  useEffect(() => {
    if (profile && !hydrated) {
      setDraft({
        name: profile.name ?? "",
        avatarUrl: profile.avatarUrl,
      });
      setHydrated(true);
    }
  }, [profile, hydrated]);

  if (isGuest || !user) {
    return (
      <Panel>
        <PanelHeader
          icon={<IoPersonOutline />}
          iconClassName="bg-accent"
          title={t("settings.user.tabs.profile")}
        />
        <Notice tone="info">{t("settings.profile.guestNotice")}</Notice>
      </Panel>
    );
  }

  const namePlaceholder = user.email.split("@")[0] || t("settings.profile.namePlaceholder");
  const initials = initialsOf(draft.name, user.email.substring(0, 2).toUpperCase());
  const dirty =
    !!profile &&
    (draft.name !== (profile.name ?? "") || draft.avatarUrl !== profile.avatarUrl);

  const onPick = async (file: File | null) => {
    if (!file) return;
    try {
      const avatarUrl = await fileToAvatar(file);
      setDraft((prev) => ({ ...prev, avatarUrl }));
    } catch {
      showErrorToast(t("settings.profile.uploadFailed"));
    }
  };

  const save = () => {
    update.mutate(
      {
        name: draft.name.trim() || null,
        avatarUrl: draft.avatarUrl,
      },
      {
        onSuccess: () => showSuccessToast(t("settings.profile.saved")),
        onError: () => showErrorToast(t("settings.profile.saveFailed")),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          icon={<IoPersonOutline />}
          iconClassName="bg-accent"
          title={t("settings.user.tabs.profile")}
          action={{
            label: update.isPending ? t("settings.saving") : t("settings.profile.save"),
            onClick: save,
          }}
        />
        <p className="text-sm text-secondary">{t("settings.profile.description")}</p>

        <PanelBody>
          {/* Avatar — the same picture the sidebar circle shows. */}
          <div className="flex items-center gap-4">
            <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-accent/30 bg-gradient-to-br from-accent to-highlight text-xl font-semibold text-background">
              {draft.avatarUrl ? (
                // Tenant/user-supplied data URL — next/image cannot optimise it.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.avatarUrl} alt={initials} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </span>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={isLoading}
                >
                  <IoCameraOutline />
                  {t("settings.profile.upload")}
                </Button>
                {draft.avatarUrl && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDraft((prev) => ({ ...prev, avatarUrl: null }))}
                  >
                    <IoTrashOutline />
                    {t("settings.profile.remove")}
                  </Button>
                )}
              </div>
              <p className="text-xs text-secondary/70">{t("settings.profile.avatarHint")}</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  void onPick(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          {/* Name */}
          <TextField
            id="profile-name"
            label={t("settings.profile.name")}
            placeholder={namePlaceholder}
            value={draft.name}
            maxLength={80}
            onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
          />

          {/* Email — read-only, it is the account's identity. */}
          <Field>
            <FieldLabel htmlFor="profile-email">{t("settings.profile.email")}</FieldLabel>
            <div className="flex items-center gap-2">
              <span
                id="profile-email"
                className="flex-1 truncate rounded-lg border border-border bg-background_alt/40 px-3 py-2 text-sm text-secondary"
              >
                {user.email}
              </span>
              {user.role && (
                <StatusPill label={user.role.toLowerCase()} tone="accent" className="capitalize" />
              )}
            </div>
          </Field>

          {dirty && (
            <Notice tone="warning">{t("settings.profile.unsaved")}</Notice>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}