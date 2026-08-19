/**
 * Preferences section — the device's own settings plus the account's notifications.
 *
 * Three things a person tunes for themselves, in one place:
 *   - Localization (language, timezone, date/time formats) — the General card
 *     that used to sit inside the owner's Configuration editor, moved here where
 *     every user can reach it. It is device-local and works for guests too.
 *   - Color mode — the personal dark/light choice, the same canonical preference
 *     the avatar bubble cycles. Device-local, never an "unsaved" tenant draft.
 *   - Notifications — the account's email/push switches and digest cadence. These
 *     used to be a page of their own; merged here, they write the same profile row
 *     the Profile section reads. A guest has no row, so they are told to sign in.
 */

"use client";

import { useContext } from "react";
import { IoMoonOutline, IoNotificationsOutline, IoSunnyOutline } from "react-icons/io5";
import { useQueryClient } from "@tanstack/react-query";
import GeneralSection from "@/features/configuration/sections/general-section";
import {
  SettingItem,
  SettingSwitch,
  SettingTitle,
  SettingToggle,
} from "@/features/configuration/setting-components";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { ToastContext } from "@/contexts/toast-context";
import { useTheme } from "@/features/theme/theme-context";
import { settingsKeys, useProfileQuery, useUpdateUserSettings } from "@/lib/queries/settings";
import { oneOf } from "@/lib/queries/narrow";
import { DIGEST_VALUES, type Digest, type UserSettingsUpdate } from "@/domain/settings";

export default function PreferencesSection() {
  const { t } = useLocalization();
  const { user, isGuest } = useAuth();
  const { theme, setColorMode } = useTheme();
  const { showErrorToast } = useContext(ToastContext);
  const queryClient = useQueryClient();
  const { data: profile } = useProfileQuery(user?.id);
  const update = useUpdateUserSettings(user?.id ?? "");

  // Optimistic: the switch flips at once, the row is written behind it, and a
  // refusal rolls the cache back so the control never shows a state the server
  // rejected.
  const setNotif = (patch: UserSettingsUpdate) => {
    if (!user?.id || !profile) return;
    const previous = profile;
    queryClient.setQueryData(settingsKeys.user(user.id), { ...profile, ...patch });
    update.mutate(patch, {
      onError: () => {
        queryClient.setQueryData(settingsKeys.user(user.id), previous);
        showErrorToast(t("settings.preferences.saveFailed"));
      },
    });
  };

  const digestLabel: Record<Digest, string> = {
    none: t("settings.user.never"),
    daily: t("settings.user.daily"),
    weekly: t("settings.user.weekly"),
    monthly: t("settings.user.monthly"),
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Localization — moved verbatim from the Configuration editor. */}
      <GeneralSection />

      {/* Personal color mode — device-local, synced with the avatar bubble. */}
      <Panel>
        <PanelHeader
          icon={theme.colors.mode === "dark" ? <IoMoonOutline /> : <IoSunnyOutline />}
          iconClassName="bg-accent"
          title={t("settings.preferences.colorMode")}
        />
        <PanelBody>
          <SettingItem>
            <SettingTitle
              title={t("settings.preferences.colorMode")}
              description={t("settings.preferences.colorModeDesc")}
            />
            <SettingToggle
              value={theme.colors.mode}
              values={["dark", "light"]}
              labels={[t("settings.preferences.dark"), t("settings.preferences.light")]}
              icons={[<IoMoonOutline key="dark" />, <IoSunnyOutline key="light" />]}
              onChange={(v) => setColorMode(v === "light" ? "light" : "dark")}
            />
          </SettingItem>
        </PanelBody>
      </Panel>

      {/* Notifications — the account's own row. */}
      <Panel>
        <PanelHeader
          icon={<IoNotificationsOutline />}
          iconClassName="bg-accent"
          title={t("settings.preferences.notifications")}
        />
        <PanelBody>
          {isGuest || !user || !profile ? (
            <Notice tone="info">{t("settings.preferences.guestNotice")}</Notice>
          ) : (
            <>
              <SettingItem>
                <SettingTitle
                  title={t("settings.user.emailNotifications")}
                  description={t("settings.user.emailNotificationsDesc")}
                />
                <SettingSwitch
                  checked={profile.emailNotifications}
                  onChange={(v) => setNotif({ emailNotifications: v })}
                />
              </SettingItem>
              <SettingItem>
                <SettingTitle
                  title={t("settings.user.pushNotifications")}
                  description={t("settings.user.pushNotificationsDesc")}
                />
                <SettingSwitch
                  checked={profile.pushNotifications}
                  onChange={(v) => setNotif({ pushNotifications: v })}
                />
              </SettingItem>
              <SettingItem>
                <SettingTitle
                  title={t("settings.user.digestFrequency")}
                  description={t("settings.preferences.digestDesc")}
                />
                <div className="flex flex-1 items-center justify-start">
                  <Select
                    value={profile.digestFrequency}
                    onValueChange={(v) =>
                      setNotif({
                        digestFrequency: oneOf(v, DIGEST_VALUES, profile.digestFrequency),
                      })
                    }
                  >
                    <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:border-highlight focus:ring-0 transition-colors">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-background border-foreground">
                      {DIGEST_VALUES.map((value) => (
                        <SelectItem
                          key={value}
                          value={value}
                          className="text-primary hover:bg-accent focus:bg-accent cursor-pointer"
                        >
                          {digestLabel[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </SettingItem>
            </>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
