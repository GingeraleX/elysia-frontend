"use client";

import React, { useMemo } from "react";
import { IoSettingsSharp } from "react-icons/io5";
import { MdLanguage, MdAccessTime, MdDateRange, MdPublic } from "react-icons/md";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
  SettingToggle,
} from "../SettingComponents";
import {
  useLocalization,
  SUPPORTED_LANGUAGES,
  TIMEZONES,
  DATE_FORMATS,
  TIME_FORMATS,
  type DateFormat,
  type TimeFormat,
  type SupportedLocale,
} from "@/app/components/contexts/LocalizationContext";
import { useLocale } from "@/app/i18n/useLocale";

// ─── Timezone grouped by region ───────────────────────────────────────────────

function useGroupedTimezones() {
  return useMemo(() => {
    const groups: Record<string, { value: string; label: string }[]> = {};
    for (const tz of TIMEZONES) {
      if (!groups[tz.region]) groups[tz.region] = [];
      groups[tz.region].push({ value: tz.value, label: tz.label });
    }
    return groups;
  }, []);
}

// ─── Date/time preview ────────────────────────────────────────────────────────

function useDateTimePreview() {
  const { formatDate, formatTime } = useLocalization();
  const now = useMemo(() => new Date(), []);
  return { datePreview: formatDate(now), timePreview: formatTime(now) };
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * General Settings card — Localization sub-section.
 *
 * State:  LocalizationContext (localStorage-backed)
 * i18n:   /locales/{locale}.json, loaded by LocalizationContext
 * URL:    the language is also the address, so changing it goes through
 *         useLocale().setLocaleInPlace, which moves /app to /it/app rather
 *         than letting the two disagree. Timezone and formats stay local to
 *         this device and never touch the URL.
 * UI:     Radix Select for Language + Timezone; SettingToggle for formats
 */
export default function GeneralSection() {
  const { prefs, setPrefs, t, isHydrated } = useLocalization();
  const { setLocaleInPlace } = useLocale();
  const groupedTimezones = useGroupedTimezones();
  const { datePreview, timePreview } = useDateTimePreview();

  if (!isHydrated) {
    return (
      <SettingCard>
        <div className="animate-pulse flex flex-col gap-4">
          <div className="h-7 w-48 bg-foreground/10 rounded-md" />
          <div className="h-4 w-full bg-foreground/5 rounded-md" />
          <div className="h-10 w-full bg-foreground/5 rounded-md" />
        </div>
      </SettingCard>
    );
  }

  return (
    <SettingCard>
      {/* Header */}
      <SettingHeader
        icon={<IoSettingsSharp />}
        className="bg-accent"
        header={t("settings.generalSettings")}
      />

      {/* Localization label */}
      <div className="flex flex-col gap-1 border-b border-foreground/10 pb-3">
        <div className="flex items-center gap-2">
          <MdLanguage className="text-secondary text-base" />
          <p className="text-primary font-semibold text-sm tracking-wide uppercase">
            {t("settings.localization.title")}
          </p>
        </div>
        <p className="text-sm text-secondary">
          {t("settings.localization.description")}
        </p>
      </div>

      <SettingGroup>
        {/* Language */}
        <SettingItem>
          <SettingTitle
            title={t("settings.localization.language")}
            description={t("settings.localization.languageDescription")}
          />
          <div className="flex flex-1 items-center justify-start">
            <Select
              value={prefs.language}
              onValueChange={(v) => setLocaleInPlace(v as SupportedLocale)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:border-highlight focus:ring-0 transition-colors">
                <div className="flex items-center gap-2">
                  <MdLanguage className="text-secondary shrink-0" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <SelectItem
                    key={lang.value}
                    value={lang.value}
                    className="text-primary hover:bg-accent focus:bg-accent cursor-pointer"
                  >
                    <span>{lang.nativeLabel}</span>
                    {lang.nativeLabel !== lang.label && (
                      <span className="ml-2 text-secondary text-xs">({lang.label})</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {/* Timezone */}
        <SettingItem>
          <SettingTitle
            title={t("settings.localization.timezone")}
            description={t("settings.localization.timezoneDescription")}
          />
          <div className="flex flex-1 items-center justify-start">
            <Select
              value={prefs.timezone}
              onValueChange={(v) => setPrefs({ timezone: v })}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:border-highlight focus:ring-0 transition-colors">
                <div className="flex items-center gap-2">
                  <MdPublic className="text-secondary shrink-0" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground max-h-72">
                {Object.entries(groupedTimezones).map(([region, tzList]) => (
                  <SelectGroup key={region}>
                    <SelectLabel className="text-secondary text-xs uppercase tracking-wider px-2 py-1">
                      {region}
                    </SelectLabel>
                    {tzList.map((tz) => (
                      <SelectItem
                        key={tz.value}
                        value={tz.value}
                        className="text-primary hover:bg-accent focus:bg-accent cursor-pointer"
                      >
                        {tz.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {/* Date Format */}
        <SettingItem>
          <SettingTitle
            title={t("settings.localization.dateFormat")}
            description={t("settings.localization.dateFormatDescription")}
          />
          <div className="flex flex-col gap-1.5 flex-1">
            <SettingToggle
              value={prefs.dateFormat}
              labels={DATE_FORMATS}
              icons={DATE_FORMATS.map((f) => <MdDateRange key={f} />)}
              onChange={(v) => setPrefs({ dateFormat: v as DateFormat })}
            />
            <p className="text-xs text-secondary pl-1">
              {t("settings.localization.preview")}:{" "}
              <span className="font-mono text-primary">{datePreview}</span>
            </p>
          </div>
        </SettingItem>

        {/* Time Format */}
        <SettingItem>
          <SettingTitle
            title={t("settings.localization.timeFormat")}
            description={t("settings.localization.timeFormatDescription")}
          />
          <div className="flex flex-col gap-1.5 flex-1">
            <SettingToggle
              value={prefs.timeFormat}
              labels={TIME_FORMATS}
              icons={TIME_FORMATS.map((f) => <MdAccessTime key={f} />)}
              onChange={(v) => setPrefs({ timeFormat: v as TimeFormat })}
            />
            <p className="text-xs text-secondary pl-1">
              {t("settings.localization.preview")}:{" "}
              <span className="font-mono text-primary">{timePreview}</span>
            </p>
          </div>
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}

