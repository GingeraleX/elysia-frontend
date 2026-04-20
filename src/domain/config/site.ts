import type { Metadata } from "next";

import {
  ADVERTISED_LOCALES,
  DEFAULT_LOCALE,
  LOCALES,
  isAdvertisedLocale,
  type Locale,
} from "@/lib/i18n/locales";
import { canonicalUrl, localePath } from "@/lib/i18n/paths";
import { createT } from "@/lib/i18n/messages.server";
import { DEFAULT_BRAND_NAME } from "@/domain/config/brand";

/**
 * Site-wide SEO config: the one place that decides how the product is described
 * to crawlers, search engines and AI assistants.
 *
 * Everything language-dependent is pulled from the same locale JSON the client
 * renders from, so a French page cannot ship an English title the way it could
 * when the copy only existed behind a client-side auth gate.
 *
 * Set NEXT_PUBLIC_SITE_URL to the canonical production origin. The fallback is
 * dev-only; metadataBase needs an absolute origin for OG URLs to resolve.
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://enviria.it").replace(
  /\/$/,
  "",
);

/**
 * The name every absolute SEO surface carries — <title>, og:site_name, the
 * JSON-LD WebSite/SoftwareApplication nodes, the manifest, llms.txt. It is the
 * deployment default from the monorepo .env (DEFAULT_BRAND_NAME →
 * NEXT_PUBLIC_DEFAULT_BRAND_NAME), not a literal: a white-label build has to
 * describe itself as the product its operator sells. A tenant that sets its own
 * brandName on the Theme page overrides it in the browser at runtime; crawlers
 * keep seeing this default, because there is no tenant context server-side.
 */
export const SITE_NAME = DEFAULT_BRAND_NAME;
export const SITE_TAGLINE = "Private AI Studio";
export const AUTHOR = "Enviria";

/**
 * The share card is generated at app/api/og rather than by the
 * opengraph-image file convention, on purpose: that convention injects its own
 * og:image tag, and every page here already sets one with its own localized
 * title, so following it would put two different images on the same document.
 * A plain route gives one URL to point at and lets the locale into it.
 */
export function ogImageUrl(locale: Locale): string {
  return `${SITE_URL}/api/og?locale=${locale}`;
}

const OG_IMAGE = {
  url: ogImageUrl(DEFAULT_LOCALE),
  width: 1200,
  height: 630,
};

/** Where the source and the deployment tooling live. */
export const REPO_URL = "https://github.com/GingeraleX/Enviria";

/** The one channel a visitor is invited to write to. */
export const CONTACT_URL = "https://t.me/gingerale0x";

/** Verified destinations — real signals, surfaced as Organization.sameAs. */
export const SOCIAL_LINKS = [REPO_URL, CONTACT_URL];

/** `en` lives at "/", the rest at "/{locale}" — see app/i18n/paths. */
export function localeAlternates(path: string) {
  const languages: Record<string, string> = {
    // Visitors with no language signal, and crawlers unsure which row to
    // follow, both get the URL the site treats as its front door.
    "x-default": canonicalUrl(SITE_URL, DEFAULT_LOCALE, path),
  };
  // Only the translated locales: hreflang asserts what is behind the URL, and
  // an English page reached through /fr would be advertised as a French one.
  for (const locale of ADVERTISED_LOCALES) {
    languages[locale] = canonicalUrl(SITE_URL, locale, path);
  }
  return languages;
}

/**
 * The title tag per locale.
 *
 * Assembled in code rather than added to the six message files on purpose: this
 * is a line in a search result, not product copy, and it never appears in the
 * UI. The bundle's tagline could have been reused, but it ends in "· Private"
 * because it is a pill in the hero, where the trailing adjective reads well and
 * in a title tag it reads as a sentence that was cut off.
 *
 * A "landing.metaTitle" key would still win if one is ever added.
 */
const PAGE_TITLES: Record<Locale, string> = {
  en: "Agentic RAG Platform — Private, Local-First AI for Teams",
  it: "Piattaforma RAG agentica — AI privata e locale per i team",
  de: "Agentic-RAG-Plattform — Private, lokale KI für Teams",
  fr: "Plateforme RAG agentique — IA privée et locale pour les équipes",
  es: "Plataforma RAG agéntica — IA privada y local para equipos",
  pt: "Plataforma RAG agêntica — IA privada e local para equipas",
  ja: "エージェント型RAGプラットフォーム — チームのためのプライベートなローカル優先AI",
  nl: "Agentisch RAG-platform — Privé, lokaal-eerst AI voor teams",
  sv: "Agentisk RAG-plattform — Privat, lokalförst AI för team",
  zh: "智能体 RAG 平台 — 面向团队的私有本地优先 AI",
};

/** The title tag for a locale, before any bundle override. Shared with /api/og. */
export function pageTitle(locale: Locale): string {
  return `${SITE_NAME} — ${PAGE_TITLES[locale] ?? PAGE_TITLES[DEFAULT_LOCALE]}`;
}

/**
 * The permissive directive, spelled out rather than left to inheritance.
 *
 * A page that wants to say "index me" has to repeat this: metadata is merged by
 * assignment, so a child that sets `robots` to `undefined` clears the value the
 * root layout contributed, and the site would quietly lose the two directives
 * below that actually matter — the unrestricted snippet and the large image in
 * the Google card and the search result.
 */
