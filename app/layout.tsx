import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { Manrope, Space_Grotesk, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "./components/contexts/AuthContext";
import { SessionProvider } from "./components/contexts/SessionContext";
import { CollectionProvider } from "./components/contexts/CollectionContext";
import { ConversationProvider } from "./components/contexts/ConversationContext";
import { SocketProvider } from "./components/contexts/SocketContext";
import { EvaluationProvider } from "./components/contexts/EvaluationContext";
import { ToastProvider } from "./components/contexts/ToastContext";
import { Toaster } from "@/components/ui/toaster";
import { GoogleAnalytics } from "@next/third-parties/google";
import { SidebarProvider } from "@/components/ui/sidebar";
import { RouterProvider } from "./components/contexts/RouterContext";
import { ProcessingProvider } from "./components/contexts/ProcessingContext";
import { ModeProvider } from "./components/contexts/ModeContext";
import { StackModeProvider } from "./components/contexts/StackModeContext";
import { MockToggle } from "./components/MockToggle";
import { LocalizationProvider } from "./components/contexts/LocalizationContext";
import { JsonLd } from "./components/json-ld";
import { coreMetadata, jsonLdGraph } from "./config/site";
import { DEFAULT_LOCALE, normalizeLocaleTag } from "./i18n/locales";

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
                <MockToggle /> {/* no-op in prod if NEXT_PUBLIC_MOCK_MODE not set */}
              </ModeProvider>
            </SessionProvider>
            </ToastProvider>
          </LocalizationProvider>
        </AuthProvider>
        <JsonLd data={jsonLdGraph(locale)} />
      </body>
    </html>
  );
}
