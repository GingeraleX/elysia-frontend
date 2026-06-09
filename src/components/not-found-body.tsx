import { LOCALES } from "@/lib/i18n/locales";
import { localePath } from "@/lib/i18n/paths";
import { notFoundCopy, createT } from "@/lib/i18n/messages.server";
import { SITE_NAME } from "@/domain/config/site";
import type { Locale } from "@/lib/i18n/locales";

/**
 * The body of a 404, in a given language.
 *
 * Extracted because Next has two places that need it. The one under
 * app/[locale] answers the ordinary case — middleware prefixes every bare
 * address, so an unknown path lands in the locale tree and renders this with
 * the theme, the fonts and the right <html lang>. The root one is the fallback
 * for a request that never reached that tree at all, and it would be absurd to
 * write it in two languages: English for a German visitor. Same component,
 * locale resolved from the header either way.
 */
export function NotFoundBody({ locale }: { locale: Locale }) {
  const copy = notFoundCopy(locale);
  const t = createT(locale);

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-y-auto bg-background px-6 py-24 text-primary">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(120% 90% at 50% -10%, hsl(var(--accent) / 0.10), transparent 62%)",
        }}
      />

      <div className="relative z-10 w-full max-w-xl text-center">
        <span className="font-mono-soft text-[10px] uppercase tracking-[0.28em] text-secondary">
          404 — {t("landing.privateAIStudio")}
        </span>

        <h1 className="mt-6 text-balance text-4xl tracking-[-0.02em] md:text-5xl">
          <span className="font-display-italic text-enviria">{copy.heading}</span>
        </h1>

        <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-secondary md:text-base">
          {copy.body}
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <a
            href={localePath(locale, "")}
            className="inline-flex h-10 items-center rounded-md bg-accent px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
          >
            {copy.home}
          </a>
          <a
            href={localePath(locale, "app")}
            className="inline-flex h-10 items-center rounded-md border border-border px-5 text-sm font-medium text-primary transition-colors hover:bg-foreground_alt/40"
          >
            {t("landing.signIn")}
          </a>
        </div>

        {/* Every other language, so a wrong address is not also a dead end for
            someone who cannot read this one. */}
        <nav aria-label={SITE_NAME} className="mt-14 flex flex-wrap justify-center gap-x-4 gap-y-2">
          {LOCALES.map((next) => (
            <a
              key={next}
              href={localePath(next, "")}
              hrefLang={next}
              className="font-mono-soft text-[10px] uppercase tracking-[0.2em] text-secondary transition-colors hover:text-primary"
            >
              {next}
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}
