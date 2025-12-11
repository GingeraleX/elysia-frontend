"use client";

import React, { useEffect, useState } from "react";
import { IoSettingsSharp } from "react-icons/io5";
import { MdLanguage, MdAccessTime, MdDateRange } from "react-icons/md";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
  SettingToggle,
} from "../SettingComponents";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface LocalizationPreferences {
  language: string;
  timezone: string;
  dateFormat: string;
  timeFormat: string;
}

const LOCALIZATION_KEY = "elysia_localization";

const LANGUAGES = [
  { label: "English", value: "en" },
  { label: "Italiano", value: "it" },
  { label: "Deutsch", value: "de" },
  { label: "Français", value: "fr" },
  { label: "Español", value: "es" },
  { label: "Português", value: "pt" },
];

const TIMEZONES = [
  { label: "UTC", value: "UTC" },
  { label: "Europe/Rome", value: "Europe/Rome" },
  { label: "Europe/London", value: "Europe/London" },
  { label: "Europe/Berlin", value: "Europe/Berlin" },
  { label: "America/New_York", value: "America/New_York" },
  { label: "America/Los_Angeles", value: "America/Los_Angeles" },
  { label: "Asia/Tokyo", value: "Asia/Tokyo" },
  { label: "Asia/Shanghai", value: "Asia/Shanghai" },
  { label: "Australia/Sydney", value: "Australia/Sydney" },
];

const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];
const TIME_FORMATS = ["24h", "12h"];

const defaultPrefs: LocalizationPreferences = {
  language: "en",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24h",
};

function loadPrefs(): LocalizationPreferences {
  if (typeof window === "undefined") return defaultPrefs;
  try {
    const raw = localStorage.getItem(LOCALIZATION_KEY);
    if (!raw) return defaultPrefs;
    return { ...defaultPrefs, ...JSON.parse(raw) };
  } catch {
    return defaultPrefs;
  }
}

function savePrefs(prefs: LocalizationPreferences): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOCALIZATION_KEY, JSON.stringify(prefs));
}

// ─── Sub-component: Native <select> styled to match the design system ────────

const SettingSelect: React.FC<{
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}> = ({ value, options, onChange }) => (
  <div className="flex flex-1 items-center justify-start">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="
        w-full max-w-xs rounded-md border-2 border-foreground bg-background
        px-3 py-2 text-sm text-primary
        focus:outline-none focus:border-highlight
        hover:border-highlight transition-colors duration-200
        cursor-pointer
      "
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

/**
 * General Settings card with Localization sub-section.
 * Preferences are persisted to localStorage — no backend round-trip needed
 * since these are pure UI/display settings.
 */
export default function GeneralSection() {
  const [prefs, setPrefs] = useState<LocalizationPreferences>(defaultPrefs);

  // Hydrate from localStorage on mount (avoids SSR mismatch)
  useEffect(() => {
    setPrefs(loadPrefs());
  }, []);

  const update = <K extends keyof LocalizationPreferences>(
    key: K,
    value: LocalizationPreferences[K]
  ) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    savePrefs(next);
  };

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoSettingsSharp />}
        className="bg-accent"
        header="General Settings"
      />

      {/* ── Localization ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 pb-1">
          <MdLanguage className="text-secondary" />
          <p className="text-primary font-semibold text-sm tracking-wide uppercase">
            Localization
          </p>
        </div>
        <p className="text-sm text-secondary mb-2">
          Configure language, timezone, and date/time display preferences.
          These settings are stored locally in your browser.
        </p>
      </div>

      <SettingGroup>
        {/* Language */}
        <SettingItem>
          <SettingTitle
            title="Language"
            description="The display language for the interface."
          />
          <SettingSelect
            value={prefs.language}
            options={LANGUAGES}
            onChange={(v) => update("language", v)}
          />
        </SettingItem>

        {/* Timezone */}
        <SettingItem>
          <SettingTitle
            title="Timezone"
            description="Timezone used for displaying dates and times."
          />
          <SettingSelect
            value={prefs.timezone}
            options={TIMEZONES}
            onChange={(v) => update("timezone", v)}
          />
        </SettingItem>

        {/* Date Format */}
        <SettingItem>
          <SettingTitle
            title="Date Format"
            description="How dates are displayed throughout the application."
          />
          <div className="flex flex-col gap-1 flex-1">
            <SettingToggle
              value={prefs.dateFormat}
              labels={DATE_FORMATS}
              icons={[
                <MdDateRange key="dmy" />,
                <MdDateRange key="mdy" />,
                <MdDateRange key="iso" />,
              ]}
              onChange={(v) => update("dateFormat", v)}
            />
            <p className="text-xs text-secondary pl-1">
              Preview:{" "}
              <span className="font-mono text-primary">
                {formatDatePreview(prefs.dateFormat, prefs.timezone)}
              </span>
            </p>
          </div>
        </SettingItem>

        {/* Time Format */}
        <SettingItem>
          <SettingTitle
            title="Time Format"
            description="Choose between 24-hour and 12-hour clock."
          />
          <div className="flex flex-col gap-1 flex-1">
            <SettingToggle
              value={prefs.timeFormat}
              labels={TIME_FORMATS}
              icons={[<MdAccessTime key="24" />, <MdAccessTime key="12" />]}
              onChange={(v) => update("timeFormat", v)}
            />
            <p className="text-xs text-secondary pl-1">
              Preview:{" "}
              <span className="font-mono text-primary">
                {formatTimePreview(prefs.timeFormat, prefs.timezone)}
              </span>
            </p>
          </div>
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDatePreview(format: string, timezone: string): string {
  try {
    const now = new Date();
    const opts: Intl.DateTimeFormatOptions = {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    };
    const parts = new Intl.DateTimeFormat("en-GB", opts).formatToParts(now);
    const p: Record<string, string> = {};
    parts.forEach(({ type, value }) => { p[type] = value; });
    if (format === "MM/DD/YYYY") return `${p.month}/${p.day}/${p.year}`;
    if (format === "YYYY-MM-DD") return `${p.year}-${p.month}-${p.day}`;
    return `${p.day}/${p.month}/${p.year}`; // DD/MM/YYYY default
  } catch {
    return "—";
  }
}

function formatTimePreview(format: string, timezone: string): string {
  try {
    const now = new Date();
    const opts: Intl.DateTimeFormatOptions = {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: format === "12h",
    };
    return new Intl.DateTimeFormat("en-US", opts).format(now);
  } catch {
    return "—";
  }
}

