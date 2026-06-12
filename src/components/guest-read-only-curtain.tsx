"use client";

import { MdLock } from "react-icons/md";

import { useLocalization } from "@/contexts/localization-context";

/**
 * GuestReadOnlyCurtain — the freeze a guest sees over a page they may not change.
 *
 * Three pages freeze for a guest: the import page, the configuration and the
 * theme. The freeze was written three times — the same overlay, the same band,
 * the same sentence — and the copies drifted: the theme page read its own
 * English fallback while the other two read the bundle, so a German guest saw
 * three different things depending on the page he was on.
 *
 * The curtain is therefore one component, and the sentence comes from the
 * bundles: the key is read from the localisation context, so every language
 * that has one reads it in that language.
 */
export function GuestReadOnlyCurtain() {
  const { t } = useLocalization();

  return (
    <>
      {/* The frost is the heavy layer — it blurs and dims the page so it reads
          as untouchable, and it also eats the pointer events. */}
      <div aria-hidden className="absolute inset-0 z-20 bg-background/60 backdrop-blur-xl" />
      {/* The banner is lifted out of flow and pinned ABOVE the frost (z-30 over
          z-20) so it stays crisp: crisp text on a frosted curtain, rather than
          blurred text floating over a blurred page. */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-center gap-2 border-b border-accent/25 bg-accent/10 px-4 py-2.5">
        <MdLock className="h-4 w-4 shrink-0 text-accent" />
        <p className="text-sm font-medium text-accent">{t("settings.guestReadOnly")}</p>
      </div>
    </>
  );
}