const INDEX_ROBOTS: Metadata["robots"] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-video-preview": -1,
    "max-image-preview": "large",
    "max-snippet": -1,
  },
};

/** Links followed, page withheld — the mirror image of the workspace's rule. */
const NOT_ADVERTISED_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
};

/** Localized title/description for a public, indexable page. */
export function pageMetadata(
  locale: Locale,
  options: { rest?: string; use?: string } = {},
): Metadata {
  const t = createT(locale);
  const use = options.use ?? "landing";
  const rest = options.rest ?? "";

  const composed = pageTitle(locale);
  const fromBundle = t(`${use}.metaTitle`);
  // t() echoes the key back when nothing is translated under it.
  const title = fromBundle === `${use}.metaTitle` ? composed : fromBundle;
  const description = t(`${use}.heroDesc`);

  return {
    // absolute: the title already carries the brand, and the root layout's
    // "%s · <brand>" template would append it a second time.
    title: { absolute: title },
    description,
    // A locale whose landing copy is not written yet (see ADVERTISED_LOCALES)
    // stays reachable and keeps its links, but is not offered to an index — the
    // alternative is a German page that is mostly English.
    robots: isAdvertisedLocale(locale) ? INDEX_ROBOTS : NOT_ADVERTISED_ROBOTS,
    alternates: {
      canonical: canonicalUrl(SITE_URL, locale, rest),
      languages: localeAlternates(rest),
    },
    openGraph: {
      type: "website",
      url: canonicalUrl(SITE_URL, locale, rest),
      siteName: SITE_NAME,
      title,
      description,
      locale: OG_LOCALE[locale],
      images: [{ ...OG_IMAGE, url: ogImageUrl(locale) }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl(locale)],
    },
  };
}

const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  it: "it_IT",
  de: "de_DE",
  fr: "fr_FR",
  es: "es_ES",
  pt: "pt_PT",
  ja: "ja_JP",
  nl: "nl_NL",
  sv: "sv_SE",
  zh: "zh_CN",
};

/** Shared <head> directives for the whole site. */
export const coreMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Agentic RAG Platform · Private, local-first AI for teams`,
    template: `%s · ${SITE_NAME}`,
  },
  applicationName: SITE_NAME,
  authors: [{ name: AUTHOR, url: SITE_URL }],
  creator: AUTHOR,
  publisher: AUTHOR,
  category: "technology",
  keywords: [
    "agentic RAG",
    "private AI platform",
    "local-first AI",
    "self-hosted LLM",
    "on-prem AI",
    "enterprise AI",
    "multi-tenant AI",
    "RBAC",
    "data sovereignty",
    "EU AI",
    "white-label AI",
    "zero data egress",
    "AI governance",
  ],
  icons: {
    // app/icon.svg is a Next file convention: it is served at /icon.svg and
    // linked as rel="icon" by the framework. Declaring one here too would put
    // a second, differently-pointing icon link in the head, so only the format
    // the convention does not cover is listed.
    apple: "/logo.svg",
  },
  robots: INDEX_ROBOTS,
  formatDetection: { email: true, address: true, telephone: true },
};

/**
 * The workspace is behind a login: it must never be indexed, but links out of
 * it should still be followed so a shared URL doesn't create crawl dead ends.
 */
export const noIndexMetadata: Metadata = {
  robots: {
    index: false,
    follow: true,
    googleBot: { index: false, follow: true },
  },
};

/* ────────────────────────────────────────────────────────────
   Structured data
   ──────────────────────────────────────────────────────────── */

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;
const APP_ID = `${SITE_URL}/#softwareapplication`;

export function jsonLdGraph(locale: Locale = DEFAULT_LOCALE): Record<string, unknown> {
  const t = createT(locale);
  const description = t("landing.heroDesc");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": SITE_ID,
        name: SITE_NAME,
        alternateName: `${SITE_NAME} — ${SITE_TAGLINE}`,
        url: SITE_URL + "/",
        inLanguage: [...LOCALES],
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: AUTHOR,
        alternateName: SITE_NAME,
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.svg` },
        description,
        sameAs: SOCIAL_LINKS,
        areaServed: "Worldwide",
        knowsAbout: [
          "Agentic RAG",
          "Private AI",
          "Local-first deployment",
          "Enterprise search",
          "Data sovereignty",
        ],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "sales",
          url: CONTACT_URL,
          availableLanguage: [...LOCALES],
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": APP_ID,
        name: SITE_NAME,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Agentic RAG / enterprise private AI platform",
        operatingSystem: "Web, Linux, Docker",
        url: SITE_URL + "/",
        description,
        publisher: { "@id": ORG_ID },
        featureList: [
          "Agentic RAG",
          "Local-first / on-prem deployment",
          "Multi-tenant",
          "Granular RBAC",
          "Complete audit trail",
          "Zero data egress",
          "Self-hosted and hybrid LLMs",
          "Extensible REST APIs",
          "White-label",
          "EU data sovereignty",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "EUR",
          description: "Free trial. Self-hosted deployment.",
          url: SITE_URL + "/",
        },
      },
    ],
  };
}

/** Kept for pages that want the plain, non-localized landing URL. */
export function landingPath(locale: Locale): string {
  return localePath(locale, "");
}
