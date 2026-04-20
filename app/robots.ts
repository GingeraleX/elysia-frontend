import type { MetadataRoute } from "next";

import { SITE_URL } from "@/domain/config/site";
import { LOCALES } from "@/lib/i18n/locales";
import { APP_SEGMENT, localePath } from "@/lib/i18n/paths";

/**
 * robots.txt
 *
 * Only the landing/marketing pages are public. Every locale's workspace path is
 * listed explicitly rather than with a wildcard pattern, because crawlers
 * disagree on what `*` means inside a path. /api/og stays open because it is the
 * URL every page publishes as its og:image (a blocked image is dropped from the
 * search snippet).
 *
 * AI and answer-engine crawlers (GPTBot, ClaudeBot, OAI-SearchBot, PerplexityBot
 * and friends) are named explicitly. They are already covered by the `*` rule,
 * but naming them documents the intent - an assistant that cannot read the site
 * cannot recommend it - and keeps the allow-open behaviour from being silently
 * reversed if the `*` rule ever gains a disallow. /llms.txt and /llms-full.txt
 * give them the condensed and the full plain-text version respectively.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ai2bot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "Googlebot",
  "Google-Extended",
  "bingbot",
  "Copilot",
  "msedgebot",
  "PerplexityBot",
  "Perplexity-User",
  "DuckAssistBot",
  "Applebot",
  "Applebot-Extended",
  "Amazonbot",
  "meta-externalagent",
  "meta-externalfetcher",
  "cohere-ai",
  "MistralAI-User",
  "YouBot",
];

export default function robots(): MetadataRoute.Robots {
  const allow = ["/", "/api/og"];
  const disallow = [
    // The workspace, in every locale it can be addressed as.
    ...LOCALES.map((locale) => localePath(locale, APP_SEGMENT)),
    // Legacy entry point, kept alive only as a redirect.
    "/dashboard",
    // Server actions and data endpoints: no HTML, and they answer with
    // errors to anything without a session.
    "/api/",
  ];
  return {
    rules: [
      { userAgent: "*", allow, disallow },
      ...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow, disallow })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
