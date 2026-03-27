"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";

/* ────────────────────────────────────────────────────────────
   MANIFESTO — large editorial type
   ──────────────────────────────────────────────────────────── */

export function Manifesto() {
  const { t } = useLocalization();

  // The section itself carries NO z-index: its two blocks split around the
  // static blob stage (z-20). The eyebrow column stays in front of the
  // entity (.blob-front); the "Costruita per chi…" statement sits BEHIND it
  // (.blob-behind) — the reader dives into the entity while reading it.
  return (
    <section id="manifesto" data-blob-anchor="manifesto" className="relative px-6 lg:px-12 py-32">
      <div className="mx-auto grid max-w-[1400px] grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-3 blob-front">
          <span className="eyebrow">— {t("landing.manifestoLabel")}</span>
          <p className="mt-4 font-mono-soft text-[11px] leading-relaxed text-secondary">
            {t("landing.manifestoDesc")}
          </p>
        </div>

        <div className="col-span-12 lg:col-span-9 blob-behind">
          <h2 className="text-balance tracking-[-0.028em] leading-[0.98] text-[clamp(2rem,5.2vw,4.4rem)]">
            {t("landing.manifestoHeading", {
              word1: t("landing.manifestoTitle1"),
              word2: t("landing.manifestoTitle2"),
            })}
          </h2>
        </div>
      </div>
    </section>
  );
}
