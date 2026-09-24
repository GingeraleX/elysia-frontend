/**
 * Appearance section — the space's look, for admins.
 *
 * The whole theme editor: palette, typography, layout, components, the 3D blob
 * and the brand identity (name, logo, login copy). They are one record on the
 * server, so they are one editor with one save here — splitting the identity
 * into a page of its own gave two save buttons writing the same tenant row.
 *
 * The save reaches the tenant theme, which the backend gates to ADMIN/OWNER.
 * A member's own dark/light choice is device-local and lives in Preferences.
 */

"use client";

import ThemePage from "@/views/theme-page";

export default function AppearanceSection() {
  return <ThemePage />;
}
