"use client";

/**
 * LocalizationContext
 *
 * Provides i18n translations plus localization preferences
 * (language, timezone, dateFormat, timeFormat).
 *
 * Preferences are persisted to localStorage.
 * The context auto-detects the browser timezone on first load.
 *
 * Usage:
 *   const { t, prefs, setPrefs, formatDate, formatTime } = useLocalization();
 *   t("settings.title")  // → "Settings" | "Impostazioni" | …
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

// ─── Static JSON locale imports (resolved at build time) ──────────────────────
import en from "@locales/en.json";
import it from "@locales/it.json";
import de from "@locales/de.json";
import fr from "@locales/fr.json";
import es from "@locales/es.json";
import pt from "@locales/pt.json";
import ja from "@locales/ja.json";
import nl from "@locales/nl.json";
import sv from "@locales/sv.json";
import zh from "@locales/zh.json";

import type { Locale } from "@/lib/i18n/locales";
import { getBrandName, subscribeBrandName } from "@/domain/config/brand";

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * The provider speaks exactly the locales the router serves: one list, so a
 * language cannot be selectable without a bundle behind it (or vice versa).
 */
export type SupportedLocale = Locale;
export type DateFormat = "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
export type TimeFormat = "24h" | "12h";

export interface LocalizationPreferences {
  language: SupportedLocale;
  timezone: string;
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
}

export type Messages = Record<string, unknown>;

/**
 * The shape of a translation function.
 *
 * Two features declared their own copy: the owner screens needed parameters
 * (`{count}`), the theme section took only a key. A one-argument function is
 * assignable to this wider type, so one declaration serves both — and the copy
 * in the theme feature was narrower than the translator the provider hands out.
 */
export type Translate = (key: string, params?: Record<string, string | number>) => string;

// Flat dot-notation key accessor, e.g. "settings.localization.title"
type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

interface LocalizationContextValue {
  prefs: LocalizationPreferences;
  setPrefs: (updates: Partial<LocalizationPreferences>) => void;
  t: TranslateFn;
  formatDate: (date: Date | string | number) => string;
  formatTime: (date: Date | string | number) => string;
  formatDateTime: (date: Date | string | number) => string;
  isHydrated: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STORAGE_KEY = "enviria_localization";

export const SUPPORTED_LANGUAGES: {
  value: SupportedLocale;
  label: string;
  nativeLabel: string;
}[] = [
  { value: "en", label: "English", nativeLabel: "English" },
  { value: "it", label: "Italian", nativeLabel: "Italiano" },
  { value: "de", label: "German", nativeLabel: "Deutsch" },
  { value: "fr", label: "French", nativeLabel: "Français" },
  { value: "es", label: "Spanish", nativeLabel: "Español" },
  { value: "pt", label: "Portuguese", nativeLabel: "Português" },
  { value: "ja", label: "Japanese", nativeLabel: "日本語" },
  { value: "nl", label: "Dutch", nativeLabel: "Nederlands" },
  { value: "sv", label: "Swedish", nativeLabel: "Svenska" },
  { value: "zh", label: "Chinese", nativeLabel: "简体中文" },
];

export const DATE_FORMATS: DateFormat[] = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];
export const TIME_FORMATS: TimeFormat[] = ["24h", "12h"];

/** Curated IANA timezone list grouped by region */
export const TIMEZONES: { value: string; label: string; region: string }[] = [
  { value: "UTC", label: "UTC (±00:00)", region: "Universal" },
  { value: "Europe/London", label: "London (GMT/BST)", region: "Europe" },
  { value: "Europe/Rome", label: "Rome (CET/CEST)", region: "Europe" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)", region: "Europe" },
  { value: "Europe/Paris", label: "Paris (CET/CEST)", region: "Europe" },
  { value: "Europe/Madrid", label: "Madrid (CET/CEST)", region: "Europe" },
  { value: "Europe/Lisbon", label: "Lisbon (WET/WEST)", region: "Europe" },
  { value: "Europe/Amsterdam", label: "Amsterdam (CET/CEST)", region: "Europe" },
  { value: "Europe/Zurich", label: "Zurich (CET/CEST)", region: "Europe" },
  { value: "Europe/Warsaw", label: "Warsaw (CET/CEST)", region: "Europe" },
  { value: "Europe/Moscow", label: "Moscow (MSK)", region: "Europe" },
  { value: "America/New_York", label: "New York (EST/EDT)", region: "Americas" },
  { value: "America/Chicago", label: "Chicago (CST/CDT)", region: "Americas" },
  { value: "America/Denver", label: "Denver (MST/MDT)", region: "Americas" },
  { value: "America/Los_Angeles", label: "Los Angeles (PST/PDT)", region: "Americas" },
  { value: "America/Sao_Paulo", label: "São Paulo (BRT/BRST)", region: "Americas" },
  { value: "America/Argentina/Buenos_Aires", label: "Buenos Aires (ART)", region: "Americas" },
  { value: "America/Mexico_City", label: "Mexico City (CST/CDT)", region: "Americas" },
  { value: "America/Toronto", label: "Toronto (EST/EDT)", region: "Americas" },
  { value: "Asia/Dubai", label: "Dubai (GST)", region: "Asia" },
  { value: "Asia/Kolkata", label: "Kolkata (IST)", region: "Asia" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)", region: "Asia" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)", region: "Asia" },
  { value: "Asia/Seoul", label: "Seoul (KST)", region: "Asia" },
  { value: "Asia/Singapore", label: "Singapore (SGT)", region: "Asia" },
  { value: "Asia/Bangkok", label: "Bangkok (ICT)", region: "Asia" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT)", region: "Oceania" },
  { value: "Australia/Melbourne", label: "Melbourne (AEST/AEDT)", region: "Oceania" },
  { value: "Pacific/Auckland", label: "Auckland (NZST/NZDT)", region: "Oceania" },
  { value: "Africa/Cairo", label: "Cairo (EET)", region: "Africa" },
  { value: "Africa/Johannesburg", label: "Johannesburg (SAST)", region: "Africa" },
  { value: "Africa/Lagos", label: "Lagos (WAT)", region: "Africa" },
];

