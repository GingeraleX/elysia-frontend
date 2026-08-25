import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import "./globals.css";
import { Manrope, Space_Grotesk, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "../src/contexts/auth-context";
import { SessionProvider } from "../src/contexts/session-context";
import { ToastProvider } from "../src/contexts/toast-context";
import { Toaster } from "../src/components/ui/toaster";
import { GoogleAnalytics } from "@next/third-parties/google";
import { ModeProvider } from "../src/contexts/mode-context";
import { StackModeProvider } from "../src/contexts/stack-mode-context";
import { LocalizationProvider } from "../src/contexts/localization-context";
import { QueryProvider } from "../src/contexts/providers/query-provider";
import { JsonLd } from "../src/components/json-ld";
import { coreMetadata, jsonLdGraph } from "../src/domain/config/site";
import { DEFAULT_LOCALE, normalizeLocaleTag } from "../src/lib/i18n/locales";
import { apiBaseScript } from "../src/lib/api-base";

const space_grotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-text",
  weight: ["300", "400", "500", "600", "700"],
});

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-heading",
  weight: ["200", "300", "400", "500", "600", "700", "800"],
});

const instrument_serif = Instrument_Serif({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  weight: ["400"],
  style: ["normal", "italic"],
});

const jetbrains_mono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
  weight: ["300", "400", "500", "600"],
});

/**
 * Site-wide defaults. Pages under app/[locale] override title, description and
 * the canonical/hreflang cluster with localized values, so what is declared
 * here is only the fallback for routes that do not (or cannot) say more.
 */
export const metadata: Metadata = {
  ...coreMetadata,
  // The UI language is chosen server-side (cookie → Accept-Language → default)
  // and rendered into <html lang>. Browser auto-translate would then translate
  // already-correct copy into the same language the page is written in, mangling
  // product names, and it desynchronises the visible text from the strings the
  // backend sends (toasts, agent answers). Keep the page untranslatable.
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0a0f",
};

/**
 * Root layout.
 *
 * `headers()` opts the tree into per-request rendering, which is what we want:
 * middleware resolves the language once and passes it in `x-locale`, so
 * `<html lang>` and the providers already carry the right language in the HTML
 * a crawler receives, instead of one hydration later.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerList = await headers();
  const locale = normalizeLocaleTag(headerList.get("x-locale")) ?? DEFAULT_LOCALE;

  return (
    <html lang={locale} translate="no" suppressHydrationWarning>
      {/* Where the backend is. The browser cannot read the server's
          environment, so the server hands the value over in the document: the
          build no longer decides where the image runs. `beforeInteractive`
          puts it in the head, ahead of the application code that reads it. */}
      <Script
        id="enviria-api-base"
        strategy="beforeInteractive"
        dangerouslySetInnerHTML={{ __html: apiBaseScript() }}
      />
      {/* Guarded rather than fed an empty id: with one, @next/third-parties
          still injects the gtag script and it then requests
          /gtag/js?id=, a guaranteed 404 plus a blocked-request line in every
          console, on a deployment that deliberately never configured
          analytics. */}
      {process.env.NEXT_PUBLIC_G_KEY ? (
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_G_KEY} />
      ) : null}
      <body
        className={`bg-background h-screen w-screen overflow-hidden ${space_grotesk.variable} ${manrope.variable} ${instrument_serif.variable} ${jetbrains_mono.variable} font-text antialiased flex`}
        suppressHydrationWarning
      >
        {/* Minimal providers - only auth needed for login screen */}
        {/* LocalizationProvider wraps ToastProvider so toast strings inside
            ToastProvider itself (e.g. analysis connection-lost) can use t() */}
        <QueryProvider>
          <AuthProvider>
            <LocalizationProvider initialLocale={locale}>
              <ToastProvider>
                <SessionProvider>
                  <ModeProvider>
                    <StackModeProvider>
                      {/* Heavy providers wrapped conditionally in children */}
                      {children}
                    </StackModeProvider>
                    <Toaster />
                  </ModeProvider>
                </SessionProvider>
              </ToastProvider>
            </LocalizationProvider>
          </AuthProvider>
        </QueryProvider>
        <JsonLd data={jsonLdGraph(locale)} />
      </body>
    </html>
  );
}
