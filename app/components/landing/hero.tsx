"use client";

import { useLocalization } from "~/components/contexts/localization-context";
import { Button } from "../../../components/ui/button";
import { ArrowUpRight } from "lucide-react";
import { OracleChat } from "./oracle/chat";
import { contactLink } from "./contact";

/* ────────────────────────────────────────────────────────────
   HERO — asymmetric, with immersive data visualizations
   ──────────────────────────────────────────────────────────── */

export function Hero({
  brandName,
  logoUrl,
  onLogin,
}: {
  brandName: string;
  logoUrl: string;
  onLogin: () => void;
}) {
  const { t } = useLocalization();

  // z-30: whole section above the static blob stage (z-20) — the entity
  // travels BEHIND the hero copy and the Oracle card.
  return (
    <section
      data-blob-anchor="hero"
      className="relative z-30 px-6 lg:px-12 pt-20 pb-28 overflow-hidden"
    >
      <div className="mx-auto grid max-w-[1400px] grid-cols-12 gap-8">
        {/* Big lockup */}
        <div className="col-span-12 lg:col-span-7 stagger relative z-10">
          {/* Status pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/8 px-3 py-1.5 backdrop-blur-md">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
            </span>
            <span className="font-mono-soft text-[10px] uppercase tracking-[0.24em] text-accent">
              {t("landing.tagline")}
            </span>
          </div>

          {/* Editorial heading */}
          <h1 className="mt-8 text-balance tracking-[-0.03em] leading-[0.95] text-primary">
            <span className="block text-[clamp(2.8rem,9vw,7.5rem)]">{t("landing.heroLine1")}</span>
            <span className="block text-[clamp(2.8rem,9vw,7.5rem)]">{t("landing.heroLine2")}</span>
            <span className="block text-[clamp(2.8rem,9vw,7.5rem)]">
              <span className="font-display-italic text-enviria">{t("landing.heroLine3")}</span>
              <span className="text-accent">.</span>
            </span>
          </h1>

          <p className="mt-10 max-w-2xl text-lg leading-relaxed text-secondary">
            {t("landing.heroDesc")}
          </p>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-secondary/70">
            {t("landing.heroSubDesc")}
          </p>

          <div className="mt-12 flex flex-wrap gap-3">
            <Button
              variant="accept"
              size="lg"
              className="h-11 px-6 text-[15px] shadow-[0_8px_24px_-12px_hsl(76_88%_64%/0.55)] hover:shadow-[0_10px_30px_-10px_hsl(76_88%_64%/0.7)]"
              onClick={onLogin}
            >
              {t("landing.tryFree")}
              <ArrowUpRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-11 px-6 text-[15px]"
              onClick={() =>
                window.open(contactLink(`Hi, I have a question about ${brandName}`), "_blank")
              }
            >
              {t("landing.contactSales")}
            </Button>
          </div>
        </div>

        {/* The Oracle — chat-first, evidence-backed answers */}
        <div className="col-span-12 lg:col-span-5 relative z-10">
          <OracleChat brandName={brandName} logoUrl={logoUrl} />
        </div>
      </div>
    </section>
  );
}
