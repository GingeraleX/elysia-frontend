"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { contactLink } from "./contact";

/* ────────────────────────────────────────────────────────────
   CTA
   ──────────────────────────────────────────────────────────── */

export function Cta({ onLogin, brandName }: { onLogin: () => void; brandName: string }) {
  const { t } = useLocalization();

  const stats = [
    { k: t("landing.statPrivacy"), v: "100%", note: t("landing.statPrivacyNote") },
    { k: t("landing.statScale"), v: "∞", note: t("landing.statScaleNote") },
    { k: t("landing.statAudit"), v: "Full", note: t("landing.statAuditNote") },
    { k: t("landing.statEgress"), v: "0", note: t("landing.statEgressNote") },
  ];

  // z-50: DEFINITIVELY above the static blob stage (z-20), same as platform —
  // while the blob hands the case-studies section over to the CTA it slides
  // UNDER this card instead of half-covering it.
  return (
    <section id="cta" data-blob-anchor="cta" className="relative z-50 px-6 lg:px-12 py-32">
      <div className="mx-auto max-w-[1200px]">
        <div className="relative overflow-hidden rounded-3xl border border-accent/30">
          {/* Background — flat wash only; the entity itself settles behind this card */}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, hsl(var(--background_alt) / 0.88), hsl(var(--background) / 0.88))",
            }}
          />

          <div className="relative grid grid-cols-12 gap-6 px-8 py-20 md:px-16 md:py-24">
            <div className="col-span-12 md:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-background/60 px-3 py-1.5 backdrop-blur-md">
                <Sparkles className="h-3 w-3 text-accent" />
                <span className="font-mono-soft text-[10px] uppercase tracking-[0.24em] text-accent">
                  {t("landing.ctaLabel")}
                </span>
              </div>
              <h2 className="mt-6 tracking-[-0.025em] leading-[0.98] text-[clamp(2.2rem,5vw,4.4rem)]">
                {t("landing.ctaTitle")}{" "}
                <span className="font-display-italic text-enviria">
                  {t("landing.ctaTitleHighlight")}
                </span>
              </h2>
              <p className="mt-5 max-w-lg text-secondary">{t("landing.ctaDesc")}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button
                  variant="accept"
                  size="lg"
                  className="h-11 px-6 text-[15px] shadow-[0_8px_24px_-12px_hsl(76_88%_64%/0.55)] hover:shadow-[0_10px_30px_-10px_hsl(76_88%_64%/0.7)]"
                  onClick={onLogin}
                >
                  {t("landing.startTrial")}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11 px-6 text-[15px]"
                  onClick={() =>
                    window.open(
                      contactLink(`Hi, I want to learn about whitelabel options for ${brandName}`),
                      "_blank",
                    )
                  }
                >
                  {t("landing.exploreWhitelabel")}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="col-span-12 md:col-span-5">
              <div className="grid grid-cols-2 gap-3 md:gap-4">
                {stats.map((s, i) => (
                  <div
                    key={i}
                    className="surface-glass relative flex flex-col gap-2 rounded-xl p-5"
                  >
                    <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary">
                      {s.k}
                    </span>
                    <span className="font-display-italic text-enviria text-4xl leading-none">
                      {s.v}
                    </span>
                    <span className="text-[11px] text-secondary/80">{s.note}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
