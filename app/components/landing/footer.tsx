"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { Server } from "lucide-react";
import { contactLink } from "./contact";
import { Mark } from "./nav";

/* ────────────────────────────────────────────────────────────
   FOOTER
   ──────────────────────────────────────────────────────────── */

export function Footer({ brandName, logoUrl }: { brandName: string; logoUrl: string }) {
  const { t } = useLocalization();

  return (
    <footer
      data-blob-anchor="footer"
      className="relative z-30 mt-auto border-t border-border/30 bg-background/55 px-6 lg:px-12 py-12 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <Mark logoUrl={logoUrl} brandName={brandName} />
          <div className="flex flex-col leading-none">
            <span className="font-display-italic text-xl text-primary">{brandName}</span>
            <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary/70 mt-1">
              {t("landing.copyright")}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-full border border-border/40 bg-background_alt/60 px-4 py-2 backdrop-blur-md">
          <Server className="h-3.5 w-3.5 text-secondary" />
          <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary">
            {t("landing.builtInItaly")}
          </span>
        </div>
        <div className="flex gap-7 font-mono-soft text-[11px] uppercase tracking-[0.18em] text-secondary">
          <a href="#" className="hover:text-primary transition-colors">
            {t("landing.privacy")}
          </a>
          <a href="#" className="hover:text-primary transition-colors">
            {t("landing.terms")}
          </a>
          <a
            href={contactLink(`Hi, I have a question about ${brandName}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary transition-colors"
          >
            {t("landing.contact")}
          </a>
        </div>
      </div>
    </footer>
  );
}
