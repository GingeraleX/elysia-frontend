import type { Metadata } from "next";

import { AppShell } from "@/app/components/app-shell";
import { noIndexMetadata } from "@/app/config/site";

/**
 * The workspace.
 *
 * Localized — the locale segment sets the language of the shell's own text and
 * of <html lang> — but never indexable. There is nothing here a crawler could
 * see without a session, and an authenticated view of a private corpus has no
 * business appearing in search results. So the metadata says noindex and stops:
 * no canonical, no hreflang, not in the sitemap.
 */

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: "Workspace",
};

export default function WorkspaceRoute() {
  return <AppShell />;
}
