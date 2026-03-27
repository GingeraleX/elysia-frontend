"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { ArrowUpRight } from "lucide-react";

/* ────────────────────────────────────────────────────────────
   USE CASES — editorial spread with massive numbers
   ──────────────────────────────────────────────────────────── */

export function UseCases() {
  const { t } = useLocalization();

  const cases = [
    {
      n: "01",
      tag: t("landing.useCase01Tag"),
      title: t("landing.useCase01Title"),
      body: t("landing.useCase01Desc"),
    },
    {
      n: "02",
      tag: t("landing.useCase02Tag"),
      title: t("landing.useCase02Title"),
      body: t("landing.useCase02Desc"),
    },
    {
      n: "03",
      tag: t("landing.useCase03Tag"),
      title: t("landing.useCase03Title"),
      body: t("landing.useCase03Desc"),
    },
    {
      n: "04",
      tag: t("landing.useCase04Tag"),
      title: t("landing.useCase04Title"),
      body: t("landing.useCase04Desc"),
    },
  ];

  // The section itself carries NO z-index: its blocks split around the static
  // blob stage (z-20). The heading block ("— Casi d'uso · 03 / Perfetto per
  // team…") stands IN FRONT of the entity (.blob-front); the case rows sit
  // BEHIND it (.blob-behind) so the blob glides between heading and rows.
  return (
    <section id="use-cases" data-blob-anchor="use-cases" className="relative px-6 lg:px-12 py-32">
      <div className="mx-auto max-w-[1400px]">
        <div className="blob-front mb-20 grid grid-cols-12 gap-8">
          <div className="col-span-12 lg:col-span-3">
            <span className="eyebrow">— {t("landing.useCasesLabel")}</span>
          </div>
          <div className="col-span-12 lg:col-span-9">
            <h2 className="text-balance tracking-[-0.025em] leading-[0.98] text-[clamp(2rem,5vw,4.2rem)]">
              <span className="font-display-italic text-enviria">
                {t("landing.useCasesHeading").split(" ").slice(0, 1).join(" ")}
              </span>{" "}
              {t("landing.useCasesHeading").split(" ").slice(1).join(" ")}
            </h2>
          </div>
        </div>

        <div className="blob-behind divide-y divide-border/40 border-y border-border/40">
          {cases.map((c) => (
            <a
              key={c.n}
              href="#cta"
              className="group/row relative grid grid-cols-12 items-center gap-6 px-2 py-10 transition-colors hover:bg-foreground_alt/20"
            >
              {/* Hover bar */}
              <span
                aria-hidden
                className="absolute left-0 top-0 h-full w-0 bg-accent transition-all duration-500 group-hover/row:w-[2px]"
              />
              <span className="col-span-3 md:col-span-2 font-display-italic text-enviria text-6xl md:text-7xl leading-none tracking-tight">
                {c.n}
              </span>
              <div className="col-span-9 md:col-span-5 flex flex-col gap-1">
                <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-accent">
                  {c.tag}
                </span>
                <h3 className="font-display-italic text-3xl md:text-4xl tracking-tight text-primary">
                  {c.title}
                </h3>
              </div>
              <p className="col-span-12 md:col-span-4 text-sm leading-relaxed text-secondary">
                {c.body}
              </p>
              <span className="col-span-12 md:col-span-1 flex justify-end">
                <ArrowUpRight className="h-5 w-5 text-secondary/60 transition-all duration-500 group-hover/row:-translate-y-0.5 group-hover/row:translate-x-0.5 group-hover/row:text-accent" />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