// ─── Message map ──────────────────────────────────────────────────────────────

/**
 * Every bundle, keyed by the canonical locale list. Exported because it is the
 * only honest answer to "is this language actually loadable?" — a file on disk
 * that nobody imported renders English under its own `<html lang>`.
 */
export const MESSAGE_MAP: Record<Locale, Messages> = {
  en: en as Messages,
  it: it as Messages,
  de: de as Messages,
  fr: fr as Messages,
  es: es as Messages,
  pt: pt as Messages,
  ja: ja as Messages,
  nl: nl as Messages,
  sv: sv as Messages,
  zh: zh as Messages,
};

function getMessages(locale: SupportedLocale): Messages {
  return MESSAGE_MAP[locale] ?? MESSAGE_MAP.en;
}

// ─── Default preferences ──────────────────────────────────────────────────────

function getBrowserTimezone(): string {
  if (typeof window === "undefined") return "UTC";
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function getBrowserLanguage(): SupportedLocale {
  if (typeof window === "undefined") return "en";
  try {
    const lang = navigator.language.split("-")[0] as SupportedLocale;
    // Derived from the switcher rather than repeated: a browser asking for a
    // language the app cannot render must fall back, not open on a blank one.
    return SUPPORTED_LANGUAGES.some((entry) => entry.value === lang) ? lang : "en";
  } catch {
    return "en";
  }
}

const DEFAULT_PREFS: LocalizationPreferences = {
  language: "en",
  timezone: "UTC", // replaced after hydration
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24h",
};

// ─── localStorage helpers ─────────────────────────────────────────────────────

function loadPrefs(): LocalizationPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw)
      return { ...DEFAULT_PREFS, timezone: getBrowserTimezone(), language: getBrowserLanguage() };
    const parsed = JSON.parse(raw) as Partial<LocalizationPreferences>;
    return {
      language: parsed.language ?? DEFAULT_PREFS.language,
      timezone: parsed.timezone ?? getBrowserTimezone(),
      dateFormat: parsed.dateFormat ?? DEFAULT_PREFS.dateFormat,
      timeFormat: parsed.timeFormat ?? DEFAULT_PREFS.timeFormat,
    };
  } catch {
    return { ...DEFAULT_PREFS, timezone: getBrowserTimezone() };
  }
}

function savePrefs(prefs: LocalizationPreferences): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // storage full or blocked — silent fail
  }
}

// ─── i18n helpers ─────────────────────────────────────────────────────────────

function resolveDotKey(obj: Record<string, unknown>, key: string): string | undefined {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  // Replace {key} placeholders — avoid redundant escape by not escaping }
  return template.replace(/[{](\w+)[}]/g, (_, k: string) =>
    String(params[k] !== undefined ? params[k] : "{" + k + "}"),
  );
}

/**
 * A key's string, falling back to English when the locale lacks it.
 *
 * A locale that has not been updated with a newer key must not put its raw path
 * on screen. This is not hypothetical: the landing's 112 oracle* keys and its
 * heroLine* exist only in en and it, so de/fr/es/pt were rendering literal
 * "landing.oracle1Question" text. An untranslated sentence is obvious to a
 * reader; a dotted identifier just looks like a bug.
 */
function lookup(messages: Messages, key: string): string | undefined {
  return (
    resolveDotKey(messages as Record<string, unknown>, key) ??
    (messages === MESSAGE_MAP.en
      ? undefined
      : resolveDotKey(MESSAGE_MAP.en as Record<string, unknown>, key))
  );
}

/**
 * The same lookup for code outside React.
 *
 * A transport-level failure has no component to call `useLocalization` from,
 * and an English-only sentence in a ten-locale app is its own defect.
 */
export function localizedMessage(locale: SupportedLocale, key: string): string | undefined {
  return lookup(getMessages(locale), key);
}

