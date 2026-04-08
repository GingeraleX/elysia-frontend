import { DEFAULT_LOCALE, type Locale } from "./locales";
import { DEFAULT_BRAND_NAME } from "@/app/config/brand";

import en from "../../locales/en.json";
import it from "../../locales/it.json";
import de from "../../locales/de.json";
import fr from "../../locales/fr.json";
import es from "../../locales/es.json";
import pt from "../../locales/pt.json";
import ja from "../../locales/ja.json";
import nl from "../../locales/nl.json";
import sv from "../../locales/sv.json";
import zh from "../../locales/zh.json";

/**
 * Server-side message access.
 *
 * The client keeps its own copy of this logic in
 * `app/components/contexts/LocalizationContext` (same dot-notation keys, same
 * `{placeholder}` interpolation, same English fallback) — this module is the
 * read-only mirror used where there is no React tree: `generateMetadata`,
 * the static landing render, the 404 page, sitemap and llms.txt.
 *
 * Locale JSON files are imported, not read at runtime, so nothing here touches
 * the filesystem: the pages stay renderable on any runtime and the imports are
 * resolved at build time.
 */

type Messages = Record<string, unknown>;

const BUNDLE: Record<Locale, Messages> = {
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

export function getMessages(locale: Locale): Messages {
  return BUNDLE[locale] ?? BUNDLE[DEFAULT_LOCALE];
}

function resolveDotKey(obj: Messages, key: string): string | undefined {
  let current: unknown = obj;
  for (const part of key.split(".")) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/[{](\w+)[}]/g, (_, k: string) =>
    String(params[k] !== undefined ? params[k] : "{" + k + "}"),
  );
}

export type ServerT = (key: string, params?: Record<string, string | number>) => string;

/**
 * `const t = createT("it")` → `t("landing.heroDesc")`.
 * Missing keys fall back to English rather than leaking the key path into a
 * <title> or a meta description, which is what a crawler would otherwise index.
 * `{brand}` is always available and resolves to the deployment's default brand
 * name: there is no tenant context on the server side of a public page, so
 * crawler-facing copy carries the configured default and the client swaps in
 * the tenant's own brandName once ThemeProvider has resolved it.
 */
export function createT(locale: Locale): ServerT {
  const messages = getMessages(locale);
  return (key, params) => {
    const value =
      resolveDotKey(messages, key) ??
      (locale === DEFAULT_LOCALE ? undefined : resolveDotKey(BUNDLE[DEFAULT_LOCALE], key));
    if (value === undefined) return key;
    return interpolate(value, { brand: DEFAULT_BRAND_NAME, ...params });
  };
}

/**
 * NOT_FOUND_COPY with its `{brand}` placeholder resolved. Consumers must go
 * through this instead of reading the record directly, or the 404 page would
 * print the literal placeholder.
 */
export function notFoundCopy(locale: Locale): {
  heading: string;
  body: string;
  home: string;
  support: string;
} {
  const copy = NOT_FOUND_COPY[locale] ?? NOT_FOUND_COPY[DEFAULT_LOCALE];
  const params = { brand: DEFAULT_BRAND_NAME };
  return {
    heading: interpolate(copy.heading, params),
    body: interpolate(copy.body, params),
    home: interpolate(copy.home, params),
    support: interpolate(copy.support, params),
  };
}

/* ────────────────────────────────────────────────────────────
   Strings that exist only for SEO surfaces and have no reason to
   be added to ten translation files: the 404 page. They still
   carry {brand} — see notFoundCopy().
   ──────────────────────────────────────────────────────────── */

export const NOT_FOUND_COPY: Record<
  Locale,
  { heading: string; body: string; home: string; support: string }
> = {
  en: {
    heading: "This page doesn't exist",
    body: "The address you followed isn't part of {brand}. It may have been renamed, or the link may be out of date.",
    home: "Back to the home page",
    support: "Contact us",
  },
  it: {
    heading: "Questa pagina non esiste",
    body: "L'indirizzo che hai seguito non fa parte di {brand}. Potrebbe essere stato rinominato, o il link potrebbe non essere più valido.",
    home: "Torna alla home page",
    support: "Contattaci",
  },
  de: {
    heading: "Diese Seite existiert nicht",
    body: "Die aufgerufene Adresse gehört nicht zu {brand}. Möglicherweise wurde sie umbenannt, oder der Link ist veraltet.",
    home: "Zurück zur Startseite",
    support: "Kontakt aufnehmen",
  },
  fr: {
    heading: "Cette page n'existe pas",
    body: "L'adresse suivie ne fait pas partie d'{brand}. Elle a peut-être été renommée, ou le lien n'est plus à jour.",
    home: "Retour à l'accueil",
    support: "Nous contacter",
  },
  es: {
    heading: "Esta página no existe",
    body: "La dirección que seguiste no forma parte de {brand}. Puede haber cambiado de nombre, o el enlace puede estar desactualizado.",
    home: "Volver al inicio",
    support: "Contactar",
  },
  pt: {
    heading: "Esta página não existe",
    body: "O endereço que seguiu não faz parte do {brand}. Pode ter sido renomeado, ou a ligação pode estar desatualizada.",
    home: "Voltar à página inicial",
    support: "Fale connosco",
  },
  ja: {
    heading: "このページは存在しません",
    body: "アクセスしたアドレスは {brand} の一部ではありません。名前が変わったか、リンクが古くなっている可能性があります。",
    home: "ホームページに戻る",
    support: "お問い合わせ",
  },
  nl: {
    heading: "Deze pagina bestaat niet",
    body: "Het adres dat je volgde maakt geen deel uit van {brand}. Het is misschien hernoemd, of de link is verouderd.",
    home: "Terug naar de homepage",
    support: "Neem contact op",
  },
  sv: {
    heading: "Den här sidan finns inte",
    body: "Adressen du följde är inte en del av {brand}. Den kan ha bytt namn, eller så kan länken vara inaktuell.",
    home: "Tillbaka till startsidan",
    support: "Kontakta oss",
  },
  zh: {
    heading: "此页面不存在",
    body: "你访问的地址不属于 {brand}。它可能已被重命名，或链接已经失效。",
    home: "返回首页",
    support: "联系我们",
  },
};