// ─── Context ──────────────────────────────────────────────────────────────────

const LocalizationContext = createContext<LocalizationContextValue>({
  prefs: DEFAULT_PREFS,
  setPrefs: () => {},
  t: (key) => key,
  formatDate: () => "",
  formatTime: () => "",
  formatDateTime: () => "",
  isHydrated: false,
});

// ─── Provider ─────────────────────────────────────────────────────────────────

export const LocalizationProvider = ({
  children,
  initialLocale,
}: {
  children: React.ReactNode;
  /**
   * Language resolved from the URL by middleware and handed down by the root
   * layout. Once /{locale} routing exists the address bar owns the language:
   * seeding state with it is what makes the server-rendered HTML and the
   * hydrated tree say the same thing. Timezone/date/time preferences stay in
   * localStorage because they are device settings, not location settings.
   */
  initialLocale?: SupportedLocale;
}) => {
  const [prefs, setPrefsState] = useState<LocalizationPreferences>({
    ...DEFAULT_PREFS,
    language: initialLocale ?? DEFAULT_PREFS.language,
  });
  const [messages, setMessages] = useState<Messages>(
    getMessages(initialLocale ?? DEFAULT_PREFS.language),
  );
  const [isHydrated, setHydrated] = useState(false);

  // The brand every {brand} placeholder resolves to. ThemeContext publishes the
  // tenant's whiteLabel.brandName through app/config/brand as soon as it lands;
  // this provider sits ABOVE ThemeProvider in the tree (app/layout.tsx vs
  // AppShell / LandingScreen), so useTheme() is not an option here and the store
  // is. The server snapshot is the build-time default, which is also the
  // client's first value, so hydration cannot mismatch.
  const brand = useSyncExternalStore(subscribeBrandName, getBrandName, getBrandName);

  // Hydrate from localStorage on mount (avoids SSR mismatch), and re-run when
  // navigation changes the locale so the URL stays authoritative over a stale
  // stored preference.
  useEffect(() => {
    const stored = loadPrefs();
    setPrefsState({
      ...stored,
      language: initialLocale ?? stored.language,
    });
    setHydrated(true);
  }, [initialLocale]);

  // Update messages when language changes after initial hydration
  useEffect(() => {
    if (!isHydrated) return;
    setMessages(getMessages(prefs.language));
  }, [prefs.language, isHydrated]);

  // Keep <html lang="..."> in sync
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = prefs.language;
    }
  }, [prefs.language]);

  const setPrefs = useCallback((updates: Partial<LocalizationPreferences>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...updates };
      savePrefs(next);
      return next;
    });
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params) => {
      const value = lookup(messages, key);
      if (value === undefined) return key;
      /* {brand} is injected for every key, so the locale files can say
       "{brand} is your private AI studio" instead of hardcoding a product name
       that a white-label tenant has replaced. An explicit param still wins. */
      return interpolate(value, { brand, ...params });
    },
    [messages, brand],
  );

  const formatDate = useCallback(
    (date: Date | string | number): string => {
      try {
        const d = date instanceof Date ? date : new Date(date);
        const opts: Intl.DateTimeFormatOptions = {
          timeZone: prefs.timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        };
        const parts = new Intl.DateTimeFormat("en-GB", opts).formatToParts(d);
        const p: Record<string, string> = {};
        parts.forEach(({ type, value }) => {
          p[type] = value;
        });
        switch (prefs.dateFormat) {
          case "MM/DD/YYYY":
            return `${p.month}/${p.day}/${p.year}`;
          case "YYYY-MM-DD":
            return `${p.year}-${p.month}-${p.day}`;
          default:
            return `${p.day}/${p.month}/${p.year}`;
        }
      } catch {
        return "";
      }
    },
    [prefs.timezone, prefs.dateFormat],
  );

  const formatTime = useCallback(
    (date: Date | string | number): string => {
      try {
        const d = date instanceof Date ? date : new Date(date);
        return new Intl.DateTimeFormat("en-US", {
          timeZone: prefs.timezone,
          hour: "2-digit",
          minute: "2-digit",
          hour12: prefs.timeFormat === "12h",
        }).format(d);
      } catch {
        return "";
      }
    },
    [prefs.timezone, prefs.timeFormat],
  );

  const formatDateTime = useCallback(
    (date: Date | string | number): string => {
      const d = formatDate(date);
      const tm = formatTime(date);
      return d && tm ? `${d} ${tm}` : d || tm;
    },
    [formatDate, formatTime],
  );

  const value = useMemo<LocalizationContextValue>(
    () => ({ prefs, setPrefs, t, formatDate, formatTime, formatDateTime, isHydrated }),
    [prefs, setPrefs, t, formatDate, formatTime, formatDateTime, isHydrated],
  );

  return <LocalizationContext.Provider value={value}>{children}</LocalizationContext.Provider>;
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useLocalization = (): LocalizationContextValue => useContext(LocalizationContext);
